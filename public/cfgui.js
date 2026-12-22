/* Configurações compactas e responsivas: cada cartão vira uma seção recolhível, em grade (1 coluna no celular, 2+ no desktop).
   O estado aberto/fechado é lembrado neste aparelho. Envolve o CENTER.cfg final, então vale para os cartões de todos os módulos. */
(() => {
  const st = document.createElement('style');
  st.textContent = '.cfgg{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:10px;align-items:start}.cfgg>.cd{margin:0!important}.cfgd{padding:0!important;container-type:inline-size}.cfgd>summary{list-style:none;cursor:pointer;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;gap:8px;-webkit-tap-highlight-color:transparent}.cfgd>summary::-webkit-details-marker{display:none}.cfgd>summary h3{margin:0!important;font-size:15px}.cfgd>summary::after{content:"▾";opacity:.55;transition:transform .15s}.cfgd[open]>summary::after{transform:rotate(180deg)}.cfgd[open]>summary{border-bottom:1px solid rgba(120,140,155,.2)}.cfgb{padding:6px 14px 12px;font-size:14px}.cfgb p{margin:4px 0;font-size:13px}.cfgb h4{margin:8px 0 2px!important;font-size:13px}.cfgb .chk{font-size:13px;margin:2px 0!important}.cfgb input[type=range]{width:100%}.cfgb button{font-size:13px}@container (min-width:460px){.cfgb .chk{display:inline-flex;width:48%;vertical-align:top}}';
  document.head.appendChild(st);
  const KEY = 'cfg_open', get = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { 0: 1 }; } catch { return { 0: 1 }; } };
  const prev = CENTER.cfg;
  CENTER.cfg = function () {
    const html = prev.apply(this, arguments), t = document.createElement('template'); t.innerHTML = html;
    const cv = t.content.querySelector('.cv'); if (!cv) return html; const op = get(), g = document.createElement('div'); g.className = 'cfgg';
    [...cv.querySelectorAll(':scope > .cd')].forEach((c, i) => {
      const h = c.querySelector('h3'); if (!h) return g.appendChild(c);
      const d = document.createElement('details'), s = document.createElement('summary'), b = document.createElement('div');
      d.className = 'cd cfgd'; d.dataset.k = i; if (op[i]) d.open = true; s.appendChild(h); b.className = 'cfgb'; while (c.firstChild) b.appendChild(c.firstChild);
      d.appendChild(s); d.appendChild(b); g.appendChild(d); c.remove();
    });
    cv.appendChild(g); return t.innerHTML;
  };
  document.addEventListener('toggle', e => { const d = e.target; if (!d.classList || !d.classList.contains('cfgd')) return; const o = get(); if (d.open) o[d.dataset.k] = 1; else delete o[d.dataset.k]; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { } }, true);
})();
