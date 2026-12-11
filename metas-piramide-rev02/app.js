/* Pirâmide de metas · Portal IRMEN · proposta rev02
   Protótipo estático com dados fictícios. Nada é gravado em servidor:
   o rascunho fica só no navegador (localStorage). */
import * as THREE from './vendor/three.module.min.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SMALL = matchMedia('(max-width: 900px)').matches;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = x => x * x * (3 - 2 * x);

/* ================= dados fictícios ================= */
// Mix de equipamentos da empresa. Na integração vem do cadastro de equipamentos ativo.
const MODELS = [
  { id: 'SY135C', cat: 'Escavadeiras', u: 300, v: 69000000 },
  { id: 'SY215H', cat: 'Escavadeiras', u: 250, v: 82500000 },
  { id: 'SY365H', cat: 'Escavadeiras', u: 100, v: 65000000 },
  { id: 'BHL75C', cat: 'Retroescavadeiras', u: 350, v: 73500000 },
  { id: 'SW956E', cat: 'Pás carregadeiras', u: 200, v: 56000000 },
  { id: 'STR110C', cat: 'Rolos compactadores', u: 120, v: 24000000 },
  { id: 'STG190C10', cat: 'Motoniveladoras', u: 80, v: 18400000 },
  { id: 'SS270V', cat: 'Minicarregadeiras', u: 100, v: 11600000 }
];
const MKEYS = MODELS.flatMap(m => ['u:' + m.id, 'v:' + m.id]);
const KEYS = ['v', 'u', ...MKEYS];
const isMoney = k => k[0] === 'v';

// Simula o que o Portal lê da base: quem está em cada filial hoje.
const ROSTER = {
  fcwb: ['Ana Beatriz Costa', 'Caio Henrique Lopes', 'Daniela Prado', 'Eduardo Menezes', 'Fernanda Lima', 'Gustavo Rocha'],
  fjvl: ['Helena Vasconcelos', 'Igor Tavares', 'Juliana Freitas', 'Lívia Moreira', 'Marcelo Antunes'],
  flon: ['Natália Duarte', 'Otávio Ribeiro', 'Paula Siqueira', 'Rafael Teixeira'],
  fpoa: ['Tiago Barros', 'Úrsula Campos', 'Vitor Nogueira', 'Wesley Batista', 'Yara Fontes', 'Bruno Amaral', 'Carla Peixoto', 'Diego Salles'],
  ffln: ['Elisa Rangel', 'Fábio Coutinho', 'Gabriela Mota', 'Henrique Dias'],
  fxap: ['Isabela Cruz', 'João Pedro Leal', 'Karina Bastos']
};
const EXTRA = ['Leonardo Pires', 'Mariana Couto', 'Nícolas Freire', 'Olívia Reis', 'Pedro Brandão', 'Renata Gil'];
let VARIANT = 'one';
function buildOrg() {
  const F = (id, name) => ({ id, name, children: ROSTER[id].map((n, i) => ({ id: id.slice(1) + (i + 1), name: n })) });
  const gmp = { id: 'gmp', name: 'Gerência MP', children: [F('fcwb', 'Filial Curitiba'), F('fjvl', 'Filial Joinville'), F('flon', 'Filial Londrina')] };
  const glp = { id: 'glp', name: 'Gerência Linha Pesada', children: [F('fpoa', 'Filial Porto Alegre')] };
  const gsl = { id: 'gsl', name: 'Gerência Sul', children: [F('ffln', 'Filial Florianópolis'), F('fxap', 'Filial Chapecó')] };
  const dirs = VARIANT === 'two'
    ? [{ id: 'dsul', name: 'Diretoria Sul', children: [gmp, gsl] }, { id: 'dlp', name: 'Diretoria Linha Pesada', children: [glp] }]
    : [{ id: 'dcom', name: 'Diretoria Comercial', children: [gmp, glp, gsl] }];
  return { id: 'emp', name: 'IRMEN · Empresa', children: dirs };
}
const LEAF = 4;
const LV = ['Empresa', 'Diretoria', 'Gerência', 'Filial', 'Vendedor'];
const LVP = ['Empresa', 'Diretorias', 'Gerências', 'Filiais', 'Vendedores'];
let ORG, NODES, PARENT, LEVELS;
const AZ0 = Math.PI / 4;
function indexOrg() {
  ORG = buildOrg(); NODES = {}; PARENT = {}; LEVELS = [[], [], [], [], []];
  (function idx(n, p, l) {
    n.level = l; NODES[n.id] = n; LEVELS[l].push(n); if (p) PARENT[n.id] = p.id;
    (n.children || []).forEach(c => idx(c, n, l + 1));
    n.team = l === LEAF ? 1 : n.children.reduce((s, c) => s + c.team, 0);
  })(ORG, null, 0);
  // cada vendedor ocupa a mesma fatia; os níveis de cima somam as fatias de baixo
  const step = TAU / ORG.team; let a = AZ0 - NODES.gmp.team * step / 2;
  (function set(n) {
    if (n.level === LEAF) { n.a0 = a; a += step; n.a1 = a; return; }
    n.children.forEach(set); n.a0 = n.children[0].a0; n.a1 = n.children[n.children.length - 1].a1;
  })(ORG);
  ORG.a0 = AZ0 - Math.PI; ORG.a1 = ORG.a0 + TAU;
}
const kids = id => (NODES[id] && NODES[id].children) || [];
const pathTo = id => { const p = []; let x = id; while (x) { p.unshift(x); x = PARENT[x]; } return p; };

/* ================= estado ================= */
let T = {};
const S = { sel: null, tab: 'tot', model: 'BHL75C', measure: 'v', focus: 'emp', hover: null, labels: 'names' };
const LS = 'irmen-metas-piramide-rev02';
const undo = [];
const get = (id, k) => (T[id] && T[id][k] != null) ? T[id][k] : null;
function put(id, k, v) { T[id] = T[id] || {}; if (v == null) delete T[id][k]; else T[id][k] = v; }
function sumK(id, k) { let s = 0, miss = 0; kids(id).forEach(c => { const v = get(c.id, k); if (v == null) miss++; else s += v; }); return { s, miss }; }
const isLeaf = id => NODES[id].level === LEAF;
function state(id, k) {
  const own = get(id, k);
  if (isLeaf(id)) return own ? 'full' : 'none';
  if (own == null) return 'none';
  const s = sumK(id, k).s; return s === own ? 'full' : s > own ? 'over' : 'part';
}
function apportion(total, w, unit) {
  const W = w.reduce((a, b) => a + b, 0); if (!W) return w.map(() => 0);
  const t = Math.round(total / unit), raw = w.map(x => t * x / W), fl = raw.map(Math.floor);
  const r = t - fl.reduce((a, b) => a + b, 0);
  const ord = raw.map((x, i) => [x - fl[i], i]).sort((a, b) => b[0] - a[0]);
  for (let j = 0; j < r; j++) fl[ord[j % ord.length][1]]++;
  return fl.map(x => x * unit);
}
const unitOf = (k, total) => isMoney(k) && total % 1000 === 0 ? 1000 : 1;
function weights(id, mode) {
  const ch = kids(id);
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
function modelsInto(id, mode, onlyGap) {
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
function distribute(id, keys, mode) {
  const ch = kids(id), w = weights(id, mode), mk = keys.filter(k => k.includes(':'));
  keys.filter(k => !k.includes(':')).forEach(k => { const own = get(id, k); if (own == null) return; apportion(own, w, unitOf(k, own)).forEach((v, i) => put(ch[i].id, k, v)); });
  if (mk.length >= MKEYS.length) modelsInto(id, mode, false);
  else mk.forEach(k => { const own = get(id, k); if (own == null) return; apportion(own, w, unitOf(k, own)).forEach((v, i) => put(ch[i].id, k, v)); });
}
function fillGap(id, k, mode) {
  const own = get(id, k); if (own == null) return; const gap = own - sumK(id, k).s; if (gap <= 0) return;
  const ch = kids(id); apportion(gap, weights(id, mode), unitOf(k, gap)).forEach((v, i) => put(ch[i].id, k, (get(ch[i].id, k) || 0) + v));
}
function copyAll(id, to) { KEYS.forEach(k => { const own = get(id, k); if (own == null) return; kids(id).forEach(c => put(c.id, k, c.id === to ? own : null)); }); }
function seedFromChildren(id) { KEYS.forEach(k => { const ch = kids(id).map(c => get(c.id, k)); if (ch.some(v => v != null)) put(id, k, ch.reduce((s, v) => s + (v || 0), 0)); }); }

function topOnly() { T = { emp: { v: 400000000, u: 1500 } }; MODELS.forEach(m => { T.emp['u:' + m.id] = m.u; T.emp['v:' + m.id] = m.v; }); }
function example() {
  topOnly();
  if (VARIANT === 'two') { T.dsul = { v: 250000000, u: 940 }; T.dlp = { v: 150000000, u: 560 }; distribute('emp', MKEYS, 'value'); }
  else KEYS.forEach(k => put('dcom', k, get('emp', k)));
  [['gmp', 150000000, 560], ['glp', 150000000, 560], ['gsl', 100000000, 380]].forEach(([id, v, u]) => { T[id] = { v, u }; });
  LEVELS[1].forEach(d => distribute(d.id, MKEYS, 'value'));
  put('gsl', 'u:SS270V', null); put('gsl', 'v:SS270V', null);
  [['fcwb', 60000000, 220], ['fjvl', 50000000, 190], ['flon', 40000000, 150]].forEach(([id, v, u]) => { T[id] = { v, u }; });
  distribute('gmp', MKEYS, 'value');
  T.ffln = { v: 60000000, u: 230 }; T.fxap = { v: 30000000, u: 110 };
  distribute('fcwb', KEYS, 'equal');
  kids('fjvl').slice(0, 3).forEach(c => { T[c.id] = { v: 10000000, u: 38 }; });
}
function fillAll() { [0, 1, 2, 3].forEach(l => LEVELS[l].forEach(n => { ['v', 'u'].forEach(k => fillGap(n.id, k, 'team')); modelsInto(n.id, 'value', true); })); }
function save() { try { localStorage.setItem(LS, JSON.stringify({ T, theme: document.documentElement.dataset.theme, VARIANT, ROSTER: ROSTER.fcwb, labels: S.labels })); } catch (e) { } }
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(LS) || 'null'); if (!d || !d.T) return false;
    T = d.T; if (d.theme) document.documentElement.dataset.theme = d.theme; if (d.VARIANT) VARIANT = d.VARIANT;
    if (Array.isArray(d.ROSTER) && d.ROSTER.length) ROSTER.fcwb = d.ROSTER; if (d.labels) S.labels = d.labels; return true;
  } catch (e) { } return false;
}
function snapshot() { undo.push(JSON.stringify(T)); if (undo.length > 40) undo.shift(); $('#undoBtn').disabled = false; }
function doUndo() { if (!undo.length) return; T = JSON.parse(undo.pop()); $('#undoBtn').disabled = !undo.length; changed(true); toast('Alteração desfeita.'); }

