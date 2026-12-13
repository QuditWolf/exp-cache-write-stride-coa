// Build a standalone static site in ../dist from the vlab-template sources in ../experiment.
// Usage: cd tools && npm install && node build.js
const fs = require('fs');
const path = require('path');
const { marked } = require('marked');
const katex = require('katex');

const ROOT = path.resolve(__dirname, '..');
const EXP = path.join(ROOT, 'experiment');
const DIST = path.join(ROOT, 'dist');

const read = (f) => fs.readFileSync(path.join(EXP, f), 'utf8');
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}

/** markdown + LaTeX ($...$, $$...$$) -> HTML with KaTeX pre-rendered */
function md(src) {
  const store = [];
  const keep = (html) => `@@MATH${store.push(html) - 1}@@`;
  // protect code blocks / inline code from math processing
  const code = [];
  src = src.replace(/```[\s\S]*?```|`[^`\n]+`/g, (m) => `@@CODE${code.push(m) - 1}@@`);
  src = src.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => keep(katex.renderToString(tex.trim(), { displayMode: true, throwOnError: false })));
  src = src.replace(/(^|[^\\$])\$([^$\n]+?)\$/g, (_, pre, tex) => pre + keep(katex.renderToString(tex, { throwOnError: false })));
  src = src.replace(/@@CODE(\d+)@@/g, (_, i) => code[+i]);
  let html = marked.parse(src);
  html = html.replace(/@@MATH(\d+)@@/g, (_, i) => store[+i]);
  return html;
}

function quiz(file) {
  const q = JSON.parse(read(file));
  return `<div class="quiz" data-quiz>${q.questions.map((x, qi) => `
    <div class="q" data-correct="${x.correctAnswer}">
      <div class="qtext">${md(x.question).replace(/^<p>|<\/p>\s*$/g, '')} <span class="diff">${x.difficulty || ''}</span></div>
      ${Object.entries(x.answers).map(([k, v]) => `
        <label class="opt"><input type="radio" name="${file}-${qi}" value="${k}"> <b>${k})</b> ${md(String(v)).replace(/^<p>|<\/p>\s*$/g, '')}
          <div class="expl">${md(x.explanations[k] || '').replace(/^<p>|<\/p>\s*$/g, '')}</div></label>`).join('')}
    </div>`).join('')}
    <div class="row"><button class="btn primary" data-submit>Submit answers</button><button class="btn" data-reset>Reset</button><span class="score" data-score></span></div>
  </div>`;
}

const sections = [
  { id: 'aim', label: 'Aim', html: md(read('aim.md')) },
  { id: 'theory', label: 'Theory', html: md(read('theory.md')) },
  { id: 'pretest', label: 'Pretest', html: '<h2>Pretest</h2><p>Five self-check questions. Choose an answer for each, then press <b>Submit</b> to see explanations.</p>' + quiz('pretest.json') },
  { id: 'procedure', label: 'Procedure', html: md(read('procedure.md')) },
  { id: 'simulation', label: 'Simulation', html: '<div class="simwrap"><div class="simbar"><span>Simulation</span><a href="simulation/index.html" target="_blank" rel="noopener">Open full screen ↗</a></div><iframe src="simulation/index.html" title="Cache simulation" loading="lazy"></iframe></div>' },
  { id: 'posttest', label: 'Posttest', html: '<h2>Posttest</h2><p>Attempt after completing the simulation.</p>' + quiz('posttest.json') },
  { id: 'references', label: 'References', html: md(read('references.md')) },
  { id: 'contributors', label: 'Contributors', html: md(read('contributors.md')) },
];
const title = read('experiment-name.md').replace(/^#+\s*/, '').trim();

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title} · Virtual Lab</title>
<meta name="description" content="Virtual lab on cache write policies (write-through/write-back, write-allocate/no-write-allocate), compulsory/capacity/conflict misses, stride and row/column-major performance, and AMAT.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22%3E%3Crect x=%2210%22 y=%2220%22 width=%2280%22 height=%2260%22 rx=%228%22 fill=%22%233b82f6%22/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Fira+Code:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="vendor/katex/katex.min.css">
<link rel="stylesheet" href="lab.css">
</head>
<body>
<header class="top">
  <button class="menu" aria-label="menu" onclick="document.body.classList.toggle('nav-open')">☰</button>
  <div class="logo">EEM713 <span>Virtual Lab</span></div>
  <div class="ttl">${title}</div>
</header>
<nav class="side" id="side">
  ${sections.map((s, i) => `<a href="#${s.id}" data-sec="${s.id}"><i>${i + 1}</i>${s.label}</a>`).join('\n  ')}
</nav>
<main class="content">
  ${sections.map((s) => `<section id="sec-${s.id}" class="sec" data-sec="${s.id}"><article class="doc ${s.id === 'simulation' ? 'wide' : ''}">${s.html}</article></section>`).join('\n')}
  <footer class="foot">Shabd Sahni (QuditWolf) · EEM713 Computer Architecture · Dayalbagh Educational Institute</footer>
</main>
<script src="lab.js"></script>
</body>
</html>`;

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
fs.writeFileSync(path.join(DIST, 'index.html'), page);
fs.copyFileSync(path.join(__dirname, 'site', 'lab.css'), path.join(DIST, 'lab.css'));
fs.copyFileSync(path.join(__dirname, 'site', 'lab.js'), path.join(DIST, 'lab.js'));
copyDir(path.join(EXP, 'simulation'), path.join(DIST, 'simulation'));
const kd = path.join(__dirname, 'node_modules', 'katex', 'dist');
fs.mkdirSync(path.join(DIST, 'vendor', 'katex'), { recursive: true });
fs.copyFileSync(path.join(kd, 'katex.min.css'), path.join(DIST, 'vendor', 'katex', 'katex.min.css'));
copyDir(path.join(kd, 'fonts'), path.join(DIST, 'vendor', 'katex', 'fonts'));
if (fs.existsSync(path.join(EXP, 'images'))) copyDir(path.join(EXP, 'images'), path.join(DIST, 'images'));
console.log('built', DIST);
