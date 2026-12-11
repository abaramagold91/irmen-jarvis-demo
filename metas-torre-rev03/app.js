/* Torre de metas · Portal IRMEN · proposta rev03
   Protótipo estático com dados fictícios. Nada é gravado em servidor:
   o rascunho fica só no navegador (localStorage). */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
  // na torre, cada vendedor ocupa o mesmo trecho de fachada; a Gerência MP fica na quina da frente
  const fs = 1 / ORG.team; let f = .5 - NODES.gmp.team * fs / 2;
  (function setF(n) {
    if (n.level === LEAF) { n.f0 = f; f += fs; n.f1 = f; return; }
    n.children.forEach(setF); n.f0 = n.children[0].f0; n.f1 = n.children[n.children.length - 1].f1;
  })(ORG);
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

/* ================= 3D: torre ================= */
const stage = $('#stage'), canvas = $('#gl');
const QS = new URLSearchParams(location.search);
let ok3d = !QS.has('plano');
const DTCAP = QS.has('teste') ? .5 : .05, HQ = QS.has('hq');
let renderer, scene, camera, composer = null, bloom = null, gtao = null, clock = 0;
// andares por nível, de baixo para cima: vendedores (fundação), filiais, gerências, diretorias, empresa (coroa)
const FH = .46, BASEY = .32, CW = 1.12, CWI = 1.22, MW = .3;
const BANDS = [];
(() => {
  const spec = { 4: [3, 3.55, .58], 3: [6, 3.25, FH], 2: [7, 3.02, FH], 1: [6, 2.8, FH], 0: [4, 2.56, FH] };
  let y = BASEY; [4, 3, 2, 1, 0].forEach(l => { const [fl, h, fh] = spec[l]; BANDS[l] = { fl, h, fh, y0: y, y1: y + fl * fh }; y += fl * fh; });
})();
const TOP = BANDS[0].y1;
const C = { crit: new THREE.Color('#ff2f45'), none: new THREE.Color(0, 0, 0), lineDay: new THREE.Color('#16324a'), lineNight: new THREE.Color('#7fe3ff'), cyan: new THREE.Color('#58d6ff') };
const cam = { az: AZ0, el: .33, dist: 30, ty: 6.4 }, camT = { ...cam };
let distF = 1, zoom = 1, idleUntil = 0, dirty3d = true;
const day = { t: 1, target: 1 }; // 1 = dia (Slate), 0 = noite (Dark)
const SC = {}, M = {}, ENV = {};
const U = { uNight: { value: 0 }, uGlowC: { value: C.cyan.clone() } }; // uniformes compartilhados
let pieces = {};
function baseDist() {
  // enquadra a altura da torre e a largura da praça; com uma unidade aberta, a largura pode ser mais justa
  const a = camera ? camera.aspect : 1.5, t = Math.tan(THREE.MathUtils.degToRad((camera ? camera.fov : 34) / 2));
  return Math.max((S.sel ? 7.8 : 8.6) / t, (S.sel ? 6.6 : 8.4) / (t * a)) * 1.08;
}
function homeView() { camT.el = .33; distF = 1; camT.ty = 6.4; }

