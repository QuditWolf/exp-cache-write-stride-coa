# Write Policies, Miss Types and Stride Performance: Virtual Lab

> **Live (GitHub Pages, Virtual Labs format):** https://quditwolf.github.io/exp-cache-write-stride-coa/ (opens [/vlabs-build/](https://quditwolf.github.io/exp-cache-write-stride-coa/vlabs-build/); single file: [/standalone/cache-lab.html](https://quditwolf.github.io/exp-cache-write-stride-coa/standalone/cache-lab.html))
>
> **Live on Vercel in 3 steps:** go to [vercel.com/new](https://vercel.com/new), import this repo (`QuditWolf/exp-cache-write-stride-coa`), set Framework Preset to **Other**, then press **Deploy**. `vercel.json` already serves `vlabs-build/` (the Virtual Labs build) with no build step. Each push to `main` redeploys. CLI alternative: `cd vlabs-build && npx vercel --prod`.
>
> **Single-file version:** [`standalone/cache-lab.html`](standalone/cache-lab.html) is the whole lab (theory, tests, simulation) in one HTML file. Download it and double-click to open it offline, or upload just this file anywhere. [`standalone/simulation-only.html`](standalone/simulation-only.html) contains only the simulation.

EEM713 Computer Architecture, Additional Assignment, VLAB Problem 16.
Developed by **Shabd Sahni (QuditWolf)**, 2301399, Dayalbagh Educational Institute, Agra.

An interactive, browser-only lab (HTML + CSS + JavaScript) on cache write policies, the 3C miss model and the effect of access stride. It is built in the Virtual Labs Phase-3 experiment format.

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

Shared settings: cache size, block size, associativity (1, 2, 4, 8, 16-way or fully associative), LRU/FIFO, address bits, hit time, memory access time, miss penalty and an optional write buffer. Tabs 1–4 each open with a "predict first" question.

The site also has Aim, Theory (with LaTeX), Pretest (5 questions), Procedure, Posttest (5 questions), References and Contributors.

## Run it

- **Easiest:** open `standalone/cache-lab.html` or `dist/index.html` in any modern browser. Everything runs locally; the only network request is for the Inter font, which falls back to the system font when offline.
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
dist/                  lightweight compiled site (same content, simpler shell)
standalone/            the same lab as ONE self-contained HTML file (+ simulation-only file)
vlabs-build/           the experiment built with the official virtual-labs/ph3-lab-mgmt tool (deployed site)
tests/                 verify.test.js (64 checks against worked test cases), e2e.js (headless UI test), TEST_CASES.md
tools/                 build-vlabs.sh (ph3 build → vlabs-build/), build.js (→ dist/), standalone.js, report.js
docs/                  report and deployment notes
```

## Rebuild `dist/` after editing content

```
cd tools
npm install          # marked, katex, playwright-core
node build.js        # writes ../dist
node standalone.js   # writes ../standalone/*.html
```

The Virtual Labs build (`vlabs-build/`) uses the official [ph3-lab-mgmt](https://github.com/virtual-labs/ph3-lab-mgmt) tool. The script clones it on first use and runs it under Node 18 via `npx`:

```
./tools/build-vlabs.sh   # writes ../vlabs-build
```
