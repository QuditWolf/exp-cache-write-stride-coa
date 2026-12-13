## Procedure

The simulation has a **Cache Settings** bar at the top, shared by all tabs, and seven tabs. Before you press *Run* in any tab, answer its **Predict first** box, then check your guess.

### Step 0: Set up the cache

1. In the Cache Settings bar, choose a **preset** or set the **cache size**, **block size**, **associativity**, **replacement policy** (LRU/FIFO) and **address bits** yourself.
2. Enter the timing parameters: **hit time**, **memory access time** (one word) and **miss penalty** (one block), all in cycles. Tick **Write buffer** to hide write-through stalls.
3. Read the derived values on the right: number of blocks, sets, ways, and the tag/index/offset widths. Check them against $S = C/(B \cdot A)$, $b = \log_2 B$ and $s = \log_2 S$.

### Step 1: Address Anatomy

1. Type an address in decimal, `0x` hex or `0b` binary. The bits are coloured **tag | index | offset**, and the matching set is highlighted on the desk.
2. Press **+ one block** and **+ cache size**. Note which field changes in each case.
3. Answer the **set number quiz** for three random addresses by hand, then press *Check*.

### Step 2: Four Clerks (Write Policies)

1. Choose the trace preset **Test case TC1**. This also loads the Tiny desk: 64 B cache, 16 B blocks, direct-mapped, hit = 1, memory = 10, miss penalty = 40.
2. Predict which clerk moves the fewest bytes.
3. Press **Step** repeatedly. For each access, read every clerk's action line: hit or miss, eviction, dirty bit, words sent to memory. Watch the courier lane: a walking figure is a block fetch, a blue envelope a word write, an orange box a dirty write-back.
4. When the trace finishes, record for each policy: hits, misses, blocks fetched, words written, dirty write-backs, bytes read and written, total cycles and AMAT. Compare them with the expected values worked out in the test cases.
5. Repeat with the presets *Counter update*, *Logging* and *Initialise then sum*. Tick **count end-of-run flush** and **Write buffer**, and explain how the ranking changes.

### Step 3: Miss Detective (3C)

1. Choose a trace preset, or type your own trace: one access per line, for example `R 0x40` or `W 64`.
2. Press **Step**. For every miss, follow the questions: *Q0 in the cache?* → *Q1 ever resident?* → *Q2 would a fully associative LRU cache of the same size still hold it?* Watch both shadow caches update.
3. Record the case file (compulsory, capacity and conflict counts).
4. Look at the chart **What if the desk had more freedom?** and explain why conflict misses disappear as associativity grows, while compulsory misses stay the same.
5. Select preset **TC2**. The desk switches to 16 B with 4 B blocks. Verify that the outcome sequence is `M M M M M A M X H X` (M = compulsory, A = capacity, X = conflict, H = hit).

### Step 4: Stride Explorer

1. Choose **Unit stride**, **Stride = block size**, **Power-of-two stride** and **Padded stride** in turn.
2. For each one, note the memory strip colours, the set-usage histogram (how many sets are used?), the hit rate, the miss breakdown and the AMAT.
3. Move the **stride** slider and press **Animate** to watch the accesses one by one.
4. Study the **hit rate vs stride** graph. Mark where spatial locality is lost (stride = block size) and where the power-of-two conflict dips occur. Write a short explanation of each.

### Step 5: Matrix Walk

1. Choose a matrix size (16 × 16 is recommended) and press **Animate**. Row-major and column-major traversals run side by side.
2. Compare the hit rates and AMAT values. Read the explanation of how many sets one column uses.
3. Increase **padding columns** from 0 to 1, 2 and 4, and note the column-major hit rate each time.

### Step 6: AMAT Scoreboard

1. Read the scoreboard. It shows every scenario under all four write policies: hit rate, AMAT and memory traffic.
2. Switch the write mix between **all reads**, **all writes** and **read then write**, and note which policy wins each scenario.
3. Drag the **miss penalty** slider and explain why scenarios with a low hit rate are hurt most.

### Step 7: Verify and conclude

1. Work out the results of at least three test cases on paper (TC1–TC4) and compare them with the simulator.
2. Attempt the post-test.
