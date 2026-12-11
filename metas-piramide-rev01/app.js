/* Pirâmide de metas · Portal IRMEN · proposta (rev01)
   Protótipo estático com dados fictícios. Nada é gravado em servidor:
   o rascunho fica só no navegador (localStorage). */
import * as THREE from './vendor/three.module.min.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;

/* ---------------- dados fictícios ---------------- */
// Mix de equipamentos da diretoria. Na integração vem do cadastro de equipamentos ativo.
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

const vend = (pfx, names) => names.map((name, i) => ({ id: pfx + (i + 1), name, level: 3 }));
const ORG = { id: 'dir', name: 'Diretoria Comercial', level: 0, children: [
  { id: 'gmp', name: 'Gerência MP', level: 1, children: [
    { id: 'fcwb', name: 'Filial Curitiba', level: 2, children: vend('cwb', ['Ana Beatriz Costa', 'Caio Henrique Lopes', 'Daniela Prado', 'Eduardo Menezes', 'Fernanda Lima', 'Gustavo Rocha']) },
    { id: 'fjvl', name: 'Filial Joinville', level: 2, children: vend('jvl', ['Helena Vasconcelos', 'Igor Tavares', 'Juliana Freitas', 'Lívia Moreira', 'Marcelo Antunes']) },
    { id: 'flon', name: 'Filial Londrina', level: 2, children: vend('lon', ['Natália Duarte', 'Otávio Ribeiro', 'Paula Siqueira', 'Rafael Teixeira']) }
  ] },
  { id: 'glp', name: 'Gerência Linha Pesada', level: 1, children: [
    { id: 'fpoa', name: 'Filial Porto Alegre', level: 2, children: vend('poa', ['Tiago Barros', 'Úrsula Campos', 'Vitor Nogueira', 'Wesley Batista', 'Yara Fontes', 'Bruno Amaral', 'Carla Peixoto', 'Diego Salles']) }
  ] },
  { id: 'gsl', name: 'Gerência Sul', level: 1, children: [
    { id: 'ffln', name: 'Filial Florianópolis', level: 2, children: vend('fln', ['Elisa Rangel', 'Fábio Coutinho', 'Gabriela Mota', 'Henrique Dias']) },
    { id: 'fxap', name: 'Filial Chapecó', level: 2, children: vend('xap', ['Isabela Cruz', 'João Pedro Leal', 'Karina Bastos']) }
  ] }
] };
const NODES = {}, PARENT = {}, LEVELS = [[], [], [], []];
(function idx(n, p) {
  NODES[n.id] = n; LEVELS[n.level].push(n); if (p) PARENT[n.id] = p.id;
  (n.children || []).forEach(c => idx(c, n));
  n.team = n.level === 3 ? 1 : n.children.reduce((s, c) => s + c.team, 0);
})(ORG, null);
const LV = ['Diretoria', 'Gerência', 'Filial', 'Vendedor'];
const LVP = ['Diretoria', 'Gerências', 'Filiais', 'Vendedores'];
const kids = id => NODES[id].children || [];
const pathTo = id => { const p = []; let x = id; while (x) { p.unshift(x); x = PARENT[x]; } return p; };

/* ângulos: cada vendedor ocupa a mesma fatia; os níveis acima somam as fatias de baixo */
const AZ0 = Math.PI / 4;
(function angles() {
  const step = TAU / ORG.team; let a = AZ0 - NODES.gmp.team * step / 2;
  (function set(n) {
    if (n.level === 3) { n.a0 = a; a += step; n.a1 = a; return; }
    n.children.forEach(set); n.a0 = n.children[0].a0; n.a1 = n.children[n.children.length - 1].a1;
  })(ORG);
  ORG.a0 = AZ0 - Math.PI; ORG.a1 = ORG.a0 + TAU;
})();

