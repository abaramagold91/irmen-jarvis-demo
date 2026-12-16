/* Central de metas · proposta rev06 · casca: trilha/etapas, Mesa e Planilha, ações rápidas */
import * as C from './core.js';
const { $, $$, esc, I } = C;

const VIEWS = { mesa: () => import('./mesa.js'), planilha: () => import('./opt-a.js') };
const STEPS = ['Empresa', 'Diretorias', 'Gerências', 'Filiais', 'Vendedores', 'Revisão'];
let cur = null, view = null, trailOn = -1;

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
function closeMenu() { if (fxAnchor) fxAnchor.setAttribute('aria-expanded', 'false'); fx.classList.add('hide'); const a = fxAnchor; fxAnchor = null; return a; }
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

/* ================= trilha = etapas da cascata ================= */
function renderTrail() {
  const tr = $('#trail'), top = C.get('emp', 'v'), topU = C.get('emp', 'u');
  if (!tr.children.length) tr.innerHTML = STEPS.map((n, l) => `<button class="tcell" data-l="${l}"><span class="lv"><span class="no">${l + 1}</span><span class="nm"></span><span class="ckw"></span></span><span class="v" id="trv${l}"></span><span class="s"></span><span class="m"><span></span></span></button>`).join('');
  STEPS.forEach((n, l) => {
    const b = tr.children[l]; b.classList.toggle('on', l === trailOn);
    let s, r, cls = '';
    if (l === 5) {
      const P = C.pendings().length, vend = C.LEVELS[C.LEAF].filter(x => C.get(x.id, 'v') != null).length;
      b.querySelector('.nm').textContent = 'Revisão'; b.querySelector('.v').textContent = P ? `${P} pendência${P > 1 ? 's' : ''}` : top ? 'Tudo fechado' : 'Sem meta';
      b.querySelector('.s').textContent = `${vend}/${C.LEVELS[C.LEAF].length} vendedores com meta`;
      const m = b.querySelector('.m span'); m.style.width = (P || !top ? vend / C.LEVELS[C.LEAF].length * 100 : 100) + '%'; m.className = !P && top ? 'full' : '';
      b.classList.toggle('done', !P && !!top); b.querySelector('.ckw').innerHTML = !P && top ? `<span class="ck">${I.check}</span>` : '';
      b.setAttribute('aria-label', `Revisão: ${P} pendências`); return;
    }
    const cnt = C.LEVELS[l].length; b.querySelector('.nm').textContent = l === 0 ? 'Empresa' : `${n} · ${cnt}`;
    if (l === 0) { s = top || 0; r = top ? 1 : 0; b.querySelector('.s').textContent = topU != null ? `${C.nf.format(topU)} un. · ${C.MODELS.length} modelos` : 'sem meta definida'; cls = top ? 'full' : ''; }
    else {
      const ls = C.levelSum(l, 'v'); s = ls.s; r = top ? s / top : 0; cls = top && s === top ? 'full' : top && s > top ? 'over' : '';
      b.querySelector('.s').textContent = top ? `${C.pct(r)} · ${C.nf.format(C.levelSum(l, 'u').s)} un. · ${ls.n}/${cnt} com meta` : `${ls.n}/${cnt} com meta`;
    }
    C.tween(b.querySelector('.v'), s, v => 'R$ ' + C.compact(v), 'trail' + l);
    const m = b.querySelector('.m span'); m.style.width = Math.min(100, r * 100) + '%'; m.className = cls;
    b.classList.toggle('done', cls === 'full');
    b.querySelector('.ckw').innerHTML = cls === 'full' ? `<span class="ck" title="Fecha com a empresa">${I.check}</span>` : '';
    b.setAttribute('aria-label', `Etapa ${l + 1}, ${n}: ${C.money(s)}${l ? ', ' + C.pct(r) + ' da meta da empresa' : ''}`);
  });
}
$('#trail').addEventListener('click', e => {
  const b = e.target.closest('.tcell'); if (!b) return; const l = +b.dataset.l;
  if (view === 'mesa') cur.goStep(l);
  else if (l === 5) C.openReview(); else cur.onLevel(l);
});
const setTrailOn = l => { trailOn = l; $$('#trail .tcell').forEach((b, i) => b.classList.toggle('on', i === l)); };

