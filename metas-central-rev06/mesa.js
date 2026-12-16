/* Mesa de distribuição · rev06
   Junta o melhor das três propostas: as etapas do Assistente (B), a barra de arrastar do Divisor (C)
   e a estrutura sempre à vista. A Planilha (A) fica como segunda visão da mesma tela. */
import * as C from './core.js';
const { esc, I } = C;

const S = { step: 0, method: {}, linked: {}, custom: new Set(), eqOpen: new Set(), famOpen: new Set(), rowOpen: new Set(), empFam: new Set(), oneMode: 'team', q: '', hl: null };
const STEPS = ['Empresa', 'Diretorias', 'Gerências', 'Filiais', 'Vendedores', 'Revisão'];
const MNAME = { equal: 'Igual', team: 'Pela equipe', manual: 'Manual' };
const ICEH = 470;
const SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const nf1 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const sv = (s, w = 16) => s.replace('<svg', `<svg width="${w}" height="${w}"`);
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const isLinked = id => S.linked[id] !== false;
const customFams = id => C.FAMS.filter(f => S.custom.has(id + ':' + f.key));
const shareTxt = (v, of) => of ? C.pct1(v / of) : '—';
const has = id => C.get(id, 'v') != null || C.get(id, 'u') != null;
const val = (id, k) => { const v = C.get(id, k); return v != null ? C.nf.format(v) : ''; };
export const STEP_NAMES = STEPS;

