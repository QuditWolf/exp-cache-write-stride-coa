// Inline dist/ into ONE self-contained file: standalone/cache-lab.html
// (CSS, JS, KaTeX fonts as base64, simulation embedded via iframe srcdoc). Run after build.js.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), DIST = path.join(ROOT, 'dist'), SIM = path.join(DIST, 'simulation');
const rd = (p) => fs.readFileSync(p, 'utf8');
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const script = (s) => s.replace(/<\/script/gi, '<\\/script');

// simulation as one document
let sim = rd(path.join(SIM, 'index.html'));
sim = sim.replace('<link rel="stylesheet" href="css/sim.css">', () => `<style>${rd(path.join(SIM, 'css/sim.css'))}</style>`);
for (const f of ['cache-engine.js', 'charts.js', 'app.js'])
  sim = sim.replace(`<script src="js/${f}"></script>`, () => `<script>${script(rd(path.join(SIM, 'js', f)))}</script>`);

// katex css with woff2 fonts inlined
const kdir = path.join(DIST, 'vendor/katex');
let kcss = rd(path.join(kdir, 'katex.min.css')).replace(/url\(fonts\/([^)]+?\.woff2)\)/g, (_, f) =>
  `url(data:font/woff2;base64,${fs.readFileSync(path.join(kdir, 'fonts', f)).toString('base64')})`)
  .replace(/,url\(fonts\/[^)]+?\.(woff|ttf)\) format\("(woff|truetype)"\)/g, '');

let page = rd(path.join(DIST, 'index.html'));
page = page.replace('<link rel="stylesheet" href="vendor/katex/katex.min.css">', () => `<style>${kcss}</style>`)
  .replace('<link rel="stylesheet" href="lab.css">', () => `<style>${rd(path.join(DIST, 'lab.css'))}</style>`)
  .replace('<script src="lab.js"></script>', () => `<script>${script(rd(path.join(DIST, 'lab.js')))}</script>`)
  .replace('<a href="simulation/index.html" target="_blank" rel="noopener">Open full screen ↗</a>', '<a href="#" onclick="var f=document.querySelector(\'.simwrap iframe\');(f.requestFullscreen||f.webkitRequestFullscreen).call(f);return false;">Full screen ↗</a>')
  .replace(/<iframe src="simulation\/index.html"([^>]*) loading="lazy"><\/iframe>/, (_, a) => `<iframe srcdoc="${attr(sim)}"${a}></iframe>`);
fs.mkdirSync(path.join(ROOT, 'standalone'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'standalone', 'cache-lab.html'), page);
fs.writeFileSync(path.join(ROOT, 'standalone', 'simulation-only.html'), sim);
console.log('standalone/cache-lab.html', (page.length / 1024).toFixed(0) + ' KB');
