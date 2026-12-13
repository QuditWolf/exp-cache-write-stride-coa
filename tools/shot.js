// usage: node shot.js <url> <out.png> [jsToRunBefore] [width]
const { chromium } = require('playwright-core');
(async () => {
  const [url, out, pre, w] = process.argv.slice(2);
  const b = await chromium.launch({ executablePath: '/usr/sbin/chromium', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: +(w || 1440), height: 900 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text()); });
  await p.goto(url, { waitUntil: 'networkidle' }).catch(e => errs.push('goto ' + e.message));
  if (pre) { const r = await p.evaluate(pre).catch(e => 'EVAL ' + e.message); if (r !== undefined) console.log('eval:', typeof r === 'string' ? r : JSON.stringify(r)); }
  await p.waitForTimeout(700);
  await p.screenshot({ path: out, fullPage: !process.env.VIEW });
  console.log(errs.join('\n') || 'no errors');
  await b.close();
})();
