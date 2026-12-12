/* Metas comerciais · proposta rev05 · casca comum às três opções de tela */
import * as C from './core.js';
const { $, $$, esc, I, RM } = C;

const MODS = { a: () => import('./opt-a.js'), b: () => import('./opt-b.js'), c: () => import('./opt-c.js') };
const NAMES = { a: 'Planilha em cascata', b: 'Assistente por etapas', c: 'Divisor visual' };
let cur = null, curOpt = null, trailOn = -1;

/* ================= menu flutuante compartilhado ================= */
const fx = $('#fxMenu'); let fxAnchor = null;
function menu(anchor, items) {
  if (fxAnchor === anchor && !fx.classList.contains('hide')) { closeMenu(); return; }
  closeMenu(); fxAnchor = anchor; anchor.setAttribute('aria-expanded', 'true');
  fx.innerHTML = items.map((it, i) => it.sep ? '<div class="sep"></div>' : it.head ? `<span class="lbl">${esc(it.head)}</span>` : `<button role="menuitem" data-i="${i}"${it.disabled ? ' disabled' : ''}>${it.html || esc(it.label)}${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</button>`).join('');
  fx.classList.remove('hide');
  const r = anchor.getBoundingClientRect(), w = fx.offsetWidth, h = fx.offsetHeight;
  let x = Math.min(r.left, innerWidth - w - 8), y = r.bottom + 6; if (y + h > innerHeight - 8) y = Math.max(8, r.top - h - 6);
  fx.style.left = Math.max(8, x) + 'px'; fx.style.top = y + 'px';
  fx.onclick = e => { const b = e.target.closest('button[data-i]'); if (!b) return; const it = items[+b.dataset.i]; closeMenu(); it.fn && it.fn(); };
  const f = fx.querySelector('button:not([disabled])'); if (f) f.focus();
}
function closeMenu() { if (fxAnchor) { fxAnchor.setAttribute('aria-expanded', 'false'); } fx.classList.add('hide'); const a = fxAnchor; fxAnchor = null; return a; }
document.addEventListener('pointerdown', e => {
  if (!fx.classList.contains('hide') && !fx.contains(e.target) && e.target !== fxAnchor && !(fxAnchor && fxAnchor.contains(e.target))) closeMenu();
  if (!$('#exMenu').classList.contains('hide') && !e.target.closest('.menu')) toggleLab(false);
});
fx.addEventListener('keydown', e => {
  const bs = [...fx.querySelectorAll('button:not([disabled])')], i = bs.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
  if (e.key === 'Escape') { const a = closeMenu(); if (a) a.focus(); }
});

/* ================= trilha da cascata ================= */
function renderTrail() {
  const tr = $('#trail'); tr.classList.toggle('hide', !curOpt);
  const top = C.get('emp', 'v'), topU = C.get('emp', 'u');
  if (!tr.children.length) tr.innerHTML = C.LVP.map((n, l) => `<button class="tcell" data-l="${l}"><span class="lv"><span class="nm"></span><span class="ckw"></span></span><span class="v" id="trv${l}"></span><span class="s"></span><span class="m"><span></span></span></button>`).join('');
  C.LVP.forEach((n, l) => {
    const b = tr.children[l], cnt = C.LEVELS[l].length;
    b.querySelector('.nm').textContent = l === 0 ? 'Empresa' : `${n} · ${cnt}`;
    b.classList.toggle('on', l === trailOn);
    let s, r, cls = '', withMeta;
    if (l === 0) { s = top || 0; r = top ? 1 : 0; withMeta = top != null; b.querySelector('.s').textContent = topU != null ? `${C.nf.format(topU)} un. · ${C.MODELS.length} modelos` : 'sem meta definida'; cls = top ? 'full' : ''; }
    else {
      const ls = C.levelSum(l, 'v'); s = ls.s; r = top ? s / top : 0; withMeta = ls.n;
      cls = top && s === top ? 'full' : top && s > top ? 'over' : '';
      const us = C.levelSum(l, 'u').s;
      b.querySelector('.s').textContent = top ? `${C.pct(r)} · ${C.nf.format(us)} un. · ${ls.n}/${cnt} com meta` : `${ls.n}/${cnt} com meta`;
    }
    C.tween(b.querySelector('.v'), s, v => 'R$ ' + C.compact(v), 'trail' + l);
    const m = b.querySelector('.m span'); m.style.width = Math.min(100, r * 100) + '%'; m.className = cls;
    b.querySelector('.ckw').innerHTML = cls === 'full' && l > 0 ? `<span class="ck" title="Fecha com a empresa">${I.check}</span>` : '';
    b.setAttribute('aria-label', `${n}: ${C.money(s)}${l ? ', ' + C.pct(r) + ' da meta da empresa' : ''}`);
  });
}
$('#trail').addEventListener('click', e => { const b = e.target.closest('.tcell'); if (b && cur && cur.onLevel) cur.onLevel(+b.dataset.l); });
const setTrailOn = l => { trailOn = l; $$('#trail .tcell').forEach((b, i) => b.classList.toggle('on', i === l)); };

