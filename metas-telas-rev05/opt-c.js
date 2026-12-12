/* Opção C · Divisor visual: uma unidade por vez, arrastando as divisórias da barra */
import * as C from './core.js';
const { esc, I, RM } = C;

const S = { focus: 'emp', linked: true, custom: new Set(), famOpen: new Set() };

export function mount(root, api) {
  root.innerHTML = `<section class="oc"><nav class="ocnav" id="cNav" aria-label="Estrutura"></nav><div class="ocmain" id="cMain"></div></section>`;
  const nav = root.querySelector('#cNav'), main = root.querySelector('#cMain');
  const customFams = id => C.FAMS.filter(f => S.custom.has(id + ':' + f.key));
  const shareTxt = (v, of) => of ? C.pct1(v / of) : '—';

  /* ---------- navegação ---------- */
  function renderNav() {
    const order = []; (function w(n) { order.push(n); (n.children || []).forEach(w); })(C.ORG);
    nav.innerHTML = '<span class="lbl">Estrutura</span>' + order.map(n => {
      const leaf = C.isLeaf(n.id), own = C.get(n.id, 'v'), r = leaf ? (own ? 1 : 0) : (own ? C.sumK(n.id, 'v').s / own : 0);
      return `<button class="nv lv${n.level}${n.id === S.focus ? ' on' : ''}" data-f="${n.id}" style="--d:${n.level};--c:${n.level ? C.catOf(n.id) : 'var(--jv-brand)'}" aria-current="${n.id === S.focus}">${C.ring(r, 22, 12)}<span class="tx"><b>${esc(n.name)}</b><small>${C.money(own)}</small></span><span class="cd"></span></button>`;
    }).join('');
  }

  /* ---------- barra divisória ---------- */
  // segmentos: filhos com o seu valor e, se faltar, o "não distribuído" no fim
  function segs(id, k, fam) {
    const ch = C.kids(id), val = c => fam ? C.getFam(c.id, fam, k) : C.get(c.id, k);
    const own = (fam ? C.getFam(id, fam, k) : C.get(id, k)) || 0, vs = ch.map(c => val(c) || 0), sum = vs.reduce((a, b) => a + b, 0);
    return { ch, own, vs, sum, tot: Math.max(own, sum) || 1, rest: Math.max(0, own - sum) };
  }
  function bar(id, k, fam, opts = {}) {
    const g = segs(id, k, fam), sm = opts.sm, drag = opts.drag;
    const fmt = v => fam || k === 'u' ? C.nf.format(v) + (sm ? '' : ' un.') : C.money(v);
    const sg = g.ch.map((c, i) => `<div class="sg" data-sg="${c.id}" style="width:${g.vs[i] / g.tot * 100}%;--c:${C.catOf(c.id)}" title="${esc(c.name)} · ${fmt(g.vs[i])} · ${shareTxt(g.vs[i], g.own)}">${sm ? `<b>${C.nf.format(g.vs[i])}</b>` : `<b>${esc(c.name)}</b><small>${fmt(g.vs[i])} · ${shareTxt(g.vs[i], g.own)}</small>`}</div>`).join('');
    const rest = `<div class="sg rest" data-sg="rest" style="width:${g.rest / g.tot * 100}%" title="Não distribuído: ${fmt(g.rest)}">${g.rest && !sm ? `<b>falta ${fmt(g.rest)}</b>` : ''}</div>`;
    let hs = '';
    if (drag && g.own) { let acc = 0; g.ch.forEach((c, i) => { acc += g.vs[i]; hs += `<button class="hd" data-h="${i}" style="left:${acc / g.tot * 100}%" role="separator" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(acc / g.tot * 100)}" aria-label="Divisa depois de ${esc(c.name)}"></button>`; }); }
    return `<div class="dv${sm ? ' sm' : ''}${g.sum > g.own && g.own ? ' over' : ''}" data-dv="${id}|${k}|${fam ? fam.key : ''}">${sg}${rest}${hs}</div>`;
  }

  /* ---------- tela da unidade em foco ---------- */
  function render(full, src) {
    if (!C.NODES[S.focus]) S.focus = 'emp';
    if (!full && src && (src.drag || src.matches)) { refresh(); return; }
    renderNav();
    const id = S.focus, n = C.NODES[id], leaf = C.isLeaf(id), ch = C.kids(id), par = C.PARENT[id];
    const own = C.get(id, 'v'), ownU = C.get(id, 'u'), cov = leaf ? (par && C.get(par, 'v') ? (own || 0) / C.get(par, 'v') : 0) : (own ? C.sumK(id, 'v').s / own : 0);
    const crumbs = C.pathTo(id).map((x, i, a) => i === a.length - 1 ? `<span style="color:var(--jv-fg)">${esc(C.NODES[x].name)}</span>` : `<button data-f="${x}">${esc(C.NODES[x].name)}</button><span>›</span>`).join('');
    const sub = leaf ? `Vendedor da ${esc(C.NODES[par].name)}` : `${C.LEADS[id] ? esc(C.LEADS[id]) + ' · ' : ''}${n.team} vendedor${n.team > 1 ? 'es' : ''} · ${ch.length} ${C.childWord(n, ch.length > 1)}`;
    let html = `<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><div class="crumbs">${crumbs}</div><span class="sp"></span><label class="chk" title="Ao mudar a meta ou a divisão, os níveis abaixo acompanham na mesma proporção"><input type="checkbox" data-flow${C.UI.flow ? ' checked' : ''}><span class="sw"></span>Níveis abaixo acompanham</label></div>
      <section class="box g chero" style="view-transition-name:vt-${id}">
        <div class="rwrap" data-hring>${C.ring(cov, 116, 8)}<div class="c"><b data-hpct>${leaf ? C.pct1(cov) : C.pct(cov)}</b><small>${leaf ? 'da filial' : 'distribuído'}</small></div></div>
        <div class="nmx"><span class="tag">${C.LV[n.level]}</span><h2>${esc(n.name)}</h2><span class="sub">${sub}</span><span class="sub" data-hgap></span></div>
        <div class="ins"><label><span class="lbl">Meta em R$</span><span class="fld"><span>R$</span><input class="cell" data-id="${id}" data-k="v" data-ctx="hero" inputmode="numeric" value="${own != null ? C.nf.format(own) : ''}" aria-label="Meta de ${esc(n.name)} em R$"></span></label>
          <label><span class="lbl">Unidades</span><span class="fld"><input class="cell" data-id="${id}" data-k="u" data-ctx="hero" inputmode="numeric" value="${ownU != null ? C.nf.format(ownU) : ''}" aria-label="Meta de ${esc(n.name)} em unidades"><span style="padding:0 12px 0 0">un.</span></span></label></div>
      </section>`;
    if (!leaf) {
      const has = own != null || ownU != null, w = C.childWord(n, ch.length > 1);
      html += `<section class="box sect"><div class="shd"><h3>${I.spark.replace('<svg', '<svg width="16" height="16" style="color:var(--jv-arc)"')}Divisão entre ${ch.length > 1 ? (n.level === 2 || n.level === 0 ? 'as' : 'os') + ' ' + ch.length : ''} ${w}</h3><span class="sp"></span>
          <div class="quick">${ch.length > 1 ? `<button class="btn sm" data-q="equal"${has ? '' : ' disabled'}>Igual</button>${n.level < 3 ? `<button class="btn sm" data-q="team"${has ? '' : ' disabled'}>Pela equipe</button>` : ''}<button class="btn sm" data-q="gap"${has ? '' : ' disabled'}>Completar</button>` : ''}<button class="btn sm" data-q="copy" aria-haspopup="menu" aria-expanded="false"${has ? '' : ' disabled'}>${I.copy.replace('<svg', '<svg width="14" height="14"')}Copiar 100%</button><button class="btn sm ghost" data-q="clear">Limpar</button></div>
          <label class="chk" title="Quando ligado, unidades e modelos acompanham a divisão do R$"><input type="checkbox" id="cLink"${S.linked ? ' checked' : ''}><span class="sw"></span>${I.link.replace('<svg', '<svg width="15" height="15"')}Unidades e modelos seguem o R$</label></div>
        ${has ? `<div class="lbl" style="margin-bottom:8px">Valor · arraste as divisórias ${I.chev.replace('<svg', '<svg width="10" height="10"')} setas do teclado também funcionam</div>${bar(id, 'v', null, { drag: true })}<div class="dvscale"><span>R$ 0</span><span data-scale>${C.money(own)}</span></div>
        <div class="urow"><span class="lbl">Unidades<small class="dim" style="letter-spacing:0;text-transform:none;font-family:var(--jv-f-body)">${S.linked ? 'seguem o R$' : 'arraste para ajustar'}</small></span>${bar(id, 'u', null, { sm: true, drag: !S.linked })}</div>` : `<div class="note">Esta unidade ainda não tem meta. Digite o valor acima ou volte para ${par ? esc(C.NODES[par].name) : 'a empresa'} e distribua a partir dela.</div>`}
      </section>`;
      if (has) {
        const fams = C.FAMS.map(f => {
          const key = id + ':' + f.key, cu = S.custom.has(key), pu = C.getFam(id, f, 'u'), pv = C.getFam(id, f, 'v'), open = S.famOpen.has(key);
          if (pu == null) return '';
          return `<div class="fl"><span class="fn">${esc(f.cat)}<small>${C.money(pv)}</small></span><span class="fv">${C.nf.format(pu)} un.</span>${bar(id, 'u', f, { sm: true, drag: cu })}
            <span style="display:flex;gap:6px;align-items:center;justify-content:flex-end"><span class="badge${cu ? ' cu' : ''}">${cu ? 'personalizada' : 'segue a divisão'}</span><button class="btn sm" data-cu="${f.key}">${cu ? 'Seguir a divisão' : 'Personalizar'}</button>${cu ? `<button class="ib" data-fo="${f.key}" aria-expanded="${open}" title="Modelo a modelo">${I.down}</button>` : ''}</span>
            ${cu && open ? `<div class="flx"><table><thead><tr><th></th>${f.ms.map(m => `<th>${m.id}</th>`).join('')}</tr></thead><tbody>${ch.map(c => `<tr><td><span style="display:inline-flex;gap:6px;align-items:center"><span class="dot" style="--c:${C.catOf(c.id)};width:8px;height:8px"></span>${esc(c.name)}</span></td>${f.ms.map(m => `<td><input class="cell" data-id="${c.id}" data-k="u:${m.id}" data-ctx="flx" inputmode="numeric" value="${C.get(c.id, 'u:' + m.id) != null ? C.nf.format(C.get(c.id, 'u:' + m.id)) : ''}" aria-label="${esc(c.name)} · ${m.id}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}</div>`;
        }).join('');
        html += `<section class="box sect"><div class="shd"><h3>Equipamentos por família</h3><span class="dim" style="font-size:12.5px">Cada família segue a divisão do valor. Personalize uma família para dividir diferente, por exemplo quando uma filial vende mais escavadeiras.</span></div>${fams || '<div class="note">Sem mix de equipamentos nesta unidade.</div>'}</section>`;
      }
      html += `<div class="ucards stagger">${ch.map((c, i) => card(c, i)).join('')}</div>`;
    } else {
      html += `<section class="box sect"><div class="shd"><h3>Modelos de ${esc(n.name)}</h3><span class="dim" style="font-size:12.5px">Unidades e R$ por modelo.</span><span class="sp"></span><span style="font-size:12.5px" data-lsum></span></div><div class="mlist">${C.FAMS.map(f => `<div class="box mfam"><h4>${esc(f.cat)}<span class="mono dim" style="font-weight:400" data-lf="${f.key}"></span></h4>${f.ms.map(m => `<div class="mrow2"><span>${m.id}</span><input class="cell" data-id="${id}" data-k="u:${m.id}" data-ctx="leaf" inputmode="numeric" value="${C.get(id, 'u:' + m.id) != null ? C.nf.format(C.get(id, 'u:' + m.id)) : ''}" aria-label="${m.id} · unidades"><input class="cell" data-id="${id}" data-k="v:${m.id}" data-ctx="leaf" inputmode="numeric" value="${C.get(id, 'v:' + m.id) != null ? C.nf.format(C.get(id, 'v:' + m.id)) : ''}" aria-label="${m.id} · R$"></div>`).join('')}</div>`).join('')}</div></section>`;
    }
    main.innerHTML = html;
    refresh();
    api.setTrailOn(leaf ? 4 : n.level + 1);
    if (src && src.flash) C.flashChanged(main, src.flash);
  }
  function card(c, i) {
    const own = C.get(c.id, 'v'), p = C.get(S.focus, 'v'), leaf = C.isLeaf(c.id);
    const top = C.FAMS.map(f => [f, C.getFam(c.id, f, 'u')]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return `<article class="box uc" style="--c:${C.catOf(c.id)};--i:${i};view-transition-name:vt-${c.id}">
      <div class="top"><span class="dot"></span><div class="tx"><b title="${esc(c.name)}">${esc(c.name)}</b><small>${leaf ? 'Vendedor' : `${C.LEADS[c.id] ? esc(C.LEADS[c.id]) + ' · ' : ''}${c.team} vendedor${c.team > 1 ? 'es' : ''}`}</small></div><span class="pcb" data-cpc="${c.id}">${shareTxt(own || 0, p)}</span></div>
      <div class="ins"><label class="fld"><span>R$</span><input class="cell" data-id="${c.id}" data-k="v" data-ctx="card" inputmode="numeric" value="${own != null ? C.nf.format(own) : ''}" aria-label="${esc(c.name)} · R$"></label><label class="fld"><input class="cell" data-id="${c.id}" data-k="u" data-ctx="card" inputmode="numeric" value="${C.get(c.id, 'u') != null ? C.nf.format(C.get(c.id, 'u')) : ''}" aria-label="${esc(c.name)} · unidades"><span style="padding:0 10px 0 0">un.</span></label></div>
      <div class="mini" data-cmini="${c.id}">${top.map(([f, u]) => `<span>${esc(f.short)} ${C.nf.format(u)}</span>`).join('') || '<span class="dim">sem modelos</span>'}</div>
      <div class="ft"><span data-cst="${c.id}"></span><button class="btn sm" data-open="${c.id}">${leaf ? 'Ver modelos' : 'Abrir'}${I.chev.replace('<svg', '<svg width="14" height="14"')}</button></div></article>`;
  }
  // atualização no lugar (enquanto arrasta ou digita)
  function refresh() {
    const id = S.focus, act = document.activeElement, leaf = C.isLeaf(id), par = C.PARENT[id], own = C.get(id, 'v');
    main.querySelectorAll('input.cell[data-id][data-k]').forEach(el => { if (el === act) return; const v = C.get(el.dataset.id, el.dataset.k); el.value = v != null ? C.nf.format(v) : ''; });
    main.querySelectorAll('.dv').forEach(dv => {
      const [pid, k, fk] = dv.dataset.dv.split('|'), fam = fk ? C.FAMS.find(f => f.key === fk) : null, g = segs(pid, k, fam), sm = dv.classList.contains('sm');
      const fmt = v => fam || k === 'u' ? C.nf.format(v) + (sm ? '' : ' un.') : C.money(v);
      g.ch.forEach((c, i) => { const s = dv.querySelector(`[data-sg="${c.id}"]`); if (!s) return; s.style.width = g.vs[i] / g.tot * 100 + '%'; s.title = `${c.name} · ${fmt(g.vs[i])} · ${shareTxt(g.vs[i], g.own)}`; if (sm) s.innerHTML = `<b>${C.nf.format(g.vs[i])}</b>`; else { const sm2 = s.querySelector('small'); if (sm2) sm2.textContent = `${fmt(g.vs[i])} · ${shareTxt(g.vs[i], g.own)}`; } });
      const r = dv.querySelector('[data-sg="rest"]'); if (r) { r.style.width = g.rest / g.tot * 100 + '%'; r.innerHTML = g.rest && !sm ? `<b>falta ${fmt(g.rest)}</b>` : ''; }
      let acc = 0; g.ch.forEach((c, i) => { acc += g.vs[i]; const h = dv.querySelector(`[data-h="${i}"]`); if (h) { h.style.left = acc / g.tot * 100 + '%'; h.setAttribute('aria-valuenow', Math.round(acc / g.tot * 100)); h.setAttribute('aria-valuetext', `${c.name}: ${shareTxt(g.vs[i], g.own)}`); } });
      dv.classList.toggle('over', g.sum > g.own && !!g.own);
    });
    const cov = leaf ? (par && C.get(par, 'v') ? (own || 0) / C.get(par, 'v') : 0) : (own ? C.sumK(id, 'v').s / own : 0);
    const hr = main.querySelector('[data-hring]'); if (hr) { hr.querySelector('svg').outerHTML = C.ring(cov, 116, 8); main.querySelector('[data-hpct]').textContent = leaf ? C.pct1(cov) : C.pct(cov); }
    const hg = main.querySelector('[data-hgap]'); if (hg) hg.innerHTML = leaf ? '' : ['v', 'u'].map(k => C.get(id, k) == null ? '' : C.gapTxt(id, k)).filter(Boolean).join(' · ');
    const sc = main.querySelector('[data-scale]'); if (sc) sc.textContent = C.money(own);
    C.kids(id).forEach(c => {
      const pc = main.querySelector(`[data-cpc="${c.id}"]`); if (pc) pc.textContent = shareTxt(C.get(c.id, 'v') || 0, own);
      const st = main.querySelector(`[data-cst="${c.id}"]`);
      if (st) { if (C.isLeaf(c.id)) st.innerHTML = C.get(c.id, 'v') != null ? `<span class="ok">com meta</span>` : '<span class="wa">sem meta</span>'; else { const o = C.get(c.id, 'v'); st.innerHTML = o == null ? '<span class="wa">sem meta</span>' : C.state(c.id, 'v') === 'full' ? `<span class="ok">dividida entre ${C.kids(c.id).length}</span>` : `<span class="wa">${C.pct(C.sumK(c.id, 'v').s / o)} dividida</span>`; } }
      const mi = main.querySelector(`[data-cmini="${c.id}"]`); if (mi) { const top = C.FAMS.map(f => [f, C.getFam(c.id, f, 'u')]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 3); mi.innerHTML = top.map(([f, u]) => `<span>${esc(f.short)} ${C.nf.format(u)}</span>`).join('') || '<span class="dim">sem modelos</span>'; }
    });
    if (leaf) { const ls = main.querySelector('[data-lsum]'); if (ls) { const mu = C.modelTotal(id, 'u'), mv = C.modelTotal(id, 'v'), ou = C.get(id, 'u'); ls.innerHTML = mu == null ? '<span class="dim">sem modelos</span>' : `Soma dos modelos: <b class="mono">${C.units(mu)} · ${C.money(mv)}</b> ${mu === ou && mv === own ? `<span class="ok">bate com a meta</span>` : `<span class="wa">diferente da meta</span>`}`; } }
    if (leaf) C.FAMS.forEach(f => { const el = main.querySelector(`[data-lf="${f.key}"]`); if (el) { const u = C.getFam(id, f, 'u'); el.textContent = u != null ? C.nf.format(u) + ' un.' : ''; } });
    nav.querySelectorAll('.nv').forEach(b => { const x = b.dataset.f, o = C.get(x, 'v'), lf = C.isLeaf(x), r = lf ? (o ? 1 : 0) : (o ? C.sumK(x, 'v').s / o : 0); b.querySelector('small').textContent = C.money(o); b.querySelector('svg').outerHTML = C.ring(r, 22, 12); });
  }

  /* ---------- seguir o R$: unidades e modelos ---------- */
  function follow(id) {
    const own = C.get(id, 'v'), ownU = C.get(id, 'u'), ch = C.kids(id);
    if (ownU != null && own) {
      const withV = ch.filter(c => C.get(c.id, 'v') != null), sv = withV.reduce((a, c) => a + C.get(c.id, 'v'), 0);
      const tu = Math.round(ownU * Math.min(1, sv / own)); const us = C.apportion(tu, withV.map(c => C.get(c.id, 'v')), 1);
      withV.forEach((c, i) => C.put(c.id, 'u', us[i])); ch.filter(c => !withV.includes(c)).forEach(c => C.put(c.id, 'u', null));
    }
    C.followModels(id, customFams(id));
  }
  function setFamFollow(id, f) {
    // uma família personalizada: R$ da família acompanha as unidades de cada um
    const ch = C.kids(id), pv = C.getFam(id, f, 'v'), pu = C.getFam(id, f, 'u') || 0; if (pv == null) return;
    const us = ch.map(c => C.getFam(c.id, f, 'u') || 0), su = us.reduce((a, b) => a + b, 0);
    const vs = C.apportion(Math.round(pv * (pu ? Math.min(1, su / pu) : 0) / 1000) * 1000, us, 1000); C.famRows(id, f, 'v', vs);
  }

  /* ---------- arrastar divisórias ---------- */
  let drag = null;
  function startDrag(h, e) {
    const dv = h.closest('.dv'), [pid, k, fk] = dv.dataset.dv.split('|'), fam = fk ? C.FAMS.find(f => f.key === fk) : null, i = +h.dataset.h;
    const g = segs(pid, k, fam); if (!g.own) return;
    C.snapshot(); drag = { dv, h, pid, k, fam, i, g, rect: dv.getBoundingClientRect(), before: g.vs.slice(0, i).reduce((a, b) => a + b, 0) };
    dv.classList.add('dragging'); h.classList.add('act'); h.setPointerCapture && e && h.setPointerCapture(e.pointerId);
    const tip = document.createElement('div'); tip.className = 'dvtip'; dv.appendChild(tip); drag.tip = tip;
  }
  function setBoundary(d, val) {
    const { g, i, pid, k, fam } = d, L = g.ch[i], R = g.ch[i + 1], unit = k === 'v' && !fam ? (g.own >= 1e8 ? 100000 : 10000) : 1;
    const pair = g.vs[i] + (R ? g.vs[i + 1] : g.rest);
    let nl = Math.round(Math.max(0, Math.min(pair, val - d.before)) / unit) * unit; nl = Math.min(nl, pair);
    C.flowBelow(pid, () => {
      if (fam) {
        const rows = g.ch.map((c, j) => j === i ? nl : R && j === i + 1 ? pair - nl : g.vs[j]);
        C.famRows(pid, fam, k, rows); setFamFollow(pid, fam);
        g.ch.forEach(c => { if (C.modelTotal(c.id, 'u') != null) { C.put(c.id, 'u', C.modelTotal(c.id, 'u')); C.put(c.id, 'v', C.modelTotal(c.id, 'v')); } });
      } else { C.put(L.id, k, nl); if (R) C.put(R.id, k, pair - nl); if (k === 'v' && S.linked) follow(pid); else C.followModels(pid, customFams(pid)); }
    });
    d.g = segs(pid, k, fam);
    if (d.tip) { const acc = d.before + nl; d.tip.style.left = acc / d.g.tot * 100 + '%'; d.tip.textContent = `${L.name.split(' ').slice(-1)[0]} ${shareTxt(nl, g.own)}${R ? ` · ${R.name.split(' ').slice(-1)[0]} ${shareTxt(pair - nl, g.own)}` : ''}`; }
    C.changed(false, { drag: true });
  }
  main.addEventListener('pointerdown', e => { const h = e.target.closest('.hd'); if (!h) return; e.preventDefault(); startDrag(h, e); });
  main.addEventListener('pointermove', e => { if (!drag) return; const x = Math.max(0, Math.min(drag.rect.width, e.clientX - drag.rect.left)); setBoundary(drag, x / drag.rect.width * drag.g.tot); });
  const endDrag = () => { if (!drag) return; const d = drag; drag = null; d.dv.classList.remove('dragging'); d.h.classList.remove('act'); d.tip && d.tip.remove(); C.say('Divisão ajustada.'); C.changed(true); setTimeout(() => { const h = main.querySelector(`.dv[data-dv="${d.dv.dataset.dv}"] [data-h="${d.i}"]`); if (h && document.activeElement === document.body) h.focus({ preventScroll: true }); }, 0); };
  main.addEventListener('pointerup', endDrag); main.addEventListener('pointercancel', endDrag);
  main.addEventListener('keydown', e => {
    const h = e.target.closest('.hd'); if (!h || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault();
    const dv = h.closest('.dv'), [pid, k, fk] = dv.dataset.dv.split('|'), fam = fk ? C.FAMS.find(f => f.key === fk) : null, g = segs(pid, k, fam), i = +h.dataset.h;
    C.snapshot(); const d = { g, i, pid, k, fam, before: g.vs.slice(0, i).reduce((a, b) => a + b, 0) };
    const step = g.own * (e.shiftKey ? 0.05 : 0.01) * (e.key === 'ArrowLeft' ? -1 : 1);
    setBoundary(d, d.before + g.vs[i] + step); C.changed(true);
    const nh = main.querySelector(`.dv[data-dv="${dv.dataset.dv}"] [data-h="${i}"]`); if (nh) nh.focus({ preventScroll: true });
  });

  /* ---------- cliques ---------- */
  const focusTo = (id, how) => {
    if (id === S.focus) return; const go = () => { S.focus = id; render(true); };
    if (document.startViewTransition && !RM) document.startViewTransition(go); else { go(); main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter'); }
    if (how !== 'nav') scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' });
  };
  nav.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) focusTo(b.dataset.f, 'nav'); });
  main.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset, id = S.focus, n = C.NODES[id];
    if (d.f) return focusTo(d.f);
    if (d.open) return focusTo(d.open);
    if (d.q === 'equal' || d.q === 'team') return C.act(`${n.name}: ${d.q === 'equal' ? 'partes iguais' : 'pela equipe'}.`, () => { C.flowBelow(id, () => C.distribute(id, C.KEYS, d.q)); customFams(id).forEach(f => S.custom.delete(id + ':' + f.key)); });
    if (d.q === 'gap') return C.act(`${n.name}: o que faltava foi distribuído.`, () => C.flowBelow(id, () => { ['v', 'u'].forEach(k => C.fillGap(id, k, 'team')); C.modelsInto(id, 'value', true); }));
    if (d.q === 'clear') return C.act(`${n.name}: divisão limpa.`, () => C.clearBelow(id));
    if (d.q === 'copy') return api.menu(t, [{ head: 'Copiar 100% para uma só (fatura por ela)' }, ...C.kids(id).map(c => ({ label: c.name, fn: () => C.act(`100% de ${n.name} em ${c.name}.`, () => C.flowBelow(id, () => C.copyAll(id, c.id))) }))]);
    if (d.cu) { const f = C.FAMS.find(x => x.key === d.cu), key = id + ':' + f.key; if (S.custom.has(key)) { S.custom.delete(key); C.act(`${f.cat} volta a seguir a divisão.`, () => C.followModels(id, customFams(id))); } else { S.custom.add(key); S.famOpen.add(key); render(true); } return; }
    if (d.fo) { const key = id + ':' + d.fo; S.famOpen.has(key) ? S.famOpen.delete(key) : S.famOpen.add(key); return render(true); }
  });
  main.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'cLink') { S.linked = t.checked; if (S.linked) C.act('Unidades e modelos seguem o R$.', () => follow(S.focus)); else render(true); return; }
    // digitou o R$ de um filho com "seguem o R$" ligado: unidades e modelos acompanham
    if (t.matches('[data-flow]')) { C.UI.flow = t.checked; C.save(); C.toast(C.UI.flow ? 'Ao mudar uma meta, os níveis abaixo acompanham.' : 'Os níveis abaixo ficam como estão quando uma meta muda.'); return; }
    if (t.matches('input.cell[data-ctx="card"]')) { if (t.dataset.k === 'v' && S.linked) follow(S.focus); C.rescaleFromSnap(t.dataset.id); C.changed(true); }
    if (t.matches('input.cell[data-ctx="flx"]')) { const f = C.famOf(t.dataset.k.slice(2)); setFamFollow(S.focus, f); C.changed(true); }
    if (t.matches('input.cell[data-ctx="hero"]')) { C.rescaleFromSnap(S.focus); C.changed(true); }
  });

  render(true);
  return {
    render,
    onLevel(l) { const t = l === 0 ? 'emp' : (C.LEVELS[l - 1][0] || {}).id; if (t) focusTo(t); },
    goto(id) { focusTo(id); },
    unmount() { drag = null; }
  };
}
