// Headless end-to-end UI test. Usage: node tests/e2e.js <url-of-simulation-index.html>
// Needs playwright-core (installed in tools/) and Chromium (CHROME env var or /usr/sbin/chromium).
const { chromium } = require('../tools/node_modules/playwright-core');
(async () => {
  const url = process.argv[2] || 'http://localhost:8765/index.html';
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/sbin/chromium', args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  let ok = 0, bad = 0; const check = (n, c) => { c ? ok++ : (bad++, console.log('  x', n)); };
  await p.goto(url);
  for (const t of ['miss', 'stride', 'amat', 'write']) { await p.click(`.tab[data-tab=${t}]`); check(`tab ${t}`, await p.isVisible(`#p-${t}`)); }
  // 1. write policies, TC1
  await p.selectOption('#wPreset', 'once'); await p.selectOption('#wPreset', 'tc1'); await p.click('#wRun');
  const wt = await p.textContent('#wTable');
  for (const v of ['246', '116', '196', '106']) check('TC1 cycles ' + v, wt.includes(v));
  await p.click('#wReset'); await p.click('#wStep'); check('current access line', (await p.textContent('#wCur')).includes('tag'));
  await p.check('#wFlush');
  // 2. miss classification, TC2
  await p.click('.tab[data-tab=miss]'); await p.selectOption('#mPreset', 'tc2'); await p.click('#mRun');
  const res = await p.$$eval('#mLog tr td:nth-child(7)', (t) => t.map((x) => x.textContent.trim()));
  check('TC2 sequence', res.join(',') === 'compulsory,compulsory,compulsory,compulsory,compulsory,capacity,compulsory,conflict,hit,conflict');
  for (const v of ['ping', 'loop']) { await p.selectOption('#mPreset', v); await p.click('#mStep'); await p.click('#mRun'); }
  // 3. stride + matrix (256 B cache)
  await p.selectOption('#cfgCache', '256'); await p.selectOption('#cfgBlock', '16'); await p.selectOption('#cfgAssoc', '1');
  await p.click('.tab[data-tab=stride]');
  for (const v of ['block', 'pow2', 'pad', 'unit']) await p.selectOption('#sPreset', v);
  await p.evaluate(() => { const q = document.getElementById('sPass'); q.value = 1; q.dispatchEvent(new Event('input')); });
  check('unit stride 75%', (await p.textContent('#sStats')).includes('75%'));
  await p.selectOption('#xN', '16');
  check('row-major 75%', (await p.textContent('#xRowS')).includes('hit rate 75%'));
  check('column-major 0%', (await p.textContent('#xColS')).includes('hit rate 0%'));
  await p.evaluate(() => { const e = document.getElementById('xPad'); e.value = 1; e.dispatchEvent(new Event('input')); });
  // 4. summary
  await p.click('.tab[data-tab=amat]');
  for (const v of ['W', 'RW', 'R']) await p.selectOption('#aMix', v);
  check('summary rows', (await p.$$('#aTable tr')).length === 7);
  // configuration sweep
  for (const cs of ['16', '64', '1024', '4096']) for (const bs of ['4', '16', '64']) {
    await p.selectOption('#cfgCache', cs); await p.selectOption('#cfgBlock', bs);
    const o = await p.$$eval('#cfgAssoc option', (x) => x.map((y) => y.value)); await p.selectOption('#cfgAssoc', o[o.length - 1]);
  }
  await p.check('#cfgWB'); await p.selectOption('#cfgRepl', 'FIFO');
  check('no page errors ' + errs.join(' | '), errs.length === 0);
  console.log(`${ok} passed, ${bad} failed`);
  await b.close(); process.exit(bad ? 1 : 0);
})();