/* ================= troca de visão ================= */
const api = { menu, closeMenu, setTrailOn };
let seq = 0;
async function go(v, then) {
  v = VIEWS[v] ? v : 'mesa'; const my = ++seq;
  if (v === view && cur) { then && then(cur); return; }
  const mod = await VIEWS[v](); if (my !== seq) return;
  const swap = () => {
    if (cur && cur.unmount) cur.unmount(); closeMenu();
    const el = $('#view'); el.innerHTML = ''; view = v; C.UI.view = v; trailOn = -1;
    $$('#viewSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    document.title = (v === 'planilha' ? 'Planilha · ' : '') + 'Central de metas · Portal IRMEN (proposta rev06)';
    cur = mod.mount(el, api); renderTrail(); then && then(cur);
    const h = v === 'mesa' ? '' : '#' + v; if (location.hash !== h) history.replaceState(null, '', h || location.pathname + location.search);
    C.save();
  };
  if (!C.vt(swap)) $('#view').classList.add('enter');
}
$('#viewSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.v); });
addEventListener('hashchange', () => go(location.hash.slice(1)));
const goMesa = (fn) => go('mesa', m => fn && fn(m));

/* ================= ações rápidas (Ctrl+K) ================= */
const cmdk = $('#cmdk'), cq = $('#cmdQ'), cl = $('#cmdList'); let citems = [], csel = 0, cshown = [];
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function buildItems() {
  const it = [];
  const A = (g, t, s, fn, k = '') => it.push({ g, t, s, fn, k: norm([g, t, s, k].join(' ')) });
  A('Ações', 'Distribuir tudo pela equipe', 'Da empresa até cada vendedor, com os modelos', () => { C.act('Cascata completa pela equipe.', () => C.cascade('emp', 'team')); goMesa(m => m.goStep(5)); }, 'cascata dividir');
  A('Ações', 'Distribuir tudo em partes iguais', 'Da empresa até cada vendedor', () => { C.act('Cascata completa em partes iguais.', () => C.cascade('emp', 'equal')); goMesa(m => m.goStep(5)); }, 'cascata dividir igual');
  A('Ações', 'Completar só o que falta', 'Mantém o que já foi digitado', () => C.act('Tudo completado pela equipe.', () => C.fillAll('team')), 'preencher pendencias');
  A('Ações', 'Revisar e confirmar', `${C.pendings().length} pendência(s) agora`, () => goMesa(m => m.goStep(5)), 'conferir confirmar');
  A('Ações', 'Desfazer', 'Ctrl+Z', () => C.doUndo());
  A('Visão', 'Abrir a Mesa', 'Etapas com a barra de arrastar', () => go('mesa'));
  A('Visão', 'Abrir a Planilha', 'Grade única, colar do Excel', () => go('planilha'), 'excel grade');
  A('Visão', C.UI.theme === 'dark' ? 'Tema claro (Slate)' : 'Tema escuro (Dark)', 'Trocar o tema', () => C.vt(() => setTheme(C.UI.theme === 'dark' ? 'light' : 'dark')), 'tema slate dark claro escuro');
  STEPS.forEach((n, s) => A('Etapas', `Etapa ${s + 1} · ${n}`, s === 5 ? 'Mapa da cascata e pendências' : s ? `Dividir entre ${n.toLowerCase()}` : 'Meta da empresa e mix de equipamentos', () => goMesa(m => m.goStep(s))));
  Object.values(C.NODES).forEach(n => A('Ir para', n.name, `${C.LV[n.level]} · ${C.money(C.get(n.id, 'v'))}${C.get(n.id, 'u') != null ? ' · ' + C.units(C.get(n.id, 'u')) : ''}`, () => goMesa(m => m.goto(n.id)), n.city || ''));
  Object.values(C.NODES).filter(n => !C.isLeaf(n.id) && C.kids(n.id).length > 1).forEach(n => {
    A('Dividir', `${n.name}: igual entre ${C.kids(n.id).length}`, C.kids(n.id).map(c => c.name).join(', '), () => { C.act(`${n.name}: igual.`, () => C.flowBelow(n.id, () => C.distribute(n.id, C.KEYS, 'equal'))); goMesa(m => m.goto(n.id)); });
    C.kids(n.id).forEach(c => A('Copiar 100%', `${n.name} → ${c.name}`, 'A unidade de baixo assume toda a meta, com os modelos', () => { C.act(`100% de ${n.name} em ${c.name}.`, () => C.flowBelow(n.id, () => C.copyAll(n.id, c.id))); goMesa(m => m.goto(n.id)); }, 'copiar fatura'));
  });
  return it;
}
function renderCmd() {
  const ws = norm(cq.value).split(/\s+/).filter(Boolean);
  const GO = ['Ir para', 'Ações', 'Etapas', 'Dividir', 'Copiar 100%', 'Visão'];
  cshown = citems.filter(x => ws.every(w => x.k.includes(w))).map((x, i) => [x, i]).sort((a, b) => GO.indexOf(a[0].g) - GO.indexOf(b[0].g) || a[1] - b[1]).map(x => x[0]).slice(0, 60); csel = Math.min(csel, Math.max(0, cshown.length - 1));
  let g = null;
  cl.innerHTML = cshown.map((x, i) => { const h = x.g !== g ? `<li class="cg">${esc(x.g)}</li>` : ''; g = x.g; return `${h}<li role="option" id="co${i}" class="co${i === csel ? ' on' : ''}" data-i="${i}" aria-selected="${i === csel}"><b>${esc(x.t)}</b><small>${esc(x.s || '')}</small><span class="kret">↵</span></li>`; }).join('') || '<li class="cg" style="padding:14px">Nada encontrado.</li>';
  cq.setAttribute('aria-activedescendant', cshown.length ? 'co' + csel : '');
  const on = cl.querySelector('.co.on'); if (on) on.scrollIntoView({ block: 'nearest' });
}
function openCmd() { citems = buildItems(); csel = 0; cq.value = ''; cmdk.classList.remove('hide'); renderCmd(); cq.focus(); }
function closeCmd() { cmdk.classList.add('hide'); $('#cmdBtn').focus(); }
function runCmd(i) { const x = cshown[i]; if (!x) return; cmdk.classList.add('hide'); x.fn(); }
cq.addEventListener('input', () => { csel = 0; renderCmd(); });
cq.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); csel = Math.min(cshown.length - 1, csel + 1); renderCmd(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); csel = Math.max(0, csel - 1); renderCmd(); }
  else if (e.key === 'Enter') { e.preventDefault(); runCmd(csel); }
  else if (e.key === 'Escape') { e.preventDefault(); closeCmd(); }
});
cl.addEventListener('click', e => { const li = e.target.closest('.co'); if (li) runCmd(+li.dataset.i); });
cmdk.addEventListener('pointerdown', e => { if (e.target === cmdk) closeCmd(); });
$('#cmdBtn').onclick = openCmd;

