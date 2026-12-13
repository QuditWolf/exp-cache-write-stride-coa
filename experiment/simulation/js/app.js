/* app.js — UI for the Desk & Library cache lab */
(function () {
  'use strict';
  const E = window.CacheEngine, C = window.Charts;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pct = (x) => (x * 100).toFixed(1).replace(/\.0$/, '') + '%';
  const hex = (n, w) => '0x' + n.toString(16).toUpperCase().padStart(w || 1, '0');
  const COLORS = { hit: '#10b981', compulsory: '#3b82f6', capacity: '#f59e0b', conflict: '#ef4444' };
  const POLCOL = { 'WT+WA': '#7b5ea7', 'WT+NWA': '#2f8f9d', 'WB+WA': '#f97316', 'WB+NWA': '#6b7a8f' };
  const ICON = {
    desk: '<svg viewBox="0 0 24 24" width="22" height="22"><rect x="2" y="9" width="20" height="3" rx="1" fill="#a16207"/><rect x="4" y="12" width="2" height="9" fill="#854d0e"/><rect x="18" y="12" width="2" height="9" fill="#854d0e"/><rect x="7" y="4" width="4" height="5" fill="#3b82f6"/><rect x="12" y="5" width="4" height="4" fill="#60a5fa"/></svg>',
    lib: '<svg viewBox="0 0 24 24" width="22" height="22"><polygon points="2,9 22,9 12,3" fill="#3b82f6"/><rect x="4" y="10" width="2.5" height="9" fill="#64748b"/><rect x="10.75" y="10" width="2.5" height="9" fill="#64748b"/><rect x="17.5" y="10" width="2.5" height="9" fill="#64748b"/><rect x="2" y="19" width="20" height="2.5" fill="#3b82f6"/></svg>',
    walk: '<svg class="walkfig" viewBox="-8 -32 16 34" width="16" height="30" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round" fill="none"><circle cx="0" cy="-27" r="4" fill="#1e293b" stroke="none"/><line x1="0" y1="-22" x2="0" y2="-10"/><line class="armA" x1="0" y1="-19" x2="5" y2="-13"/><line class="armB" x1="0" y1="-19" x2="-5" y2="-13"/><line class="legA" x1="0" y1="-10" x2="5" y2="0"/><line class="legB" x1="0" y1="-10" x2="-5" y2="0"/></svg>',
    stand: '<svg viewBox="-8 -32 16 34" width="16" height="30" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round" fill="none"><circle cx="0" cy="-27" r="4" fill="#94a3b8" stroke="none"/><line x1="0" y1="-22" x2="0" y2="-10"/><line x1="0" y1="-19" x2="3" y2="-11"/><line x1="0" y1="-19" x2="-3" y2="-11"/><line x1="0" y1="-10" x2="2" y2="0"/><line x1="0" y1="-10" x2="-2" y2="0"/></svg>',
    box: '<svg viewBox="0 0 24 24" width="20" height="20"><rect x="3" y="6" width="18" height="14" rx="2" fill="#f97316"/><rect x="3" y="6" width="18" height="4" fill="#ea580c"/><rect x="10" y="6" width="4" height="14" fill="#fed7aa"/></svg>',
    mail: '<svg viewBox="0 0 24 24" width="20" height="20"><rect x="2" y="5" width="20" height="14" rx="2" fill="#0ea5e9"/><polyline points="2,6 12,13 22,6" fill="none" stroke="#fff" stroke-width="1.8"/></svg>',
  };
  const AVATAR = { 'WT+WA': 'WT · WA', 'WT+NWA': 'WT · NWA', 'WB+WA': 'WB · WA', 'WB+NWA': 'WB · NWA' };
  const outcome = (r) => (r.hit ? 'hit' : r.missType);
  const label = { hit: 'Hit', compulsory: 'Compulsory', capacity: 'Capacity', conflict: 'Conflict' };

  /* ========================= configuration ========================= */
  const PRESETS = {
    tiny: { cacheBytes: 64, blockBytes: 16, assoc: 1 },
    small: { cacheBytes: 256, blockBytes: 16, assoc: 1 },
    small2: { cacheBytes: 256, blockBytes: 16, assoc: 2 },
    mid: { cacheBytes: 1024, blockBytes: 32, assoc: 1 },
    tc2: { cacheBytes: 16, blockBytes: 4, assoc: 1 },
  };
  function fillSelect(sel, values, cur, fmt) {
    sel.innerHTML = values.map((v) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${fmt ? fmt(v) : v}</option>`).join('');
  }
  function refreshAssocOptions() {
    const cb = +$('cfgCache').value, bb = +$('cfgBlock').value;
    const nb = Math.max(1, cb / bb);
    const cur = $('cfgAssoc').value || '1';
    const opts = [1, 2, 4, 8, 16].filter((a) => a < nb).concat(['full']);
    fillSelect($('cfgAssoc'), opts, opts.map(String).includes(cur) ? cur : '1', (a) => (a === 'full' ? 'Fully associative' : a === 1 ? 'Direct-mapped (1-way)' : `${a}-way`));
  }
  function applyPreset(name) {
    const p = PRESETS[name]; if (!p) return;
    fillSelect($('cfgCache'), [16, 32, 64, 128, 256, 512, 1024, 2048, 4096], p.cacheBytes);
    fillSelect($('cfgBlock'), [4, 8, 16, 32, 64], p.blockBytes);
    refreshAssocOptions();
    $('cfgAssoc').value = String(p.assoc);
    if (name === 'tc2' && ![...$('cfgPreset').options].some((o) => o.value === 'tc2')) {
      $('cfgPreset').insertAdjacentHTML('beforeend', '<option value="tc2">TC2 desk (16 B, 4 B blocks, direct)</option>');
    }
    $('cfgPreset').value = name;
  }
  function baseCfg() {
    const a = $('cfgAssoc').value;
    return {
      cacheBytes: +$('cfgCache').value, blockBytes: +$('cfgBlock').value, wordBytes: 4,
      assoc: a === 'full' ? 'full' : +a, repl: $('cfgRepl').value, addrBits: Math.max(6, Math.min(32, +$('cfgAddr').value || 16)),
      hitTime: Math.max(1, +$('cfgHit').value || 1), memTime: Math.max(1, +$('cfgMem').value || 1), missPenalty: Math.max(1, +$('cfgMP').value || 1),
      writeBuffer: $('cfgWB').checked,
    };
  }
  function cfg(extra) { return E.normalize(Object.assign(baseCfg(), { write: 'WB', alloc: 'WA' }, extra || {})); }
  function renderDerived() {
    const c = cfg();
    $('cfgDerived').innerHTML = c.errors.length
      ? `<span class="err">${esc(c.errors.join('; '))}</span>`
      : `${c.numBlocks} blocks · ${c.numSets} set${c.numSets > 1 ? 's' : ''} × ${c.ways} way · ${c.wordsPerBlock} words/block<br>tag ${c.tagBits} | index ${c.indexBits} | offset ${c.offsetBits} bits`;
  }

  const listeners = [];
  const onCfg = (fn) => listeners.push(fn);
  function cfgChanged() { renderDerived(); if (cfg().errors.length) return; listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); }

  /* ========================= tabs ========================= */
  let activeTab = 'intro';
  function showTab(t) {
    activeTab = t;
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === t));
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === 'p-' + t));
    $('config').style.display = t === 'intro' ? 'none' : '';
    try { if (location.hash !== '#' + t) history.replaceState(null, '', '#' + t); } catch (e) { /* srcdoc / file iframe */ }
  }
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  document.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.goto)));

  /* ========================= predict-first widget ========================= */
  function predict(el, spec) {
    let picked = null;
    function draw() {
      el.innerHTML = `<h3>Predict first</h3><div>${spec.question()}</div>
        <div class="opts">${spec.options.map((o, i) => `<button data-i="${i}" class="${picked === i ? 'picked' : ''}">${esc(o.label)}</button>`).join('')}</div>
        <button class="btn sm" data-check ${picked == null ? 'disabled' : ''}>Check my guess</button>
        <div class="reveal"></div>`;
      el.querySelectorAll('.opts button').forEach((b) => b.addEventListener('click', () => { picked = +b.dataset.i; draw(); }));
      el.querySelector('[data-check]').addEventListener('click', () => {
        const ans = spec.answer();
        const ok = spec.options[picked].value === ans.value;
        const r = el.querySelector('.reveal');
        r.className = 'reveal ' + (ok ? 'good' : 'bad');
        r.innerHTML = (ok ? '<b class="ok">Correct.</b> ' : `<b class="no">Not quite.</b> Answer: <b>${esc(spec.options.find((o) => o.value === ans.value)?.label || ans.value)}</b>. `) + ans.why;
      });
    }
    draw();
    return { redraw: () => { picked = null; draw(); } };
  }
  const bucket = (h) => (h < 0.125 ? 0 : h < 0.375 ? 25 : h < 0.625 ? 50 : h < 0.85 ? 75 : 100);
  const BUCKETS = [{ label: '≈ 0%', value: 0 }, { label: '≈ 25%', value: 25 }, { label: '≈ 50%', value: 50 }, { label: '≈ 75%', value: 75 }, { label: '≈ 90–100%', value: 100 }];

  /* ========================= cache table renderer ========================= */
  function cacheTable(cache, flash, onlyValid) {
    const c = cache.cfg;
    const maxRows = 64;
    let hidden = 0;
    let rows = '', n = 0;
    for (let s = 0; s < c.numSets && n < maxRows; s++) {
      cache.sets[s].forEach((l, w) => {
        if (n >= maxRows) return;
        if (onlyValid && !l.valid) { hidden++; return; }
        n++;
        const f = flash && flash.index === s && flash.way === w;
        rows += `<tr class="${f ? 'flash' : ''} ${w === 0 && s > 0 && c.ways > 1 ? 'set-sep' : ''}"><td>${w === 0 ? s : ''}</td>${c.ways > 1 ? `<td>${w}</td>` : ''}<td>${l.valid ? 1 : 0}</td><td><span class="dirtybit ${l.dirty ? 'on' : ''}">${l.valid ? (l.dirty ? 1 : 0) : '·'}</span></td><td>${l.valid ? hex(l.tag) : '—'}</td><td>${l.valid ? 'B' + l.blockAddr : '—'}</td></tr>`;
      });
    }
    const more = (onlyValid ? (hidden ? `<tr><td colspan="6" class="muted">${n ? '' : 'Desk empty. '}${hidden} empty line(s) hidden</td></tr>` : '') : '') + (!onlyValid && c.numBlocks > maxRows ? `<tr><td colspan="6" class="muted">… ${c.numBlocks - maxRows} more lines</td></tr>` : '');
    return `<div class="scrollbox" style="max-height:230px"><table class="ctable"><tr><th>Set</th>${c.ways > 1 ? '<th>Way</th>' : ''}<th>V</th><th>D</th><th>Tag</th><th>Book</th></tr>${rows}${more}</table></div>`;
  }

  /* ========================= 1. ANATOMY ========================= */
  function parseAddr(s) { s = String(s).trim(); const v = /^0x/i.test(s) ? parseInt(s, 16) : /^0b/i.test(s) ? parseInt(s.slice(2), 2) : parseInt(s, 10); return Number.isFinite(v) && v >= 0 ? v : null; }
  function renderAnatomy() {
    const c = cfg();
    let a = parseAddr($('anaAddr').value);
    if (a == null) { $('anaText').textContent = 'Type a non-negative number, e.g. 420, 0x1A4 or 0b110100100.'; return; }
    const max = Math.pow(2, c.addrBits);
    if (a >= max) { a = a % max; }
    const f = E.split(c, a);
    const bin = a.toString(2).padStart(c.addrBits, '0');
    let bits = '', labs = '';
    for (let i = 0; i < c.addrBits; i++) {
      const pos = c.addrBits - 1 - i;
      const cls = pos < c.offsetBits ? 'offset' : pos < c.offsetBits + c.indexBits ? 'index' : 'tag';
      bits += `<div class="bit ${cls}" title="bit ${pos}">${bin[i]}</div>`;
      labs += `<div style="width:26px;text-align:center">${pos}</div>`;
    }
    $('anaBits').innerHTML = `<div class="bits">${bits}</div><div class="bitlabels">${labs}</div>`;
    $('anaFields').innerHTML = `<div style="margin:.6rem 0">
      <span class="fieldbox tag"><small>tag (${c.tagBits} b)</small>${hex(f.tag)}</span>
      <span class="fieldbox index"><small>index (${c.indexBits} b)</small>${c.indexBits ? f.index : '—'}</span>
      <span class="fieldbox offset"><small>offset (${c.offsetBits} b)</small>${f.offset}</span>
      <span class="fieldbox" style="background:var(--paper-2)"><small>block (book) no.</small>B${f.blockAddr}</span></div>`;
    $('anaText').innerHTML = `Address <b>${a}</b> (${hex(a)}) lives in book <b>B${f.blockAddr}</b> = ⌊${a} / ${c.blockBytes}⌋, at byte ${f.offset} (word ${f.word}) inside it. ` +
      (c.numSets > 1 ? `Book B${f.blockAddr} may only sit in desk slot <b>set ${f.index}</b> = ${f.blockAddr} mod ${c.numSets}` + (c.ways > 1 ? `, in any of its ${c.ways} ways.` : '.') : `The desk is fully associative: B${f.blockAddr} may sit in <b>any</b> of the ${c.numBlocks} slots, so the whole block number (${f.blockAddr}) is the tag.`) +
      ` Its spine label (tag) is ${f.tag} = ⌊${f.blockAddr} / ${c.numSets}⌋.`;
    // sets view
    const S = Math.min(c.numSets, 128);
    let g = `<div style="display:grid;grid-template-columns:repeat(${Math.min(16, S)},1fr);gap:3px">`;
    for (let s = 0; s < S; s++) {
      const on = s === f.index;
      g += `<div style="border:2px solid ${on ? 'var(--ink)' : 'var(--line)'};border-radius:6px;padding:2px;background:${on ? '#fff8d0' : '#fff'}">
        <div class="mono" style="font-size:.62rem;text-align:center;color:var(--ink-3)">set ${s}</div>
        <div style="display:flex;gap:2px;justify-content:center">${Array.from({ length: Math.min(c.ways, 8) }, () => `<div style="width:${c.ways > 4 ? 6 : 12}px;height:20px;border-radius:2px;background:${on ? 'var(--accent)' : 'var(--paper-2)'}"></div>`).join('')}</div></div>`;
    }
    g += '</div>';
    if (c.numSets > S) g += `<p class="muted">(${c.numSets - S} more sets not shown)</p>`;
    $('anaSets').innerHTML = g;
  }
  $('anaAddr').addEventListener('input', renderAnatomy);
  $('anaRand').addEventListener('click', () => { const c = cfg(); $('anaAddr').value = hex(Math.floor(Math.random() * Math.min(65536, Math.pow(2, c.addrBits)))); renderAnatomy(); });
  $('anaNext').addEventListener('click', () => { const a = parseAddr($('anaAddr').value) || 0; $('anaAddr').value = hex(a + cfg().blockBytes); renderAnatomy(); });
  $('anaNextCache').addEventListener('click', () => { const a = parseAddr($('anaAddr').value) || 0; const c = cfg(); $('anaAddr').value = hex(a + c.cacheBytes / c.ways); renderAnatomy(); });

  // anatomy quiz (numeric)
  let quizAddr = 0;
  function drawQuiz() {
    const c = cfg();
    quizAddr = Math.floor(Math.random() * 4096) & ~3;
    $('anatomyQuiz').innerHTML = `<h3>Predict first: set number</h3>
      <p>With the current desk (${c.cacheBytes} B, ${c.blockBytes} B blocks, ${c.numSets} sets), which set does address <b class="mono">${hex(quizAddr)}</b> map to?</p>
      <div class="row"><input id="qzIn" type="number" min="0" style="width:90px;padding:.3rem;border:1px solid var(--line);border-radius:6px"><button class="btn sm" id="qzGo">Check</button><button class="btn sm" id="qzNew">New address</button></div>
      <div class="reveal" id="qzOut"></div>`;
    $('qzGo').onclick = () => {
      const f = E.split(c, quizAddr), v = +$('qzIn').value, out = $('qzOut');
      const ok = v === f.index;
      out.className = 'reveal ' + (ok ? 'good' : 'bad');
      out.innerHTML = `${ok ? '<b class="ok">Correct.</b>' : '<b class="no">Answer: set ' + f.index + '.</b>'} Block = ⌊${quizAddr} / ${c.blockBytes}⌋ = ${f.blockAddr}; set = ${f.blockAddr} mod ${c.numSets} = ${f.index}.`;
    };
    $('qzNew').onclick = drawQuiz;
  }

  /* ========================= 2. CLERKS ========================= */
  const CLK_PRESETS = {
    tc1: 'R 0x00\nW 0x04\nW 0x40\nR 0x00\nW 0x14\nR 0x14',
    rmw: (() => { const t = []; for (let p = 0; p < 3; p++) for (let i = 0; i < 4; i++) t.push(`R ${hex(i * 4)}`, `W ${hex(i * 4)}`); return t.join('\n'); })(),
    log: Array.from({ length: 12 }, (_, i) => `W ${hex(i * 16)}`).join('\n'),
    init: Array.from({ length: 8 }, (_, i) => `W ${hex(i * 4)}`).concat(Array.from({ length: 8 }, (_, i) => `R ${hex(i * 4)}`)).join('\n'),
    hot: ['R 0x20'].concat(Array(8).fill('W 0x20')).join('\n'),
  };
  const clk = { trace: [], pos: 0, caches: [], timer: null, last: [] };
  function clkLoad() {
    try { clk.trace = E.parseTrace($('clkTrace').value); $('clkErr').textContent = `${clk.trace.length} accesses`; $('clkErr').style.color = ''; }
    catch (e) { clk.trace = []; $('clkErr').textContent = e.message; $('clkErr').style.color = 'var(--conf)'; }
    clkReset();
  }
  function clkReset() {
    clkStop();
    clk.pos = 0; clk.last = [];
    clk.caches = E.POLICIES.map((p) => new E.Cache(cfg({ write: p.write, alloc: p.alloc })));
    clkRender();
  }
  function clkStepOnce() {
    if (clk.pos >= clk.trace.length) { clkStop(); return false; }
    const t = clk.trace[clk.pos++];
    clk.last = clk.caches.map((c) => c.access(t.addr, t.op === 'W'));
    clkRender(true);
    return true;
  }
  function clkStop() { if (clk.timer) { clearInterval(clk.timer); clk.timer = null; $('clkPlay').textContent = 'Play ⏵'; } }
  function clkTotals(cache) {
    const s = cache.summary();
    const flush = $('clkFlush').checked ? s.dirtyAtEnd : 0;
    return { ...s, flushBlocks: flush, bytesWrittenF: s.bytesWritten + flush * cache.cfg.blockBytes, cyclesF: s.cycles + flush * cache.cfg.missPenalty };
  }
  function clkRender(animate) {
    $('clkBar').innerHTML = clk.trace.map((t, i) => `<span class="t ${i === clk.pos - 1 ? 'cur' : i < clk.pos - 1 ? 'done' : ''}">${t.op} ${hex(t.addr)}</span>`).join('') || '<span class="muted">empty trace</span>';
    const totals = clk.caches.map(clkTotals);
    const done = clk.pos >= clk.trace.length && clk.trace.length > 0;
    const minBytes = Math.min(...totals.map((t) => t.bytesRead + t.bytesWrittenF));
    $('clkGrid').innerHTML = E.POLICIES.map((p, i) => {
      const cache = clk.caches[i], r = clk.last[i], t = totals[i];
      const win = done && t.bytesRead + t.bytesWrittenF === minBytes;
      const trips = r ? r.traffic.blockRead + r.traffic.wordWrite + r.traffic.blockWrite : 0;
      return `<div class="card clerk ${win ? 'winner' : ''}" style="--c:${POLCOL[p.short]}">
        <h3><span class="avatar">${AVATAR[p.short]}</span>${p.name}${win ? ' <span class="chip hit">least traffic</span>' : ''}</h3>
        <div class="lane"><span class="end l">${ICON.desk}</span><span class="end r">${ICON.lib}</span><span class="courier" data-trips="${trips}" style="left:10%">${trips ? (r.traffic.blockWrite ? ICON.box : r.traffic.wordWrite && !r.traffic.blockRead ? ICON.mail : ICON.walk) : ICON.stand}</span></div>
        <div class="action">${r ? `<span class="chip ${outcome(r)}">${label[outcome(r)]}</span> ${r.op} ${hex(r.addr)} → set ${r.index}. ${esc(r.actions.join('. '))}. <b>${r.cycles} cyc</b>` : 'Waiting for the first access…'}</div>
        ${cacheTable(cache, r && r.way >= 0 ? r : null, true)}
        <div class="stats" style="margin-top:.4rem">
          <div>hits <b>${t.hits}</b></div><div>misses <b>${t.misses}</b></div>
          <div>blocks fetched <b>${t.blocksFetched}</b></div><div>words → mem <b>${t.wordsWrittenToMem}</b></div>
          <div>dirty write-backs <b>${t.blocksWrittenBack}</b></div><div>dirty now <b>${t.dirtyAtEnd}</b></div>
          <div>bytes read <b>${t.bytesRead}</b></div><div>bytes written <b>${t.bytesWrittenF}</b></div>
          <div>total cycles <b>${t.cyclesF}</b></div><div>AMAT <b>${t.accesses ? (t.cyclesF / t.accesses).toFixed(2) : '—'}</b></div>
        </div></div>`;
    }).join('');
    if (animate) requestAnimationFrame(() => document.querySelectorAll('#clkGrid .courier').forEach((el) => {
      if (+el.dataset.trips) { el.style.left = '88%'; setTimeout(() => (el.style.left = '10%'), 600); }
    }));
    // charts
    const groups = E.POLICIES.map((p) => p.short);
    C.bars($('clkChartTraffic'), { groups, yLabel: 'bytes', series: [
      { name: 'read from memory', color: '#3b82f6', values: totals.map((t) => t.bytesRead) },
      { name: 'written to memory', color: '#8b5cf6', values: totals.map((t) => t.bytesWrittenF) }] });
    C.bars($('clkChartCycles'), { groups, yLabel: 'cycles', series: [
      { name: 'total cycles', color: '#1e293b', values: totals.map((t) => t.cyclesF) }] });
    const wr = clk.trace.filter((t) => t.op === 'W').length;
    let ins = `Trace so far: ${clk.pos}/${clk.trace.length} accesses (${wr} writes in full trace). `;
    if (done) {
      const best = E.POLICIES.filter((p, i) => totals[i].bytesRead + totals[i].bytesWrittenF === minBytes).map((p) => p.short).join(', ');
      const fast = Math.min(...totals.map((t) => t.cyclesF));
      const bestT = E.POLICIES.filter((p, i) => totals[i].cyclesF === fast).map((p) => p.short).join(', ');
      ins += `<b>Least memory traffic:</b> ${best}. <b>Fewest cycles:</b> ${bestT}. `;
      const wbwa = totals[2], wtnwa = totals[1];
      if (wbwa.wordsWrittenToMem === 0 && wtnwa.wordsWrittenToMem > 0) ins += `Write-through sent ${wtnwa.wordsWrittenToMem} individual words to memory; write-back sent none during the run and pays later with ${wbwa.blocksWrittenBack} dirty write-back(s)${$('clkFlush').checked ? ` + ${wbwa.flushBlocks} at the final flush` : ` (+${wbwa.dirtyAtEnd} still dirty — tick “count flush” to charge them)`}. `;
      if (totals[1].blocksFetched < totals[0].blocksFetched) ins += `No-write-allocate fetched ${totals[0].blocksFetched - totals[1].blocksFetched} fewer block(s): writes to books you never read again don't drag those books to the desk. `;
      ins += $('cfgWB').checked ? 'Write buffer ON: word writes cost no stall time, only bus traffic.' : 'Write buffer OFF: every word written to memory stalls for the memory access time.';
    } else ins += 'Step through or press “Run all” to see who wins.';
    $('clkInsight').innerHTML = ins;
  }
  $('clkPreset').addEventListener('change', () => {
    $('clkTrace').value = CLK_PRESETS[$('clkPreset').value];
    if ($('clkPreset').value === 'tc1') setTC1();
    clkLoad();
  });
  function setTC1() { applyPreset('tiny'); $('cfgHit').value = 1; $('cfgMem').value = 10; $('cfgMP').value = 40; $('cfgWB').checked = false; $('cfgRepl').value = 'LRU'; cfgChanged(); }
  $('clkTrace').addEventListener('change', clkLoad);
  $('clkReset').addEventListener('click', clkReset);
  $('clkStep').addEventListener('click', () => { clkStop(); clkStepOnce(); });
  $('clkAll').addEventListener('click', () => { clkStop(); while (clk.pos < clk.trace.length) { const t = clk.trace[clk.pos++]; clk.last = clk.caches.map((c) => c.access(t.addr, t.op === 'W')); } clkRender(false); });
  $('clkPlay').addEventListener('click', () => {
    if (clk.timer) return clkStop();
    if (clk.pos >= clk.trace.length) clkReset();
    $('clkPlay').textContent = 'Pause ⏸';
    clk.timer = setInterval(() => { if (!clkStepOnce()) clkStop(); }, 1300);
  });
  $('clkFlush').addEventListener('change', () => clkRender(false));
  const clkPred = predict($('clkPredict'), {
    question: () => 'For the trace on the left, which clerk will move the <b>fewest bytes</b> between desk and library (memory traffic)?',
    options: E.POLICIES.map((p) => ({ label: p.short, value: p.short })),
    answer: () => {
      const res = E.POLICIES.map((p) => { const c = E.run(cfg({ write: p.write, alloc: p.alloc }), clk.trace); const s = c.summary(); const fl = $('clkFlush').checked ? s.dirtyAtEnd * c.cfg.blockBytes : 0; return { p, b: s.trafficBytes + fl }; });
      const min = Math.min(...res.map((r) => r.b));
      const win = res.filter((r) => r.b === min);
      return { value: win[0].p.short, why: `Traffic (bytes): ${res.map((r) => `${r.p.short} ${r.b}`).join(' · ')}.${win.length > 1 ? ' (tie: ' + win.map((w) => w.p.short).join(', ') + ')' : ''}` };
    },
  });

  /* ========================= 3. DETECTIVE ========================= */
  function detPresetTrace(name) {
    const c = cfg(), N = c.numBlocks, B = c.blockBytes, S = c.numSets;
    let blocks;
    if (name === 'tc2') blocks = [0, 1, 2, 3, 4, 0, 8, 0, 1, 4];
    else if (name === 'ping') blocks = [0, S, 0, S, 0, S, 2 * S, 0];
    else if (name === 'loop') { blocks = []; for (let p = 0; p < 3; p++) for (let b = 0; b <= N; b++) blocks.push(b); }
    else blocks = [0, 1, S, 0, 2, N, 1, S + 1, 0, 2 * N, N + 1, 1, 0];
    return blocks.map((b) => `R ${hex(b * B)}`).join('\n');
  }
  const det = { trace: [], pos: 0, cache: null, pre: null };
  function detLoad() {
    try { det.trace = E.parseTrace($('detTrace').value); $('detErr').textContent = `${det.trace.length} accesses`; $('detErr').style.color = ''; }
    catch (e) { det.trace = []; $('detErr').textContent = e.message; $('detErr').style.color = 'var(--conf)'; }
    detReset();
  }
  function detReset() { det.pos = 0; det.cache = new E.Cache(cfg()); det.pre = null; detRender(); detAssoc(); }
  function detStepOnce() {
    if (det.pos >= det.trace.length) return false;
    const t = det.trace[det.pos++];
    const c = det.cache, f = E.split(c.cfg, t.addr);
    det.pre = { inCache: c.sets[f.index].some((l) => l.valid && l.tag === f.tag), seen: c.everResident.has(f.blockAddr), inShadow: c.shadow.has(f.blockAddr), f, shadowBefore: c.shadow.list.slice() };
    det.last = c.access(t.addr, t.op === 'W');
    return true;
  }
  function detRender() {
    const c = det.cache, r = det.last && det.pos ? det.last : null, p = det.pre;
    $('detNow').textContent = r ? `#${r.n}: ${r.op} ${hex(r.addr)} (book B${r.blockAddr}, set ${r.index})` : '—';
    if (!r) $('detFlow').innerHTML = '<p class="muted">Step to begin the interrogation.</p>';
    else {
      const q = (cls, txt) => `<div class="q ${cls}">${txt}</div>`;
      let h = q(p.inCache ? 'yes' : 'no', `Q0 · Is book B${r.blockAddr} in its slot (set ${r.index}) right now? <b>${p.inCache ? 'YES' : 'NO'}</b>`);
      if (p.inCache) h += '<div class="arrow">↓</div>' + q('verdict yes', 'HIT: no walk needed');
      else {
        h += '<div class="arrow">↓</div>' + q(p.seen ? 'yes' : 'no', `Q1 · Has B${r.blockAddr} ever been on this desk before? <b>${p.seen ? 'YES' : 'NO'}</b>`);
        if (!p.seen) h += '<div class="arrow">↓</div>' + q('verdict', `<span style="color:var(--comp)">COMPULSORY miss</span><br><small>First-ever visit. An infinitely large desk would miss too.</small>`);
        else {
          h += '<div class="arrow">↓</div>' + q(p.inShadow ? 'yes' : 'no', `Q2 · Would a free-seating desk with the same ${c.cfg.numBlocks} slots still hold B${r.blockAddr}? <b>${p.inShadow ? 'YES' : 'NO'}</b><br><small>shadow LRU list before: [${p.shadowBefore.map((b) => 'B' + b).join(', ')}]</small>`);
          h += '<div class="arrow">↓</div>' + (p.inShadow
            ? q('verdict', `<span style="color:var(--conf)">CONFLICT miss</span><br><small>Desk had room overall; B${r.blockAddr} lost only because set ${r.index} is shared. More associativity would fix it.</small>`)
            : q('verdict', `<span style="color:#a86e00">CAPACITY miss</span><br><small>Too many distinct books since last use; even free seating would have evicted it. Bigger cache needed.</small>`));
        }
      }
      $('detFlow').innerHTML = h;
    }
    $('detReal').innerHTML = cacheTable(c, r && r.way >= 0 ? r : null);
    const sh = c.shadow.list;
    $('detShadow').innerHTML = Array.from({ length: c.cfg.numBlocks }, (_, i) => sh[i] != null ? `<div class="book ${r && sh[i] === r.blockAddr ? 'focus' : ''}" title="${i === 0 ? 'LRU (next to leave)' : i === sh.length - 1 ? 'MRU' : ''}">B${sh[i]}</div>` : '<div class="book empty">·</div>').slice(0, 64).join('') + '<div class="muted" style="align-self:center;margin-left:.3rem">← LRU … MRU →</div>';
    $('detSeen').innerHTML = [...c.everResident].sort((a, b) => a - b).map((b) => `<div class="book ${r && b === r.blockAddr ? 'focus' : ''}" style="background:#6b7a8f">B${b}</div>`).join('') || '<span class="muted">none yet</span>';
    const s = c.stats, tot = Math.max(1, s.accesses);
    const parts = [['hit', s.hits], ['compulsory', s.compulsory], ['capacity', s.capacity], ['conflict', s.conflict]];
    $('detBar').innerHTML = parts.map(([k, v]) => v ? `<div style="width:${(v / tot) * 100}%;background:${COLORS[k]}">${label[k]} ${v}</div>` : '').join('');
    $('detLog').innerHTML = '<tr><th>#</th><th>Op</th><th>Addr</th><th>Book</th><th>Set</th><th>Tag</th><th>Outcome</th></tr>' +
      c.history.map((h) => `<tr><td>${h.n}</td><td>${h.op}</td><td class="mono">${hex(h.addr)}</td><td>B${h.blockAddr}</td><td>${h.index}</td><td class="mono">${hex(h.tag)}</td><td><span class="chip ${outcome(h)}">${label[outcome(h)]}</span></td></tr>`).join('');
  }
  function detAssoc() {
    const base = baseCfg(), nb = base.cacheBytes / base.blockBytes;
    const assocs = [1, 2, 4, 8].filter((a) => a < nb).concat(['full']);
    const rows = assocs.map((a) => {
      const s = E.run(Object.assign({}, base, { assoc: a, write: 'WB', alloc: 'WA' }), det.trace).summary();
      return { label: a === 'full' ? 'fully assoc.' : a === 1 ? 'direct' : a + '-way', s, parts: [
        { name: 'hit', color: COLORS.hit, value: s.hits }, { name: 'compulsory', color: COLORS.compulsory, value: s.compulsory },
        { name: 'capacity', color: COLORS.capacity, value: s.capacity }, { name: 'conflict', color: COLORS.conflict, value: s.conflict }] };
    });
    C.stacked($('detAssocChart'), { rows, width: 820 });
    const d = rows[0].s, f = rows[rows.length - 1].s;
    $('detAssocText').innerHTML = `Direct-mapped: ${d.conflict} conflict, ${d.capacity} capacity. Fully associative: ${f.conflict} conflict (always 0 by definition — there are no assigned slots), ${f.capacity} capacity. Compulsory misses (${d.compulsory}) never change with organisation — only a larger block (prefetching more pages per walk) reduces them. <i>Note: with LRU, a fully-associative cache can occasionally miss more than direct-mapped on cyclic loops slightly bigger than the cache.</i>`;
  }
  $('detPreset').addEventListener('change', () => { if ($('detPreset').value === 'tc2') { applyPreset('tc2'); cfgChanged(); } $('detTrace').value = detPresetTrace($('detPreset').value); detLoad(); });
  $('detTrace').addEventListener('change', detLoad);
  $('detReset').addEventListener('click', detReset);
  $('detStep').addEventListener('click', () => { detStepOnce(); detRender(); });
  $('detAll').addEventListener('click', () => { while (detStepOnce()); detRender(); });
  const detPred = predict($('detPredict'), {
    question: () => 'Run the whole trace with the current desk. Which kind of miss will be the <b>most common</b>?',
    options: [{ label: 'Compulsory', value: 'compulsory' }, { label: 'Capacity', value: 'capacity' }, { label: 'Conflict', value: 'conflict' }],
    answer: () => { const s = E.run(cfg(), det.trace).summary(); const arr = ['compulsory', 'capacity', 'conflict'].sort((a, b) => s[b] - s[a]); return { value: arr[0], why: `Compulsory ${s.compulsory}, capacity ${s.capacity}, conflict ${s.conflict} (hits ${s.hits}).` }; },
  });

  /* ========================= 4. STRIDE ========================= */
  const str = { timer: null, frame: -1 };
  function strParams() { return { stride: +$('strStride').value, count: +$('strCount').value, passes: +$('strPass').value, elemBytes: +$('strElem').value }; }
  function strPreset(name) {
    const c = cfg(), el = +$('strElem').value, wpb = Math.max(1, c.blockBytes / el), cw = c.cacheBytes / el;
    const set = (s, n, p) => { $('strStride').max = Math.max(128, s); $('strStride').value = s; $('strCount').value = n; $('strPass').value = p; };
    if (name === 'unit') set(1, 32, 2);
    else if (name === 'block') set(wpb, 32, 2);
    else if (name === 'pow2') set(Math.min(cw / c.ways, 4096), Math.max(4, c.ways * 2), 2);
    else if (name === 'pow2pad') set(Math.min(cw / c.ways + wpb, 4096), Math.max(4, c.ways * 2), 2);
  }
  function strRender(upTo) {
    const c = cfg(), P = strParams();
    $('strStrideV').textContent = `${P.stride} (= ${P.stride * P.elemBytes} B jump)`;
    $('strCountV').textContent = P.count; $('strPassV').textContent = P.passes;
    const trace = E.strideTrace(P);
    const cache = E.run(c, trace);
    const H = cache.history;
    const N = upTo == null ? H.length : upTo + 1;
    const shown = H.slice(0, N);
    // memory strip: touched blocks (+ small gaps)
    const lastOutcome = new Map(); shown.forEach((r) => lastOutcome.set(r.addr, outcome(r)));
    const cur = upTo != null ? H[upTo] : null;
    const touched = [...new Set(H.map((r) => r.blockAddr))].sort((a, b) => a - b);
    const wpb = c.blockBytes / 4; // draw 4-byte word cells
    let mem = '', prev = null, drawn = 0;
    const box = (b) => {
      let w = '';
      for (let k = 0; k < wpb; k++) {
        const addr = b * c.blockBytes + k * 4;
        const o = lastOutcome.get(addr);
        w += `<div class="mword ${o || ''} ${cur && cur.addr === addr ? 'cur' : ''}" title="addr ${addr} · set ${b % c.numSets}"></div>`;
      }
      return `<div class="mblock" title="block B${b} → set ${b % c.numSets}">${w}</div>`;
    };
    for (const b of touched) {
      if (drawn > 220) { mem += `<span class="muted">… ${touched.length - drawn} more blocks</span>`; break; }
      if (prev != null && b - prev > 1) {
        const gap = b - prev - 1;
        if (gap <= 3) for (let g = prev + 1; g < b; g++) { mem += box(g); drawn++; }
        else mem += `<span class="muted" style="align-self:center;font-size:.75rem">⋯${gap} blocks skipped⋯</span>`;
      }
      mem += box(b); drawn++; prev = b;
    }
    $('strMem').innerHTML = mem;
    $('strMemNote').innerHTML = `Array a[] of ${P.elemBytes}-byte elements at address 0. Each box is a ${c.blockBytes}-byte block (one book); each small cell is 4 bytes. Colour = outcome of the most recent access to that cell.`;
    // sequence
    let seq = '';
    shown.forEach((r, i) => { if (i && i % P.count === 0) seq += '<i class="pass-sep"></i>'; seq += `<i class="${outcome(r)}" title="#${i + 1} a[${trace[i].i * P.stride}] addr ${r.addr}: ${label[outcome(r)]}"></i>`; });
    $('strSeq').innerHTML = seq;
    // set usage
    const acc = new Array(c.numSets).fill(0), mis = new Array(c.numSets).fill(0);
    shown.forEach((r) => { acc[r.index]++; if (!r.hit) mis[r.index]++; });
    const mx = Math.max(1, ...acc);
    $('strSets').innerHTML = acc.slice(0, 256).map((a, s) => `<div class="setcell" title="set ${s}: ${a} accesses, ${mis[s]} misses"><span>${s}</span><div class="fill" style="height:${(a / mx) * 100}%"></div><div class="fill miss" style="height:${(mis[s] / mx) * 100}%"></div></div>`).join('');
    // stats
    const st = { hit: 0, compulsory: 0, capacity: 0, conflict: 0 };
    shown.forEach((r) => st[outcome(r)]++);
    const hr = shown.length ? st.hit / shown.length : 0;
    const used = acc.filter((a) => a > 0).length;
    $('strStats').innerHTML = `<table>
      <tr><td>Accesses</td><td class="num">${shown.length}</td></tr>
      <tr><td>Hit rate</td><td class="num"><b>${pct(hr)}</b></td></tr>
      <tr><td><span class="chip compulsory">compulsory</span></td><td class="num">${st.compulsory}</td></tr>
      <tr><td><span class="chip capacity">capacity</span></td><td class="num">${st.capacity}</td></tr>
      <tr><td><span class="chip conflict">conflict</span></td><td class="num">${st.conflict}</td></tr>
      <tr><td>Sets used</td><td class="num">${used} / ${c.numSets}</td></tr>
      <tr><td>Footprint (distinct blocks)</td><td class="num">${touched.length} (cache holds ${c.numBlocks})</td></tr>
      <tr><td>Total miss penalty</td><td class="num">${(shown.length - st.hit) * c.missPenalty} cyc</td></tr>
      <tr><td>AMAT = ${c.hitTime} + ${(1 - hr).toFixed(3)} × ${c.missPenalty}</td><td class="num"><b>${(c.hitTime + (1 - hr) * c.missPenalty).toFixed(2)}</b> cyc</td></tr></table>`;
    if (upTo == null) { strChartAndInsight(c, P, cache, used, touched.length); if (typeof strPred !== 'undefined') strPred.redraw(); }
  }
  function strChartAndInsight(c, P, cache, used, footprint) {
    const maxS = Math.max(64, Math.min(256, Math.max(P.stride, c.cacheBytes / P.elemBytes / c.ways) * 1.25 | 0));
    const strides = [];
    for (let s = 1; s <= maxS; s++) strides.push(s);
    const curve = (passes) => strides.map((s) => [s, E.run(c, E.strideTrace({ ...P, stride: s, passes })).summary().hitRate * 100]);
    const series = [{ name: `your scenario: ${P.count} elems × ${P.passes} pass${P.passes > 1 ? 'es' : ''}`, color: '#8b5cf6', points: curve(P.passes) }];
    if (P.passes > 1) series.push({ name: '1 pass (cold)', color: '#3b82f6', points: curve(1), dash: true });
    // reference sweep: exactly #blocks elements, 2 passes -> would fit if perfectly spread, so dips = conflicts
    series.push({ name: `fits-in-cache sweep: ${c.numBlocks} elems × 2`, color: '#ef4444', points: strides.map((s) => [s, E.run(c, E.strideTrace({ ...P, stride: s, count: c.numBlocks, passes: 2 })).summary().hitRate * 100]) });
    const wpbE = c.blockBytes / P.elemBytes, cw = c.cacheBytes / P.elemBytes / c.ways;
    const markers = [];
    if (wpbE >= 1 && wpbE <= maxS) markers.push({ x: wpbE, label: 'stride = block', color: '#3b82f6' });
    for (let k = cw; k <= maxS; k *= 2) markers.push({ x: k, label: k === cw ? 'stride = cache/ways' : '', color: '#ef4444', dy: 14 });
    const xTicks = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256].filter((t) => t <= maxS);
    C.line($('strChart'), { series, xTicks, xLabel: `stride (elements of ${P.elemBytes} B)`, yLabel: 'hit rate %', yMax: 100, markers, cursor: P.stride, yFmt: (v) => Math.round(v) + '' });
    const jump = P.stride * P.elemBytes, s = cache.summary();
    let msg = '';
    if (jump < c.blockBytes) msg += `<b>Spatial locality alive:</b> each ${c.blockBytes}-B book serves ${c.blockBytes / jump} consecutive accesses, so the first pass hits ≈ 1 − ${jump}/${c.blockBytes} = ${pct(1 - jump / c.blockBytes)}. `;
    else msg += `<b>Spatial locality lost:</b> the ${jump}-B jump is ≥ the ${c.blockBytes}-B block, so every access needs a new book; the first pass is all misses. Only re-use in later passes (temporal locality) can produce hits. `;
    if (P.passes > 1) {
      if (s.conflict > 0) msg += `<br><b>Conflicts:</b> the walk uses only ${used} of ${c.numSets} sets, so books evict each other even though the cache has room (${s.conflict} conflict misses). Power-of-two strides (multiples of ${cw} elements here) are the worst offenders; adding a little padding (e.g. stride ${P.stride + Math.max(1, wpbE)}) spreads books across sets. `;
      if (s.capacity > 0) msg += `<br><b>Capacity:</b> the walk touches ${footprint} distinct blocks but the cache holds ${c.numBlocks}; even perfect placement cannot keep them all (${s.capacity} capacity misses). `;
      if (!s.conflict && !s.capacity) msg += '<br><b>Second pass:</b> everything still on the desk — pure temporal-locality hits. ';
    }
    $('strInsight').className = 'insight ' + (s.hitRate > 0.6 ? 'ok' : s.hitRate < 0.2 ? 'warn' : '');
    $('strInsight').innerHTML = msg;
  }
  function strStop() { if (str.timer) { clearInterval(str.timer); str.timer = null; } }
  ['strStride', 'strCount', 'strPass', 'strElem'].forEach((id) => $(id).addEventListener('input', () => { strStop(); if (id !== 'strElem') $('strPreset').value = 'custom'; strRender(); }));
  $('strPreset').addEventListener('change', () => { strStop(); strPreset($('strPreset').value); strRender(); });
  $('strAnim').addEventListener('click', () => {
    strStop(); const P = strParams(); const total = P.count * P.passes; str.frame = 0;
    str.timer = setInterval(() => { strRender(str.frame); if (++str.frame >= total) { strStop(); strRender(); } }, Math.max(40, 2400 / total));
  });
  $('strStop').addEventListener('click', () => { strStop(); strRender(); });
  const strPred = predict($('strPredict'), {
    question: () => { const P = strParams(); return `Stride ${P.stride}, ${P.count} elements, ${P.passes} pass(es) on the current cache. Overall hit rate?`; },
    options: BUCKETS,
    answer: () => { const s = E.run(cfg(), E.strideTrace(strParams())).summary(); return { value: bucket(s.hitRate), why: `Simulated hit rate = ${pct(s.hitRate)} (${s.hits}/${s.accesses}).` }; },
  });

  /* ========================= 5. MATRIX ========================= */
  const mx = { order: 'row', timer: null };
  function mxRuns() {
    const c = cfg(), n = +$('mxSize').value, pad = +$('mxPad').value;
    const mk = (order) => { const tr = E.matrixTrace({ rows: n, cols: n, pad, order }); const cache = E.run(c, tr); return { tr, cache, s: cache.summary() }; };
    return { c, n, pad, row: mk('row'), col: mk('col') };
  }
  function mxGrid(el, run, n, pad, upTo) {
    const map = new Map();
    const H = run.cache.history, N = upTo == null ? H.length : Math.min(H.length, upTo + 1);
    for (let k = 0; k < N; k++) map.set(run.tr[k].i * (n + pad) + run.tr[k].j, outcome(H[k]));
    const cur = upTo != null && upTo < H.length ? run.tr[upTo] : null;
    const size = n > 16 ? 11 : 20;
    el.style.gridTemplateColumns = `repeat(${n + pad}, ${size}px)`;
    let h = '';
    for (let i = 0; i < n; i++) for (let j = 0; j < n + pad; j++) {
      if (j >= n) { h += `<div class="mcell pad" style="width:${size}px;height:${size}px"></div>`; continue; }
      const o = map.get(i * (n + pad) + j) || '';
      h += `<div class="mcell ${o} ${cur && cur.i === i && cur.j === j ? 'cur' : ''}" style="width:${size}px;height:${size}px" title="a[${i}][${j}] @ ${(i * (n + pad) + j) * 4}"></div>`;
    }
    el.innerHTML = h;
  }
  function mxStats(el, run, c) {
    const s = run.s;
    el.innerHTML = `<div class="row"><span class="chip hit">hit ${pct(s.hitRate)}</span><span class="chip compulsory">comp ${s.compulsory}</span><span class="chip capacity">cap ${s.capacity}</span><span class="chip conflict">conf ${s.conflict}</span></div>
      <div class="muted mono" style="margin-top:.3rem">AMAT = ${c.hitTime} + ${s.missRate.toFixed(3)} × ${c.missPenalty} = <b>${s.amat.toFixed(2)}</b> cyc · ${s.accesses} accesses, ${s.misses} misses</div>`;
  }
  function mxRender(upTo) {
    const R = mxRuns(), c = R.c;
    $('mxPadV').textContent = R.pad;
    mxGrid($('mxGridA'), R.row, R.n, R.pad, upTo); mxGrid($('mxGridB'), R.col, R.n, R.pad, upTo);
    mxStats($('mxStatsA'), R.row, c); mxStats($('mxStatsB'), R.col, c);
    const N = R.n, cols = N + R.pad;
    const rowCode = `<span class="kw">int</span> a[${N}][${cols}];  <span style="opacity:.6">// ${cols * N * 4} bytes</span>\n<span class="kw">for</span> (i = 0; i &lt; ${N}; i++)\n  <span class="kw">for</span> (j = 0; j &lt; ${N}; j++)\n    <span class="hl">sum += a[i][j];</span>   <span style="opacity:.6">// next: +4 B</span>`;
    const colCode = `<span class="kw">int</span> a[${N}][${cols}];\n<span class="kw">for</span> (j = 0; j &lt; ${N}; j++)\n  <span class="kw">for</span> (i = 0; i &lt; ${N}; i++)\n    <span class="hl">sum += a[i][j];</span>   <span style="opacity:.6">// next: +${cols * 4} B</span>`;
    $('mxCode').innerHTML = mx.order === 'row' ? rowCode : colCode;
    const rowBytes = cols * 4, setsCol0 = new Set(); for (let i = 0; i < N; i++) setsCol0.add(Math.floor(i * rowBytes / c.blockBytes) % c.numSets);
    const matBytes = N * cols * 4;
    let t = `Matrix = ${matBytes} B vs cache ${c.cacheBytes} B. <b>Row-major</b> moves 4 B per step: one miss per ${c.blockBytes / 4} elements → ${pct(R.row.s.hitRate)} hits. ` +
      `<b>Column-major</b> jumps ${rowBytes} B per step (a stride of ${cols} elements), so every element in a column comes from a different book. `;
    t += `The ${N} rows of one column fall into only <b>${setsCol0.size}</b> of ${c.numSets} sets. `;
    if (R.col.s.hitRate < 0.1) t += `By the time the walk returns to column j+1, the needed book was already evicted → ${pct(R.col.s.hitRate)} hits (${R.col.s.conflict} conflict, ${R.col.s.capacity} capacity misses). `;
    else t += `Here the needed books survive until the next column → ${pct(R.col.s.hitRate)} hits. `;
    t += R.pad === 0 && setsCol0.size < Math.min(N, c.numSets) ? ' Try <b>padding</b> (slider) to spread rows over more sets — or simply <b>interchange the loops</b>.' : R.pad ? ` With ${R.pad} padding column(s), rows now spread over ${setsCol0.size} sets.` : '';
    $('mxInsight').innerHTML = t;
    if (typeof mxPred !== 'undefined' && upTo == null) mxPred.redraw();
  }
  function mxStop() { if (mx.timer) { clearInterval(mx.timer); mx.timer = null; } }
  document.querySelectorAll('#mxOrder button').forEach((b) => b.addEventListener('click', () => { document.querySelectorAll('#mxOrder button').forEach((x) => x.classList.toggle('on', x === b)); mx.order = b.dataset.v; mxRender(); }));
  ['mxSize', 'mxPad'].forEach((id) => $(id).addEventListener('input', () => { mxStop(); mxRender(); }));
  $('mxAnim').addEventListener('click', () => { mxStop(); const n = +$('mxSize').value; let k = 0; const total = n * n; mx.timer = setInterval(() => { mxRender(k); k += Math.max(1, total / 160 | 0); if (k >= total) { mxStop(); mxRender(); } }, 45); });
  $('mxStop').addEventListener('click', () => { mxStop(); mxRender(); });
  $('mxInstant').addEventListener('click', () => { mxStop(); mxRender(); });
  const mxPred = predict($('mxPredict'), {
    question: () => `Column-major walk of the ${$('mxSize').value}×${$('mxSize').value} matrix (padding ${$('mxPad').value}) on the current cache. Hit rate?`,
    options: BUCKETS,
    answer: () => { const s = mxRuns().col.s; return { value: bucket(s.hitRate), why: `Simulated: ${pct(s.hitRate)}.` }; },
  });

  /* ========================= 6. AMAT ========================= */
  let amatMix = 'R';
  function withMix(trace) {
    if (amatMix === 'R') return trace;
    if (amatMix === 'W') return trace.map((t) => ({ ...t, op: 'W' }));
    return trace.flatMap((t) => [{ ...t, op: 'R' }, { ...t, op: 'W' }]);
  }
  function scenarios() {
    const c = cfg(), el = 4, wpb = Math.max(1, c.blockBytes / el), cw = c.cacheBytes / el, cwWay = cw / c.ways;
    const cnt = Math.max(4, c.ways * 2);
    let n = 1; while (n * n < cw * 4) n *= 2; n = Math.min(n, 32);
    return [
      { name: 'Unit stride', note: `stride 1, ${Math.max(4, cw / 2)} elems × 2 passes`, trace: withMix(E.strideTrace({ stride: 1, count: Math.max(4, cw / 2), passes: 2 })) },
      { name: 'Stride = block', note: `stride ${wpb}, ${Math.max(4, c.numBlocks / 2)} elems × 2`, trace: withMix(E.strideTrace({ stride: wpb, count: Math.max(4, c.numBlocks / 2), passes: 2 })) },
      { name: 'Power-of-2 stride', note: `stride ${cwWay} (cache/ways), ${cnt} elems × 2`, trace: withMix(E.strideTrace({ stride: cwWay, count: cnt, passes: 2 })) },
      { name: 'Padded stride', note: `stride ${cwWay + wpb}, ${cnt} elems × 2`, trace: withMix(E.strideTrace({ stride: cwWay + wpb, count: cnt, passes: 2 })) },
      { name: 'Row-major', note: `${n}×${n} int matrix`, trace: withMix(E.matrixTrace({ rows: n, cols: n, order: 'row' })) },
      { name: 'Column-major', note: `${n}×${n} int matrix`, trace: withMix(E.matrixTrace({ rows: n, cols: n, order: 'col' })) },
      { name: 'Clerk trace', note: 'trace from tab 2 (as typed)', trace: clk.trace },
    ];
  }
  function amatRender() {
    const sc = scenarios(), c = cfg();
    const res = sc.map((s) => ({ ...s, p: E.POLICIES.map((p) => E.run(cfg({ write: p.write, alloc: p.alloc }), s.trace).summary()) }));
    let h = `<tr><th rowspan="2">Scenario</th><th rowspan="2" class="num">Acc.</th><th rowspan="2">Misses (WB+WA)<br><small>comp / cap / conf</small></th>${E.POLICIES.map((p) => `<th colspan="3" style="text-align:center;color:${POLCOL[p.short]}">${p.short}</th>`).join('')}</tr><tr>${E.POLICIES.map(() => '<th class="num">hit %</th><th class="num">AMAT</th><th class="num">traffic B</th>').join('')}</tr>`;
    res.forEach((r) => {
      const w = r.p[2];
      const minA = Math.min(...r.p.map((s) => s.amat));
      h += `<tr><td><b>${r.name}</b><br><small class="muted">${r.note}</small></td><td class="num">${w.accesses}</td><td><span class="chip compulsory">${w.compulsory}</span> <span class="chip capacity">${w.capacity}</span> <span class="chip conflict">${w.conflict}</span></td>` +
        r.p.map((s) => `<td class="num">${pct(s.hitRate)}</td><td class="num" style="${s.amat === minA ? 'font-weight:700;color:var(--hit)' : ''}">${s.amat.toFixed(2)}</td><td class="num">${s.trafficBytes}</td>`).join('') + '</tr>';
    });
    $('amatTable').innerHTML = h;
    const groups = res.map((r) => r.name.replace(' stride', '').replace('Power-of-2', 'Pow-2'));
    C.bars($('amatChart'), { groups, yLabel: 'AMAT (cycles)', series: E.POLICIES.map((p, i) => ({ name: p.short, color: POLCOL[p.short], values: res.map((r) => r.p[i].amat) })) });
    C.stacked($('amatMissChart'), { rows: res.map((r) => ({ label: r.name, parts: [
      { name: 'hit', color: COLORS.hit, value: r.p[2].hits }, { name: 'compulsory', color: COLORS.compulsory, value: r.p[2].compulsory },
      { name: 'capacity', color: COLORS.capacity, value: r.p[2].capacity }, { name: 'conflict', color: COLORS.conflict, value: r.p[2].conflict }] })) });
    const u = res[0].p[2];
    $('amatFormula').innerHTML = `Example (unit stride, WB+WA, reads): AMAT = ${c.hitTime} + ${u.missRate.toFixed(3)} × ${c.missPenalty} = <b>${u.amatFormula.toFixed(2)}</b> cycles; measured = ${u.amat.toFixed(2)}. They agree for pure reads; with writes, the measured value also counts write-through stalls (${c.writeBuffer ? 'hidden by the write buffer' : c.memTime + ' cyc each'}) and dirty write-backs (${c.missPenalty} cyc each).`;
    // sensitivity
    $('amatMPV').textContent = $('amatMP').value;
    const mps = []; for (let m = 5; m <= 300; m += 15) mps.push(m);
    const pal = ['#10b981', '#3b82f6', '#ef4444', '#f59e0b', '#0ea5e9', '#a855f7', '#64748b'];
    C.line($('amatSens'), { xLabel: 'miss penalty (cycles)', yLabel: 'AMAT', cursor: null, markers: [{ x: +$('amatMP').value, label: 'chosen', color: '#1e293b' }],
      series: res.slice(0, 6).map((r, i) => ({ name: r.name, color: pal[i], dash: i === 5, points: mps.map((m) => [m, E.run(cfg({ missPenalty: m }), r.trace).summary().amat]) })) });
  }
  document.querySelectorAll('#amatMix button').forEach((b) => b.addEventListener('click', () => { document.querySelectorAll('#amatMix button').forEach((x) => x.classList.toggle('on', x === b)); amatMix = b.dataset.v; amatRender(); }));
  $('amatMP').addEventListener('input', () => { $('cfgMP').value = $('amatMP').value; cfgChanged(); });

  /* ========================= wiring ========================= */
  ['cfgCache', 'cfgBlock'].forEach((id) => $(id).addEventListener('change', () => { refreshAssocOptions(); $('cfgPreset').value = 'custom'; cfgChanged(); }));
  ['cfgAssoc', 'cfgRepl', 'cfgAddr', 'cfgHit', 'cfgMem', 'cfgMP', 'cfgWB'].forEach((id) => $(id).addEventListener('change', () => { if (['cfgAssoc'].includes(id)) $('cfgPreset').value = 'custom'; cfgChanged(); }));
  $('cfgPreset').addEventListener('change', () => { if ($('cfgPreset').value !== 'custom') { applyPreset($('cfgPreset').value); cfgChanged(); } });

  onCfg(renderAnatomy);
  onCfg(drawQuiz);
  onCfg(clkReset);
  onCfg(() => { if ($('detPreset').value !== 'tc2') $('detTrace').value = detPresetTrace($('detPreset').value); detLoad(); });
  onCfg(() => { if ($('strPreset').value !== 'custom') strPreset($('strPreset').value); strRender(); });
  onCfg(() => mxRender());
  onCfg(() => { $('amatMP').value = $('cfgMP').value; amatRender(); });

  // init
  applyPreset('small');
  $('clkTrace').value = CLK_PRESETS.tc1;
  try { clk.trace = E.parseTrace($('clkTrace').value); } catch (e) { /* ignore */ }
  $('detTrace').value = detPresetTrace('tc2');
  // TC2 preset only meaningful on its own desk; start detective on generalised "mix" for the default desk
  $('detPreset').value = 'mix'; $('detTrace').value = detPresetTrace('mix');
  try { det.trace = E.parseTrace($('detTrace').value); } catch (e) { /* ignore */ }
  strPreset('unit');
  cfgChanged();
  clkLoad();
  const h = location.hash.slice(1);
  if (h && $('p-' + h)) showTab(h); else showTab('intro');
  // walker: follows the dashed path desk -> library -> desk, legs swing, faces direction of travel
  const wk = document.getElementById('walker'), wp = document.getElementById('walkPath');
  if (wk && wp && wp.getTotalLength) {
    const L = wp.getTotalLength(), T = 5200, t0 = performance.now();
    const step = (now) => {
      const ph = ((now - t0) % T) / T, fwd = ph < .5, u = fwd ? ph * 2 : 2 - ph * 2;
      const e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;   // ease in-out
      const pt = wp.getPointAtLength(e * L), sw = Math.sin(now / 110) * 5;
      wk.setAttribute('transform', `translate(${pt.x.toFixed(1)},${pt.y.toFixed(1)}) scale(${fwd ? 1 : -1},1)`);
      wk.querySelector('.legA').setAttribute('x2', sw); wk.querySelector('.legB').setAttribute('x2', -sw);
      wk.querySelector('.armA').setAttribute('x2', -sw * .8); wk.querySelector('.armB').setAttribute('x2', sw * .8);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  window.__lab = { cfg, clk, det };
})();