/* ================= formatação ================= */
const nf = new Intl.NumberFormat('pt-BR');
function compact(v) { const a = Math.abs(v); if (a >= 1e6) return nf.format(+(v / 1e6).toFixed(a >= 1e8 || v % 1e6 === 0 ? 0 : 1)) + ' mi'; if (a >= 1e3) return nf.format(Math.round(v / 1e3)) + ' mil'; return nf.format(v); }
const money = v => v == null ? '—' : 'R$ ' + compact(v);
const units = v => v == null ? '—' : nf.format(v) + ' un.';
const fmtK = (k, v) => isMoney(k) ? money(v) : units(v);
const pct = x => x == null ? '—' : nf.format(Math.round(x * 100)) + '%';
const digits = s => { const d = String(s).replace(/\D/g, '').replace(/^0+(?=\d)/, ''); return d === '' ? null : Number(d); };
const mlabel = k => k === 'v' ? 'Valor' : k === 'u' ? 'Unidades' : k.slice(2) + (isMoney(k) ? ' · R$' : ' · un.');
function gapTxt(id, k) {
  const own = get(id, k); if (own == null) return '<span class="dim">sem meta</span>';
  const g = own - sumK(id, k).s;
  return g === 0 ? '<span class="ok">fechado</span>' : g > 0 ? `<span class="wa">falta ${fmtK(k, g)}</span>` : `<span class="cr">excede ${fmtK(k, -g)}</span>`;
}
const I = {
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'
};

/* ================= 3D: cena ================= */
const stage = $('#stage'), canvas = $('#gl');
let ok3d = !new URLSearchParams(location.search).has('plano');
let renderer, scene, camera, clock = 0;
const H = 5.8, B = 4.8, FR = [0, .19, .37, .56, .76, 1], GY = .07;
const C = { // paleta da cena (gelo + marca)
  iceDeep: new THREE.Color('#1d86c4'), iceTop: new THREE.Color('#f4fdff'), ice: new THREE.Color('#d6f3ff'),
  lineDay: new THREE.Color('#0b141c'), lineNight: new THREE.Color('#8fe6ff'),
  brand: new THREE.Color('#ef3f4f'), crit: new THREE.Color('#ff5468'), white: new THREE.Color('#ffffff')
};
const cam = { az: AZ0, el: .2, dist: 20, ty: 2.5 }, camT = { ...cam };
let distF = 1, zoom = 1, idleUntil = 0, dirty3d = true;
const day = { t: 1, target: 1 }; // 1 = dia (Slate), 0 = noite (Dark)
const SC = {}; // objetos de cenário
let pieces = {};

