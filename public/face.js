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
  const dirTxt = d => d === 'pos' ? 'Vire o rosto para a ESQUERDA da tela' : 'Vire o rosto para a DIREITA da tela';
  const vid = () => `<div style="position:relative;max-width:320px;margin:10px auto"><video id="fcv" playsinline muted style="width:100%;border-radius:14px;background:#000;transform:scaleX(-1)"></video><div id="fcm" class="mu" style="position:absolute;left:0;right:0;bottom:8px;text-align:center;color:#fff;font-weight:700;text-shadow:0 1px 3px #000">${ES(F.msg || '')}</div></div>`;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const say = t => { F.msg = t; const e = $('#fcm'); if (e) e.textContent = E(t); };
  async function loadSt() { try { F.st = await api('/me/face'); } catch { F.st = null; } render(); }
  async function grab2() { // quadro 1 de frente, quadro 2 virado para o lado do desafio
    F.ch = await (await fetch('/api/face/challenge')).json(); say('Reconhecendo…'); await sleep(1400); const a = shot($('#fcv'));
    say(F.ch.dir === 'pos' ? '⬅ Vire o rosto devagar' : 'Vire o rosto devagar ➡'); await sleep(2200); const b = shot($('#fcv')); return [a, b];
  }
  A.faceon = () => run(async () => { if (!navigator.mediaDevices) return toast('Câmera indisponível neste navegador'); F.mode = 'enroll'; F.imgs = []; F.msg = ''; render(); await cam(); });
  A.faceshot = () => run(async () => { const v = $('#fcv'); if (!v) return; F.imgs.push(shot(v)); F.msg = F.imgs.length + ' foto(s) capturada(s)'; render(); if (F.mode === 'enroll') await cam(); });
  A.facefile = (p, el) => run(async () => { for (const f of [...el.files].slice(0, 5)) { if ((f.type || '').startsWith('video/') || /\.(mov|mp4|webm)$/i.test(f.name)) F.imgs.push(...(await vframes(f))); else F.imgs.push(await file(f)); } F.imgs = F.imgs.slice(0, 12); el.value = ''; F.mode = 'enroll'; render(); });
  A.facecancel = () => { stop(); F.mode = ''; F.imgs = []; render(); };
  A.facesave = () => run(async () => {
    const pw = $('#fpw').value; if (!pw) return toast('Digite sua senha para confirmar');
    if (!$('#fcc').checked) return toast('É preciso concordar com o uso do rosto');
    try { await api('/me/face/enroll', { m: 'POST', b: { password: pw, consent: true, images: F.imgs } }); toast('Reconhecimento facial cadastrado'); stop(); F.mode = ''; F.imgs = []; await loadSt(); } catch (e) { toast(e.message); }
  });
  A.faceoff = () => run(async () => { if (!confirm('Remover o cadastro facial?')) return; await api('/me/face', { m: 'DELETE' }); await loadSt(); });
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
  if (_d) {
    dskCard = function () {
      if (!F.st && F.mode !== 'enroll') loadSt();
      const s = F.st || {}; let body;
      if (F.mode === 'enroll') body = `<p class="mu">${ES('Tire fotos do seu rosto ou envie um vídeo curto virando a cabeça devagar (os quadros ruins são descartados). Só o modelo numérico do rosto é guardado, cifrado; a foto é descartada.')}</p>${F.stream ? vid() : ''}<div>${F.imgs.map(x => `<img src="${x}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:10px;margin:2px">`).join('')}</div><div style="margin:8px 0">${F.stream ? `<button class="gbtn" data-a="faceshot">📷 ${ES('Tirar foto')}</button> ` : ''}<label class="gbtn" style="cursor:pointer">${ES('Enviar foto ou vídeo')}<input type="file" accept="image/*,video/*" multiple hidden data-i="facefile"></label></div><label for="fpw">${ES('Confirme sua senha')}</label><input id="fpw" type="password" autocomplete="current-password"><label style="display:flex;gap:8px;align-items:flex-start;margin:8px 0"><input id="fcc" type="checkbox"> <span>${ES('Autorizo o uso do meu rosto (dado biométrico sensível) apenas para entrar no Talk.M3D. Posso remover a qualquer momento.')}</span></label><button class="pbtn" data-a="facesave" ${F.imgs.length ? '' : 'disabled'}>${ES('Salvar')}</button> <button class="gbtn" data-a="facecancel">${ES('Cancelar')}</button>`;
      else if (s.enrolled) body = `<p>✅ ${ES('Cadastrado')} (${s.n} ${ES('foto(s)')}).${s.last ? ' ' + ES('Último uso') + ': ' + new Date(s.last).toLocaleString() : ''}</p><button class="gbtn" data-a="faceon">${ES('Refazer cadastro')}</button> <button class="gbtn" data-a="faceoff">${ES('Remover')}</button>`;
      else body = `<p class="mu">${ES('Entre sem digitar a senha: o sistema reconhece o seu rosto e pede que você vire a cabeça para confirmar que é uma pessoa de verdade.')}${s.engine === false ? ' ⚠ ' + ES('O servidor ainda não tem o motor de reconhecimento instalado (peça ao administrador).') : ''}</p><button class="pbtn" data-a="faceon">${ES('Cadastrar meu rosto')}</button>`;
      return _d() + `<div class="cd dtt" style="margin-top:12px"><h3>${ES('Login por reconhecimento facial')}</h3>${body}</div>`;
    };
  }
  document.addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.i === 'facefile') A.facefile(null, t); });
})();
