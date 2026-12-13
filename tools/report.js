// Render docs/report.md -> docs/report.pdf (A4) with headless Chromium.
const fs = require('fs'), path = require('path');
const { marked } = require('marked'); const katex = require('katex');
const { chromium } = require('playwright-core');
const CHROME = process.env.CHROME || ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/sbin/chromium', '/usr/bin/google-chrome'].find((f) => require('fs').existsSync(f));
const D = path.resolve(__dirname, '..', 'docs');
let src = fs.readFileSync(path.join(D, 'report.md'), 'utf8');
const code = []; src = src.replace(/```[\s\S]*?```|`[^`\n]+`/g, (m) => `@@C${code.push(m) - 1}@@`);
const m = []; src = src.replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => `@@M${m.push(katex.renderToString(t, { displayMode: true })) - 1}@@`)
  .replace(/\$([^$\n]+?)\$/g, (_, t) => `@@M${m.push(katex.renderToString(t)) - 1}@@`).replace(/@@C(\d+)@@/g, (_, i) => code[i]);
const body = marked.parse(src).replace(/@@M(\d+)@@/g, (_, i) => m[i]);
const css = fs.readFileSync(path.join(__dirname, 'node_modules/katex/dist/katex.min.css'), 'utf8').replace(/url\(fonts\//g, `url(file://${path.join(__dirname, 'node_modules/katex/dist/fonts')}/`);
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Write Policies, Miss Types and Stride Performance</title><style>${css}
body{font:10.5pt/1.45 'Inter',system-ui,sans-serif;color:#1e293b;margin:0}
h1{font-size:17pt;margin:0 0 6pt;color:#1e293b} h2{font-size:12.5pt;color:#3b82f6;margin:12pt 0 4pt;border-bottom:1px solid #e2e8f0;padding-bottom:2pt} h3{font-size:11pt;margin:8pt 0 3pt}
p,li{margin:3pt 0} table{border-collapse:collapse;width:100%;font-size:9pt;margin:5pt 0} th,td{border:1px solid #cbd5e1;padding:2pt 5pt;text-align:left} th{background:#f1f5f9}
pre{background:#f1f5f9;padding:6pt;border-radius:4pt;font-size:8.3pt;line-height:1.3;white-space:pre-wrap} code{font-family:'Fira Code',monospace;font-variant-ligatures:none;font-size:.9em}
img{width:100%;max-height:300pt;object-fit:contain;object-position:left top;border:1px solid #e2e8f0;border-radius:4pt;margin-top:4pt} em{color:#475569}
</style></head><body>${body}</body></html>`;
(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const p = await b.newPage();
  const tmp = path.join(D, '_report.html'); fs.writeFileSync(tmp, html);
  await p.goto('file://' + tmp); await p.waitForTimeout(500);
  await p.pdf({ path: path.join(D, 'report.pdf'), format: 'A4', margin: { top: '16mm', bottom: '16mm', left: '16mm', right: '16mm' }, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#64748b">EEM713 VLAB 16 · Shabd Sahni · <span class="pageNumber"></span>/<span class="totalPages"></span></div>' });
  fs.unlinkSync(tmp); await b.close();
  try { require('child_process').execFileSync('qpdf', ['--remove-info', '--remove-metadata', '--replace-input', path.join(D, 'report.pdf')]); } catch (e) { /* qpdf optional */ }
  console.log('docs/report.pdf');
})();
