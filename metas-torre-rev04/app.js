/* Torre de metas · Portal IRMEN · proposta rev04
   Protótipo estático com dados fictícios. Nada é gravado em servidor:
   o rascunho fica só no navegador (localStorage). */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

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

// Simula o que o Portal lê da base: quem está em cada filial hoje (dados fictícios).
const ROSTER = {
  fidt: ['Fernanda Lima', 'Gustavo Rocha', 'Helena Vasconcelos', 'Igor Tavares', 'Juliana Freitas', 'Lívia Moreira', 'Marcelo Antunes', 'Natália Duarte'],
  fsjc: ['Daniela Prado', 'Eduardo Menezes'],
  fdqc: ['Ana Beatriz Costa', 'Caio Henrique Lopes']
};
const EXTRA = ['Otávio Ribeiro', 'Paula Siqueira', 'Rafael Teixeira', 'Tiago Barros', 'Úrsula Campos', 'Vitor Nogueira'];
// responsáveis fictícios, só para mostrar quem responde por cada unidade
const LEADS = { dcom: 'Wesley Batista', dsp: 'Wesley Batista', drj: 'Yara Fontes', gsud: 'Bruno Amaral', gint: 'Bruno Amaral', gvale: 'Carla Peixoto', grio: 'Diego Salles' };
// g1: 1 diretoria e 1 gerência para as 3 filiais · g3: 1 gerência por filial · d2: 2 diretorias
let VARIANT = 'g1';
function buildOrg() {
  const F = (id, name) => ({ id, name, children: ROSTER[id].map((n, i) => ({ id: id.slice(1) + (i + 1), name: n })) });
  const fidt = F('fidt', 'Filial Indaiatuba'), fsjc = F('fsjc', 'Filial São José dos Campos'), fdqc = F('fdqc', 'Filial Duque de Caxias');
  let dirs;
  if (VARIANT === 'g1') dirs = [{ id: 'dcom', name: 'Diretoria Comercial', children: [{ id: 'gsud', name: 'Gerência Sudeste', children: [fidt, fsjc, fdqc] }] }];
  else {
    const gint = { id: 'gint', name: 'Gerência Interior SP', children: [fidt] }, gvale = { id: 'gvale', name: 'Gerência Vale do Paraíba', children: [fsjc] }, grio = { id: 'grio', name: 'Gerência Rio', children: [fdqc] };
    dirs = VARIANT === 'd2' ? [{ id: 'dsp', name: 'Diretoria São Paulo', children: [gint, gvale] }, { id: 'drj', name: 'Diretoria Rio', children: [grio] }]
      : [{ id: 'dcom', name: 'Diretoria Comercial', children: [gint, gvale, grio] }];
  }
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
  const step = TAU / ORG.team; let a = AZ0 - NODES.fidt.team * step / 2;
  (function set(n) {
    if (n.level === LEAF) { n.a0 = a; a += step; n.a1 = a; return; }
    n.children.forEach(set); n.a0 = n.children[0].a0; n.a1 = n.children[n.children.length - 1].a1;
  })(ORG);
  ORG.a0 = AZ0 - Math.PI; ORG.a1 = ORG.a0 + TAU;
  // na torre, cada vendedor ocupa o mesmo trecho de fachada; a maior filial fica centrada na quina da frente
  const fs = 1 / ORG.team; let f = .5 - NODES.fidt.team * fs / 2;
  (function setF(n) {
    if (n.level === LEAF) { n.f0 = f; f += fs; n.f1 = f; return; }
    n.children.forEach(setF); n.f0 = n.children[0].f0; n.f1 = n.children[n.children.length - 1].f1;
  })(ORG);
}
const kids = id => (NODES[id] && NODES[id].children) || [];
const pathTo = id => { const p = []; let x = id; while (x) { p.unshift(x); x = PARENT[x]; } return p; };

/* ================= estado ================= */
let T = {};
const S = { sel: null, tab: 'tot', model: 'SY215H', measure: 'v', focus: 'emp', hover: null, labels: 'names', view: '3d', pick: ['SY135C', 'SY215H', 'SY365H'], eqm: 'u', shut: [] };
const LS = 'irmen-metas-torre-rev04';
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
const FIL = { fidt: [240000000, 900], fsjc: [80000000, 300], fdqc: [80000000, 300] };
const GFIL = { gint: 'fidt', gvale: 'fsjc', grio: 'fdqc' };
function example() {
  topOnly();
  if (VARIANT === 'd2') { T.dsp = { v: 320000000, u: 1200 }; T.drj = { v: 80000000, u: 300 }; distribute('emp', MKEYS, 'value'); }
  else copyAll('emp', 'dcom');
  // gerências: com uma só filial, a meta da gerência vai 100% para ela
  LEVELS[1].forEach(d => {
    const g = kids(d.id);
    if (g.length === 1) copyAll(d.id, g[0].id);
    else { g.forEach(x => { const [v, u] = FIL[GFIL[x.id]]; T[x.id] = { v, u }; }); distribute(d.id, MKEYS, 'value'); }
  });
  LEVELS[2].forEach(g => {
    const f = kids(g.id);
    if (f.length === 1) copyAll(g.id, f[0].id);
    else { f.forEach(x => { const [v, u] = FIL[x.id]; T[x.id] = { v, u }; }); distribute(g.id, MKEYS, 'value'); }
  });
  distribute('fidt', KEYS, 'equal');
  T.sjc1 = { v: 40000000, u: 150 };
}
function fillAll() { [0, 1, 2, 3].forEach(l => LEVELS[l].forEach(n => { ['v', 'u'].forEach(k => fillGap(n.id, k, 'team')); modelsInto(n.id, 'value', true); })); }
function save() { try { localStorage.setItem(LS, JSON.stringify({ T, theme: document.documentElement.dataset.theme, VARIANT, ROSTER: ROSTER.fidt, labels: S.labels, view: S.view, pick: S.pick, eqm: S.eqm })); } catch (e) { } }
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(LS) || 'null'); if (!d || !d.T) return false;
    T = d.T; if (d.theme) document.documentElement.dataset.theme = d.theme; if (d.VARIANT) VARIANT = d.VARIANT;
    if (Array.isArray(d.ROSTER) && d.ROSTER.length) ROSTER.fidt = d.ROSTER; if (d.labels) S.labels = d.labels;
    if (d.view) S.view = d.view; if (Array.isArray(d.pick)) S.pick = d.pick.filter(x => MODELS.some(m => m.id === x)); if (d.eqm) S.eqm = d.eqm; return true;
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
const DTCAP = QS.has('teste') ? .5 : .05, HQ = QS.has('hq'), AO = QS.has('ao');
let renderer, scene, camera, composer = null, bloom = null, gtao = null, clock = 0;
// andares por nível, de baixo para cima: vendedores (fundação), filiais, gerências, diretorias, empresa (coroa)
const FH = .46, BASEY = .32, CW = 1.12, CWI = 1.22, MW = .3;
const BANDS = [];
(() => {
  const spec = { 4: [3, 3.55, .58], 3: [6, 3.25, FH], 2: [7, 3.02, FH], 1: [6, 2.8, FH], 0: [4, 2.56, FH] };
  let y = BASEY; [4, 3, 2, 1, 0].forEach(l => { const [fl, h, fh] = spec[l]; BANDS[l] = { fl, h, fh, y0: y, y1: y + fl * fh }; y += fl * fh; });
})();
const TOP = BANDS[0].y1;
// maquete: tabuleiro, praça (pódio), calçadas, rua e gramado
const BW = 10.4, BT = .5, PZ = 6.6;
const C = { crit: new THREE.Color('#ff2f45'), none: new THREE.Color(0, 0, 0), lineDay: new THREE.Color('#8aa2b8'), lineNight: new THREE.Color('#7fe3ff'), cyan: new THREE.Color('#58d6ff') };
// cores de destaque: com uma unidade aberta, cada unidade logo abaixo dela (e a equipe embaixo) ganha uma cor
// a mesma cor aparece no vidro, no rótulo ao lado da torre e na linha do painel
const CAT = ['#ff8a2a', '#9b7bff', '#1fcf8a', '#ff5fa2', '#f2c230', '#2f9bff', '#ff6a5c', '#2ccfd0', '#b5d84a', '#d98bff', '#7f95ff', '#c79a6b'];
const CATC = CAT.map(c => new THREE.Color(c));
function catIdx(id) {
  if (!S.sel || id === S.sel) return -1;
  const p = pathTo(id), i = p.indexOf(S.sel);
  if (i < 0 || i === p.length - 1) return -1;
  return kids(S.sel).findIndex(c => c.id === p[i + 1]) % CAT.length;
}
const cam = { az: AZ0, el: .36, dist: 34, ty: 6.3 }, camT = { ...cam };
let distF = 1, zoom = 1, idleUntil = 0, dirty3d = true;
const day = { t: 1, target: 1 }; // 1 = dia (Slate), 0 = noite (Dark)
const site = { k: 0, target: 0, why: '' }; // obra: 1 = grua e máquinas no canteiro
const SC = {}, M = {}, ENV = {};
const U = { uNight: { value: 0 }, uGlowC: { value: C.cyan.clone() } }; // uniformes compartilhados
let pieces = {};
function baseDist() {
  // enquadra a altura da torre e a largura da maquete; com uma unidade aberta, a largura pode ser mais justa
  const a = camera ? camera.aspect : 1.5, t = Math.tan(THREE.MathUtils.degToRad((camera ? camera.fov : 34) / 2));
  return Math.max((S.sel ? 7.8 : 9.0) / t, (S.sel ? 7.4 : 11.4) / (t * a)) * 1.06;
}
function homeView() { camT.el = .36; distF = 1; camT.ty = 6.3; }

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

