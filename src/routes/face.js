import { z } from 'zod';
import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { q } from '../db.js';
import { enc, dec } from '../crypto.js';
import { audit } from '../audit.js';
import { analyze, toBuf, available } from '../face.js';
import { mean, validEmb, consistent, liveOk, matches, needsPassword, dot, THRESHOLD } from '../faceLogic.js';
const BIG = { bodyLimit: 8e6 };
export default async function (app) {
  app.get('/api/face/challenge', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async req => {
    const id = randomBytes(16).toString('base64url'), dir = randomBytes(1)[0] & 1 ? 'pos' : 'neg';
    await q("delete from face_challenges where expires_at<now()"); await q("insert into face_challenges(id,dir,ip,expires_at) values($1,$2,$3,now()+interval '2 minutes')", [id, dir, req.ip]);
    return { id, dir };
  });
  app.get('/api/me/face', { preHandler: app.auth }, async req => {
    const [t] = await q('select enabled,n,consent_at,last_used_at from face_templates where user_id=$1', [req.user.sub]);
    return { enrolled: !!t, enabled: !!(t && t.enabled), n: t ? t.n : 0, since: t?.consent_at || null, last: t?.last_used_at || null, engine: await available() };
  });
  app.post('/api/me/face/enroll', { preHandler: app.auth, bodyLimit: BIG.bodyLimit, config: { rateLimit: { max: 6, timeWindow: '10 minutes' } } }, async (req, rep) => {
    const b = z.object({ password: z.string().min(1).max(200), consent: z.literal(true), images: z.array(z.string().max(4e6)).min(1).max(12) }).parse(req.body);
    const [u] = await q('select pw_hash from users where id=$1', [req.user.sub]);
    if (!(await argon2.verify(u.pw_hash, b.password))) return rep.code(400).send({ error: 'Senha incorreta' });
    const r = await analyze(b.images.map(toBuf));
    // usa só os quadros com rosto bem detectado e quase de frente (um vídeo trará perfis e borrões, que são descartados)
    const good = r.filter(x => x.ok && Math.abs(x.yaw || 0) <= 0.45); if (good.length < 2) return rep.code(422).send({ error: `Só ${good.length} foto(s) utilizável(is): ${(r.find(x => !x.ok) || {}).error || 'olhe de frente para a câmera'}. Envie pelo menos 2.` });
    const embs = good.map(x => x.emb); if (!embs.every(validEmb)) return rep.code(500).send({ error: 'motor facial devolveu dados inválidos' });
    if (!consistent(embs, THRESHOLD - 0.1)) return rep.code(422).send({ error: 'As fotos não parecem ser da mesma pessoa' });
    await q('insert into face_templates(user_id,emb_enc,n,consent_at,enabled) values($1,$2,$3,now(),true) on conflict(user_id) do update set emb_enc=$2,n=$3,consent_at=now(),enabled=true,created_at=now()', [req.user.sub, enc(JSON.stringify(mean(embs))), embs.length]);
    await audit(req, 'face_cadastro', 'user', req.user.sub, { fotos: embs.length }); return { ok: true, n: embs.length };
  });
  app.delete('/api/me/face', { preHandler: app.auth }, async req => { await q('delete from face_templates where user_id=$1', [req.user.sub]); await audit(req, 'face_removida', 'user', req.user.sub); return { ok: true }; });
  app.delete('/api/admin/users/:id/face', { preHandler: app.role('admin') }, async req => { await q('delete from face_templates where user_id=$1', [req.params.id]); await audit(req, 'face_removida_admin', 'user', req.params.id); return { ok: true }; });

  app.post('/api/login/face', { bodyLimit: BIG.bodyLimit, config: { rateLimit: { max: 8, timeWindow: '1 minute' } } }, async (req, rep) => {
    const b = z.object({ login: z.string().trim().max(200).optional(), challenge: z.string().max(60), frames: z.array(z.string().max(4e6)).length(2), password: z.string().max(200).optional() }).parse(req.body), id = (b.login || '').toLowerCase();
    const [ch] = await q('delete from face_challenges where id=$1 and expires_at>now() returning dir', [b.challenge]);
    if (!ch) return rep.code(400).send({ error: 'Desafio expirado. Tente de novo.' });
    const SEL = 'select u.*,f.emb_enc,f.enabled from users u join face_templates f on f.user_id=u.id';
    let u = id ? (await q(SEL.replace(' join ', ' left join ') + ' where lower(u.email)=$1 or lower(u.username)=$1 limit 1', [id]))[0] : null, tplU = null;
    const bad = async (why, msg = 'Rosto não reconhecido') => { if (u) { await q("insert into credential_events(user_id,kind,ip) values($1,'login_falha',$2)", [u.id, req.ip]); await q("update users set failed_logins=case when failed_logins+1>=8 then 0 else failed_logins+1 end, locked_until=case when failed_logins+1>=8 then now()+interval '15 minutes' else locked_until end where id=$1", [u.id]); } await audit(req, 'login_face_falhou', 'user', u?.id, { login: id, why }); return rep.code(401).send({ error: msg }); };
    const r = await analyze(b.frames.map(toBuf)); // sempre analisa, para o tempo de resposta não revelar se o usuário existe
    if (!id && r.every(x => x.ok)) { // sem usuário digitado: identifica pelo rosto entre todos os cadastros (1:N), exigindo folga sobre o 2º colocado
      const all = []; for (const x of await q(SEL + ' where f.enabled and u.active')) { try { all.push([x, JSON.parse(dec(x.emb_enc))]); } catch { } }
      const sc = all.map(([x, t]) => [x, t, dot(t, r[0].emb)]).sort((a, c) => c[2] - a[2]);
      if (sc[0] && sc[0][2] >= THRESHOLD && (!sc[1] || sc[0][2] - sc[1][2] >= 0.08)) { u = sc[0][0]; tplU = sc[0][1]; }
    }
    if (!u || !u.emb_enc || !u.enabled) return bad('sem_cadastro');
    if (u.locked_until && new Date(u.locked_until) > new Date()) { await audit(req, 'login_bloqueado', 'user', u.id); return rep.code(429).send({ error: 'Muitas tentativas erradas. Tente de novo em alguns minutos.' }); }
    if (r.some(x => !x.ok)) return rep.code(422).send({ error: r.find(x => !x.ok).error });
    if (needsPassword(u)) { if (!b.password) return rep.code(401).send({ error: 'Para administradores, informe também a senha.', needPassword: true }); if (!(await argon2.verify(u.pw_hash, b.password))) return bad('senha'); }
    if (!liveOk(ch.dir, r[0].yaw, r[1].yaw)) return bad('vivacidade', 'Não consegui confirmar o movimento do rosto. Siga a indicação da tela.');
    let tpl = tplU; if (!tpl) try { tpl = JSON.parse(dec(u.emb_enc)); } catch { return rep.code(500).send({ error: 'cadastro facial corrompido; refaça' }); }
    if (!matches(tpl, r[0].emb, r[1].emb)) return bad('rosto');
    if (!u.active) { if (u.pending) return rep.code(403).send({ error: 'Seu cadastro ainda aguarda aprovação da clínica.' }); return rep.code(403).send({ error: 'Conta inativada. Procure o administrador da clínica.', inactive: true }); }
    await q('update users set failed_logins=0,locked_until=null,last_login_at=now(),last_login_ip=$2 where id=$1', [u.id, req.ip]); await q('update face_templates set last_used_at=now() where user_id=$1', [u.id]);
    await q("insert into credential_events(user_id,kind,ip) values($1,'login',$2)", [u.id, req.ip]); req.user = { sub: u.id }; await audit(req, 'login_face', 'user', u.id, { sim: Math.round(dot(tpl, r[0].emb) * 100) / 100 });
    rep.setCookie('t', app.jwt.sign({ sub: u.id, role: u.role, name: u.name, mc: u.must_change }, { expiresIn: '8h' }), { httpOnly: true, secure: process.env.COOKIE_SECURE !== 'false', sameSite: 'strict', path: '/', maxAge: 28800 });
    return { id: u.id, name: u.name, role: u.role, lang: u.lang };
  });
}