function baseDist() { const a = camera ? camera.aspect : 1.5; return 20.5 * Math.max(1, 1.45 / a); }
function layer(l) { const f0 = FR[l], f1 = FR[l + 1]; return { y0: H * (1 - f1), y1: H * (1 - f0) - (l ? GY : 0), b: B * f1, t: l ? B * f0 + GY * B / H : 0 }; }
function ring(a0, a1) {
  const pts = [a0]; let c = Math.ceil((a0 - Math.PI / 4) / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 4;
  for (; c < a1 - 1e-9; c += Math.PI / 2) if (c > a0 + 1e-9) pts.push(c);
  pts.push(a1);
  return pts.map(a => { const x = Math.cos(a), z = Math.sin(a), m = Math.max(Math.abs(x), Math.abs(z)); return [x / m, z / m]; });
}
const tmpC = new THREE.Color();
function wedge(a0, a1, y0, y1, b, t, colorFn) {
  const full = a1 - a0 >= TAU - 1e-6, r = ring(a0, a1), P = [];
  const tri = (p, q, s) => P.push(p[0], p[1], p[2], q[0], q[1], q[2], s[0], s[1], s[2]);
  const Bp = r.map(([x, z]) => [x * b, y0, z * b]), Tp = r.map(([x, z]) => [x * t, y1, z * t]);
  const cb = [0, y0, 0], ct = [0, y1, 0];
  for (let i = 0; i < r.length - 1; i++) {
    tri(cb, Bp[i], Bp[i + 1]);
    if (t > 1e-6) tri(ct, Tp[i + 1], Tp[i]);
    tri(Bp[i], Tp[i + 1], Bp[i + 1]);
    if (t > 1e-6) tri(Bp[i], Tp[i], Tp[i + 1]);
  }
  if (!full) { const n = r.length - 1; tri(cb, Tp[0], Bp[0]); tri(cb, ct, Tp[0]); tri(cb, Bp[n], Tp[n]); tri(cb, Tp[n], ct); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  if (colorFn) { const col = []; for (let i = 0; i < P.length; i += 3) { const c = colorFn(P[i + 1]); col.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
  g.computeVertexNormals(); return g;
}
const iceAt = y => tmpC.lerpColors(C.iceDeep, C.iceTop, Math.pow(clamp(y / H, 0, 1), .75));
const gp = n => n.level === 0 ? 0 : .008;

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function logoTexture() {
  return canvasTex(256, 256, (x) => {
    x.scale(.5, .5); x.shadowColor = 'rgba(239,63,79,.9)'; x.shadowBlur = 50;
    x.fillStyle = '#B91C2F'; x.fill(new Path2D('M0 0H399.36L512 112.64V512H112.64L0 399.36Z'));
    x.shadowBlur = 0; x.fillStyle = '#FFFFFF';
    x.fill(new Path2D('M173.43 185.6H200.79V326.4H173.43ZM338.57 279.73V326.4H311.21V285.97L299.15 272.49H255.3V326.4H227.94V185.6H316.24L337.76 207.32V249.97L324.09 263.84ZM255.3 249.97H303.77L310.81 242.93V215.57L303.77 208.53H255.3Z'));
  });
}
const glowTex = () => canvasTex(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });

/* ---------- materiais e peças do canteiro ---------- */
const M = {};
function mats() {
  const std = (color, r, m, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...o });
  M.red = std('#b3202f', .45, .35); M.gr = std('#2a3038', .55, .45); M.dk = std('#111317', .9, .1);
  M.glass = std('#0d1a22', .08, .8, { emissive: new THREE.Color('#ffcf8a'), emissiveIntensity: 0 });
  M.steel = std('#9aa3ad', .3, .85); M.dirt = std('#6e5439', 1, 0); M.conc = std('#3a3f46', .85, .1);
  M.lamp = new THREE.MeshBasicMaterial({ color: '#3b3b3b', toneMapped: false });
  M.beacon = new THREE.MeshBasicMaterial({ color: '#ffae1f', toneMapped: false, transparent: true });
  M.redLight = new THREE.MeshBasicMaterial({ color: '#ff3040', toneMapped: false, transparent: true });
  M.orange = std('#e8731a', .6, .1); M.stripe = std('#e9edf2', .6, .1);
  M.glowSprite = glowTex();
}
function box(w, h, d, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; }
function cyl(rt, rb, h, m, seg = 14) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.castShadow = true; o.receiveShadow = true; return o; }
const LAMPS = [], GLOWS = [], BEACONS = [];
function headlight(parent, x, y, z, s = .5) {
  const l = box(.06, .1, .14, M.lamp, x, y, z); parent.add(l);
  const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: M.glowSprite, color: '#ffd9a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.scale.set(s, s, s); g.position.set(x + .04, y, z); parent.add(g); GLOWS.push(g); return l;
}
function beacon(parent, x, y, z) {
  const b = cyl(.06, .06, .1, M.beacon, 8); b.position.set(x, y, z); b.castShadow = false; parent.add(b);
  const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: M.glowSprite, color: '#ffae1f', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.scale.set(.7, .7, .7); g.position.set(x, y, z); parent.add(g); BEACONS.push(g);
}
function wheel(r, w) { const g = new THREE.Group(); const m = cyl(r, r, w, M.dk, 16); m.rotation.x = Math.PI / 2; g.add(m); const hub = cyl(r * .45, r * .45, w + .02, M.steel, 10); hub.rotation.x = Math.PI / 2; g.add(hub); return g; }

function makeExcavator() {
  const root = new THREE.Group();
  root.add(box(2.5, .45, .5, M.dk, 0, .23, .74), box(2.5, .45, .5, M.dk, 0, .23, -.74), box(1.4, .3, 1.0, M.gr, 0, .45, 0));
  const up = new THREE.Group(); up.position.y = .62; root.add(up);
  up.add(box(1.85, .72, 1.45, M.red, -.15, .36, 0), box(.5, .6, 1.38, M.gr, -1.05, .32, 0));
  up.add(box(.72, .82, .62, M.red, .45, .98, .4), box(.04, .46, .52, M.glass, .82, 1.08, .4), box(.6, .04, .5, M.glass, .45, 1.4, .4));
  headlight(up, .84, .78, .62); headlight(up, .84, .78, .16); beacon(up, .2, 1.46, .4);
  const boom = new THREE.Group(); boom.position.set(.6, .78, -.2); up.add(boom);
  boom.add(box(2.2, .3, .28, M.red, 1.1, 0, 0));
  const stick = new THREE.Group(); stick.position.set(2.2, 0, 0); boom.add(stick); stick.add(box(1.55, .24, .22, M.red, .78, 0, 0));
  const bucket = new THREE.Group(); bucket.position.set(1.55, 0, 0); stick.add(bucket); bucket.add(box(.48, .5, .6, M.gr, .18, -.12, 0));
  return { root, update(t) { up.rotation.y = .95 * Math.sin(t * .42); boom.rotation.z = .28 + .32 * Math.sin(t * .84); stick.rotation.z = -1.3 + .45 * Math.sin(t * .84 + 1.2); bucket.rotation.z = -.5 + .75 * Math.sin(t * .84 + 2.3); } };
}
function makeLoader() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  body.add(box(1.5, .78, 1.08, M.red, -.55, .78, 0), box(1.0, .52, .92, M.red, .55, .66, 0));
  body.add(box(.78, .82, .88, M.red, -.38, 1.58, 0), box(.04, .5, .74, M.glass, .02, 1.62, 0), box(.7, .04, .8, M.glass, -.38, 2.0, 0));
  headlight(body, 1.06, .8, .34); headlight(body, 1.06, .8, -.34); beacon(body, -.6, 2.06, 0);
  const wheels = [];
  [[-.82, .62], [-.82, -.62], [.72, .62], [.72, -.62]].forEach(([x, z]) => { const w = wheel(.44, .32); w.position.set(x, .44, z); body.add(w); wheels.push(w); });
  const arms = new THREE.Group(); arms.position.set(.35, .9, 0); body.add(arms);
  arms.add(box(1.45, .15, .13, M.red, .72, 0, .4), box(1.45, .15, .13, M.red, .72, 0, -.4));
  const bucket = new THREE.Group(); bucket.position.set(1.45, 0, 0); arms.add(bucket); bucket.add(box(.45, .55, 1.3, M.gr, .16, -.12, 0));
  let lastX = 0;
  return { root, base: new THREE.Vector3(), dir: new THREE.Vector3(1, 0, 0), update(t) {
    const s = Math.sin(t * .38), x = s * 2.3; this.root.position.copy(this.base).addScaledVector(this.dir, x);
    const dx = x - lastX; lastX = x; wheels.forEach(w => { w.rotation.z -= dx / .44; });
    const lift = Math.max(0, Math.cos(t * .38)); arms.rotation.z = -.3 + .6 * lift; bucket.rotation.z = .25 - .7 * lift;
  } };
}
function makeTruck() {
  const root = new THREE.Group();
  root.add(box(3.0, .3, 1.0, M.gr, 0, .62, 0), box(.9, .95, 1.1, M.red, 1.15, 1.2, 0), box(.04, .45, .9, M.glass, 1.61, 1.35, 0));
  const bed = new THREE.Group(); bed.position.set(-1.45, .8, 0); root.add(bed); bed.add(box(2.1, .9, 1.25, M.red, 1.0, .45, 0));
  const dirtTop = new THREE.Mesh(new THREE.SphereGeometry(.7, 10, 6, 0, TAU, 0, Math.PI / 2), M.dirt); dirtTop.scale.set(1.3, .45, .8); dirtTop.position.set(1.0, .9, 0); bed.add(dirtTop);
  headlight(root, 1.6, .85, .38); headlight(root, 1.6, .85, -.38); beacon(root, 1.15, 1.72, 0);
  const wheels = [];
  [[1.05, .56], [1.05, -.56], [-.6, .56], [-.6, -.56], [-1.2, .56], [-1.2, -.56]].forEach(([x, z]) => { const w = wheel(.4, .3); w.position.set(x, .4, z); root.add(w); wheels.push(w); });
  return { root, update(t) { const r = 14.2, a = AZ0 + .9 + t * .05; this.root.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); this.root.rotation.y = -a - Math.PI; wheels.forEach(w => { w.rotation.z = -t * .05 * r / .4; }); } };
}
function makeCrane() {
  const root = new THREE.Group(), lineM = new THREE.LineBasicMaterial({ color: '#7d8791', transparent: true, opacity: .8 });
  const mast = box(.5, 13, .5, M.gr, 0, 6.5, 0); root.add(mast);
  const lattice = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.52, 13, .52, 1, 18, 1)), lineM); lattice.position.y = 6.5; root.add(lattice);
  root.add(box(1.6, .5, 1.6, M.conc, 0, .25, 0));
  const top = new THREE.Group(); top.position.y = 13.2; root.add(top);
  top.add(box(11, .32, .32, M.gr, 4.6, 0, 0), box(3.4, .32, .32, M.gr, -1.6, 0, 0), box(.9, .7, .7, M.conc, -2.9, -.45, 0), box(.7, .55, .55, M.red, .55, -.45, 0), box(.28, 1.8, .28, M.gr, 0, 1.0, 0));
  top.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.9, 0), new THREE.Vector3(9.5, .15, 0)]), lineM));
  top.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.9, 0), new THREE.Vector3(-3.2, .15, 0)]), lineM));
  const tro = new THREE.Group(); tro.position.set(6.6, -.25, 0); top.add(tro); tro.add(box(.4, .2, .4, M.steel));
  const cableG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, -5, 0)]);
  const cable = new THREE.Line(cableG, lineM); tro.add(cable);
  const hook = box(.3, .4, .3, M.orange, 0, -5, 0); tro.add(hook);
  const tip = cyl(.08, .08, .12, M.redLight, 8); tip.position.set(0, 2.0, 0); top.add(tip);
  const tg = new THREE.Sprite(new THREE.SpriteMaterial({ map: M.glowSprite, color: '#ff3040', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); tg.scale.set(1.2, 1.2, 1.2); tg.position.copy(tip.position); top.add(tg);
  return { root, tipGlow: tg, update(t) {
    top.rotation.y = .55 * Math.sin(t * .07) + .4; const d = 4.8 + 1.6 * Math.sin(t * .25);
    hook.position.y = -d; cableG.attributes.position.setY(1, -d); cableG.attributes.position.needsUpdate = true; tro.position.x = 6.2 + 1.2 * Math.sin(t * .11);
  } };
}
function makePole() {
  const root = new THREE.Group();
  const p = cyl(.07, .1, 6.6, M.gr, 10); p.position.y = 3.3; root.add(p);
  root.add(box(.95, .08, .08, M.gr, .42, 6.5, 0), box(.5, .14, .32, M.gr, .85, 6.44, 0));
  const lamp = box(.42, .03, .26, M.lamp, .85, 6.36, 0); lamp.castShadow = false; root.add(lamp);
  if (!M.beamA) M.beamA = canvasTex(4, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#777'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  const coneM = new THREE.MeshBasicMaterial({ color: '#ffd38a', alphaMap: M.beamA, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 6.3, 28, 1, true), coneM); cone.position.set(.85, 3.2, 0); root.add(cone);
  const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: M.glowSprite, color: '#ffe0a8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); g.scale.set(1.6, 1.6, 1.6); g.position.set(.85, 6.3, 0); root.add(g);
  const light = new THREE.PointLight('#ffcf8a', 0, 15, 1.6); light.position.set(.85, 6.0, 0); root.add(light);
  return { root, cone, glow: g, light };
}

function buildScene() {
  mats();
  scene.fog = new THREE.Fog('#cfe3ee', 34, 95);
  // céu
  SC.skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, bot: { value: new THREE.Color() } };
  SC.sky = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), new THREE.ShaderMaterial({
    uniforms: SC.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 bot; varying vec3 vD; void main(){ float h=vD.y; vec3 c = h>0.0 ? mix(hor, top, pow(clamp(h*1.6,0.0,1.0),0.6)) : mix(hor, bot, pow(clamp(-h*3.0,0.0,1.0),0.5)); gl_FragColor=vec4(c,1.0);\n#include <colorspace_fragment>\n}'
  }));
  scene.add(SC.sky);
  // estrelas
  const sp = []; const nS = SMALL ? 350 : 900;
  for (let i = 0; i < nS; i++) { const a = Math.random() * TAU, y = .06 + Math.random() * .94, r = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * r * 110, y * 110, Math.sin(a) * r * 110); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  SC.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#e6eeff', size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(SC.stars);
  // sol e lua presos à câmera: sempre no fundo da vista, nascem e se põem atrás do terreno
  scene.add(camera);
  SC.sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 256, (x, w) => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,248,1)'); g.addColorStop(.16, 'rgba(255,246,220,1)'); g.addColorStop(.2, 'rgba(255,214,150,.65)'); g.addColorStop(.5, 'rgba(255,190,120,.18)'); g.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }), fog: false, depthWrite: false, transparent: true }));
  SC.sun.scale.set(30, 30, 1); camera.add(SC.sun);
  SC.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 256, (x, w) => {
    const g = x.createRadialGradient(128, 128, 30, 128, 128, 128); g.addColorStop(0, 'rgba(190,215,255,.35)'); g.addColorStop(1, 'rgba(190,215,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w);
    x.beginPath(); x.arc(128, 128, 34, 0, TAU); x.fillStyle = '#eef3ff'; x.fill();
    x.fillStyle = 'rgba(150,165,190,.45)'; [[116, 118, 8], [140, 132, 6], [124, 146, 5], [142, 112, 4]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); });
  }), fog: false, depthWrite: false, transparent: true }));
  SC.moon.scale.set(20, 20, 1); camera.add(SC.moon);
  // luzes
  SC.hemi = new THREE.HemisphereLight('#dfefff', '#6b5a44', .9); scene.add(SC.hemi);
  SC.key = new THREE.DirectionalLight('#fff1d6', 2.2); scene.add(SC.key); scene.add(SC.key.target);
  SC.key.castShadow = !SMALL; SC.key.shadow.mapSize.set(2048, 2048);
  Object.assign(SC.key.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 90 }); SC.key.shadow.bias = -.0006;
  SC.rim = new THREE.DirectionalLight('#9fdcff', .6); scene.add(SC.rim);
  SC.apexLight = new THREE.PointLight('#3fd0ff', 0, 14, 1.5); SC.apexLight.position.set(0, H + 1.2, 0); scene.add(SC.apexLight);
  // terreno
  const dirt = canvasTex(256, 256, (x, w) => { x.fillStyle = '#8a7356'; x.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { const v = 90 + Math.random() * 70; x.fillStyle = `rgba(${v + 30},${v + 10},${v - 20},${.25 + Math.random() * .35})`; x.fillRect(Math.random() * w, Math.random() * w, 1 + Math.random() * 3, 1 + Math.random() * 3); } });
  dirt.wrapS = dirt.wrapT = THREE.RepeatWrapping; dirt.repeat.set(40, 40);
  SC.groundM = new THREE.MeshStandardMaterial({ color: '#ffffff', map: dirt, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), SC.groundM); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // fundação da pirâmide
  const s = B * 1.16;
  const plinth = box(s * 2, .16, s * 2, M.conc, 0, .02, 0); plinth.castShadow = false; scene.add(plinth);
  SC.plinthLine = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s * 2, .16, s * 2)), new THREE.LineBasicMaterial({ color: '#3fd0ff', transparent: true, opacity: .6 })); SC.plinthLine.position.y = .02; scene.add(SC.plinthLine);
  // montanhas ao longe
  const mtM = new THREE.MeshStandardMaterial({ color: '#4c5a5e', roughness: 1, flatShading: true });
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + Math.random() * .2, r = 78 + Math.random() * 18, h = 6 + Math.random() * 12; const m = new THREE.Mesh(new THREE.ConeGeometry(9 + Math.random() * 10, h, 5 + (i % 3)), mtM); m.position.set(Math.cos(a) * r, h / 2 - .5, Math.sin(a) * r); m.rotation.y = Math.random() * 3; scene.add(m); }
  SC.mtM = mtM;
  // máquinas e obra
  const place = (o, a, r, rot = 0) => { o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); o.rotation.y = rot; scene.add(o); return o; };
  SC.exc = makeExcavator(); const ea = AZ0 + 2.35; place(SC.exc.root, ea, 9.6, -ea + Math.PI * .1); SC.exc.root.scale.setScalar(.85);
  const pile = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.2, 14), M.dirt); pile.castShadow = pile.receiveShadow = true; place(pile, ea + .32, 10.6);
  SC.ldr = makeLoader(); const la = AZ0 - 2.2; SC.ldr.base.set(Math.cos(la) * 10.2, 0, Math.sin(la) * 10.2); SC.ldr.root.rotation.y = -la; SC.ldr.dir.set(Math.cos(la), 0, Math.sin(la)); SC.ldr.root.scale.setScalar(.85); scene.add(SC.ldr.root);
  const pile2 = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.0, 14), M.dirt); pile2.castShadow = pile2.receiveShadow = true; place(pile2, la, 14.2);
  SC.trk = makeTruck(); SC.trk.root.scale.setScalar(.85); scene.add(SC.trk.root);
  SC.crn = makeCrane(); place(SC.crn.root, AZ0 + Math.PI + .9, 12.5, .8);
  SC.poles = [0, 1, 2, 3].map(i => { const p = makePole(), a = AZ0 + Math.PI / 4 + i * Math.PI / 2 + .25; place(p.root, a, 12.4, -a + Math.PI); p.root.updateMatrixWorld(true); scene.attach(p.light); return p; });
  SC.props = [SC.exc.root, SC.ldr.root, SC.trk.root, SC.crn.root, pile, pile2, ...SC.poles.map(p => p.root)];
  // cones e barreiras
  SC.small = [];
  for (let i = 0; i < 14; i++) { const a = AZ0 + .4 + i * .17, c = cyl(0, .14, .4, M.orange, 10); c.position.set(Math.cos(a) * 8.6, .2, Math.sin(a) * 8.6); scene.add(c); SC.small.push(c); }
  for (let i = 0; i < 6; i++) { const a = AZ0 - 1.4 + i * .3, g = new THREE.Group(); g.add(box(1.0, .32, .1, M.stripe, 0, .55, 0), box(.08, .55, .08, M.gr, -.4, .27, 0), box(.08, .55, .08, M.gr, .4, .27, 0)); g.scale.setScalar(.75); g.position.set(Math.cos(a) * 9, 0, Math.sin(a) * 9); g.rotation.y = -a + Math.PI / 2; scene.add(g); SC.small.push(g); }
  SC.props.push(...SC.small);
  // marca no topo: símbolo IR + dois arcos tracejados (assinatura AVA/JARVIS)
  SC.logo = new THREE.Sprite(new THREE.SpriteMaterial({ map: logoTexture(), transparent: true, depthWrite: false })); SC.logo.scale.set(.85, .85, .85); scene.add(SC.logo);
  const arcLine = (r, color) => { const pts = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU * .78; pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); } const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color, dashSize: .18, gapSize: .1, transparent: true, opacity: .9, toneMapped: false })); l.computeLineDistances(); return l; };
  SC.ringA = arcLine(.95, '#3fd0ff'); SC.ringB = arcLine(1.15, '#ef3f4f'); scene.add(SC.ringA, SC.ringB);
  SC.beam = new THREE.Mesh(new THREE.CylinderGeometry(.04, .5, 16, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#3fd0ff', transparent: true, opacity: .05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  scene.add(SC.beam);
}

/* ---------- pirâmide ---------- */
function buildPieces(intro) {
  Object.values(pieces).forEach(P => { scene.remove(P.grp); P.shell.geometry.dispose(); P.fill.geometry.dispose(); P.edges.geometry.dispose(); });
  pieces = {};
  const now = performance.now();
  Object.values(NODES).forEach(n => {
    const L = layer(n.level), g = wedge(n.a0 + gp(n), n.a1 - gp(n), L.y0, L.y1, L.b, L.t);
    const apex = n.level === 0;
    const shell = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: apex ? C.brand : C.ice, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide, roughness: .06, metalness: .1, clearcoat: 1, clearcoatRoughness: .08, emissive: apex ? C.brand : C.ice, emissiveIntensity: 0 }));
    shell.userData.id = n.id; shell.renderOrder = 2;
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ transparent: true, opacity: .7, toneMapped: false }));
    edges.renderOrder = 3;
    const fill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: .96, roughness: .16, metalness: .05, emissive: apex ? C.brand : new THREE.Color('#4cc9ff'), emissiveIntensity: .1 }));
    fill.renderOrder = 1; fill.castShadow = true;
    const grp = new THREE.Group(); grp.add(fill, shell, edges); scene.add(grp);
    const start = intro ? { off: 3.5 + Math.random() * 2, lift: -1.2 - Math.random(), alpha: 0, glow: 0 } : { off: .04, lift: 0, alpha: 1, glow: 0 };
    pieces[n.id] = { n, L, grp, shell, edges, fill, mid: (n.a0 + n.a1) / 2, cur: { ...start }, tgt: { ...start }, next: null, p: -1, st: '', pulse: 0 };
  });
  dirty3d = true;
  scheduleTargets(intro ? 'intro' : null);
}
function fillColorMul(st, n) { return st === 'over' ? C.crit : n.level === 0 ? C.brand : C.white; }
function updateFills() {
  const k = S.measure;
  for (const id in pieces) {
    const P = pieces[id], n = P.n, L = P.L, st = state(id, k);
    let p = 0;
    if (n.level === LEAF) p = st === 'full' ? 1 : 0;
    else { const own = get(id, k); if (own) p = Math.min(1, sumK(id, k).s / own); if (st === 'over') p = 1; }
    if (Math.abs(p - P.p) > 1e-4) {
      P.fill.geometry.dispose();
      const e = n.level ? gp(n) + .006 : 0, y0 = L.y0 + .015, hh = (L.y1 - L.y0 - .03) * p;
      P.fill.geometry = p > .002 ? wedge(n.a0 + e, n.a1 - e, y0, y0 + hh, L.b * .972, (L.b + (L.t - L.b) * p) * .972, iceAt) : new THREE.BufferGeometry();
      P.p = p;
    }
    if (st === 'full' && P.st && P.st !== 'full' && n.level < LEAF) P.pulse = 1;
    P.st = st; P.fill.material.color.copy(fillColorMul(st, n));
  }
  dirty3d = false;
}
function relation(id, sel) {
  if (id === sel) return 'self';
  if (PARENT[id] === sel) return 'child';
  if (pathTo(sel).includes(id)) return 'anc';
  return 'other';
}
function targetFor(id, sel) {
  const l = pieces[id].n.level, t = { off: .04, lift: 0, alpha: 1, glow: 0 };
  if (!sel) return t;
  const r = relation(id, sel), sep = .55;
  t.lift = (LEAF - l) * sep;
  if (r === 'self') { t.off = l ? .5 : 0; t.lift += .3; t.glow = 1; }
  else if (r === 'child') { t.off = l === LEAF ? 1.9 : 1.25; t.glow = .35; }
  else if (r === 'anc') { t.off = l ? .2 : 0; t.alpha = .85; }
  else { t.off = 5 + l * .4; t.lift = -1.6; t.alpha = 0; }
  return t;
}
function angDist(a, b) { let d = Math.abs(((a - b) % TAU + TAU) % TAU); return Math.min(d, TAU - d); }
function scheduleTargets(mode) {
  const now = performance.now(), sel = S.sel, m = RM ? 0 : 1;
  const selMid = sel && pieces[sel] ? pieces[sel].mid : 0;
  for (const id in pieces) {
    const P = pieces[id], l = P.n.level, tgt = targetFor(id, sel); let d;
    if (mode === 'intro' || mode === 'close') d = (LEAF - l) * 170 + Math.random() * 160 + (mode === 'intro' ? 200 : 0);
    else if (!sel) d = 0;
    else { const r = relation(id, sel); d = r === 'other' ? 40 + angDist(P.mid, selMid) / Math.PI * 380 + (LEAF - l) * 30 : r === 'anc' ? 300 + l * 90 : r === 'self' ? 520 : 680 + kids(sel).findIndex(c => c.id === id) * 55; }
    P.next = { at: now + d * m, tgt };
  }
}
function unwrap(target, from) { return target + TAU * Math.round((from - target) / TAU); }
function aimAt(id) {
  const n = NODES[id], l = n.level;
  camT.az = l ? unwrap(pieces[id] ? pieces[id].mid : (n.a0 + n.a1) / 2, cam.az) : cam.az + Math.PI / 2;
  camT.el = [.95, .5, .4, .32, .26][l]; distF = [1.0, .95, .9, .85, .8][l];
  camT.ty = [4.6, 4.2, 3.8, 3.2, 2.6][l];
}

