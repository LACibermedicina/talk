// Regras puras do login facial (sem I/O): comparação de vetores, vivacidade e política.
export const THRESHOLD = Number(process.env.FACE_THRESHOLD) || 0.40; // SFace: similaridade de cosseno; 0,363 é o limiar do autor, usamos um pouco mais rígido
export const MIN_YAW = 0.22;
export const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
export const norm = v => { const n = Math.sqrt(dot(v, v)) || 1; return v.map(x => x / n); };
export const mean = list => norm(list[0].map((_, i) => list.reduce((s, v) => s + v[i], 0) / list.length));
export const validEmb = e => Array.isArray(e) && e.length === 128 && e.every(Number.isFinite);
// Todas as fotos de cadastro precisam ser da mesma pessoa.
export const consistent = (embs, t = THRESHOLD) => embs.every((a, i) => embs.every((b, j) => i >= j || dot(a, b) >= t));
// Vivacidade: o 2º quadro precisa ter o rosto virado para o lado pedido em relação ao 1º.
export const liveOk = (dir, yawA, yawB) => { const d = yawB - yawA; return dir === 'pos' ? d >= MIN_YAW : dir === 'neg' ? d <= -MIN_YAW : false; };
export const matches = (tpl, a, b) => dot(tpl, a) >= THRESHOLD && dot(tpl, b) >= THRESHOLD - 0.05;
// Administradores e root exigem também a senha, salvo opt-in explícito no .env.
export const needsPassword = (u, env = process.env) => (u.is_root || u.role === 'admin') && env.FACE_ADMIN_ALONE !== 'true';
