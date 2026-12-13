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

| Simulation tab | Content |
|:--|:--|
| 1. Write Policies | One R/W trace run through **WT+WA, WT+NWA, WB+WA and WB+NWA** side by side. Shows the address breakdown, the per-access action and cycle cost, cache contents with dirty bits, and a comparison of traffic, cycles and AMAT. |
| 2. Miss Classification | Every access classified as hit, **compulsory, capacity or conflict**, with the reason, using a fully associative LRU reference model. Also shows the miss mix against associativity. |
| 3. Stride & Traversal | Unit, block-size, power-of-two and padded strides: hit rate, set usage and miss breakdown, plus a **hit rate vs stride** graph. Row-major vs column-major traversal of `int a[N][N+pad]`. |
| 4. Performance Summary | AMAT and memory traffic for every scenario under all four write policies, with a miss breakdown. |

Shared settings: cache size, block size, associativity (1–16-way or fully associative), LRU/FIFO, address bits, hit time, memory access time, miss penalty and an optional write buffer.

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
    js/app.js            UI for the four tabs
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