/* ---------------- estado ---------------- */
let T = {};
const S = { sel: null, tab: 'tot', model: 'BHL75C', measure: 'v', focus: 'dir', hover: null };
const LS = 'irmen-metas-piramide-rev01';
const undo = [];
const get = (id, k) => (T[id] && T[id][k] != null) ? T[id][k] : null;
function put(id, k, v) { T[id] = T[id] || {}; if (v == null) delete T[id][k]; else T[id][k] = v; }
function sumK(id, k) { let s = 0, miss = 0; kids(id).forEach(c => { const v = get(c.id, k); if (v == null) miss++; else s += v; }); return { s, miss }; }
function state(id, k) {
  const own = get(id, k);
  if (NODES[id].level === 3) return own ? 'full' : 'none';
  if (own == null) return 'none';
  const s = sumK(id, k).s; return s === own ? 'full' : s > own ? 'over' : 'part';
}
function apportion(total, w, unit) {
  const W = w.reduce((a, b) => a + b, 0); if (!W) return w.map(() => 0);
  const t = Math.round(total / unit), raw = w.map(x => t * x / W), fl = raw.map(Math.floor);
  let r = t - fl.reduce((a, b) => a + b, 0);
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
function distribute(id, keys, mode) {
  const ch = kids(id), w = weights(id, mode);
  keys.forEach(k => { const own = get(id, k); if (own == null) return; apportion(own, w, unitOf(k, own)).forEach((v, i) => put(ch[i].id, k, v)); });
}
function fillGap(id, k, mode) {
  const own = get(id, k); if (own == null) return; const gap = own - sumK(id, k).s; if (gap <= 0) return;
  const ch = kids(id); apportion(gap, weights(id, mode), unitOf(k, gap)).forEach((v, i) => put(ch[i].id, k, (get(ch[i].id, k) || 0) + v));
}
function copyAll(id, to) { KEYS.forEach(k => { const own = get(id, k); if (own == null) return; kids(id).forEach(c => put(c.id, k, c.id === to ? own : null)); }); }

function topOnly() { T = { dir: { v: 400000000, u: 1500 } }; MODELS.forEach(m => { T.dir['u:' + m.id] = m.u; T.dir['v:' + m.id] = m.v; }); }
function example() {
  topOnly();
  [['gmp', 150000000, 560], ['glp', 150000000, 560], ['gsl', 100000000, 380]].forEach(([id, v, u]) => { T[id] = { v, u }; });
  distribute('dir', MKEYS, 'value');
  put('gsl', 'u:SS270V', null); put('gsl', 'v:SS270V', null);
  [['fcwb', 60000000, 220], ['fjvl', 50000000, 190], ['flon', 40000000, 150]].forEach(([id, v, u]) => { T[id] = { v, u }; });
  distribute('gmp', MKEYS, 'value');
  T.ffln = { v: 60000000, u: 230 }; T.fxap = { v: 30000000, u: 110 };
  distribute('fcwb', KEYS, 'equal');
  kids('fjvl').slice(0, 3).forEach(c => { T[c.id] = { v: 10000000, u: 38 }; });
}
function fillAll() {
  [0, 1, 2].forEach(l => LEVELS[l].forEach(n => KEYS.forEach(k => fillGap(n.id, k, k.includes(':') ? 'value' : 'team'))));
}
function save() { try { localStorage.setItem(LS, JSON.stringify({ T, theme: document.documentElement.dataset.theme })); } catch (e) { } }
function load() { try { const d = JSON.parse(localStorage.getItem(LS) || 'null'); if (d && d.T) { T = d.T; if (d.theme) document.documentElement.dataset.theme = d.theme; return true; } } catch (e) { } return false; }
function snapshot() { undo.push(JSON.stringify(T)); if (undo.length > 40) undo.shift(); $('#undoBtn').disabled = false; }
function doUndo() { if (!undo.length) return; T = JSON.parse(undo.pop()); $('#undoBtn').disabled = !undo.length; changed(true); toast('Alteração desfeita.'); }

/* ---------------- formatação ---------------- */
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

/* ---------------- 3D ---------------- */
const stage = $('#stage'), canvas = $('#gl');
let ok3d = !new URLSearchParams(location.search).has('plano');
let renderer, scene, camera, sprite, ground, pieces = {}, lights = {};
const H = 5.6, B = 4.7, FR = [0, 0.27, 0.5, 0.74, 1], GY = 0.07;
const cam = { az: AZ0, el: 0.5, dist: 20, ty: 2.6 }, camT = { ...cam };
let distF = 1, zoom = 1;
function baseDist() { const a = camera ? camera.aspect : 1.4, f = Math.tan(19 * Math.PI / 180); return (B * 1.6) / f / Math.min(1.25, a); }
let idleUntil = 0, dirty3d = true;

function layer(l) { const f0 = FR[l], f1 = FR[l + 1]; return { y0: H * (1 - f1), y1: H * (1 - f0) - (l ? GY : 0), b: B * f1, t: l ? B * f0 + GY * B / H : 0 }; }
function ring(a0, a1) {
  const pts = [a0]; let c = Math.ceil((a0 - Math.PI / 4) / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 4;
  for (; c < a1 - 1e-9; c += Math.PI / 2) if (c > a0 + 1e-9) pts.push(c);
  pts.push(a1);
  return pts.map(a => { const x = Math.cos(a), z = Math.sin(a), m = Math.max(Math.abs(x), Math.abs(z)); return [x / m, z / m]; });
}
function wedge(a0, a1, y0, y1, b, t) {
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
  if (!full) {
    const n = r.length - 1;
    tri(cb, Tp[0], Bp[0]); tri(cb, ct, Tp[0]);
    tri(cb, Bp[n], Tp[n]); tri(cb, Tp[n], ct);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
const gp = n => n.level === 0 ? 0 : 0.009;
const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const isDark = () => document.documentElement.dataset.theme !== 'light';

function logoTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.scale(0.5, 0.5);
  x.shadowColor = 'rgba(185,28,47,.8)'; x.shadowBlur = 40;
  x.fillStyle = '#B91C2F'; x.fill(new Path2D('M0 0H399.36L512 112.64V512H112.64L0 399.36Z'));
  x.shadowBlur = 0; x.fillStyle = '#FFFFFF';
  x.fill(new Path2D('M173.43 185.6H200.79V326.4H173.43ZM338.57 279.73V326.4H311.21V285.97L299.15 272.49H255.3V326.4H227.94V185.6H316.24L337.76 207.32V249.97L324.09 263.84ZM255.3 249.97H303.77L310.81 242.93V215.57L303.77 208.53H255.3Z'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function init3d() {
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { ok3d = false; return; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  lights.hemi = new THREE.HemisphereLight(0xffffff, 0x223344, 0.9); scene.add(lights.hemi);
  lights.dir = new THREE.DirectionalLight(0xffffff, 1.2); lights.dir.position.set(6, 12, 8); scene.add(lights.dir);
  lights.pt = new THREE.PointLight(0x3fd0ff, 18, 16); lights.pt.position.set(0, H + 1.5, 0); scene.add(lights.pt);
  // base: quadrado de referência + grade suave
  const s = B * 1.18, pts = [[-s, -s], [s, -s], [s, s], [-s, s], [-s, -s]].map(([x, z]) => new THREE.Vector3(x, -0.02, z));
  ground = new THREE.Group();
  ground.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ transparent: true, opacity: .5 })));
  const grid = new THREE.GridHelper(26, 26); grid.position.y = -0.03; grid.material.transparent = true; grid.material.opacity = .12; ground.add(grid);
  scene.add(ground);
  Object.values(NODES).forEach(n => {
    const L = layer(n.level), g = wedge(n.a0 + gp(n), n.a1 - gp(n), L.y0, L.y1, L.b, L.t);
    const shell = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ transparent: true, opacity: .14, depthWrite: false, side: THREE.DoubleSide, roughness: .15, metalness: .2 }));
    shell.userData.id = n.id; shell.renderOrder = 2;
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ transparent: true, opacity: .5 }));
    edges.renderOrder = 3;
    const fill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ transparent: true, opacity: .95, roughness: .35, metalness: .25 }));
    fill.renderOrder = 1;
    const grp = new THREE.Group(); grp.add(fill, shell, edges); scene.add(grp);
    const m = (n.a0 + n.a1) / 2;
    pieces[n.id] = { n, L, grp, shell, edges, fill, mid: m, cur: { off: .04, lift: 0, alpha: 1, glow: 0 }, tgt: { off: .04, lift: 0, alpha: 1, glow: 0 }, p: -1, st: '' };
  });
  sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: logoTexture(), transparent: true }));
  sprite.scale.set(.62, .62, .62); scene.add(sprite);
  themeColors();
  new ResizeObserver(resize).observe(stage); resize();
  requestAnimationFrame(loop);
}
function themeColors() {
  if (!ok3d) return;
  const arc = new THREE.Color(cssv('--jv-arc')), dark = isDark();
  Object.values(pieces).forEach(P => { P.shell.material.color.copy(arc); P.edges.material.color.copy(arc); });
  ground.children[0].material.color.copy(arc); ground.children[1].material.color.set(arc);
  lights.hemi.intensity = dark ? .8 : 1.25; lights.pt.color.copy(arc); lights.pt.intensity = dark ? 18 : 6;
  dirty3d = true;
}
function resize() {
  if (!ok3d) return; const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
function fillColor(st, n) {
  if (st === 'over') return cssv('--jv-crit');
  if (st === 'full' && n.level < 3) return cssv('--jv-good');
  return cssv('--jv-arc');
}
function updateFills() {
  const k = S.measure, dark = isDark();
  for (const id in pieces) {
    const P = pieces[id], n = P.n, L = P.L, st = state(id, k);
    let p = 0;
    if (n.level === 3) p = st === 'full' ? 1 : 0;
    else { const own = get(id, k); if (own) p = Math.min(1, sumK(id, k).s / own); if (st === 'over') p = 1; }
    if (Math.abs(p - P.p) > 1e-4) {
      P.fill.geometry.dispose();
      const e = n.level ? gp(n) + .006 : 0, y0 = L.y0 + .015, hh = (L.y1 - L.y0 - .03) * p;
      P.fill.geometry = p > .002 ? wedge(n.a0 + e, n.a1 - e, y0, y0 + hh, L.b * .972, (L.b + (L.t - L.b) * p) * .972) : new THREE.BufferGeometry();
      P.p = p;
    }
    P.st = st;
    const c = new THREE.Color(fillColor(st, n));
    P.fill.material.color.copy(c); P.fill.material.emissive.copy(c); P.fill.material.emissiveIntensity = dark ? .35 : .12;
    P.shell.material.opacity = dark ? .13 : .2;
  }
  dirty3d = false;
}
function relation(id, sel) {
  if (id === sel) return 'self';
  if (PARENT[id] === sel) return 'child';
  if (pathTo(sel).includes(id)) return 'anc';
  if (pathTo(id).includes(sel)) return 'desc';
  return 'other';
}
function setTargets() {
  const sel = S.sel, hi = S.hover || (document.activeElement === stage ? S.focus : null);
  const lift = [1.5, 1.0, .5, 0];
  for (const id in pieces) {
    const P = pieces[id], t = P.tgt, l = P.n.level;
    t.off = .04; t.lift = 0; t.alpha = 1; t.glow = 0;
    if (sel) {
      t.lift = lift[l];
      const r = relation(id, sel);
      if (r === 'self') { t.off = l ? .45 : 0; t.lift += .25; t.glow = 1; }
      else if (r === 'child') { t.off = l === 3 ? 1.6 : 1.0; t.glow = .4; }
      else if (r === 'anc') t.alpha = .5;
      else if (r === 'desc') t.alpha = .3;
      else t.alpha = .1;
    }
    if (id === hi) t.glow = 1;
  }
}
function unwrap(target, from) { return target + TAU * Math.round((from - target) / TAU); }
function aimAt(id) {
  const n = NODES[id], l = n.level;
  camT.az = l ? unwrap(pieces[id] ? pieces[id].mid : (n.a0 + n.a1) / 2, cam.az) : cam.az + Math.PI / 2;
  camT.el = [1.0, .72, .58, .45][l]; distF = [1.02, 1, .95, .9][l];
  camT.ty = [3.6, 3.4, 2.8, 1.9][l];
}
let last = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const k = RM ? 1 : 1 - Math.exp(-dt * 4.5);
  if (dirty3d) updateFills();
  if (!S.sel && !RM && now > idleUntil && !drag) camT.az += dt * .12;
  camT.dist = baseDist() * distF * zoom;
  for (const p of ['az', 'el', 'dist', 'ty']) cam[p] += (camT[p] - cam[p]) * k;
  const ce = Math.cos(cam.el);
  camera.position.set(Math.cos(cam.az) * ce * cam.dist, cam.ty + Math.sin(cam.el) * cam.dist, Math.sin(cam.az) * ce * cam.dist);
  camera.lookAt(0, cam.ty, 0);
  setTargets();
  const dark = isDark();
  for (const id in pieces) {
    const P = pieces[id], c = P.cur, t = P.tgt;
    for (const q of ['off', 'lift', 'alpha', 'glow']) c[q] += (t[q] - c[q]) * k;
    P.grp.position.set(Math.cos(P.mid) * c.off, c.lift, Math.sin(P.mid) * c.off);
    P.shell.material.opacity = (dark ? .13 : .2) * c.alpha + c.glow * .08;
    P.edges.material.opacity = (.35 + .65 * c.glow) * Math.max(c.alpha, .15);
    P.fill.material.opacity = .95 * c.alpha;
    P.fill.material.emissiveIntensity = (dark ? .3 : .1) + c.glow * .35;
  }
  const D = pieces.dir.cur;
  sprite.position.set(0, H + .7 + D.lift + (RM ? 0 : Math.sin(now / 900) * .08), 0);
  renderer.render(scene, camera);
  placeLabels();
  requestAnimationFrame(loop);
}

