/* Metas comerciais · Portal IRMEN · proposta rev05 (três opções de tela)
   Base comum: dados fictícios, estrutura, distribuição em cascata, formatação e revisão.
   Nada é gravado em servidor: o rascunho fica só no navegador (localStorage). */
export const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// transição de tela (View Transitions) com reserva: se o navegador não tiver ou abortar, só atualiza
export function vt(fn) {
  if (!document.startViewTransition || RM || document.hidden) { fn(); return false; }
  try { const t = document.startViewTransition(fn); ['ready', 'finished', 'updateCallbackDone'].forEach(k => t[k] && t[k].catch(() => { })); return true; } catch (e) { fn(); return false; }
}

/* ================= catálogo (fictício) ================= */
// Na integração vem do cadastro de equipamentos ativo (todos os modelos cadastrados).
export const MODELS = [
  { id: 'SY75C', cat: 'Escavadeiras', u: 150, v: 31500000 },
  { id: 'SY135C', cat: 'Escavadeiras', u: 200, v: 50000000 },
  { id: 'SY215C', cat: 'Escavadeiras', u: 170, v: 57800000 },
  { id: 'SY365H', cat: 'Escavadeiras', u: 80, v: 71100000 },
  { id: 'BHL75C', cat: 'Retroescavadeiras', u: 330, v: 69300000 },
  { id: 'SW405K', cat: 'Pás carregadeiras', u: 100, v: 24000000 },
  { id: 'SW956E', cat: 'Pás carregadeiras', u: 120, v: 34800000 },
  { id: 'STR100C', cat: 'Rolos compactadores', u: 70, v: 13300000 },
  { id: 'STR130C', cat: 'Rolos compactadores', u: 50, v: 11500000 },
  { id: 'STG190C', cat: 'Motoniveladoras', u: 70, v: 17500000 },
  { id: 'SS270V', cat: 'Minicarregadeiras', u: 160, v: 19200000 }
];
export const FAMS = []; MODELS.forEach(m => { let f = FAMS.find(x => x.cat === m.cat); if (!f) FAMS.push(f = { cat: m.cat, ms: [] }); f.ms.push(m); });
FAMS.forEach((f, i) => { f.key = 'f' + i; f.short = { 'Escavadeiras': 'Escavadeiras', 'Retroescavadeiras': 'Retroescav.', 'Pás carregadeiras': 'Pás carreg.', 'Rolos compactadores': 'Rolos', 'Motoniveladoras': 'Motonivel.', 'Minicarregadeiras': 'Minicarreg.' }[f.cat] || f.cat; });
export const MKEYS = MODELS.flatMap(m => ['u:' + m.id, 'v:' + m.id]);
export const KEYS = ['v', 'u', ...MKEYS];
export const isMoney = k => k[0] === 'v';
export const famOf = id => FAMS.find(f => f.ms.some(m => m.id === id));

/* ================= estrutura (simula o que vem da base) ================= */
export const ROSTER = {
  fidt: ['Fernanda Lima', 'Gustavo Rocha', 'Helena Vasconcelos', 'Igor Tavares', 'Juliana Freitas', 'Lívia Moreira', 'Marcelo Antunes', 'Natália Duarte'],
  fsjc: ['Daniela Prado', 'Eduardo Menezes'],
  fdqc: ['Ana Beatriz Costa', 'Caio Henrique Lopes']
};
const EXTRA = ['Otávio Ribeiro', 'Paula Siqueira', 'Rafael Teixeira', 'Tiago Barros', 'Úrsula Campos', 'Vitor Nogueira'];
export const LEADS = { emp: 'Conselho comercial', dcom: 'Wesley Batista', dsp: 'Wesley Batista', drj: 'Yara Fontes', gsud: 'Bruno Amaral', gint: 'Bruno Amaral', gvale: 'Carla Peixoto', grio: 'Diego Salles', fidt: 'Bruno Amaral', fsjc: 'Carla Peixoto', fdqc: 'Diego Salles' };
export let VARIANT = 'g1'; // g1: 1 gerência para as 3 filiais · g3: 1 gerência por filial · d2: 2 diretorias
function buildOrg() {
  const F = (id, name, city) => ({ id, name, city, children: ROSTER[id].map((n, i) => ({ id: id.slice(1) + (i + 1), name: n })) });
  const fidt = F('fidt', 'Filial Indaiatuba', 'Indaiatuba · SP'), fsjc = F('fsjc', 'Filial São José dos Campos', 'São José dos Campos · SP'), fdqc = F('fdqc', 'Filial Duque de Caxias', 'Duque de Caxias · RJ');
  let dirs;
  if (VARIANT === 'g1') dirs = [{ id: 'dcom', name: 'Diretoria Comercial', children: [{ id: 'gsud', name: 'Gerência Sudeste', children: [fidt, fsjc, fdqc] }] }];
  else {
    const gint = { id: 'gint', name: 'Gerência Interior SP', children: [fidt] }, gvale = { id: 'gvale', name: 'Gerência Vale do Paraíba', children: [fsjc] }, grio = { id: 'grio', name: 'Gerência Rio', children: [fdqc] };
    dirs = VARIANT === 'd2' ? [{ id: 'dsp', name: 'Diretoria São Paulo', children: [gint, gvale] }, { id: 'drj', name: 'Diretoria Rio', children: [grio] }]
      : [{ id: 'dcom', name: 'Diretoria Comercial', children: [gint, gvale, grio] }];
  }
  return { id: 'emp', name: 'IRMEN · Empresa', children: dirs };
}
export const LEAF = 4;
export const LV = ['Empresa', 'Diretoria', 'Gerência', 'Filial', 'Vendedor'];
export const LVP = ['Empresa', 'Diretorias', 'Gerências', 'Filiais', 'Vendedores'];
export let ORG, NODES, PARENT, LEVELS;
export function indexOrg() {
  ORG = buildOrg(); NODES = {}; PARENT = {}; LEVELS = [[], [], [], [], []];
  (function idx(n, p, l) {
    n.level = l; NODES[n.id] = n; LEVELS[l].push(n); if (p) PARENT[n.id] = p.id;
    (n.children || []).forEach(c => idx(c, n, l + 1));
    n.team = l === LEAF ? 1 : n.children.reduce((s, c) => s + c.team, 0);
  })(ORG, null, 0);
}
export const kids = id => (NODES[id] && NODES[id].children) || [];
export const pathTo = id => { const p = []; let x = id; while (x) { p.unshift(x); x = PARENT[x]; } return p; };
export const isLeaf = id => NODES[id].level === LEAF;
export const childWord = (n, plural) => (plural ? LVP : LV)[n.level + 1].toLowerCase();

