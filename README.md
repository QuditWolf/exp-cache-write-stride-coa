# Write Policies, Miss Types and Stride Performance: Virtual Lab

> **Live (GitHub Pages):** https://quditwolf.github.io/exp-cache-write-stride-coa/ (single file: [/standalone/cache-lab.html](https://quditwolf.github.io/exp-cache-write-stride-coa/standalone/cache-lab.html), vlabs format: [/vlabs-build/](https://quditwolf.github.io/exp-cache-write-stride-coa/vlabs-build/))
>
> **Live on Vercel in 3 steps:** go to [vercel.com/new](https://vercel.com/new), import this repo (`QuditWolf/exp-cache-write-stride-coa`), set Framework Preset to **Other**, then press **Deploy**. `vercel.json` already serves `dist/` with no build step. Each push to `main` redeploys. CLI alternative: `cd dist && npx vercel --prod`.
>
> **Single-file version:** [`standalone/cache-lab.html`](standalone/cache-lab.html) is the whole lab (theory, tests, simulation) in one HTML file. Download it and double-click to open it offline, or upload just this file anywhere. [`standalone/simulation-only.html`](standalone/simulation-only.html) contains only the simulation.

EEM713 Computer Architecture, Additional Assignment, VLAB Problem 16.
Developed by **Shabd Sahni (QuditWolf)**, 2301399, Dayalbagh Educational Institute, Agra.

An interactive, browser-only lab (HTML + CSS + JavaScript, no server, no build needed to run). It explains cache write policies, the 3C miss model and the effect of access stride, using a *study desk and campus library* metaphor (cache = desk, block = book, memory = library, dirty bit = sticky note).

## What is inside

| Tab | What the learner does |
|:--|:--|
| 0 · The Story | Metaphor and map of the lab |
| 1 · Address Anatomy | Splits any address into tag / index / offset and highlights its set; includes a set-number quiz |
| 2 · Four Clerks | Runs one R/W trace through **WT+WA, WT+NWA, WB+WA, WB+NWA** side by side: dirty bits, a courier animation for memory traffic, bytes moved, cycles and AMAT |
| 3 · Miss Detective | Classifies each miss as **compulsory / capacity / conflict** with a three-question flowchart and two shadow caches; compares associativities |
| 4 · Stride Explorer | Unit stride, stride = block, power-of-two (conflict) stride and padded stride; memory strip, set-usage histogram, **hit rate vs stride** graph |
| 5 · Matrix Walk | Row-major vs column-major traversal of a 2-D array, animated, with a padding slider |
| 6 · AMAT Scoreboard | Every scenario × every write policy: hit rate, AMAT, memory traffic, miss breakdown, miss-penalty sensitivity |

Shared settings: cache size, block size, associativity (1, 2, 4, 8, 16-way or fully associative), LRU/FIFO, address bits, hit time, memory access time, miss penalty and an optional write buffer. Each tab has a "predict first" question.

The site also has Aim, Theory (with LaTeX), Pretest (5 questions), Procedure, Posttest (5 questions), References and Contributors.

## Run it

- **Easiest:** open `dist/index.html` in any modern browser. Everything runs locally; the only network request is for the Inter font, which falls back to the system font when offline.
- Simulation only: `experiment/simulation/index.html`.
- With a local server (optional): `cd dist && python3 -m http.server 8000`, then open http://localhost:8000.

## Repository layout

```
experiment/            vlab-template sources (aim, theory, procedure, pre/post tests, references)
  simulation/          the interactive simulation
    js/cache-engine.js   pure cache model (write policies, 3C classification, timing); used by UI and tests
    js/app.js            UI for the seven tabs
    js/charts.js         small dependency-free SVG charts
    css/sim.css
dist/                  compiled site (deploy this folder; Vercel serves it)
standalone/            the same lab as ONE self-contained HTML file (+ simulation-only file)
vlabs-build/           the experiment built with the official virtual-labs/ph3-lab-mgmt tool (vlabs page format)
tests/                 verify.test.js (64 checks against worked test cases), e2e.js (headless UI test), TEST_CASES.md
tools/                 build.js (markdown + KaTeX → dist/), site shell CSS/JS
docs/                  report and deployment notes
```

## Rebuild `dist/` after editing content

```
cd tools
npm install          # marked, katex, playwright-core
node build.js        # writes ../dist
node standalone.js   # writes ../standalone/*.html
```

The official Virtual Labs format (`vlabs-build/`) is produced by [ph3-lab-mgmt](https://github.com/virtual-labs/ph3-lab-mgmt), which needs Node 18:

```
git clone https://github.com/virtual-labs/ph3-lab-mgmt && cd ph3-lab-mgmt && npm install
npx -y node@18 main.js build --env=production --disableAnalytics --src=<path>/exp-cache-write-stride-coa
# output: <path>/exp-cache-write-stride-coa/build
```

## Tests

```
node tests/verify.test.js     # cache model vs worked test cases → 64 passed
# UI end-to-end (needs Chromium): serve experiment/simulation on :8765, then
node tests/e2e.js http://localhost:8765/index.html   # → 21 passed
```

## Deploy

See [docs/DEPLOY_VERCEL.md](docs/DEPLOY_VERCEL.md).

## License

See [LICENSE](LICENSE).