/* rótulos projetados */
const labelEls = {};
function labelIds() { return S.sel ? [S.sel, ...kids(S.sel).map(c => c.id)] : stage.clientWidth < 600 ? ['dir'] : ['dir', ...LEVELS[1].map(n => n.id)]; }
function labelHTML(id) {
  const k = S.measure, n = NODES[id], st = state(id, k), own = get(id, k);
  const c = n.level < 3 && own ? sumK(id, k).s / own : null;
  return `<b>${esc(n.name)}</b><span class="mono">${fmtK(k, own)}</span>${c != null ? ` · <span class="mono ${st === 'full' ? 'ok' : st === 'over' ? 'cr' : 'wa'}">${pct(c)}</span>` : ''}`;
}
function refreshLabels() {
  const want = new Set(labelIds()), box = $('#labels');
  Object.keys(labelEls).forEach(id => { if (!want.has(id)) { labelEls[id].remove(); delete labelEls[id]; } });
  want.forEach(id => {
    let el = labelEls[id]; if (!el) { el = document.createElement('div'); el.className = 'l3'; box.appendChild(el); labelEls[id] = el; }
    el.innerHTML = labelHTML(id); const st = state(id, S.measure);
    el.className = 'l3' + (id === S.sel ? ' sel' : '') + (st === 'full' && NODES[id].level < 3 ? ' done' : st === 'over' ? ' over' : '');
  });
}
const v3 = new THREE.Vector3();
function anchor(id) {
  const P = pieces[id], L = P.L, m = P.mid;
  if (P.n.level === 0) return v3.set(0, H + 1.25 + P.cur.lift, 0);
  const sq = 1 / Math.max(Math.abs(Math.cos(m)), Math.abs(Math.sin(m))), r = (L.b * .55 + L.t * .45) * sq + P.cur.off;
  return v3.set(Math.cos(m) * r, (L.y0 + L.y1) / 2 + P.cur.lift + .15, Math.sin(m) * r);
}
function project(id) { anchor(id).project(camera); return { x: (v3.x + 1) / 2 * stage.clientWidth, y: (1 - v3.y) / 2 * stage.clientHeight, z: v3.z }; }
function placeLabels() {
  for (const id in labelEls) {
    const p = project(id), el = labelEls[id];
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.opacity = p.z > 1 ? 0 : 1;
  }
  if (tipFor && !drag) { const p = project(tipFor); showTip(tipFor, p.x + 14, p.y + 8, true); }
}