/* ================= tela de escolha ================= */
const PV = {
  a: `<svg viewBox="0 0 320 190" aria-hidden="true"><rect x="22" y="20" width="276" height="150" rx="10" fill="var(--jv-panel-solid)" stroke="var(--jv-line-2)"/>
    <rect x="22" y="20" width="276" height="22" rx="10" fill="var(--jv-panel-2)"/>${[0, 1, 2, 3, 4, 5].map(i => { const y = 50 + i * 19, d = i * 0.18; return `<rect x="${32 + (i > 1 ? 12 : 0) + (i > 2 ? 12 : 0)}" y="${y + 4}" width="${70 - (i > 1 ? 12 : 0) - (i > 2 ? 12 : 0)}" height="7" rx="3" fill="var(--jv-fg-3)" opacity=".55"/>
    ${[0, 1, 2, 3].map(j => `<rect x="${122 + j * 44}" y="${y + 2}" width="38" height="11" rx="3" fill="var(--jv-bg-2)" stroke="var(--jv-line-2)"/><rect class="fillr" style="--d:${(d + j * 0.08).toFixed(2)}s" x="${123 + j * 44}" y="${y + 3}" width="36" height="9" rx="2" fill="url(#gradRBh)" opacity="${j === 0 ? .9 : .55}"/>`).join('')}`; }).join('')}
    <rect class="scan" x="22" y="40" width="276" height="2" fill="var(--jv-arc)" opacity=".8"/></svg>`,
  b: `<svg viewBox="0 0 320 190" aria-hidden="true"><line x1="50" y1="40" x2="270" y2="40" stroke="var(--jv-line-2)" stroke-width="3" stroke-linecap="round"/><rect class="prog" x="50" y="38.5" width="220" height="3" rx="1.5" fill="url(#gradRBh)"/>
    ${[0, 1, 2, 3, 4].map(i => `<rect class="stp" style="--d:${(i * 0.8).toFixed(1)}s" x="${50 + i * 55 - 9}" y="31" width="18" height="18" rx="4" transform="rotate(45 ${50 + i * 55} 40)"/>`).join('')}
    <rect x="40" y="70" width="240" height="98" rx="10" fill="var(--jv-panel-solid)" stroke="var(--jv-line-2)"/>
    ${[0, 1, 2].map(i => `<rect x="54" y="${86 + i * 26}" width="56" height="8" rx="3" fill="var(--jv-fg-3)" opacity=".55"/><rect x="122" y="${85 + i * 26}" width="100" height="10" rx="5" fill="var(--jv-bg-2)" stroke="var(--jv-line-2)"/><rect class="fillr" style="--d:${(0.3 + i * 0.25).toFixed(2)}s" x="122" y="${85 + i * 26}" width="${[78, 46, 30][i]}" height="10" rx="5" fill="${C.CAT[i]}"/><rect x="232" y="${84 + i * 26}" width="36" height="12" rx="3" fill="var(--jv-bg-2)" stroke="var(--jv-line-2)"/>`).join('')}</svg>`,
  c: `<svg viewBox="0 0 320 190" aria-hidden="true"><text x="30" y="40" fill="var(--jv-fg)" font-family="Chakra Petch,sans-serif" font-size="20" font-weight="600">R$ 400 mi</text>
    <rect x="30" y="58" width="260" height="40" rx="9" fill="var(--jv-bg-2)" stroke="var(--jv-line-2)"/>
    <rect class="growA" x="31" y="59" width="104" height="38" rx="8" fill="${C.CAT[0]}" opacity=".55"/>
    <g class="slideA"><rect x="135" y="59" width="78" height="38" fill="${C.CAT[1]}" opacity=".55"/><rect x="133" y="52" width="4" height="52" rx="2" fill="var(--jv-fg)"/><rect x="129" y="72" width="12" height="12" rx="3" transform="rotate(45 135 78)" fill="url(#gradRB)"/></g>
    <g class="slideB"><rect x="213" y="59" width="76" height="38" rx="8" fill="${C.CAT[2]}" opacity=".55"/><rect x="211" y="52" width="4" height="52" rx="2" fill="var(--jv-fg)"/><rect x="207" y="72" width="12" height="12" rx="3" transform="rotate(45 213 78)" fill="url(#gradRB)"/></g>
    ${[0, 1, 2].map(i => `<rect x="${30 + i * 89}" y="116" width="82" height="52" rx="8" fill="var(--jv-panel-solid)" stroke="var(--jv-line-2)"/><rect x="${30 + i * 89}" y="116" width="82" height="3" fill="${C.CAT[i]}"/><rect x="${40 + i * 89}" y="128" width="44" height="7" rx="3" fill="var(--jv-fg-3)" opacity=".55"/><rect x="${40 + i * 89}" y="145" width="62" height="13" rx="3" fill="var(--jv-bg-2)" stroke="var(--jv-line-2)"/>`).join('')}</svg>`
};
const CARDS = [
  ['a', 'Planilha em cascata', 'Toda a estrutura numa grade só, do jeito do Excel: empresa no topo e vendedores na base, com valor, unidades, famílias e modelos lado a lado.', ['Quem já trabalha em planilha', 'Colar um bloco direto do Excel', 'Ver e corrigir tudo de uma vez']],
  ['b', 'Assistente por etapas', 'Um passo por nível: define a empresa, divide entre diretorias, gerências, filiais e vendedores. Cada etapa tem métodos prontos e um botão para fazer tudo de uma vez.', ['Quem preenche uma vez por ano', 'Guiar sem treinamento', 'Não esquecer nenhum nível']],
  ['c', 'Divisor visual', 'Uma unidade por vez: arraste as divisórias da barra para dividir a meta entre os de baixo e veja os equipamentos acompanharem. Clique num cartão para descer um nível.', ['Gerente e diretor ajustando a divisão', 'Enxergar a proporção de cada um', 'Ajustes finos rápidos']]
];
function renderHome(root) {
  root.innerHTML = `<section class="home">
    <div class="hd stagger"><span class="eb" style="--i:0">Proposta rev05 · escolha a experiência</span>
      <h2 style="--i:1">Como você prefere <em>distribuir as metas de 2027</em>?</h2>
      <p class="lead" style="--i:2">Três telas, os mesmos dados. O que você preenche numa opção aparece nas outras, então dá para comparar com o mesmo cenário: Indaiatuba com 8 vendedores, São José dos Campos com 2 e Duque de Caxias com 2.</p></div>
    <div class="ocards stagger">${CARDS.map(([k, t, d, best], i) => `<button class="ocard" data-go="${k}" style="--i:${i + 3}"><div class="pv">${PV[k]}</div><div class="bd"><div class="ttl"><b>${k.toUpperCase()}</b><h3>${t}</h3></div><p>${d}</p><span class="lbl" style="margin-top:4px">Melhor para</span><ul>${best.map(b => `<li>${b}</li>`).join('')}</ul><span class="go">Abrir a opção ${k.toUpperCase()}${I.chev}</span></div></button>`).join('')}</div>
    <div class="foot"><span>Atalhos: <span class="kbd">1</span> <span class="kbd">2</span> <span class="kbd">3</span> trocam de opção · <span class="kbd">Ctrl</span>+<span class="kbd">Z</span> desfaz.</span><span class="sp"></span><span>Na integração, a estrutura (diretorias, gerências, filiais, vendedores) e o catálogo de equipamentos vêm da base.</span></div>
  </section>`;
  root.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  return { render() { }, unmount() { } };
}

