// Cadastra o rosto de um usuário a partir de fotos (rode no servidor, depois de deploy/vps-face-setup.sh).
// Uso: node scripts/enroll-face.js <usuário|e-mail> foto1.jpg [foto2.jpg ...]   (as fotos NÃO ficam guardadas, só o modelo numérico cifrado)
import { readFile } from 'node:fs/promises';
import { loadConfig, missing } from '../src/boot/config.js';
loadConfig(); const m = missing(process.env); if (m.length) { console.error('Sistema não configurado (falta: ' + m.join(', ') + ')'); process.exit(1); }
const [id, ...files] = process.argv.slice(2); if (!id || !files.length) { console.error('Uso: node scripts/enroll-face.js <usuário|e-mail> foto1.jpg [foto2.jpg ...]'); process.exit(1); }
const { q, pool } = await import('../src/db.js'), { enc } = await import('../src/crypto.js'), { analyze } = await import('../src/face.js'), L = await import('../src/faceLogic.js');
const [u] = await q('select id,name,email from users where lower(email)=$1 or lower(username)=$1', [id.toLowerCase()]); if (!u) { console.error('Usuário não encontrado'); process.exit(1); }
const r = await analyze(await Promise.all(files.map(f => readFile(f)))); const bad = r.findIndex(x => !x.ok);
if (bad >= 0) { console.error(`✘ ${files[bad]}: ${r[bad].error}`); process.exit(2); }
const embs = r.map(x => x.emb); if (!L.consistent(embs)) { console.error('✘ As fotos não parecem ser da mesma pessoa.'); process.exit(2); }
await q('insert into face_templates(user_id,emb_enc,n,consent_at,enabled) values($1,$2,$3,now(),true) on conflict(user_id) do update set emb_enc=$2,n=$3,consent_at=now(),enabled=true', [u.id, enc(JSON.stringify(L.mean(embs))), embs.length]);
console.log(`✔ Rosto de ${u.name} <${u.email}> cadastrado com ${embs.length} foto(s). Consentimento: confirme com o titular.`); await pool.end();