/* ================= metas e distribuição ================= */
export let T = {};
const LS = 'irmen-metas-central-rev06';
const undo = [];
export const get = (id, k) => (T[id] && T[id][k] != null) ? T[id][k] : null;
export function put(id, k, v) { T[id] = T[id] || {}; if (v == null) delete T[id][k]; else T[id][k] = v; }
export function sumK(id, k) { let s = 0, miss = 0; kids(id).forEach(c => { const v = get(c.id, k); if (v == null) miss++; else s += v; }); return { s, miss }; }
export function state(id, k) {
  const own = get(id, k);
  if (isLeaf(id)) return own ? 'full' : 'none';
  if (own == null) return 'none';
  const s = sumK(id, k).s; return s === own ? 'full' : s > own ? 'over' : 'part';
}
export function apportion(total, w, unit) {
  const W = w.reduce((a, b) => a + b, 0); if (!W) return w.map(() => 0);
  const t = Math.round(total / unit), raw = w.map(x => t * x / W), fl = raw.map(Math.floor);
  const r = t - fl.reduce((a, b) => a + b, 0);
  const ord = raw.map((x, i) => [x - fl[i], i]).sort((a, b) => b[0] - a[0]);
  for (let j = 0; j < r; j++) fl[ord[j % ord.length][1]]++;
  return fl.map(x => x * unit);
}
export const unitOf = (k, total) => isMoney(k) && total % 1000 === 0 ? 1000 : 1;
// pesos de divisão: 'equal', 'team' (tamanho da equipe), 'value' (o R$ já dividido) ou uma lista de pesos
export function weights(id, mode) {
  const ch = kids(id);
  if (Array.isArray(mode)) return mode;
  if (mode === 'team') return ch.map(c => c.team);
  if (mode === 'value') { const w = ch.map(c => get(c.id, 'v') || 0); return w.some(Boolean) ? w : ch.map(c => c.team); }
  return ch.map(() => 1);
}
// arredondamento em matriz: cada unidade fecha o seu total e cada modelo fecha o total do modelo
function matrixRound(rows, cols, unit) {
  const R = rows.map(r => Math.round(r / unit)), K = cols.map(c => Math.round(c / unit)), TT = R.reduce((a, b) => a + b, 0);
  const out = R.map(() => K.map(() => 0)); if (!TT) return out;
  const dr = R.slice(), dc = K.slice(), fr = [];
  R.forEach((r, i) => K.forEach((c, j) => { const x = r * c / TT, f = Math.floor(x); out[i][j] = f; dr[i] -= f; dc[j] -= f; fr.push([x - f, i, j]); }));
  fr.sort((a, b) => b[0] - a[0] || ((a[1] + a[2]) % R.length) - ((b[1] + b[2]) % R.length));
  for (const [, i, j] of fr) if (dr[i] > 0 && dc[j] > 0) { out[i][j]++; dr[i]--; dc[j]--; }
  for (let i = 0; i < R.length; i++) for (let j = 0; j < K.length; j++) while (dr[i] > 0 && dc[j] > 0) { out[i][j]++; dr[i]--; dc[j]--; }
  return out.map(r => r.map(x => x * unit));
}
// modelos seguem o total de cada unidade abaixo (un. e R$), sem sobrar nem faltar
export function modelsInto(id, mode, onlyGap) {
  const ch = kids(id);
  [['u', 'u:'], ['v', 'v:']].forEach(([tk, pre]) => {
    const ks = MODELS.map(m => pre + m.id).filter(k => get(id, k) != null); if (!ks.length) return;
    const cols = ks.map(k => onlyGap ? Math.max(0, get(id, k) - sumK(id, k).s) : get(id, k));
    const cs = cols.reduce((a, b) => a + b, 0); if (!cs) return;
    let rows = ch.map(c => { const t = get(c.id, tk); if (t == null) return null; return onlyGap ? Math.max(0, t - ks.reduce((q, k) => q + (get(c.id, k) || 0), 0)) : t; });
    const all = rows.every(r => r != null), ok = all && rows.reduce((a, b) => a + b, 0) === cs;
    let unit = pre === 'v:' && cols.every(x => x % 1000 === 0) ? 1000 : 1;
    if (!ok) rows = apportion(cs, all && rows.some(Boolean) ? rows : weights(id, mode), unit);
    else if (rows.some(r => r % unit)) unit = 1;
    const Mx = matrixRound(rows, cols, unit);
    ch.forEach((c, i) => ks.forEach((k, j) => put(c.id, k, (onlyGap ? (get(c.id, k) || 0) : 0) + Mx[i][j])));
  });
}
// modelos acompanham o que cada filho já recebeu (un. e R$), mesmo que a divisão ainda não esteja completa
export function followModels(id, skipFams = []) {
  const all = kids(id), ch = all.filter(c => get(c.id, 'v') != null || get(c.id, 'u') != null);
  const skip = new Set(skipFams.flatMap(f => f.ms.map(m => m.id)));
  [['u', 'u:'], ['v', 'v:']].forEach(([tk, pre]) => {
    const ks = MODELS.filter(m => !skip.has(m.id)).map(m => pre + m.id).filter(k => get(id, k) != null); if (!ks.length || !ch.length) return;
    const skipSum = c => [...skip].reduce((a, m) => a + (get(c.id, pre + m) || 0), 0);
    const rows = ch.map(c => Math.max(0, (get(c.id, tk) || 0) - skipSum(c))), R = rows.reduce((a, b) => a + b, 0);
    const pv = ks.map(k => get(id, k)), unit = pre === 'v:' && rows.every(x => x % 1000 === 0) && pv.every(x => x % 1000 === 0) ? 1000 : 1;
    const P = pv.reduce((a, b) => a + b, 0), cols = apportion(Math.min(R, P), pv, unit), rr = R > P ? apportion(P, rows, unit) : rows;
    const Mx = matrixRound(rr, cols, unit);
    ch.forEach((c, i) => ks.forEach((k, j) => put(c.id, k, Mx[i][j])));
  });
  all.filter(c => !ch.includes(c)).forEach(c => MKEYS.forEach(k => put(c.id, k, null)));
}
export function distribute(id, keys, mode) {
  const ch = kids(id), w = weights(id, mode), mk = keys.filter(k => k.includes(':'));
  keys.filter(k => !k.includes(':')).forEach(k => { const own = get(id, k); if (own == null) return; apportion(own, w, unitOf(k, own)).forEach((v, i) => put(ch[i].id, k, v)); });
  if (mk.length >= MKEYS.length) modelsInto(id, Array.isArray(mode) ? 'value' : mode, false);
  else mk.forEach(k => { const own = get(id, k); if (own == null) return; apportion(own, w, unitOf(k, own)).forEach((v, i) => put(ch[i].id, k, v)); });
}
export function fillGap(id, k, mode) {
  const own = get(id, k); if (own == null) return; const gap = own - sumK(id, k).s; if (gap <= 0) return;
  const ch = kids(id); apportion(gap, weights(id, mode), unitOf(k, gap)).forEach((v, i) => put(ch[i].id, k, (get(ch[i].id, k) || 0) + v));
}
export function copyAll(id, to) { KEYS.forEach(k => { const own = get(id, k); if (own == null) return; kids(id).forEach(c => put(c.id, k, c.id === to ? own : null)); }); }
export function clearBelow(id) { kids(id).forEach(c => KEYS.forEach(k => put(c.id, k, null))); }
export function seedFromChildren(id) { KEYS.forEach(k => { const ch = kids(id).map(c => get(c.id, k)); if (ch.some(v => v != null)) put(id, k, ch.reduce((s, v) => s + (v || 0), 0)); }); }
// família: soma dos modelos; ao digitar o total da família, ele é dividido entre os modelos dela
export const famKeys = (f, pre) => f.ms.map(m => pre + ':' + m.id);
export function getFam(id, f, pre) { const v = famKeys(f, pre).map(k => get(id, k)); return v.every(x => x == null) ? null : v.reduce((a, b) => a + (b || 0), 0); }
export function setFam(id, f, pre, total) {
  const ks = famKeys(f, pre);
  if (total == null) { ks.forEach(k => put(id, k, null)); return; }
  const p = PARENT[id], from = w => w.some(Boolean) ? w : null;
  const w = from(ks.map(k => get(id, k) || 0)) || (p && from(ks.map(k => get(p, k) || 0))) || f.ms.map(m => m[pre]);
  apportion(total, w, unitOf(pre, total)).forEach((v, i) => put(id, ks[i], v));
}
// meta da empresa a partir do catálogo e um fator (ex.: realizado 2026 + crescimento)
export function topOnly(factor = 1) {
  T = { emp: {} };
  MODELS.forEach(m => { T.emp['u:' + m.id] = Math.round(m.u * factor); T.emp['v:' + m.id] = Math.round(m.v * factor / 100000) * 100000; });
  T.emp.u = MODELS.reduce((s, m) => s + T.emp['u:' + m.id], 0); T.emp.v = MODELS.reduce((s, m) => s + T.emp['v:' + m.id], 0);
}
const FIL = { fidt: [240000000, 900], fsjc: [80000000, 300], fdqc: [80000000, 300] };
const GFIL = { gint: 'fidt', gvale: 'fsjc', grio: 'fdqc' };
export function example() {
  topOnly();
  if (VARIANT === 'd2') { T.dsp = { v: 320000000, u: 1200 }; T.drj = { v: 80000000, u: 300 }; distribute('emp', MKEYS, 'value'); }
  else copyAll('emp', 'dcom');
  LEVELS[1].forEach(d => { const g = kids(d.id); if (g.length === 1) copyAll(d.id, g[0].id); else { g.forEach(x => { const [v, u] = FIL[GFIL[x.id]]; T[x.id] = { v, u }; }); distribute(d.id, MKEYS, 'value'); } });
  LEVELS[2].forEach(g => { const f = kids(g.id); if (f.length === 1) copyAll(g.id, f[0].id); else { f.forEach(x => { const [v, u] = FIL[x.id]; T[x.id] = { v, u }; }); distribute(g.id, MKEYS, 'value'); } });
  distribute('fidt', KEYS, 'equal');
  T.sjc1 = { v: 40000000, u: 150 };
}
// completa tudo o que falta, nível por nível, pelo método escolhido
export function fillAll(mode = 'team') { [0, 1, 2, 3].forEach(l => LEVELS[l].forEach(n => { ['v', 'u'].forEach(k => fillGap(n.id, k, mode)); modelsInto(n.id, 'value', true); })); }
export function cascade(fromId, mode) {
  // divide a partir de uma unidade até os vendedores, sempre pelo mesmo método (sobrescreve o que estava abaixo)
  (function go(id) { if (isLeaf(id) || get(id, 'v') == null && get(id, 'u') == null) return; const ch = kids(id); if (ch.length === 1) copyAll(id, ch[0].id); else distribute(id, KEYS, mode); ch.forEach(c => go(c.id)); })(fromId);
}
export function pendings() {
  const out = [];
  [0, 1, 2, 3].forEach(l => LEVELS[l].forEach(n => { const ks = KEYS.filter(k => { const o = get(n.id, k); return o != null && sumK(n.id, k).s !== o; }); if (ks.length) out.push({ id: n.id, ks }); }));
  return out;
}
export function levelSum(l, k) { let s = 0, n = 0; LEVELS[l].forEach(x => { const v = get(x.id, k); if (v != null) { s += v; n++; } }); return { s, n }; }
export const coverage = (id, k = 'v') => { const own = get(id, k); return own ? sumK(id, k).s / own : 0; };