/* ---------- geometria: quadrado percorrido pelo perímetro ---------- */
const SQC = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
function sqPt(f, h) { const g = f - Math.floor(f), e = Math.min(3, Math.floor(g * 4)), t = g * 4 - e, a = SQC[e], b = SQC[(e + 1) % 4]; return [(a[0] + (b[0] - a[0]) * t) * h, (a[1] + (b[1] - a[1]) * t) * h]; }
function segFs(f0, f1) { const fs = [f0]; for (let c = Math.floor(f0 * 4 + 1e-7) + 1; c / 4 < f1 - 1e-7; c++) fs.push(c / 4); fs.push(f1); return fs; }
function outN(p0, p1) { let nx = p1[1] - p0[1], nz = -(p1[0] - p0[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (nx * (p0[0] + p1[0]) + nz * (p0[1] + p1[1]) < 0) { nx = -nx; nz = -nz; } return [nx, 0, nz]; }
const tang = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const fdist = (a, b) => { const d = Math.abs(((a - b) % 1 + 1) % 1); return Math.min(d, 1 - d); };
class GB {
  constructor() { this.p = []; this.n = []; this.uv = []; }
  quad(v, n, uv) {
    const [a, b, c] = v, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx;
    const o = cx * n[0] + cy * n[1] + cz * n[2] < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    for (const i of o) { this.p.push(v[i][0], v[i][1], v[i][2]); this.n.push(n[0], n[1], n[2]); if (uv) this.uv.push(uv[i][0], uv[i][1]); }
  }
  geo(uvName = 'uv') {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (this.uv.length) g.setAttribute(uvName, new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere(); return g;
  }
}
// laje: anel entre o núcleo e a fachada, do trecho f0..f1 do perímetro
function plate(gb, fs, h, hi, y, th, full) {
  const P = fs.map(f => sqPt(f, h)), Q = fs.map(f => sqPt(f, hi)), y1 = y + th;
  for (let i = 0; i < fs.length - 1; i++) {
    const p0 = P[i], p1 = P[i + 1], q0 = Q[i], q1 = Q[i + 1], n = outN(p0, p1);
    gb.quad([[q0[0], y1, q0[1]], [p0[0], y1, p0[1]], [p1[0], y1, p1[1]], [q1[0], y1, q1[1]]], [0, 1, 0]);
    gb.quad([[q0[0], y, q0[1]], [p0[0], y, p0[1]], [p1[0], y, p1[1]], [q1[0], y, q1[1]]], [0, -1, 0]);
    gb.quad([[p0[0], y, p0[1]], [p1[0], y, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]]], n);
    gb.quad([[q0[0], y, q0[1]], [q1[0], y, q1[1]], [q1[0], y1, q1[1]], [q0[0], y1, q0[1]]], [-n[0], 0, -n[2]]);
  }
  if (!full) {
    const m = P.length - 1, t0 = tang(P[0], P[1]), t1 = tang(P[m - 1], P[m]);
    const cap = (p, q, t) => gb.quad([[q[0], y, q[1]], [p[0], y, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]]], [t[0], 0, t[1]]);
    cap(P[0], Q[0], [-t0[0], -t0[1]]); cap(P[m], Q[m], t1);
  }
}
// faixa vertical na fachada; uv = (metros ao longo do perímetro, andar)
function strip(gb, fs, h, ya, yb, fa, fb) {
  const P = fs.map(f => sqPt(f, h)), L = 8 * h;
  for (let i = 0; i < fs.length - 1; i++) {
    const p0 = P[i], p1 = P[i + 1], n = outN(p0, p1), s0 = fs[i] * L, s1 = fs[i + 1] * L;
    gb.quad([[p0[0], ya, p0[1]], [p1[0], ya, p1[1]], [p1[0], yb, p1[1]], [p0[0], yb, p0[1]]], n, [[s0, fa], [s1, fa], [s1, fb], [s0, fb]]);
  }
}
// faixa horizontal (luminárias, frisos) num recuo da fachada
function band(gb, fs, h, y, w, nrm) {
  const P = fs.map(f => sqPt(f, h)), Q = fs.map(f => sqPt(f, h - w));
  for (let i = 0; i < fs.length - 1; i++) gb.quad([[Q[i][0], y, Q[i][1]], [P[i][0], y, P[i][1]], [P[i + 1][0], y, P[i + 1][1]], [Q[i + 1][0], y, Q[i + 1][1]]], nrm);
}

/* ---------- texturas desenhadas no código ---------- */
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const LOGO_A = 'M0 0H399.36L512 112.64V512H112.64L0 399.36Z';
const LOGO_B = 'M173.43 185.6H200.79V326.4H173.43ZM338.57 279.73V326.4H311.21V285.97L299.15 272.49H255.3V326.4H227.94V185.6H316.24L337.76 207.32V249.97L324.09 263.84ZM255.3 249.97H303.77L310.81 242.93V215.57L303.77 208.53H255.3Z';
function drawSign(x, w, h) {
  x.clearRect(0, 0, w, h);
  x.save(); x.translate(18, 22); x.scale(212 / 512, 212 / 512); x.fillStyle = '#d3203a'; x.fill(new Path2D(LOGO_A)); x.fillStyle = '#fff'; x.fill(new Path2D(LOGO_B)); x.restore();
  x.fillStyle = '#ffffff'; x.textBaseline = 'middle'; x.font = '700 190px "Chakra Petch", "Arial Black", sans-serif';
  const txt = 'IRMEN'; let cx = 268; for (const ch of txt) { x.fillText(ch, cx, h / 2 + 8); cx += x.measureText(ch).width + 26; }
}
function makeTextures() {
  M.scafTex = canvasTex(128, 128, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.strokeStyle = 'rgba(40,110,200,.95)'; x.lineWidth = 1; for (let i = 0; i <= w; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); }
    x.fillStyle = '#ef8a1c'; x.fillRect(0, 0, 7, h); x.fillRect(w - 7, 0, 7, h);
    x.fillStyle = '#f4b51f'; x.fillRect(0, 2, w, 7); x.fillRect(0, 62, w, 6);
    x.fillStyle = '#7a5a36'; x.fillRect(0, 9, w, 6);
    x.strokeStyle = '#ef8a1c'; x.lineWidth = 5; x.beginPath(); x.moveTo(6, 120); x.lineTo(w - 6, 14); x.stroke();
  });
  M.scafTex.wrapS = M.scafTex.wrapT = THREE.RepeatWrapping;
  M.formTex = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#c9c4ba'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const v = 170 + Math.random() * 50; x.fillStyle = `rgba(${v},${v - 4},${v - 12},.35)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    x.strokeStyle = 'rgba(90,86,78,.45)'; x.lineWidth = 2; for (let i = 0; i <= w; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let j = 0; j <= h; j += 128) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); }
    x.fillStyle = 'rgba(70,66,60,.5)'; for (let i = 32; i < w; i += 64) for (let j = 32; j < h; j += 64) { x.beginPath(); x.arc(i, j, 2.4, 0, TAU); x.fill(); }
  });
  M.formTex.wrapS = M.formTex.wrapT = THREE.RepeatWrapping;
  M.paveTex = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#b9b4ab'; x.fillRect(0, 0, w, h);
    for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) { const v = 172 + Math.random() * 26; x.fillStyle = `rgb(${v},${v - 3},${v - 9})`; x.fillRect(i * 64 + (j % 2) * 32 + 1, j * 32 + 1, 62, 30); }
    x.fillStyle = 'rgba(0,0,0,.05)'; for (let i = 0; i < 2000; i++) x.fillRect(Math.random() * w, Math.random() * h, 1, 1);
  });
  M.paveTex.wrapS = M.paveTex.wrapT = THREE.RepeatWrapping; M.paveTex.repeat.set(6, 6);
  M.lattice = canvasTex(64, 64, (x, w) => { x.clearRect(0, 0, w, w); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, w - 6); x.lineWidth = 4; x.beginPath(); x.moveTo(3, 3); x.lineTo(w - 3, w - 3); x.stroke(); });
  M.lattice.wrapS = M.lattice.wrapT = THREE.RepeatWrapping;
  M.glowSprite = canvasTex(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  M.signTex = canvasTex(1024, 256, (x, w, h) => drawSign(x, w, h));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { const c = M.signTex.image; drawSign(c.getContext('2d'), c.width, c.height); M.signTex.needsUpdate = true; });
}

/* ---------- materiais ---------- */
const std = (color, r, m, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...o });
function mats() {
  makeTextures();
  M.conc = std('#dcd7ce', .78, .02);
  M.core = std('#ffffff', .9, .02, { map: M.formTex });
  M.desk = std('#ffffff', .5, .05, { vertexColors: true });
  M.ceil = std('#ffffff', 1, 0, { emissive: new THREE.Color('#fff1da'), emissiveIntensity: .3 });
  M.trim = new THREE.MeshBasicMaterial({ color: '#9fe9ff', transparent: true, opacity: 0, toneMapped: false });
  M.metal = std('#d9dee3', .3, .9); M.alu = std('#aab3bc', .35, .85); M.dark = std('#262b33', .6, .4);
  M.red = std('#c62f3e', .42, .45); M.crownGlass = std('#101a24', .12, .85, { envMapIntensity: 1.3, side: THREE.DoubleSide }); M.weight = std('#8c8a86', .85, .05); M.cab = std('#1d2a35', .15, .8);
  M.crane = std('#d0313f', .45, .55, { map: M.lattice, alphaTest: .5, side: THREE.DoubleSide });
  M.plaza = std('#ffffff', .85, 0, { map: M.paveTex });
  M.ground = std('#a9a396', 1, 0, { transparent: true, depthWrite: false, alphaMap: canvasTex(256, 256, (x, w) => { const g = x.createRadialGradient(128, 128, 20, 128, 128, 128); g.addColorStop(0, '#fff'); g.addColorStop(.55, '#aaa'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, w); }, false) });
  M.leaf = std('#4f7f45', .85, 0, { flatShading: true }); M.trunk = std('#5b4632', .9, 0);
  M.sign = new THREE.MeshStandardMaterial({ map: M.signTex, emissiveMap: M.signTex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: .5, transparent: true, roughness: .4, metalness: .1, depthWrite: false });
  M.lamp = new THREE.MeshBasicMaterial({ color: '#3b3b3b', toneMapped: false });
  M.redLight = new THREE.MeshBasicMaterial({ color: '#ff3040', toneMapped: false, transparent: true });
}
// vidro da fachada: montantes, faixas de laje, janelas acesas à noite e linhas JARVIS ao selecionar
function glassMat() {
  const m = new THREE.MeshStandardMaterial({ color: '#8cbfe6', metalness: .95, roughness: .035, transparent: true, depthWrite: false, envMapIntensity: 2.1, side: THREE.FrontSide });
  const u = { uFill: { value: 0 }, uAlpha: { value: 1 }, uGlow: { value: 0 }, uTint: { value: new THREE.Color(0, 0, 0) }, uSeed: { value: new THREE.Vector2(Math.random() * 40, Math.random() * 40) } };
  m.userData.u = u;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u, U);
    sh.vertexShader = 'attribute vec2 aUV;\nvarying vec2 vUV2;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vUV2 = aUV;');
    sh.fragmentShader = 'uniform float uFill, uAlpha, uGlow, uNight;\nuniform vec3 uTint, uGlowC;\nuniform vec2 uSeed;\nvarying vec2 vUV2;\nfloat gSp, gFr, gLit, gH;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  if (vUV2.y > uFill) discard;
  float ff = fract(vUV2.y);
  gSp = step(.8, ff);
  gFr = max(step(fract(vUV2.x / ${MW.toFixed(3)}), .045), step(abs(ff - .46), .006));
  vec2 cell = vec2(floor(vUV2.x / ${MW.toFixed(3)}), floor(vUV2.y)) + uSeed;
  gH = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  gLit = step(gH, .5) * (1. - gSp) * (1. - gFr);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .3, .42), gSp);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.06, .07, .09), gFr);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, .35, gFr); roughnessFactor = mix(roughnessFactor, .12, gSp * (1. - gFr));')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = mix(metalnessFactor, .55, max(gSp, gFr));')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec3 warm = mix(vec3(1., .52, .18), vec3(.6, .82, 1.), step(.78, fract(gH * 7.31)));
  totalEmissiveRadiance += warm * gLit * uNight * (.35 + .75 * smoothstep(.05, .78, ff)) * (.65 + .7 * fract(gH * 13.7));
  totalEmissiveRadiance += uGlowC * uGlow * (gFr * 1.4 + gSp * .45 + .05);
  totalEmissiveRadiance += uTint * (gSp * 1.2 + .15);`)
      .replace('#include <opaque_fragment>', `float fres = pow(1. - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 2.);
  diffuseColor.a = max(mix(mix(.76, .28, uNight), .97, fres), max(gSp, gFr));
  diffuseColor.a = max(diffuseColor.a, gLit * uNight * .9);
  diffuseColor.a *= uAlpha;
  #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'irmen-glass-1';
  return m;
}
// andaime: só aparece acima do vidro, onde a meta ainda não foi distribuída
function scafMat() {
  const m = new THREE.MeshStandardMaterial({ map: M.scafTex, alphaTest: .5, side: THREE.DoubleSide, roughness: .7, metalness: .2 });
  const u = { uFill: { value: 0 } }; m.userData.u = u;
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.fragmentShader = 'uniform float uFill;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  if (vMapUv.y < uFill - .02) discard;'); };
  m.customProgramCacheKey = () => 'irmen-scaf-1';
  return m;
}

