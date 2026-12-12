/* Opção A · Planilha em cascata: toda a estrutura numa grade, com teclado de planilha e colar do Excel */
import * as C from './core.js';
const { esc, I } = C;

const S = { open: null, famOpen: new Set(), fm: 'u', depth: 4, q: '' };
const SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const LC = ['var(--jv-brand)', 'var(--jv-violet)', 'var(--jv-teal)', 'var(--jv-arc)', 'var(--jv-fg-3)'];

export function mount(root, api) {
  if (!S.open) S.open = new Set(Object.keys(C.NODES).filter(id => !C.isLeaf(id)));
  root.innerHTML = `<section class="oa">
    <div class="ohead">
      <div class="t"><h2><b>A</b>Planilha em cascata</h2><p>Tudo numa grade: digite, cole do Excel ou use Distribuir em cada linha.</p></div>
      <div class="sp"></div>
      <div class="tools">
        <label class="search">${SEARCH}<input type="search" id="aQ" placeholder="Buscar unidade ou vendedor" aria-label="Buscar unidade ou vendedor"></label>
        <div class="seg sm" id="aDepth" role="group" aria-label="Mostrar até"><button data-d="3">Até filiais</button><button data-d="4">Até vendedores</button></div>
        <div class="seg sm" id="aFm" role="group" aria-label="Equipamentos em"><button data-fm="u">Equip. em un.</button><button data-fm="v">Equip. em R$</button></div>
        <button class="btn sm" id="aMods"></button>
        <label class="chk" title="Ao mudar a meta de uma linha, a divisão abaixo dela acompanha na mesma proporção"><input type="checkbox" data-flow${C.UI.flow ? ' checked' : ''}><span class="sw"></span>Níveis abaixo acompanham</label>
        <button class="btn gbtn" id="aAll" aria-haspopup="menu" aria-expanded="false">${I.spark.replace('<svg', '<svg width="16" height="16"')}Distribuir tudo${I.down.replace('<svg', '<svg width="14" height="14"')}</button>
      </div>
    </div>
    <div class="ahint"><span><span class="kbd">Enter</span> desce · <span class="kbd">↑</span><span class="kbd">↓</span><span class="kbd">←</span><span class="kbd">→</span> navegam · <span class="kbd">Ctrl</span>+<span class="kbd">V</span> cola um bloco do Excel</span><span>Clique numa família no cabeçalho para abrir os modelos.</span><span>Sublinhado: <span class="ok">verde fecha</span>, <span class="wa">amarelo falta</span>, <span class="cr">vermelho excede</span>.</span></div>
    <div class="gwrap" id="aWrap"><table class="gt" id="aT"></table></div>
  </section>`;
  const T = root.querySelector('#aT'), wrap = root.querySelector('#aWrap');
  const P = () => { const m = {}; C.pendings().forEach(p => m[p.id] = p.ks); return m; };

  function famState(id, f, pre) {
    const own = C.getFam(id, f, pre); if (C.isLeaf(id) || own == null) return '';
    const s = C.kids(id).reduce((a, c) => a + (C.getFam(c.id, f, pre) || 0), 0); return s === own ? 'full' : s > own ? 'over' : 'part';
  }
  const stCls = (id, k) => { if (C.isLeaf(id)) return ''; const s = C.state(id, k); return s === 'none' ? '' : 'st-' + s; };
  function cols() { const out = []; C.FAMS.forEach(f => { if (S.famOpen.has(f.key)) f.ms.forEach(m => out.push({ k: S.fm + ':' + m.id, m, f })); else out.push({ fam: f }); }); return out; }
  function rows() {
    const out = [], q = S.q.trim().toLowerCase(), match = n => !q || n.name.toLowerCase().includes(q);
    const keep = new Set(); if (q) Object.values(C.NODES).forEach(n => { if (match(n)) C.pathTo(n.id).forEach(x => keep.add(x)); });
    (function walk(n) {
      if (n.level > S.depth) return; if (q && !keep.has(n.id)) return;
      out.push(n); if ((S.open.has(n.id) || q) && n.children) n.children.forEach(walk);
    })(C.ORG);
    return { out, hit: id => q && match(C.NODES[id]) };
  }
  function head(cs) {
    const r1 = [`<th class="c0" rowspan="2"><span class="lbl">Unidade</span></th><th class="grp" colspan="2"><span class="lbl">Meta</span></th><th rowspan="2" style="text-align:left;min-width:170px"><span class="lbl">Situação</span></th>`], r2 = ['<th class="num-h"><span class="lbl">R$</span></th><th class="num-h"><span class="lbl">un.</span></th>'];
    C.FAMS.forEach(f => {
      const open = S.famOpen.has(f.key), tot = C.getFam('emp', f, S.fm);
      r1.push(`<th class="famh${open ? ' open' : ''}" ${open ? `colspan="${f.ms.length}"` : 'rowspan="2"'}><button data-fam-t="${f.key}" aria-expanded="${open}" title="${open ? 'Fechar' : 'Abrir'} os modelos de ${esc(f.cat)}"><span class="fn">${I.chev}${esc(f.short)}</span><small>${f.ms.length} modelo${f.ms.length > 1 ? 's' : ''}${tot != null ? ' · ' + C.fmtK(S.fm, tot) : ''}</small></button></th>`);
      if (open) f.ms.forEach(m => r2.push(`<th class="mh">${m.id}<small>${S.fm === 'u' ? 'un.' : 'R$'}</small></th>`));
    });
    return `<thead><tr>${r1.join('')}</tr><tr class="r2">${r2.join('')}</tr></thead>`;
  }
  function body(cs) {
    const { out, hit } = rows(), pd = P();
    return '<tbody>' + out.map((n, r) => {
      const id = n.id, leaf = C.isLeaf(id), kids = C.kids(id), par = C.PARENT[id];
      const sub = n.level === 0 ? 'Meta da empresa' : leaf ? (par && C.get(par, 'v') && C.get(id, 'v') != null ? `${C.pct1(C.get(id, 'v') / C.get(par, 'v'))} da ${C.NODES[par].name.replace('Filial ', 'filial ')}` : 'Vendedor') : `${C.LEADS[id] ? esc(C.LEADS[id]) + ' · ' : ''}${n.team} vendedor${n.team > 1 ? 'es' : ''}`;
      let st;
      if (leaf) st = `<span class="st dim">${C.get(id, 'v') == null && C.get(id, 'u') == null ? '<span class="wa">sem meta</span>' : 'meta individual'}</span>`;
      else {
        const own = C.get(id, 'v'), cov = own ? C.sumK(id, 'v').s / own : 0, s = C.state(id, 'v');
        const parts = []; ['v', 'u'].forEach(k => { const o = C.get(id, k); if (o == null) return; const g = o - C.sumK(id, k).s; if (g) parts.push(g > 0 ? `<span class="wa">falta ${C.fmtK(k, g)}</span>` : `<span class="cr">excede ${C.fmtK(k, -g)}</span>`); });
        const mk = (pd[id] || []).filter(k => k.includes(':')).length; if (mk) parts.push(`<span class="wa">modelos</span>`);
        st = `<div class="stx"><div class="meter"><span class="${s === 'full' ? 'full' : s === 'over' ? 'over' : ''}" style="width:${Math.min(100, cov * 100)}%"></span></div><span class="st">${own == null ? '<span class="dim">sem meta</span>' : parts.length ? parts.join(' · ') : `<span class="ok">fechado em ${kids.length} ${C.childWord(n, kids.length > 1)}</span>`}</span></div>`;
      }
      const inp = (k, c, extra = '', cls = '') => `<input class="cell ${cls}" data-id="${id}" data-k="${k}"${extra} data-r="${r}" data-c="${c}" inputmode="numeric" value="${C.get(id, k) != null && !extra ? C.nf.format(C.get(id, k)) : ''}" aria-label="${esc(n.name)} · ${C.mlabel(k)}">`;
      const fc = cs.map((c, j) => {
        if (c.fam) { const v = C.getFam(id, c.fam, S.fm), s = famState(id, c.fam, S.fm); return `<td class="fc"><input class="cell${s ? ' st-' + s : ''}" data-id="${id}" data-k="${S.fm}" data-fam="${c.fam.key}" data-r="${r}" data-c="${j + 2}" inputmode="numeric" value="${v != null ? C.nf.format(v) : ''}" aria-label="${esc(n.name)} · ${esc(c.fam.cat)} · ${S.fm === 'u' ? 'unidades' : 'R$'}"></td>`; }
        return `<td class="mc">${inp(c.k, j + 2, '', stCls(id, c.k))}</td>`;
      }).join('');
      return `<tr class="lv${n.level}${hit(id) ? ' hit' : ''}" style="--lc:${n.level === 0 ? 'var(--jv-brand)' : C.catOf(id)}">
        <td class="c0"><div class="nm" style="--d:${n.level}">${kids.length && n.level < S.depth ? `<button class="tog" data-tog="${id}" aria-expanded="${S.open.has(id)}" aria-label="${S.open.has(id) ? 'Recolher' : 'Expandir'} ${esc(n.name)}">${I.chev}</button>` : '<span class="tog no"></span>'}
          <div class="who">${leaf ? '' : `<span class="tag" style="--lc:${LC[n.level]}">${C.LV[n.level]}</span>`}<b title="${esc(n.name)}">${esc(n.name)}</b><small>${sub}</small></div>
          ${leaf ? '' : `<button class="btn sm rb" data-dist="${id}" aria-haspopup="menu" aria-expanded="false" aria-label="Distribuir ${esc(n.name)}"><span class="rbt">Distribuir</span>${I.down.replace('<svg', '<svg width="12" height="12"')}</button>`}</div></td>
        <td class="cv">${inp('v', 0, '', stCls(id, 'v'))}</td><td class="cu">${inp('u', 1, '', stCls(id, 'u'))}</td>
        <td class="cs">${st}</td>${fc}</tr>`;
    }).join('') + '</tbody>';
  }
  function foot(cs) {
    const L = C.LEAF, sv = C.levelSum(L, 'v'), su = C.levelSum(L, 'u'), top = C.get('emp', 'v');
    const fsum = c => { let s = 0; C.LEVELS[L].forEach(x => { s += c.fam ? (C.getFam(x.id, c.fam, S.fm) || 0) : (C.get(x.id, c.k) || 0); }); return C.nf.format(s); };
    return `<tfoot><tr><td class="c0"><b style="font-size:12.5px">Soma dos vendedores</b> <span class="dim" style="font-size:11.5px">· ${sv.n}/${C.LEVELS[L].length} com meta</span></td><td class="ro">${C.nf.format(sv.s)}</td><td class="ro">${C.nf.format(su.s)}</td><td class="ro" style="text-align:left">${top ? C.pct(sv.s / top) + ' da empresa' : ''}</td>${cs.map(c => `<td class="ro">${fsum(c)}</td>`).join('')}</tr></tfoot>`;
  }
  function render(full, src) {
    const cs = cols();
    C.keepFocus(() => { const sl = wrap.scrollLeft, st = wrap.scrollTop; T.innerHTML = head(cs) + body(cs) + foot(cs); wrap.scrollLeft = sl; wrap.scrollTop = st; });
    root.querySelectorAll('#aDepth button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.d === S.depth)));
    root.querySelectorAll('#aFm button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.fm === S.fm)));
    root.querySelector('#aMods').textContent = S.famOpen.size === C.FAMS.length ? 'Fechar modelos' : 'Abrir todos os modelos';
    if (src && src.flash) C.flashChanged(T, src.flash);
  }

  /* ---------- ações ---------- */
  function rowMenu(btn, id) {
    const n = C.NODES[id], ch = C.kids(id), w = C.childWord(n, ch.length > 1), own = C.get(id, 'v'), ownU = C.get(id, 'u');
    const has = own != null || ownU != null, nm = esc(n.name);
    const items = [{ head: has ? `Dividir ${C.money(own)} · ${C.units(ownU)}` : 'Esta linha ainda não tem meta' }];
    if (ch.length === 1) items.push({ label: `Copiar 100% para ${ch[0].name}`, sub: 'A unidade de baixo assume toda a meta, com os modelos', disabled: !has, fn: () => C.act(`100% de ${n.name} em ${ch[0].name}.`, () => C.copyAll(id, ch[0].id)) });
    else {
      items.push({ label: `Igual entre os ${ch.length} ${w}`, sub: 'Valor, unidades e modelos', disabled: !has, fn: () => C.act(`${n.name}: dividido igual entre ${ch.length} ${w}.`, () => C.distribute(id, C.KEYS, 'equal')) });
      if (n.level < 3) items.push({ label: 'Pelo tamanho da equipe', sub: 'Proporcional ao número de vendedores', disabled: !has, fn: () => C.act(`${n.name}: dividido pela equipe.`, () => C.distribute(id, C.KEYS, 'team')) });
      items.push({ label: 'Completar só o que falta', sub: 'Mantém o que já foi digitado', disabled: !has, fn: () => C.act(`${n.name}: diferença distribuída.`, () => { ['v', 'u'].forEach(k => C.fillGap(id, k, 'team')); C.modelsInto(id, 'value', true); }) });
      items.push({ sep: 1 }, { head: 'Copiar 100% para uma só (fatura por ela)' });
      ch.slice(0, 6).forEach(c => items.push({ label: c.name, disabled: !has, fn: () => C.act(`100% de ${n.name} em ${c.name}.`, () => C.copyAll(id, c.id)) }));
    }
    items.push({ sep: 1 });
    if (n.level < 3) items.push({ label: 'Em cascata até os vendedores', sub: 'Divide este nível e todos abaixo pela equipe', disabled: !has, fn: () => C.act(`${n.name}: cascata até os vendedores.`, () => C.cascade(id, 'team')) });
    items.push({ label: 'Somar a meta a partir dos de baixo', sub: 'De baixo para cima', fn: () => C.act(`${n.name}: meta = soma dos ${w}.`, () => C.seedFromChildren(id)) });
    items.push({ label: `Limpar os ${w}`, fn: () => C.act(`${nm}: ${w} limpos.`, () => C.clearBelow(id)) });
    api.menu(btn, items);
  }
  root.querySelector('#aAll').onclick = e => api.menu(e.currentTarget, [
    { head: 'Do topo até os vendedores' },
    { label: 'Completar tudo o que falta, pela equipe', sub: 'Mantém o que já foi digitado', fn: () => C.act('Tudo completado pela equipe.', () => C.fillAll('team')) },
    { label: 'Completar tudo o que falta, igual', sub: 'Partes iguais entre irmãos', fn: () => C.act('Tudo completado em partes iguais.', () => C.fillAll('equal')) },
    { sep: 1 },
    { label: 'Refazer tudo a partir da empresa, pela equipe', sub: 'Sobrescreve diretorias até vendedores', fn: () => C.act('Cascata refeita pela equipe.', () => C.cascade('emp', 'team')) },
    { label: 'Refazer tudo a partir da empresa, igual', sub: 'Sobrescreve diretorias até vendedores', fn: () => C.act('Cascata refeita em partes iguais.', () => C.cascade('emp', 'equal')) }
  ]);
  root.querySelector('[data-flow]').onchange = e => { C.UI.flow = e.target.checked; C.save(); C.toast(C.UI.flow ? 'Ao mudar uma meta, os níveis abaixo acompanham.' : 'Os níveis abaixo ficam como estão quando uma meta muda.'); };
  root.querySelector('#aMods').onclick = () => { if (S.famOpen.size === C.FAMS.length) S.famOpen.clear(); else C.FAMS.forEach(f => S.famOpen.add(f.key)); render(true); };
  root.querySelector('#aDepth').onclick = e => { const b = e.target.closest('button'); if (b) { S.depth = +b.dataset.d; render(true); } };
  root.querySelector('#aFm').onclick = e => { const b = e.target.closest('button'); if (b) { S.fm = b.dataset.fm; render(true); } };
  const q = root.querySelector('#aQ'); q.value = S.q; q.oninput = () => { S.q = q.value; render(true); };
  T.addEventListener('click', e => {
    const t = e.target.closest('[data-tog]'); if (t) { const id = t.dataset.tog; S.open.has(id) ? S.open.delete(id) : S.open.add(id); render(true); return; }
    const f = e.target.closest('[data-fam-t]'); if (f) { const k = f.dataset.famT; S.famOpen.has(k) ? S.famOpen.delete(k) : S.famOpen.add(k); render(true); return; }
    const d = e.target.closest('[data-dist]'); if (d) rowMenu(d, d.dataset.dist);
  });
  // teclado de planilha
  T.addEventListener('change', e => { const t = e.target; if (t.matches('input.cell') && !C.isLeaf(t.dataset.id) && C.UI.flow) { C.rescaleFromSnap(t.dataset.id); C.changed(true); } });
  const cellAt = (r, c) => T.querySelector(`input[data-r="${r}"][data-c="${c}"]`);
  T.addEventListener('keydown', e => {
    const t = e.target; if (!t.matches('input.cell')) return; const r = +t.dataset.r, c = +t.dataset.c; let n = null;
    if (e.key === 'Enter') n = cellAt(r + (e.shiftKey ? -1 : 1), c);
    else if (e.key === 'ArrowDown') n = cellAt(r + 1, c);
    else if (e.key === 'ArrowUp') n = cellAt(r - 1, c);
    else if (e.key === 'ArrowRight' && t.selectionStart === t.value.length && t.selectionEnd === t.value.length) n = cellAt(r, c + 1);
    else if (e.key === 'ArrowLeft' && t.selectionStart === 0 && t.selectionEnd === 0) n = cellAt(r, c - 1);
    else if (e.key === 'Delete' && t.selectionStart === 0 && t.selectionEnd === t.value.length) { e.preventDefault(); t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (n) { e.preventDefault(); n.focus(); }
    else if (e.key === 'Enter') e.preventDefault();
  });
  // colar um bloco do Excel (tabulações e quebras de linha)
  T.addEventListener('paste', e => {
    const t = e.target; if (!t.matches('input.cell')) return; const txt = (e.clipboardData || window.clipboardData).getData('text');
    if (!/[\t\n]/.test(txt.trim())) return; e.preventDefault();
    const grid = txt.replace(/\r/g, '').replace(/\n$/, '').split('\n').map(l => l.split('\t'));
    const r0 = +t.dataset.r, c0 = +t.dataset.c; const tgt = [];
    grid.forEach((line, i) => line.forEach((v, j) => { const el = cellAt(r0 + i, c0 + j); if (el) tgt.push([el.dataset.id, el.dataset.k, el.dataset.fam, C.digits(v.replace(/,\d{1,2}$/, ''))]); }));
    C.act(`Colado: ${tgt.length} célula${tgt.length > 1 ? 's' : ''}.`, () => tgt.forEach(([id, k, fam, v]) => { if (fam) C.setFam(id, C.FAMS.find(f => f.key === fam), k, v); else C.put(id, k, v); }));
  });

  render(true);
  return {
    render,
    onLevel(l) { S.depth = Math.max(3, l); S.q = ''; q.value = ''; render(true); const r = T.querySelector(`tr.lv${l} input[data-k="v"]`); if (r) { r.closest('tr').scrollIntoView({ block: 'center', behavior: 'smooth' }); r.focus({ preventScroll: true }); } api.setTrailOn(l); },
    goto(id) { C.pathTo(id).forEach(x => S.open.add(x)); if (C.NODES[id].level > S.depth) S.depth = 4; render(true); const el = T.querySelector(`input[data-id="${id}"][data-k="v"]`); if (el) { el.closest('tr').scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true }); } },
    unmount() { }
  };
}