/* ---------- dia e noite ---------- */
const DAY = { top: new THREE.Color('#3f86c9'), hor: new THREE.Color('#d8e7ef'), bot: new THREE.Color('#9b8a70'), fog: new THREE.Color('#d2e2ea'), hemiS: new THREE.Color('#e4f2ff'), hemiG: new THREE.Color('#7a6650'), key: new THREE.Color('#fff0d4'), mt: new THREE.Color('#5d6f78'), ground: new THREE.Color('#ffffff') };
const NIGHT = { top: new THREE.Color('#03060c'), hor: new THREE.Color('#0b2131'), bot: new THREE.Color('#05070a'), fog: new THREE.Color('#0a1a26'), hemiS: new THREE.Color('#2a3d5c'), hemiG: new THREE.Color('#0a0c10'), key: new THREE.Color('#9fb6ff'), mt: new THREE.Color('#0c151c'), ground: new THREE.Color('#3a3f4a') };
const DUSK = new THREE.Color('#ff8a4a');
const cA = new THREE.Color();
function applyDay(t, now) {
  const d = ease(clamp(t, 0, 1)), dusk = Math.sin(Math.PI * clamp(t, 0, 1));
  const L = (k) => cA.lerpColors(NIGHT[k], DAY[k], d);
  SC.skyU.top.value.copy(L('top')); SC.skyU.hor.value.copy(L('hor')).lerp(DUSK, dusk * .55); SC.skyU.bot.value.copy(L('bot'));
  scene.fog.color.copy(L('fog')).lerp(DUSK, dusk * .3);
  SC.hemi.color.copy(L('hemiS')); SC.hemi.groundColor.copy(L('hemiG')); SC.hemi.intensity = .35 + .65 * d;
  SC.key.color.copy(L('key')).lerp(DUSK, dusk * .5); SC.key.intensity = .5 + 1.9 * d;
  SC.rim.intensity = .5 + .3 * (1 - d);
  SC.mtM.color.copy(L('mt')); SC.groundM.color.copy(L('ground'));
  SC.stars.material.opacity = clamp(1 - d * 2.6, 0, 1);
  // sol sobe no dia; lua sobe na noite (coordenadas da câmera, a 80 de distância)
  const s = d, m = 1 - d;
  const hh = 80 * Math.tan(camera.fov * Math.PI / 360), hw = hh * camera.aspect;
  SC.sun.position.set(hw * (.62 - .2 * s), hh * (-.7 + 1.38 * s), -80); SC.sun.material.opacity = clamp(s * 1.4, 0, 1);
  SC.moon.position.set(-hw * (.6 - .16 * m), hh * (-.7 + 1.36 * m), -80); SC.moon.material.opacity = clamp(m * 1.4, 0, 1);
  renderer.toneMappingExposure = .95 + .2 * (1 - d);
  const night = 1 - d;
  M.glass.emissiveIntensity = night * .9;
  M.lamp.color.setRGB(.23 + .77 * night, .23 + .68 * night, .23 + .45 * night);
  GLOWS.forEach(g => { g.material.opacity = night * .95; });
  SC.poles.forEach(p => { p.cone.material.opacity = night * .2; p.glow.material.opacity = night; p.light.intensity = night * 26; });
  SC.apexLight.intensity = night * 14;
  SC.beam.material.opacity = .03 + night * .09;
  SC.plinthLine.material.opacity = .25 + night * .55;
  const blink = (Math.sin(now / 160) > .2 ? 1 : .15);
  BEACONS.forEach(g => { g.material.opacity = (.35 + .65 * night) * blink; });
  SC.crn.tipGlow.material.opacity = night * (Math.sin(now / 500) > 0 ? 1 : .1);
  M.redLight.opacity = .4 + .6 * night;
  // pirâmide: gelo com linhas escuras de dia; gelo luminoso com linhas ciano à noite
  for (const id in pieces) {
    const P = pieces[id];
    P.edges.material.color.lerpColors(C.lineNight, C.lineDay, d);
    if (P.n.level === 0) P.edges.material.color.lerp(C.brand, .5);
    P.shellBase = .12 + .1 * d; P.emBase = .08 + .45 * night;
  }
}

