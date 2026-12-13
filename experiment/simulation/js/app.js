/* app.js: UI for the cache simulator (write policies, miss classification, stride, AMAT). */
(function () {
  'use strict';
  const E = window.CacheEngine, C = window.Charts;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pct = (x) => (x * 100).toFixed(1).replace(/\.0$/, '') + '%';
  const hex = (n) => '0x' + n.toString(16).toUpperCase();
  const outcome = (r) => (r.hit ? 'hit' : r.missType);
  const COL = { hit: '#10b981', compulsory: '#3b82f6', capacity: '#f59e0b', conflict: '#ef4444' };
  const PCOL = { 'WT+WA': '#8b5cf6', 'WT+NWA': '#0ea5e9', 'WB+WA': '#f97316', 'WB+NWA': '#64748b' };

  /* ---------------- configuration ---------------- */
  const opts = (sel, vals, cur, f) => { sel.innerHTML = vals.map((v) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${f ? f(v) : v}</option>`).join(''); };
  function assocOptions(cur) {
    const nb = +$('cfgCache').value / +$('cfgBlock').value;
    const vals = [1, 2, 4, 8, 16].filter((a) => a < nb).concat(['full']);
    opts($('cfgAssoc'), vals, vals.map(String).includes(String(cur)) ? cur : 1, (a) => (a === 'full' ? 'fully assoc.' : a === 1 ? 'direct (1-way)' : a + '-way'));
  }
  function setCache(c, b, a) {
    opts($('cfgCache'), [16, 32, 64, 128, 256, 512, 1024, 2048, 4096], c, (v) => v + ' B');
    opts($('cfgBlock'), [4, 8, 16, 32, 64], b, (v) => v + ' B');
    assocOptions(a);
  }
  function base() {
    const a = $('cfgAssoc').value;
    return {
      cacheBytes: +$('cfgCache').value, blockBytes: +$('cfgBlock').value, wordBytes: 4,
      assoc: a === 'full' ? 'full' : +a, repl: $('cfgRepl').value, addrBits: Math.min(32, Math.max(8, +$('cfgAddr').value || 16)),
      hitTime: Math.max(1, +$('cfgHit').value || 1), memTime: Math.max(1, +$('cfgMem').value || 1),
      missPenalty: Math.max(1, +$('cfgMP').value || 1), writeBuffer: $('cfgWB').checked,
    };
  }
  const cfg = (x) => E.normalize(Object.assign(base(), { write: 'WB', alloc: 'WA' }, x || {}));
  function derived() {
    const c = cfg();
    $('cfgDerived').innerHTML = c.errors.length ? `<span class="err">${esc(c.errors.join('; '))}</span>`
      : `S = ${c.numSets} sets × ${c.ways} way · tag ${c.tagBits} | index ${c.indexBits} | offset ${c.offsetBits} bits`;
    return !c.errors.length;
  }
  const hooks = [];
  function changed() { if (!derived()) return; hooks.forEach((f) => f()); }

  /* ---------------- tabs ---------------- */
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === b));
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === 'p-' + b.dataset.tab));
  }));

  /* ---------------- shared renderers ---------------- */
  function cacheTable(cache, last) {
    const c = cache.cfg; let rows = '', empty = 0;
    for (let s = 0; s < c.numSets; s++) cache.sets[s].forEach((l, w) => {
      if (!l.valid) { empty++; return; }
      const f = last && last.index === s && last.way === w;
      rows += `<tr class="${f ? 'flash' : ''}"><td class="n">${s}</td>${c.ways > 1 ? `<td class="n">${w}</td>` : ''}<td class="n"><span class="${l.dirty ? 'd1' : ''}">${l.dirty ? 1 : 0}</span></td><td class="m">${hex(l.tag)}</td><td class="m">B${l.blockAddr}</td></tr>`;
    });
    return `<div class="tablewrap"><table><tr><th class="n">set</th>${c.ways > 1 ? '<th class="n">way</th>' : ''}<th class="n">D</th><th>tag</th><th>block</th></tr>${rows || '<tr><td colspan="5" class="muted">empty</td></tr>'}</table></div>` +
      (empty && rows ? `<div class="muted" style="margin-top:.25rem">${empty} invalid line(s) not shown</div>` : '');
  }
  function parse(id, errId) {
    try { const t = E.parseTrace($(id).value); $(errId).className = 'hint'; $(errId).textContent = `${t.length} accesses`; return t; }
    catch (e) { $(errId).className = 'hint err'; $(errId).textContent = e.message; return []; }
  }
  const addrLine = (r) => `${r.op} ${hex(r.addr)} = <span class="f tag">tag ${hex(r.tag)}</span><span class="f idx">set ${r.index}</span><span class="f off">offset ${r.offset}</span> → block B${r.blockAddr}`;

  /* ================= 1. WRITE POLICIES ================= */
  const W_PRESETS = {
    tc1: 'R 0x00\nW 0x04\nW 0x40\nR 0x00\nW 0x14\nR 0x14',
    rmw: Array.from({ length: 3 }, () => [0, 4, 8, 12].map((a) => `R ${hex(a)}\nW ${hex(a)}`).join('\n')).join('\n'),
    once: Array.from({ length: 12 }, (_, i) => `W ${hex(i * 16)}`).join('\n'),
    hot: ['R 0x20'].concat(Array(8).fill('W 0x20')).join('\n'),
  };
  const w = { trace: [], pos: 0, caches: [], last: [] };
  function wReset() { w.trace = parse('wTrace', 'wErr'); w.pos = 0; w.last = []; w.caches = E.POLICIES.map((p) => new E.Cache(cfg({ write: p.write, alloc: p.alloc }))); wRender(); }
  function wStep() { if (w.pos >= w.trace.length) return false; const t = w.trace[w.pos++]; w.last = w.caches.map((c) => c.access(t.addr, t.op === 'W')); return true; }
  function wTotals(cache) {
    const s = cache.summary(), fl = $('wFlush').checked ? s.dirtyAtEnd : 0;
    return { ...s, wbF: s.blocksWrittenBack + fl, bw: s.bytesWritten + fl * cache.cfg.blockBytes, cyc: s.cycles + fl * cache.cfg.missPenalty };
  }
  function wRender() {
    const r0 = w.last[0];
    $('wCur').innerHTML = r0 ? `#${r0.n}: ${addrLine(r0)}` : 'No access yet. Press Step.';
    $('wBar').innerHTML = w.trace.map((t, i) => `<span class="${i === w.pos - 1 ? 'cur' : i < w.pos ? 'done' : ''}">${t.op} ${hex(t.addr)}</span>`).join('');
    const T = w.caches.map(wTotals);
    $('wGrid').innerHTML = E.POLICIES.map((p, i) => {
      const r = w.last[i], t = T[i];
      return `<div class="card pol" style="border-top:3px solid ${PCOL[p.short]}">
        <h4>${p.name}<small>${p.short}</small></h4>
        <div class="act">${r ? `<span class="tag-o ${outcome(r)}">${outcome(r)}</span> ${esc(r.actions.join('; '))} <b>(${r.cycles} cycle${r.cycles === 1 ? '' : 's'})</b>` : '—'}</div>
        ${cacheTable(w.caches[i], r)}
        <div class="counters"><span>hits<b>${t.hits}</b></span><span>misses<b>${t.misses}</b></span><span>bytes read<b>${t.bytesRead}</b></span><span>bytes written<b>${t.bw}</b></span></div>
      </div>`;
    }).join('');
    const minB = Math.min(...T.map((t) => t.bytesRead + t.bw));
    $('wTable').innerHTML = '<tr><th>policy</th><th class="n">hits</th><th class="n">misses</th><th class="n">blocks fetched</th><th class="n">words to memory</th><th class="n">write-backs</th><th class="n">dirty now</th><th class="n">traffic (B)</th><th class="n">cycles</th><th class="n">AMAT</th></tr>' +
      E.POLICIES.map((p, i) => { const t = T[i]; return `<tr class="${w.pos && t.bytesRead + t.bw === minB ? 'best' : ''}"><td>${p.short}</td><td class="n">${t.hits}</td><td class="n">${t.misses}</td><td class="n">${t.blocksFetched}</td><td class="n">${t.wordsWrittenToMem}</td><td class="n">${t.wbF}</td><td class="n">${t.dirtyAtEnd}</td><td class="n">${t.bytesRead + t.bw}</td><td class="n">${t.cyc}</td><td class="n">${t.accesses ? (t.cyc / t.accesses).toFixed(2) : '—'}</td></tr>`; }).join('');
    C.bars($('wChart'), { width: 900, height: 240, groups: E.POLICIES.map((p) => p.short), yLabel: 'bytes', series: [
      { name: 'read from memory', color: '#3b82f6', values: T.map((t) => t.bytesRead) },
      { name: 'written to memory', color: '#f97316', values: T.map((t) => t.bw) }] });
  }
  $('wPreset').addEventListener('change', () => {
    $('wTrace').value = W_PRESETS[$('wPreset').value];
    if ($('wPreset').value === 'tc1') { setCache(64, 16, 1); $('cfgHit').value = 1; $('cfgMem').value = 10; $('cfgMP').value = 40; $('cfgWB').checked = false; changed(); } else wReset();
  });
  $('wTrace').addEventListener('change', wReset);
  $('wReset').addEventListener('click', wReset);
  $('wStep').addEventListener('click', () => { wStep(); wRender(); });
  $('wRun').addEventListener('click', () => { while (wStep()); wRender(); });
  $('wFlush').addEventListener('change', wRender);

  /* ================= 2. MISS CLASSIFICATION ================= */
  function mPresetTrace(name) {
    const c = cfg(), N = c.numBlocks, S = c.numSets, B = c.blockBytes;
    const blocks = name === 'tc2' ? [0, 1, 2, 3, 4, 0, 8, 0, 1, 4]
      : name === 'ping' ? [0, S, 0, S, 0, S]
      : [].concat(...Array.from({ length: 3 }, () => Array.from({ length: N + 1 }, (_, b) => b)));
    return blocks.map((b) => `R ${hex(b * B)}`).join('\n');
  }
  const m = { trace: [], pos: 0, cache: null, notes: [] };
  function mReset() { m.trace = parse('mTrace', 'mErr'); m.pos = 0; m.notes = []; m.cache = new E.Cache(cfg()); mRender(); mAssoc(); }
  function mStep() {
    if (m.pos >= m.trace.length) return false;
    const t = m.trace[m.pos++], c = m.cache, f = E.split(c.cfg, t.addr);
    const seen = c.everResident.has(f.blockAddr), inFA = c.shadow.has(f.blockAddr);
    const r = c.access(t.addr, t.op === 'W');
    m.notes.push(r.hit ? 'block present in its set'
      : !seen ? 'first reference to this block'
      : inFA ? 'evicted from its set; FA-LRU still holds it'
      : 'evicted; FA-LRU would also have evicted it');
    return true;
  }
  function mRender() {
    const c = m.cache, s = c.stats, last = c.history[c.history.length - 1];
    $('mCache').innerHTML = cacheTable(c, last);
    $('mShadow').textContent = c.shadow.list.length ? c.shadow.list.map((b) => 'B' + b).join(' ') : '—';
    $('mSeen').textContent = c.everResident.size ? [...c.everResident].sort((a, b) => a - b).map((b) => 'B' + b).join(' ') : '—';
    $('mTotals').textContent = `${s.accesses} accesses: ${s.hits} hit, ${s.compulsory} compulsory, ${s.capacity} capacity, ${s.conflict} conflict`;
    $('mLog').innerHTML = '<tr><th class="n">#</th><th>op</th><th>address</th><th>block</th><th class="n">set</th><th>tag</th><th>result</th><th>reason</th></tr>' +
      c.history.map((h, i) => `<tr class="${i === c.history.length - 1 ? 'flash' : ''}"><td class="n">${h.n}</td><td>${h.op}</td><td class="m">${hex(h.addr)}</td><td class="m">B${h.blockAddr}</td><td class="n">${h.index}</td><td class="m">${hex(h.tag)}</td><td><span class="tag-o ${outcome(h)}">${outcome(h)}</span></td><td>${m.notes[i]}</td></tr>`).join('');
  }
  function mAssoc() {
    const b = base(), nb = b.cacheBytes / b.blockBytes;
    const rows = [1, 2, 4, 8].filter((a) => a < nb).concat(['full']).map((a) => {
      const s = E.run(Object.assign({}, b, { assoc: a }), m.trace).summary();
      return { label: a === 'full' ? 'fully assoc.' : a === 1 ? 'direct' : a + '-way', parts: ['hit', 'compulsory', 'capacity', 'conflict'].map((k) => ({ name: k, color: COL[k], value: k === 'hit' ? s.hits : s[k] })) };
    });
    C.stacked($('mAssoc'), { rows, width: 760 });
  }
  $('mPreset').addEventListener('change', () => {
    const v = $('mPreset').value;
    if (v === 'custom') return;
    if (v === 'tc2') { setCache(16, 4, 1); changed(); } else { $('mTrace').value = mPresetTrace(v); mReset(); }
  });
  $('mTrace').addEventListener('change', () => { $('mPreset').value = 'custom'; mReset(); });
  $('mReset').addEventListener('click', mReset);
  $('mStep').addEventListener('click', () => { mStep(); mRender(); });
  $('mRun').addEventListener('click', () => { while (mStep()); mRender(); });

  /* ================= 3. STRIDE & TRAVERSAL ================= */
  const sP = () => ({ stride: +$('sStride').value, count: +$('sCount').value, passes: +$('sPass').value, elemBytes: +$('sElem').value });
  function sPreset(name) {
    const c = cfg(), e = +$('sElem').value, wpb = Math.max(1, c.blockBytes / e), cw = Math.max(1, c.cacheBytes / e / c.ways);
    const set = (s, n, p) => { $('sStride').max = Math.max(128, s); $('sStride').value = s; $('sCount').value = n; $('sPass').value = p; };
    if (name === 'unit') set(1, 32, 2);
    else if (name === 'block') set(wpb, 32, 2);
    else if (name === 'pow2') set(cw, Math.max(4, c.ways * 2), 2);
    else if (name === 'pad') set(cw + wpb, Math.max(4, c.ways * 2), 2);
  }
  function sRender() {
    const c = cfg(), P = sP();
    $('sStrideV').textContent = `${P.stride} (${P.stride * P.elemBytes} B)`; $('sCountV').textContent = P.count; $('sPassV').textContent = P.passes;
    const cache = E.run(c, E.strideTrace(P)), H = cache.history, s = cache.summary();
    $('sSeq').innerHTML = H.map((r, i) => `${i && i % P.count === 0 ? '<i class="sep"></i>' : ''}<i class="${outcome(r)}" title="#${i + 1} addr ${r.addr} set ${r.index}: ${outcome(r)}"></i>`).join('');
    const acc = new Array(c.numSets).fill(0), mis = new Array(c.numSets).fill(0);
    H.forEach((r) => { acc[r.index]++; if (!r.hit) mis[r.index]++; });
    const mx = Math.max(1, ...acc);
    $('sSets').innerHTML = acc.slice(0, 256).map((a, i) => `<div style="height:${(a / mx) * 100}%" title="set ${i}: ${a} accesses, ${mis[i]} misses"><span style="height:${a ? (mis[i] / a) * 100 : 0}%"></span></div>`).join('');
    const used = acc.filter((a) => a).length, blocks = new Set(H.map((r) => r.blockAddr)).size;
    $('sStats').innerHTML = `<tr><th>quantity</th><th class="n">value</th></tr>
      <tr><td>accesses</td><td class="n">${s.accesses}</td></tr>
      <tr><td>hit rate</td><td class="n">${pct(s.hitRate)}</td></tr>
      <tr><td>compulsory / capacity / conflict</td><td class="n">${s.compulsory} / ${s.capacity} / ${s.conflict}</td></tr>
      <tr><td>sets used</td><td class="n">${used} of ${c.numSets}</td></tr>
      <tr><td>distinct blocks (cache holds ${c.numBlocks})</td><td class="n">${blocks}</td></tr>
      <tr><td>total miss penalty</td><td class="n">${s.misses * c.missPenalty} cyc</td></tr>
      <tr><td>AMAT = ${c.hitTime} + ${s.missRate.toFixed(3)} × ${c.missPenalty}</td><td class="n">${s.amat.toFixed(2)} cyc</td></tr>`;
    const maxS = Math.max(64, Math.min(256, Math.ceil(Math.max(P.stride, c.cacheBytes / P.elemBytes / c.ways) * 1.25)));
    const xs = Array.from({ length: maxS }, (_, i) => i + 1);
    const curve = (o) => xs.map((x) => [x, E.run(c, E.strideTrace({ ...P, ...o, stride: x })).summary().hitRate * 100]);
    const wpb = c.blockBytes / P.elemBytes, cw = c.cacheBytes / P.elemBytes / c.ways;
    const series = [
      { name: `${P.count} elements × ${P.passes} pass(es)`, color: '#3b82f6', points: curve({}) },
      { name: `${c.numBlocks} elements × 2 passes (fits if conflict-free)`, color: '#ef4444', points: curve({ count: c.numBlocks, passes: 2 }) },
    ];
    const markers = [];
    if (wpb >= 1 && wpb <= maxS) markers.push({ x: wpb, label: 's·e = B', color: '#1d4ed8' });
    for (let k = cw; k >= 1 && k <= maxS; k *= 2) markers.push({ x: k, label: k === cw ? 's·e = C/A' : '', color: '#b91c1c', dy: 14 });
    C.line($('sChart'), { series, markers, cursor: P.stride, yMax: 100, xLabel: `stride s (elements of ${P.elemBytes} B)`, yLabel: 'hit rate (%)', yFmt: (v) => Math.round(v),
      xTicks: [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256].filter((t) => t <= maxS) });
    const jump = P.stride * P.elemBytes;
    let cap = jump < c.blockBytes ? `Jump ${jump} B < block ${c.blockBytes} B: each block serves ${c.blockBytes / jump} accesses (first-pass hit rate ${pct(1 - jump / c.blockBytes)}).`
      : `Jump ${jump} B ≥ block ${c.blockBytes} B: every access touches a new block, so spatial locality is lost.`;
    if (s.conflict) cap += ` Only ${used} of ${c.numSets} sets are used, giving ${s.conflict} conflict misses.`;
    if (s.capacity) cap += ` ${blocks} distinct blocks exceed the ${c.numBlocks}-block capacity (${s.capacity} capacity misses).`;
    $('sCaption').textContent = cap;
  }
  ['sStride', 'sCount', 'sPass'].forEach((id) => $(id).addEventListener('input', () => { $('sPreset').value = 'custom'; sRender(); }));
  $('sElem').addEventListener('change', () => { if ($('sPreset').value !== 'custom') sPreset($('sPreset').value); sRender(); });
  $('sPreset').addEventListener('change', () => { sPreset($('sPreset').value); sRender(); });

  function xRender() {
    const c = cfg(), n = +$('xN').value, pad = +$('xPad').value;
    $('xPadV').textContent = pad;
    const one = (order, el, sel) => {
      const tr = E.matrixTrace({ rows: n, cols: n, pad, order }), cache = E.run(c, tr), s = cache.summary();
      const o = new Map(); tr.forEach((t, k) => o.set(t.i * (n + pad) + t.j, outcome(cache.history[k])));
      $(el).className = 'matrix' + (n > 16 ? ' big' : '');
      $(el).style.gridTemplateColumns = `repeat(${n + pad}, auto)`;
      let h = '';
      for (let i = 0; i < n; i++) for (let j = 0; j < n + pad; j++) h += j >= n ? '<div class="pad"></div>' : `<div class="${o.get(i * (n + pad) + j)}" title="a[${i}][${j}]"></div>`;
      $(el).innerHTML = h;
      $(sel).textContent = `hit rate ${pct(s.hitRate)} · misses ${s.misses} (comp ${s.compulsory}, cap ${s.capacity}, conf ${s.conflict}) · AMAT ${s.amat.toFixed(2)}`;
      return s;
    };
    const r = one('row', 'xRow', 'xRowS'), k = one('col', 'xCol', 'xColS');
    const rowB = (n + pad) * 4, sets = new Set(); for (let i = 0; i < n; i++) sets.add(Math.floor((i * rowB) / c.blockBytes) % c.numSets);
    $('xCaption').textContent = `Array = ${n * (n + pad) * 4} B, cache = ${c.cacheBytes} B. Column-major stride = ${rowB} B; one column maps to ${sets.size} of ${c.numSets} sets. AMAT: row-major ${r.amat.toFixed(2)}, column-major ${k.amat.toFixed(2)} cycles.`;
  }
  $('xN').addEventListener('change', xRender);
  $('xPad').addEventListener('input', xRender);

  /* ================= 4. SUMMARY ================= */
  function aRender() {
    const c = cfg(), mix = $('aMix').value;
    const mixT = (t) => (mix === 'R' ? t : mix === 'W' ? t.map((x) => ({ ...x, op: 'W' })) : t.flatMap((x) => [{ ...x, op: 'R' }, { ...x, op: 'W' }]));
    const wpb = Math.max(1, c.blockBytes / 4), cw = c.cacheBytes / 4, cwa = Math.max(1, cw / c.ways), cnt = Math.max(4, c.ways * 2);
    let n = 1; while (n * n < cw * 4) n *= 2; n = Math.min(n, 32);
    const sc = [
      ['Unit stride', `s = 1, ${Math.max(4, cw / 2)} elements × 2`, E.strideTrace({ stride: 1, count: Math.max(4, cw / 2), passes: 2 })],
      ['Stride = block', `s = ${wpb}, ${Math.max(4, c.numBlocks / 2)} elements × 2`, E.strideTrace({ stride: wpb, count: Math.max(4, c.numBlocks / 2), passes: 2 })],
      ['Power-of-two stride', `s = ${cwa}, ${cnt} elements × 2`, E.strideTrace({ stride: cwa, count: cnt, passes: 2 })],
      ['Padded stride', `s = ${cwa + wpb}, ${cnt} elements × 2`, E.strideTrace({ stride: cwa + wpb, count: cnt, passes: 2 })],
      ['Row-major', `${n}×${n} int`, E.matrixTrace({ rows: n, cols: n, order: 'row' })],
      ['Column-major', `${n}×${n} int`, E.matrixTrace({ rows: n, cols: n, order: 'col' })],
    ].map(([name, note, t]) => ({ name, note, res: E.POLICIES.map((p) => E.run(cfg({ write: p.write, alloc: p.alloc }), mixT(t)).summary()) }));
    $('aTable').innerHTML = `<tr><th>scenario</th><th class="n">accesses</th><th class="n">hit rate</th><th class="n">comp/cap/conf</th>${E.POLICIES.map((p) => `<th class="n">${p.short}<br><small>AMAT / traffic B</small></th>`).join('')}</tr>` +
      sc.map((s) => { const r = s.res[2]; return `<tr><td>${s.name} <span class="muted">(${s.note})</span></td><td class="n">${r.accesses}</td><td class="n">${pct(r.hitRate)}</td><td class="n">${r.compulsory}/${r.capacity}/${r.conflict}</td>${s.res.map((x) => `<td class="n">${x.amat.toFixed(2)} / ${x.trafficBytes}</td>`).join('')}</tr>`; }).join('');
    C.bars($('aChart'), { groups: sc.map((s) => s.name.replace(' stride', '').replace('Power-of-two', 'Pow-2')), yLabel: 'cycles',
      series: E.POLICIES.map((p, i) => ({ name: p.short, color: PCOL[p.short], values: sc.map((s) => s.res[i].amat) })) });
    C.stacked($('aMiss'), { rows: sc.map((s) => ({ label: s.name, parts: ['hit', 'compulsory', 'capacity', 'conflict'].map((k) => ({ name: k, color: COL[k], value: k === 'hit' ? s.res[2].hits : s.res[2][k] })) })) });
  }
  $('aMix').addEventListener('change', aRender);

  /* ---------------- wiring ---------------- */
  $('cfgCache').addEventListener('change', () => { assocOptions($('cfgAssoc').value); changed(); });
  $('cfgBlock').addEventListener('change', () => { assocOptions($('cfgAssoc').value); changed(); });
  ['cfgAssoc', 'cfgRepl', 'cfgAddr', 'cfgHit', 'cfgMem', 'cfgMP', 'cfgWB'].forEach((id) => $(id).addEventListener('change', changed));
  hooks.push(wReset);
  hooks.push(() => { if ($('mPreset').value !== 'custom') $('mTrace').value = mPresetTrace($('mPreset').value); mReset(); });
  hooks.push(() => { if ($('sPreset').value !== 'custom') sPreset($('sPreset').value); sRender(); });
  hooks.push(xRender);
  hooks.push(aRender);

  setCache(256, 16, 1);
  $('wTrace').value = W_PRESETS.tc1;
  $('mPreset').value = 'ping';
  changed();
  window.__lab = { cfg, w, m };
})();
