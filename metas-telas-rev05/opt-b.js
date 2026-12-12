/* Opção B · Assistente por etapas: Empresa → Diretorias → Gerências → Filiais → Vendedores → Revisão */
import * as C from './core.js';
const { esc, I } = C;

const S = { step: 0, method: {}, pct: {}, lock: {}, custom: new Set(), famOpen: new Set(), showFam: new Set(), oneMode: 'team' };
const ICEH = 470;
const STEPS = ['Empresa', 'Diretorias', 'Gerências', 'Filiais', 'Vendedores', 'Revisão'];
const MNAME = { equal: 'Igual', team: 'Pela equipe', pct: 'Percentual', manual: 'Manual' };

export function mount(root, api) {
  root.innerHTML = `<section class="ob">
    <div class="ohead"><div class="t"><h2><b>B</b>Assistente por etapas</h2><p>Um nível por vez, do topo à base. Cada etapa traz métodos prontos.</p></div><span class="sp"></span><label class="chk" title="Ao mudar a divisão de um nível, os níveis abaixo acompanham na mesma proporção"><input type="checkbox" data-flow${C.UI.flow ? ' checked' : ''}><span class="sw"></span>Níveis abaixo acompanham</label></div>
    <nav class="stepper" id="bSteps" aria-label="Etapas"></nav>
    <div class="ob-body" id="bBody"></div>
    <div class="obnav"><button class="btn" id="bPrev">${I.back.replace('<svg', '<svg width="16" height="16"')}Voltar</button><span class="mid" id="bMid"></span><button class="btn pri" id="bNext"></button></div>
  </section>`;
  const body = root.querySelector('#bBody'), steps = root.querySelector('#bSteps');

  /* ---------- situação de cada etapa ---------- */
  const parentsOf = s => C.LEVELS[s - 1] || [];
  function stepInfo(s) {
    if (s === 0) { const v = C.get('emp', 'v'); return { done: v != null && C.get('emp', 'u') != null, sub: v != null ? C.money(v) : 'definir' }; }
    if (s === 5) { const n = C.pendings().length; return { done: n === 0, sub: n ? `${n} pendência${n > 1 ? 's' : ''}` : 'tudo fechado' }; }
    const ps = parentsOf(s).filter(p => C.get(p.id, 'v') != null || C.get(p.id, 'u') != null);
    const ok = ps.filter(p => ['v', 'u'].every(k => C.get(p.id, k) == null || C.state(p.id, k) === 'full')).length;
    return { done: ps.length > 0 && ok === ps.length, sub: ps.length ? `${ok} de ${ps.length} fechada${ps.length > 1 ? 's' : ''}` : 'aguardando' };
  }
  function renderSteps() {
    steps.innerHTML = `<div class="line"><i style="width:${S.step / 5 * 100}%"></i></div>` + STEPS.map((n, s) => {
      const st = stepInfo(s), cls = s === S.step ? 'cur' : st.done ? 'done' : '';
      return `<button class="stp-b ${cls}" data-s="${s}" aria-current="${s === S.step ? 'step' : 'false'}"><span class="ds"><span>${st.done && s !== S.step ? I.check : s === 5 ? I.check : s + 1}</span></span><span class="sl">${n}</span><small>${st.sub}</small></button>`;
    }).join('');
    root.querySelector('#bPrev').disabled = S.step === 0;
    root.querySelector('#bNext').innerHTML = S.step === 5 ? 'Revisar e confirmar' : `Próximo: ${STEPS[S.step + 1]}${I.chev.replace('<svg', '<svg width="16" height="16"')}`;
    root.querySelector('#bMid').textContent = `Etapa ${S.step + 1} de 6 · ${STEPS[S.step]}`;
    api.setTrailOn(S.step < 5 ? S.step : -1);
  }

  /* ---------- etapa 1: empresa ---------- */
  function empStep() {
    const fams = C.FAMS.map(f => {
      const u = C.getFam('emp', f, 'u'), v = C.getFam('emp', f, 'v'), open = S.famOpen.has(f.key);
      const row = `<div class="frow"><button class="tog ib" data-ft="${f.key}" aria-expanded="${open}" aria-label="Modelos de ${esc(f.cat)}" style="transform:rotate(${open ? 90 : 0}deg);transition:transform .2s">${I.chev}</button><span class="nm">${esc(f.cat)} <span class="dim mono" style="font-weight:400;font-size:11.5px">${f.ms.length} modelo${f.ms.length > 1 ? 's' : ''}</span></span>
        <span class="share sbarx" style="--c:var(--jv-arc)"><span data-fbar="${f.key}" style="width:0%"></span></span>
        <input class="cell" data-id="emp" data-k="u" data-fam="${f.key}" data-ctx="b" inputmode="numeric" value="${u != null ? C.nf.format(u) : ''}" aria-label="${esc(f.cat)} · unidades">
        <input class="cell" data-id="emp" data-k="v" data-fam="${f.key}" data-ctx="b" inputmode="numeric" value="${v != null ? C.nf.format(v) : ''}" aria-label="${esc(f.cat)} · R$">
        <span class="pc" data-fpc="${f.key}"></span></div>`;
      const mods = open ? f.ms.map(m => `<div class="frow mrow"><span></span><span class="nm">${m.id}</span><span class="share sbarx" style="--c:var(--jv-violet)"><span data-mbar="${m.id}" style="width:0%"></span></span>
        <input class="cell" data-id="emp" data-k="u:${m.id}" data-ctx="b" inputmode="numeric" value="${C.get('emp', 'u:' + m.id) != null ? C.nf.format(C.get('emp', 'u:' + m.id)) : ''}" aria-label="${m.id} · unidades">
        <input class="cell" data-id="emp" data-k="v:${m.id}" data-ctx="b" inputmode="numeric" value="${C.get('emp', 'v:' + m.id) != null ? C.nf.format(C.get('emp', 'v:' + m.id)) : ''}" aria-label="${m.id} · R$"><span class="pc" data-mpc="${m.id}"></span></div>`).join('') : '';
      return row + mods;
    }).join('');
    return `<div class="ob-intro"><div><span class="eb">Etapa 1 · topo da cascata</span><h2>Meta da empresa</h2><p>Defina quanto a IRMEN vai vender em 2027, em valor e em unidades, e quanto disso é de cada família de equipamento. As próximas etapas dividem esse total para baixo.</p></div></div>
    <div class="emp-top">
      <div class="box g bigin"><div class="h"><span class="lbl">Faturamento no ano</span><span class="dim" style="font-size:12px" data-empv></span></div><label class="fld"><span>R$</span><input class="cell" data-id="emp" data-k="v" data-ctx="big" inputmode="numeric" value="${C.get('emp', 'v') != null ? C.nf.format(C.get('emp', 'v')) : ''}" aria-label="Meta da empresa em R$"></label>
        <span class="lbl">Partir do realizado 2026 (fictício)</span><div class="chips">${[0, 5, 10, 15].map(x => `<button class="qchip" data-grow="${x}">+${x}%</button>`).join('')}</div></div>
      <div class="box g bigin"><div class="h"><span class="lbl">Máquinas no ano</span><span class="dim" style="font-size:12px" data-empu></span></div><label class="fld"><input class="cell" data-id="emp" data-k="u" data-ctx="big" inputmode="numeric" value="${C.get('emp', 'u') != null ? C.nf.format(C.get('emp', 'u')) : ''}" aria-label="Meta da empresa em unidades"><span style="padding:0 14px 0 0">un.</span></label>
        <div class="dim" style="font-size:12.5px">Preço médio: <b class="mono" data-avg style="color:var(--jv-fg)"></b></div></div>
      <div class="box oneshot"><span class="ic">${I.spark}</span><div><h3>Distribuir tudo de uma vez</h3><p>Leva a meta da empresa até cada vendedor, com os modelos, num clique. Depois é só ajustar o que quiser.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><div class="seg sm" id="bOne" role="group" aria-label="Método">${['team', 'equal'].map(m => `<button data-om="${m}" aria-pressed="${S.oneMode === m}">${MNAME[m]}</button>`).join('')}</div><button class="btn gbtn sm" id="bOneGo">Distribuir até os vendedores</button></div></div></div>
    </div>
    <div class="box"><div style="display:flex;align-items:center;gap:10px;padding:14px 16px 4px;flex-wrap:wrap"><h3 style="font-size:15px">Mix de equipamentos</h3><span class="dim" style="font-size:12.5px">Digite o total da família e ele se divide entre os modelos; abra a família para ajustar modelo a modelo.</span></div>
      <div class="famtbl"><div class="frow hd"><span></span><span>Família</span><span>Participação no R$</span><span>Unidades</span><span>R$</span><span>% R$</span></div>${fams}</div>
      <div class="fitnote" data-fit></div></div>`;
  }

  /* ---------- etapas 2 a 5: cartões de divisão ---------- */
  const method = id => S.method[id] || (C.kids(id).length === 1 ? 'copy' : guess(id));
  function guess(id) {
    const ch = C.kids(id), v = ch.map(c => C.get(c.id, 'v'));
    if (v.every(x => x == null)) return C.NODES[id].level < 3 ? 'team' : 'equal';
    const own = C.get(id, 'v'); if (own == null) return 'manual';
    const eq = C.apportion(own, ch.map(() => 1), C.unitOf('v', own)), tm = C.apportion(own, ch.map(c => c.team), C.unitOf('v', own));
    if (v.every((x, i) => x === eq[i])) return 'equal'; if (C.NODES[id].level < 3 && v.every((x, i) => x === tm[i])) return 'team'; return 'manual';
  }
  function pctsOf(id) {
    if (S.pct[id]) return S.pct[id]; const ch = C.kids(id), own = C.get(id, 'v');
    const v = ch.map(c => C.get(c.id, 'v') || 0), s = v.reduce((a, b) => a + b, 0);
    return S.pct[id] = s ? v.map(x => x / s * 100) : ch.map(() => 100 / ch.length);
  }
  function card(p) {
    const id = p.id, ch = C.kids(id), m = method(id), own = C.get(id, 'v'), ownU = C.get(id, 'u'), has = own != null || ownU != null;
    const head = `<div class="sh" data-cov="${id}"><span class="dot" style="--c:${p.level ? C.catOf(id) : 'var(--jv-brand)'}"></span><div class="nmb"><span class="tag">${C.LV[p.level]}</span><h3>${esc(p.name)}</h3><span class="dim" style="font-size:12px">${C.LEADS[id] ? esc(C.LEADS[id]) + ' · ' : ''}${p.team} vendedor${p.team > 1 ? 'es' : ''} · ${ch.length} ${C.childWord(p, ch.length > 1)}</span></div>
      <div class="tot"><span><b>${C.money(own)}</b></span><span><b>${C.units(ownU)}</b></span></div>
      ${ch.length > 1 ? `<div class="seg sm mseg" data-mseg="${id}" role="group" aria-label="Método de divisão">${['equal', 'team', 'pct', 'manual'].filter(x => x !== 'team' || p.level < 3).map(x => `<button data-m="${x}" aria-pressed="${m === x}"${has ? '' : ' disabled'}>${MNAME[x]}</button>`).join('')}</div><button class="ib" data-cmenu="${id}" title="Copiar 100% para uma só" aria-label="Copiar 100% para uma só" aria-haspopup="menu" aria-expanded="false">${I.copy}</button>` : ''}</div>`;
    if (!has) return `<article class="box scard" data-card="${id}">${head}<div class="note" style="margin:12px 16px">Sem meta para dividir aqui. Defina a meta de ${esc(p.name)} na etapa anterior.</div></article>`;
    if (ch.length === 1) {
      const c = ch[0], same = C.KEYS.every(k => C.get(c.id, k) === C.get(id, k));
      return `<article class="box scard" data-card="${id}">${head}<div class="copy100"><span class="dot" style="--c:${C.catOf(c.id)}"></span><div style="display:flex;flex-direction:column"><span class="tag">${C.LV[c.level]}</span><b>${esc(c.name)}</b></div><span class="arrow"></span>
        <span class="mono" style="flex:1">${C.money(C.get(c.id, 'v'))} · ${C.units(C.get(c.id, 'u'))}</span>${same ? `<span class="ok" style="display:flex;gap:6px;align-items:center">${I.check.replace('<svg', '<svg width="16" height="16"')}Recebe 100%, com os modelos</span>` : `<button class="btn gbtn sm" data-copy="${id}:${c.id}">${I.copy.replace('<svg', '<svg width="15" height="15"')}Copiar 100% para ${esc(c.name)}</button>`}</div></article>`;
    }
    const pcs = m === 'pct' ? pctsOf(id) : null;
    const rows = ch.map((c, i) => `<div class="srow"><div class="who"><span class="dot" style="--c:${C.catOf(c.id)}"></span><div><b title="${esc(c.name)}">${esc(c.name)}</b><small>${C.isLeaf(c.id) ? 'Vendedor' : `${C.LEADS[c.id] ? esc(C.LEADS[c.id]) + ' · ' : ''}${c.team} vendedor${c.team > 1 ? 'es' : ''}`}</small></div></div>
      ${m === 'pct' ? `<div class="rng bar" style="--c:${C.catOf(c.id)}"><input type="range" min="0" max="100" step="0.5" data-sl="${c.id}" data-p="${id}" value="${pcs[i].toFixed(1)}" style="--p:${pcs[i]}%" aria-label="Percentual de ${esc(c.name)}"${S.lock[c.id] ? ' disabled' : ''}><button class="ib lockb" data-lock="${c.id}" aria-pressed="${!!S.lock[c.id]}" title="${S.lock[c.id] ? 'Destravar' : 'Travar'} este percentual">${S.lock[c.id] ? I.lock : I.unlock}</button></div>` : `<div class="sbarx bar" style="--c:${C.catOf(c.id)}"><span data-bar="${c.id}"></span></div>`}
      <label class="fld"><span>R$</span><input class="cell" data-id="${c.id}" data-k="v" data-ctx="b" data-p="${id}" inputmode="numeric" value="${C.get(c.id, 'v') != null ? C.nf.format(C.get(c.id, 'v')) : ''}" aria-label="${esc(c.name)} · R$"></label>
      <label class="fld"><input class="cell" data-id="${c.id}" data-k="u" data-ctx="b" data-p="${id}" inputmode="numeric" value="${C.get(c.id, 'u') != null ? C.nf.format(C.get(c.id, 'u')) : ''}" aria-label="${esc(c.name)} · unidades"><span style="padding:0 10px 0 0">un.</span></label>
      <span class="pc" data-pc="${c.id}"></span></div>`).join('');
    const showF = S.custom.has(id) || S.showFam.has(id);
    return `<article class="box scard" data-card="${id}">${head}<div class="srows">${rows}</div>
      <div class="sfoot"><div class="sum" data-foot="${id}"></div>
        <label class="chk" title="Quando ligado, os modelos de cada um seguem a divisão do valor"><input type="checkbox" data-follow="${id}"${S.custom.has(id) ? '' : ' checked'}><span class="sw"></span>Equipamentos seguem a divisão</label>
        <button class="btn sm" data-showf="${id}" aria-expanded="${showF}">${showF ? 'Ocultar' : 'Ver'} famílias</button></div>
      ${showF ? famx(p) : ''}</article>`;
  }
  function famx(p) {
    const ch = C.kids(p.id), ro = !S.custom.has(p.id);
    return `<div class="famx"><div class="scroller"><table><thead><tr><th>Unidades por família</th>${C.FAMS.map(f => `<th>${esc(f.short)}</th>`).join('')}</tr></thead><tbody>
      ${ch.map(c => `<tr><td><span style="display:inline-flex;gap:8px;align-items:center"><span class="dot" style="--c:${C.catOf(c.id)};width:8px;height:8px"></span>${esc(c.name)}</span></td>${C.FAMS.map(f => `<td><input class="cell" data-id="${c.id}" data-k="u" data-fam="${f.key}" data-ctx="bx" inputmode="numeric" value="${C.getFam(c.id, f, 'u') != null ? C.nf.format(C.getFam(c.id, f, 'u')) : ''}"${ro ? ' readonly tabindex="-1" title="Desligue “Equipamentos seguem a divisão” para editar"' : ''} aria-label="${esc(c.name)} · ${esc(f.cat)}"></td>`).join('')}</tr>`).join('')}
      </tbody><tfoot><tr><td>Meta de ${esc(p.name)}</td>${C.FAMS.map(f => `<td data-ff="${p.id}:${f.key}"></td>`).join('')}</tr></tfoot></table></div>
      ${ro ? '<p class="dim" style="font-size:12px;margin:6px 0 0">Os modelos acompanham o R$ de cada um. Para escolher outro mix por unidade, desligue “Equipamentos seguem a divisão”.</p>' : ''}</div>`;
  }
  function splitStep(s) {
    const ps = parentsOf(s), many = ps.filter(p => C.kids(p.id).length > 1).length;
    const W = C.LVP[s].toLowerCase(), art = s === 3 || s === 2 || s === 1 ? 'as' : 'os';
    return `<div class="ob-intro"><div><span class="eb">Etapa ${s + 1} · ${C.LV[s - 1].toLowerCase()} para ${W}</span><h2>Divida entre ${art} ${W}</h2><p>${s === 4 ? 'A base da cascata: cada vendedor recebe a sua parte da filial, em valor, unidades e modelos.' : `Cada ${C.LV[s - 1].toLowerCase()} distribui a sua meta entre ${art} ${W} abaixo dela.`} Escolha um método ou digite os valores; o percentual e o que falta se atualizam na hora.</p></div>
      ${many > 1 ? `<div class="applyall"><span class="lbl">Em todas as ${many}</span><button class="btn sm" data-all="equal">Igual</button>${s < 4 ? '<button class="btn sm" data-all="team">Pela equipe</button>' : ''}<button class="btn sm" data-all="gap">Completar o que falta</button></div>` : ''}</div>
      <div class="stagger" style="display:flex;flex-direction:column;gap:14px">${ps.map((p, i) => card(p).replace('<article class="box scard"', `<article style="--i:${i}" class="box scard"`)).join('')}</div>`;
  }

  /* ---------- etapa 6: revisão ---------- */
  function reviewStep() {
    const top = C.get('emp', 'v') || 0, P = C.pendings();
    // cada coluna nasce da anterior: filhos de cada bloco, mais a faixa do que ainda não desceu (que continua descendo)
    let colTot = top; const sz = x => { const h = colTot ? x / colTot * ICEH : 0; return h >= 40 ? '' : h >= 20 ? ' one' : ' tiny'; };
    const blk = (n, i) => { const v = C.get(n.id, 'v') || 0; return `<button class="blk${sz(v)}" data-ice="${n.id}" style="flex:${v} 1 0;--c:${n.level ? C.catOf(n.id) : 'var(--jv-brand)'};--i:${i}" title="${esc(n.name)} · ${C.money(v)} · ${C.pct1(top ? v / top : 0)}"><b>${esc(n.name)}</b><small>${C.money(v)} · ${C.pct1(top ? v / top : 0)}</small></button>`; };
    const gapB = (g, i, who) => `<div class="blk gap${sz(g)}" style="flex:${g} 1 0;--i:${i}" title="Ainda não distribuído${who ? ' em ' + esc(who) : ''}"><small>falta ${C.money(g)}</small></div>`;
    let items = top ? [{ n: C.ORG }] : []; const cols = [];
    for (let l = 0; l <= 4; l++) {
      let i = 0; colTot = Math.max(top, items.reduce((a, it) => a + (it.n ? C.get(it.n.id, 'v') || 0 : it.g), 0)); cols.push(`<div class="col"><span class="ch">${C.LVP[l]}</span><div class="stack">${items.map(it => it.n ? blk(it.n, i++) : gapB(it.g, i++, it.who)).join('') || '<div class="blk gap" style="flex:1"><small>sem meta</small></div>'}</div></div>`);
      if (l === 4) break;
      const nx = [];
      items.forEach(it => {
        if (!it.n) { nx.push(it); return; }
        const v = C.get(it.n.id, 'v') || 0; let s = 0;
        C.kids(it.n.id).forEach(c => { const cv = C.get(c.id, 'v') || 0; if (cv) { nx.push({ n: c }); s += cv; } });
        if (v - s > 0) nx.push({ g: v - s, who: it.n.name });
      });
      items = nx;
    }
    const fixed = cols;
    const vend = C.LEVELS[C.LEAF].filter(n => C.get(n.id, 'v') != null).length;
    return `<div class="ob-intro"><div><span class="eb">Etapa 6 · conferência</span><h2>Revisão da cascata</h2><p>Cada coluna é um nível; a altura de cada bloco é a fatia do faturamento. Faixas listradas mostram o que ainda não desceu. Clique num bloco para ajustar.</p></div></div>
      <div class="box g"><div class="ice">${fixed.join('')}</div></div>
      <div class="kpis"><div class="kpi"><small>Meta da empresa</small><b>${C.money(top || null)}</b></div><div class="kpi" style="--c:var(--jv-good)"><small>Vendedores com meta</small><b>${vend}/${C.LEVELS[C.LEAF].length}</b></div><div class="kpi" style="--c:var(--jv-violet)"><small>R$ até a base</small><b>${C.pct(top ? C.levelSum(C.LEAF, 'v').s / top : 0)}</b></div><div class="kpi" style="--c:var(--jv-warn)"><small>Pendências</small><b>${P.length}</b></div></div>
      ${P.length ? `<div class="box" style="padding:6px 0"><ul class="plist" style="border:0">${P.map(p => `<li><span style="flex:1"><b>${esc(C.NODES[p.id].name)}</b><br><span style="font-size:12.5px">${['v', 'u'].filter(k => p.ks.includes(k)).map(k => C.gapTxt(p.id, k)).join(' · ') || '<span class="wa">modelos em aberto</span>'}</span></span><button class="btn sm" data-fix="${p.id}">Ajustar</button></li>`).join('')}</ul></div>` : `<div class="note"><span class="ok">${I.check.replace('<svg', '<svg width="16" height="16"')}</span>Tudo fechado: cada nível soma exatamente a meta do nível de cima, em valor, unidades e modelos.</div>`}`;
  }

  /* ---------- desenho e atualização ---------- */
  let lastStep = S.step;
  function render(full, src) {
    if (!full && src && src.matches) { refresh(); renderSteps(); return; }
    const dir = S.step === lastStep ? '' : S.step > lastStep ? 'enter-r' : 'enter-l'; lastStep = S.step;
    body.innerHTML = S.step === 0 ? empStep() : S.step === 5 ? reviewStep() : splitStep(S.step);
    if (dir) { body.classList.remove('enter-r', 'enter-l'); void body.offsetWidth; body.classList.add(dir); }
    renderSteps(); refresh();
    if (src && src.flash) C.flashChanged(body, src.flash);
  }
  function refresh() {
    const act = document.activeElement;
    body.querySelectorAll('input.cell[data-id][data-k]').forEach(el => { if (el === act) return; const { id, k, fam } = el.dataset; const v = fam ? C.getFam(id, C.FAMS.find(f => f.key === fam), k) : C.get(id, k); el.value = v != null ? C.nf.format(v) : ''; });
    if (S.step === 0) {
      const v = C.get('emp', 'v'), u = C.get('emp', 'u'), tv = C.modelTotal('emp', 'v'), tu = C.modelTotal('emp', 'u');
      const a = body.querySelector('[data-avg]'); if (a) a.textContent = v && u ? C.money(Math.round(v / u)) + ' por máquina' : '—';
      const e1 = body.querySelector('[data-empv]'); if (e1) e1.textContent = v ? C.money(v) : '';
      const e2 = body.querySelector('[data-empu]'); if (e2) e2.textContent = u ? C.units(u) : '';
      C.FAMS.forEach(f => { const fv = C.getFam('emp', f, 'v') || 0, r = tv ? fv / tv : 0; const b = body.querySelector(`[data-fbar="${f.key}"]`); if (b) b.style.width = r * 100 + '%'; const pc = body.querySelector(`[data-fpc="${f.key}"]`); if (pc) pc.textContent = C.pct1(r); });
      C.MODELS.forEach(m => { const mv = C.get('emp', 'v:' + m.id) || 0, r = tv ? mv / tv : 0; const b = body.querySelector(`[data-mbar="${m.id}"]`); if (b) b.style.width = r * 100 + '%'; const pc = body.querySelector(`[data-mpc="${m.id}"]`); if (pc) pc.textContent = C.pct1(r); });
      const fit = body.querySelector('[data-fit]');
      if (fit) {
        const okV = tv === v, okU = tu === u;
        fit.innerHTML = tv == null && tu == null ? '<span class="dim">Sem mix de equipamentos. Digite as famílias ou use um ponto de partida.</span>' : okV && okU ? `<span class="ok" style="display:inline-flex;gap:6px;align-items:center">${I.check.replace('<svg', '<svg width="15" height="15"')}Famílias somam exatamente a meta: ${C.units(tu)} e ${C.money(tv)}.</span>` :
          `<span class="wa">Soma das famílias: ${C.units(tu || 0)} e ${C.money(tv || 0)}, diferente da meta.</span><span class="sp"></span><button class="btn sm" data-fitm>Ajustar famílias à meta</button><button class="btn sm" data-fitt>Usar a soma como meta</button>`;
      }
      return;
    }
    if (S.step === 5) return;
    parentsOf(S.step).forEach(p => {
      const id = p.id, own = C.get(id, 'v'), ownU = C.get(id, 'u'), ch = C.kids(id);
      ch.forEach(c => {
        const v = C.get(c.id, 'v'), r = own && v != null ? v / own : 0;
        const pc = body.querySelector(`[data-pc="${c.id}"]`); if (pc) pc.textContent = v != null && own ? C.pct1(r) : '—';
        const b = body.querySelector(`[data-bar="${c.id}"]`); if (b) b.style.width = Math.min(100, r * 100) + '%';
        const sl = body.querySelector(`[data-sl="${c.id}"]`); if (sl && sl !== act && S.pct[id]) { const x = S.pct[id][ch.indexOf(c)]; sl.value = x; sl.style.setProperty('--p', x + '%'); }
      });
      const f = body.querySelector(`[data-foot="${id}"]`);
      if (f) {
        const sv = C.sumK(id, 'v').s, su = C.sumK(id, 'u').s, gv = (own || 0) - sv, gu = (ownU || 0) - su;
        const t = (g, k) => g === 0 ? `<span class="ok">fechado</span>` : g > 0 ? `<span class="wa">falta ${C.fmtK(k, g)}</span>` : `<span class="cr">excede ${C.fmtK(k, -g)}</span>`;
        f.innerHTML = `<span>R$ distribuído <b>${C.money(sv)}</b> de ${C.money(own)} · ${own != null ? t(gv, 'v') : ''}</span><span>Unidades <b>${C.nf.format(su)}</b> de ${C.nf.format(ownU || 0)} · ${ownU != null ? t(gu, 'u') : ''}</span>${(gv > 0 || gu > 0) && ch.length > 1 ? `<button class="btn sm" data-gap="${id}">Completar o que falta</button>` : ''}`;
        const h = body.querySelector(`[data-cov="${id}"]`); if (h) h.style.setProperty('--cov', (own ? Math.min(1, sv / own) * 100 : 0) + '%');
      }
      C.FAMS.forEach(fm => { const td = body.querySelector(`[data-ff="${id}:${fm.key}"]`); if (!td) return; const o = C.getFam(id, fm, 'u'), s = ch.reduce((a, c) => a + (C.getFam(c.id, fm, 'u') || 0), 0); td.innerHTML = o == null ? '—' : `${C.nf.format(o)}${s !== o ? ` <span class="${s > o ? 'cr' : 'wa'}">(${s > o ? '+' : '−'}${C.nf.format(Math.abs(o - s))})</span>` : ''}`; });
    });
  }

  /* ---------- ações ---------- */
  const goStep = s => { S.step = Math.max(0, Math.min(5, s)); render(true); root.querySelector('.ob').scrollIntoView({ block: 'start' }); scrollTo({ top: 0, behavior: 'smooth' }); };
  root.querySelector('#bPrev').onclick = () => goStep(S.step - 1);
  root.querySelector('#bNext').onclick = () => S.step === 5 ? C.openReview() : goStep(S.step + 1);
  steps.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) goStep(+b.dataset.s); });
  function applyMethod(id, m, quiet) {
    S.method[id] = m; const n = C.NODES[id];
    if (m === 'equal' || m === 'team') C.act(quiet ? '' : `${n.name}: ${MNAME[m].toLowerCase()}.`, () => C.flowBelow(id, () => C.distribute(id, C.KEYS, m)));
    else if (m === 'pct') { delete S.pct[id]; if (C.kids(id).every(c => C.get(c.id, 'v') == null)) C.act('', () => C.distribute(id, C.KEYS, 'equal')); pctsOf(id); render(true); }
    else render(true);
  }
  function setPct(pid, cid, x) {
    const ch = C.kids(pid), i = ch.findIndex(c => c.id === cid), p = pctsOf(pid).slice();
    const lockSum = ch.reduce((a, c, j) => a + (j !== i && S.lock[c.id] ? p[j] : 0), 0);
    x = Math.max(0, Math.min(100 - lockSum, x)); const free = ch.map((c, j) => j !== i && !S.lock[c.id]);
    const avail = 100 - x - lockSum, fs = p.reduce((a, v, j) => a + (free[j] ? v : 0), 0), nf = free.filter(Boolean).length;
    if (!nf) x = 100 - lockSum;
    p[i] = x; p.forEach((v, j) => { if (free[j]) p[j] = fs > 0 ? v * avail / fs : avail / nf; });
    S.pct[pid] = p; C.flowBelow(pid, () => C.distribute(pid, C.KEYS, p.map(v => Math.round(v * 1000))));
  }
  let slSnap = false;
  body.addEventListener('pointerdown', e => { if (e.target.matches('input[type=range]')) { C.snapshot(); slSnap = true; } });
  body.addEventListener('keydown', e => { if (e.target.matches('input[type=range]') && !slSnap) { C.snapshot(); slSnap = true; } });
  root.querySelector('.ohead [data-flow]').onchange = e => { C.UI.flow = e.target.checked; C.save(); C.toast(C.UI.flow ? 'Ao mudar uma divisão, os níveis abaixo acompanham.' : 'Os níveis abaixo ficam como estão quando uma divisão muda.'); };
  body.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-flow]')) { C.UI.flow = t.checked; C.save(); C.toast(C.UI.flow ? 'Ao mudar uma divisão, os níveis abaixo acompanham.' : 'Os níveis abaixo ficam como estão quando uma divisão muda.'); return; }
    if (t.matches('input[type=range]')) { slSnap = false; return; }
    if (t.matches('[data-follow]')) { const id = t.dataset.follow; if (t.checked) { S.custom.delete(id); C.act('Equipamentos voltam a seguir a divisão.', () => C.modelsInto(id, 'value', false)); } else { S.custom.add(id); S.showFam.add(id); render(true); } return; }
    // digitou o total de um filho: os modelos acompanham (se estiver ligado)
    if (t.matches('input.cell[data-p]')) { if (!S.custom.has(t.dataset.p)) C.modelsInto(t.dataset.p, 'value', false); C.rescaleFromSnap(t.dataset.id); C.changed(false, t); }
    if (t.matches('input.cell[data-ctx="big"]')) { C.rescaleFromSnap('emp'); C.changed(false, t); }
  });
  body.addEventListener('input', e => {
    const t = e.target;
    if (t.matches('input[type=range]')) { const pid = t.dataset.p; setPct(pid, t.dataset.sl, +t.value); t.style.setProperty('--p', t.value + '%'); C.changed(false, t); return; }
    if (t.matches('input.cell[data-p]') && S.method[t.dataset.p] !== 'manual' && method(t.dataset.p) !== 'manual') { S.method[t.dataset.p] = 'manual'; const sg = body.querySelector(`[data-mseg="${t.dataset.p}"]`); if (sg) sg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === 'manual'))); }
  });
  body.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (t.closest('[data-mseg]') && d.m) return applyMethod(t.closest('[data-mseg]').dataset.mseg, d.m);
    if (d.lock) { S.lock[d.lock] = !S.lock[d.lock]; return render(true); }
    if (d.copy) { const [p, c] = d.copy.split(':'); return C.act(`100% de ${C.NODES[p].name} em ${C.NODES[c].name}.`, () => C.flowBelow(p, () => C.copyAll(p, c))); }
    if (d.cmenu) { const id = d.cmenu; return api.menu(t, [{ head: 'Copiar 100% para uma só (fatura por ela)' }, ...C.kids(id).map(c => ({ label: c.name, fn: () => { S.method[id] = 'manual'; C.act(`100% de ${C.NODES[id].name} em ${c.name}.`, () => C.flowBelow(id, () => C.copyAll(id, c.id))); } }))]); }
    if (d.gap) return C.act(`${C.NODES[d.gap].name}: diferença distribuída.`, () => { ['v', 'u'].forEach(k => C.fillGap(d.gap, k, 'team')); C.modelsInto(d.gap, 'value', true); });
    if (d.showf) { S.showFam.has(d.showf) ? S.showFam.delete(d.showf) : S.showFam.add(d.showf); return render(true); }
    if (d.all) { const ps = parentsOf(S.step).filter(p => C.kids(p.id).length > 1); return C.act(d.all === 'gap' ? 'Diferenças distribuídas em todas.' : `Todas divididas: ${MNAME[d.all].toLowerCase()}.`, () => ps.forEach(p => { if (d.all === 'gap') { ['v', 'u'].forEach(k => C.fillGap(p.id, k, 'team')); C.modelsInto(p.id, 'value', true); } else { S.method[p.id] = d.all; C.flowBelow(p.id, () => C.distribute(p.id, C.KEYS, d.all)); } })); }
    if (d.ft) { S.famOpen.has(d.ft) ? S.famOpen.delete(d.ft) : S.famOpen.add(d.ft); return render(true); }
    if (d.grow != null) return C.act(`Meta da empresa: realizado 2026 + ${d.grow}%. Níveis abaixo zerados.`, () => C.topOnly(1 + d.grow / 100));
    if (t.hasAttribute('data-fitm')) return C.act('Famílias ajustadas à meta.', () => { C.fitModelsTo('emp', 'u'); C.fitModelsTo('emp', 'v'); });
    if (t.hasAttribute('data-fitt')) return C.act('Meta = soma das famílias.', () => { C.put('emp', 'u', C.modelTotal('emp', 'u')); C.put('emp', 'v', C.modelTotal('emp', 'v')); });
    if (d.om) { S.oneMode = d.om; t.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === t))); return; }
    if (t.id === 'bOneGo') { C.act(`Cascata completa: ${MNAME[S.oneMode].toLowerCase()}, até os vendedores.`, () => C.cascade('emp', S.oneMode)); S.method = {}; S.pct = {}; return goStep(5); }
    if (d.ice) return gotoId(d.ice, true);
    if (d.fix) return gotoId(d.fix);
  });
  function gotoId(id, isChild) {
    const n = C.NODES[id]; if (!n) return;
    let s, card;
    if (isChild) { if (n.level === 0) { s = 0; } else { s = n.level; card = C.PARENT[id]; } }
    else if (C.isLeaf(id)) { s = 4; card = C.PARENT[id]; } else { s = n.level + 1; card = id; }
    S.step = s; render(true);
    if (card) { const el = body.querySelector(`[data-card="${card}"]`); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.animate([{ boxShadow: '0 0 0 3px var(--jv-arc)' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 1400 }); } }
  }
  render(true);
  return { render, onLevel(l) { goStep(l); }, goto(id) { gotoId(id); }, unmount() { } };
}