// níveis abaixo acompanham: quando a meta de uma unidade muda, a divisão abaixo dela é reescalada na mesma proporção
export function rescale(id, prev) {
  const ch = kids(id); if (!ch.length || !prev) return;
  const old = {}; ch.forEach(c => { old[c.id] = {}; KEYS.forEach(k => old[c.id][k] = get(c.id, k)); });
  let touched = false;
  ['v', 'u', ...MKEYS].forEach(k => {
    const o = prev[k], n = get(id, k); if (o == null || n == null || o === n || !o) return;
    const vals = ch.map(c => get(c.id, k)); if (vals.every(v => v == null)) return;
    const s = vals.reduce((a, v) => a + (v || 0), 0); if (!s) return;
    if (k.includes(':')) { touched = true; return; }
    const target = s === o ? n : Math.round(s * n / o);
    const res = apportion(target, vals.map(v => v || 0), unitOf(k, target));
    ch.forEach((c, i) => { if (vals[i] != null) put(c.id, k, res[i]); }); touched = true;
  });
  // modelos: reajusta a matriz (filho × modelo) partindo do mix anterior, fechando o total de cada filho e de cada modelo
  if (touched) [['u', 'u:'], ['v', 'v:']].forEach(([tk, pre]) => {
    const ks = MODELS.map(m => pre + m.id).filter(k => get(id, k) != null), cs = ch.filter(c => get(c.id, tk) != null && ks.some(k => old[c.id][k] != null));
    if (!ks.length || !cs.length) return;
    const pv = ks.map(k => get(id, k)), rows = cs.map(c => get(c.id, tk)), R = rows.reduce((a, b) => a + b, 0), P = pv.reduce((a, b) => a + b, 0);
    const unit = pre === 'v:' && rows.every(x => x % 1000 === 0) && pv.every(x => x % 1000 === 0) ? 1000 : 1;
    const cols = apportion(Math.min(R, P), pv, unit), rr = R > P ? apportion(P, rows, unit) : rows;
    const seed = cs.map(c => ks.map(k => old[c.id][k] || 0));
    const Mx = roundMatrix(ipf(seed, rr.map(x => x / unit), cols.map(x => x / unit)), rr.map(x => x / unit), cols.map(x => x / unit));
    cs.forEach((c, i) => ks.forEach((k, j) => put(c.id, k, Mx[i][j] * unit)));
  });
  ch.forEach(c => rescale(c.id, old[c.id]));
}
// modelos dos filhos não fixados se reequilibram para fechar cada modelo do pai (mantendo o total de cada um)
export function balanceModels(id, fixed) {
  const ch = kids(id).filter(c => !fixed.includes(c.id) && (get(c.id, 'u') != null || get(c.id, 'v') != null));
  [['u', 'u:'], ['v', 'v:']].forEach(([tk, pre]) => {
    const ks = MODELS.map(m => pre + m.id).filter(k => get(id, k) != null); if (!ks.length || !ch.length) return;
    const cols = ks.map(k => Math.max(0, get(id, k) - fixed.reduce((a, f) => a + (get(f, k) || 0), 0)));
    const rows = ch.map(c => get(c.id, tk) || 0), R = rows.reduce((a, b) => a + b, 0), P = cols.reduce((a, b) => a + b, 0);
    const unit = pre === 'v:' && rows.every(x => x % 1000 === 0) && cols.every(x => x % 1000 === 0) ? 1000 : 1;
    const cc = apportion(Math.min(R, P), cols, unit), rr = R > P ? apportion(P, rows, unit) : rows;
    const seed = ch.map(c => ks.map(k => (get(c.id, k) || 0) + 1e-6));
    const Mx = roundMatrix(ipf(seed, rr.map(x => x / unit), cc.map(x => x / unit)), rr.map(x => x / unit), cc.map(x => x / unit));
    ch.forEach((c, i) => ks.forEach((k, j) => put(c.id, k, Mx[i][j] * unit)));
  });
}
// um modelo editado: os outros modelos da mesma unidade se ajustam para manter o total dela
export function keepTotal(id, k) {
  const pre = k.slice(0, 1), tot = get(id, pre); if (tot == null) return;
  const others = MODELS.map(m => pre + ':' + m.id).filter(x => x !== k && get(id, x) != null);
  const target = Math.max(0, tot - (get(id, k) || 0)), w = others.map(x => get(id, x) || 0);
  const unit = pre === 'v' && target % 1000 === 0 && w.every(x => x % 1000 === 0) ? 1000 : 1;
  apportion(target, w.some(Boolean) ? w : others.map(() => 1), unit).forEach((v, i) => put(id, others[i], v));
}
// ajuste proporcional iterativo: parte de um mix (semente) e chega nos totais de linha e coluna
function ipf(seed, R, K) {
  const KT = K.reduce((a, b) => a + b, 0) || 1; let X = seed.map(r => r.slice());
  for (let it = 0; it < 40; it++) {
    X = X.map((r, i) => { const s = r.reduce((a, b) => a + b, 0); return s ? r.map(x => x * R[i] / s) : K.map(k => R[i] * k / KT); });
    const cs = K.map((_, j) => X.reduce((a, r) => a + r[j], 0));
    X = X.map(r => r.map((x, j) => cs[j] ? x * K[j] / cs[j] : 0));
  }
  return X;
}
function roundMatrix(X, R, K) {
  const out = X.map(r => r.map(Math.floor)), dr = R.map((r, i) => r - out[i].reduce((a, b) => a + b, 0)), dc = K.map((k, j) => k - out.reduce((a, r) => a + r[j], 0)), fr = [];
  X.forEach((r, i) => r.forEach((x, j) => fr.push([x - Math.floor(x), i, j]))); fr.sort((a, b) => b[0] - a[0]);
  for (const [, i, j] of fr) if (dr[i] > 0 && dc[j] > 0) { out[i][j]++; dr[i]--; dc[j]--; }
  for (let i = 0; i < R.length; i++) for (let j = 0; j < K.length; j++) while (dr[i] > 0 && dc[j] > 0) { out[i][j]++; dr[i]--; dc[j]--; }
  return out;
}
export function flowBelow(pid, fn) {
  if (!UI.flow) { fn(); return; }
  const old = {}; kids(pid).forEach(c => { old[c.id] = {}; KEYS.forEach(k => old[c.id][k] = get(c.id, k)); });
  fn(); kids(pid).forEach(c => rescale(c.id, old[c.id]));
}
export const lastSnap = () => undo.length ? JSON.parse(undo[undo.length - 1]) : null;
export function rescaleFromSnap(id) { if (!UI.flow || isLeaf(id)) return; const P = lastSnap(); if (!P) return; const prev = P[id] || {}; rescale(id, Object.fromEntries(KEYS.map(k => [k, prev[k] ?? null]))); }
// uma família dividida entre os filhos por linhas (total da família de cada filho), mantendo cada modelo fechado
export function famRows(id, f, pre, rows) {
  const ch = kids(id), ks = famKeys(f, pre), pv = ks.map(k => get(id, k) || 0), P = pv.reduce((a, b) => a + b, 0), R = rows.reduce((a, b) => a + b, 0);
  const unit = pre === 'v' && rows.every(x => x % 1000 === 0) && pv.every(x => x % 1000 === 0) ? 1000 : 1;
  const cols = apportion(Math.min(R, P), pv, unit), rr = R > P ? apportion(P, rows, unit) : rows;
  const Mx = matrixRound(rr, cols, unit); ch.forEach((c, i) => ks.forEach((k, j) => put(c.id, k, Mx[i][j])));
}