/* ---------- laço ---------- */
let last = performance.now(), drag = null, tipFor = null;
function init3d() {
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { ok3d = false; return; }
  renderer.setPixelRatio(Math.min(SMALL ? 1.5 : 2, devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !SMALL; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(40, 1, .1, 400);
  buildScene();
  day.t = day.target = document.documentElement.dataset.theme === 'light' ? 1 : 0;
  buildPieces(true);
  new ResizeObserver(resize).observe(stage); resize();
  requestAnimationFrame(loop);
}
function resize() { if (!ok3d) return; const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
const vF = new THREE.Vector3(), vR = new THREE.Vector3(), vU = new THREE.Vector3(0, 1, 0);
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; clock += RM ? 0 : dt;
  const k = RM ? 1 : 1 - Math.exp(-dt * 4);
  if (dirty3d) updateFills();
  // dia e noite
  if (day.t !== day.target) { const step = RM ? 1 : dt / 3.2; day.t = day.t < day.target ? Math.min(day.target, day.t + step) : Math.max(day.target, day.t - step); }
  applyDay(day.t, now);
  // câmera
  if (!S.sel && !RM && now > idleUntil && !drag) camT.az += dt * .07;
  camT.dist = baseDist() * distF * zoom;
  for (const p of ['az', 'el', 'dist', 'ty']) cam[p] += (camT[p] - cam[p]) * k;
  const ce = Math.cos(cam.el);
  camera.position.set(Math.cos(cam.az) * ce * cam.dist, cam.ty + Math.sin(cam.el) * cam.dist, Math.sin(cam.az) * ce * cam.dist);
  camera.lookAt(0, cam.ty, 0);
  // luz principal acompanha a câmera (lado direito, à frente); contraluz do lado do sol
  camera.getWorldDirection(vF); vR.crossVectors(vF, vU).normalize();
  SC.key.position.set(0, 0, 0).addScaledVector(vR, 14).addScaledVector(vF, -10); SC.key.position.y = 22;
  SC.rim.position.set(0, 0, 0).addScaledVector(vR, -8).addScaledVector(vF, 14); SC.rim.position.y = 10;
  // máquinas
  SC.exc.update(clock); SC.ldr.update(clock); SC.trk.update(clock); SC.crn.update(clock);
  // cenário não tampa a pirâmide: o que fica entre a câmera e o centro se recolhe no chão
  { const cl = Math.hypot(camera.position.x, camera.position.z) || 1, ux = camera.position.x / cl, uz = camera.position.z / cl;
    SC.props.forEach(o => { const u = o.userData; if (u.s0 == null) { u.s0 = o.scale.x; u.k = 1; }
      const px = o.position.x, pz = o.position.z, t = px * ux + pz * uz, lat = Math.abs(px * uz - pz * ux);
      const want = (t > 2.5 && lat < 3.2 + .32 * t) || Math.hypot(px - camera.position.x, pz - camera.position.z) < 9.5 ? 0 : 1; u.k += (want - u.k) * Math.min(1, dt * 5);
      o.visible = u.k > .02; o.scale.setScalar(u.s0 * Math.max(u.k, .001)); }); }
  // peças
  const hi = S.hover || tipFor;
  for (const id in pieces) {
    const P = pieces[id], c = P.cur;
    if (P.next && now >= P.next.at) { P.tgt = P.next.tgt; P.next = null; }
    const t = P.tgt;
    for (const q of ['off', 'lift', 'alpha', 'glow']) c[q] += (t[q] - c[q]) * k;
    P.pulse = Math.max(0, P.pulse - dt * .9);
    const g = Math.max(c.glow, id === hi ? 1 : 0, P.pulse);
    P.grp.position.set(Math.cos(P.mid) * c.off, c.lift, Math.sin(P.mid) * c.off);
    P.grp.scale.setScalar(1 + P.pulse * .05);
    P.grp.visible = c.alpha > .01;
    P.shell.material.opacity = (P.shellBase || .15) * c.alpha + g * .1;
    P.shell.material.emissiveIntensity = (P.emBase || .1) * .35 + g * .15;
    P.edges.material.opacity = (.45 + .55 * g) * c.alpha;
    P.fill.material.opacity = .96 * c.alpha;
    P.fill.material.emissiveIntensity = (P.emBase || .1) + g * .35;
  }
  const A = pieces.emp.cur, y = H + .85 + A.lift + (RM ? 0 : Math.sin(now / 900) * .08);
  SC.logo.position.set(0, y, 0); SC.ringA.position.set(0, y, 0); SC.ringB.position.set(0, y, 0);
  SC.ringA.rotation.set(.35, clock * .9, .1); SC.ringB.rotation.set(-.3, -clock * .6, -.15);
  const ra = S.sel === 'emp' ? 1.6 : 1; SC.ringA.scale.setScalar(ra); SC.ringB.scale.setScalar(ra);
  SC.beam.position.set(0, y + 8, 0); SC.apexLight.position.set(0, y, 0);
  renderer.render(scene, camera);
  placeLabels();
  requestAnimationFrame(loop);
}

/* ---------- rótulos ---------- */
const labelEls = {};
function labelIds() {
  if (S.labels === 'off') return S.sel ? [S.sel] : [];
  const vis = Object.keys(pieces).filter(id => pieces[id].tgt.alpha > .05 || (pieces[id].next && pieces[id].next.tgt.alpha > .05));
  const pr = id => { if (id === S.sel) return -10; if (S.sel && PARENT[id] === S.sel) return -5; return NODES[id].level; };
  return vis.sort((a, b) => pr(a) - pr(b));
}
function labelHTML(id) {
  const k = S.measure, n = NODES[id], own = get(id, k), st = state(id, k);
  let c = null; if (n.level < LEAF) { if (own) c = sumK(id, k).s / own; } else { const pv = get(PARENT[id], k); if (pv && own != null) c = own / pv; }
  const cls = n.level === LEAF ? '' : st === 'full' ? 'ok' : st === 'over' ? 'cr' : 'wa';
  const nums = `<span class="mono">${fmtK(k, own)}</span>${c != null ? ` · <span class="mono ${cls}">${pct(c)}</span>` : ''}`;
  if (S.labels === 'values' && id !== S.sel) return nums;
  const name = n.level === LEAF && id !== S.sel ? n.name.split(' ').slice(0, 2).join(' ') : n.name;
  return `${n.level < 2 || id === S.sel ? `<span class="lv">${LV[n.level]}</span>` : ''}<b>${esc(name)}</b>${nums}`;
}
function refreshLabels() {
  if (!ok3d) return;
  const want = labelIds(), set = new Set(want), box = $('#labels');
  Object.keys(labelEls).forEach(id => { if (!set.has(id)) { labelEls[id].remove(); delete labelEls[id]; } });
  want.forEach(id => {
    let el = labelEls[id]; if (!el) { el = document.createElement('div'); box.appendChild(el); labelEls[id] = el; }
    el.innerHTML = labelHTML(id); const st = state(id, S.measure), n = NODES[id];
    el.className = 'l3' + (id === S.sel ? ' sel' : '') + (st === 'full' && n.level < LEAF ? ' done' : st === 'over' ? ' over' : '') + (n.level >= 3 && id !== S.sel ? ' mini' : '');
    el._w = el.offsetWidth; el._h = el.offsetHeight;
  });
  labelOrder = want;
}
let labelOrder = [];
const v3 = new THREE.Vector3();
function anchor(id) {
  const P = pieces[id], L = P.L, m = P.mid;
  if (P.n.level === 0) return v3.set(0, H + 1.75 + P.cur.lift, 0);
  const sq = 1 / Math.max(Math.abs(Math.cos(m)), Math.abs(Math.sin(m))), r = (L.b * .55 + L.t * .45) * sq + P.cur.off;
  return v3.set(Math.cos(m) * r, (L.y0 + L.y1) / 2 + P.cur.lift + .12, Math.sin(m) * r);
}
function project(id) { anchor(id).project(camera); return { x: (v3.x + 1) / 2 * stage.clientWidth, y: (1 - v3.y) / 2 * stage.clientHeight, z: v3.z }; }
function placeLabels() {
  const placed = [], W = stage.clientWidth, Hh = stage.clientHeight;
  for (const id of labelOrder) {
    const el = labelEls[id]; if (!el) continue;
    const P = pieces[id]; if (!P) continue;
    const p = project(id), w = el._w || 80, h = el._h || 30;
    const rect = { x: p.x - w / 2, y: p.y - h - 6, w, h };
    let show = p.z < 1 && P.cur.alpha > .35 && rect.x > -w / 2 && rect.x < W - w / 2 && rect.y > -h && rect.y < Hh;
    if (show && id !== S.sel) show = !placed.some(q => rect.x < q.x + q.w + 4 && rect.x + rect.w + 4 > q.x && rect.y < q.y + q.h + 3 && rect.y + rect.h + 3 > q.y);
    if (show) placed.push(rect);
    el.style.transform = `translate(${p.x}px,${p.y - 6}px) translate(-50%,-100%)`;
    el.style.opacity = show ? 1 : 0;
  }
  if (tipFor && !drag && pieces[tipFor]) { const p = project(tipFor); showTip(tipFor, p.x + 14, p.y + 8, true); }
}

/* ---------- interação ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(x, y) {
  const r = canvas.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(Object.values(pieces).filter(P => P.grp.visible).map(P => P.shell), false);
  const h = hits.find(h => pieces[h.object.userData.id].cur.alpha > .3);
  return h ? h.object.userData.id : null;
}
function showTip(id, x, y, kb) {
  const n = NODES[id], k = S.measure, own = get(id, k), tip = $('#tip');
  tip.innerHTML = `<div class="lbl">${LV[n.level]}</div><b>${esc(n.name)}</b><div class="mono">${fmtK(k, own)}</div>${n.level < LEAF ? `<div>${gapTxt(id, k)}</div>` : ''}<div class="dim" style="font-size:11px">${kb ? 'Enter abre' : 'Clique para abrir'}</div>`;
  tip.classList.remove('hide');
  const w = stage.clientWidth, tw = tip.offsetWidth; tip.style.left = Math.min(x, w - tw - 8) + 'px'; tip.style.top = y + 'px';
}
function hideTip() { $('#tip').classList.add('hide'); tipFor = null; }
function bind3d() {
  stage.addEventListener('pointerdown', e => { if (e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => {
    if (drag) {
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) { drag.moved = true; stage.classList.add('dragging'); hideTip(); }
      if (drag.moved) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; cam.az += dx * .008; camT.az = cam.az; cam.el = clamp(cam.el + dy * .006, .06, 1.4); camT.el = cam.el; idleUntil = performance.now() + 6000; }
      return;
    }
    if (e.pointerType === 'mouse') {
      const id = pick(e.clientX, e.clientY); S.hover = id;
      if (id) { const r = stage.getBoundingClientRect(); showTip(id, e.clientX - r.left + 14, e.clientY - r.top + 10); } else $('#tip').classList.add('hide');
      stage.style.cursor = id ? 'pointer' : '';
    }
  });
  stage.addEventListener('pointerup', e => {
    if (!drag) return; const moved = drag.moved; drag = null; stage.classList.remove('dragging'); if (moved) return;
    const id = pick(e.clientX, e.clientY); if (id) openNode(id); else if (S.sel) closeNode();
  });
  stage.addEventListener('pointerleave', () => { S.hover = null; if (!tipFor) $('#tip').classList.add('hide'); });
  stage.addEventListener('wheel', e => { e.preventDefault(); zoom = clamp(zoom * (1 + e.deltaY * .001), .5, 1.7); idleUntil = performance.now() + 6000; }, { passive: false });
}
function stageKey(e) {
  const id = NODES[S.focus] ? S.focus : 'emp', n = NODES[id];
  const go = x => { if (!x) return; S.focus = x; tipFor = x; say(`${LV[NODES[x].level]} ${NODES[x].name}. ${fmtK(S.measure, get(x, S.measure))}`); e.preventDefault(); };
  if (e.key === 'ArrowUp') go(PARENT[id]);
  else if (e.key === 'ArrowDown') go(kids(id)[0] && kids(id)[0].id);
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const row = LEVELS[n.level], i = row.indexOf(n); go(row[(i + (e.key === 'ArrowRight' ? 1 : -1) + row.length) % row.length].id); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openNode(id); }
}
function renderFlat() {
  const k = S.measure;
  $('#flat').innerHTML = LEVELS.map((row, l) => `<div class="row" style="width:${(l + 1) * 20}%">${row.map(n => {
    const own = get(n.id, k), p = n.level === LEAF ? (own ? 1 : 0) : own ? Math.min(1, sumK(n.id, k).s / own) : 0;
    return `<button data-open="${n.id}" style="flex:${n.team} 1 0" title="${esc(n.name)}" aria-pressed="${S.sel === n.id}">${esc(n.level === LEAF ? n.name.split(' ')[0] : n.name)}<i style="width:${p * 100}%"></i></button>`;
  }).join('')}</div>`).join('');
}

/* ================= HUD ================= */
function renderMeasure() {
  const m = S.measure, eq = m.startsWith('u:');
  $('#measureSeg').innerHTML = `<button data-m="v" aria-pressed="${m === 'v'}">Valor</button><button data-m="u" aria-pressed="${m === 'u'}">Unidades</button>
  <span class="menu"><button data-m="eq" aria-pressed="${eq}" aria-haspopup="menu" aria-expanded="false">${eq ? esc(m.slice(2)) : 'Equipamento'} ▾</button>
  <div class="pop models hide" id="mdMenu" role="menu">${MODELS.map(x => `<button role="menuitem" data-mm="${x.id}">${x.id}<small>${esc(x.cat)}</small></button>`).join('')}</div></span>`;
  $$('#labelSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.lb === S.labels));
}
function levelSum(l, k) { let s = 0, n = 0; LEVELS[l].forEach(x => { const v = get(x.id, k); if (v != null) { s += v; n++; } }); return { s, n }; }
function renderLadder() {
  const k = S.measure, top = get('emp', k), sl = S.sel ? NODES[S.sel].level : -1;
  $('#ladder').innerHTML = `<div class="lbl" style="margin:0 2px 4px">Escada · ${esc(mlabel(k))}</div>` + LEVELS.map((row, l) => {
    const { s, n } = levelSum(l, k), r = top ? s / top : 0;
    const cls = r > 1.0000001 ? 'over' : Math.abs(r - 1) < 1e-9 ? 'full' : '';
    return `${l ? '<div class="step-arrow" aria-hidden="true">▼</div>' : ''}<button class="rung ${sl === l ? 'on' : ''}" data-rung="${l}">
      <div class="lbl">${LVP[l]}${l ? ` · ${n}/${row.length}` : ''}</div><div class="v">${fmtK(k, l ? s : top)}</div>
      <div class="meter"><span class="${cls}" style="width:${Math.min(100, r * 100)}%"></span></div>
      <div class="ft"><span>${l ? 'da meta da empresa' : 'meta do ano'}</span><span class="mono">${pct(r)}</span></div></button>`;
  }).join('');
  const base = levelSum(LEAF, k).s;
  $('#status').innerHTML = `<div class="lbl">Chegou aos vendedores</div><div class="big">${pct(top ? base / top : 0)}</div><div class="sub">${fmtK(k, base)} de ${fmtK(k, top)}</div>`;
}

/* ================= painel ================= */
function num(id, k, ro) {
  const v = get(id, k), m = isMoney(k);
  return `<div class="num ${ro ? 'ro' : ''}">${m ? '<span>R$</span>' : ''}<input id="in-${id}-${k.replace(':', '_')}" data-id="${id}" data-k="${k}" inputmode="numeric" autocomplete="off" value="${v == null ? '' : nf.format(v)}" placeholder="—" aria-label="${esc(NODES[id].name)} · ${esc(mlabel(k))}" ${ro ? 'readonly tabindex="-1"' : ''}>${m ? '' : '<span>un.</span>'}</div>`;
}
function ringSVG(id) {
  const n = NODES[id], k = S.tab === 'eq' ? 'u:' + S.model : 'v';
  let r = null, lab = 'distribuído', st = 'part';
  if (n.level < LEAF) { const own = get(id, k); if (own) r = sumK(id, k).s / own; st = state(id, k); }
  else { const pv = get(PARENT[id], 'v'), v = get(id, 'v'); if (pv && v != null) r = v / pv; lab = 'da filial'; }
  const col = st === 'full' && n.level < LEAF ? 'var(--jv-good)' : st === 'over' ? 'var(--jv-crit)' : 'var(--jv-arc)';
  return `<div class="ring" id="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="var(--jv-line-2)" stroke-width="7"/><circle cx="50" cy="50" r="42" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.min(100, (r || 0) * 100)} 100"/></svg><div class="c"><div><b>${pct(r)}</b><br><small>${lab}</small></div></div></div>`;
}
const artigo = l => [3, 4].includes(l) || l === 0 ? (l === 4 ? 'o' : 'a') : 'a';
function renderPanel() {
  const id = S.sel, pn = $('#panel'); if (!id) { pn.hidden = true; return; }
  const n = NODES[id], ch = kids(id), par = PARENT[id];
  const tabs = n.level < LEAF ? [['meta', n.level === 0 ? 'Meta da empresa' : 'Meta'], ['tot', 'Dividir R$ e un.'], ['eq', 'Dividir equipamentos']] : [['meta', 'Meta']];
  if (!tabs.some(t => t[0] === S.tab)) S.tab = tabs[0][0];
  pn.innerHTML = `<div class="ph"><div class="crumbs">${pathTo(id).map((p, i, a) => `${i ? '<span>›</span>' : ''}<button data-go="${p}" ${i === a.length - 1 ? 'aria-current="page"' : ''}>${esc(NODES[p].name)}</button>`).join('')}</div>
    <div style="display:flex;gap:10px;align-items:flex-start"><div style="flex:1"><div class="eb">${LV[n.level]}${n.level < LEAF ? ` · ${ch.length} ${ch.length > 1 ? LVP[n.level + 1].toLowerCase() : LV[n.level + 1].toLowerCase()}${n.level < 3 ? ` · ${n.team} vendedores` : ''}` : ''}</div><h2>${esc(n.name)}</h2></div><button class="ib" id="closeP" aria-label="Fechar e remontar a pirâmide">${I.x}</button></div></div>
  <div class="hero"><div><div class="val mono" id="hv">${money(get(id, 'v'))}</div><div class="val2"><span id="hu">${units(get(id, 'u'))}</span>${par ? ` · <span class="dim">definida por ${esc(NODES[par].name)}</span>` : ''}</div></div>${ringSVG(id)}</div>
  <div class="pb"><div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${S.tab === k}">${l}</button>`).join('')}</div>
  <div id="tabBody">${S.tab === 'meta' ? tabMeta(id) : S.tab === 'tot' ? tabTot(id) : tabEq(id)}</div>
  ${stairHTML(id)}</div>`;
  pn.hidden = false;
}
function teamTxt(c) { return c.level === LEAF ? '' : `${c.team} vendedor${c.team > 1 ? 'es' : ''}`; }
function rowHTML(id, c, keys, copyBtn) {
  const pv = get(id, keys[0]), cv = get(c.id, keys[0]);
  return `<div class="crow ${copyBtn ? '' : 'nobtn'}" data-row="${c.id}"><div class="who"><button data-go="${c.id}">${esc(c.name)}</button><small>${teamTxt(c) || (pv && cv != null ? pct(cv / pv) + ' da filial' : 'sem meta')}</small></div>
    ${keys.map(k => num(c.id, k)).join('')}${copyBtn ? `<button class="ib" data-copy="${c.id}" title="Copiar 100% para ${esc(c.name)}" aria-label="Copiar 100% para ${esc(c.name)}">${I.copy}</button>` : ''}
    <div class="share"><span id="sh-${c.id}" style="width:${pv && cv ? Math.min(100, cv / pv * 100) : 0}%"></span></div></div>`;
}
function totHTML(id, keys) { return keys.map(k => `<span class="dim">Σ ${esc(mlabel(k))}</span><span class="mono">${fmtK(k, sumK(id, k).s)} de ${fmtK(k, get(id, k))} · ${gapTxt(id, k)}</span>`).join(''); }
function tabTot(id) {
  const n = NODES[id], ch = kids(id), one = ch.length === 1, copyRow = !one && n.level >= 1 && n.level <= 2;
  if (get(id, 'v') == null && get(id, 'u') == null) return `<div class="note">Esta unidade ainda não tem meta. Defina em ${esc(NODES[PARENT[id]] ? NODES[PARENT[id]].name : 'Empresa')}.</div>`;
  return `${one ? `<button class="btn pri copy" data-copy="${ch[0].id}">${I.copy.replace('<svg', '<svg width="16" height="16"')} Copiar 100% para ${esc(ch[0].name)}</button>` : ''}
  <div class="acts"><button class="btn sm" data-dist="equal">Dividir igual entre ${ch.length}</button>${n.level < 3 && !one ? `<button class="btn sm" data-dist="team">Pela equipe (${n.team} vend.)</button>` : ''}<button class="btn sm ghost" data-dist="clear">Limpar</button></div>
  <div class="crow ${copyRow ? '' : 'nobtn'}" style="padding:0 0 4px;border:0"><span class="lbl">${LVP[n.level + 1]}</span><span class="lbl" style="text-align:right">Valor</span><span class="lbl" style="text-align:right">Unid.</span>${copyRow ? '<span></span>' : ''}</div>
  ${ch.map(c => rowHTML(id, c, ['v', 'u'], copyRow)).join('')}
  <div class="tot" id="tot">${totHTML(id, ['v', 'u'])}</div>
  ${copyRow ? '<div class="note">O ícone de cópia passa 100% da meta, com todos os equipamentos, para uma só unidade. Use quando a gerência fatura por uma filial.</div>' : ''}`;
}
function tabEq(id) {
  const n = NODES[id], ch = kids(id), m = MODELS.find(x => x.id === S.model), ku = 'u:' + m.id, kv = 'v:' + m.id;
  const chips = MODELS.map(x => { const st = state(id, 'u:' + x.id); return `<button class="chip" data-model="${x.id}" aria-pressed="${x.id === S.model}"><i class="${st === 'full' ? 'full' : st === 'over' ? 'over' : st === 'part' ? 'part' : ''}"></i>${x.id}</button>`; }).join('');
  const has = get(id, ku) != null || get(id, kv) != null;
  return `<div class="chips" role="group" aria-label="Modelos">${chips}</div>
  <div class="mhead"><div><div class="lbl">${esc(m.cat)}</div><h3 class="mono" style="font-size:16px">${m.id}</h3></div><div class="mono">${units(get(id, ku))} · ${money(get(id, kv))}</div></div>
  ${has ? `<div class="acts"><button class="btn sm" data-eq="value" title="Cada unidade recebe de cada modelo a mesma fatia que tem do valor">Seguir a divisão do R$ (todos)</button><button class="btn sm" data-eq="equal">Dividir igual (este)</button><button class="btn sm ghost" data-eq="clear">Limpar (este)</button></div>
  ${ch.map(c => rowHTML(id, c, [ku, kv], false)).join('')}<div class="tot" id="tot">${totHTML(id, [ku, kv])}</div>`
    : `<div class="note">${esc(n.name)} não tem meta para ${m.id}. ${PARENT[id] ? `Distribua em ${esc(NODES[PARENT[id]].name)}.` : 'Defina na aba “Meta da empresa”.'}</div>`}`;
}
function tabMeta(id) {
  const ed = id === 'emp';
  const sU = MODELS.reduce((s, m) => s + (get(id, 'u:' + m.id) || 0), 0), sV = MODELS.reduce((s, m) => s + (get(id, 'v:' + m.id) || 0), 0);
  const u = get(id, 'u'), v = get(id, 'v');
  return `${ed ? '<div class="note">Topo fixo: a meta da empresa é única, mesmo com mais de uma diretoria.</div>' : `<div class="note">Esta meta é definida por ${esc(NODES[PARENT[id]].name)}. <button class="btn sm" data-go="${PARENT[id]}" data-gotab="tot">Ajustar lá</button></div>`}
  <div class="mtable" style="margin-bottom:8px"><span class="h">Total</span><span class="h" style="text-align:right">Unid.</span><span class="h" style="text-align:right">Valor</span>
   <span class="nm">Meta geral</span>${num(id, 'u', !ed)}${num(id, 'v', !ed)}</div>
  <div class="mtable"><span class="h">Equipamentos</span><span></span><span></span>
  ${MODELS.map(m => `<span class="nm">${m.id}<small>${esc(m.cat)}</small></span>${num(id, 'u:' + m.id, !ed)}${num(id, 'v:' + m.id, !ed)}`).join('')}</div>
  <div class="tot" id="mtot">${mtotHTML(id)}</div>`;
}
function mtotHTML(id) {
  const u = get(id, 'u'), v = get(id, 'v'), sU = MODELS.reduce((s, m) => s + (get(id, 'u:' + m.id) || 0), 0), sV = MODELS.reduce((s, m) => s + (get(id, 'v:' + m.id) || 0), 0);
  return `<span class="dim">Σ modelos</span><span class="mono">${units(sU)} · ${money(sV)}</span><span class="dim">Sem modelo definido</span><span class="mono">${u != null ? units(u - sU) : '—'} · ${v != null ? money(v - sV) : '—'}</span>`;
}
function stairHTML(id) {
  const k = S.tab === 'eq' ? 'u:' + S.model : 'v';
  return `<div class="stair"><div class="lbl">Escada até o topo · ${esc(mlabel(k))}</div><ol>${pathTo(id).map(p => {
    const n = NODES[p], own = get(p, k), c = n.level < LEAF && own ? sumK(p, k).s / own : null, st = state(p, k);
    return `<li class="${p === id ? 'cur' : ''}"><button data-go="${p}">${esc(n.name)}</button><span class="mono">${fmtK(k, own)}${c != null ? ` · <span class="${st === 'full' ? 'ok' : st === 'over' ? 'cr' : 'wa'}">${pct(c)}</span>` : ''}</span></li>`;
  }).join('')}</ol></div>`;
}

/* ================= fluxo ================= */
function openNode(id, tab) {
  const n = NODES[id]; if (!n) return;
  const first = S.sel !== id;
  S.sel = id; S.focus = id; hideTip();
  if (tab) S.tab = tab; else if (first) S.tab = n.level === LEAF ? 'meta' : 'tot';
  if (S.tab === 'tot' && id === 'emp' && get('emp', 'v') == null) S.tab = 'meta';
  renderPanel(); renderLadder(); if (!ok3d) renderFlat();
  if (ok3d) { if (first) scheduleTargets('open'); aimAt(id); requestAnimationFrame(resize); }
  refreshLabels();
  say(`${LV[n.level]} ${n.name} aberta.`);
}
function closeNode() {
  if (!S.sel) return; const id = S.sel; S.sel = null; $('#panel').hidden = true;
  camT.el = .2; distF = 1; camT.ty = 2.5; idleUntil = performance.now() + 2500;
  if (ok3d) scheduleTargets('close');
  renderLadder(); refreshLabels(); if (!ok3d) renderFlat(); requestAnimationFrame(resize);
  stage.focus({ preventScroll: true }); S.focus = id; say('Pirâmide remontada.');
}
let saveT = 0;
function changed(full) {
  dirty3d = true; refreshLabels(); renderLadder(); if (!ok3d) renderFlat();
  clearTimeout(saveT); saveT = setTimeout(save, 250);
  if (full) renderPanel(); else partial();
}
function partial() {
  const id = S.sel; if (!id) return;
  const t = $('#tot'); if (t) { const keys = S.tab === 'eq' ? ['u:' + S.model, 'v:' + S.model] : ['v', 'u']; t.innerHTML = totHTML(id, keys);
    kids(id).forEach(c => { const sh = $('#sh-' + c.id); if (sh) { const pv = get(id, keys[0]), cv = get(c.id, keys[0]); sh.style.width = (pv && cv ? Math.min(100, cv / pv * 100) : 0) + '%'; } }); }
  const mt = $('#mtot'); if (mt) mt.innerHTML = mtotHTML(id);
  const r = $('#ring'); if (r) r.outerHTML = ringSVG(id);
  $('#hv').textContent = money(get(id, 'v')); $('#hu').textContent = units(get(id, 'u'));
  const st = $('.stair'); if (st) st.outerHTML = stairHTML(id);
  $$('.chip[data-model]').forEach(b => { const s2 = state(id, 'u:' + b.dataset.model); b.querySelector('i').className = s2 === 'full' ? 'full' : s2 === 'over' ? 'over' : s2 === 'part' ? 'part' : ''; });
}
function restructure(fn, msg) {
  snapshot(); const keepSel = S.sel; fn(); indexOrg();
  if (keepSel && !NODES[keepSel]) { S.sel = null; $('#panel').hidden = true; }
  if (ok3d) { buildPieces(true); if (S.sel) aimAt(S.sel); }
  changed(true); renderLadder(); toast(msg, { undo: false });
}

/* revisão */
function pendings() {
  const out = [];
  [0, 1, 2, 3].forEach(l => LEVELS[l].forEach(n => { const ks = KEYS.filter(k => { const o = get(n.id, k); return o != null && sumK(n.id, k).s !== o; }); if (ks.length) out.push({ id: n.id, ks }); }));
  return out;
}
function openReview() {
  const P = pendings(), metas = Object.keys(NODES).filter(id => T[id] && Object.keys(T[id]).length).length;
  const vend = LEVELS[LEAF].filter(n => get(n.id, 'v') != null || get(n.id, 'u') != null).length;
  const top = get('emp', 'v'), base = levelSum(LEAF, 'v').s;
  const desc = p => { const parts = []; ['v', 'u'].forEach(k => { if (p.ks.includes(k)) parts.push(gapTxt(p.id, k)); }); const nm = new Set(p.ks.filter(k => k.includes(':')).map(k => k.slice(2))).size; if (nm) parts.push(`<span class="wa">${nm} modelo${nm > 1 ? 's' : ''} em aberto</span>`); return parts.join(' · '); };
  $('#modal').innerHTML = `<div style="display:flex;gap:10px;align-items:flex-start"><div style="flex:1"><div class="eb">Revisão · Anual 2027</div><h2 id="mdTitle">Antes de confirmar</h2></div><button class="ib" data-mclose aria-label="Fechar">${I.x}</button></div>
  <div class="kpis"><div class="kpi"><small>Metas no lote</small><b>${metas}</b></div><div class="kpi" style="--c:var(--jv-good)"><small>Vendedores com meta</small><b>${vend}/${LEVELS[LEAF].length}</b></div><div class="kpi" style="--c:var(--jv-violet)"><small>R$ até a base</small><b>${pct(top ? base / top : 0)}</b></div><div class="kpi" style="--c:var(--jv-warn)"><small>Pendências</small><b>${P.length}</b></div></div>
  ${P.length ? `<ul class="plist">${P.map(p => `<li><span style="flex:1"><b>${esc(NODES[p.id].name)}</b><br><span style="font-size:12.5px">${desc(p)}</span></span><button class="btn sm" data-goto="${p.id}" data-gotab="${p.ks.some(k => !k.includes(':')) ? 'tot' : 'eq'}">Abrir</button></li>`).join('')}</ul>` : `<div class="note"><span class="ok">${I.check.replace('<svg', '<svg width="16" height="16"')}</span>Tudo fechado: cada nível soma exatamente a meta do nível de cima.</div>`}
  <div class="mfoot"><button class="btn" data-mdraft>Salvar rascunho</button><button class="btn pri" data-mconfirm>${P.length ? `Confirmar com ${P.length} pendência${P.length > 1 ? 's' : ''}` : 'Confirmar metas'}</button></div>
  <p class="dim" style="font-size:12px;margin:10px 0 0">Simulação: nada é gravado. No Portal, a confirmação cria uma meta por unidade e por vendedor, com motivo e revisão.</p>`;
  $('#modal').classList.remove('hide'); $('#scrim').classList.remove('hide'); $('#modal [data-mclose]').focus();
}
function closeReview() { $('#modal').classList.add('hide'); $('#scrim').classList.add('hide'); $('#reviewBtn').focus(); }
let toastT = 0;
function toast(msg, opt = {}) {
  const t = $('#toast');
  t.innerHTML = `${opt.busy ? '<span class="ring-spin"></span>' : ''}<span>${msg}</span>${opt.undo ? '<button class="btn sm" data-undo>Desfazer</button>' : ''}`;
  t.classList.add('on'); clearTimeout(toastT); if (!opt.busy) toastT = setTimeout(() => t.classList.remove('on'), opt.undo ? 6000 : 3600);
}
function say(t) { $('#live').textContent = t; }

/* ================= eventos ================= */
document.addEventListener('click', e => {
  const c = s => e.target.closest(s); let el;
  if (!c('#exBtn') && !c('#exMenu')) { $('#exMenu').classList.add('hide'); $('#exBtn').setAttribute('aria-expanded', 'false'); }
  if (!c('[data-m="eq"]') && !c('#mdMenu')) { const mm = $('#mdMenu'); mm && mm.classList.add('hide'); }
  if ((el = c('#themeSeg button'))) {
    document.documentElement.dataset.theme = el.dataset.t; $$('#themeSeg button').forEach(b => b.setAttribute('aria-pressed', b === el));
    day.target = el.dataset.t === 'light' ? 1 : 0; save(); say(el.dataset.t === 'light' ? 'Amanhecendo no canteiro.' : 'Anoitecendo no canteiro.'); return;
  }
  if ((el = c('#labelSeg button'))) { S.labels = el.dataset.lb; renderMeasure(); refreshLabels(); save(); return; }
  if ((el = c('[data-m]'))) {
    if (el.dataset.m === 'eq') { const mm = $('#mdMenu'); mm.classList.toggle('hide'); el.setAttribute('aria-expanded', !mm.classList.contains('hide')); if (!mm.classList.contains('hide')) mm.querySelector('button').focus(); return; }
    S.measure = el.dataset.m; renderMeasure(); changed(false); return;
  }
  if ((el = c('[data-mm]'))) { S.model = el.dataset.mm; S.measure = 'u:' + S.model; renderMeasure(); changed(!!S.sel && S.tab === 'eq'); return; }
  if ((el = c('#exBtn'))) { const m = $('#exMenu'); m.classList.toggle('hide'); el.setAttribute('aria-expanded', !m.classList.contains('hide')); if (!m.classList.contains('hide')) m.querySelector('button').focus(); return; }
  if ((el = c('[data-ex]'))) {
    const k = el.dataset.ex; $('#exMenu').classList.add('hide');
    if (k === 'one' || k === 'two') {
      if (VARIANT === k) { toast(k === 'one' ? 'Já está com 1 diretoria.' : 'Já está com 2 diretorias.'); return; }
      restructure(() => {
        VARIANT = k;
        if (k === 'two') { T.dsul = {}; T.dlp = {}; const sum = (ids, key) => ids.reduce((s, i) => s + (get(i, key) || 0), 0); KEYS.forEach(key => { if (['gmp', 'gsl'].some(i => get(i, key) != null)) T.dsul[key] = sum(['gmp', 'gsl'], key); if (get('glp', key) != null) T.dlp[key] = get('glp', key); }); delete T.dcom; }
        else { T.dcom = {}; KEYS.forEach(key => { const v = ['gmp', 'glp', 'gsl'].map(i => get(i, key)); if (v.some(x => x != null)) T.dcom[key] = v.reduce((s, x) => s + (x || 0), 0); }); delete T.dsul; delete T.dlp; }
      }, k === 'two' ? 'Estrutura com 2 diretorias. O topo continua único (Empresa) e as diretorias somam a partir das gerências.' : 'Estrutura com 1 diretoria.');
      return;
    }
    if (k === 'add' || k === 'rem') {
      const r = ROSTER.fcwb;
      if (k === 'rem' && r.length <= 1) { toast('A filial precisa de ao menos um vendedor.'); return; }
      restructure(() => { if (k === 'add') r.push(EXTRA[(r.length - 6 + EXTRA.length) % EXTRA.length]); else { delete T['cwb' + r.length]; r.pop(); } },
        `Filial Curitiba agora tem ${k === 'add' ? r.length + 1 : r.length - 1} vendedores. A base da pirâmide foi refatiada.`);
      return;
    }
    snapshot(); if (k === 'example') example(); if (k === 'fill') fillAll(); if (k === 'top') topOnly();
    changed(true);
    toast(k === 'fill' ? 'Todos os níveis completados pela equipe. Ajuste o que quiser.' : k === 'top' ? 'Só a meta da empresa. Comece pelo topo da pirâmide.' : 'Exemplo em andamento restaurado.', { undo: true }); return;
  }
  if ((el = c('#undoBtn')) || (el = c('[data-undo]'))) { doUndo(); return; }
  if ((el = c('#reviewBtn'))) { openReview(); return; }
  if ((el = c('[data-mclose]')) || e.target === $('#scrim')) { closeReview(); return; }
  if ((el = c('[data-goto]'))) { closeReview(); openNode(el.dataset.goto, el.dataset.gotab); return; }
  if ((el = c('[data-mdraft]'))) { save(); closeReview(); toast('Rascunho salvo neste navegador.'); return; }
  if ((el = c('[data-mconfirm]'))) { closeReview(); toast('Enviando para o servidor (simulação)…', { busy: true }); setTimeout(() => toast(`Simulação concluída: ${Object.keys(T).length} metas confirmadas. Nada foi gravado.`), 1300); return; }
  if ((el = c('[data-rung]'))) {
    const l = +el.dataset.rung; if (l === 0) { openNode('emp', 'meta'); return; }
    const parents = LEVELS[l - 1], p = parents.find(x => ['v', 'u'].some(k => state(x.id, k) === 'part' || state(x.id, k) === 'over')) || parents[0];
    openNode(p.id, 'tot'); return;
  }
  if ((el = c('[data-open]'))) { openNode(el.dataset.open); return; }
  if ((el = c('#closeP'))) { closeNode(); return; }
  if ((el = c('[data-go]'))) { openNode(el.dataset.go, el.dataset.gotab); return; }
  if ((el = c('[data-tab]'))) { S.tab = el.dataset.tab; renderPanel(); return; }
  if ((el = c('[data-model]'))) { S.model = el.dataset.model; if (S.measure.startsWith('u:')) { S.measure = 'u:' + S.model; renderMeasure(); dirty3d = true; refreshLabels(); renderLadder(); } renderPanel(); return; }
  if ((el = c('[data-copy]'))) { snapshot(); const to = el.dataset.copy; copyAll(S.sel, to); changed(true); toast(`Meta de ${esc(NODES[S.sel].name)} copiada 100% para ${esc(NODES[to].name)}, com todos os equipamentos.`, { undo: true }); return; }
  if ((el = c('[data-dist]'))) {
    snapshot(); const m = el.dataset.dist;
    if (m === 'clear') kids(S.sel).forEach(ch => { put(ch.id, 'v', null); put(ch.id, 'u', null); }); else distribute(S.sel, ['v', 'u'], m);
    changed(true); toast(m === 'clear' ? 'Distribuição limpa.' : m === 'team' ? 'Dividido pelo tamanho de cada equipe.' : 'Dividido igualmente.', { undo: true }); return;
  }
  if ((el = c('[data-eq]'))) {
    snapshot(); const m = el.dataset.eq, ks = ['u:' + S.model, 'v:' + S.model];
    if (m === 'value') distribute(S.sel, MKEYS, 'value'); else if (m === 'equal') distribute(S.sel, ks, 'equal'); else kids(S.sel).forEach(ch => ks.forEach(k => put(ch.id, k, null)));
    changed(true); toast(m === 'value' ? 'Todos os modelos seguem a divisão do valor.' : m === 'equal' ? `${S.model} dividido igualmente.` : `${S.model} limpo.`, { undo: true }); return;
  }
});
let pendingSnap = null;
document.addEventListener('focusin', e => { if (e.target.dataset && e.target.dataset.k) pendingSnap = JSON.stringify(T); });
document.addEventListener('input', e => {
  const t = e.target; if (!t.dataset || !t.dataset.k || t.readOnly) return;
  if (pendingSnap) { undo.push(pendingSnap); pendingSnap = null; $('#undoBtn').disabled = false; }
  const v = digits(t.value); t.value = v == null ? '' : nf.format(v);
  put(t.dataset.id, t.dataset.k, v); changed(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (!$('#modal').classList.contains('hide')) { closeReview(); return; }
    const mm = $('#mdMenu'); if (mm && !mm.classList.contains('hide')) { mm.classList.add('hide'); return; }
    if (!$('#exMenu').classList.contains('hide')) { $('#exMenu').classList.add('hide'); $('#exBtn').focus(); return; }
    if (S.sel) { closeNode(); return; }
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !(e.target.dataset && e.target.dataset.k)) { e.preventDefault(); doUndo(); return; }
  if (e.target === stage) stageKey(e);
  if (e.target.dataset && e.target.dataset.k && e.key === 'Enter') { const ins = $$('#tabBody input:not([readonly])'), i = ins.indexOf(e.target); if (ins[i + 1]) { ins[i + 1].focus(); ins[i + 1].select(); } e.preventDefault(); }
});
stage.addEventListener('focus', () => { if (!S.sel && stage.matches(':focus-visible')) tipFor = S.focus; });
stage.addEventListener('blur', () => { tipFor = null; $('#tip').classList.add('hide'); });

/* ================= início ================= */
const had = load();
indexOrg();
if (!had) example();
$$('#themeSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === (document.documentElement.dataset.theme || 'dark')));
renderMeasure(); renderLadder();
if (ok3d) init3d();
if (ok3d) { bind3d(); refreshLabels(); setTimeout(refreshLabels, 1600); }
else { $('#flat').classList.remove('hide'); $('#hint').textContent = 'Visualização plana: clique num bloco para abrir.'; renderFlat(); }
window.__irmenMetas = { S, get T() { return T; }, get NODES() { return NODES; }, MODELS, openNode, closeNode, pendings, day };