/* ---------------- interação na pirâmide ---------------- */
let drag = null, tipFor = null;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(x, y) {
  const r = canvas.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(Object.values(pieces).map(P => P.shell), false);
  const h = hits.find(h => pieces[h.object.userData.id].cur.alpha > .2);
  return h ? h.object.userData.id : null;
}
function showTip(id, x, y, kb) {
  const n = NODES[id], k = S.measure, own = get(id, k), tip = $('#tip');
  tip.innerHTML = `<div class="lbl">${LV[n.level]}</div><b>${esc(n.name)}</b><div class="mono">${fmtK(k, own)}</div>${n.level < 3 ? `<div>${gapTxt(id, k)}</div>` : ''}<div class="dim" style="font-size:11px">${kb ? 'Enter abre' : 'Clique para abrir'}</div>`;
  tip.classList.remove('hide');
  const w = stage.clientWidth, tw = tip.offsetWidth; tip.style.left = Math.min(x, w - tw - 8) + 'px'; tip.style.top = y + 'px';
}
function hideTip() { $('#tip').classList.add('hide'); tipFor = null; }
function bind3d() {
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (drag) {
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) { drag.moved = true; stage.classList.add('dragging'); hideTip(); }
      if (drag.moved) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
        cam.az += dx * .008; camT.az = cam.az;
        cam.el = Math.max(.12, Math.min(1.4, cam.el + dy * .006)); camT.el = cam.el; idleUntil = performance.now() + 6000;
      }
      return;
    }
    if (e.pointerType === 'mouse') {
      const id = pick(e.clientX, e.clientY); S.hover = id;
      if (id) { const r = stage.getBoundingClientRect(); showTip(id, e.clientX - r.left + 14, e.clientY - r.top + 10); } else $('#tip').classList.add('hide');
      stage.style.cursor = id ? 'pointer' : '';
    }
  });
  stage.addEventListener('pointerup', e => {
    if (!drag) return; const moved = drag.moved; drag = null; stage.classList.remove('dragging');
    if (moved) return;
    const id = pick(e.clientX, e.clientY);
    if (id) openNode(id); else if (S.sel) closeNode();
  });
  stage.addEventListener('pointerleave', () => { S.hover = null; if (!tipFor) $('#tip').classList.add('hide'); });
  stage.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(.55, Math.min(1.6, zoom * (1 + e.deltaY * .001))); idleUntil = performance.now() + 6000; }, { passive: false });
}
function stageKey(e) {
  const id = S.focus || 'dir', n = NODES[id];
  const go = x => { if (!x) return; S.focus = x; tipFor = x; say(`${LV[NODES[x].level]} ${NODES[x].name}. ${fmtK(S.measure, get(x, S.measure))}`); e.preventDefault(); };
  if (e.key === 'ArrowUp') go(PARENT[id]);
  else if (e.key === 'ArrowDown') go(kids(id)[0] && kids(id)[0].id);
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const row = LEVELS[n.level], i = row.indexOf(n); go(row[(i + (e.key === 'ArrowRight' ? 1 : -1) + row.length) % row.length].id); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openNode(id); }
}