/* ================= troca de opção ================= */
const api = { menu, closeMenu, setTrailOn, go: (o, x) => go(o, x) };
let seq = 0;
async function go(opt, extra) {
  opt = opt || ''; const my = ++seq;
  if (opt === curOpt && cur) { if (extra && extra.goto && cur.goto) cur.goto(extra.goto); return; }
  const mod = opt ? await MODS[opt]() : null; if (my !== seq) return;
  const swap = () => {
    if (cur && cur.unmount) cur.unmount(); closeMenu();
    const v = $('#view'); v.innerHTML = ''; v.className = ''; curOpt = opt; C.UI.opt = opt; trailOn = -1;
    $$('#optSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.opt === opt)));
    document.title = (opt ? `${opt.toUpperCase()} · ${NAMES[opt]} · ` : '') + 'Metas comerciais · Portal IRMEN (proposta rev05)';
    cur = opt ? mod.mount(v, api) : renderHome(v);
    renderTrail(); if (extra && extra.goto && cur.goto) cur.goto(extra.goto);
    if (location.hash.slice(1) !== opt) history.replaceState(null, '', opt ? '#' + opt : location.pathname + location.search);
    C.save();
  };
  if (document.startViewTransition && !RM) document.startViewTransition(swap);
  else { swap(); $('#view').classList.add('enter'); }
  scrollTo({ top: 0 });
}
$('#optSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.opt); });
addEventListener('hashchange', () => go(location.hash.slice(1)));

/* ================= tema, laboratório, desfazer, revisão ================= */
function setTheme(t) { C.UI.theme = t; document.documentElement.dataset.theme = t; $$('#themeSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === t))); C.save(); }
$('#themeSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const apply = () => setTheme(b.dataset.t); if (document.startViewTransition && !RM) document.startViewTransition(apply); else apply(); });
function toggleLab(on) { $('#exMenu').classList.toggle('hide', !on); $('#exBtn').setAttribute('aria-expanded', String(on)); if (on) $('#exMenu button').focus(); }
$('#exBtn').onclick = () => toggleLab($('#exMenu').classList.contains('hide'));
$('#exMenu').addEventListener('click', e => {
  const b = e.target.closest('[data-ex]'); if (!b) return; toggleLab(false); const k = b.dataset.ex;
  if (k === 'example') C.act('Exemplo em andamento restaurado.', () => C.example());
  else if (k === 'top') C.act('Só a meta da empresa: agora é distribuir.', () => C.topOnly());
  else if (k === 'clear') C.act('Tudo em branco.', () => C.setT({}));
  else {
    C.restructure(k);
    C.toast({ g1: 'Estrutura: 1 gerência para as 3 filiais.', g3: 'Estrutura: 1 gerência por filial.', d2: 'Estrutura: 2 diretorias.', add: 'Vendedor incluído na Filial Indaiatuba.', rem: 'Vendedor removido da Filial Indaiatuba.' }[k]);
  }
});
$('#undoBtn').onclick = () => C.doUndo();
$('#reviewBtn').onclick = () => C.openReview();
$('#scrim').onclick = () => C.closeReview();
$('#modal').addEventListener('click', e => {
  if (e.target.closest('[data-mclose]')) C.closeReview();
  const g = e.target.closest('[data-goto]'); if (g) { C.closeReview(); const id = g.dataset.goto; if (cur && cur.goto && curOpt) cur.goto(id); else go('c', { goto: id }); }
  if (e.target.closest('[data-mdraft]')) { C.save(); C.closeReview(); C.toast('Rascunho salvo neste navegador.'); }
  if (e.target.closest('[data-mconfirm]')) { C.closeReview(); C.toast('Simulação: no Portal, aqui as metas seriam gravadas com motivo e revisão.'); }
});
$('#toast').addEventListener('click', e => { if (e.target.closest('[data-undo]')) { C.doUndo(); $('#toast').classList.remove('on'); } });
document.addEventListener('keydown', e => {
  const typing = e.target.matches && e.target.matches('input,textarea,select');
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !(typing && e.target.type === 'search')) { e.preventDefault(); C.doUndo(); return; }
  if (e.key === 'Escape') { if (!$('#modal').classList.contains('hide')) C.closeReview(); else if (!$('#exMenu').classList.contains('hide')) { toggleLab(false); $('#exBtn').focus(); } }
  if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && $('#modal').classList.contains('hide')) { const o = { 1: 'a', 2: 'b', 3: 'c', 0: '' }[e.key]; if (o != null) go(o); }
});

/* ================= início ================= */
const had = C.load(); C.indexOrg(); if (!had) C.example();
setTheme(C.UI.theme === 'light' ? 'light' : 'dark');
C.bindNumberInputs();
C.onChange((full, src) => { renderTrail(); if (cur && cur.render) cur.render(full, src); });
const h = location.hash.slice(1); go(MODS[h] ? h : '');