export function mount(root, api) {
  root.innerHTML = `<section class="mesa">
    <nav class="ocnav" aria-label="Estrutura"><div class="navh"><span class="lbl">Estrutura</span><span class="dim mono" id="mNavN" style="font-size:11px"></span></div>
      <label class="search sm">${SEARCH}<input type="search" id="mQ" placeholder="Buscar unidade ou vendedor" aria-label="Buscar na estrutura"></label><div class="navl" id="mNav"></div></nav>
    <div class="mmain"><div class="mbody" id="mBody"></div>
      <div class="obnav"><button class="btn" id="mPrev">${sv(I.back)}Voltar</button><span class="mid" id="mMid"></span><button class="btn pri" id="mNext"></button></div></div>
  </section>`;
  const nav = root.querySelector('#mNav'), body = root.querySelector('#mBody');

  /* ================= estrutura (à esquerda) ================= */
  function renderNav() {
    const order = []; (function w(n) { order.push(n); (n.children || []).forEach(w); })(C.ORG);
    const q = norm(S.q), keep = new Set();
    if (q) order.forEach(n => { if (norm(n.name).includes(q)) C.pathTo(n.id).forEach(x => keep.add(x)); });
    const cur = new Set(S.step >= 1 && S.step <= 4 ? C.LEVELS[S.step - 1].map(n => n.id) : S.step === 0 ? ['emp'] : []);
    root.querySelector('#mNavN').textContent = `${C.LEVELS[C.LEAF].length} vendedores`;
    nav.innerHTML = order.filter(n => !q || keep.has(n.id)).map(n => {
      const leaf = C.isLeaf(n.id), o = C.get(n.id, 'v'), r = leaf ? (o ? 1 : 0) : (o ? C.sumK(n.id, 'v').s / o : 0);
      return `<button class="nv lv${n.level}${cur.has(n.id) ? ' cur' : ''}${S.hl === n.id ? ' on' : ''}" data-f="${n.id}" style="--d:${n.level};--c:${n.level ? C.catOf(n.id) : 'var(--jv-brand)'}" title="${esc(n.name)}">${C.ring(r, 22, 12)}<span class="tx"><b>${esc(n.name)}</b><small>${C.money(o)}</small></span><span class="cd"></span></button>`;
    }).join('') || '<p class="dim" style="padding:8px 10px;font-size:12.5px">Nada encontrado.</p>';
  }
  const qIn = root.querySelector('#mQ'); qIn.oninput = () => { S.q = qIn.value; renderNav(); };

  /* ================= barra divisória (da opção C) ================= */
  function segs(id, k, fam) {
    const ch = C.kids(id), vf = c => fam ? C.getFam(c.id, fam, k) : C.get(c.id, k);
    const own = (fam ? C.getFam(id, fam, k) : C.get(id, k)) || 0, vs = ch.map(c => vf(c) || 0), sum = vs.reduce((a, b) => a + b, 0);
    return { ch, own, vs, sum, tot: Math.max(own, sum) || 1, rest: Math.max(0, own - sum) };
  }
  function bar(id, k, fam, o = {}) {
    const g = segs(id, k, fam), sm = o.sm;
    const fmt = v => fam || k === 'u' ? C.nf.format(v) + (sm ? '' : ' un.') : C.money(v);
    const sg = g.ch.map((c, i) => `<div class="sg" data-sg="${c.id}" style="width:${g.vs[i] / g.tot * 100}%;--c:${C.catOf(c.id)}" title="${esc(c.name)} · ${fmt(g.vs[i])} · ${shareTxt(g.vs[i], g.own)}">${sm ? `<b>${C.nf.format(g.vs[i])}</b>` : `<b>${esc(c.name)}</b><small>${fmt(g.vs[i])} · ${shareTxt(g.vs[i], g.own)}</small>`}</div>`).join('');
    const rest = `<div class="sg rest" data-sg="rest" style="width:${g.rest / g.tot * 100}%" title="Não distribuído: ${fmt(g.rest)}">${g.rest && !sm ? `<b>falta ${fmt(g.rest)}</b>` : ''}</div>`;
    let hs = '';
    if (o.drag && g.own) { let acc = 0; g.ch.forEach((c, i) => { acc += g.vs[i]; hs += `<button class="hd" data-h="${i}" style="left:${acc / g.tot * 100}%" role="separator" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(acc / g.tot * 100)}" aria-label="Divisa depois de ${esc(c.name)}"></button>`; }); }
    return `<div class="dv${sm ? ' sm' : ''}${g.sum > g.own && g.own ? ' over' : ''}" data-dv="${id}|${k}|${fam ? fam.key : ''}">${sg}${rest}${hs}</div>`;
  }

  /* ================= etapa 1: empresa ================= */
  const intro = (eb, h, p, right = '') => `<div class="ob-intro"><div><span class="eb">${eb}</span><h2>${h}</h2><p>${p}</p></div>${right}</div>`;
  const flowToggle = () => `<label class="chk" title="Ao mudar uma meta ou uma divisão, os níveis abaixo acompanham na mesma proporção"><input type="checkbox" data-flow${C.UI.flow ? ' checked' : ''}><span class="sw"></span>Níveis abaixo acompanham</label>`;
  function welcome() {
    if (C.UI.welcomed) return '';
    return `<div class="welcome box g"><span class="ic">${I.spark}</span><div><b>As três opções agora são uma tela só.</b>
      <ul><li><b>Mesa</b>: as etapas do assistente com a barra de arrastar do divisor. A estrutura fica sempre à esquerda.</li><li><b>Planilha</b>: no botão do topo, para digitar tudo numa grade ou colar do Excel.</li><li><span class="kbd">Ctrl</span> <span class="kbd">K</span>: ações rápidas, como ir para um vendedor ou distribuir tudo.</li></ul></div><button class="ib" data-closewel aria-label="Fechar aviso">${I.x}</button></div>`;
  }
  function empStep() {
    const fams = C.FAMS.map(f => {
      const open = S.empFam.has(f.key);
      const row = `<div class="frow"><button class="tog ib" data-ft="${f.key}" aria-expanded="${open}" aria-label="Modelos de ${esc(f.cat)}" style="transform:rotate(${open ? 90 : 0}deg);transition:transform .2s">${I.chev}</button><span class="nm">${esc(f.cat)} <span class="dim mono" style="font-weight:400;font-size:11.5px">${f.ms.length} modelo${f.ms.length > 1 ? 's' : ''}</span></span>
        <span class="share sbarx" style="--c:var(--jv-arc)"><span data-fbar="${f.key}" style="width:0%"></span></span>
        <input class="cell" data-id="emp" data-k="u" data-fam="${f.key}" data-ctx="emp" inputmode="numeric" value="${C.getFam('emp', f, 'u') != null ? C.nf.format(C.getFam('emp', f, 'u')) : ''}" aria-label="${esc(f.cat)} · unidades">
        <input class="cell" data-id="emp" data-k="v" data-fam="${f.key}" data-ctx="emp" inputmode="numeric" value="${C.getFam('emp', f, 'v') != null ? C.nf.format(C.getFam('emp', f, 'v')) : ''}" aria-label="${esc(f.cat)} · R$">
        <span class="pc" data-fpc="${f.key}"></span></div>`;
      const mods = open ? f.ms.map(m => `<div class="frow mrow"><span></span><span class="nm">${m.id}</span><span class="share sbarx" style="--c:var(--jv-violet)"><span data-mbar="${m.id}" style="width:0%"></span></span>
        <input class="cell" data-id="emp" data-k="u:${m.id}" data-ctx="emp" inputmode="numeric" value="${val('emp', 'u:' + m.id)}" aria-label="${m.id} · unidades">
        <input class="cell" data-id="emp" data-k="v:${m.id}" data-ctx="emp" inputmode="numeric" value="${val('emp', 'v:' + m.id)}" aria-label="${m.id} · R$"><span class="pc" data-mpc="${m.id}"></span></div>`).join('') : '';
      return row + mods;
    }).join('');
    return welcome() + intro('Etapa 1 · topo da cascata', 'Meta da empresa', 'Quanto a IRMEN vai vender em 2027, em valor e em unidades, e quanto disso é de cada família de equipamento. As próximas etapas levam esse total até cada vendedor.', `<div class="tbar2">${flowToggle()}</div>`) + `
    <div class="emp-top">
      <div class="box g bigin"><div class="h"><span class="lbl">Faturamento no ano</span><span class="dim" style="font-size:12px" data-empv></span></div><label class="fld"><span>R$</span><input class="cell" data-id="emp" data-k="v" data-ctx="big" inputmode="numeric" value="${val('emp', 'v')}" aria-label="Meta da empresa em R$"></label>
        <span class="lbl">Partir do realizado 2026 (fictício)</span><div class="chips">${[0, 5, 10, 15].map(x => `<button class="qchip" data-grow="${x}">+${x}%</button>`).join('')}</div></div>
      <div class="box g bigin"><div class="h"><span class="lbl">Máquinas no ano</span><span class="dim" style="font-size:12px" data-empu></span></div><label class="fld"><input class="cell" data-id="emp" data-k="u" data-ctx="big" inputmode="numeric" value="${val('emp', 'u')}" aria-label="Meta da empresa em unidades"><span style="padding:0 14px 0 0">un.</span></label>
        <div class="dim" style="font-size:12.5px">Preço médio: <b class="mono" data-avg style="color:var(--jv-fg)"></b></div></div>
      <div class="box oneshot"><span class="ic">${I.spark}</span><div><h3>Distribuir tudo de uma vez</h3><p>Leva a meta da empresa até cada vendedor, com os modelos, num clique. Depois é só ajustar arrastando ou digitando.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><div class="seg sm" role="group" aria-label="Método">${['team', 'equal'].map(m => `<button data-om="${m}" aria-pressed="${S.oneMode === m}">${MNAME[m]}</button>`).join('')}</div><button class="btn gbtn sm" id="mOneGo">Distribuir até os vendedores</button></div></div></div>
    </div>
    <div class="box"><div style="display:flex;align-items:center;gap:10px;padding:14px 16px 4px;flex-wrap:wrap"><h3 style="font-size:15px">Mix de equipamentos</h3><span class="dim" style="font-size:12.5px">Digite o total da família e ele se divide entre os modelos. Abra a família para ajustar modelo a modelo.</span></div>
      <div class="famtbl"><div class="frow hd"><span></span><span>Família</span><span>Participação no R$</span><span>Unidades</span><span>R$</span><span>% R$</span></div>${fams}</div>
      <div class="fitnote" data-fit></div></div>`;
  }

  /* ================= etapas 2 a 5: cartões de divisão ================= */
  function guess(id) {
    const ch = C.kids(id), v = ch.map(c => C.get(c.id, 'v')), own = C.get(id, 'v');
    if (v.every(x => x == null)) return C.NODES[id].level < 3 ? 'team' : 'equal';
    if (own == null) return 'manual';
    const eq = C.apportion(own, ch.map(() => 1), C.unitOf('v', own)), tm = C.apportion(own, ch.map(c => c.team), C.unitOf('v', own));
    if (v.every((x, i) => x === eq[i])) return 'equal'; if (C.NODES[id].level < 3 && v.every((x, i) => x === tm[i])) return 'team'; return 'manual';
  }
  const method = id => S.method[id] || guess(id);
  function splitStep(s) {
    const ps = C.LEVELS[s - 1], many = ps.filter(p => C.kids(p.id).length > 1).length, W = C.LVP[s].toLowerCase(), art = s === 4 ? 'os' : 'as';
    const right = `<div class="tbar2">${many > 1 ? `<div class="applyall"><span class="lbl">Em todas as ${many}</span><button class="btn sm" data-all="equal">Igual</button>${s < 4 ? '<button class="btn sm" data-all="team">Pela equipe</button>' : ''}<button class="btn sm" data-all="gap">Completar</button></div>` : ''}${flowToggle()}</div>`;
    const lead = s === 4 ? 'A base da cascata: cada vendedor recebe a sua parte da filial, em valor, unidades e modelos.' : `Cada ${C.LV[s - 1].toLowerCase()} leva a sua meta para ${art} ${W} abaixo.`;
    return intro(`Etapa ${s + 1} · ${C.LV[s - 1].toLowerCase()} para ${W}`, `Divida entre ${art} ${W}`, `${lead} Arraste as divisórias, escolha um método ou digite valor, unidades ou percentual.`, right)
      + `<div class="cards stagger">${ps.map((p, i) => card(p, i)).join('')}</div>`;
  }
  function card(p, i) {
    const id = p.id, ch = C.kids(id), own = C.get(id, 'v'), ownU = C.get(id, 'u'), hs = has(id), m = method(id), par = C.PARENT[id];
    const lead = `${C.LEADS[id] ? esc(C.LEADS[id]) + ' · ' : ''}${p.level < 3 ? `${p.team} vendedor${p.team > 1 ? 'es' : ''} · ` : ''}${ch.length} ${C.childWord(p, ch.length > 1)}`;
    const head = `<div class="sh" data-cov="${id}">
      <div class="rwrap" data-cring="${id}">${C.ring(0, 58, 9)}<div class="c"><b data-cpct="${id}" style="font-size:13px">—</b></div></div>
      <div class="nmb"><span class="tag" style="--lc:${p.level ? C.catOf(id) : 'var(--jv-brand)'}">${C.LV[p.level]}</span><h3>${esc(p.name)}</h3><span class="dim" style="font-size:12px">${lead}</span></div>
      <button class="tot" data-up="${id}" title="Meta definida ${par ? 'na etapa anterior' : 'na etapa 1'}: clique para ajustar"><span class="lbl">Meta</span><b>${C.money(own)}</b><small>${C.units(ownU)}</small></button>
      ${ch.length > 1 ? `<div class="seg sm mseg" data-mseg="${id}" role="group" aria-label="Método de divisão">${['equal', 'team', 'manual'].filter(x => x !== 'team' || p.level < 3).map(x => `<button data-m="${x}" aria-pressed="${m === x}"${hs ? '' : ' disabled'}>${MNAME[x]}</button>`).join('')}</div>
      <button class="btn sm" data-cmenu="${id}" aria-haspopup="menu" aria-expanded="false"${hs ? '' : ' disabled'}>${sv(I.copy, 14)}Copiar 100%</button>` : ''}</div>`;
    const wrap = inner => `<article class="box scard" data-card="${id}" style="--i:${i}">${head}${inner}</article>`;
    if (!hs) return wrap(`<div class="note" style="margin:12px 16px">Sem meta para dividir aqui. Defina a meta de ${esc(p.name)} na etapa anterior.</div>`);
    if (ch.length === 1) {
      const c = ch[0], same = C.KEYS.every(k => C.get(c.id, k) === C.get(id, k));
      return wrap(`<div class="copy100"><span class="dot" style="--c:${C.catOf(c.id)}"></span><div style="display:flex;flex-direction:column"><span class="tag">${C.LV[c.level]}</span><button class="lnk" data-drill="${c.id}">${esc(c.name)}</button></div><span class="arrow"></span>
        <span class="mono" style="flex:1">${C.money(C.get(c.id, 'v'))} · ${C.units(C.get(c.id, 'u'))}</span>${same ? `<span class="ok" style="display:flex;gap:6px;align-items:center">${sv(I.check)}Recebe 100%, com os modelos</span>` : `<button class="btn gbtn sm" data-copy="${id}:${c.id}">${sv(I.copy, 15)}Copiar 100% para ${esc(c.name)}</button>`}</div>`);
    }
    const lk = isLinked(id), eq = S.eqOpen.has(id);
    return wrap(`<div class="dvwrap"><div class="lbl dvl">Valor · arraste as divisórias (ou use as setas do teclado)</div>${bar(id, 'v', null, { drag: true })}<div class="dvscale"><span>R$ 0</span><span>${C.money(own)}</span></div>
        <div class="ubar"><span class="lbl">Unidades<small>${lk ? 'seguem a divisão do valor' : 'arraste para ajustar'}</small></span>${bar(id, 'u', null, { sm: true, drag: !lk })}</div></div>
      <div class="crows"><div class="crow hd"><span>${C.LV[p.level + 1]}</span><span>Valor</span><span>Unidades</span><span>Parte</span><span></span></div>${ch.map(c => row(c, id)).join('')}</div>
      <div class="sfoot"><div class="sum" data-foot="${id}"></div>
        <label class="chk" title="Quando ligado, unidades e modelos de cada um acompanham o valor"><input type="checkbox" data-link="${id}"${lk ? ' checked' : ''}><span class="sw"></span>Unidades e modelos seguem o R$</label>
        <button class="btn sm" data-eq="${id}" aria-expanded="${eq}">${sv(eq ? I.x : I.down, 13)}${eq ? 'Fechar equipamentos' : 'Equipamentos por família'}</button></div>
      ${eq ? eqSec(p) : ''}`);
  }
  function row(c, pid) {
    const leaf = C.isLeaf(c.id), open = S.rowOpen.has(c.id);
    const sub = leaf ? 'Vendedor' : `${C.LEADS[c.id] ? esc(C.LEADS[c.id]) + ' · ' : ''}${c.team} vendedor${c.team > 1 ? 'es' : ''}`;
    return `<div class="crow${open ? ' open' : ''}${S.hl === c.id ? ' hl' : ''}" data-row="${c.id}"><div class="who"><span class="dot" style="--c:${C.catOf(c.id)}"></span><div><button class="lnk" data-drill="${c.id}" title="${leaf ? 'Modelos de' : 'Abrir'} ${esc(c.name)}">${esc(c.name)}</button><small>${sub}</small></div></div>
      <label class="fld"><span>R$</span><input class="cell" data-id="${c.id}" data-k="v" data-ctx="row" data-p="${pid}" inputmode="numeric" value="${val(c.id, 'v')}" aria-label="${esc(c.name)} · R$"></label>
      <label class="fld"><input class="cell" data-id="${c.id}" data-k="u" data-ctx="row" data-p="${pid}" inputmode="numeric" value="${val(c.id, 'u')}" aria-label="${esc(c.name)} · unidades"><span style="padding:0 10px 0 0">un.</span></label>
      <label class="fld pctf"><input class="cell" data-pct="${c.id}" data-p="${pid}" inputmode="decimal" aria-label="Percentual de ${esc(c.name)}"><span style="padding:0 10px 0 0">%</span></label>
      <button class="ib drill" data-drill="${c.id}" aria-label="${leaf ? 'Modelos de' : 'Abrir'} ${esc(c.name)}"${leaf ? ` aria-expanded="${open}"` : ''}>${leaf ? I.down : I.chev}</button>
      ${leaf && open ? leafModels(c, pid) : ''}</div>`;
  }
  function leafModels(c, pid) {
    return `<div class="lmods"><div class="lmh"><span class="lbl">Modelos de ${esc(c.name)}</span><span class="dim" style="font-size:12px">Ao mudar um modelo, os outros dela e os colegas se ajustam para fechar a filial.</span><span class="sp"></span><span data-lsum="${c.id}" style="font-size:12.5px"></span></div><div class="mlist">${C.FAMS.map(f => `<div class="box mfam"><h4>${esc(f.cat)}<span class="mono dim" style="font-weight:400" data-lf="${c.id}:${f.key}"></span></h4>${f.ms.map(m => `<div class="mrow2"><span>${m.id}</span><input class="cell" data-id="${c.id}" data-k="u:${m.id}" data-ctx="leaf" data-p="${pid}" inputmode="numeric" value="${val(c.id, 'u:' + m.id)}" aria-label="${esc(c.name)} · ${m.id} · unidades"><input class="cell" data-id="${c.id}" data-k="v:${m.id}" data-ctx="leaf" data-p="${pid}" inputmode="numeric" value="${val(c.id, 'v:' + m.id)}" aria-label="${esc(c.name)} · ${m.id} · R$"></div>`).join('')}</div>`).join('')}</div></div>`;
  }
  function eqSec(p) {
    const id = p.id, ch = C.kids(id);
    const rows = C.FAMS.map(f => {
      const key = id + ':' + f.key, cu = S.custom.has(key), pu = C.getFam(id, f, 'u'), pv = C.getFam(id, f, 'v'), open = S.famOpen.has(key);
      if (pu == null) return '';
      return `<div class="fl"><span class="fn">${esc(f.cat)}<small>${C.money(pv)}</small></span><span class="fv">${C.nf.format(pu)} un.</span>${bar(id, 'u', f, { sm: true, drag: cu })}
        <span class="flact"><span class="badge${cu ? ' cu' : ''}">${cu ? 'personalizada' : 'segue a divisão'}</span><button class="btn sm" data-cu="${key}">${cu ? 'Seguir a divisão' : 'Personalizar'}</button>${cu ? `<button class="ib" data-fo="${key}" aria-expanded="${open}" title="Modelo a modelo">${I.down}</button>` : ''}</span>
        ${cu && open ? `<div class="flx"><table><thead><tr><th></th>${f.ms.map(m => `<th>${m.id}</th>`).join('')}</tr></thead><tbody>${ch.map(c => `<tr><td><span style="display:inline-flex;gap:6px;align-items:center"><span class="dot" style="--c:${C.catOf(c.id)};width:8px;height:8px"></span>${esc(c.name)}</span></td>${f.ms.map(m => `<td><input class="cell" data-id="${c.id}" data-k="u:${m.id}" data-ctx="flx" data-p="${id}" inputmode="numeric" value="${val(c.id, 'u:' + m.id)}" aria-label="${esc(c.name)} · ${m.id}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}</div>`;
    }).join('');
    return `<div class="eqsec"><div class="shd"><h3>Equipamentos por família</h3><span class="dim" style="font-size:12.5px">Cada família segue a divisão do valor. Personalize uma família para dividir diferente, por exemplo quando uma unidade vende mais escavadeiras.</span></div>${rows || '<div class="note">Sem mix de equipamentos nesta unidade.</div>'}</div>`;
  }

  /* ================= etapa 6: revisão ================= */
  function reviewStep() {
    const top = C.get('emp', 'v') || 0, P = C.pendings();
    let colTot = top; const sz = x => { const h = colTot ? x / colTot * ICEH : 0; return h >= 40 ? '' : h >= 20 ? ' one' : ' tiny'; };
    const blk = (n, i) => { const v = C.get(n.id, 'v') || 0; return `<button class="blk${sz(v)}" data-ice="${n.id}" style="flex:${v} 1 0;--c:${n.level ? C.catOf(n.id) : 'var(--jv-brand)'};--i:${i}" title="${esc(n.name)} · ${C.money(v)} · ${C.pct1(top ? v / top : 0)}"><b>${esc(n.name)}</b><small>${C.money(v)} · ${C.pct1(top ? v / top : 0)}</small></button>`; };
    const gapB = (g, i, who) => `<div class="blk gap${sz(g)}" style="flex:${g} 1 0;--i:${i}" title="Ainda não distribuído${who ? ' em ' + esc(who) : ''}"><small>falta ${C.money(g)}</small></div>`;
    let items = top ? [{ n: C.ORG }] : []; const cols = [];
    for (let l = 0; l <= 4; l++) {
      let i = 0; colTot = Math.max(top, items.reduce((a, it) => a + (it.n ? C.get(it.n.id, 'v') || 0 : it.g), 0));
      cols.push(`<div class="col"><span class="ch">${C.LVP[l]}</span><div class="stack">${items.map(it => it.n ? blk(it.n, i++) : gapB(it.g, i++, it.who)).join('') || '<div class="blk gap" style="flex:1"><small>sem meta</small></div>'}</div></div>`);
      if (l === 4) break;
      const nx = [];
      items.forEach(it => { if (!it.n) { nx.push(it); return; } const v = C.get(it.n.id, 'v') || 0; let s = 0; C.kids(it.n.id).forEach(c => { const cv = C.get(c.id, 'v') || 0; if (cv) { nx.push({ n: c }); s += cv; } }); if (v - s > 0) nx.push({ g: v - s, who: it.n.name }); });
      items = nx;
    }
    const vend = C.LEVELS[C.LEAF].filter(n => C.get(n.id, 'v') != null).length;
    return intro('Etapa 6 · conferência', 'Revisão da cascata', 'Cada coluna é um nível e a altura de cada bloco é a fatia do faturamento. Faixas listradas mostram o que ainda não desceu. Clique num bloco para ajustar.')
      + `<div class="box g"><div class="ice">${cols.join('')}</div></div>
      <div class="kpis"><div class="kpi"><small>Meta da empresa</small><b>${C.money(top || null)}</b></div><div class="kpi" style="--c:var(--jv-good)"><small>Vendedores com meta</small><b>${vend}/${C.LEVELS[C.LEAF].length}</b></div><div class="kpi" style="--c:var(--jv-violet)"><small>R$ até a base</small><b>${C.pct(top ? C.levelSum(C.LEAF, 'v').s / top : 0)}</b></div><div class="kpi" style="--c:var(--jv-warn)"><small>Pendências</small><b>${P.length}</b></div></div>
      ${P.length ? `<div class="box" style="padding:6px 0"><ul class="plist" style="border:0">${P.map(p => `<li><span style="flex:1"><b>${esc(C.NODES[p.id].name)}</b><br><span style="font-size:12.5px">${['v', 'u'].filter(k => p.ks.includes(k)).map(k => C.gapTxt(p.id, k)).join(' · ') || '<span class="wa">modelos em aberto</span>'}</span></span><button class="btn sm" data-fix="${p.id}">Ajustar</button></li>`).join('')}</ul></div>` : `<div class="note"><span class="ok">${sv(I.check)}</span>Tudo fechado: cada nível soma exatamente a meta do nível de cima, em valor, unidades e modelos.</div>`}`;
  }

  /* ================= desenho e atualização ================= */
  let lastStep = S.step;
  function render(full, src) {
    if (!full && src && (src.matches || src.drag)) { refresh(); return; }
    const dir = S.step === lastStep ? '' : S.step > lastStep ? 'enter-r' : 'enter-l'; lastStep = S.step;
    C.keepFocus(() => { body.innerHTML = S.step === 0 ? empStep() : S.step === 5 ? reviewStep() : splitStep(S.step); });
    if (dir) { body.classList.remove('enter-r', 'enter-l'); void body.offsetWidth; body.classList.add(dir); }
    renderNav(); renderBar(); refresh();
    if (src && src.flash) C.flashChanged(body, src.flash);
  }
  function renderBar() {
    root.querySelector('#mPrev').disabled = S.step === 0;
    root.querySelector('#mNext').innerHTML = S.step === 5 ? `${sv(I.check)}Confirmar metas` : `Próximo: ${STEPS[S.step + 1]}${sv(I.chev)}`;
    const P = C.pendings().length;
    root.querySelector('#mMid').innerHTML = `Etapa ${S.step + 1} de 6 · ${STEPS[S.step]}${P ? ` · <span class="wa">${P} pendência${P > 1 ? 's' : ''}</span>` : ' · <span class="ok">tudo fechado</span>'}`;
    api.setTrailOn(S.step);
  }
  function refresh() {
    const act = document.activeElement;
    body.querySelectorAll('input.cell[data-id][data-k]').forEach(el => { if (el === act) return; const { id, k, fam } = el.dataset; const v = fam ? C.getFam(id, C.FAMS.find(f => f.key === fam), k) : C.get(id, k); el.value = v != null ? C.nf.format(v) : ''; });
    body.querySelectorAll('input[data-pct]').forEach(el => { if (el === act) return; const v = C.get(el.dataset.pct, 'v'), o = C.get(el.dataset.p, 'v'); el.value = v != null && o ? nf1.format(Math.round(v / o * 1000) / 10) : ''; });
    if (S.step === 0) {
      const v = C.get('emp', 'v'), u = C.get('emp', 'u'), tv = C.modelTotal('emp', 'v'), tu = C.modelTotal('emp', 'u');
      const a = body.querySelector('[data-avg]'); if (a) a.textContent = v && u ? C.money(Math.round(v / u)) + ' por máquina' : '—';
      const e1 = body.querySelector('[data-empv]'); if (e1) e1.textContent = v ? C.money(v) : '';
      const e2 = body.querySelector('[data-empu]'); if (e2) e2.textContent = u ? C.units(u) : '';
      C.FAMS.forEach(f => { const fv = C.getFam('emp', f, 'v') || 0, r = tv ? fv / tv : 0; const b = body.querySelector(`[data-fbar="${f.key}"]`); if (b) b.style.width = r * 100 + '%'; const pc = body.querySelector(`[data-fpc="${f.key}"]`); if (pc) pc.textContent = C.pct1(r); });
      C.MODELS.forEach(m => { const mv = C.get('emp', 'v:' + m.id) || 0, r = tv ? mv / tv : 0; const b = body.querySelector(`[data-mbar="${m.id}"]`); if (b) b.style.width = r * 100 + '%'; const pc = body.querySelector(`[data-mpc="${m.id}"]`); if (pc) pc.textContent = C.pct1(r); });
      const fit = body.querySelector('[data-fit]');
      if (fit) fit.innerHTML = tv == null && tu == null ? '<span class="dim">Sem mix de equipamentos. Digite as famílias ou use um ponto de partida.</span>' : tv === v && tu === u ? `<span class="ok" style="display:inline-flex;gap:6px;align-items:center">${sv(I.check, 15)}Famílias somam exatamente a meta: ${C.units(tu)} e ${C.money(tv)}.</span>` :
        `<span class="wa">Soma das famílias: ${C.units(tu || 0)} e ${C.money(tv || 0)}, diferente da meta.</span><span class="sp"></span><button class="btn sm" data-fitm>Ajustar famílias à meta</button><button class="btn sm" data-fitt>Usar a soma como meta</button>`;
    }
    if (S.step >= 1 && S.step <= 4) C.LEVELS[S.step - 1].forEach(p => {
      const id = p.id, own = C.get(id, 'v'), ownU = C.get(id, 'u'), ch = C.kids(id);
      const cov = own ? C.sumK(id, 'v').s / own : 0, rg = body.querySelector(`[data-cring="${id}"]`);
      if (rg) { rg.querySelector('svg').outerHTML = C.ring(cov, 58, 9); rg.querySelector('[data-cpct]').textContent = own ? C.pct(cov) : '—'; }
      body.querySelectorAll(`.dv[data-dv^="${id}|"]`).forEach(updBar);
      const f = body.querySelector(`[data-foot="${id}"]`);
      if (f) {
        const sv_ = C.sumK(id, 'v').s, su = C.sumK(id, 'u').s, gv = (own || 0) - sv_, gu = (ownU || 0) - su;
        const t = (g, k) => g === 0 ? `<span class="ok">fechado</span>` : g > 0 ? `<span class="wa">falta ${C.fmtK(k, g)}</span>` : `<span class="cr">excede ${C.fmtK(k, -g)}</span>`;
        f.innerHTML = `<span>Valor <b>${C.money(sv_)}</b> de ${C.money(own)} · ${own != null ? t(gv, 'v') : ''}</span><span>Unidades <b>${C.nf.format(su)}</b> de ${C.nf.format(ownU || 0)} · ${ownU != null ? t(gu, 'u') : ''}</span>${(gv > 0 || gu > 0) && ch.length > 1 ? `<button class="btn sm" data-gap="${id}">Completar o que falta</button>` : ''}`;
      }
      ch.forEach(c => { if (!S.rowOpen.has(c.id)) return; const ls = body.querySelector(`[data-lsum="${c.id}"]`); if (ls) { const mu = C.modelTotal(c.id, 'u'), mv = C.modelTotal(c.id, 'v'), ou = C.get(c.id, 'u'), ov = C.get(c.id, 'v'); ls.innerHTML = mu == null ? '<span class="dim">sem modelos</span>' : `Soma: <b class="mono">${C.units(mu)} · ${C.money(mv)}</b> ${mu === ou && mv === ov ? '<span class="ok">fecha a meta do vendedor</span>' : `<span class="wa">diferente da meta</span> <button class="btn sm" data-lfit="${c.id}">Ajustar modelos à meta</button>`}`; } C.FAMS.forEach(fm => { const el = body.querySelector(`[data-lf="${c.id}:${fm.key}"]`); if (el) { const x = C.getFam(c.id, fm, 'u'); el.textContent = x != null ? C.nf.format(x) + ' un.' : ''; } }); });
    });
    nav.querySelectorAll('.nv').forEach(b => { const x = b.dataset.f, o = C.get(x, 'v'), lf = C.isLeaf(x), r = lf ? (o ? 1 : 0) : (o ? C.sumK(x, 'v').s / o : 0); b.querySelector('small').textContent = C.money(o); b.querySelector('svg').outerHTML = C.ring(r, 22, 12); });
    renderBar();
  }
  function updBar(dv) {
    const [pid, k, fk] = dv.dataset.dv.split('|'), fam = fk ? C.FAMS.find(f => f.key === fk) : null, g = segs(pid, k, fam), sm = dv.classList.contains('sm');
    const fmt = v => fam || k === 'u' ? C.nf.format(v) + (sm ? '' : ' un.') : C.money(v);
    g.ch.forEach((c, i) => { const s = dv.querySelector(`[data-sg="${c.id}"]`); if (!s) return; s.style.width = g.vs[i] / g.tot * 100 + '%'; s.title = `${c.name} · ${fmt(g.vs[i])} · ${shareTxt(g.vs[i], g.own)}`; if (sm) s.innerHTML = `<b>${C.nf.format(g.vs[i])}</b>`; else { const x = s.querySelector('small'); if (x) x.textContent = `${fmt(g.vs[i])} · ${shareTxt(g.vs[i], g.own)}`; } });
    const r = dv.querySelector('[data-sg="rest"]'); if (r) { r.style.width = g.rest / g.tot * 100 + '%'; r.innerHTML = g.rest && !sm ? `<b>falta ${fmt(g.rest)}</b>` : ''; }
    let acc = 0; g.ch.forEach((c, i) => { acc += g.vs[i]; const h = dv.querySelector(`[data-h="${i}"]`); if (h) { h.style.left = acc / g.tot * 100 + '%'; h.setAttribute('aria-valuenow', Math.round(acc / g.tot * 100)); h.setAttribute('aria-valuetext', `${c.name}: ${shareTxt(g.vs[i], g.own)}`); } });
    dv.classList.toggle('over', g.sum > g.own && !!g.own);
  }

  /* ================= regras: unidades e modelos acompanham ================= */
  function follow(id) {
    const own = C.get(id, 'v'), ownU = C.get(id, 'u'), ch = C.kids(id);
    if (ownU != null && own) {
      const withV = ch.filter(c => C.get(c.id, 'v') != null), s = withV.reduce((a, c) => a + C.get(c.id, 'v'), 0);
      const us = C.apportion(Math.round(ownU * Math.min(1, s / own)), withV.map(c => C.get(c.id, 'v')), 1);
      withV.forEach((c, i) => C.put(c.id, 'u', us[i])); ch.filter(c => !withV.includes(c)).forEach(c => C.put(c.id, 'u', null));
    }
    C.followModels(id, customFams(id));
  }
  function setFamFollow(id, f) {
    const ch = C.kids(id), pv = C.getFam(id, f, 'v'), pu = C.getFam(id, f, 'u') || 0; if (pv == null) return;
    const us = ch.map(c => C.getFam(c.id, f, 'u') || 0), su = us.reduce((a, b) => a + b, 0);
    C.famRows(id, f, 'v', C.apportion(Math.round(pv * (pu ? Math.min(1, su / pu) : 0) / 1000) * 1000, us, 1000));
  }
  const totalsFromModels = id => C.kids(id).forEach(c => { if (C.modelTotal(c.id, 'u') != null) { C.put(c.id, 'u', C.modelTotal(c.id, 'u')); C.put(c.id, 'v', C.modelTotal(c.id, 'v')); } });
  const kidsFromSnap = pid => C.kids(pid).forEach(c => C.rescaleFromSnap(c.id));
  function markManual(pid) { S.method[pid] = 'manual'; const sg = body.querySelector(`[data-mseg="${pid}"]`); if (sg) sg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === 'manual'))); }

  /* ================= arrastar divisórias ================= */
  let drag = null;
  function setBoundary(d, v) {
    const { g, i, pid, k, fam } = d, L = g.ch[i], R = g.ch[i + 1], unit = k === 'v' && !fam ? (g.own >= 1e8 ? 100000 : 10000) : 1;
    const pair = g.vs[i] + (R ? g.vs[i + 1] : g.rest);
    const nl = Math.min(pair, Math.round(Math.max(0, Math.min(pair, v - d.before)) / unit) * unit);
    C.flowBelow(pid, () => {
      if (fam) { C.famRows(pid, fam, k, g.ch.map((c, j) => j === i ? nl : R && j === i + 1 ? pair - nl : g.vs[j])); setFamFollow(pid, fam); totalsFromModels(pid); }
      else { C.put(L.id, k, nl); if (R) C.put(R.id, k, pair - nl); if (k === 'v' && isLinked(pid)) follow(pid); else C.followModels(pid, customFams(pid)); }
    });
    if (!fam) markManual(pid);
    d.g = segs(pid, k, fam);
    if (d.tip) { d.tip.style.left = (d.before + nl) / d.g.tot * 100 + '%'; d.tip.textContent = `${L.name.split(' ').slice(-1)[0]} ${shareTxt(nl, g.own)}${R ? ` · ${R.name.split(' ').slice(-1)[0]} ${shareTxt(pair - nl, g.own)}` : ''}`; }
    C.changed(false, { drag: true });
  }
  const ctxOf = dv => { const [pid, k, fk] = dv.dataset.dv.split('|'); return { pid, k, fam: fk ? C.FAMS.find(f => f.key === fk) : null }; };
  body.addEventListener('pointerdown', e => {
    const h = e.target.closest('.hd'); if (!h) return; e.preventDefault();
    const dv = h.closest('.dv'), { pid, k, fam } = ctxOf(dv), i = +h.dataset.h, g = segs(pid, k, fam); if (!g.own) return;
    C.snapshot(); drag = { dv, h, pid, k, fam, i, g, rect: dv.getBoundingClientRect(), before: g.vs.slice(0, i).reduce((a, b) => a + b, 0) };
    dv.classList.add('dragging'); h.classList.add('act'); try { h.setPointerCapture(e.pointerId); } catch (x) { }
    const tip = document.createElement('div'); tip.className = 'dvtip'; dv.appendChild(tip); drag.tip = tip;
  });
  body.addEventListener('pointermove', e => { if (!drag) return; const x = Math.max(0, Math.min(drag.rect.width, e.clientX - drag.rect.left)); setBoundary(drag, x / drag.rect.width * drag.g.tot); });
  const endDrag = () => { if (!drag) return; const d = drag; drag = null; d.dv.classList.remove('dragging'); d.h.classList.remove('act'); d.tip && d.tip.remove(); C.say('Divisão ajustada.'); C.changed(true); setTimeout(() => { const h = body.querySelector(`.dv[data-dv="${d.dv.dataset.dv}"] [data-h="${d.i}"]`); if (h && document.activeElement === document.body) h.focus({ preventScroll: true }); }, 0); };
  body.addEventListener('pointerup', endDrag); body.addEventListener('pointercancel', endDrag);
  body.addEventListener('keydown', e => {
    const h = e.target.closest('.hd'); if (!h || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault();
    const dv = h.closest('.dv'), { pid, k, fam } = ctxOf(dv), g = segs(pid, k, fam), i = +h.dataset.h;
    C.snapshot(); const d = { g, i, pid, k, fam, before: g.vs.slice(0, i).reduce((a, b) => a + b, 0) };
    setBoundary(d, d.before + g.vs[i] + g.own * (e.shiftKey ? 0.05 : 0.01) * (e.key === 'ArrowLeft' ? -1 : 1)); C.changed(true);
    const nh = body.querySelector(`.dv[data-dv="${dv.dataset.dv}"] [data-h="${i}"]`); if (nh) nh.focus({ preventScroll: true });
  });

  /* ================= navegação ================= */
  function goStep(s, then) {
    s = Math.max(0, Math.min(5, s)); const moved = s !== S.step; S.step = s; render(true);
    if (moved && !then) scrollTo({ top: 0, behavior: 'smooth' });
    if (then) requestAnimationFrame(then);
  }
  function flash(el) { if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.animate([{ boxShadow: '0 0 0 3px var(--jv-arc), 0 0 30px var(--jv-arc-soft)' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 1600, easing: 'ease-out' }); }
  function gotoId(id, opt = {}) {
    const n = C.NODES[id]; if (!n) return; S.hl = id;
    if (n.level === 0 && !opt.asChild) return goStep(0);
    if (C.isLeaf(id) || opt.asChild) { const p = C.PARENT[id]; if (C.isLeaf(id) && opt.models !== false) S.rowOpen.add(id); goStep(n.level, () => flash(body.querySelector(`[data-row="${id}"]`) || body.querySelector(`[data-card="${p}"]`))); return; }
    goStep(n.level + 1, () => flash(body.querySelector(`[data-card="${id}"]`)));
  }
  root.querySelector('#mPrev').onclick = () => goStep(S.step - 1);
  root.querySelector('#mNext').onclick = () => S.step === 5 ? C.openReview() : goStep(S.step + 1);
  nav.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) gotoId(b.dataset.f); });

  /* ================= ações ================= */
  function applyMethod(id, m) {
    S.method[id] = m;
    if (m === 'manual') { render(true); return; }
    C.act(`${C.NODES[id].name}: ${MNAME[m].toLowerCase()}.`, () => { C.flowBelow(id, () => C.distribute(id, C.KEYS, m)); customFams(id).forEach(f => S.custom.delete(id + ':' + f.key)); });
  }
  body.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (t.closest('[data-mseg]') && d.m) return applyMethod(t.closest('[data-mseg]').dataset.mseg, d.m);
    if (d.copy) { const [p, c] = d.copy.split(':'); return C.act(`100% de ${C.NODES[p].name} em ${C.NODES[c].name}.`, () => C.flowBelow(p, () => C.copyAll(p, c))); }
    if (d.cmenu) { const id = d.cmenu; return api.menu(t, [{ head: 'Copiar 100% para uma só (fatura por ela)' }, ...C.kids(id).map(c => ({ label: c.name, sub: `Recebe ${C.money(C.get(id, 'v'))} e ${C.units(C.get(id, 'u'))}`, fn: () => { S.method[id] = 'manual'; C.act(`100% de ${C.NODES[id].name} em ${c.name}.`, () => C.flowBelow(id, () => C.copyAll(id, c.id))); } }))]); }
    if (d.gap) return C.act(`${C.NODES[d.gap].name}: o que faltava foi distribuído.`, () => C.flowBelow(d.gap, () => { ['v', 'u'].forEach(k => C.fillGap(d.gap, k, 'team')); C.modelsInto(d.gap, 'value', true); }));
    if (d.all) { const ps = C.LEVELS[S.step - 1].filter(p => C.kids(p.id).length > 1 && has(p.id)); return C.act(d.all === 'gap' ? 'Diferenças distribuídas em todas.' : `Todas divididas: ${MNAME[d.all].toLowerCase()}.`, () => ps.forEach(p => C.flowBelow(p.id, () => { if (d.all === 'gap') { ['v', 'u'].forEach(k => C.fillGap(p.id, k, 'team')); C.modelsInto(p.id, 'value', true); } else { S.method[p.id] = d.all; C.distribute(p.id, C.KEYS, d.all); } }))); }
    if (d.eq) { S.eqOpen.has(d.eq) ? S.eqOpen.delete(d.eq) : S.eqOpen.add(d.eq); return render(true); }
    if (d.cu) { const [id, fk] = d.cu.split(':'), f = C.FAMS.find(x => x.key === fk); if (S.custom.has(d.cu)) { S.custom.delete(d.cu); C.act(`${f.cat} volta a seguir a divisão.`, () => C.flowBelow(id, () => C.followModels(id, customFams(id)))); } else { S.custom.add(d.cu); S.famOpen.add(d.cu); render(true); } return; }
    if (d.fo) { S.famOpen.has(d.fo) ? S.famOpen.delete(d.fo) : S.famOpen.add(d.fo); return render(true); }
    if (d.drill) { const id = d.drill; if (C.isLeaf(id)) { S.rowOpen.has(id) ? S.rowOpen.delete(id) : S.rowOpen.add(id); return render(true); } return gotoId(id); }
    if (d.up) { const id = d.up; return C.NODES[id].level === 0 ? goStep(0) : gotoId(id, { asChild: true }); }
    if (d.lfit != null && d.lfit) return C.act('Modelos ajustados à meta do vendedor.', () => { C.fitModelsTo(d.lfit, 'u'); C.fitModelsTo(d.lfit, 'v'); C.balanceModels(C.PARENT[d.lfit], [d.lfit]); });
    if (d.ice) return gotoId(d.ice, { asChild: C.NODES[d.ice].level > 0, models: false });
    if (d.fix) return gotoId(d.fix);
    if (d.ft) { S.empFam.has(d.ft) ? S.empFam.delete(d.ft) : S.empFam.add(d.ft); return render(true); }
    if (d.grow != null) return C.act(`Meta da empresa: realizado 2026 + ${d.grow}%. Níveis abaixo zerados.`, () => C.topOnly(1 + d.grow / 100));
    if (t.hasAttribute('data-fitm')) return C.act('Famílias ajustadas à meta.', () => { C.fitModelsTo('emp', 'u'); C.fitModelsTo('emp', 'v'); });
    if (t.hasAttribute('data-fitt')) return C.act('Meta = soma das famílias.', () => { C.put('emp', 'u', C.modelTotal('emp', 'u')); C.put('emp', 'v', C.modelTotal('emp', 'v')); });
    if (d.om) { S.oneMode = d.om; t.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === t))); return; }
    if (t.id === 'mOneGo') { S.method = {}; C.act(`Cascata completa: ${MNAME[S.oneMode].toLowerCase()}, até os vendedores.`, () => C.cascade('emp', S.oneMode)); return goStep(5); }
    if (t.hasAttribute('data-closewel')) { C.UI.welcomed = true; C.save(); const w = body.querySelector('.welcome'); if (w) w.remove(); }
  });
  // percentual digitado: vira valor; unidades e modelos acompanham
  let pctSnap = false;
  body.addEventListener('focusin', e => { if (e.target.matches('input[data-pct]')) { pctSnap = false; setTimeout(() => { try { e.target.select(); } catch (x) { } }, 0); } });
  body.addEventListener('input', e => {
    const t = e.target;
    if (t.matches('input[data-pct]')) {
      const pid = t.dataset.p, cid = t.dataset.pct, own = C.get(pid, 'v'); if (!own) return;
      const x = parseFloat(String(t.value).replace(/[^\d,.]/g, '').replace(',', '.')); if (!pctSnap) { C.snapshot(); pctSnap = true; }
      C.put(cid, 'v', isNaN(x) ? null : Math.round(own * Math.min(1000, x) / 100 / 1000) * 1000); markManual(pid); C.changed(false, t); return;
    }
    if (t.matches('input.cell[data-ctx="row"]')) markManual(t.dataset.p);
  });
  body.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-flow]')) { C.UI.flow = t.checked; C.save(); C.toast(C.UI.flow ? 'Ao mudar uma meta, os níveis abaixo acompanham.' : 'Os níveis abaixo ficam como estão quando uma meta muda.'); return; }
    if (t.matches('[data-link]')) { const id = t.dataset.link; S.linked[id] = t.checked; if (t.checked) C.act('Unidades e modelos seguem o R$.', () => C.flowBelow(id, () => follow(id))); else render(true); return; }
    if (t.matches('input[data-pct]') || t.matches('input.cell[data-ctx="row"][data-k="v"]')) { const pid = t.dataset.p, cid = t.dataset.pct || t.dataset.id; if (isLinked(pid)) follow(pid); else C.followModels(pid, customFams(pid)); kidsFromSnap(pid); pctSnap = false; C.changed(true); return; }
    if (t.matches('input.cell[data-ctx="row"][data-k="u"]')) { const pid = t.dataset.p; C.followModels(pid, customFams(pid)); kidsFromSnap(pid); C.changed(true); return; }
    if (t.matches('input.cell[data-ctx="big"]') || t.matches('input.cell[data-ctx="emp"]')) { C.rescaleFromSnap('emp'); C.changed(true); return; }
    if (t.matches('input.cell[data-ctx="leaf"]')) { const pid = t.dataset.p, cid = t.dataset.id; C.keepTotal(cid, t.dataset.k); C.balanceModels(pid, [cid]); C.changed(true, { flash: JSON.stringify(C.lastSnap() || {}) }); C.toast('Os outros modelos dela e os colegas da filial foram ajustados para fechar a meta.'); return; }
    if (t.matches('input.cell[data-ctx="flx"]')) { const pid = t.dataset.p, f = C.famOf(t.dataset.k.slice(2)); setFamFollow(pid, f); totalsFromModels(pid); C.changed(true); return; }
  });
  addEventListener('keydown', onKey);
  function onKey(e) {
    if (e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !document.querySelector('.cmdk:not(.hide)')) { e.preventDefault(); goStep(S.step + (e.key === 'ArrowRight' ? 1 : -1)); }
  }

  render(true);
  return {
    render,
    goStep, goto: gotoId,
    onLevel(l) { goStep(l); },
    step: () => S.step,
    unmount() { drag = null; removeEventListener('keydown', onKey); }
  };
}