/* ================= rascunho e desfazer ================= */
export const UI = { view: 'mesa', theme: 'dark', flow: true, welcomed: false };
export function save() { try { localStorage.setItem(LS, JSON.stringify({ T, VARIANT, ROSTER: ROSTER.fidt, UI })); } catch (e) { } }
export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(LS) || 'null'); if (!d || !d.T) return false;
    T = d.T; if (d.VARIANT) VARIANT = d.VARIANT; if (Array.isArray(d.ROSTER) && d.ROSTER.length) ROSTER.fidt = d.ROSTER; if (d.UI) Object.assign(UI, d.UI); return true;
  } catch (e) { } return false;
}
export function snapshot() { undo.push(JSON.stringify(T)); if (undo.length > 60) undo.shift(); const b = $('#undoBtn'); if (b) b.disabled = false; }
export function doUndo() { if (!undo.length) return; T = JSON.parse(undo.pop()); const b = $('#undoBtn'); if (b) b.disabled = !undo.length; changed(true); toast('Alteração desfeita.'); }
export function setT(nt) { T = nt; }
// mudanças: as telas se inscrevem para redesenhar
const subs = new Set();
export const onChange = fn => subs.add(fn);
let saveT = 0;
export function changed(full, src) { subs.forEach(fn => fn(full, src)); clearTimeout(saveT); saveT = setTimeout(save, 250); }
// entrada de número: guarda um passo de desfazer por campo
let pendingSnap = null, selFlag = null;
export function bindNumberInputs() {
  document.addEventListener('focusin', e => { const t = e.target; if (t.dataset && t.dataset.k && t.dataset.id) { pendingSnap = JSON.stringify(T); if (t.matches('input.cell')) { selFlag = t; try { t.select(); } catch (x) { } setTimeout(() => { if (document.activeElement === t) try { t.select(); } catch (x) { } }, 0); } } });
  document.addEventListener('mouseup', e => { if (selFlag && e.target === selFlag) { e.preventDefault(); } selFlag = null; });
  document.addEventListener('input', e => {
    const t = e.target; if (!t.dataset || !t.dataset.k || !t.dataset.id || t.readOnly) return;
    if (pendingSnap) { undo.push(pendingSnap); pendingSnap = null; const b = $('#undoBtn'); if (b) b.disabled = false; }
    const v = digits(t.value); t.value = v == null ? '' : nf.format(v);
    if (t.dataset.fam) setFam(t.dataset.id, FAMS.find(f => f.key === t.dataset.fam), t.dataset.k, v); else put(t.dataset.id, t.dataset.k, v);
    changed(false, t);
  });
}