/* ---------- mobiliário (escritórios dentro dos andares) ---------- */
function deskGeo() {
  const parts = [], add = (w, h, d, x, y, z, col) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); const c = new THREE.Color(col), a = []; for (let i = 0; i < g.attributes.position.count; i++) a.push(c.r, c.g, c.b); g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); parts.push(g); };
  add(.42, .022, .2, 0, .16, 0, '#f3f2ee'); add(.03, .15, .17, -.19, .08, 0, '#9aa0a8'); add(.03, .15, .17, .19, .08, 0, '#9aa0a8');
  add(.15, .095, .012, -.08, .225, -.06, '#151a21'); add(.15, .095, .012, .09, .225, -.06, '#151a21');
  add(.11, .11, .1, -.08, .06, .15, '#2c3644'); add(.11, .11, .1, .09, .06, .15, '#2c3644'); add(.11, .13, .02, -.08, .13, .2, '#2c3644'); add(.11, .13, .02, .09, .13, .2, '#2c3644');
  return mergeGeometries(parts);
}

/* ---------- peças da torre ---------- */
function buildPiece(n) {
  const B = BANDS[n.level], full = n.f1 - n.f0 > 1 - 1e-7, fs = segFs(n.f0, n.f1), h = B.h, leaf = n.level === LEAF, crown = n.level === 0;
  const grp = new THREE.Group(); scene.add(grp);
  const mC = M.conc.clone();
  // lajes: piso de cada andar (a fundação tem piso térreo próprio)
  const gs = new GB();
  for (let k = leaf ? 0 : 1; k <= B.fl; k++) plate(gs, fs, h + .03, CWI, B.y0 + k * B.fh - .04, k === B.fl ? .1 : .07, full);
  const slabs = new THREE.Mesh(gs.geo(), mC); slabs.castShadow = slabs.receiveShadow = true; grp.add(slabs);
  // pilares na fachada e na borda do núcleo
  const nb = Math.round(2 * h / 1.0), per = 4 * nb, colG = [];
  for (let j = Math.ceil(n.f0 * per - 1e-7); j < n.f1 * per - 1e-7; j++) {
    const [x, z] = sqPt(j / per, h - .09), g = new THREE.BoxGeometry(.1, B.y1 - B.y0, .1); g.translate(x, (B.y0 + B.y1) / 2, z); colG.push(g);
    if (j % 2 === 0) { const [xi, zi] = sqPt(j / per, CWI + .12), gi = new THREE.BoxGeometry(.09, B.y1 - B.y0, .09); gi.translate(xi, (B.y0 + B.y1) / 2, zi); colG.push(gi); }
  }
  let cols = null; if (colG.length) { cols = new THREE.Mesh(mergeGeometries(colG), mC); cols.castShadow = cols.receiveShadow = true; grp.add(cols); }
  // pele de vidro
  const gg = new GB(); strip(gg, fs, h + .045, B.y0 + (leaf ? 0 : .03), B.y1 - .04, leaf ? 0 : .03 / B.fh, B.fl - .04 / B.fh);
  const mG = glassMat(), glass = new THREE.Mesh(gg.geo('aUV'), mG); glass.renderOrder = 2; glass.userData.noAO = true; grp.add(glass);
  // andaime por fora
  const ga = new GB(); strip(ga, fs, h + .3, B.y0, B.y1 + .35, 0, B.fl + .35 / B.fh);
  const scafG = ga.geo('uv'); const ua = scafG.attributes.uv; for (let i = 0; i < ua.count; i++) ua.setX(i, ua.getX(i) / 1.1);
  const mS = scafMat(), scaf = new THREE.Mesh(scafG, mS); scaf.userData.noAO = true; grp.add(scaf);
  // luminárias no teto de cada andar e friso de LED na borda da laje de cima
  const gl = new GB(); for (let k = 0; k < B.fl; k++) { const y = B.y0 + (k + 1) * B.fh - .045; band(gl, fs, h - .55, y, .06, [0, -1, 0]); if (h - 1.3 > CWI + .2) band(gl, fs, h - 1.25, y, .06, [0, -1, 0]); }
  const ceil = new THREE.Mesh(gl.geo(), M.ceil); grp.add(ceil);
  const gt = new GB(); strip(gt, fs, h + .036, B.y1 + .035, B.y1 + .062, 0, 0);
  const trim = new THREE.Mesh(gt.geo(), M.trim); grp.add(trim);
  // mesas, monitores e cadeiras
  const spots = [];
  for (const d of [.62, 1.3]) {
    const hh = h - d; if (hh < CWI + .35) continue;
    const L = 8 * hh, step = .56 / L;
    for (let f = n.f0 + step / 2; f < n.f1 - step / 3; f += step) {
      const [x, z] = sqPt(f, hh); if (Math.abs(x) > hh - .32 && Math.abs(z) > hh - .32) continue;
      const yaw = Math.abs(x) >= Math.abs(z) ? (x > 0 ? Math.PI / 2 : -Math.PI / 2) : (z > 0 ? 0 : Math.PI);
      for (let k = 0; k < B.fl; k++) spots.push([x, B.y0 + k * B.fh + .03, z, yaw]);
    }
  }
  const desks = new THREE.InstancedMesh(M.deskGeo, M.desk, Math.max(1, spots.length)); desks.count = spots.length;
  const o3 = new THREE.Object3D(); spots.forEach((s, i) => { o3.position.set(s[0], s[1], s[2]); o3.rotation.set(0, s[3], 0); o3.updateMatrix(); desks.setMatrixAt(i, o3.matrix); });
  desks.castShadow = false; desks.receiveShadow = true; grp.add(desks);
  // contorno holográfico (aparece quando a peça vira fantasma ou é selecionada)
  const lp = [], P = fs.map(f => sqPt(f, h + .05)), Q = fs.map(f => sqPt(f, CWI));
  const seg = (a, b) => lp.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  for (let i = 0; i < fs.length - 1; i++) {
    for (const y of [B.y0, B.y1]) { seg([P[i][0], y, P[i][1]], [P[i + 1][0], y, P[i + 1][1]]); seg([Q[i][0], y, Q[i][1]], [Q[i + 1][0], y, Q[i + 1][1]]); }
    for (let k = 1; k < B.fl; k++) { const y = B.y0 + k * B.fh; seg([P[i][0], y, P[i][1]], [P[i + 1][0], y, P[i + 1][1]]); }
    seg([P[i][0], B.y0, P[i][1]], [P[i][0], B.y1, P[i][1]]);
  }
  const m = P.length - 1; seg([P[m][0], B.y0, P[m][1]], [P[m][0], B.y1, P[m][1]]);
  if (!full) for (const i of [0, m]) for (const y of [B.y0, B.y1]) seg([P[i][0], y, P[i][1]], [Q[i][0], y, Q[i][1]]);
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  const mE = new THREE.LineBasicMaterial({ color: C.cyan.clone(), transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
  const edges = new THREE.LineSegments(eg, mE); edges.renderOrder = 4; grp.add(edges);
  // volume para o clique
  const gh = new GB(); plate(gh, fs, h + .3, CWI, B.y0, B.y1 - B.y0, full);
  const hit = new THREE.Mesh(gh.geo(), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.id = n.id; grp.add(hit);
  // coroa: letreiro IRMEN nas quatro faces, brises e casa de máquinas
  const extra = [];
  if (crown) {
    const par = new GB(); strip(par, segFs(0, 1), h + .05, B.y1 + .03, B.y1 + .93, 0, 0); strip(par, segFs(0, 1), h - .02, B.y1 + .03, B.y1 + .93, 0, 0);
    const parM = new THREE.Mesh(par.geo(), M.crownGlass); parM.castShadow = true; grp.add(parM); extra.push(parM);
    const finG = []; for (let j = 0; j < 4; j++) { const [x, z] = sqPt(j / 4, h + .07), g = new THREE.BoxGeometry(.16, 1.05, .16); g.translate(x, B.y1 + .47, z); finG.push(g); }
    const fins = new THREE.Mesh(mergeGeometries(finG), M.alu); fins.castShadow = true; grp.add(fins); extra.push(fins);
    const cap = new GB(); strip(cap, segFs(0, 1), h + .07, B.y1 + .92, B.y1 + 1.0, 0, 0); plate(cap, segFs(0, 1), h + .1, h - .12, B.y1 + .92, .07, true);
    const capM = new THREE.Mesh(cap.geo(), M.alu); grp.add(capM); extra.push(capM);
    for (let s = 0; s < 4; s++) {
      const a = s * Math.PI / 2, sg = new THREE.Mesh(new THREE.PlaneGeometry(3.7, .925), M.sign);
      sg.position.set(Math.cos(a) * (h + .11), B.y1 + .48, Math.sin(a) * (h + .11)); sg.rotation.y = Math.PI / 2 - a; sg.renderOrder = 5; grp.add(sg); extra.push(sg);
    }
    const mr = new THREE.Mesh(new THREE.BoxGeometry(1.6, .5, 1.3), M.dark); mr.position.set(.3, B.y1 + .3, -.2); mr.castShadow = true; grp.add(mr); extra.push(mr);
    for (let i = 0; i < 4; i++) { const u = new THREE.Mesh(new THREE.BoxGeometry(.36, .22, .36), M.alu); u.position.set(-1.1 + (i % 2) * .5, B.y1 + .16, .7 + Math.floor(i / 2) * .5); u.castShadow = true; grp.add(u); extra.push(u); }
  }
  const fm = (n.f0 + n.f1) / 2, mp = sqPt(fm, 1), single = fs.length === 2;
  let dir = single ? outN(sqPt(n.f0, 1), sqPt(n.f1, 1)) : [mp[0], 0, mp[1]];
  if (!single) { const l = Math.hypot(dir[0], dir[2]) || 1; dir = [dir[0] / l, 0, dir[2] / l]; }
  return { n, B, grp, slabs, cols, glass, scaf, ceil, trim, desks, edges, hit, extra, mC, mG, mS, mE, fm, dir, ang: Math.atan2(mp[1], mp[0]), fill: 0, fillT: 0, lastA: -1, st: '', pulse: 0 };
}
function disposePiece(P) {
  scene.remove(P.grp);
  P.grp.traverse(o => { if (o.geometry && o.geometry !== M.deskGeo) o.geometry.dispose(); });
  [P.mC, P.mG, P.mS, P.mE].forEach(m => m.dispose());
}
function buildPieces(intro) {
  Object.values(pieces).forEach(disposePiece);
  pieces = {};
  Object.values(NODES).forEach(n => {
    const P = buildPiece(n), start = intro ? { off: 0, lift: 5 + Math.random() * 1.5, alpha: 0, glow: 0 } : { off: 0, lift: 0, alpha: 1, glow: 0 };
    P.cur = { ...start }; P.tgt = { ...start }; P.next = null; pieces[n.id] = P;
  });
  dirty3d = true;
  scheduleTargets(intro ? 'intro' : null);
}
function coverage(id) {
  const n = NODES[id], k = S.measure, st = state(id, k);
  if (n.level === LEAF) return st === 'full' ? 1 : 0;
  const own = get(id, k); if (!own) return 0;
  return st === 'over' ? 1 : Math.min(1, sumK(id, k).s / own);
}
function updateFills() {
  for (const id in pieces) {
    const P = pieces[id], st = state(id, S.measure), p = coverage(id);
    P.fillT = p * P.B.fl;
    if (st === 'full' && P.st && P.st !== 'full' && P.n.level < LEAF) P.pulse = 1;
    P.st = st; P.mG.userData.u.uTint.value.copy(st === 'over' ? C.crit : C.none);
  }
  dirty3d = false;
}
function relation(id, sel) {
  if (id === sel) return 'self';
  if (pathTo(id).includes(sel)) return 'desc';
  if (pathTo(sel).includes(id)) return 'anc';
  return 'other';
}
// ao abrir: o que fica acima do nível escolhido sobe e se desmonta; só a cadeia daquela unidade continua no alto
function targetFor(id, sel) {
  const l = NODES[id].level, t = { off: 0, lift: 0, alpha: 1, glow: 0 };
  if (!sel) return t;
  const L = NODES[sel].level, r = relation(id, sel), up = 1.1 + (L - 1 - l) * .42;
  if (r === 'self') { t.off = L === 0 ? 0 : L === LEAF ? .85 : .7; t.glow = 1; }
  else if (r === 'desc') { const dl = l - L; t.off = L === 0 ? 0 : dl === 1 ? (L === 1 ? .3 : .45) : .18; t.glow = dl === 1 ? .35 : .12; }
  else if (r === 'anc') { t.lift = up; t.off = .3; t.glow = .18; }
  else if (l < L) { t.lift = up + 2.2; t.alpha = 0; }
  else t.alpha = .1;
  return t;
}
function scheduleTargets(mode) {
  const now = performance.now(), sel = S.sel, m = RM ? 0 : 1, selF = sel && pieces[sel] ? pieces[sel].fm : 0;
  for (const id in pieces) {
    const P = pieces[id], l = P.n.level, tgt = targetFor(id, sel); let d;
    if (mode === 'intro') d = 200 + (LEAF - l) * 430 + Math.random() * 260;
    else if (mode === 'close') d = (LEAF - l) * 260 + Math.random() * 140;
    else if (!sel) d = 0;
    else {
      const r = relation(id, sel), L = NODES[sel].level;
      d = r === 'other' ? (l < L ? l * 150 + Math.random() * 120 : 60 + fdist(P.fm, selF) * 800) : r === 'anc' ? 380 + (L - l) * 110 : r === 'self' ? 480 : 640 + (l - L) * 170 + Math.random() * 140;
    }
    P.next = { at: now + d * m, tgt };
  }
}
function unwrap(target, from) { return target + TAU * Math.round((from - target) / TAU); }
function aimAt(id) {
  const n = NODES[id], l = n.level, P = pieces[id], B = BANDS[l];
  camT.az = l ? unwrap(P ? P.ang : AZ0, cam.az) : cam.az + Math.PI / 2;
  camT.el = [.4, .34, .3, .27, .24][l]; distF = [1.02, .98, .95, .92, .9][l];
  camT.ty = l ? ((B.y0 + B.y1) / 2 + 6.4) / 2 + .4 : 7;
  idleUntil = performance.now() + 6000;
}

/* ---------- entorno: praça, árvores, postes e grua ---------- */
function latticeBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], k = 1 / .42;
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const j = f * 4 + i; uv.setXY(j, uv.getX(j) * dims[f][0] * k, uv.getY(j) * dims[f][1] * k); }
  return g;
}
const GLOWS = [], LAMPS = [];
function makePole(x, z) {
  const root = new THREE.Group(); root.position.set(x, BASEY, z);
  const p = new THREE.Mesh(new THREE.CylinderGeometry(.045, .07, 3.2, 10), M.dark); p.position.y = 1.6; p.castShadow = true; root.add(p);
  const head = new THREE.Mesh(new THREE.BoxGeometry(.5, .08, .2), M.dark); head.position.set(.2, 3.2, 0); root.add(head);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(.4, .02, .14), M.lamp); lens.position.set(.22, 3.155, 0); root.add(lens);
  const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: M.glowSprite, color: '#ffe2b0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); g.scale.setScalar(1.3); g.position.set(.22, 3.1, 0); root.add(g); GLOWS.push(g);
  const a = Math.atan2(-z, -x); root.rotation.y = -a; scene.add(root);
  const light = new THREE.PointLight('#ffd49a', 0, 11, 1.7); light.position.set(x + .22 * Math.cos(a), BASEY + 3.0, z + .22 * Math.sin(a)); scene.add(light); LAMPS.push(light);
  return root;
}
function makeCrane() {
  const root = new THREE.Group(), H = 15.6;
  const mast = new THREE.Mesh(latticeBox(.5, H, .5), M.crane); mast.position.y = H / 2; mast.castShadow = true; root.add(mast);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, .3, 1.4), M.weight); base.position.y = .15; base.castShadow = true; root.add(base);
  const top = new THREE.Group(); top.position.y = H; root.add(top);
  const jib = new THREE.Mesh(latticeBox(11.5, .42, .42), M.crane); jib.position.set(5.6, .35, 0); jib.castShadow = true; top.add(jib);
  const cj = new THREE.Mesh(latticeBox(4, .42, .42), M.crane); cj.position.set(-2.3, .35, 0); top.add(cj);
  const wt = new THREE.Mesh(new THREE.BoxGeometry(1.1, .8, .7), M.weight); wt.position.set(-3.6, .1, 0); wt.castShadow = true; top.add(wt);
  const peak = new THREE.Mesh(latticeBox(.42, 2.2, .42), M.crane); peak.position.set(0, 1.5, 0); top.add(peak);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(.6, .55, .6), M.cab); cab.position.set(.35, -.1, .5); top.add(cab);
  const tie = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 2.6, 0), new THREE.Vector3(9, .55, 0), new THREE.Vector3(0, 2.6, 0), new THREE.Vector3(-3.8, .55, 0)]);
  top.add(new THREE.LineSegments(tie, new THREE.LineBasicMaterial({ color: '#2a2f36' })));
  const trolley = new THREE.Group(); top.add(trolley);
  trolley.add(new THREE.Mesh(new THREE.BoxGeometry(.5, .14, .46), M.dark));
  const cableG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -1, 0)]);
  const cable = new THREE.Line(cableG, new THREE.LineBasicMaterial({ color: '#20252b' })); trolley.add(cable);
  const load = new THREE.Group(); trolley.add(load);
  const hook = new THREE.Mesh(new THREE.BoxGeometry(.18, .22, .14), M.red); load.add(hook);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(1.2, .5, .06), glassPanelMat()); panel.position.y = -.5; panel.castShadow = true; load.add(panel);
  const tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: M.glowSprite, color: '#ff4050', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); tip.scale.setScalar(.9); tip.position.set(11.2, .55, 0); top.add(tip);
  return {
    root, tip, update(t) {
      top.rotation.y = .55 + Math.sin(t * .11) * .65;
      const r = 6.2 + Math.sin(t * .23) * 2.6, drop = 3.2 + Math.sin(t * .31 + 1) * 1.8;
      trolley.position.set(r, .12, 0); load.position.y = -drop; cable.scale.y = drop; load.rotation.y = t * .2;
    }
  };
}
function glassPanelMat() { return std('#9fc2da', .05, .9, { envMapIntensity: 1.4 }); }
function buildSite() {
  // terreno e praça
  const ground = new THREE.Mesh(new THREE.CircleGeometry(48, 64), M.ground); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.renderOrder = -1; ground.userData.noAO = true; scene.add(ground);
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(14, BASEY, 14), [M.dark, M.dark, M.plaza, M.dark, M.dark, M.dark]); plaza.position.y = BASEY / 2; plaza.receiveShadow = true; scene.add(plaza);
  const curb = new THREE.Mesh(new THREE.BoxGeometry(14.3, .08, 14.3), M.conc); curb.position.y = .04; scene.add(curb);
  // núcleo de concreto (elevadores e escadas)
  const coreH = TOP - BASEY + .35, cg = new THREE.BoxGeometry(CW * 2, coreH, CW * 2), uv = cg.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * CW * 2 / 1.6, uv.getY(i) * coreH / 3.2);
  SC.core = new THREE.Mesh(cg, M.core); SC.core.position.y = BASEY + coreH / 2; SC.core.castShadow = SC.core.receiveShadow = true; scene.add(SC.core);
  // frisos de luz nas faces do núcleo (aparecem nos recortes)
  SC.shaft = new THREE.Group(); const shM = new THREE.MeshBasicMaterial({ color: '#8fe3ff', transparent: true, opacity: 0, toneMapped: false });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, st = new THREE.Mesh(new THREE.BoxGeometry(.05, coreH - .3, .05), shM); st.position.set(Math.cos(a) * (CW + .01), BASEY + coreH / 2, Math.sin(a) * (CW + .01)); SC.shaft.add(st); }
  SC.shaft.material = shM; scene.add(SC.shaft);
  // árvores nos canteiros
  const tp = []; for (let i = 0; i < 4; i++) for (const a of [-3.6, 3.6]) { const s = i % 2 ? 1 : -1; tp.push(i < 2 ? [a, s * 6.1] : [s * 6.1, a]); }
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .08, .7, 6), M.trunk, tp.length), leaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.48, 1), M.leaf, tp.length * 2);
  const o = new THREE.Object3D(); tp.forEach(([x, z], i) => {
    o.position.set(x, BASEY + .35, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); trunk.setMatrixAt(i, o.matrix);
    o.position.set(x, BASEY + .95, z); o.rotation.set(0, i, 0); o.scale.set(1, 1.1, 1); o.updateMatrix(); leaf.setMatrixAt(i * 2, o.matrix);
    o.position.set(x + .18, BASEY + 1.3, z - .1); o.scale.setScalar(.7); o.updateMatrix(); leaf.setMatrixAt(i * 2 + 1, o.matrix);
  });
  trunk.castShadow = leaf.castShadow = true; leaf.receiveShadow = true; scene.add(trunk, leaf);
  SC.poles = [[-6.4, -6.4], [6.4, -6.4], [6.4, 6.4], [-6.4, 6.4]].map(([x, z]) => makePole(x, z));
  SC.crn = makeCrane(); SC.crn.root.position.set(5.0, BASEY, -4.6); scene.add(SC.crn.root);
  SC.props = [SC.crn.root, ...SC.poles];
}

