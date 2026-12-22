import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
process.env.DATA_KEY ||= Buffer.alloc(32, 1).toString('base64');
const L = await import('../src/faceLogic.js'), F = await import('../src/face.js');
const unit = (seed, n = 128) => L.norm(Array.from({ length: n }, (_, i) => Math.sin(seed * (i + 1))));
test('cosseno, média e consistência das fotos de cadastro', () => {
  const a = unit(1), b = unit(1.0001), c = unit(7);
  assert.ok(L.dot(a, a) > 0.999); assert.ok(L.dot(a, b) > 0.99); assert.ok(L.dot(a, c) < L.THRESHOLD);
  assert.ok(L.consistent([a, b])); assert.ok(!L.consistent([a, c]));
  const m = L.mean([a, b]); assert.ok(Math.abs(L.dot(m, m) - 1) < 1e-9); assert.ok(L.matches(m, a, b)); assert.ok(!L.matches(m, c, c));
});
test('validação do vetor', () => { assert.ok(L.validEmb(unit(2))); assert.ok(!L.validEmb(unit(2, 100))); assert.ok(!L.validEmb([...unit(2).slice(1), NaN])); });
test('vivacidade: exige virar para o lado pedido', () => {
  assert.ok(L.liveOk('pos', 0, 0.3)); assert.ok(!L.liveOk('pos', 0, -0.3)); assert.ok(L.liveOk('neg', 0.1, -0.2)); assert.ok(!L.liveOk('neg', 0, 0.3));
  assert.ok(!L.liveOk('pos', 0.1, 0.12), 'foto parada não passa'); assert.ok(!L.liveOk('x', 0, 1));
});
test('administrador e root exigem senha, salvo opt-in explícito', () => {
  assert.ok(L.needsPassword({ is_root: true, role: 'admin' }, {})); assert.ok(L.needsPassword({ role: 'admin' }, {}));
  assert.ok(!L.needsPassword({ role: 'paciente' }, {})); assert.ok(!L.needsPassword({ role: 'admin', is_root: true }, { FACE_ADMIN_ALONE: 'true' }));
});
test('imagem do cliente: só data URL jpeg/png/webp com tamanho plausível', () => {
  const ok = 'data:image/jpeg;base64,' + Buffer.alloc(2000, 1).toString('base64'); assert.equal(F.toBuf(ok).length, 2000);
  for (const bad of ['', 'data:text/html;base64,AAAA', 'data:image/jpeg;base64,AAAA', 'javascript:alert(1)', null]) assert.throws(() => F.toBuf(bad));
});
test('motor substituível e disponibilidade', async () => {
  F.setEngine(async b => b.length ? b.map(() => ({ ok: true })) : []); assert.equal(await F.available(), true);
  F.setEngine(async () => [{ ok: false, setup: true }]); assert.equal(await F.available(), false); F.setEngine(null);
});
test('motor Python sem modelos responde com aviso de instalação, sem quebrar', { skip: spawnSync('python3', ['-c', 'import cv2,numpy']).status !== 0 }, () => {
  const r = spawnSync('python3', ['src/face/engine.py'], { env: { ...process.env, FACE_MODEL_DIR: '/nonexistent' }, encoding: 'utf8' });
  assert.equal(r.status, 3); assert.equal(JSON.parse(r.stdout)[0].setup, true);
});
test('rotas e migração do login facial: nada de foto guardada, vetor cifrado, sem senha dispensada para admin', () => {
  const r = readFileSync('src/routes/face.js', 'utf8'), m = readFileSync('db/021_face_login.sql', 'utf8');
  assert.match(r, /enc\(JSON\.stringify\(mean/); assert.doesNotMatch(m.replace(/--.*/g, ''), /photo|foto|image|bytea/i); assert.match(r, /needsPassword\(u\)/);
  assert.match(r, /delete from face_challenges where id=\$1/, 'desafio de uso único'); assert.match(r, /audit\(req, 'login_face/); assert.match(r, />= 0\.08/, 'identificação 1:N exige folga sobre o 2º');
  assert.match(readFileSync('src/app.js', 'utf8'), /'face'\]/); assert.match(readFileSync('public/sw.js', 'utf8'), /face\.js/);
});