/* ================= estrutura: Laboratório ================= */
export function restructure(kind) {
  snapshot();
  if (kind === 'add') ROSTER.fidt.push(EXTRA[(ROSTER.fidt.length - 8 + EXTRA.length * 4) % EXTRA.length]);
  else if (kind === 'rem') { delete T['idt' + ROSTER.fidt.length]; ROSTER.fidt.pop(); }
  else { LEVELS[1].concat(LEVELS[2]).forEach(n => { delete T[n.id]; }); VARIANT = kind; }
  indexOrg();
  if (kind !== 'add' && kind !== 'rem') [2, 1].forEach(l => LEVELS[l].forEach(n => seedFromChildren(n.id)));
  changed(true);
}

/* ================= formatação ================= */
export const nf = new Intl.NumberFormat('pt-BR');
export function compact(v) { const a = Math.abs(v); if (a >= 1e6) return nf.format(+(v / 1e6).toFixed(a >= 1e8 || v % 1e6 === 0 ? 0 : 1)) + ' mi'; if (a >= 1e3) return nf.format(Math.round(v / 1e3)) + ' mil'; return nf.format(v); }
export const money = v => v == null ? '—' : 'R$ ' + compact(v);
export const units = v => v == null ? '—' : nf.format(v) + ' un.';
export const fmtK = (k, v) => isMoney(k) ? money(v) : units(v);
export const pct = x => x == null || !isFinite(x) ? '—' : nf.format(Math.round(x * 100)) + '%';
export const pct1 = x => x == null || !isFinite(x) ? '—' : nf.format(Math.round(x * 1000) / 10) + '%';
export const digits = s => { const d = String(s).replace(/\D/g, '').replace(/^0+(?=\d)/, ''); return d === '' ? null : Number(d); };
export const mlabel = k => k === 'v' ? 'Valor' : k === 'u' ? 'Unidades' : k.slice(2) + (isMoney(k) ? ' · R$' : ' · un.');
export function gapTxt(id, k) {
  const own = get(id, k); if (own == null) return '<span class="dim">sem meta</span>';
  const g = own - sumK(id, k).s;
  return g === 0 ? '<span class="ok">fechado</span>' : g > 0 ? `<span class="wa">falta ${fmtK(k, g)}</span>` : `<span class="cr">excede ${fmtK(k, -g)}</span>`;
}
// paleta das unidades irmãs (mesma ordem em todas as telas)
export const CAT = ['#ff8a2a', '#9b7bff', '#1fcf8a', '#ff5fa2', '#f2c230', '#2f9bff', '#ff6a5c', '#2ccfd0', '#b5d84a', '#d98bff', '#7f95ff', '#c79a6b'];
export const catOf = id => { const p = PARENT[id]; if (!p) return 'var(--jv-arc)'; return CAT[kids(p).findIndex(c => c.id === id) % CAT.length]; };
export const I = {
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  unlock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>'
};

