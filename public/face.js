/* Login por reconhecimento facial: cadastro (câmera ou arquivo) nas Configurações e entrada pela tela de login.
   Só o servidor decide: o navegador envia dois quadros (de frente e com o rosto virado para o lado pedido). */
(() => {
  const st = document.createElement('style'); st.textContent = '.fqd{position:fixed;left:50%;bottom:max(18px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:6px 14px 6px 6px;border-radius:999px;background:rgba(20,30,45,.82);color:#fff;font-size:13px;font-weight:600;box-shadow:0 6px 22px rgba(0,0,0,.28);backdrop-filter:blur(8px);z-index:60;cursor:pointer;animation:fqin .25s ease}.fqd video{width:44px;height:44px;border-radius:50%;object-fit:cover;transform:scaleX(-1);background:#000;box-shadow:0 0 0 2px #5cc8ff;animation:fqp 1.4s ease-in-out infinite}@keyframes fqp{50%{box-shadow:0 0 0 5px rgba(92,200,255,.35)}}@keyframes fqin{from{opacity:0;transform:translate(-50%,12px)}}'; document.head.appendChild(st);
  const F = { st: null, stream: null, mode: '', ch: null, step: 0, frames: [], imgs: [], msg: '' };
  const stop = () => { if (F.stream) { F.stream.getTracks().forEach(t => t.stop()); F.stream = null; } };
  const shot = v => { const c = document.createElement('canvas'), k = Math.min(1, 640 / (v.videoWidth || 640)); c.width = (v.videoWidth || 640) * k; c.height = (v.videoHeight || 480) * k; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.88); };
  const file = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => { const i = new Image(); i.onload = () => { const k = Math.min(1, 800 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.9)); }; i.onerror = no; i.src = r.result; }; r.onerror = no; r.readAsDataURL(f); });
  async function cam() { stop(); F.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } }, audio: false }); const v = $('#fcv'); if (v) { v.srcObject = F.stream; v.play().catch(() => { }); } }
  const vframes = f => new Promise((ok, no) => { const v = document.createElement('video'), u = URL.createObjectURL(f); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u; const out = [];
    v.onerror = () => { URL.revokeObjectURL(u); no(new Error('vídeo ilegível')); };
    v.onloadedmetadata = async () => { const n = 10, d = v.duration || 1; for (let i = 0; i < n; i++) { v.currentTime = Math.min(d - 0.05, (i + 0.5) * d / n); await new Promise(r => { v.onseeked = r; }); const c = document.createElement('canvas'), k = Math.min(1, 640 / (v.videoWidth || 640)); c.width = (v.videoWidth || 640) * k; c.height = (v.videoHeight || 480) * k; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); out.push(c.toDataURL('image/jpeg', 0.88)); } URL.revokeObjectURL(u); ok(out); }; });
  const arrow = d => d === 'pos' ? '⬅' : '➡';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const dirTxt = d => d === 'pos' ? 'Vire o rosto para a ESQUERDA da tela' : 'Vire o rosto para a DIREITA da tela';
  const vid = () => `<div style="position:relative;max-width:320px;margin:10px auto"><video id="fcv" playsinline muted style="width:100%;border-radius:14px;background:#000;transform:scaleX(-1)"></video><div id="fcm" class="mu" style="position:absolute;left:0;right:0;bottom:8px;text-align:center;color:#fff;font-weight:700;text-shadow:0 1px 3px #000">${ES(F.msg || '')}</div></div>`;
  const say = t => { F.msg = t; const e = $('#fcm'); if (e) e.textContent = E(t); };
  async function loadSt() { try { F.st = await api('/me/face'); } catch { F.st = null; } if (S.view === 'cfg') render(); return F.st; }
  async function grab2() { // quadro 1 de frente, quadro 2 virado para o lado do desafio
    F.ch = await (await fetch('/api/face/challenge')).json(); say('Reconhecendo…'); await sleep(1400); const a = shot($('#fcv'));
    say(F.ch.dir === 'pos' ? '⬅ Vire o rosto devagar' : 'Vire o rosto devagar ➡'); await sleep(2200); const b = shot($('#fcv')); return [a, b];
  }
  /* ---- Cadastro: janela própria (não depende do render da página) ---- */
  const css2 = document.createElement('style'); css2.textContent = '#fenr{position:fixed;inset:0;z-index:90;background:rgba(10,20,32,.62);display:flex;align-items:flex-end;justify-content:center;padding:0}#fenr .fb{background:#fff;color:#16222b;width:100%;max-width:440px;max-height:92vh;overflow:auto;border-radius:20px 20px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));box-sizing:border-box;font-size:15px;line-height:1.4}@media(min-width:600px){#fenr{align-items:center}#fenr .fb{border-radius:20px}}#fenr h3{margin:0 0 6px;font-size:18px}#fenr p{margin:6px 0;font-size:14px;color:#47606e}#fenr .fv{position:relative;width:200px;height:200px;margin:10px auto;border-radius:50%;overflow:hidden;background:#0c1620;box-shadow:0 0 0 3px #5cc8ff}#fenr .fv video{width:100%;height:100%;object-fit:cover;transform:scaleX(-1)}#fenr .fv b{position:absolute;left:0;right:0;bottom:12px;text-align:center;color:#fff;font-size:13px;text-shadow:0 1px 3px #000}#fenr .th{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0}#fenr .th img{width:44px;height:44px;object-fit:cover;border-radius:8px}#fenr .rw{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}#fenr .bt{flex:1 1 140px;padding:11px 12px;border-radius:12px;border:1px solid #c4d3dc;background:#f3f8fb;color:#16222b;font-size:14px;font-weight:600;text-align:center;cursor:pointer}#fenr .bt.pr{background:#2d7fb8;border-color:#2d7fb8;color:#fff}#fenr .bt[disabled]{opacity:.45}#fenr input[type=password]{width:100%;box-sizing:border-box;padding:11px;border-radius:10px;border:1px solid #c4d3dc;font-size:16px;margin:4px 0 8px}#fenr .ck{display:flex;gap:10px;align-items:flex-start;font-size:13px;color:#33495a;margin:6px 0}#fenr .ck input{margin-top:3px;width:18px;height:18px;flex:none}#fenr .er{color:#c0392b;font-size:13px;min-height:18px;margin:4px 0}'; document.head.appendChild(css2);
  const skipKey = () => 'face_skip_' + (S.me && S.me.id), later = () => { try { localStorage.setItem(skipKey(), String(Date.now())); } catch { } };
  function openEnroll(fromPrompt) {
    closeEnroll(); F.imgs = []; F.from = !!fromPrompt; F.busy = false;
    const d = document.createElement('div'); d.id = 'fenr'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); document.body.appendChild(d); drawEnroll();
  }
  function closeEnroll(skip) { stop(); const d = $('#fenr'); if (d) d.remove(); if (skip && F.from) later(); F.from = false; }
  function drawEnroll() {
    const d = $('#fenr'); if (!d) return; const pw = $('#fpw') ? $('#fpw').value : '', cc = $('#fcc') ? $('#fcc').checked : false, er = F.err || '';
    d.innerHTML = `<div class="fb"><h3>🙂 ${ES('Entrar com o rosto')}</h3><p>${ES('Cadastre seu rosto para entrar sem digitar a senha. Só um modelo numérico é guardado, cifrado; a foto é descartada.')}</p>${F.stream ? `<div class="fv"><video id="fcv" playsinline muted></video><b id="fcm">${ES(F.msg || '')}</b></div>` : ''}<div class="th">${F.imgs.map(x => `<img src="${x}" alt="">`).join('')}</div>
<div class="rw"><button class="bt" data-fa="cam" ${F.busy ? 'disabled' : ''}>📷 ${ES(F.stream ? 'Capturando…' : 'Usar a câmera')}</button><label class="bt" style="margin:0">🎞 ${ES('Foto ou vídeo')}<input type="file" accept="image/*,video/*" multiple hidden data-fa="file"></label></div>
<label for="fpw" style="font-weight:600;font-size:13px">${ES('Confirme sua senha')}</label><input id="fpw" type="password" autocomplete="current-password" value="${pw.replace(/"/g, '&quot;')}">
<label class="ck"><input id="fcc" type="checkbox" ${cc ? 'checked' : ''}><span>${ES('Autorizo o uso do meu rosto (dado biométrico sensível) somente para entrar no Talk.M3D. Posso remover quando quiser.')}</span></label>
<div class="er" role="alert">${ES(er)}</div><div class="rw"><button class="bt pr" data-fa="save" ${F.imgs.length >= 2 && !F.busy ? '' : 'disabled'}>${ES(F.busy ? 'Salvando…' : 'Salvar')} ${F.imgs.length ? '(' + F.imgs.length + ')' : ''}</button><button class="bt" data-fa="close">${ES(F.from ? 'Agora não' : 'Cancelar')}</button></div>${F.from ? `<p style="text-align:center"><a href="#" data-fa="never" style="font-size:12px">${ES('Não perguntar mais')}</a></p>` : ''}</div>`;
    const v = $('#fcv'); if (v && F.stream) { v.srcObject = F.stream; v.play().catch(() => { }); }
  }
  async function autoCapture() { // 8 quadros em ~6 s, guiando o movimento
    F.err = ''; F.imgs = []; F.busy = true; F.msg = 'Olhe de frente'; try { await cam(); } catch { F.stream = null; F.busy = false; F.err = 'Não consegui abrir a câmera. Permita o acesso nas configurações do navegador.'; return drawEnroll(); }
    drawEnroll(); await sleep(900); const tx = ['Olhe de frente', 'Olhe de frente', 'Vire um pouco para a esquerda', 'Volte ao centro', 'Vire um pouco para a direita', 'Volte ao centro', 'Olhe de frente', 'Olhe de frente'];
    for (let i = 0; i < 8; i++) { say(tx[i]); await sleep(750); const v = $('#fcv'); if (!v || !F.stream) break; F.imgs.push(shot(v)); }
    stop(); F.busy = false; F.msg = ''; drawEnroll();
  }
  document.addEventListener('click', async e => {
    const t = e.target.closest && e.target.closest('[data-fa]'); if (!t) return; const a = t.dataset.fa;
    if (a === 'file') return; e.preventDefault();
    if (a === 'cam') { if (!F.busy) { if (!navigator.mediaDevices) { F.err = 'Câmera indisponível neste navegador'; return drawEnroll(); } autoCapture(); } }
    else if (a === 'close') closeEnroll(true);
    else if (a === 'never') { try { localStorage.setItem(skipKey(), '9999999999999'); } catch { } closeEnroll(); }
    else if (a === 'save') {
      const pw = $('#fpw').value; F.err = ''; if (!pw) { F.err = 'Digite sua senha para confirmar'; return drawEnroll(); } if (!$('#fcc').checked) { F.err = 'É preciso concordar com o uso do rosto'; return drawEnroll(); }
      F.busy = true; drawEnroll();
      try { await api('/me/face/enroll', { m: 'POST', b: { password: pw, consent: true, images: F.imgs } }); closeEnroll(); toast('Reconhecimento facial cadastrado'); await loadSt(); }
      catch (x) { F.busy = false; F.err = x.message; drawEnroll(); }
    }
  });
  document.addEventListener('change', async e => {
    const t = e.target; if (!t || !t.dataset || t.dataset.fa !== 'file') return; F.err = ''; F.busy = true; F.msg = ''; drawEnroll();
    try { for (const f of [...t.files].slice(0, 5)) { if ((f.type || '').startsWith('video/') || /\.(mov|mp4|webm)$/i.test(f.name)) F.imgs.push(...(await vframes(f))); else F.imgs.push(await file(f)); } F.imgs = F.imgs.slice(0, 12); } catch { F.err = 'Não consegui ler o arquivo'; }
    F.busy = false; drawEnroll();
  });
  A.faceon = () => openEnroll(false);
  A.faceoff = () => run(async () => { if (!confirm('Remover o cadastro facial?')) return; await api('/me/face', { m: 'DELETE' }); await loadSt(); });
  // Oferece o cadastro logo após o login, se ainda não houver (repete a cada 7 dias se o usuário adiar)
  const offer = async () => {
    if (!S.me || S.me.must_change || F.offered === S.me.id) return; F.offered = S.me.id;
    let at = 0; try { at = Number(localStorage.getItem(skipKey())) || 0; } catch { } if (Date.now() - at < 7 * 864e5) return;
    const st = await loadSt(); if (!st || st.enrolled) return; if (!st.engine) { if (S.me.role === 'admin') toast('Reconhecimento facial: motor não instalado no servidor'); return; } openEnroll(true);
  };
  const _al = afterLogin; afterLogin = async function () { await _al(); setTimeout(() => offer().catch(() => { }), 1500); };
  // Entrada pela tela de login
  A.facelogin = () => run(async () => {
    const lg = ($('#em').value || '').trim();
    if (!navigator.mediaDevices) { S.err = 'Câmera indisponível neste navegador'; return render(); }
    F.mode = 'login'; F.login = lg; F.msg = ''; S.err = ''; F.pw = $('#pw').value; render(); try { await cam(); await sleep(700); const fr = await grab2(); say('Confirmando…');
      await api('/login/face', { m: 'POST', b: { login: lg || undefined, challenge: F.ch.id, frames: fr, password: F.pw || undefined } }); stop(); F.mode = ''; S.err = ''; S.me = await api('/me'); await afterLogin();
    } catch (e) { stop(); F.mode = ''; S.err = e.message + (/informe também a senha/.test(e.message) ? ' Digite a senha no campo acima e toque de novo em "Entrar com o rosto".' : ''); } render(); const em = $('#em'); if (em && !S.me) em.value = lg;
  });
  A.facelc = () => { stop(); F.mode = ''; render(); };
  const _l = typeof loginH === 'function' ? loginH : null;
  if (_l) loginH = function () {
    let h = _l(); const ok = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const box = F.mode === 'login' ? `<div class="fqd" data-a="facelc" role="status" aria-live="polite" title="${E('Toque para cancelar')}"><video id="fcv" playsinline muted></video><span id="fcm">${ES(F.msg || 'Verificando…')}</span></div>` : (ok ? `<button type="button" class="gbtn" data-a="facelogin" style="width:100%;margin-top:8px">📷 ${ES('Entrar com o rosto')}</button>` : '');
    return h.replace('</form>', '</form>' + box);
  };
  const _d = typeof dskCard === 'function' ? dskCard : null;
  if (_d) dskCard = function () {
    if (!F.st) loadSt(); const s = F.st || {};
    const body = s.enrolled ? `<p>✅ ${ES('Cadastrado')} (${s.n} ${ES('foto(s)')}).${s.last ? ' ' + ES('Último uso') + ': ' + new Date(s.last).toLocaleString() : ''}</p><button class="gbtn" data-a="faceon">${ES('Refazer cadastro')}</button> <button class="gbtn" data-a="faceoff">${ES('Remover')}</button>`
      : `<p class="mu">${ES('Entre sem digitar a senha: o sistema reconhece o seu rosto e pede que você vire a cabeça para confirmar que é uma pessoa de verdade.')}${s.engine === false ? ' ⚠ ' + ES('O servidor ainda não tem o motor de reconhecimento instalado (peça ao administrador).') : ''}</p><button class="pbtn" data-a="faceon">${ES('Cadastrar meu rosto')}</button>`;
    return _d() + `<div class="cd dtt" style="margin-top:12px"><h3>${ES('Login por reconhecimento facial')}</h3>${body}</div>`;
  };
})();