/* ---------- céu, reflexos e luz ---------- */
function skylineBoxes(night) {
  const tex = canvasTex(64, 128, (x, w, h) => {
    x.fillStyle = night ? '#06090f' : '#6f879e'; x.fillRect(0, 0, w, h);
    for (let j = 4; j < h; j += 8) for (let i = 3; i < w; i += 7) { const r = Math.random(); x.fillStyle = night ? (r < .45 ? `rgba(255,${190 + r * 100 | 0},120,.95)` : 'rgba(20,30,45,1)') : (r < .5 ? '#a9c6e0' : '#3e5367'); x.fillRect(i, j, 4, 5); }
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: night ? new THREE.Color(2.4, 2.4, 2.4) : new THREE.Color(1, 1, 1) });
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, 140), o = new THREE.Object3D();
  for (let i = 0; i < 140; i++) { const a = Math.random() * TAU, r = 45 + Math.random() * 45, hh = 6 + Math.pow(Math.random(), 2) * 40, w = 4 + Math.random() * 7; o.position.set(Math.cos(a) * r, -7 + hh / 2, Math.sin(a) * r); o.rotation.y = Math.random(); o.scale.set(w, hh, w * (.6 + Math.random() * .8)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
  return im;
}
function domeMat(top, hor, bot) {
  return new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(hor) }, bot: { value: new THREE.Color(bot) }, op: { value: 1 }, gain: { value: 1 } }, side: THREE.BackSide, depthWrite: false, transparent: true, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 bot; uniform float op; uniform float gain; varying vec3 vD; void main(){ float h=vD.y; vec3 c = h>0.0 ? mix(hor, top, pow(clamp(h*1.5,0.0,1.0),0.55)) : mix(hor, bot, pow(clamp(-h*4.0,0.0,1.0),0.5)); gl_FragColor=vec4(c*gain,op);\n#include <colorspace_fragment>\n}'
  });
}
function sunDirFor(d, out) { const el = THREE.MathUtils.degToRad(-8 + 44 * d), az = AZ0 + 1.15; return out.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)); }
function buildEnv() {
  const pm = new THREE.PMREMGenerator(renderer);
  // dia: céu físico + silhueta de cidade só no reflexo do vidro
  const ed = new THREE.Scene(); ed.add(new THREE.Mesh(new THREE.SphereGeometry(280, 24, 12), domeMat('#1f5fae', '#d6e6f3', '#5d6873')));
  const sunB = new THREE.Mesh(new THREE.SphereGeometry(5, 12, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(40, 36, 30) })); sunB.position.copy(sunDirFor(1, new THREE.Vector3())).multiplyScalar(200); ed.add(sunB);
  const gd = new THREE.Mesh(new THREE.CircleGeometry(200, 32), new THREE.MeshBasicMaterial({ color: '#7d8388' })); gd.rotation.x = -Math.PI / 2; gd.position.y = -7; ed.add(gd); ed.add(skylineBoxes(false));
  ENV.day = pm.fromScene(ed, .01, .1, 600).texture;
  // noite: céu escuro, cidade com janelas acesas
  const en = new THREE.Scene(); en.add(new THREE.Mesh(new THREE.SphereGeometry(280, 24, 12), domeMat('#02040a', '#0f2234', '#030405')));
  const gn = gd.clone(); gn.material = new THREE.MeshBasicMaterial({ color: '#07090c' }); en.add(gn); en.add(skylineBoxes(true));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3.1, 3.4) })); moon.position.set(-90, 120, -60); en.add(moon);
  ENV.night = pm.fromScene(en, .01, .1, 600).texture;
  pm.dispose();
}
function buildSky() {
  SC.dome = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), domeMat('#02050b', '#0c2233', '#04060a')); SC.dome.renderOrder = -3; SC.dome.material.transparent = false; SC.dome.userData.noAO = true; scene.add(SC.dome);
  SC.sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 256, (x, w) => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,248,1)'); g.addColorStop(.14, 'rgba(255,248,226,1)'); g.addColorStop(.2, 'rgba(255,220,160,.6)'); g.addColorStop(.5, 'rgba(255,196,130,.16)'); g.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }), fog: false, depthWrite: false, transparent: true }));
  SC.sun.scale.set(30, 30, 1);
  const sp = []; for (let i = 0; i < 1100; i++) { const a = Math.random() * TAU, y = .05 + Math.random() * .95, r = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * r * 1100, y * 1100, Math.sin(a) * r * 1100); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  SC.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#e6eeff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); SC.stars.renderOrder = -1; scene.add(SC.stars);
  scene.add(camera); camera.add(SC.sun);
  SC.moon = new THREE.Sprite(new THREE.SpriteMaterial({
    map: canvasTex(256, 256, (x, w) => {
      const g = x.createRadialGradient(128, 128, 30, 128, 128, 128); g.addColorStop(0, 'rgba(190,215,255,.35)'); g.addColorStop(1, 'rgba(190,215,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w);
      x.beginPath(); x.arc(128, 128, 34, 0, TAU); x.fillStyle = '#eef3ff'; x.fill();
      x.fillStyle = 'rgba(150,165,190,.45)'; [[116, 118, 8], [140, 132, 6], [124, 146, 5], [142, 112, 4]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); });
    }), fog: false, depthWrite: false, transparent: true
  })); SC.moon.scale.set(15, 15, 1); camera.add(SC.moon);
  SC.hemi = new THREE.HemisphereLight('#dfefff', '#6b5a44', .6); scene.add(SC.hemi);
  SC.key = new THREE.DirectionalLight('#fff1d6', 3); SC.key.target.position.set(0, 5, 0); scene.add(SC.key, SC.key.target);
  SC.key.castShadow = !SMALL; SC.key.shadow.mapSize.set(2048, 2048);
  Object.assign(SC.key.shadow.camera, { left: -14, right: 14, top: 16, bottom: -12, near: 5, far: 90 }); SC.key.shadow.bias = -.0004; SC.key.shadow.normalBias = .03;
  SC.sunDir = new THREE.Vector3(); SC.moonDir = new THREE.Vector3(Math.cos(AZ0 - 1.4) * .6, .8, Math.sin(AZ0 - 1.4) * .6).normalize();
}
const DAYC = { top: new THREE.Color('#5b97d4'), hor: new THREE.Color('#c9def0'), bot: new THREE.Color('#e2e8ec'), fog: new THREE.Color('#c9d7e2'), hemiS: new THREE.Color('#dcecff'), hemiG: new THREE.Color('#7b6d5a'), key: new THREE.Color('#fff0d8'), ground: new THREE.Color('#b3ad9f') };
const NIGHTC = { top: new THREE.Color('#02050b'), hor: new THREE.Color('#0d2436'), bot: new THREE.Color('#05080d'), fog: new THREE.Color('#0b1824'), hemiS: new THREE.Color('#33496b'), hemiG: new THREE.Color('#0b0d11'), key: new THREE.Color('#9db3ff'), ground: new THREE.Color('#2a2f37') };
const DUSK = new THREE.Color('#ff8a4a'), cA = new THREE.Color(), vK = new THREE.Vector3(), vS = new THREE.Vector3();
function applyDay(t, now) {
  const d = ease(clamp(t, 0, 1)), night = 1 - d, dusk = Math.sin(Math.PI * clamp(t, 0, 1));
  const L = k => cA.lerpColors(NIGHTC[k], DAYC[k], d);
  U.uNight.value = night;
  sunDirFor(d, SC.sunDir);
  const du = SC.dome.material.uniforms; du.top.value.copy(L('top')); du.hor.value.copy(L('hor')).lerp(DUSK, dusk * .5); du.bot.value.copy(L('bot')); du.gain.value = 1 + .75 * d;
  SC.stars.material.opacity = clamp(1 - d * 2.4, 0, 1);
  SC.hemi.color.copy(L('hemiS')); SC.hemi.groundColor.copy(L('hemiG')); SC.hemi.intensity = .28 + .5 * d;
  vS.copy(SC.sunDir); if (vS.y < .18) vS.y = .18; vS.normalize(); vK.copy(SC.moonDir).lerp(vS, d).normalize();
  SC.key.position.copy(vK).multiplyScalar(45).add(SC.key.target.position);
  SC.key.color.copy(L('key')).lerp(DUSK, dusk * .45); SC.key.intensity = .45 + 2.9 * d;
  M.ground.color.copy(L('ground'));
  scene.environment = d > .45 ? ENV.day : ENV.night;
  renderer.toneMappingExposure = .7 + .18 * night;
  if (bloom) { bloom.strength = .08 + .42 * night; bloom.radius = .35; bloom.threshold = .95 - .12 * night; }
  M.ceil.emissiveIntensity = .3 + 1.5 * night;
  M.trim.opacity = night * .95;
  M.sign.emissiveIntensity = .6 + 2.2 * night;
  GLOWS.forEach(g => { g.material.opacity = night * .95; });
  LAMPS.forEach(l => { l.intensity = night * 16; });
  M.lamp.color.setRGB(.23 + .77 * night, .23 + .7 * night, .23 + .5 * night);
  SC.shaft.material.opacity = night * .55;
  SC.crn.tip.material.opacity = night * (Math.sin(now / 480) > 0 ? 1 : .1);
  const hh = 80 * Math.tan(camera.fov * Math.PI / 360), hw = hh * camera.aspect, m = night;
  SC.moon.position.set(-hw * (.78 - .1 * m), hh * (-.7 + 1.45 * m), -80); SC.moon.material.opacity = clamp(m * 1.4, 0, 1);
  SC.sun.position.set(hw * (.62 - .2 * d), hh * (-.7 + 1.38 * d), -80); SC.sun.material.opacity = clamp(d * 1.4, 0, 1);
  const lc = cA.lerpColors(C.lineNight, C.lineDay, d);
  for (const id in pieces) { const P = pieces[id]; if (P.mE.userData.g < .5) P.mE.color.copy(lc); }
}