/* ================= avisos, revisão e voz para leitor de tela ================= */
let toastT = 0;
export function toast(msg, opt = {}) {
  const t = $('#toast');
  t.innerHTML = `${opt.busy ? '<span class="ring-spin"></span>' : ''}<span>${msg}</span>${opt.undo ? '<button class="btn sm" data-undo>Desfazer</button>' : ''}`;
  t.classList.add('on'); clearTimeout(toastT); if (!opt.busy) toastT = setTimeout(() => t.classList.remove('on'), opt.undo ? 6000 : 3600);
}
export function say(t) { const l = $('#live'); if (l) l.textContent = t; }
export function ring(r, size = 92, stroke = 7, col) {
  const c = col || (r > 1.0000001 ? 'var(--jv-crit)' : Math.abs(r - 1) < 1e-9 ? 'var(--jv-good)' : 'url(#gradRB)');
  return `<svg class="ringsvg" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="none" stroke="var(--jv-line-2)" stroke-width="${stroke}"/><circle cx="50" cy="50" r="42" fill="none" stroke="${c}" stroke-width="${stroke}" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.min(100, (r || 0) * 100)} 100" transform="rotate(-90 50 50)"/></svg>`;
}
export function openReview() {
  const P = pendings(), metas = Object.keys(NODES).filter(id => T[id] && Object.keys(T[id]).length).length;
  const vend = LEVELS[LEAF].filter(n => get(n.id, 'v') != null || get(n.id, 'u') != null).length;
  const top = get('emp', 'v'), base = levelSum(LEAF, 'v').s;
  const desc = p => { const parts = []; ['v', 'u'].forEach(k => { if (p.ks.includes(k)) parts.push(gapTxt(p.id, k)); }); const nm = new Set(p.ks.filter(k => k.includes(':')).map(k => k.slice(2))).size; if (nm) parts.push(`<span class="wa">${nm} modelo${nm > 1 ? 's' : ''} em aberto</span>`); return parts.join(' · '); };
  $('#modal').innerHTML = `<div style="display:flex;gap:10px;align-items:flex-start"><div style="flex:1"><div class="eb">Revisão · Anual 2027</div><h2 id="mdTitle">Antes de confirmar</h2></div><button class="ib" data-mclose aria-label="Fechar">${I.x}</button></div>
  <div class="kpis"><div class="kpi"><small>Metas no lote</small><b>${metas}</b></div><div class="kpi" style="--c:var(--jv-good)"><small>Vendedores com meta</small><b>${vend}/${LEVELS[LEAF].length}</b></div><div class="kpi" style="--c:var(--jv-violet)"><small>R$ até a base</small><b>${pct(top ? base / top : 0)}</b></div><div class="kpi" style="--c:var(--jv-warn)"><small>Pendências</small><b>${P.length}</b></div></div>
  ${P.length ? `<ul class="plist">${P.map(p => `<li><span style="flex:1"><b>${esc(NODES[p.id].name)}</b><br><span style="font-size:12.5px">${desc(p)}</span></span><button class="btn sm" data-goto="${p.id}">Abrir</button></li>`).join('')}</ul>` : `<div class="note"><span class="ok">${I.check.replace('<svg', '<svg width="16" height="16"')}</span>Tudo fechado: cada nível soma exatamente a meta do nível de cima.</div>`}
  <div class="mfoot"><button class="btn" data-mdraft>Salvar rascunho</button><button class="btn pri" data-mconfirm>${P.length ? `Confirmar com ${P.length} pendência${P.length > 1 ? 's' : ''}` : 'Confirmar metas'}</button></div>
  <p class="dim" style="font-size:12px;margin:10px 0 0">Simulação: nada é gravado. No Portal, a confirmação cria uma meta por unidade e por vendedor, com motivo e revisão.</p>`;
  $('#modal').classList.remove('hide'); $('#scrim').classList.remove('hide'); $('#modal [data-mclose]').focus();
}
export function closeReview() { $('#modal').classList.add('hide'); $('#scrim').classList.add('hide'); const b = $('#reviewBtn'); if (b) b.focus(); }
// número que anima até o valor novo (efeito de contagem); a chave guarda o último valor entre redesenhos
const TW = new Map();
export function tween(el, to, fmt, key, ms = 560) {
  if (!el) return; const kk = key || el.id; const from = TW.has(kk) ? TW.get(kk) : to; TW.set(kk, to);
  if (RM || from === to) { el.textContent = fmt(to); return; }
  el.textContent = fmt(from);
  const t0 = performance.now(); const step = now => { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round(from + (to - from) * e)); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
}
// redesenha sem perder o campo em que a pessoa está digitando
export function keepFocus(fn) {
  const a = document.activeElement, d = a && a.dataset || {};
  const sel = a && a.matches && a.matches('input[data-id][data-k]') ? `input[data-id="${d.id}"][data-k="${d.k}"]${d.fam ? `[data-fam="${d.fam}"]` : ':not([data-fam])'}${d.ctx ? `[data-ctx="${d.ctx}"]` : ''}` : null;
  const fromEnd = sel && a.value != null && a.selectionStart != null ? a.value.length - a.selectionStart : 0;
  fn();
  if (!sel) return; const n = document.querySelector(sel); if (!n || n === a) return;
  n.focus({ preventScroll: true }); try { const p = Math.max(0, n.value.length - fromEnd); n.setSelectionRange(p, p); } catch (e) { }
}
// valor de um campo num estado qualquer (para destacar o que mudou)
function valIn(TT, id, k, fam) {
  const g = kk => (TT[id] && TT[id][kk] != null) ? TT[id][kk] : null;
  if (!fam) return g(k); const f = FAMS.find(x => x.key === fam); const v = famKeys(f, k).map(g); return v.every(x => x == null) ? null : v.reduce((a, b) => a + (b || 0), 0);
}
export function flashChanged(root, prevJSON) {
  if (!prevJSON || RM) return; const P = JSON.parse(prevJSON); let n = 0;
  root.querySelectorAll('[data-id][data-k]').forEach(el => {
    const { id, k, fam } = el.dataset; if (valIn(P, id, k, fam) === valIn(T, id, k, fam)) return;
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); el.style.setProperty('--fd', (Math.min(n++, 40) * 18) + 'ms');
  });
}
// totais a partir dos modelos e modelos ajustados a um total
export const modelTotal = (id, pre) => { const v = MODELS.map(m => get(id, pre + ':' + m.id)); return v.every(x => x == null) ? null : v.reduce((a, b) => a + (b || 0), 0); };
export function fitModelsTo(id, pre) {
  const tot = get(id, pre); if (tot == null) return; const ks = MODELS.map(m => pre + ':' + m.id);
  let w = ks.map(k => get(id, k) || 0); if (!w.some(Boolean)) { const p = PARENT[id]; w = p ? ks.map(k => get(p, k) || 0) : []; if (!w.some(Boolean)) w = MODELS.map(m => m[pre]); }
  apportion(tot, w, unitOf(pre, tot)).forEach((v, i) => put(id, ks[i], v));
}
// ação com desfazer: guarda o estado, executa, destaca o que mudou e avisa
export function act(label, fn) { snapshot(); const prev = JSON.stringify(T); fn(); changed(true, { flash: prev }); if (label) { toast(label, { undo: true }); say(label); } }
