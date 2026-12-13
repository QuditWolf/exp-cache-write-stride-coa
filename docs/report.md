# Virtual Lab Report: Write Policies, Miss Types and Stride Performance

**Course:** EEM713 Computer Architecture, Additional Assignment, VLAB Problem 16  
**Developer:** Shabd Sahni (QuditWolf), 2301399, Dayalbagh Educational Institute, Agra  
**Repository:** https://github.com/QuditWolf/exp-cache-write-stride-coa

## 1. Problem statement and goals

The task is to build a cache performance lab that compares write policies, classifies misses and simulates access-stride scenarios using realistic access times. The required features are:

- write-through and write-back, each with write-allocate and no-write-allocate;
- classification of every miss as compulsory, capacity or conflict;
- user timing parameters: hit time, memory access time and miss penalty;
- stride scenarios: unit stride, stride equal to the block size, power-of-two strides that cause conflicts, and row-major vs column-major traversal;
- outputs: hit rate, total miss penalty, AMAT, memory traffic per write policy, and a graph of hit rate against stride.

Our own design goal was that a first-time learner should *see* why each number comes out the way it does. Every result is therefore shown as a step-by-step state change with a written reason, never as a bare figure.

## 2. Design

**Explained computation.** Every access prints its address split and the action taken, with its cost. For example: *"Evict dirty block 4: write whole block back to memory; Read miss (conflict): fetch block 0 into set 0, way 0 (81 cycles)."* Every miss is printed with the rule that classified it. The theory section uses KaTeX for its math, and the quiz questions are numbered.

**Side-by-side comparison.** All four write-policy combinations run on the same trace at the same time, so they can be compared on the same access. The stride and traversal results are drawn as a per-access outcome strip and a per-set histogram. This shows *where* the misses happen as well as how many there are.

**One shared configuration.** A single configuration bar drives all four tabs: cache size, block size, associativity, LRU/FIFO, address bits, the three timing values and the write buffer. A change to one parameter updates every result.

**Delivery.** The experiment follows the Virtual Labs Phase-3 format (aim, theory, pretest, procedure, simulation, posttest, references). It is built with the official `ph3-lab-mgmt` tool, so it renders like any vlabs.ac.in experiment.

## 3. Simulator architecture

```
cache-engine.js  (pure model, no DOM; runs in browser and Node)
   ├─ normalize(cfg) → sets, ways, tag/index/offset widths, validation
   ├─ Cache.access(addr, isWrite) → outcome record (hit, set, way, miss type,
   │       eviction, dirty write-back, traffic, cycles, action text)
   ├─ ShadowFA (fully associative LRU of equal size) + everResident set → 3C class
   └─ strideTrace(), matrixTrace(), parseTrace()
app.js     four tabs; each tab only calls the engine and draws its records
charts.js  dependency-free SVG line, grouped-bar and stacked-bar charts
ph3-lab-mgmt  experiment/ (markdown + JSON quizzes) → Virtual Labs site
```

Keeping the model separate from the UI means the *same code* that draws the screen is the code that the automated tests check.

### 3.1 Write-policy semantics

| Event | WT+WA | WT+NWA | WB+WA | WB+NWA |
|:--|:--|:--|:--|:--|
| Write hit | update cache + 1 word to memory | same | update cache, set dirty | same |
| Write miss | fetch block, then as write hit | 1 word to memory, cache unchanged | fetch block, write, set dirty | 1 word to memory |
| Evict dirty line | — | — | write block back | write block back |

**Cycle model** (the theory section explains it in full):

- every access pays $t_{hit}$;
- an allocating miss adds $t_{MP}$;
- a dirty victim adds a further $t_{MP}$;
- each word written to memory adds $t_{mem}$ unless the write buffer is enabled.

Measured AMAT = total cycles ÷ accesses. The textbook $t_{hit} + m \cdot t_{MP}$ is shown next to it; the two agree for read-only traces. **Traffic:** a block fetch or write-back moves $B$ bytes; a word write moves 4 bytes. An optional *final flush* charges the dirty lines left at the end.

### 3.2 Miss classification

For a miss on block $X$:

1. If $X$ has never been resident, the miss is compulsory.
2. Otherwise, if a fully associative LRU cache with the same number of blocks (fed the same allocating reference stream) holds $X$, the miss is a conflict miss.
3. Otherwise it is a capacity miss.

This is the standard Hill–Smith definition. Under no-write-allocate, a write miss does not make the block resident, so a later miss on that block is still compulsory.

### 3.3 Stride and matrix scenarios

`strideTrace` generates `a[i·s]` for $i < n$ over $p$ passes. The hit-rate-vs-stride graph sweeps $s = 1 \dots 64+$ for the learner's scenario, its one-pass (cold) curve, and a reference sweep with exactly as many elements as the cache has blocks. That reference sweep would fit perfectly if placement were free, so its dips mark power-of-two conflict strides. Markers label *stride = block* (where spatial locality is lost) and *stride = cache/ways* (where every access maps to one set). `matrixTrace` generates row-major and column-major walks of `int a[R][N+pad]`.

## 4. User interface

The simulator has four tabs under a shared configuration bar:

1. **Write Policies.** The trace runs through WT+WA, WT+NWA, WB+WA and WB+NWA. Each step shows the address split, each policy's action, cycle cost and cache contents (with dirty bits), and a comparison table of traffic, cycles and AMAT.
2. **Miss Classification.** An access log gives each result and its reason, alongside the fully associative LRU reference list, the set of blocks ever resident, and the miss mix as associativity varies.
3. **Stride & Traversal.** Shows the strided-access outcome strip, the per-set histogram, a statistics table, the hit-rate-vs-stride graph, and row-major vs column-major grids of a 2-D array with optional padding.
4. **Performance Summary.** Gives AMAT and traffic for all scenarios under all policies, for read, write or read-modify-write mixes.

![Write policies tab, TC1 after four accesses](img/write.png)

*Figure 1. Write Policies tab: test case TC1 after four accesses. Each policy card shows its action and cost for the current access, its cache contents and its counters.*

![Miss classification on TC2](img/miss.png)

*Figure 2. Miss Classification: TC2 log with the reason for each result, the reference models, and the miss mix against associativity.*

![Stride and traversal](img/stride.png)

*Figure 3. Stride & Traversal: unit stride (75 % first-pass hits), the hit rate vs stride graph with block and C/A markers, and the 16×16 array (row-major 75 % vs column-major 0 %).*

The visual style is plain: white panels, a slate text palette and a blue accent. A fixed colour code is used throughout: green = hit, blue = compulsory, amber = capacity, red = conflict, yellow = dirty.

## 5. Test cases and verification

Four test cases were worked out step by step from the formulas, then run in the simulator. `tests/verify.test.js` checks 64 values (hits, each miss class, blocks fetched, words written, write-backs, dirty lines, bytes, cycles, AMAT). **All 64 match.** A headless browser test (`tests/e2e.js`, 15 checks) drives every tab and confirms that the UI shows the same numbers with no script errors.

**TC1: write policies.** 64 B direct-mapped cache, 16 B blocks; $t_{hit}=1$, $t_{mem}=10$, $t_{MP}=40$. Trace: R 0x00, W 0x04, W 0x40, R 0x00, W 0x14, R 0x14.

| Policy | Hits | Comp/Cap/Conf | Bytes read / written | Cycles | AMAT |
|:--|:-:|:-:|:-:|:-:|:-:|
| WB+WA | 2 | 3/0/1 | 64 / 32 | 246 | 41.00 |
| WT+NWA | 2 | 4/0/0 | 32 / 12 | 116 | 19.33 |
| WT+WA | 2 | 3/0/1 | 64 / 12 | 196 | 32.67 |
| WB+NWA | 2 | 4/0/0 | 32 / 8 | 106 | 17.67 |

The written blocks are not reused, so no-write-allocate wins. Allocating block 4 even evicts the useful block 0 and causes a conflict miss.

**TC2: 3C classification.** 16 B direct-mapped cache, 4 B blocks; block trace 0 1 2 3 4 0 8 0 1 4. Expected sequence: C C C C C **Cap** C **Conf** H **Conf**, giving 1 hit, 6 compulsory, 1 capacity, 2 conflict. The simulator matches.

**TC3: stride.** 256 B direct-mapped cache, 16 B blocks, 4 B ints.

| Scenario | Expected | Simulator |
|:--|:-:|:-:|
| stride 1, 32 elements | 75 % | 75 % |
| stride 2 | 50 % | 50 % |
| stride 4 (= block) | 0 % | 0 % |
| stride 1, 2 passes | 87.5 % | 87.5 % |
| stride 64 (= cache size), 4 elements × 2 passes | 0 % (4 comp + 4 conf) | 0 % |
| stride 68 (padded) | 50 % | 50 % |

**TC4: row vs column major.** Same cache, $t_{MP}=40$, `int a[16][16]`. Row-major: 64 misses, AMAT = 1 + 0.25·40 = **11**. Column-major: 256 misses, AMAT = **41**. The simulator matches.

## 6. Observations a learner should reach

1. Write-back cuts traffic when a block is written many times before eviction (preset *Hot variable*: WT sends 8 words, WB sends 0 until eviction). Write-through is simpler and keeps memory current. A write buffer hides its latency but not its traffic.
2. Write-allocate pays off only if written data is reused soon. For write-once data (preset *Logging*), no-write-allocate saves every fetch.
3. Compulsory misses do not depend on cache organisation. Conflict misses vanish with full associativity. Capacity misses need a larger cache.
4. Spatial locality is lost once the stride reaches the block size. Power-of-two strides concentrate every access in one set. Padding by one block restores the hit rate.
5. Loop order alone changed AMAT from 11 to 41 cycles for identical arithmetic.

## 7. Running and deployment

Open `dist/index.html` directly; no server or build is needed. The site is deployed on Vercel from the repository (`vercel.json` serves `dist/`). Rebuilding after content edits takes `cd tools && npm install && node build.js`.

## 8. References

Patterson & Hennessy, *Computer Organization and Design*, Ch. 5. Hennessy & Patterson, *Computer Architecture: A Quantitative Approach*, App. B. Hill & Smith, "Evaluating Associativity in CPU Caches," IEEE TC 1989. Bryant & O'Hallaron, *CS:APP*, §6.6.