/* ---------- laço ---------- */
let last = performance.now(), drag = null, tipFor = null;
const perf = { n: 0, acc: 0, stage: HQ ? 9 : 0 };
function init3d() {
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
  catch (e) { ok3d = false; return; }
  renderer.setPixelRatio(Math.min(SMALL ? 1.5 : 2, devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !SMALL; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(34, 1, .3, 4000);
  mats(); M.deskGeo = deskGeo();
  buildEnv(); buildSky(); buildSite();
  // pós-processamento: oclusão de ambiente, brilho noturno e saída com tone mapping
  const w = stage.clientWidth || 800, h = stage.clientHeight || 600;
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  if (!SMALL) { gtao = new GTAOPass(scene, camera, w, h);
    gtao.overrideVisibility = function () { const c = this._visibilityCache; this.scene.traverse(o => { c.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO) o.visible = false; }); }; gtao.blendIntensity = .85; gtao.updateGtaoMaterial({ radius: .55, distanceExponent: 1.6, thickness: 1.2, scale: 1.1, samples: 12 }); composer.addPass(gtao); }
  bloom = new UnrealBloomPass(new THREE.Vector2(w, h), .2, .45, .9); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  day.t = day.target = document.documentElement.dataset.theme === 'light' ? 1 : 0;
  buildPieces(true);
  new ResizeObserver(resize).observe(stage); resize();
  requestAnimationFrame(loop);
}
function resize() {
  if (!ok3d || !renderer) return; const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
}
const vF = new THREE.Vector3();
function adapt(dtRaw, now) {
  if (perf.stage > 1 || now < 2600) return;
  perf.acc += dtRaw; if (++perf.n < 50) return;
  const ms = perf.acc / perf.n * 1000; perf.n = 0; perf.acc = 0;
  if (ms < 30) { perf.stage = 9; return; }
  if (gtao && gtao.enabled) gtao.enabled = false; else if (renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); resize(); }
  perf.stage++;
}
function loop(now) {
  const dtRaw = (now - last) / 1000, dt = Math.min(DTCAP, dtRaw); last = now; clock += RM ? 0 : dt;
  adapt(dtRaw, now);
  const k = RM ? 1 : 1 - Math.exp(-dt * 3.6);
  if (dirty3d) updateFills();
  if (day.t !== day.target) { const step = RM ? 1 : dt / 3.2; day.t = day.t < day.target ? Math.min(day.target, day.t + step) : Math.max(day.target, day.t - step); }
  applyDay(day.t, now);
  // câmera
  if (!S.sel && !RM && now > idleUntil && !drag) camT.az += dt * .05;
  camT.dist = baseDist() * distF * zoom;
  for (const p of ['az', 'el', 'dist', 'ty']) cam[p] += (camT[p] - cam[p]) * k;
  const ce = Math.cos(cam.el);
  camera.position.set(Math.cos(cam.az) * ce * cam.dist, cam.ty + Math.sin(cam.el) * cam.dist, Math.sin(cam.az) * ce * cam.dist);
  camera.lookAt(0, cam.ty, 0);
  SC.crn.update(clock);
  // grua e postes se recolhem quando ficam entre a câmera e a torre
  { const cl = Math.hypot(camera.position.x, camera.position.z) || 1, ux = camera.position.x / cl, uz = camera.position.z / cl;
    SC.props.forEach(o => { const u = o.userData; if (u.s0 == null) { u.s0 = o.scale.x; u.k = 1; }
      const px = o.position.x, pz = o.position.z, t = px * ux + pz * uz, lat = Math.abs(px * uz - pz * ux);
      const want = t > 3 && lat < 2.4 + .3 * t ? 0 : 1; u.k += (want - u.k) * Math.min(1, dt * 4);
      o.visible = u.k > .02; o.scale.setScalar(u.s0 * Math.max(u.k, .001)); }); }
  // peças
  const hi = S.hover || tipFor;
  for (const id in pieces) {
    const P = pieces[id], c = P.cur, fl = P.B.fl;
    if (P.next && now >= P.next.at) { P.tgt = P.next.tgt; P.next = null; }
    const t = P.tgt;
    for (const q of ['off', 'lift', 'alpha', 'glow']) c[q] += (t[q] - c[q]) * k;
    P.fill += clamp(P.fillT - P.fill, -dt * 3, dt * 3) * (RM ? 99 : 1); if (RM) P.fill = P.fillT;
    P.pulse = Math.max(0, P.pulse - dt * .8);
    const g = Math.max(c.glow, id === hi ? .7 : 0, P.pulse);
    P.grp.position.set(P.dir[0] * c.off, c.lift, P.dir[2] * c.off);
    const a = c.alpha, op = a > .985 ? 1 : a;
    if (op !== P.lastA) {
      const tr = op < 1;
      if (P.mC.transparent !== tr) { P.mC.transparent = tr; P.mC.needsUpdate = true; }
      P.mC.opacity = op; P.mC.depthWrite = op > .5; P.mS.opacity = op;
      P.mG.userData.u.uAlpha.value = op;
      P.slabs.castShadow = op > .5; if (P.cols) P.cols.castShadow = op > .5;
      P.extra.forEach(o => { o.visible = op > .3; });
      P.lastA = op;
    }
    P.grp.visible = a > .012;
    const done = P.fill >= fl - .02;
    P.mG.userData.u.uFill.value = P.fill; P.mS.userData.u.uFill.value = P.fill;
    P.scaf.visible = !done && a > .3;
    P.desks.visible = a > .6;
    P.ceil.visible = a > .4; P.trim.visible = a > .4;
    P.mG.userData.u.uGlow.value = g;
    const eo = clamp((1 - a) * 1.4, 0, .75) + g * .55;
    P.mE.opacity = a > .012 ? Math.min(1, eo) : 0; P.edges.visible = P.mE.opacity > .01;
    P.mE.userData.g = g; if (g >= .5) P.mE.color.copy(C.cyan);
  }
  composer.render(dt);
  placeLabels();
  requestAnimationFrame(loop);
}