/* plano 2D (sem WebGL ou ?plano) */
function renderFlat() {
  const k = S.measure;
  $('#flat').innerHTML = LEVELS.map((row, l) => `<div class="row" style="width:${(l + 1) * 25}%">${row.map(n => {
    const own = get(n.id, k), p = n.level === 3 ? (own ? 1 : 0) : own ? Math.min(1, sumK(n.id, k).s / own) : 0;
    return `<button data-open="${n.id}" style="flex:${n.team} 1 0" title="${esc(n.name)}" aria-pressed="${S.sel === n.id}">${esc(n.level === 3 ? n.name.split(' ')[0] : n.name)}<i style="width:${p * 100}%"></i></button>`;
  }).join('')}</div>`).join('');
}

/* ---------------- HUD ---------------- */
function renderMeasure() {
  const m = S.measure, eq = m.startsWith('u:');
  $('#measureSeg').innerHTML = `<button data-m="v" aria-pressed="${m === 'v'}">Valor</button><button data-m="u" aria-pressed="${m === 'u'}">Unidades</button>
  <span class="menu"><button data-m="eq" aria-pressed="${eq}" aria-haspopup="menu" aria-expanded="false">${eq ? esc(m.slice(2)) : 'Equipamento'} ▾</button>
  <div class="pop models hide" id="mdMenu" role="menu">${MODELS.map(x => `<button role="menuitem" data-mm="${x.id}">${x.id}<small>${esc(x.cat)}</small></button>`).join('')}</div></span>`;
}
function levelSum(l, k) { let s = 0, n = 0; LEVELS[l].forEach(x => { const v = get(x.id, k); if (v != null) { s += v; n++; } }); return { s, n }; }
function renderLadder() {
  const k = S.measure, top = get('dir', k);
  const sl = S.sel ? NODES[S.sel].level : -1;
  $('#ladder').innerHTML = `<div class="lbl" style="margin:0 2px 4px">Escada · ${esc(mlabel(k))}</div>` + LEVELS.map((row, l) => {
    const { s, n } = levelSum(l, k), r = top ? s / top : 0;
    const cls = r > 1.0000001 ? 'over' : Math.abs(r - 1) < 1e-9 ? 'full' : '';
    return `${l ? '<div class="step-arrow" aria-hidden="true">▼</div>' : ''}<button class="rung ${sl === l || (sl === l - 1 && l > 0 && false) ? 'on' : ''}" data-rung="${l}">
      <div class="lbl">${LVP[l]}${l ? ` · ${n}/${row.length}` : ''}</div><div class="v">${fmtK(k, l ? s : top)}</div>
      <div class="meter"><span class="${cls}" style="width:${Math.min(100, r * 100)}%"></span></div>
      <div class="ft"><span>${l ? 'da meta da diretoria' : 'meta do ano'}</span><span class="mono">${pct(r)}</span></div></button>`;
  }).join('');
  const base = levelSum(3, k).s;
  $('#status').innerHTML = `<div class="lbl">Chegou aos vendedores</div><div class="big">${pct(top ? base / top : 0)}</div><div class="sub">${fmtK(k, base)} de ${fmtK(k, top)}</div>`;
}

