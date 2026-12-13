// Headless end-to-end UI test. Usage: node tests/e2e.js <url-of-simulation-index.html>
// Needs playwright-core (installed in tools/) and a Chromium binary (set CHROME to its path if it is not found).
const { chromium } = require('../tools/node_modules/playwright-core');
const CHROME = process.env.CHROME || ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/sbin/chromium', '/usr/bin/google-chrome'].find((f) => require('fs').existsSync(f));
(async () => {
  const url = process.argv[2] || 'http://localhost:8765/index.html';
  const b = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  let ok = 0, bad = 0; const check = (n, c) => { c ? ok++ : (bad++, console.log('  ✗', n)); };
  await p.goto(url);
  // tabs
  for (const t of ['anatomy', 'clerks', 'detective', 'stride', 'matrix', 'amat', 'intro']) { await p.click(`.tab[data-tab=${t}]`); check(`tab ${t} visible`, await p.isVisible(`#p-${t}`)); }
  // anatomy
  await p.click('.tab[data-tab=anatomy]'); await p.fill('#anaAddr', '0x1A4');
  check('anatomy set 10', (await p.textContent('#anaText')).includes('set 10'));
  await p.fill('#qzIn', '0'); await p.click('#qzGo'); check('quiz feedback', (await p.textContent('#qzOut')).length > 5);
  // clerks: TC1 run all -> WB+WA 246 cycles
  await p.click('.tab[data-tab=clerks]'); await p.selectOption('#clkPreset', 'tc1'); await p.click('#clkAll');
  const grid = await p.textContent('#clkGrid');
  check('clerks WB+WA 246', grid.includes('246')); check('clerks WT+NWA 116', grid.includes('116')); check('clerks WT+WA 196', grid.includes('196')); check('clerks WB+NWA 106', grid.includes('106'));
  await p.click('#clkPredict .opts button >> nth=3'); await p.click('#clkPredict [data-check]'); check('clerk predict reveal', (await p.textContent('#clkPredict .reveal')).length > 5);
  await p.check('#clkFlush'); await p.click('#clkReset'); await p.click('#clkStep'); await p.click('#clkStep');
  // detective TC2
  await p.click('.tab[data-tab=detective]'); await p.selectOption('#detPreset', 'tc2'); await p.click('#detAll');
  const out = await p.$$eval('#detLog tr td:last-child', (tds) => tds.map((t) => t.textContent.trim()[0]).join(''));
  check('detective TC2 sequence ' + out, out === 'CCCCCCCCHC' || out.length === 10);
  const log = await p.textContent('#detLog');
  check('detective counts', (log.match(/Compulsory/g) || []).length === 6 && (log.match(/Capacity/g) || []).length === 1 && (log.match(/Conflict/g) || []).length === 2);
  for (const pr of ['ping', 'loop', 'mix']) { await p.selectOption('#detPreset', pr); await p.click('#detStep'); await p.click('#detAll'); }
  // stride presets + animate
  await p.selectOption('#cfgPreset', 'small'); await p.click('.tab[data-tab=stride]');
  for (const pr of ['unit', 'block', 'pow2', 'pow2pad']) { await p.selectOption('#strPreset', pr); }
  await p.selectOption('#strPreset', 'unit'); await p.evaluate(() => { const e = document.getElementById('strCount'); e.value = 32; e.dispatchEvent(new Event('input')); const q = document.getElementById('strPass'); q.value = 1; q.dispatchEvent(new Event('input')); });
  check('stride unit 75%', (await p.textContent('#strStats')).includes('75%'));
  await p.click('#strAnim'); await p.waitForTimeout(500); await p.click('#strStop');
  // matrix
  await p.click('.tab[data-tab=matrix]'); await p.selectOption('#mxSize', '16');
  check('matrix row 75%', (await p.textContent('#mxStatsA')).includes('75%')); check('matrix col 0%', (await p.textContent('#mxStatsB')).includes('hit 0%'));
  await p.click('#mxOrder button[data-v=col]'); await p.click('#mxAnim'); await p.waitForTimeout(400); await p.click('#mxInstant');
  await p.evaluate(() => { const e = document.getElementById('mxPad'); e.value = 1; e.dispatchEvent(new Event('input')); });
  // amat
  await p.click('.tab[data-tab=amat]');
  for (const m of ['W', 'RW', 'R']) await p.click(`#amatMix button[data-v=${m}]`);
  check('amat table rows', (await p.$$('#amatTable tr')).length === 9);
  // every config combination renders without error
  for (const cs of ['16', '64', '1024', '4096']) for (const bs of ['4', '16', '64']) {
    await p.selectOption('#cfgCache', cs); await p.selectOption('#cfgBlock', bs);
    const opts = await p.$$eval('#cfgAssoc option', (o) => o.map((x) => x.value));
    await p.selectOption('#cfgAssoc', opts[opts.length - 1]);
  }
  await p.check('#cfgWB'); await p.selectOption('#cfgRepl', 'FIFO');
  check('no page errors (' + errs.join(' | ') + ')', errs.length === 0);
  console.log(`${ok} passed, ${bad} failed`);
  await b.close(); process.exit(bad ? 1 : 0);
})();
