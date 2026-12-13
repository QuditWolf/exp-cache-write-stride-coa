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

## 2. Teaching design

**One metaphor throughout.** The cache is a small *study desk*, main memory is the *campus library*, a block is a *book* of several pages (words), and the miss penalty is the *walk to the library*. The dirty bit is a *sticky note*. The index is the *desk slot assigned by call number* and the tag is the *name on the spine*. The four write-policy combinations are four *clerks* with different habits. The 3C classification is a *detective* asking three questions.

**Predict, then run.** Every tab opens with a "predict first" question: which clerk moves the fewest bytes, which miss type will dominate, what the hit rate of this stride will be. The answer is computed live from the learner's current settings, so the prediction always matches what they are about to run.

**No black boxes.** Earlier reviews of our deep-learning labs criticised hidden computation, so every access here prints its full reasoning. For example: *"Write miss (conflict): evict dirty block 4, write whole block back to memory; fetch block 0 into set 0, way 0. 81 cyc."* The Miss Detective draws its decision flowchart for every miss. Math in the theory section is typeset with KaTeX, and quiz questions are numbered.

**One shared cache.** A single Cache Settings bar (size, block, associativity, LRU/FIFO, address bits, three timing values, write buffer) drives all tabs, so the learner can change one parameter and watch its effect everywhere.

## 3. Simulator architecture

```
cache-engine.js  (pure model, no DOM; runs in browser and Node)
   ├─ normalize(cfg) → sets, ways, tag/index/offset widths, validation
   ├─ Cache.access(addr, isWrite) → outcome record (hit, set, way, miss type,
   │       eviction, dirty write-back, traffic, cycles, action text)
   ├─ ShadowFA (fully associative LRU of equal size) + everResident set → 3C class
   └─ strideTrace(), matrixTrace(), parseTrace()
app.js     seven tabs; each tab only calls the engine and draws its records
charts.js  dependency-free SVG line, grouped-bar and stacked-bar charts
build.js   markdown + KaTeX → standalone dist/ site with interactive quizzes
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

![Four clerks after four steps of test case TC1](img/clerks.png)

*Figure 1. Four Clerks tab: per-policy desk contents with dirty bits, action narration and counters (TC1 after four accesses).*

![Miss detective on TC2](img/detective.png)

*Figure 2. Miss Detective: the three-question flowchart for the current miss (a conflict miss in TC2), both shadow caches and the case file.*

![Stride explorer with a power-of-two stride](img/stride.png)

*Figure 3. Stride Explorer with stride = cache size: only 1 of 16 sets is used; hit rate vs stride graph with markers.*

![Matrix walk](img/matrix.png)

*Figure 4. Matrix Walk: row-major 75 % hits vs column-major 0 % for a 16×16 int array on a 256 B direct-mapped cache.*

The visual style follows our earlier labs (CNN, Activation/Optimization): white panels, a slate text palette and a blue accent, a top tab bar, a theory card on the left of each tab and controls below it. A fixed colour code is used everywhere: green = hit, blue = compulsory, amber = capacity, red = conflict, yellow = dirty. The layout collapses to one column on small screens.

## 5. Test cases and verification

Four test cases were worked out step by step from the formulas, then run in the simulator. `tests/verify.test.js` checks 64 values (hits, each miss class, blocks fetched, words written, write-backs, dirty lines, bytes, cycles, AMAT). **All 64 match.** A headless browser test (`tests/e2e.js`, 21 checks) drives every tab and confirms that the UI shows the same numbers with no script errors.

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