/* ================= tema, laboratório, desfazer, revisão ================= */
function setTheme(t) { C.UI.theme = t; document.documentElement.dataset.theme = t; $$('#themeSeg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === t))); C.save(); }
$('#themeSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) C.vt(() => setTheme(b.dataset.t)); });
function toggleLab(on) { $('#exMenu').classList.toggle('hide', !on); $('#exBtn').setAttribute('aria-expanded', String(on)); if (on) $('#exMenu button').focus(); }
$('#exBtn').onclick = () => toggleLab($('#exMenu').classList.contains('hide'));
$('#exMenu').addEventListener('click', e => {
  const b = e.target.closest('[data-ex]'); if (!b) return; toggleLab(false); const k = b.dataset.ex;
  if (k === 'example') C.act('Exemplo em andamento restaurado.', () => C.example());
  else if (k === 'top') { C.act('Só a meta da empresa: agora é distribuir.', () => C.topOnly()); if (view === 'mesa') cur.goStep(0); }
  else if (k === 'clear') { C.act('Tudo em branco.', () => C.setT({})); if (view === 'mesa') cur.goStep(0); }
  else { C.restructure(k); C.toast({ g1: 'Estrutura: 1 gerência para as 3 filiais.', g3: 'Estrutura: 1 gerência por filial.', d2: 'Estrutura: 2 diretorias.', add: 'Vendedor incluído na Filial Indaiatuba.', rem: 'Vendedor removido da Filial Indaiatuba.' }[k]); }
});
$('#undoBtn').onclick = () => C.doUndo();
$('#reviewBtn').onclick = () => view === 'mesa' ? cur.goStep(5) : C.openReview();
$('#scrim').onclick = () => C.closeReview();
$('#modal').addEventListener('click', e => {
  if (e.target.closest('[data-mclose]')) C.closeReview();
  const g = e.target.closest('[data-goto]'); if (g) { C.closeReview(); const id = g.dataset.goto; goMesa(m => m.goto(id)); }
  if (e.target.closest('[data-mdraft]')) { C.save(); C.closeReview(); C.toast('Rascunho salvo neste navegador.'); }
  if (e.target.closest('[data-mconfirm]')) { C.closeReview(); C.toast('Simulação: no Portal, aqui as metas seriam gravadas com motivo e revisão.'); }
});
$('#toast').addEventListener('click', e => { if (e.target.closest('[data-undo]')) { C.doUndo(); $('#toast').classList.remove('on'); } });
document.addEventListener('keydown', e => {
  const typing = e.target.matches && e.target.matches('input,textarea,select');
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); cmdk.classList.contains('hide') ? openCmd() : closeCmd(); return; }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !(typing && e.target.type === 'search')) { e.preventDefault(); C.doUndo(); return; }
  if (e.key === 'Escape') { if (!$('#modal').classList.contains('hide')) C.closeReview(); else if (!$('#exMenu').classList.contains('hide')) { toggleLab(false); $('#exBtn').focus(); } }
});

/* ================= início ================= */
const had = C.load(); C.indexOrg(); if (!had) C.example();
setTheme(C.UI.theme === 'light' ? 'light' : 'dark');
C.bindNumberInputs();
C.onChange((full, src) => { renderTrail(); if (cur && cur.render) cur.render(full, src); });
go(location.hash.slice(1) || 'mesa');