/* ---------------- painel ---------------- */
function num(id, k, ro) {
  const v = get(id, k), m = isMoney(k);
  return `<div class="num ${ro ? 'ro' : ''}">${m ? '<span>R$</span>' : ''}<input id="in-${id}-${k.replace(':', '_')}" data-id="${id}" data-k="${k}" inputmode="numeric" autocomplete="off" value="${v == null ? '' : nf.format(v)}" placeholder="—" aria-label="${esc(NODES[id].name)} · ${esc(mlabel(k))}" ${ro ? 'readonly tabindex="-1"' : ''}>${m ? '' : '<span>un.</span>'}</div>`;
}
function ringSVG(id) {
  const n = NODES[id], k = S.tab === 'eq' ? 'u:' + S.model : 'v';
  let r = null, lab = 'distribuído', st = 'part';
  if (n.level < 3) { const own = get(id, k); if (own) r = sumK(id, k).s / own; st = state(id, k); }
  else { const pv = get(PARENT[id], 'v'), v = get(id, 'v'); if (pv && v != null) r = v / pv; lab = 'da filial'; st = 'part'; }
  const col = st === 'full' && n.level < 3 ? 'var(--jv-good)' : st === 'over' ? 'var(--jv-crit)' : 'var(--jv-arc)';
  return `<div class="ring" id="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="var(--jv-line-2)" stroke-width="7"/><circle cx="50" cy="50" r="42" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.min(100, (r || 0) * 100)} 100"/></svg><div class="c"><div><b>${pct(r)}</b><br><small>${lab}</small></div></div></div>`;
}
function renderPanel() {
  const id = S.sel, pn = $('#panel'); if (!id) { pn.hidden = true; return; }
  const n = NODES[id], ch = kids(id), par = PARENT[id];
  const tabs = n.level < 3 ? [['meta', id === 'dir' ? 'Meta da diretoria' : 'Meta'], ['tot', 'Dividir R$ e un.'], ['eq', 'Dividir equipamentos']] : [['meta', 'Meta']];
  if (!tabs.some(t => t[0] === S.tab)) S.tab = tabs[0][0];
  pn.innerHTML = `<div class="ph"><div class="crumbs">${pathTo(id).map((p, i, a) => `${i ? '<span>›</span>' : ''}<button data-go="${p}" ${i === a.length - 1 ? 'aria-current="page"' : ''}>${esc(NODES[p].name)}</button>`).join('')}</div>
    <div style="display:flex;gap:10px;align-items:flex-start"><div style="flex:1"><div class="eb">${LV[n.level]}${n.level < 3 ? ` · ${ch.length} ${LVP[n.level + 1].toLowerCase()}` : ''}</div><h2>${esc(n.name)}</h2></div><button class="ib" id="closeP" aria-label="Fechar e remontar a pirâmide">${I.x}</button></div></div>
  <div class="hero"><div><div class="val mono" id="hv">${money(get(id, 'v'))}</div><div class="val2"><span id="hu">${units(get(id, 'u'))}</span>${par ? ` · <span class="dim">definida pela ${esc(NODES[par].name)}</span>` : ''}</div></div>${ringSVG(id)}</div>
  <div class="pb"><div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${S.tab === k}">${l}</button>`).join('')}</div>
  <div id="tabBody">${S.tab === 'meta' ? tabMeta(id) : S.tab === 'tot' ? tabTot(id) : tabEq(id)}</div>
  ${stairHTML(id)}</div>`;
  pn.hidden = false;
}
function teamTxt(c) { return c.level === 3 ? '' : `${c.team} vendedor${c.team > 1 ? 'es' : ''}`; }
function rowHTML(id, c, keys, copyBtn) {
  const pv = get(id, keys[0]), cv = get(c.id, keys[0]);
  return `<div class="crow ${copyBtn ? '' : 'nobtn'}" data-row="${c.id}"><div class="who"><button data-go="${c.id}">${esc(c.name)}</button><small>${teamTxt(c) || (pv && cv != null ? pct(cv / pv) + ' da filial' : 'sem meta')}</small></div>
    ${keys.map(k => num(c.id, k)).join('')}${copyBtn ? `<button class="ib" data-copy="${c.id}" title="Copiar 100% da gerência para ${esc(c.name)}" aria-label="Copiar 100% da gerência para ${esc(c.name)}">${I.copy}</button>` : ''}
    <div class="share"><span id="sh-${c.id}" style="width:${pv && cv ? Math.min(100, cv / pv * 100) : 0}%"></span></div></div>`;
}
function totHTML(id, keys) {
  return keys.map(k => `<span class="dim">Σ ${esc(mlabel(k))}</span><span class="mono">${fmtK(k, sumK(id, k).s)} de ${fmtK(k, get(id, k))} · ${gapTxt(id, k)}</span>`).join('');
}
function tabTot(id) {
  const n = NODES[id], ch = kids(id), one = ch.length === 1, lvl1 = n.level === 1;
  if (get(id, 'v') == null && get(id, 'u') == null) return `<div class="note">Esta unidade ainda não tem meta. Defina na ${esc(NODES[PARENT[id]] ? NODES[PARENT[id]].name : 'diretoria')}.</div>`;
  return `${one ? `<button class="btn pri copy" data-copy="${ch[0].id}">${I.copy.replace('<svg', '<svg width="16" height="16"')} Copiar 100% para ${esc(ch[0].name)}</button>` : ''}
  <div class="acts"><button class="btn sm" data-dist="equal">Dividir igual entre ${ch.length}</button>${n.level < 2 ? `<button class="btn sm" data-dist="team">Pela equipe (${n.team} vend.)</button>` : ''}<button class="btn sm ghost" data-dist="clear">Limpar</button></div>
  <div class="crow nobtn" style="padding:0 0 4px;border:0"><span class="lbl">${LVP[n.level + 1]}</span><span class="lbl" style="text-align:right">Valor</span><span class="lbl" style="text-align:right">Unid.</span></div>
  ${ch.map(c => rowHTML(id, c, ['v', 'u'], lvl1 && !one)).join('')}
  <div class="tot" id="tot">${totHTML(id, ['v', 'u'])}</div>
  ${lvl1 && !one ? '<div class="note">O ícone de cópia passa 100% da gerência, com todos os equipamentos, para uma filial. Use quando a gerência fatura por uma só.</div>' : ''}`;
}
function tabEq(id) {
  const n = NODES[id], ch = kids(id), m = MODELS.find(x => x.id === S.model), ku = 'u:' + m.id, kv = 'v:' + m.id;
  const chips = MODELS.map(x => { const st = state(id, 'u:' + x.id); return `<button class="chip" data-model="${x.id}" aria-pressed="${x.id === S.model}"><i class="${st === 'full' ? 'full' : st === 'over' ? 'over' : st === 'part' ? 'part' : ''}"></i>${x.id}</button>`; }).join('');
  const has = get(id, ku) != null || get(id, kv) != null;
  return `<div class="chips" role="group" aria-label="Modelos">${chips}</div>
  <div class="mhead"><div><div class="lbl">${esc(m.cat)}</div><h3 class="mono" style="font-size:16px">${m.id}</h3></div><div class="mono">${units(get(id, ku))} · ${money(get(id, kv))}</div></div>
  ${has ? `<div class="acts"><button class="btn sm" data-eq="value" title="Cada filho recebe de cada modelo a mesma fatia que tem do valor">Seguir a divisão do R$ (todos)</button><button class="btn sm" data-eq="equal">Dividir igual (este)</button><button class="btn sm ghost" data-eq="clear">Limpar (este)</button></div>
  ${ch.map(c => rowHTML(id, c, [ku, kv], false)).join('')}<div class="tot" id="tot">${totHTML(id, [ku, kv])}</div>`
    : `<div class="note">A ${esc(n.name)} não tem meta para ${m.id}. ${PARENT[id] ? `Distribua na ${esc(NODES[PARENT[id]].name)}.` : 'Defina na aba “Meta da diretoria”.'}</div>`}`;
}
function tabMeta(id) {
  const n = NODES[id], ed = id === 'dir';
  const sU = MODELS.reduce((s, m) => s + (get(id, 'u:' + m.id) || 0), 0), sV = MODELS.reduce((s, m) => s + (get(id, 'v:' + m.id) || 0), 0);
  const u = get(id, 'u'), v = get(id, 'v');
  return `${ed ? '' : `<div class="note">Esta meta é definida pela ${esc(NODES[PARENT[id]].name)}. <button class="btn sm" data-go="${PARENT[id]}" data-gotab="${NODES[id].level === 3 ? 'tot' : 'tot'}">Ajustar lá</button></div>`}
  <div class="mtable" style="margin-bottom:8px"><span class="h">Total</span><span class="h" style="text-align:right">Unid.</span><span class="h" style="text-align:right">Valor</span>
   <span class="nm">Meta geral</span>${num(id, 'u', !ed)}${num(id, 'v', !ed)}</div>
  <div class="mtable"><span class="h">Equipamentos</span><span></span><span></span>
  ${MODELS.map(m => `<span class="nm">${m.id}<small>${esc(m.cat)}</small></span>${num(id, 'u:' + m.id, !ed)}${num(id, 'v:' + m.id, !ed)}`).join('')}</div>
  <div class="tot" id="mtot"><span class="dim">Σ modelos</span><span class="mono">${units(sU)} · ${money(sV)}</span>
   <span class="dim">Sem modelo definido</span><span class="mono">${u != null ? units(u - sU) : '—'} · ${v != null ? money(v - sV) : '—'}</span></div>`;
}
function stairHTML(id) {
  const k = S.tab === 'eq' ? 'u:' + S.model : 'v';
  return `<div class="stair"><div class="lbl">Escada até a diretoria · ${esc(mlabel(k))}</div><ol>${pathTo(id).map(p => {
    const n = NODES[p], own = get(p, k), c = n.level < 3 && own ? sumK(p, k).s / own : null, st = state(p, k);
    return `<li class="${p === id ? 'cur' : ''}"><button data-go="${p}">${esc(n.name)}</button><span class="mono">${fmtK(k, own)}${c != null ? ` · <span class="${st === 'full' ? 'ok' : st === 'over' ? 'cr' : 'wa'}">${pct(c)}</span>` : ''}</span></li>`;
  }).join('')}</ol></div>`;
}

/* ---------------- fluxo ---------------- */
function openNode(id, tab) {
  const n = NODES[id];
  const first = S.sel !== id;
  S.sel = id; S.focus = id; hideTip();
  if (tab) S.tab = tab; else if (first) S.tab = n.level === 3 ? 'meta' : 'tot';
  if (S.tab === 'tot' && id === 'dir' && get('dir', 'v') == null) S.tab = 'meta';
  renderPanel(); renderLadder(); refreshLabels(); if (!ok3d) renderFlat();
  if (ok3d) { aimAt(id); requestAnimationFrame(resize); }
  say(`${LV[n.level]} ${n.name} aberta.`);
}
function closeNode() {
  if (!S.sel) return; const id = S.sel; S.sel = null; $('#panel').hidden = true;
  camT.el = .5; distF = 1; camT.ty = 2.6; idleUntil = performance.now() + 1500;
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
  const mt = $('#mtot'); if (mt) { const u = get(id, 'u'), v = get(id, 'v'), sU = MODELS.reduce((s, m) => s + (get(id, 'u:' + m.id) || 0), 0), sV = MODELS.reduce((s, m) => s + (get(id, 'v:' + m.id) || 0), 0);
    mt.innerHTML = `<span class="dim">Σ modelos</span><span class="mono">${units(sU)} · ${money(sV)}</span><span class="dim">Sem modelo definido</span><span class="mono">${u != null ? units(u - sU) : '—'} · ${v != null ? money(v - sV) : '—'}</span>`; }
  const r = $('#ring'); if (r) r.outerHTML = ringSVG(id);
  $('#hv').textContent = money(get(id, 'v')); $('#hu').textContent = units(get(id, 'u'));
  const st = $('.stair'); if (st) st.outerHTML = stairHTML(id);
  $$('.chip[data-model]').forEach(b => { const s2 = state(id, 'u:' + b.dataset.model); b.querySelector('i').className = s2 === 'full' ? 'full' : s2 === 'over' ? 'over' : s2 === 'part' ? 'part' : ''; });
}

/* revisão */
function pendings() {
  const out = [];
  [0, 1, 2].forEach(l => LEVELS[l].forEach(n => { const ks = KEYS.filter(k => { const o = get(n.id, k); return o != null && sumK(n.id, k).s !== o; }); if (ks.length) out.push({ id: n.id, ks }); }));
  return out;
}
function openReview() {
  const P = pendings(), metas = Object.keys(NODES).filter(id => T[id] && Object.keys(T[id]).length).length;
  const vend = LEVELS[3].filter(n => get(n.id, 'v') != null || get(n.id, 'u') != null).length;
  const top = get('dir', 'v'), base = levelSum(3, 'v').s;
  const desc = p => { const parts = []; ['v', 'u'].forEach(k => { if (p.ks.includes(k)) parts.push(gapTxt(p.id, k)); }); const nm = new Set(p.ks.filter(k => k.includes(':')).map(k => k.slice(2))).size; if (nm) parts.push(`<span class="wa">${nm} modelo${nm > 1 ? 's' : ''} em aberto</span>`); return parts.join(' · '); };
  $('#modal').innerHTML = `<div style="display:flex;gap:10px;align-items:flex-start"><div style="flex:1"><div class="eb">Revisão · Anual 2027</div><h2 id="mdTitle">Antes de confirmar</h2></div><button class="ib" data-mclose aria-label="Fechar">${I.x}</button></div>
  <div class="kpis"><div class="kpi"><small>Metas no lote</small><b>${metas}</b></div><div class="kpi" style="--c:var(--jv-good)"><small>Vendedores com meta</small><b>${vend}/${LEVELS[3].length}</b></div><div class="kpi" style="--c:var(--jv-violet)"><small>R$ até a base</small><b>${pct(top ? base / top : 0)}</b></div><div class="kpi" style="--c:var(--jv-warn)"><small>Pendências</small><b>${P.length}</b></div></div>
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
  t.classList.add('on'); clearTimeout(toastT); if (!opt.busy) toastT = setTimeout(() => t.classList.remove('on'), opt.undo ? 6000 : 3200);
}
function say(t) { $('#live').textContent = t; }