/* ---------- peças prontas: barras, caixas arredondadas e chapas ---------- */
const _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _va = new THREE.Vector3(), _vb = new THREE.Vector3();
// barra (perfil quadrado) entre dois pontos: usada na treliça da grua, no andaime e nos tirantes
function bar(out, a, b, t) {
  _va.set(a[0], a[1], a[2]); _vb.set(b[0], b[1], b[2]).sub(_va); const L = _vb.length(); if (L < 1e-5) return;
  const g = new THREE.BoxGeometry(t, L, t); _q.setFromUnitVectors(_up, _vb.normalize()); g.applyQuaternion(_q);
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); out.push(g);
}
function tint(g, col) {
  const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
// caixa ao longo de um trecho do perímetro (travessas, rodapés)
function segBox(out, p0, p1, y, th, hh, col) {
  const dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz); if (L < 1e-4) return;
  const g = new THREE.BoxGeometry(L, hh, th); g.rotateY(-Math.atan2(dz, dx)); g.translate((p0[0] + p1[0]) / 2, y, (p0[1] + p1[1]) / 2); out.push(col ? tint(g, col) : g);
}
function postBox(out, x, z, y0, y1, t, col) { const g = new THREE.BoxGeometry(t, y1 - y0, t); g.translate(x, (y0 + y1) / 2, z); out.push(col ? tint(g, col) : g); }
function rbox(w, h, d, r, mat, x, y, z, parent) {
  const rr = Math.max(.001, Math.min(r, w / 2 - .002, h / 2 - .002, d / 2 - .002));
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, rr), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m;
}
function cylZ(r, w, mat, x, y, z, parent, seg = 24) { // cilindro com eixo em z (rodas, tambor)
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, seg), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); m.castShadow = true; if (parent) parent.add(m); return m;
}
function extrude(pts, depth, mat, bevel = .05) {
  const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -depth / 2); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
}
function decal(w, h, parent, x, y, z, ry) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M.sany); m.position.set(x, y, z); m.rotation.y = ry; m.userData.noAO = true; parent.add(m); return m; }
// quadro-chave suave: keys = [[t, valor], ...] com t entre 0 e 1
function kf(c, keys) {
  if (c <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (c <= keys[i][0]) { const [t0, v0] = keys[i - 1], [t1, v1] = keys[i]; return v0 + (v1 - v0) * ease((c - t0) / (t1 - t0 || 1)); }
  return keys[keys.length - 1][1];
}
// cilindro hidráulico entre dois pontos de grupos diferentes (atualizado a cada quadro)
function piston(parent, r) {
  const g = new THREE.Group(); parent.add(g);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 12), M.sDark); barrel.castShadow = true; g.add(barrel);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(r * .55, r * .55, 1, 10), M.steel); g.add(rod);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3();
  return {
    set(oa, pa, ob, pb) {
      A.set(pa[0], pa[1], pa[2]); oa.localToWorld(A); parent.worldToLocal(A);
      B.set(pb[0], pb[1], pb[2]); ob.localToWorld(B); parent.worldToLocal(B);
      D.copy(B).sub(A); const L = D.length() || 1e-3; D.divideScalar(L);
      g.position.copy(A); g.quaternion.setFromUnitVectors(_up, D);
      barrel.scale.y = L * .58; barrel.position.y = L * .29; rod.scale.y = L * .5; rod.position.y = L * .75;
    }
  };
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
function drawSany(x, w, h) { x.clearRect(0, 0, w, h); x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 800 112px "Chakra Petch", "Arial Black", sans-serif'; x.fillText('SANY', w / 2, h / 2 + 6); }
const rnd = (a, b) => a + Math.random() * (b - a);
function makeTextures() {
  M.formTex = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#d2cdc3'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const v = 180 + Math.random() * 45; x.fillStyle = `rgba(${v},${v - 4},${v - 12},.3)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    x.strokeStyle = 'rgba(110,104,96,.35)'; x.lineWidth = 2; for (let i = 0; i <= w; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let j = 0; j <= h; j += 128) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); }
  });
  M.formTex.wrapS = M.formTex.wrapT = THREE.RepeatWrapping;
  M.paveTex = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#d6d2ca'; x.fillRect(0, 0, w, h);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const v = 206 + Math.random() * 18; x.fillStyle = `rgb(${v},${v - 3},${v - 8})`; x.fillRect(i * 128 + (j % 2) * 64 + 2, j * 64 + 2, 124, 60); }
  });
  M.paveTex.wrapS = M.paveTex.wrapT = THREE.RepeatWrapping; M.paveTex.repeat.set(5, 5);
  M.glowSprite = canvasTex(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  M.signTex = canvasTex(1024, 256, (x, w, h) => drawSign(x, w, h));
  M.sanyTex = canvasTex(512, 128, (x, w, h) => drawSany(x, w, h));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
    drawSign(M.signTex.image.getContext('2d'), 1024, 256); M.signTex.needsUpdate = true;
    drawSany(M.sanyTex.image.getContext('2d'), 512, 128); M.sanyTex.needsUpdate = true;
  });
  // tela de proteção da fachada: trama suave, sem linhas finas (não cintila ao girar)
  M.netTex = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
    for (let j = 0; j < h; j += 32) { const g = x.createLinearGradient(0, j, 0, j + 32); g.addColorStop(0, 'rgba(0,0,0,.22)'); g.addColorStop(.25, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.08)'); x.fillStyle = g; x.fillRect(0, j, w, 32); }
  });
  M.netTex.wrapS = M.netTex.wrapT = THREE.RepeatWrapping;
  M.woodTex = canvasTex(512, 64, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9a6a43'); g.addColorStop(1, '#7a4f30'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(${70 + Math.random() * 40 | 0},${42 + Math.random() * 20 | 0},24,${.18 + Math.random() * .25})`; x.lineWidth = .8 + Math.random() * 1.6; x.beginPath(); const y = Math.random() * h; x.moveTo(0, y); for (let k = 0; k <= w; k += 24) x.lineTo(k, y + Math.sin(k * .015 + i) * 2.5); x.stroke(); }
  });
  M.woodTex.wrapS = THREE.RepeatWrapping;
  M.roadTex = canvasTex(512, 128, (x, w, h) => {
    x.fillStyle = '#55595f'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { const v = 70 + Math.random() * 40 | 0; x.fillStyle = `rgba(${v},${v + 2},${v + 6},.35)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    x.fillStyle = '#efece2'; x.fillRect(0, 10, w, 5); x.fillRect(0, h - 15, w, 5);
    x.fillStyle = '#f2c94c'; x.fillRect(20, h / 2 - 4, w * .45, 8); x.fillRect(20 + w / 2, h / 2 - 4, w * .45, 8);
  });
  M.roadTex.wrapS = THREE.RepeatWrapping;
  M.dirtTex = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#a27a52'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const r = rnd(4, 22), v = rnd(-22, 18); x.fillStyle = `rgba(${150 + v | 0},${112 + v | 0},${76 + v | 0},.35)`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, r, 0, TAU); x.fill(); }
    x.strokeStyle = 'rgba(80,58,38,.25)'; x.lineWidth = 9; for (const y of [70, 92, 170, 192]) { x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(80, y + 20, 170, y - 20, w, y + 6); x.stroke(); }
  });
  M.dirtTex.wrapS = M.dirtTex.wrapT = THREE.RepeatWrapping;
  M.fadeTex = canvasTex(256, 256, (x, w) => { const g = x.createRadialGradient(128, 128, 30, 128, 128, 128); g.addColorStop(0, '#fff'); g.addColorStop(.6, '#999'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, w); }, false);
  // sombra de contato macia (sob máquinas, árvores e pessoas)
  M.blobTex = canvasTex(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
}

/* ---------- materiais ---------- */
const std = (color, r, m, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...o });
function mats() {
  makeTextures();
  M.conc = std('#e6e2da', .8, .02);
  M.core = std('#ffffff', .9, .02, { map: M.formTex });
  M.desk = std('#ffffff', .5, .05, { vertexColors: true });
  M.ceil = std('#ffffff', 1, 0, { emissive: new THREE.Color('#fff1da'), emissiveIntensity: .3 });
  M.trim = new THREE.MeshBasicMaterial({ color: '#9fe9ff', transparent: true, opacity: 0, toneMapped: false });
  M.metal = std('#d9dee3', .3, .9); M.alu = std('#c3cad1', .3, .85); M.dark = std('#2a2f37', .6, .4);
  M.crownGlass = std('#101a24', .12, .85, { envMapIntensity: 1.3, side: THREE.DoubleSide }); M.weight = std('#9a9893', .85, .05); M.cab = std('#1d2a35', .15, .8);
  M.sign = new THREE.MeshStandardMaterial({ map: M.signTex, emissiveMap: M.signTex, emissive: new THREE.Color('#ffffff'), emissiveIntensity: .5, transparent: true, roughness: .4, metalness: .1, depthWrite: false });
  M.lamp = new THREE.MeshBasicMaterial({ color: '#3b3b3b', toneMapped: false });
  // maquete
  M.board = std('#f3f1ec', .9, 0); M.wood = std('#ffffff', .5, 0, { map: M.woodTex });
  M.stone = std('#dcd8cf', .85, 0); M.plaza = std('#ffffff', .85, 0, { map: M.paveTex });
  M.walk = std('#e9e6df', .9, 0); M.road = std('#ffffff', .92, 0, { map: M.roadTex }); M.lawn = std('#a9c793', .95, 0);
  M.tree = std('#ffffff', .78, 0); M.trunk = std('#8e806c', .9, 0); M.people = std('#f7f6f2', .65, 0); M.car = std('#ffffff', .35, .15);
  M.ground = std('#cdc8be', 1, 0, { transparent: true, depthWrite: false, alphaMap: M.fadeTex });
  M.blob = new THREE.MeshBasicMaterial({ map: M.blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  M.dirt = std('#ffffff', .98, 0, { map: M.dirtTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  // máquinas SANY e grua
  M.sRed = std('#c8141c', .34, .28); M.sDark = std('#25292e', .55, .35); M.sGray = std('#8e959c', .42, .65);
  M.tire = std('#17191c', .9, 0); M.rim = std('#c4c9ce', .35, .75); M.steel = std('#b4bac0', .28, .9);
  M.sGlass = std('#0e1822', .05, .9, { envMapIntensity: 1.6 }); M.cabW = std('#eceef0', .42, .2);
  M.sany = new THREE.MeshStandardMaterial({ map: M.sanyTex, transparent: true, roughness: .45, metalness: .1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  M.head = new THREE.MeshBasicMaterial({ color: '#3a3a3a', toneMapped: false });
  M.beacon = new THREE.MeshBasicMaterial({ color: '#6b4a12', toneMapped: false });
  M.crane = std('#c8141c', .45, .4);
  M.sand = std('#d9b47e', .95, 0); M.rebar = std('#7d5f4c', .55, .6); M.brick = std('#b8694c', .9, 0); M.cone = std('#ff7a1a', .6, 0);
}
// vidro da fachada: montantes prateados, faixas de laje, janelas acesas à noite, cor de destaque e brilho ao selecionar
// as linhas são desenhadas com antisserrilhado (fwidth) e, de longe, viram a média da cor: não cintilam ao girar
function glassMat() {
  const m = new THREE.MeshStandardMaterial({ color: '#9fc8e6', metalness: .92, roughness: .045, transparent: true, depthWrite: false, envMapIntensity: 2.0, side: THREE.FrontSide });
  const u = { uFill: { value: 0 }, uAlpha: { value: 1 }, uGlow: { value: 0 }, uTint: { value: new THREE.Color(0, 0, 0) }, uCat: { value: new THREE.Color(1, 1, 1) }, uCatK: { value: 0 }, uSeed: { value: new THREE.Vector2(Math.random() * 40, Math.random() * 40) } };
  m.userData.u = u;
  const mw = MW.toFixed(3);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u, U);
    sh.vertexShader = 'attribute vec2 aUV;\nvarying vec2 vUV2;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vUV2 = aUV;');
    sh.fragmentShader = 'uniform float uFill, uAlpha, uGlow, uNight, uCatK;\nuniform vec3 uTint, uGlowC, uCat;\nuniform vec2 uSeed;\nvarying vec2 vUV2;\nfloat gSp, gFr, gLit, gH;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  if (vUV2.y > uFill) discard;
  vec2 fw = max(fwidth(vUV2), vec2(1e-5));
  float ff = fract(vUV2.y);
  float dx = abs(fract(vUV2.x / ${mw} + .5) - .5) * ${mw};
  gFr = 1. - smoothstep(.017 - fw.x * .75, .017 + fw.x * .75, dx);
  gFr = mix(gFr, .11, smoothstep(.025, .09, fw.x));
  float dy = abs(fract(vUV2.y - .9 + .5) - .5);
  gSp = 1. - smoothstep(.1 - fw.y * .75, .1 + fw.y * .75, dy);
  gSp = mix(gSp, .2, smoothstep(.1, .4, fw.y));
  // à noite as salas acendem em trechos de cinco vãos por andar (como escritórios), não em xadrez
  vec2 cell = vec2(floor(vUV2.x / (${mw} * 5.)), floor(vUV2.y)) + uSeed;
  gH = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  float gV = fract(sin(dot(vec2(floor(vUV2.x / ${mw}), floor(vUV2.y)) + uSeed * 1.7, vec2(39.35, 11.13))) * 24634.63);
  gLit = step(gH, .5) * (1. - gSp) * (1. - gFr);
  diffuseColor.rgb = mix(diffuseColor.rgb, uCat, uCatK * .8 * (1. - gFr));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.26, .32, .4), gSp * (1. - uCatK * .5));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .78, .82), gFr);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, .32, gFr); roughnessFactor = mix(roughnessFactor, .16, gSp * (1. - gFr)); roughnessFactor = mix(roughnessFactor, .3, uCatK * (1. - gFr));')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = mix(metalnessFactor, .8, gFr); metalnessFactor = mix(metalnessFactor, .55, gSp * (1. - gFr)); metalnessFactor = mix(metalnessFactor, .35, uCatK * (1. - gFr));')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec3 warm = mix(vec3(1., .8, .55), vec3(.78, .9, 1.), step(.75, fract(gH * 7.31)));
  totalEmissiveRadiance += warm * gLit * uNight * (1. - uCatK * .6) * (.16 + .5 * smoothstep(.0, .78, ff)) * (.8 + .4 * gV) * (.7 + .5 * fract(gH * 13.7));
  totalEmissiveRadiance += uGlowC * uGlow * (gFr * 1.1 + gSp * .35 + .04);
  totalEmissiveRadiance += uCat * uCatK * (.1 + .55 * uNight) * (1. - gFr);
  totalEmissiveRadiance += uTint * (gSp * 1.2 + .15);`)
      .replace('#include <opaque_fragment>', `float fres = pow(1. - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 2.);
  diffuseColor.a = max(mix(mix(.76, .58, uNight), .97, fres), max(gSp, gFr));
  diffuseColor.a = max(diffuseColor.a, gLit * uNight * .9);
  diffuseColor.a = max(diffuseColor.a, uCatK * .72);
  diffuseColor.a *= uAlpha;
  #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'irmen-glass-4';
  return m;
}
// andaime e tela: só aparecem acima do vidro, onde a meta ainda não foi distribuída
function fillMat(params, u, key) {
  const m = new THREE.MeshStandardMaterial(params); m.userData.u = u;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'uniform float uY0, uFH;\nvarying float vFl;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFl = (position.y - uY0) / uFH;');
    sh.fragmentShader = 'uniform float uFill;\nvarying float vFl;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (vFl < uFill - .02) discard;');
  };
  m.customProgramCacheKey = () => 'irmen-fill-' + key;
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
const GALV = '#c9ced4', TOE = '#e9a81c';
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
  // brises verticais nas divisas: marcam onde termina cada unidade
  let fins = null;
  if (!full) { const fg = []; for (const f of [n.f0, n.f1]) { const a = sqPt(f, h + .02), b = sqPt(f, h + .2); segBox(fg, a, b, (B.y0 + B.y1) / 2 + .02, .05, B.y1 - B.y0 - .02); } fins = new THREE.Mesh(mergeGeometries(fg), M.alu); fins.castShadow = true; grp.add(fins); }
  // andaime de verdade (montantes, travessas, rodapés) e tela de proteção por fora
  const uS = { uFill: { value: 0 }, uY0: { value: B.y0 }, uFH: { value: B.fh } };
  const sb = [], ro = h + .32, ri = h + .16, PO = fs.map(f => sqPt(f, ro)), PI = fs.map(f => sqPt(f, ri)), Ls = 8 * ro, perS = Math.max(8, Math.round(Ls / .72)), yTop = B.y1 + .32;
  for (let j = Math.ceil(n.f0 * perS - 1e-7); j <= Math.floor(n.f1 * perS + 1e-7); j++) {
    const [x, z] = sqPt(j / perS, ro), [xi, zi] = sqPt(j / perS, ri); postBox(sb, x, z, B.y0, yTop, .028, GALV); postBox(sb, xi, zi, B.y0, B.y1, .024, GALV);
  }
  for (let k = 1; k <= B.fl; k++) {
    const y = B.y0 + k * B.fh;
    for (let i = 0; i < fs.length - 1; i++) {
      segBox(sb, PO[i], PO[i + 1], y - .01, .026, .026, GALV); segBox(sb, PO[i], PO[i + 1], y - B.fh * .5, .022, .022, GALV);
      segBox(sb, PO[i], PO[i + 1], y - B.fh + .045, .02, .05, TOE);
    }
  }
  for (let i = 0; i < fs.length - 1; i++) segBox(sb, PO[i], PO[i + 1], yTop, .026, .026, GALV);
  const mSB = fillMat({ color: '#ffffff', vertexColors: true, roughness: .5, metalness: .55 }, uS, 'o');
  const sbars = new THREE.Mesh(mergeGeometries(sb), mSB); sbars.castShadow = true; grp.add(sbars);
  const gn = new GB(); strip(gn, fs, h + .36, B.y0, yTop, 0, 1);
  const netG = gn.geo('uv'), nuv = netG.attributes.uv; for (let i = 0; i < nuv.count; i++) nuv.setXY(i, nuv.getX(i) / 1.2, (B.y0 + nuv.getY(i) * (yTop - B.y0)) / B.fh * .5);
  const mNet = fillMat({ color: '#3d7fc0', map: M.netTex, transparent: true, opacity: .4, depthWrite: false, side: THREE.DoubleSide, roughness: .9, metalness: 0 }, uS, 't');
  const net = new THREE.Mesh(netG, mNet); net.renderOrder = 3; net.userData.noAO = true; grp.add(net);
  // luminárias no teto de cada andar e friso de LED na borda da laje de cima
  const gl = new GB(); for (let k = 0; k < B.fl; k++) { const y = B.y0 + (k + 1) * B.fh - .045; band(gl, fs, h - .55, y, .06, [0, -1, 0]); if (h - 1.3 > CWI + .2) band(gl, fs, h - 1.25, y, .06, [0, -1, 0]); }
  const ceil = new THREE.Mesh(gl.geo(), M.ceil); grp.add(ceil);
  const gt = new GB(); strip(gt, fs, h + .036, B.y1 + .03, B.y1 + .07, 0, 0);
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
  // contorno holográfico: só o contorno externo (aparece quando a peça vira fantasma ou é selecionada)
  const lp = [], P = fs.map(f => sqPt(f, h + .05));
  const seg = (a, b) => lp.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  for (let i = 0; i < fs.length - 1; i++) for (const y of [B.y0, B.y1]) seg([P[i][0], y, P[i][1]], [P[i + 1][0], y, P[i + 1][1]]);
  const m = P.length - 1;
  if (!full) for (const i of [0, m]) seg([P[i][0], B.y0, P[i][1]], [P[i][0], B.y1, P[i][1]]);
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
    const cf = new THREE.Mesh(mergeGeometries(finG), M.alu); cf.castShadow = true; grp.add(cf); extra.push(cf);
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
  return { n, B, grp, slabs, cols, glass, fins, sbars, net, uS, ceil, trim, desks, edges, hit, extra, mC, mG, mSB, mNet, mE, fm, dir, ang: Math.atan2(mp[1], mp[0]), fill: 0, fillT: 0, lastA: -1, st: '', pulse: 0, cat: 0, catT: 0, catC: new THREE.Color(1, 1, 1) };
}
function disposePiece(P) {
  scene.remove(P.grp);
  P.grp.traverse(o => { if (o.geometry && o.geometry !== M.deskGeo) o.geometry.dispose(); });
  [P.mC, P.mG, P.mSB, P.mNet, P.mE].forEach(m => m.dispose());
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
function allDone() { return get('emp', 'v') != null && pendings().length === 0 && LEVELS[LEAF].every(n => get(n.id, 'v') != null); }
// obra: grua e máquinas entram quando ainda falta distribuir ou quando uma unidade está aberta para ajuste
function updSite() {
  const done = allDone(), open = !!S.sel && S.sel !== 'emp';
  site.target = !done || open ? 1 : 0; site.why = !done ? 'obra' : open ? 'ajuste' : 'pronta';
  const el = $('#siteNote'); if (!el) return;
  const np = pendings().length;
  el.innerHTML = site.why === 'pronta' ? '<i class="ok"></i>Torre pronta: tudo distribuído' : site.why === 'ajuste' ? '<i class="wa"></i>Em ajuste: unidade aberta' : `<i class="wa"></i>Em obra: ${np ? np + ' unidade' + (np > 1 ? 's' : '') + ' com meta em aberto' : 'falta meta em algum nível'}`;
}
function updateFills() {
  for (const id in pieces) {
    const P = pieces[id], st = state(id, S.measure), p = coverage(id);
    P.fillT = p * P.B.fl;
    if (st === 'full' && P.st && P.st !== 'full' && P.n.level < LEAF) P.pulse = 1;
    P.st = st; P.mG.userData.u.uTint.value.copy(st === 'over' ? C.crit : C.none);
  }
  updSite();
  dirty3d = false;
}
function updateCats() { for (const id in pieces) { const P = pieces[id], i = catIdx(id); P.catT = i < 0 ? 0 : 1; if (i >= 0) P.catC.copy(CATC[i]); } }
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
  else if (r === 'desc') { const dl = l - L; t.off = L === 0 ? 0 : dl === 1 ? (L === 1 ? .35 : .55) : .3; t.glow = dl === 1 ? .2 : .06; }
  else if (r === 'anc') { t.lift = up; t.off = .3; t.glow = .18; }
  else if (l < L) { t.lift = up + 2.2; t.alpha = 0; }
  else t.alpha = .1;
  return t;
}
function scheduleTargets(mode) {
  const now = performance.now(), sel = S.sel, m = RM ? 0 : 1, selF = sel && pieces[sel] ? pieces[sel].fm : 0;
  updateCats();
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
  // enquadra a unidade e a equipe logo abaixo dela
  camT.el = [.4, .36, .33, .32, .3][l]; distF = [1.0, .98, .95, .9, .82][l];
  camT.ty = l === 0 ? 6.8 : l === LEAF ? (B.y0 + B.y1) / 2 + .9 : (BANDS[l + 1].y0 + B.y1) / 2 + .3;
  idleUntil = performance.now() + 6000;
}

/* ---------- entorno: maquete com praça, calçadas, rua, gramado, árvores, pessoas e carros ---------- */
const GLOWS = [], LAMPS = [], HEADS = [], BEACONS = [];
function glowSprite(color, s) { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: M.glowSprite, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); g.scale.setScalar(s); g.userData.noAO = true; return g; }
function makePole(x, z, light) {
  const root = new THREE.Group(); root.position.set(x, BASEY, z);
  const p = new THREE.Mesh(new THREE.CylinderGeometry(.035, .055, 2.6, 12), M.dark); p.position.y = 1.3; p.castShadow = true; root.add(p);
  const head = rbox(.42, .06, .16, .02, M.dark, .18, 2.6, 0, root);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(.34, .02, .12), M.lamp); lens.position.set(.2, 2.565, 0); root.add(lens);
  const g = glowSprite('#ffe2b0', 1.1); g.position.set(.2, 2.52, 0); root.add(g); GLOWS.push(g);
  const a = Math.atan2(-z, -x); root.rotation.y = -a; scene.add(root);
  if (light) { const l = new THREE.PointLight('#ffd49a', 0, 9, 1.7); l.position.set(x + .2 * Math.cos(a), BASEY + 2.45, z + .2 * Math.sin(a)); scene.add(l); LAMPS.push(l); }
  return root;
}
// anel retangular (calçadas, gramado) feito de quatro caixas
function ringGeo(inner, outer, y0, y1) {
  const t = outer - inner, h = y1 - y0, gs = [];
  for (const s of [-1, 1]) { const a = new THREE.BoxGeometry(outer * 2, h, t); a.translate(0, y0 + h / 2, s * (inner + t / 2)); gs.push(a); const b = new THREE.BoxGeometry(t, h, inner * 2); b.translate(s * (inner + t / 2), y0 + h / 2, 0); gs.push(b); }
  return mergeGeometries(gs);
}
function roadPiece(len, w, x, z, rot) {
  const g = new THREE.PlaneGeometry(len, w), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 2.4);
  g.rotateX(-Math.PI / 2); g.rotateY(rot); g.translate(x, .035, z);
  const m = new THREE.Mesh(g, M.road); m.receiveShadow = true; scene.add(m); return m;
}
// árvore de maquete; k encolhe a árvore quando ela fica na frente da torre
const _ot = new THREE.Object3D();
function setTree(i, k) {
  const T = SC.trees, t = T.list[i], kk = Math.max(.001, k);
  _ot.rotation.set(0, 0, 0);
  _ot.position.set(t.x, t.y0 + t.th * kk / 2, t.z); _ot.scale.set(kk, t.th * kk, kk); _ot.updateMatrix(); T.trunk.setMatrixAt(i, _ot.matrix);
  _ot.position.set(t.x, t.y0 + (t.th + .34 * t.s) * kk, t.z); _ot.scale.set(.8 * t.s * kk, .95 * t.s * kk, .8 * t.s * kk); _ot.updateMatrix(); T.crown.setMatrixAt(i, _ot.matrix);
}
function buildBoard() {
  // mesa (sombra suave) e tabuleiro da maquete com borda de madeira
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 64), M.ground); ground.rotation.x = -Math.PI / 2; ground.position.y = -BT - .01; ground.receiveShadow = true; ground.renderOrder = -1; ground.userData.noAO = true; scene.add(ground);
  const bg = new THREE.BoxGeometry(BW * 2, BT, BW * 2), buv = bg.attributes.uv;
  for (let i = 0; i < buv.count; i++) buv.setXY(i, buv.getX(i) * 8, buv.getY(i));
  const board = new THREE.Mesh(bg, [M.wood, M.wood, M.board, M.wood, M.wood, M.wood]); board.position.y = -BT / 2; board.receiveShadow = true; board.castShadow = true; scene.add(board);
  // gramado, calçada externa, rua e calçada interna
  const lawn = new THREE.Mesh(ringGeo(9.25, BW - .22, 0, .03), M.lawn); lawn.receiveShadow = true; scene.add(lawn);
  const walkO = new THREE.Mesh(ringGeo(8.8, 9.25, 0, .055), M.walk); walkO.receiveShadow = true; scene.add(walkO);
  const walkI = new THREE.Mesh(ringGeo(PZ, 7.2, 0, .055), M.walk); walkI.receiveShadow = true; scene.add(walkI);
  const rw = 8.8 - 7.2, rc = 8.0;
  roadPiece(17.6, rw, 0, rc, 0); roadPiece(17.6, rw, 0, -rc, 0); roadPiece(14.4, rw, rc, 0, Math.PI / 2); roadPiece(14.4, rw, -rc, 0, Math.PI / 2);
  const under = new THREE.Mesh(ringGeo(7.2, 8.8, 0, .03), M.dark); scene.add(under);
  // praça (pódio) em pedra clara com piso de placas
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(PZ * 2, BASEY, PZ * 2), [M.stone, M.stone, M.plaza, M.stone, M.stone, M.stone]); plaza.position.y = BASEY / 2; plaza.receiveShadow = true; plaza.castShadow = true; scene.add(plaza);
  // núcleo de concreto (elevadores e escadas)
  const coreH = TOP - BASEY + .35, cg = new THREE.BoxGeometry(CW * 2, coreH, CW * 2), uv = cg.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * CW * 2 / 1.6, uv.getY(i) * coreH / 3.2);
  SC.core = new THREE.Mesh(cg, M.core); SC.core.position.y = BASEY + coreH / 2; SC.core.castShadow = SC.core.receiveShadow = true; scene.add(SC.core);
  SC.shaft = new THREE.Group(); const shM = new THREE.MeshBasicMaterial({ color: '#8fe3ff', transparent: true, opacity: 0, toneMapped: false });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, st = new THREE.Mesh(new THREE.BoxGeometry(.05, coreH - .3, .05), shM); st.position.set(Math.cos(a) * (CW + .01), BASEY + coreH / 2, Math.sin(a) * (CW + .01)); SC.shaft.add(st); }
  SC.shaft.material = shM; scene.add(SC.shaft);
  // árvores de maquete: copas lisas, sem facetas
  const tp = [];
  for (let s = 0; s < 4; s++) for (let i = -5; i <= 5; i++) { const u = i * 1.75 + (s % 2 ? .6 : 0), v = 9.82 + (i % 2 ? .12 : -.08); if (Math.abs(u) > 9.6) continue; tp.push(s === 0 ? [u, v] : s === 1 ? [v, u] : s === 2 ? [u, -v] : [-v, u]); }
  for (const [x, z] of [[-4.6, -6.0], [-6.0, -4.6], [-2.6, -6.0], [-6.0, -2.6], [-6.0, 1.2], [1.2, -6.0]]) tp.push([x, z]);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.03, .05, 1, 10), M.trunk, tp.length);
  const crown = new THREE.InstancedMesh(new THREE.SphereGeometry(.5, 28, 18), M.tree, tp.length);
  const o = new THREE.Object3D(), col = new THREE.Color();
  SC.trees = { trunk, crown, list: [] };
  tp.forEach(([x, z], i) => {
    const onPlaza = Math.abs(x) < PZ && Math.abs(z) < PZ, y0 = onPlaza ? BASEY : .03, s = .78 + Math.random() * .4, th = .42 * s;
    SC.trees.list.push({ x, z, y0, s, th, k: 1 }); setTree(i, 1);
    col.setHSL(.27 + Math.random() * .05, .22 + Math.random() * .12, .6 + Math.random() * .1); crown.setColorAt(i, col);
  });
  trunk.castShadow = crown.castShadow = true; crown.receiveShadow = true; scene.add(trunk, crown);
  // pessoas em escala (figuras brancas de maquete)
  const pg = mergeGeometries([new THREE.CapsuleGeometry(.032, .12, 4, 10).translate(0, .095, 0), new THREE.SphereGeometry(.03, 12, 8).translate(0, .215, 0)]);
  const ppl = [];
  for (let i = 0; i < 46; i++) {
    const side = i % 4, t = rnd(-6, 6), r = i < 26 ? rnd(4.4, 6.3) : rnd(8.85, 9.2), onP = i < 26;
    let x = side === 0 ? t : side === 1 ? r : side === 2 ? -t : -r, z = side === 0 ? r : side === 1 ? -t : side === 2 ? -r : t;
    if (onP && ((x > 3.6 && z < .2) || (z > 3.6 && x < .2))) { x = -Math.abs(x); z = -Math.abs(z); }
    ppl.push([x, onP ? BASEY : .055, z]);
  }
  const people = new THREE.InstancedMesh(pg, M.people, ppl.length);
  ppl.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.rotation.set(0, Math.random() * TAU, 0); o.scale.setScalar(.9 + Math.random() * .25); o.updateMatrix(); people.setMatrixAt(i, o.matrix); });
  people.castShadow = true; scene.add(people);
  // carros brancos estacionados na rua
  const carG = mergeGeometries([new RoundedBoxGeometry(.56, .12, .25, 2, .04).translate(0, .1, 0), new RoundedBoxGeometry(.3, .11, .22, 2, .04).translate(-.04, .2, 0)]);
  const cars = [[-5.5, 7.5, 0], [-2.2, 7.5, 0], [3.4, 7.5, 0], [7.5, -4.4, 1], [7.5, 1.6, 1], [-7.5, -3.2, 1], [-7.5, 4.8, 1], [1.0, -7.5, 0], [-4.4, -7.5, 0], [5.8, -8.5, 0]];
  const carM = new THREE.InstancedMesh(carG, M.car, cars.length);
  cars.forEach(([x, z, r], i) => { o.position.set(x, .03, z); o.rotation.set(0, r ? Math.PI / 2 : 0, 0); o.scale.setScalar(1); o.updateMatrix(); carM.setMatrixAt(i, o.matrix); col.setHSL(.6, .04, .82 + Math.random() * .14); carM.setColorAt(i, col); });
  carM.castShadow = true; carM.receiveShadow = true; scene.add(carM);
  SC.poles = [[-6.2, -6.2], [6.2, -6.2], [6.2, 6.2], [-6.2, 6.2]].map(([x, z]) => makePole(x, z, true));
  // postes da rua: só brilho, sem luz própria
  SC.street = [];
  for (const [x, z] of [[-4, 9.05], [4, 9.05], [9.05, -4], [9.05, 4], [-4, -9.05], [4, -9.05], [-9.05, -4], [-9.05, 4]]) { const p = makePole(x, z, false); p.position.y = .055; SC.street.push(p); }
}

/* ---------- canteiro: grua e máquinas SANY (só quando a torre está em obra) ---------- */
function mastGeo(H, w, step) {
  const gs = [], c = w / 2, t = .05, K = [[-c, -c], [c, -c], [c, c], [-c, c]];
  K.forEach(([x, z]) => bar(gs, [x, 0, z], [x, H, z], t * 1.3));
  for (let y = 0, s = 0; y < H - 1e-6; y += step, s++) {
    const y1 = Math.min(H, y + step);
    for (let i = 0; i < 4; i++) { const a = K[i], b = K[(i + 1) % 4], p = s % 2 ? a : b, q = s % 2 ? b : a; bar(gs, [a[0], y1, a[1]], [b[0], y1, b[1]], t * .8); bar(gs, [p[0], y, p[1]], [q[0], y1, q[1]], t * .7); }
  }
  return mergeGeometries(gs);
}
function jibGeo(L, w, hg, step) {
  const gs = [], t = .045, c = w / 2;
  bar(gs, [0, 0, -c], [L, 0, -c], t * 1.2); bar(gs, [0, 0, c], [L, 0, c], t * 1.2); bar(gs, [0, hg, 0], [L, hg * .3, 0], t * 1.1);
  for (let x = 0; x < L - 1e-6; x += step) {
    const x1 = Math.min(L, x + step), h0 = hg * (1 - .7 * x / L), h1 = hg * (1 - .7 * x1 / L);
    bar(gs, [x1, 0, -c], [x1, 0, c], t * .7); bar(gs, [x, 0, -c], [x1, h1, 0], t * .6); bar(gs, [x, 0, c], [x1, h1, 0], t * .6);
    bar(gs, [x1, 0, -c], [x1, h1, 0], t * .55); bar(gs, [x1, 0, c], [x1, h1, 0], t * .55);
    if (x === 0) { bar(gs, [0, 0, -c], [0, h0, 0], t * .6); bar(gs, [0, 0, c], [0, h0, 0], t * .6); }
  }
  return mergeGeometries(gs);
}
function makeCrane() {
  const root = new THREE.Group(), H = 13.4;
  rbox(1.5, .22, 1.5, .03, M.stone, 0, .11, 0, root);
  const mastG = new THREE.Group(); root.add(mastG);
  const mast = new THREE.Mesh(mastGeo(H, .56, .56), M.crane); mast.castShadow = true; mastG.add(mast);
  const top = new THREE.Group(); top.position.y = H; root.add(top);
  const slew = new THREE.Group(); top.add(slew);
  rbox(.78, .32, .78, .04, M.sDark, 0, .16, 0, slew);
  rbox(.56, .56, .56, .07, M.cabW, .25, .1, .62, slew); rbox(.58, .3, .58, .04, M.sGlass, .27, .18, .62, slew);
  const hd = []; for (const [x, z] of [[-.28, -.28], [.28, -.28], [.28, .28], [-.28, .28]]) bar(hd, [x, .32, z], [0, 2.3, 0], .06);
  const head = new THREE.Mesh(mergeGeometries(hd), M.crane); head.castShadow = true; slew.add(head);
  const jibG = new THREE.Group(); jibG.position.set(.3, .34, 0); slew.add(jibG);
  const jib = new THREE.Mesh(jibGeo(11.2, .5, .55, .62), M.crane); jib.castShadow = true; jibG.add(jib);
  const cjG = new THREE.Group(); cjG.position.set(-.3, .34, 0); cjG.rotation.y = Math.PI; slew.add(cjG);
  const cj = new THREE.Mesh(jibGeo(4.0, .72, .32, .66), M.crane); cj.castShadow = true; cjG.add(cj);
  for (const x of [3.2, 3.62]) rbox(.38, .86, .78, .03, M.weight, x, -.2, 0, cjG);
  decal(1.5, .38, cjG, 2.0, .12, .42, 0); decal(1.5, .38, cjG, 2.0, .12, -.42, Math.PI);
  const tie = []; bar(tie, [0, 2.3, 0], [7.2, .62, 0], .022); bar(tie, [0, 2.3, 0], [-3.8, .48, 0], .022);
  const ties = new THREE.Mesh(mergeGeometries(tie), M.steel); slew.add(ties);
  const trolley = new THREE.Group(); jibG.add(trolley);
  rbox(.5, .14, .44, .03, M.sDark, 0, -.06, 0, trolley);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1, 6), M.dark); trolley.add(cable);
  const load = new THREE.Group(); trolley.add(load);
  rbox(.18, .22, .14, .03, M.cone, 0, 0, 0, load);
  const pal = rbox(1.0, .3, .5, .03, M.sGlass, 0, -.42, 0, load);
  const tip = glowSprite('#ff4050', .9); tip.position.set(11.0, .55, 0); jibG.add(tip);
  return {
    root, tip, update(t, k) {
      const km = ease(clamp(k * 1.7, 0, 1)), kj = ease(clamp(k * 2.4 - 1.3, 0, 1));
      root.visible = k > .01; mastG.scale.y = Math.max(.001, km); top.position.y = H * km;
      top.visible = kj > .01; jibG.scale.x = Math.max(.001, kj); cjG.scale.x = Math.max(.001, kj); head.scale.y = Math.max(.001, kj); ties.scale.set(Math.max(.001, kj), Math.max(.001, kj), 1);
      slew.rotation.y = .4 + Math.sin(t * .1) * .7;
      const r = 6.0 + Math.sin(t * .23) * 2.6, drop = 3.0 + Math.sin(t * .31 + 1) * 1.6;
      trolley.position.set(r, 0, 0); load.position.y = -drop; cable.scale.y = drop; cable.position.y = -drop / 2; load.rotation.y = t * .2;
    }
  };
}
// faróis e giroflex: acendem à noite
function headlight(parent, x, y, z, ry) { const m = new THREE.Mesh(new THREE.BoxGeometry(.06, .1, .16), M.head); m.position.set(x, y, z); m.rotation.y = ry || 0; parent.add(m); const g = glowSprite('#fff1cc', .9); g.position.set(x + .05, y, z); parent.add(g); HEADS.push(g); }
function beacon(parent, x, y, z) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, .12, 12), M.beacon); m.position.set(x, y, z); parent.add(m); const g = glowSprite('#ffa424', 1.0); g.position.set(x, y + .02, z); parent.add(g); BEACONS.push(g); }
function blob(parent, w, d) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.blob); m.rotation.x = -Math.PI / 2; m.position.y = .015; m.userData.noAO = true; parent.add(m); return m; }
// escavadeira (medidas em metros; o grupo é escalado para a maquete)
function makeExcavator() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  blob(body, 6.4, 4.4);
  for (const z of [-1.15, 1.15]) { rbox(4.5, .95, .66, .42, M.tire, 0, .48, z, body); cylZ(.38, .7, M.sGray, -1.86, .48, z, body); cylZ(.38, .7, M.sGray, 1.86, .48, z, body); }
  rbox(3.2, .5, 1.7, .1, M.sDark, 0, .62, 0, body);
  const up = new THREE.Group(); up.position.y = 1.0; body.add(up);
  rbox(3.5, .26, 2.6, .08, M.sDark, -.35, .13, 0, up);
  rbox(2.3, 1.0, 2.5, .16, M.sRed, -1.0, .75, -.05, up);
  rbox(.8, 1.06, 2.6, .34, M.sRed, -2.2, .76, 0, up);
  rbox(1.05, 1.62, .98, .1, M.cabW, .78, 1.0, .78, up); rbox(1.07, .92, 1.0, .07, M.sGlass, .8, 1.3, .78, up);
  rbox(.9, .14, .9, .05, M.sDark, .76, 1.86, .78, up);
  const ex = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .5, 10), M.sDark); ex.position.set(-1.3, 1.45, -.75); up.add(ex);
  decal(1.6, .4, up, -2.61, .9, 0, -Math.PI / 2); decal(1.5, .38, up, -1.15, .86, 1.21, 0); decal(1.5, .38, up, -1.15, .86, -1.31, Math.PI);
  headlight(up, 1.32, 1.55, .5); headlight(up, 1.32, 1.55, 1.05); beacon(up, .5, 1.98, .55);
  const boom = new THREE.Group(); boom.position.set(.55, .6, -.18); up.add(boom);
  const bm = extrude([[0, .3], [1.3, 1.08], [2.9, 1.74], [4.4, 1.38], [5.75, .78], [5.8, .34], [4.3, .9], [2.9, 1.12], [1.3, .52], [.1, -.3]], .5, M.sRed, .06); boom.add(bm);
  decal(1.6, .4, boom, 2.8, 1.36, .32, 0); decal(1.6, .4, boom, 2.8, 1.36, -.32, Math.PI);
  const arm = new THREE.Group(); arm.position.set(5.62, .55, 0); boom.add(arm);
  arm.add(extrude([[-.36, .58], [.22, .52], [.3, -.2], [.18, -2.75], [-.1, -2.9], [-.3, -2.7], [-.34, -.1]], .38, M.sRed, .05));
  const bk = new THREE.Group(); bk.position.set(0, -2.82, 0); arm.add(bk);
  bk.add(extrude([[-.18, .06], [.36, 0], [.78, -.46], [.68, -.92], [.26, -1.06], [-.24, -.72], [-.3, -.3]], .95, M.sDark, .04));
  const pB = piston(up, .1), pA = piston(up, .085);
  return {
    root, update(t, w) {
      const c = (t % 9) / 9;
      up.rotation.y = w * kf(c, [[0, 0], [.38, 0], [.55, -1.75], [.72, -1.75], [.9, 0], [1, 0]]);
      boom.rotation.z = w * kf(c, [[0, -.05], [.12, -.38], [.3, -.3], [.42, .12], [.7, .12], [.9, -.05], [1, -.05]]);
      arm.rotation.z = w * kf(c, [[0, .55], [.14, .5], [.3, -.35], [.45, -.5], [.6, -.2], [.72, .1], [.9, .55], [1, .55]]);
      bk.rotation.z = w * kf(c, [[0, .5], [.18, .3], [.32, -1.15], [.6, -1.15], [.68, .7], [.78, .7], [.92, .5], [1, .5]]);
      root.updateMatrixWorld(true);
      pB.set(up, [1.05, .3, -.18], boom, [2.3, .78, 0]); pA.set(boom, [2.8, 1.82, 0], arm, [-.3, .56, 0]);
    }
  };
}
function wheel(parent, x, z, r, w) { const g = new THREE.Group(); g.position.set(x, r, z); parent.add(g); cylZ(r, w, M.tire, 0, 0, 0, g, 28); cylZ(r * .55, w + .04, M.rim, 0, 0, 0, g, 20); return g; }
// pá carregadeira
function makeLoader() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  blob(body, 7.4, 4.0);
  const ws = [wheel(body, -1.55, 1.08, .78, .62), wheel(body, -1.55, -1.08, .78, .62), wheel(body, 1.35, 1.08, .78, .62), wheel(body, 1.35, -1.08, .78, .62)];
  rbox(2.6, 1.25, 2.0, .2, M.sRed, -1.65, 1.35, 0, body); rbox(.5, .95, 2.2, .2, M.sDark, -3.0, 1.2, 0, body);
  rbox(1.9, .6, 1.3, .1, M.sDark, .85, 1.0, 0, body);
  rbox(1.25, 1.5, 1.45, .1, M.cabW, -.25, 2.55, 0, body); rbox(1.27, .85, 1.47, .06, M.sGlass, -.23, 2.85, 0, body);
  decal(1.5, .38, body, -1.75, 1.45, 1.01, 0); decal(1.5, .38, body, -1.75, 1.45, -1.01, Math.PI); decal(1.4, .36, body, -3.26, 1.3, 0, -Math.PI / 2);
  headlight(body, .4, 3.1, .55); headlight(body, .4, 3.1, -.55); beacon(body, -.4, 3.38, 0);
  const lift = new THREE.Group(); lift.position.set(.4, 1.55, 0); body.add(lift);
  for (const z of [.62, -.62]) { const a = extrude([[0, .14], [2.1, -.5], [2.3, -.82], [2.05, -.86], [-.05, -.14]], .16, M.sRed, .04); a.position.z = z; lift.add(a); }
  const bk = new THREE.Group(); bk.position.set(2.25, -.8, 0); lift.add(bk);
  bk.add(extrude([[-.1, .55], [.25, .6], [.95, -.25], [.85, -.5], [-.05, -.45], [-.25, .1]], 2.7, M.sGray, .05));
  let dist = 0, lastX = 0;
  return {
    root, update(t, w) {
      const c = (t % 10) / 10;
      const x = w * kf(c, [[0, 0], [.25, 2.6], [.4, 2.6], [.65, -.4], [.8, -.4], [1, 0]]);
      body.position.x = x; dist += x - lastX; lastX = x;
      ws.forEach(g => { g.rotation.z = -dist / .78; });
      lift.rotation.z = w * kf(c, [[0, -.05], [.25, -.1], [.32, .55], [.55, .6], [.65, .05], [.8, -.05], [1, -.05]]);
      bk.rotation.z = w * kf(c, [[0, .2], [.3, .45], [.4, -.35], [.5, -.35], [.6, .2], [1, .2]]);
    }
  };
}
// caminhão basculante
function makeTruck() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  blob(body, 7.6, 3.6);
  for (const x of [2.1, -.7, -1.9]) for (const z of [1.0, -1.0]) wheel(body, x, z, .56, .5);
  rbox(5.3, .42, 1.2, .05, M.sDark, 0, .98, 0, body);
  rbox(1.6, 1.75, 2.35, .16, M.sRed, 2.15, 2.0, 0, body); rbox(.1, .72, 2.05, .03, M.sGlass, 2.97, 2.4, 0, body);
  decal(1.2, .3, body, 2.98, 1.6, 0, Math.PI / 2); decal(1.0, .26, body, 2.1, 2.3, 1.18, 0); decal(1.0, .26, body, 2.1, 2.3, -1.18, Math.PI);
  headlight(body, 2.97, 1.25, .8); headlight(body, 2.97, 1.25, -.8); beacon(body, 2.15, 2.95, 0);
  const bed = new THREE.Group(); bed.position.set(-2.6, 1.25, 0); body.add(bed);
  rbox(3.7, 1.25, 2.45, .08, M.sGray, 1.85, .62, 0, bed);
  const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, TAU, 0, Math.PI / 2), M.sand); mound.scale.set(1.6, .45, 1.05); mound.position.set(1.85, 1.24, 0); mound.castShadow = true; bed.add(mound);
  return { root, update(t, w) { const c = (t % 14) / 14; bed.rotation.z = w * kf(c, [[0, 0], [.6, 0], [.7, .5], [.8, .5], [.9, 0], [1, 0]]); mound.visible = c < .7; } };
}
// rolo compactador
function makeRoller() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  blob(body, 6.0, 3.4);
  const drum = cylZ(.78, 2.1, M.steel, 1.45, .78, 0, body, 32);
  for (const z of [1.15, -1.15]) rbox(1.6, .95, .12, .04, M.sRed, 1.45, 1.0, z, body);
  rbox(.5, .5, 2.4, .06, M.sRed, 1.45, 1.6, 0, body);
  const ws = [wheel(body, -1.1, .95, .66, .55), wheel(body, -1.1, -.95, .66, .55)];
  rbox(2.4, 1.1, 1.75, .2, M.sRed, -.85, 1.3, 0, body);
  rbox(1.1, 1.3, 1.3, .08, M.cabW, -.3, 2.45, 0, body); rbox(1.12, .72, 1.32, .05, M.sGlass, -.28, 2.7, 0, body);
  decal(1.4, .34, body, -.9, 1.35, .89, 0); decal(1.4, .34, body, -.9, 1.35, -.89, Math.PI);
  headlight(body, .3, 2.95, .45); headlight(body, .3, 2.95, -.45); beacon(body, -.4, 3.18, 0);
  let lastX = 0, dist = 0;
  return {
    root, update(t, w) {
      const c = (t % 12) / 12, x = w * kf(c, [[0, 0], [.45, 3.4], [.55, 3.4], [1, 0]]);
      body.position.x = x; dist += x - lastX; lastX = x; drum.rotation.y = -dist / .78; ws.forEach(g => { g.rotation.z = -dist / .66; });
    }
  };
}
const MS = .27; // escala das máquinas (metros → maquete), um pouco acima da escala do prédio para aparecerem bem
function buildSite() {
  SC.site = new THREE.Group(); scene.add(SC.site);
  // canteiros de terra nas duas faixas da praça voltadas para a frente
  SC.dirt = [];
  for (const [x, z, w, d] of [[5.3, -3.15, 2.5, 6.3], [-3.15, 5.3, 6.3, 2.5]]) {
    const g = new THREE.PlaneGeometry(w, d), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 2.2, uv.getY(i) * d / 2.2);
    const m = new THREE.Mesh(g, M.dirt); m.rotation.x = -Math.PI / 2; m.position.set(x, BASEY + .004, z); m.receiveShadow = true; m.userData.noAO = true; scene.add(m); SC.dirt.push(m);
  }
  // material de obra: areia, tijolos e vergalhões
  const props = new THREE.Group(); SC.site.add(props);
  const sand = new THREE.Mesh(new THREE.ConeGeometry(.55, .38, 28), M.sand); sand.position.set(5.9, BASEY + .19, -5.4); sand.castShadow = true; props.add(sand);
  const sand2 = new THREE.Mesh(new THREE.ConeGeometry(.4, .26, 24), M.sand); sand2.position.set(-1.0, BASEY + .13, 5.9); sand2.castShadow = true; props.add(sand2);
  for (let i = 0; i < 3; i++) rbox(.34, .16, .34, .02, M.brick, -5.6 + i * .4, BASEY + .08, 4.5, props);
  const rb = []; for (let i = 0; i < 9; i++) { const g = new THREE.CylinderGeometry(.012, .012, 1.4, 6); g.rotateZ(Math.PI / 2); g.translate(0, (i % 3) * .026, Math.floor(i / 3) * .026); rb.push(g); }
  const rebar = new THREE.Mesh(mergeGeometries(rb), M.rebar); rebar.position.set(-5.5, BASEY + .03, 5.6); rebar.castShadow = true; props.add(rebar);
  for (const [x, z] of [[4.2, -.2], [.2, 4.2], [6.4, -.2], [-.2, 6.4]]) { const cn = new THREE.Mesh(new THREE.ConeGeometry(.06, .18, 14), M.cone); cn.position.set(x, BASEY + .09, z); cn.castShadow = true; props.add(cn); }
  SC.props3 = props;
  SC.crn = makeCrane(); SC.crn.root.position.set(-5.6, BASEY, 5.6); scene.add(SC.crn.root);
  // máquinas: ponto de trabalho, direção e entrada pela rua
  const mk = (f, x, z, ry, ex, ez, delay) => { const m = f(); m.root.scale.setScalar(MS); m.root.position.set(x, BASEY, z); m.root.rotation.y = ry; SC.site.add(m.root); return Object.assign(m, { spot: [x, z], ry, from: [ex, ez], delay }); };
  SC.mach = [
    mk(makeExcavator, 5.15, -4.2, Math.PI * .5, 11.5, -4.2, .05),
    mk(makeTruck, 5.6, -1.5, Math.PI, 11.8, -1.5, .25),
    mk(makeLoader, -3.6, 5.2, 0, -3.6, 11.8, .15),
    mk(makeRoller, -.9, 4.65, Math.PI, -.9, 11.6, .35)
  ];
  SC.props = [SC.crn.root, ...SC.poles, ...SC.street];
}
function updateSite(t, dt) {
  const k = site.k;
  SC.dirt.forEach(m => { m.material.opacity = ease(clamp(k * 1.5, 0, 1)); m.visible = k > .01; });
  SC.props3.visible = k > .02; SC.props3.scale.set(1, Math.max(.001, ease(clamp(k * 1.6 - .3, 0, 1))), 1);
  SC.crn.update(t, k);
  for (const m of SC.mach) {
    const q = clamp((k - m.delay) / .55, 0, 1), e = ease(q);
    m.root.visible = q > .001;
    if (!m.root.visible) continue;
    m.root.position.set(m.from[0] + (m.spot[0] - m.from[0]) * e, BASEY, m.from[1] + (m.spot[1] - m.from[1]) * e);
    m.root.scale.setScalar(MS * ease(clamp(q / .3, 0, 1)));
    m.w = q >= 1 ? Math.min(1, (m.w || 0) + dt * .6) : Math.max(0, (m.w || 0) - dt * 2);
    m.update(t, m.w);
  }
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
  SC.key.castShadow = !SMALL; SC.key.shadow.mapSize.set(HQ ? 4096 : 2048, HQ ? 4096 : 2048);
  Object.assign(SC.key.shadow.camera, { left: -16, right: 16, top: 18, bottom: -14, near: 5, far: 100 }); SC.key.shadow.bias = -.0004; SC.key.shadow.normalBias = .03;
  SC.sunDir = new THREE.Vector3(); SC.moonDir = new THREE.Vector3(Math.cos(AZ0 - 1.4) * .6, .8, Math.sin(AZ0 - 1.4) * .6).normalize();
}
const DAYC = { top: new THREE.Color('#5b97d4'), hor: new THREE.Color('#cfe1f0'), bot: new THREE.Color('#e4e9ed'), fog: new THREE.Color('#c9d7e2'), hemiS: new THREE.Color('#dcecff'), hemiG: new THREE.Color('#8a7d6a'), key: new THREE.Color('#fff0d8'), ground: new THREE.Color('#cbc6bb') };
const NIGHTC = { top: new THREE.Color('#02050b'), hor: new THREE.Color('#0d2436'), bot: new THREE.Color('#05080d'), fog: new THREE.Color('#0b1824'), hemiS: new THREE.Color('#33496b'), hemiG: new THREE.Color('#0b0d11'), key: new THREE.Color('#9db3ff'), ground: new THREE.Color('#20252c') };
const DUSK = new THREE.Color('#ff8a4a'), cA = new THREE.Color(), vK = new THREE.Vector3(), vS = new THREE.Vector3();
function applyDay(t, now) {
  const d = ease(clamp(t, 0, 1)), night = 1 - d, dusk = Math.sin(Math.PI * clamp(t, 0, 1));
  const L = k => cA.lerpColors(NIGHTC[k], DAYC[k], d);
  U.uNight.value = night;
  sunDirFor(d, SC.sunDir);
  const du = SC.dome.material.uniforms; du.top.value.copy(L('top')); du.hor.value.copy(L('hor')).lerp(DUSK, dusk * .5); du.bot.value.copy(L('bot')); du.gain.value = 1 + .75 * d;
  SC.stars.material.opacity = clamp(1 - d * 2.4, 0, 1);
  SC.hemi.color.copy(L('hemiS')); SC.hemi.groundColor.copy(L('hemiG')); SC.hemi.intensity = .3 + .55 * d;
  vS.copy(SC.sunDir); if (vS.y < .18) vS.y = .18; vS.normalize(); vK.copy(SC.moonDir).lerp(vS, d).normalize();
  SC.key.position.copy(vK).multiplyScalar(45).add(SC.key.target.position);
  SC.key.color.copy(L('key')).lerp(DUSK, dusk * .45); SC.key.intensity = .45 + 2.8 * d;
  M.ground.color.copy(L('ground'));
  scene.environment = d > .45 ? ENV.day : ENV.night;
  renderer.toneMappingExposure = .72 + .16 * night;
  if (bloom) { bloom.strength = .06 + .4 * night; bloom.radius = .35; bloom.threshold = .96 - .12 * night; }
  M.ceil.emissiveIntensity = .3 + 1.5 * night;
  M.trim.opacity = night * .9;
  M.sign.emissiveIntensity = .6 + 2.2 * night;
  GLOWS.forEach(g => { g.material.opacity = night * .95; });
  LAMPS.forEach(l => { l.intensity = night * 14; });
  M.lamp.color.setRGB(.23 + .77 * night, .23 + .7 * night, .23 + .5 * night);
  M.head.color.setRGB(.23 + 1.2 * night, .23 + 1.1 * night, .23 + .85 * night);
  HEADS.forEach(g => { g.material.opacity = night * .9; });
  const bl = Math.sin(now / 260) > .2 ? 1 : .15;
  M.beacon.color.setRGB(.42 + .9 * night * bl, .29 + .45 * night * bl, .07);
  BEACONS.forEach(g => { g.material.opacity = night * bl; });
  SC.shaft.material.opacity = night * .55;
  SC.crn.tip.material.opacity = night * (Math.sin(now / 480) > 0 ? 1 : .1);
  const hh = 80 * Math.tan(camera.fov * Math.PI / 360), hw = hh * camera.aspect, m = night;
  SC.moon.position.set(-hw * (.78 - .1 * m), hh * (-.7 + 1.45 * m), -80); SC.moon.material.opacity = clamp(m * 1.4, 0, 1);
  SC.sun.position.set(hw * (.62 - .2 * d), hh * (-.7 + 1.38 * d), -80); SC.sun.material.opacity = clamp(d * 1.4, 0, 1);
  const lc = cA.lerpColors(C.lineNight, C.lineDay, d);
  for (const id in pieces) { const P = pieces[id]; if (P.mE.userData.g < .5) P.mE.color.copy(lc); }
}

/* ---------- laço ---------- */
let last = performance.now(), drag = null, tipFor = null, paused = false;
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
  buildEnv(); buildSky(); buildBoard(); buildSite();
  // pós-processamento: antisserrilhado por multiamostragem, brilho noturno e saída com tone mapping
  // a oclusão de ambiente (GTAO) fica desligada por padrão: ela não tem antisserrilhado e fazia riscos escuros ao girar (?ao liga)
  const w = stage.clientWidth || 800, h = stage.clientHeight || 600;
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  if (AO && !SMALL) { gtao = new GTAOPass(scene, camera, w, h);
    gtao.overrideVisibility = function () { const c = this._visibilityCache; this.scene.traverse(o => { c.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO) o.visible = false; }); }; gtao.blendIntensity = .7; gtao.updateGtaoMaterial({ radius: .45, distanceExponent: 1.6, thickness: 1.2, scale: 1.0, samples: 16 }); composer.addPass(gtao); }
  bloom = new UnrealBloomPass(new THREE.Vector2(w, h), .2, .45, .9); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  day.t = day.target = document.documentElement.dataset.theme === 'light' ? 1 : 0;
  buildPieces(true); updSite(); site.k = 0;
  new ResizeObserver(resize).observe(stage); resize();
  requestAnimationFrame(loop);
}
function resize() {
  if (!ok3d || !renderer) return; const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
}
function adapt(dtRaw, now) {
  if (perf.stage > 1 || now < 2600) return;
  perf.acc += dtRaw; if (++perf.n < 50) return;
  const ms = perf.acc / perf.n * 1000; perf.n = 0; perf.acc = 0;
  if (ms < 30) { perf.stage = 9; return; }
  if (gtao && gtao.enabled) gtao.enabled = false; else if (renderer.getPixelRatio() > 1.25) { renderer.setPixelRatio(Math.max(1.25, renderer.getPixelRatio() - .5)); resize(); } else if (renderer.shadowMap.enabled && SC.key.shadow.mapSize.x > 1024) { SC.key.shadow.mapSize.set(1024, 1024); SC.key.shadow.map && SC.key.shadow.map.dispose(); SC.key.shadow.map = null; }
  perf.stage++;
}
function loop(now) {
  requestAnimationFrame(loop);
  const dtRaw = (now - last) / 1000, dt = Math.min(DTCAP, dtRaw); last = now;
  if (paused) return;
  clock += RM ? 0 : dt;
  adapt(dtRaw, now);
  const k = RM ? 1 : 1 - Math.exp(-dt * 3.6);
  if (dirty3d) updateFills();
  if (day.t !== day.target) { const step = RM ? 1 : dt / 3.2; day.t = day.t < day.target ? Math.min(day.target, day.t + step) : Math.max(day.target, day.t - step); }
  if (site.k !== site.target) { const step = RM ? 1 : dt / 2.6; site.k = site.k < site.target ? Math.min(site.target, site.k + step) : Math.max(site.target, site.k - step); }
  applyDay(day.t, now);
  // câmera
  if (!S.sel && !RM && now > idleUntil && !drag) camT.az += dt * .045;
  camT.dist = baseDist() * distF * zoom;
  for (const p of ['az', 'el', 'dist', 'ty']) cam[p] += (camT[p] - cam[p]) * k;
  const ce = Math.cos(cam.el);
  camera.position.set(Math.cos(cam.az) * ce * cam.dist, cam.ty + Math.sin(cam.el) * cam.dist, Math.sin(cam.az) * ce * cam.dist);
  camera.lookAt(0, cam.ty, 0);
  updateSite(clock, dt);
  // grua e postes se recolhem quando ficam entre a câmera e a torre
  { const cl = Math.hypot(camera.position.x, camera.position.z) || 1, ux = camera.position.x / cl, uz = camera.position.z / cl;
    SC.props.forEach(o => { const u = o.userData; if (u.s0 == null) { u.s0 = o.scale.x; u.k = 1; }
      const px = o.position.x, pz = o.position.z, t = px * ux + pz * uz, lat = Math.abs(px * uz - pz * ux);
      const want = t > 3 && lat < 2.4 + .3 * t ? 0 : 1; u.k += (want - u.k) * Math.min(1, dt * 4);
      if (o === SC.crn.root) { o.scale.setScalar(Math.max(u.k, .001)); if (u.k < .02) o.visible = false; return; }
      o.visible = u.k > .02; o.scale.setScalar(u.s0 * Math.max(u.k, .001)); });
    // árvores na frente da torre encolhem para não tampar a vista
    let dirtyT = false; SC.trees.list.forEach((tr, i) => {
      const t = tr.x * ux + tr.z * uz, lat = Math.abs(tr.x * uz - tr.z * ux), want = t > 3 && lat < 2.2 + .32 * t ? 0 : 1;
      if (Math.abs(want - tr.k) < .002) return; tr.k += (want - tr.k) * Math.min(1, dt * 4); if (Math.abs(want - tr.k) < .002) tr.k = want; setTree(i, tr.k); dirtyT = true; });
    if (dirtyT) { SC.trees.trunk.instanceMatrix.needsUpdate = true; SC.trees.crown.instanceMatrix.needsUpdate = true; } }
  // peças
  const hi = S.hover || tipFor;
  for (const id in pieces) {
    const P = pieces[id], c = P.cur, fl = P.B.fl;
    if (P.next && now >= P.next.at) { P.tgt = P.next.tgt; P.next = null; }
    const t = P.tgt;
    for (const q of ['off', 'lift', 'alpha', 'glow']) c[q] += (t[q] - c[q]) * k;
    P.cat += (P.catT - P.cat) * k;
    P.fill += clamp(P.fillT - P.fill, -dt * 3, dt * 3) * (RM ? 99 : 1); if (RM) P.fill = P.fillT;
    P.pulse = Math.max(0, P.pulse - dt * .8);
    const g = Math.max(c.glow, id === hi ? .7 : 0, P.pulse);
    P.grp.position.set(P.dir[0] * c.off, c.lift, P.dir[2] * c.off);
    const a = c.alpha, op = a > .985 ? 1 : a;
    if (op !== P.lastA) {
      const tr = op < 1;
      if (P.mC.transparent !== tr) { P.mC.transparent = tr; P.mC.needsUpdate = true; }
      P.mC.opacity = op; P.mC.depthWrite = op > .5;
      P.mG.userData.u.uAlpha.value = op;
      P.slabs.castShadow = op > .5; if (P.cols) P.cols.castShadow = op > .5;
      P.extra.forEach(o => { o.visible = op > .3; }); if (P.fins) P.fins.visible = op > .3;
      P.lastA = op;
    }
    P.grp.visible = a > .012;
    const done = P.fill >= fl - .02;
    P.mG.userData.u.uFill.value = P.fill; P.uS.uFill.value = P.fill;
    P.sbars.visible = P.net.visible = !done && a > .3;
    P.desks.visible = a > .6;
    P.ceil.visible = a > .4; P.trim.visible = a > .4;
    P.mG.userData.u.uGlow.value = g;
    P.mG.userData.u.uCatK.value = P.cat; P.mG.userData.u.uCat.value.copy(P.catC);
    const eo = clamp((1 - a) * 1.1, 0, .5) + g * .5;
    P.mE.opacity = a > .012 ? Math.min(1, eo) : 0; P.edges.visible = P.mE.opacity > .01;
    P.mE.userData.g = g; if (g >= .5) P.mE.color.copy(C.cyan);
  }
  composer.render(dt);
  placeLabels();
}

/* ---------- rótulos: flutuantes na torre e, com uma unidade aberta, em colunas ao lado com linha até o trecho ---------- */
const labelEls = {};
const useRail = () => !!S.sel && !SMALL && S.labels !== 'off' && kids(S.sel).length > 0;
let RAIL = new Set();
function labelIds() {
  if (S.labels === 'off') return S.sel ? [S.sel] : [];
  if (S.sel) {
    // aberta: a unidade, a cadeia acima dela e (na coluna lateral) cada unidade logo abaixo
    const chain = pathTo(S.sel).slice().reverse();
    return [...chain, ...kids(S.sel).map(c => c.id)];
  }
  // fechada: empresa, diretorias, gerências e filiais (os vendedores aparecem ao abrir a filial)
  const vis = Object.keys(pieces).filter(id => NODES[id].level < LEAF && (pieces[id].tgt.alpha > .3 || (pieces[id].next && pieces[id].next.tgt.alpha > .3)));
  return vis.sort((a, b) => NODES[a].level - NODES[b].level);
}
function shortName(n) { return n.level === LEAF ? n.name.split(' ').slice(0, 2).join(' ') : n.name; }
function labelHTML(id, rail) {
  const k = S.measure, n = NODES[id], own = get(id, k), st = state(id, k);
  let c = null; if (n.level < LEAF) { if (own) c = sumK(id, k).s / own; } else { const pv = get(PARENT[id], k); if (pv && own != null) c = own / pv; }
  const cls = n.level === LEAF ? '' : st === 'full' ? 'ok' : st === 'over' ? 'cr' : 'wa';
  const pctTxt = c != null ? `<span class="mono ${cls}">${pct(c)}</span>` : '';
  const ci = catIdx(id), dot = ci >= 0 ? `<i class="cd" style="--c:${CAT[ci]}"></i>` : '';
  if (rail) {
    const sub = n.level === LEAF ? (c != null ? 'da ' + LV[n.level - 1].toLowerCase() : 'sem meta') : (own == null ? 'sem meta' : st === 'full' ? 'distribuído' : 'distribuído');
    if (S.labels === 'values') return `${dot}<span class="mono">${fmtK(k, own)}</span> ${pctTxt}`;
    return `${dot}<span class="rt"><b>${esc(shortName(n))}</b><span class="rv"><span class="mono">${fmtK(k, own)}</span>${pctTxt ? ' · ' + pctTxt : ''}${c != null ? ` <small>${sub}</small>` : ''}</span></span>`;
  }
  const nums = `<span class="mono">${fmtK(k, own)}</span>${pctTxt ? ' · ' + pctTxt : ''}`;
  if (S.labels === 'values' && id !== S.sel) return nums;
  return `${n.level < 2 || id === S.sel ? `<span class="lv">${LV[n.level]}</span>` : ''}<b>${esc(shortName(n))}</b>${nums}`;
}
function refreshLabels() {
  if (!ok3d) return;
  const want = labelIds(), set = new Set(want), box = $('#labels');
  RAIL = new Set(useRail() ? kids(S.sel).map(c => c.id) : []);
  Object.keys(labelEls).forEach(id => { if (!set.has(id)) { labelEls[id].remove(); delete labelEls[id]; } });
  want.forEach(id => {
    let el = labelEls[id]; if (!el) { el = document.createElement('div'); box.appendChild(el); labelEls[id] = el; }
    const rail = RAIL.has(id); el.innerHTML = labelHTML(id, rail); const st = state(id, S.measure), n = NODES[id];
    el.className = 'l3' + (rail ? ' rail' : '') + (id === S.sel ? ' sel' : '') + (st === 'full' && n.level < LEAF ? ' done' : st === 'over' ? ' over' : '') + (!rail && n.level >= 3 && id !== S.sel ? ' mini' : '');
    el._w = el.offsetWidth; el._h = el.offsetHeight;
  });
  labelOrder = want;
}
let labelOrder = [];
const v3 = new THREE.Vector3();
function anchor(id) {
  const P = pieces[id], B = P.B, c = P.cur;
  if (P.n.level === 0) return v3.set(0, B.y1 + 1.3 + c.lift, 0);
  const [x, z] = sqPt(P.fm, B.h + .45);
  return v3.set(x + P.dir[0] * c.off, (B.y0 + B.y1) / 2 + c.lift + .1, z + P.dir[2] * c.off);
}
function project(id) { anchor(id).project(camera); return { x: (v3.x + 1) / 2 * stage.clientWidth, y: (1 - v3.y) / 2 * stage.clientHeight, z: v3.z }; }
// o trecho está de frente para a câmera?
function facing(id) { const P = pieces[id]; return P.dir[0] * camera.position.x + P.dir[2] * camera.position.z > 0; }
function placeLabels() {
  const placed = [], W = stage.clientWidth, Hh = stage.clientHeight, lines = [];
  // colunas laterais
  if (RAIL.size) {
    const items = [...RAIL].filter(id => labelEls[id] && pieces[id]).map(id => ({ id, p: project(id), el: labelEls[id] }));
    const sides = [items.filter(i => i.p.x < W / 2), items.filter(i => i.p.x >= W / 2)];
    // equilibra os lados quando um deles fica com muito mais rótulos
    while (Math.abs(sides[0].length - sides[1].length) > 2) { const [a, b] = sides[0].length > sides[1].length ? [sides[0], sides[1]] : [sides[1], sides[0]]; a.sort((x, y) => Math.abs(x.p.x - W / 2) - Math.abs(y.p.x - W / 2)); b.push(a.shift()); }
    sides.forEach((list, s) => {
      list.sort((a, b) => a.p.y - b.p.y);
      const gap = 8, hs = list.map(i => i.el._h || 40), tot = hs.reduce((q, h) => q + h + gap, -gap);
      const mean = list.reduce((q, i) => q + i.p.y, 0) / (list.length || 1);
      let y = clamp(mean - tot / 2, 92, Math.max(92, Hh - 56 - tot));
      list.forEach((i, j) => {
        const w = i.el._w || 150, h = hs[j], x = s ? W - 16 - w : 16, vis = facing(i.id);
        i.el.style.transform = `translate(${x}px,${y}px)`; i.el.style.opacity = i.p.z < 1 && pieces[i.id].cur.alpha > .35 ? (vis ? 1 : .62) : 0;
        const ci = catIdx(i.id), lx = s ? x : x + w, ly = y + h / 2, ex = lx + (s ? -18 : 18);
        lines.push(`<path d="M${lx} ${ly}H${ex}L${i.p.x.toFixed(1)} ${i.p.y.toFixed(1)}" stroke="${ci >= 0 ? CAT[ci] : 'var(--jv-arc)'}" ${vis ? '' : 'stroke-dasharray="3 4"'} opacity="${vis ? .95 : .55}"/><circle cx="${i.p.x.toFixed(1)}" cy="${i.p.y.toFixed(1)}" r="3.5" fill="${ci >= 0 ? CAT[ci] : 'var(--jv-arc)'}" opacity="${vis ? 1 : .5}"/>`);
        placed.push({ x, y, w, h }); y += h + gap;
      });
    });
  }
  $('#leaders').innerHTML = lines.join('');
  for (const id of labelOrder) {
    if (RAIL.has(id)) continue;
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
  <div class="pop models hide" id="mdMenu" role="menu"><span class="lbl hd">A torre mostra a meta de um modelo</span>${FAMS.map(f => `<span class="lbl">${esc(f.cat)}</span>${f.ms.map(x => `<button role="menuitem" data-mm="${x.id}" aria-current="${m === 'u:' + x.id}"><span class="mono">${x.id}</span></button>`).join('')}`).join('')}</div></span>`;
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
  const n = NODES[id], k = 'v';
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
  const ci = catIdx(c.id);
  return `<div class="crow ${copyBtn ? '' : 'nobtn'}" data-row="${c.id}"><div class="who"><button data-go="${c.id}">${ci >= 0 ? `<i class="cdot" style="--c:${CAT[ci]}"></i>` : ''}${esc(c.name)}</button><small>${teamTxt(c) || (pv && cv != null ? pct(cv / pv) + ' da filial' : 'sem meta')}</small></div>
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
function mxNum(id, k, ro) { const v = get(id, k); return `<input class="tin ${ro ? '' : stCls(id, k)}" data-id="${id}" data-k="${k}" inputmode="numeric" autocomplete="off" value="${v == null ? '' : nf.format(v)}" placeholder="—" aria-label="${esc(NODES[id].name)} · ${esc(mlabel(k))}"${ro ? ' readonly tabindex="-1"' : ''}>`; }
function mxFoot(id, k) {
  const own = get(id, k); if (own == null) return '<span class="dim">—</span>';
  const g = own - sumK(id, k).s; return g === 0 ? '<span class="ok">fechado</span>' : g > 0 ? `<span class="wa">falta ${isMoney(k) ? compact(g) : nf.format(g)}</span>` : `<span class="cr">+${isMoney(k) ? compact(-g) : nf.format(-g)}</span>`;
}
function tabEq(id) {
  const n = NODES[id], ch = kids(id), ms = picked(), ek = S.eqm;
  const has = MKEYS.some(k => get(id, k) != null);
  if (!has) return `<div class="note">${esc(n.name)} ainda não tem meta por modelo. ${PARENT[id] ? `Distribua em ${esc(NODES[PARENT[id]].name)}.` : 'Defina na aba “Meta da empresa”.'}</div>`;
  const bar = `<div class="eqbar"><button class="btn sm" data-pickbtn="panel" aria-haspopup="dialog" aria-expanded="false">${pickLabel()} ▾</button>${eqmSeg()}</div>`;
  if (!ms.length) return bar + '<div class="note">Marque uma família ou alguns modelos para distribuir por equipamento.</div>';
  return `${bar}
  <div class="acts"><button class="btn sm" data-eq="value" title="Cada unidade recebe de cada modelo a mesma fatia que tem do valor">Seguir a divisão do R$ (todos os modelos)</button><button class="btn sm" data-eq="equal">Dividir igual (marcados)</button><button class="btn sm ghost" data-eq="clear">Limpar (marcados)</button></div>
  <div class="mxw"><table class="mx"><thead><tr><th class="c-n"><span class="lbl">${esc(LVP[n.level + 1])}</span></th>${ms.map(m => `<th title="${esc(m.cat)}"><span class="mono">${m.id}</span><small>${ek === 'u' ? units(get(id, 'u:' + m.id)) : money(get(id, 'v:' + m.id))}</small></th>`).join('')}</tr></thead>
  <tbody>${ch.map(c => { const ci = catIdx(c.id); return `<tr><th class="c-n"><button class="lnk" data-go="${c.id}">${ci >= 0 ? `<i class="cdot" style="--c:${CAT[ci]}"></i>` : ''}${esc(c.name)}</button></th>${ms.map(m => `<td>${mxNum(c.id, ek + ':' + m.id)}</td>`).join('')}</tr>`; }).join('')}</tbody>
  <tfoot><tr><th class="c-n"><span class="lbl">Σ x meta</span></th>${ms.map(m => `<td id="mf-${m.id}">${mxFoot(id, ek + ':' + m.id)}</td>`).join('')}</tr></tfoot></table></div>
  <div class="note">Valores em ${ek === 'u' ? 'unidades' : 'R$'} por modelo. O topo de cada coluna é a meta de ${esc(n.name)} para aquele modelo.</div>`;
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
  const k = 'v';
  return `<div class="stair"><div class="lbl">Escada até o topo · ${esc(mlabel(k))}</div><ol>${pathTo(id).map(p => {
    const n = NODES[p], own = get(p, k), c = n.level < LEAF && own ? sumK(p, k).s / own : null, st = state(p, k);
    return `<li class="${p === id ? 'cur' : ''}"><button data-go="${p}">${esc(n.name)}</button><span class="mono">${fmtK(k, own)}${c != null ? ` · <span class="${st === 'full' ? 'ok' : st === 'over' ? 'cr' : 'wa'}">${pct(c)}</span>` : ''}</span></li>`;
  }).join('')}</ol></div>`;
}

/* ================= equipamentos: famílias e modelos marcados ================= */
const FAMS = []; MODELS.forEach(m => { let f = FAMS.find(x => x.cat === m.cat); if (!f) FAMS.push(f = { cat: m.cat, ms: [] }); f.ms.push(m); });
const picked = () => MODELS.filter(m => S.pick.includes(m.id));
function pickerHTML() {
  return `<div class="pk-h"><div><b>Equipamentos</b><div class="dim" style="font-size:12px">Marque a família inteira ou só os modelos</div></div><button class="ib" data-pkclose aria-label="Fechar">${I.x}</button></div>
  <div class="pk-acts"><button class="btn sm" data-pickall="1">Marcar todos</button><button class="btn sm ghost" data-pickall="0">Limpar</button></div>
  <div class="pk-list">${FAMS.map(f => {
    const n = f.ms.filter(m => S.pick.includes(m.id)).length;
    return `<div class="fam"><label class="ck fam-ck"><input type="checkbox" data-pickfam="${esc(f.cat)}" ${n === f.ms.length ? 'checked' : ''} ${n && n < f.ms.length ? 'data-ind="1"' : ''}><span>${esc(f.cat)}</span><small>${n}/${f.ms.length}</small></label>
      <div class="mods">${f.ms.map(m => `<label class="ck"><input type="checkbox" data-pick="${m.id}" ${S.pick.includes(m.id) ? 'checked' : ''}><span class="mono">${m.id}</span></label>`).join('')}</div></div>`;
  }).join('')}</div>`;
}
let pickFrom = null;
function openPicker(btn) {
  const pm = $('#pickMenu'); pickFrom = btn; pm.innerHTML = pickerHTML(); pm.classList.remove('hide');
  pm.querySelectorAll('[data-ind]').forEach(i => { i.indeterminate = true; });
  const r = btn.getBoundingClientRect(), w = pm.offsetWidth, h = pm.offsetHeight;
  pm.style.left = clamp(r.right - w, 8, innerWidth - w - 8) + 'px'; pm.style.top = (r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
  btn.setAttribute('aria-expanded', 'true'); const f = pm.querySelector('input'); f && f.focus();
}
function closePicker() { const pm = $('#pickMenu'); if (pm.classList.contains('hide')) return; pm.classList.add('hide'); if (pickFrom) { pickFrom.setAttribute('aria-expanded', 'false'); pickFrom.focus({ preventScroll: true }); } pickFrom = null; }
function pickChanged() {
  const pm = $('#pickMenu'); if (!pm.classList.contains('hide')) { const fx = document.activeElement && document.activeElement.dataset; const key = fx && (fx.pick || fx.pickfam); pm.innerHTML = pickerHTML(); pm.querySelectorAll('[data-ind]').forEach(i => { i.indeterminate = true; }); const back = key && pm.querySelector(`[data-pick="${key}"],[data-pickfam="${key}"]`); back && back.focus(); }
  save(); if (S.view === 'tree') renderTree(); if (S.sel && S.tab === 'eq') renderPanel();
}
const pickLabel = () => { const n = S.pick.length; return n === MODELS.length ? 'Todos os modelos' : n ? `${n} de ${MODELS.length} modelos` : 'Escolher modelos'; };
const eqmSeg = () => `<div class="seg sm" role="group" aria-label="Equipamentos em"><button data-eqm="u" aria-pressed="${S.eqm === 'u'}">Unidades</button><button data-eqm="v" aria-pressed="${S.eqm === 'v'}">R$</button></div>`;

/* ================= visão em árvore (2D) ================= */
const LVC = ['var(--jv-brand)', 'var(--jv-violet)', 'var(--jv-arc)', 'var(--jv-teal)', 'var(--jv-fg-3)'];
function stCls(id, k) { if (isLeaf(id)) return ''; const s = state(id, k); return s === 'full' ? 'st-full' : s === 'over' ? 'st-over' : get(id, k) == null ? '' : 'st-part'; }
function tnum(id, k) {
  const v = get(id, k), m = isMoney(k);
  return `<input class="tin ${stCls(id, k)}" data-id="${id}" data-k="${k}" inputmode="numeric" autocomplete="off" value="${v == null ? '' : nf.format(v)}" placeholder="—" aria-label="${esc(NODES[id].name)} · ${esc(mlabel(k))}">`;
}
function tstat(id) {
  const n = NODES[id];
  if (n.level === LEAF) { const pv = get(PARENT[id], 'v'), v = get(id, 'v'); return `<span class="dim">${pv && v != null ? pct(v / pv) + ' da filial' : 'sem meta'}</span>`; }
  const ov = get(id, 'v'), ou = get(id, 'u'); if (ov == null && ou == null) return '<span class="dim">sem meta</span>';
  const sv = sumK(id, 'v').s, r = ov ? sv / ov : 0, gv = ov != null ? ov - sv : 0, gu = ou != null ? ou - sumK(id, 'u').s : 0;
  const mk = MKEYS.filter(k => get(id, k) != null && sumK(id, k).s !== get(id, k)).length;
  const cls = gv < 0 || gu < 0 ? 'over' : gv === 0 && gu === 0 && !mk ? 'full' : '';
  const txt = gv < 0 || gu < 0 ? `<span class="cr">excede ${gv < 0 ? money(-gv) : units(-gu)}</span>` : gv === 0 && gu === 0 ? (mk ? `<span class="wa">${mk / 2 | 0 || 1} modelo${mk > 2 ? 's' : ''} em aberto</span>` : '<span class="ok">fechado</span>') : `<span class="wa">falta ${[gv ? money(gv) : '', gu ? units(gu) : ''].filter(Boolean).join(' · ')}</span>`;
  return `<div class="tbar-m"><span class="${cls}" style="width:${Math.min(100, r * 100)}%"></span></div><div class="tst">${txt}</div>`;
}
function treeRows() {
  const out = [], shut = new Set(S.shut);
  (function walk(n, guides) {
    out.push({ n, guides });
    if (n.children && !shut.has(n.id)) n.children.forEach((c, i) => walk(c, guides.concat(i === n.children.length - 1 ? 'last' : 'mid')));
  })(ORG, []);
  return out;
}
function renderTree() {
  const el = $('#tree'); if (!el) return;
  const ms = picked(), ek = S.eqm, top = get('emp', 'v'), base = levelSum(LEAF, 'v').s, np = pendings().length, shut = new Set(S.shut);
  const fams = FAMS.map(f => ({ cat: f.cat, ms: f.ms.filter(m => S.pick.includes(m.id)) })).filter(f => f.ms.length);
  const rows = treeRows();
  const head1 = `<tr><th class="c-name" rowspan="2"><span class="lbl">Unidade</span></th><th colspan="3" class="grp"><span class="lbl">Meta total</span></th>${fams.map(f => `<th colspan="${f.ms.length}" class="grp fam"><span class="lbl">${esc(f.cat)}</span></th>`).join('')}${ms.length ? '' : `<th class="grp fam add" rowspan="2"><button class="btn sm" data-pickbtn="tree" aria-haspopup="dialog" aria-expanded="false">+ Equipamentos</button></th>`}</tr>
  <tr><th class="num-h">R$</th><th class="num-h">Unid.</th><th class="st-h"><span class="lbl">Distribuição</span></th>${ms.map(m => `<th class="num-h mdl" title="${esc(m.cat)}">${m.id}<small>${ek === 'u' ? 'un.' : 'R$'}</small></th>`).join('')}</tr>`;
  const body = rows.map(({ n, guides }) => {
    const l = n.level, ch = n.children || [], open = ch.length && !shut.has(n.id), lead = LEADS[n.id];
    const g = guides.map((t, i) => `<i class="tg ${i === guides.length - 1 ? t : guides[i] === 'last' ? 'none' : 'pass'}"></i>`).join('');
    const sub = l === LEAF ? '' : `${ch.length} ${ch.length > 1 ? LVP[l + 1].toLowerCase() : LV[l + 1].toLowerCase()}${l < 3 ? ` · ${n.team} vend.` : ''}${lead ? ` · ${esc(lead)}` : ''}`;
    return `<tr class="lv${l}${S.sel === n.id ? ' on' : ''}" data-row="${n.id}" style="--lc:${LVC[l]}">
      <th class="c-name"><div class="nm">${g}${ch.length ? `<button class="tog" data-tog="${n.id}" aria-expanded="${!!open}" aria-label="${open ? 'Recolher' : 'Expandir'} ${esc(n.name)}"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></button>` : '<span class="tog sp0"></span>'}
        <div class="who"><span class="tag">${LV[l]}</span><button class="lnk" data-go="${n.id}">${esc(n.name)}</button>${sub ? `<small>${sub}</small>` : ''}</div>
        ${ch.length ? `<button class="btn sm dist" data-rowmenu="${n.id}" aria-haspopup="menu" aria-expanded="false" title="Distribuir para ${esc(LVP[l + 1].toLowerCase())}">Distribuir ▾</button>` : ''}</div></th>
      <td>${tnum(n.id, 'v')}</td><td>${tnum(n.id, 'u')}</td><td class="c-st" id="ts-${n.id}">${tstat(n.id)}</td>
      ${ms.map(m => `<td>${tnum(n.id, ek + ':' + m.id)}</td>`).join('')}${ms.length ? '' : '<td></td>'}</tr>`;
  }).join('');
  el.innerHTML = `<div class="tbar">
    <div class="tsum"><div><span class="lbl">Empresa</span><b class="mono">${money(top)} · ${units(get('emp', 'u'))}</b></div><div><span class="lbl">Chegou aos vendedores</span><b class="mono">${pct(top ? base / top : 0)}</b></div><div><span class="lbl">Pendências</span><b class="mono ${np ? 'wa' : 'ok'}">${np}</b></div></div>
    <div class="sp"></div>
    <div class="tctl"><span class="lbl">Equipamentos</span><button class="btn sm" data-pickbtn="tree" aria-haspopup="dialog" aria-expanded="false">${pickLabel()} ▾</button>${eqmSeg()}</div>
    <div class="tctl"><button class="btn sm ghost" data-treeall="open">Expandir tudo</button><button class="btn sm ghost" data-treeall="shut">Só até filiais</button></div>
  </div>
  <p class="thint">Digite a meta em qualquer nível. Em <b>Distribuir</b> você divide para a equipe de baixo ou copia 100% para uma unidade. A barra mostra quanto da meta já foi passado para baixo.</p>
  <div class="tscroll"><table class="tt"><thead>${head1}</thead><tbody>${body}</tbody></table></div>`;
}
function treePartial() {
  if (S.view !== 'tree') return;
  const act = document.activeElement;
  $$('#tree input.tin').forEach(i => { if (i === act) return; const v = get(i.dataset.id, i.dataset.k); i.value = v == null ? '' : nf.format(v); i.className = 'tin ' + stCls(i.dataset.id, i.dataset.k); });
  if (act && act.classList && act.classList.contains('tin')) act.className = 'tin ' + stCls(act.dataset.id, act.dataset.k);
  Object.keys(NODES).forEach(id => { const c = $('#ts-' + id); if (c) c.innerHTML = tstat(id); });
  const top = get('emp', 'v'), base = levelSum(LEAF, 'v').s, np = pendings().length, b = $$('#tree .tsum b');
  if (b.length === 3) { b[0].textContent = `${money(top)} · ${units(get('emp', 'u'))}`; b[1].textContent = pct(top ? base / top : 0); b[2].textContent = np; b[2].className = 'mono ' + (np ? 'wa' : 'ok'); }
}
// menu Distribuir de uma linha da árvore
function openRowMenu(btn) {
  const id = btn.dataset.rowmenu, n = NODES[id], ch = kids(id), rm = $('#rowMenu');
  rm.dataset.id = id;
  rm.innerHTML = `<span class="lbl" style="padding:6px 12px 2px">${esc(n.name)} → ${esc(LVP[n.level + 1].toLowerCase())}</span>
    <button role="menuitem" data-rdist="equal">Dividir igual entre ${ch.length}</button>
    ${n.level < 3 && ch.length > 1 ? `<button role="menuitem" data-rdist="team">Dividir pela equipe (${n.team} vendedores)</button>` : ''}
    <button role="menuitem" data-rdist="gap">Completar só o que falta</button>
    <span class="lbl" style="padding:8px 12px 2px">Copiar 100% para</span>
    ${ch.map(c => `<button role="menuitem" data-rcopy="${c.id}">${esc(c.name)}</button>`).join('')}
    <button role="menuitem" data-rdist="clear" class="ghostc">Limpar a distribuição abaixo</button>`;
  rm.classList.remove('hide');
  const r = btn.getBoundingClientRect(), w = rm.offsetWidth, h = rm.offsetHeight;
  rm.style.left = clamp(r.left, 8, innerWidth - w - 8) + 'px'; rm.style.top = (r.bottom + 4 + h > innerHeight - 8 ? Math.max(8, r.top - h - 4) : r.bottom + 4) + 'px';
  btn.setAttribute('aria-expanded', 'true'); rm._btn = btn; rm.querySelector('button').focus();
}
function closeRowMenu() { const rm = $('#rowMenu'); if (rm.classList.contains('hide')) return; rm.classList.add('hide'); if (rm._btn) { rm._btn.setAttribute('aria-expanded', 'false'); } }
function applyDist(id, m) {
  if (m === 'clear') kids(id).forEach(c => KEYS.forEach(k => put(c.id, k, null)));
  else if (m === 'gap') { ['v', 'u'].forEach(k => fillGap(id, k, 'team')); modelsInto(id, 'value', true); }
  else distribute(id, KEYS, m);
}
function setView(v) {
  S.view = v === 'tree' ? 'tree' : '3d';
  $('.app').dataset.view = S.view; paused = S.view === 'tree';
  $$('#viewSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === S.view));
  $('#tree').classList.toggle('hide', S.view !== 'tree');
  if (S.view === 'tree') renderTree(); else { refreshLabels(); requestAnimationFrame(resize); }
  save();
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
  dirty3d = true; refreshLabels(); renderLadder(); if (!ok3d) renderFlat(); if (!ok3d || paused) updSite();
  if (S.view === 'tree') { if (full) renderTree(); else treePartial(); }
  clearTimeout(saveT); saveT = setTimeout(save, 250);
  if (full) renderPanel(); else partial();
}
function partial() {
  const id = S.sel; if (!id) return;
  const t = $('#tot'); if (t) { const keys = ['v', 'u']; t.innerHTML = totHTML(id, keys);
    kids(id).forEach(c => { const sh = $('#sh-' + c.id); if (sh) { const pv = get(id, keys[0]), cv = get(c.id, keys[0]); sh.style.width = (pv && cv ? Math.min(100, cv / pv * 100) : 0) + '%'; } }); }
  const mt = $('#mtot'); if (mt) mt.innerHTML = mtotHTML(id);
  if (S.tab === 'eq') { picked().forEach(m => { const f = $('#mf-' + m.id); if (f) f.innerHTML = mxFoot(id, S.eqm + ':' + m.id); }); }
  const r = $('#ring'); if (r) r.outerHTML = ringSVG(id);
  $('#hv').textContent = money(get(id, 'v')); $('#hu').textContent = units(get(id, 'u'));
  const st = $('.stair'); if (st) st.outerHTML = stairHTML(id);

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
  if (!c('#pickMenu') && !c('[data-pickbtn]')) closePicker();
  if (!c('#rowMenu') && !c('[data-rowmenu]')) closeRowMenu();
  if ((el = c('#viewSeg button'))) { setView(el.dataset.view); return; }
  if ((el = c('[data-pickbtn]'))) { if (!$('#pickMenu').classList.contains('hide') && pickFrom === el) closePicker(); else openPicker(el); return; }
  if ((el = c('[data-pkclose]'))) { closePicker(); return; }
  if ((el = c('[data-pickall]'))) { S.pick = el.dataset.pickall === '1' ? MODELS.map(m => m.id) : []; pickChanged(); return; }
  if ((el = c('[data-eqm]'))) { S.eqm = el.dataset.eqm; save(); if (S.view === 'tree') renderTree(); if (S.sel && S.tab === 'eq') renderPanel(); return; }
  if ((el = c('[data-tog]'))) { const id = el.dataset.tog, i = S.shut.indexOf(id); if (i >= 0) S.shut.splice(i, 1); else S.shut.push(id); renderTree(); const b = document.querySelector(`[data-tog="${id}"]`); if (b) b.focus(); return; }
  if ((el = c('[data-treeall]'))) { S.shut = el.dataset.treeall === 'open' ? [] : LEVELS[3].map(n => n.id); renderTree(); return; }
  if ((el = c('[data-rowmenu]'))) { if (!$('#rowMenu').classList.contains('hide') && $('#rowMenu')._btn === el) closeRowMenu(); else openRowMenu(el); return; }
  if ((el = c('[data-rdist]')) || (el = c('[data-rcopy]'))) {
    const id = $('#rowMenu').dataset.id, n = NODES[id]; closeRowMenu(); snapshot();
    if (el.dataset.rcopy) { copyAll(id, el.dataset.rcopy); changed(true); toast(`Meta de ${esc(n.name)} copiada 100% para ${esc(NODES[el.dataset.rcopy].name)}, com todos os equipamentos.`, { undo: true }); return; }
    const m = el.dataset.rdist; applyDist(id, m); changed(true);
    toast(m === 'clear' ? `Distribuição abaixo de ${esc(n.name)} limpa.` : m === 'gap' ? 'Só o que faltava foi completado, pela equipe.' : m === 'team' ? 'Dividido pelo tamanho de cada equipe, com todos os modelos.' : 'Dividido igualmente, com todos os modelos.', { undo: true }); return;
  }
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
    if (k === 'g1' || k === 'g3' || k === 'd2') {
      if (VARIANT === k) { toast('Essa estrutura já está na tela.'); return; }
      restructure(() => {
        // filiais e vendedores continuam iguais; gerências e diretorias passam a somar o que está embaixo
        LEVELS[1].concat(LEVELS[2]).forEach(n => { delete T[n.id]; });
        VARIANT = k; indexOrg();
        [2, 1].forEach(l => LEVELS[l].forEach(n => seedFromChildren(n.id)));
      }, k === 'g1' ? 'Estrutura com 1 gerência para as 3 filiais.' : k === 'g3' ? 'Estrutura com 1 gerência por filial. Cada gerência pode copiar 100% para a sua filial.' : 'Estrutura com 2 diretorias. O topo continua único (Empresa).');
      return;
    }
    if (k === 'add' || k === 'rem') {
      const r = ROSTER.fidt;
      if (k === 'rem' && r.length <= 1) { toast('A filial precisa de ao menos um vendedor.'); return; }
      restructure(() => { if (k === 'add') r.push(EXTRA[(r.length - 8 + EXTRA.length * 4) % EXTRA.length]); else { delete T['idt' + r.length]; r.pop(); } },
        `Filial Indaiatuba agora tem ${k === 'add' ? r.length + 1 : r.length - 1} vendedores. A fundação da torre foi redividida.`);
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
    snapshot(); const m = el.dataset.eq, pk = picked(), ks = pk.flatMap(x => ['u:' + x.id, 'v:' + x.id]);
    if (m === 'value') distribute(S.sel, MKEYS, 'value'); else if (m === 'equal') distribute(S.sel, ks, 'equal'); else kids(S.sel).forEach(ch => ks.forEach(k => put(ch.id, k, null)));
    changed(true); toast(m === 'value' ? 'Todos os modelos seguem a divisão do valor.' : m === 'equal' ? `${pk.length} modelo${pk.length > 1 ? 's divididos' : ' dividido'} igualmente.` : 'Modelos marcados limpos.', { undo: true }); return;
  }
});
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset) return;
  const order = list => MODELS.map(m => m.id).filter(x => list.includes(x));
  if (t.dataset.pick) { const id = t.dataset.pick; S.pick = order(t.checked ? S.pick.concat(id) : S.pick.filter(x => x !== id)); pickChanged(); }
  else if (t.dataset.pickfam) { const f = FAMS.find(x => x.cat === t.dataset.pickfam), ids = f.ms.map(m => m.id); S.pick = order(t.checked ? S.pick.concat(ids) : S.pick.filter(x => !ids.includes(x))); pickChanged(); }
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
    if (!$('#pickMenu').classList.contains('hide')) { closePicker(); return; }
    if (!$('#rowMenu').classList.contains('hide')) { const b = $('#rowMenu')._btn; closeRowMenu(); if (b) b.focus(); return; }
    if (!$('#exMenu').classList.contains('hide')) { $('#exMenu').classList.add('hide'); $('#exBtn').focus(); return; }
    if (S.sel) { closeNode(); return; }
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !(e.target.dataset && e.target.dataset.k)) { e.preventDefault(); doUndo(); return; }
  if (e.target === stage) stageKey(e);
  if (e.target.dataset && e.target.dataset.k && e.key === 'Enter') {
    // Enter desce para a próxima linha na mesma coluna (como numa planilha)
    const inTree = e.target.closest('#tree'), inMx = e.target.closest('.mx');
    const ins = inTree || inMx ? [...(inTree || inMx).querySelectorAll(`input[data-k="${e.target.dataset.k}"]:not([readonly])`)] : $$('#tabBody input:not([readonly])');
    const i = ins.indexOf(e.target); if (ins[i + 1]) { ins[i + 1].focus(); ins[i + 1].select(); } e.preventDefault();
  }
});
stage.addEventListener('focus', () => { if (!S.sel && stage.matches(':focus-visible')) tipFor = S.focus; });
stage.addEventListener('blur', () => { tipFor = null; $('#tip').classList.add('hide'); });

/* ================= início ================= */
const had = load();
indexOrg();
if (!had) example();
$$('#themeSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === (document.documentElement.dataset.theme || 'dark')));
renderMeasure(); renderLadder();
$('.app').dataset.view = '3d';
if (ok3d) init3d();
if (ok3d) { bind3d(); refreshLabels(); setTimeout(refreshLabels, 1600); }
else { $('#flat').classList.remove('hide'); $('#hint').textContent = 'Visualização plana: clique num bloco para abrir.'; renderFlat(); updSite(); }
if (S.view === 'tree' || (!ok3d && QS.has('plano'))) setView('tree');
window.__irmenMetas = { S, get T() { return T; }, get NODES() { return NODES; }, MODELS, openNode, closeNode, pendings, day, site, SC, cam, setView: v => setView(v), look: (az, el, ty, z) => { camT.az = cam.az = az; camT.el = cam.el = el; camT.ty = cam.ty = ty; zoom = z; idleUntil = performance.now() + 9e5; } };
