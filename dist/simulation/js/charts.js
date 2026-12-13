/* charts.js — tiny dependency-free SVG charts (line, grouped bar, stacked bar) */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = (v) => (Math.abs(v) >= 100 ? Math.round(v) : Math.abs(v) >= 10 ? v.toFixed(1).replace(/\.0$/, '') : +v.toFixed(2));

  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }

  /** line chart. opts: {series:[{name,color,points:[[x,y]...],dash}], xLabel, yLabel, yMax, yFmt, xLog2, markers:[{x,label,color}], bands:[{x0,x1,color,label}], cursor:x} */
  function line(el, o) {
    const W = 760, H = 300, L = 54, R = 16, T = 26, B = 44;
    const all = o.series.flatMap((s) => s.points);
    if (!all.length) { el.innerHTML = ''; return; }
    const tx = o.xLog2 ? (x) => Math.log2(x) : (x) => x;
    const xs = all.map((p) => tx(p[0]));
    const x0 = Math.min(...xs), x1 = Math.max(...xs) || 1;
    const yMax = o.yMax != null ? o.yMax : niceMax(Math.max(...all.map((p) => p[1])));
    const X = (x) => L + ((tx(x) - x0) / (x1 - x0 || 1)) * (W - L - R);
    const Y = (y) => H - B - (y / yMax) * (H - T - B);
    const yF = o.yFmt || fmt;
    let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="${NS}">`;
    (o.bands || []).forEach((b) => {
      s += `<rect x="${X(b.x0)}" y="${T}" width="${Math.max(2, X(b.x1) - X(b.x0))}" height="${H - T - B}" fill="${b.color}" opacity=".18"/>`;
      if (b.label) s += `<text x="${(X(b.x0) + X(b.x1)) / 2}" y="${T - 6}" text-anchor="middle" style="fill:${b.color};font-weight:600">${esc(b.label)}</text>`;
    });
    for (let i = 0; i <= 4; i++) {
      const y = (yMax * i) / 4;
      s += `<line class="gridl" x1="${L}" x2="${W - R}" y1="${Y(y)}" y2="${Y(y)}"/><text x="${L - 6}" y="${Y(y) + 4}" text-anchor="end">${esc(yF(y))}</text>`;
    }
    const ticks = o.xTicks || [...new Set(all.map((p) => p[0]))].filter((_, i, a) => a.length <= 16 || i % Math.ceil(a.length / 16) === 0);
    ticks.forEach((t) => { s += `<text x="${X(t)}" y="${H - B + 16}" text-anchor="middle">${esc(t)}</text>`; });
    s += `<line class="axis" x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}"/><line class="axis" x1="${L}" x2="${L}" y1="${T}" y2="${H - B}"/>`;
    if (o.xLabel) s += `<text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle" style="font-weight:600">${esc(o.xLabel)}</text>`;
    if (o.yLabel) s += `<text transform="translate(13 ${(T + H - B) / 2}) rotate(-90)" text-anchor="middle" style="font-weight:600">${esc(o.yLabel)}</text>`;
    (o.markers || []).forEach((m) => {
      s += `<line x1="${X(m.x)}" x2="${X(m.x)}" y1="${T}" y2="${H - B}" stroke="${m.color || '#888'}" stroke-dasharray="4 3"/>`;
      if (m.label) s += `<text x="${X(m.x) + 3}" y="${T + 10 + (m.dy || 0)}" style="fill:${m.color || '#555'};font-weight:600">${esc(m.label)}</text>`;
    });
    o.series.forEach((se) => {
      const d = se.points.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
      s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="2.2" ${se.dash ? 'stroke-dasharray="6 4"' : ''}/>`;
      if (se.points.length <= 64) se.points.forEach((p) => { s += `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="2.6" fill="${se.color}"><title>${esc(se.name)}: x=${p[0]}, y=${yF(p[1])}</title></circle>`; });
    });
    if (o.cursor != null) {
      s += `<line x1="${X(o.cursor)}" x2="${X(o.cursor)}" y1="${T}" y2="${H - B}" stroke="#1e293b" stroke-width="1.5"/>`;
      o.series.forEach((se) => { const p = se.points.find((q) => q[0] === o.cursor); if (p) s += `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="6" fill="none" stroke="#1e293b" stroke-width="2"/>`; });
    }
    let lx = L + 8;
    o.series.forEach((se) => { s += `<rect x="${lx}" y="${T - 20}" width="12" height="4" fill="${se.color}"/><text x="${lx + 16}" y="${T - 14}">${esc(se.name)}</text>`; lx += 24 + se.name.length * 6.4; });
    s += '</svg>';
    el.innerHTML = s;
  }

  /** grouped bar. opts: {groups:[label], series:[{name,color,values:[]}], yLabel, yFmt, highlightMin} */
  function bars(el, o) {
    const W = o.width || 520, H = o.height || 270, L = 52, R = 10, T = 28, B = 48;
    const yMax = niceMax(Math.max(1e-9, ...o.series.flatMap((s) => s.values)));
    const gW = (W - L - R) / o.groups.length;
    const bw = Math.min(34, (gW - 12) / o.series.length);
    const Y = (y) => H - B - (y / yMax) * (H - T - B);
    const yF = o.yFmt || fmt;
    let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="${NS}">`;
    for (let i = 0; i <= 4; i++) { const y = (yMax * i) / 4; s += `<line class="gridl" x1="${L}" x2="${W - R}" y1="${Y(y)}" y2="${Y(y)}"/><text x="${L - 6}" y="${Y(y) + 4}" text-anchor="end">${esc(yF(y))}</text>`; }
    o.groups.forEach((g, gi) => {
      const gx = L + gi * gW + (gW - bw * o.series.length) / 2;
      o.series.forEach((se, si) => {
        const v = se.values[gi];
        const x = gx + si * bw;
        s += `<rect x="${x}" y="${Y(v)}" width="${bw - 3}" height="${Math.max(0, H - B - Y(v))}" fill="${se.color}" rx="2"><title>${esc(g)} · ${esc(se.name)}: ${yF(v)}</title></rect>`;
        if (o.series.length * o.groups.length <= 16) s += `<text x="${x + (bw - 3) / 2}" y="${Y(v) - 3}" text-anchor="middle" style="font-size:10px">${esc(yF(v))}</text>`;
      });
      s += `<text x="${L + gi * gW + gW / 2}" y="${H - B + 15}" text-anchor="middle" style="font-size:10.5px">${esc(g)}</text>`;
    });
    s += `<line class="axis" x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}"/>`;
    if (o.yLabel) s += `<text transform="translate(12 ${(T + H - B) / 2}) rotate(-90)" text-anchor="middle" style="font-weight:600">${esc(o.yLabel)}</text>`;
    let lx = L;
    o.series.forEach((se) => { s += `<rect x="${lx}" y="${H - 18}" width="10" height="10" fill="${se.color}" rx="2"/><text x="${lx + 14}" y="${H - 9}">${esc(se.name)}</text>`; lx += 30 + se.name.length * 6.2; });
    if (o.title) s += `<text x="${L}" y="${T - 12}" style="font-weight:700">${esc(o.title)}</text>`;
    s += '</svg>';
    el.innerHTML = s;
  }

  /** stacked horizontal bars per row. opts: {rows:[{label, parts:[{name,color,value}]}], total} */
  function stacked(el, o) {
    const W = o.width || 560, rowH = 24, L = 120, R = 30, T = 10;
    const H = T + o.rows.length * (rowH + 8) + 30;
    const max = Math.max(1, ...o.rows.map((r) => r.parts.reduce((a, p) => a + p.value, 0)));
    let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="${NS}">`;
    o.rows.forEach((r, i) => {
      const y = T + i * (rowH + 8);
      s += `<text x="${L - 6}" y="${y + rowH / 2 + 4}" text-anchor="end">${esc(r.label)}</text>`;
      let x = L;
      r.parts.forEach((p) => {
        const w = (p.value / max) * (W - L - R);
        if (w > 0) {
          s += `<rect x="${x}" y="${y}" width="${w}" height="${rowH}" fill="${p.color}"><title>${esc(r.label)} · ${esc(p.name)}: ${p.value}</title></rect>`;
          if (w > 22) s += `<text x="${x + w / 2}" y="${y + rowH / 2 + 4}" text-anchor="middle" style="fill:#fff;font-weight:700">${p.value}</text>`;
        }
        x += w;
      });
    });
    let lx = L;
    (o.rows[0] ? o.rows[0].parts : []).forEach((p) => { s += `<rect x="${lx}" y="${H - 18}" width="10" height="10" fill="${p.color}" rx="2"/><text x="${lx + 14}" y="${H - 9}">${esc(p.name)}</text>`; lx += 30 + p.name.length * 6.2; });
    s += '</svg>';
    el.innerHTML = s;
  }

  window.Charts = { line, bars, stacked, fmt };
})();