/* ---------------- eventos ---------------- */
document.addEventListener('click', e => {
  const c = s => e.target.closest(s); let el;
  if (!c('#exBtn') && !c('#exMenu')) { $('#exMenu').classList.add('hide'); $('#exBtn').setAttribute('aria-expanded', 'false'); }
  if (!c('[data-m="eq"]') && !c('#mdMenu')) { const mm = $('#mdMenu'); mm && mm.classList.add('hide'); }
  if ((el = c('#themeSeg button'))) { document.documentElement.dataset.theme = el.dataset.t; $$('#themeSeg button').forEach(b => b.setAttribute('aria-pressed', b === el)); themeColors(); save(); return; }
  if ((el = c('[data-m]'))) {
    if (el.dataset.m === 'eq') { const mm = $('#mdMenu'); mm.classList.toggle('hide'); el.setAttribute('aria-expanded', !mm.classList.contains('hide')); if (!mm.classList.contains('hide')) mm.querySelector('button').focus(); return; }
    S.measure = el.dataset.m; renderMeasure(); changed(false); return;
  }
  if ((el = c('[data-mm]'))) { S.model = el.dataset.mm; S.measure = 'u:' + S.model; renderMeasure(); changed(!!S.sel && S.tab === 'eq'); return; }
  if ((el = c('#exBtn'))) { const m = $('#exMenu'); m.classList.toggle('hide'); el.setAttribute('aria-expanded', !m.classList.contains('hide')); if (!m.classList.contains('hide')) m.querySelector('button').focus(); return; }
  if ((el = c('[data-ex]'))) {
    snapshot(); const k = el.dataset.ex; if (k === 'example') example(); if (k === 'fill') fillAll(); if (k === 'top') topOnly();
    $('#exMenu').classList.add('hide'); changed(true);
    toast(k === 'fill' ? 'Todos os níveis completados pela equipe. Ajuste o que quiser.' : k === 'top' ? 'Só a meta da diretoria. Comece pelo topo da pirâmide.' : 'Exemplo em andamento restaurado.', { undo: true }); return;
  }
  if ((el = c('#undoBtn')) || (el = c('[data-undo]'))) { doUndo(); return; }
  if ((el = c('#reviewBtn'))) { openReview(); return; }
  if ((el = c('[data-mclose]')) || e.target === $('#scrim')) { closeReview(); return; }
  if ((el = c('[data-goto]'))) { closeReview(); openNode(el.dataset.goto, el.dataset.gotab); return; }
  if ((el = c('[data-mdraft]'))) { save(); closeReview(); toast('Rascunho salvo neste navegador.'); return; }
  if ((el = c('[data-mconfirm]'))) {
    closeReview(); toast('Enviando para o servidor (simulação)…', { busy: true });
    setTimeout(() => toast(`${I.check.replace('<svg', '<svg width="16" height="16" style="color:var(--jv-good)"')} Simulação concluída: ${Object.keys(T).length} metas confirmadas. Nada foi gravado.`), 1300); return;
  }
  if ((el = c('[data-rung]'))) {
    const l = +el.dataset.rung; if (l === 0) { openNode('dir', 'meta'); return; }
    const parents = LEVELS[l - 1], p = parents.find(x => ['v', 'u'].some(k => state(x.id, k) === 'part' || state(x.id, k) === 'over')) || parents[0];
    openNode(p.id, 'tot'); return;
  }
  if ((el = c('[data-open]'))) { openNode(el.dataset.open); return; }
  if ((el = c('#closeP'))) { closeNode(); return; }
  if ((el = c('[data-go]'))) { openNode(el.dataset.go, el.dataset.gotab); return; }
  if ((el = c('[data-tab]'))) { S.tab = el.dataset.tab; renderPanel(); return; }
  if ((el = c('[data-model]'))) { S.model = el.dataset.model; if (S.measure.startsWith('u:')) { S.measure = 'u:' + S.model; renderMeasure(); dirty3d = true; refreshLabels(); renderLadder(); } renderPanel(); return; }
  if ((el = c('[data-copy]'))) {
    snapshot(); const to = el.dataset.copy; copyAll(S.sel, to); changed(true);
    toast(`Meta da ${esc(NODES[S.sel].name)} copiada 100% para ${esc(NODES[to].name)}, com todos os equipamentos.`, { undo: true }); return;
  }
  if ((el = c('[data-dist]'))) {
    snapshot(); const m = el.dataset.dist;
    if (m === 'clear') kids(S.sel).forEach(ch => { put(ch.id, 'v', null); put(ch.id, 'u', null); }); else distribute(S.sel, ['v', 'u'], m);
    changed(true); toast(m === 'clear' ? 'Distribuição limpa.' : m === 'team' ? 'Dividido pelo tamanho de cada equipe.' : 'Dividido igualmente.', { undo: true }); return;
  }
  if ((el = c('[data-eq]'))) {
    snapshot(); const m = el.dataset.eq, ks = ['u:' + S.model, 'v:' + S.model];
    if (m === 'value') distribute(S.sel, MKEYS, 'value');
    else if (m === 'equal') distribute(S.sel, ks, 'equal');
    else kids(S.sel).forEach(ch => ks.forEach(k => put(ch.id, k, null)));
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
stage.addEventListener('focus', () => { if (!S.sel) { tipFor = S.focus; } });
stage.addEventListener('blur', () => { tipFor = null; $('#tip').classList.add('hide'); });

/* ---------------- início ---------------- */
if (!load()) example();
$$('#themeSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === (document.documentElement.dataset.theme || 'dark')));
renderMeasure(); renderLadder();
if (ok3d) init3d();
if (ok3d) { bind3d(); refreshLabels(); }
else { $('#flat').classList.remove('hide'); $('#hint').textContent = 'Visualização plana: clique num bloco para abrir.'; renderFlat(); }
window.__irmenMetas = { S, get T() { return T; }, openNode, closeNode, pendings };