/* ---------- rótulos ---------- */
const labelEls = {};
function labelIds() {
  if (S.labels === 'off') return S.sel ? [S.sel] : [];
  const vis = Object.keys(pieces).filter(id => pieces[id].tgt.alpha > .3 || (pieces[id].next && pieces[id].next.tgt.alpha > .3));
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
  const P = pieces[id], B = P.B, c = P.cur;
  if (P.n.level === 0) return v3.set(0, B.y1 + 1.75 + c.lift, 0);
  const [x, z] = sqPt(P.fm, B.h + .45);
  return v3.set(x + P.dir[0] * c.off, (B.y0 + B.y1) / 2 + c.lift + .1, z + P.dir[2] * c.off);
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
  const hits = ray.intersectObjects(Object.values(pieces).filter(P => P.grp.visible && P.cur.alpha > .3).map(P => P.hit), false);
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
    <div style="display:flex;gap:10px;align-items:flex-start"><div style="flex:1"><div class="eb">${LV[n.level]}${n.level < LEAF ? ` · ${ch.length} ${ch.length > 1 ? LVP[n.level + 1].toLowerCase() : LV[n.level + 1].toLowerCase()}${n.level < 3 ? ` · ${n.team} vendedores` : ''}` : ''}</div><h2>${esc(n.name)}</h2></div><button class="ib" id="closeP" aria-label="Fechar e remontar a torre">${I.x}</button></div></div>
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
  homeView(); idleUntil = performance.now() + 2500;
  if (ok3d) scheduleTargets('close');
  renderLadder(); refreshLabels(); if (!ok3d) renderFlat(); requestAnimationFrame(resize);
  stage.focus({ preventScroll: true }); S.focus = id; say('Torre remontada.');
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
    day.target = el.dataset.t === 'light' ? 1 : 0; save(); say(el.dataset.t === 'light' ? 'Amanhecendo na obra.' : 'Anoitecendo na obra.'); return;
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
        `Filial Curitiba agora tem ${k === 'add' ? r.length + 1 : r.length - 1} vendedores. A fundação da torre ganhou novos pilares.`);
      return;
    }
    snapshot(); if (k === 'example') example(); if (k === 'fill') fillAll(); if (k === 'top') topOnly();
    changed(true);
    toast(k === 'fill' ? 'Todos os níveis completados pela equipe. Ajuste o que quiser.' : k === 'top' ? 'Só a meta da empresa. Comece pelo topo da torre.' : 'Exemplo em andamento restaurado.', { undo: true }); return;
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
