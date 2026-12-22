import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const PY = process.env.FACE_PYTHON || 'python3', SCRIPT = new URL('./face/engine.py', import.meta.url).pathname;
export const toBuf = d => { const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(d || '')); if (!m) throw Object.assign(new Error('imagem inválida'), { statusCode: 400 }); const b = Buffer.from(m[2], 'base64'); if (b.length < 1000 || b.length > 3e6) throw Object.assign(new Error('imagem inválida'), { statusCode: 400 }); return b; };
// Motor padrão: Python+OpenCV. Troque com setEngine() (testes).
const real = async bufs => {
  const dir = await mkdtemp(join(tmpdir(), 'face-'));
  try {
    const files = await Promise.all(bufs.map(async (b, i) => { const f = join(dir, i + '.img'); await writeFile(f, b, { mode: 0o600 }); return f; }));
    return await new Promise((ok, no) => {
      const p = spawn(PY, [SCRIPT, ...files], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, OMP_NUM_THREADS: '2' } }); let o = '', e = '';
      const t = setTimeout(() => { p.kill('SIGKILL'); no(new Error('reconhecimento demorou demais')); }, 30000);
      p.stdout.on('data', d => o += d); p.stderr.on('data', d => e += d);
      p.on('error', () => { clearTimeout(t); no(new Error('Python/OpenCV não encontrado no servidor')); });
      p.on('close', () => { clearTimeout(t); try { ok(JSON.parse(o)); } catch { no(new Error('motor facial falhou: ' + e.slice(-200))); } });
    });
  } finally { await rm(dir, { recursive: true, force: true }); }
};
let engine = real;
export const setEngine = f => { engine = f || real; };
export const analyze = bufs => engine(bufs);
export const available = async () => { try { const r = await engine([]); return !(r[0] && r[0].setup); } catch { return false; } };
