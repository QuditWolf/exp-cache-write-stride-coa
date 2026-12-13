## Procedure

The simulator has a **configuration bar** shared by all tabs and four tabs. Changing a configuration value re-runs every tab.

### Step 1: Configure the cache

1. Select the **cache size** $C$, **block size** $B$, **associativity** $A$, **replacement policy** (LRU/FIFO) and **address bits**.
2. Enter the timing parameters in cycles: **hit time** $t_{hit}$, **memory access** $t_{mem}$ (one word) and **miss penalty** $t_{MP}$ (one block). Tick **Write buffer** to remove the stall on word writes to memory.
3. Check the derived values on the right of the bar ($S$, tag/index/offset widths) against $S = C/(B \cdot A)$, $b = \log_2 B$ and $s = \log_2 S$.

### Step 2: Write policies (tab 1)

1. Select preset **TC1**. This also sets a 64 B direct-mapped cache with 16 B blocks, $t_{hit} = 1$, $t_{mem} = 10$ and $t_{MP} = 40$.
2. Press **Step** once per access. For each access, read the address breakdown (tag, set, offset). Then read the action and cycle cost reported by each of the four policies: WT+WA, WT+NWA, WB+WA and WB+NWA.
3. Press **Run all** and record the comparison table: hits, misses, blocks fetched, words written to memory, write-backs, traffic, cycles and AMAT.
4. Repeat with the other presets. Then tick *Count dirty blocks flushed at end* and *Write buffer*, and explain how the ranking of the policies changes.

### Step 3: Miss classification (tab 2)

1. Select preset **TC2**, which sets a 16 B cache with 4 B blocks, and press **Step** repeatedly. The access log gives the result and the reason for every access. The reference models show the fully associative LRU list and the set of blocks ever resident.
2. Record the number of compulsory, capacity and conflict misses.
3. Read the associativity chart. Explain why conflict misses disappear as associativity increases while compulsory misses stay the same.
4. Enter a trace of your own (one access per line, e.g. `R 0x40`) and classify its misses.

### Step 4: Stride and traversal (tab 3)

1. Choose each scenario in turn: unit stride, stride = block size, power-of-two stride, padded stride. For each one, record the hit rate, the miss breakdown, the number of sets used and the AMAT.
2. Study the **hit rate vs stride** graph. Identify where $s \cdot e = B$ (spatial locality lost) and where $s \cdot e$ is a multiple of $C/A$ (conflict dips).
3. For the 2-D array with $N = 16$, compare the row-major and column-major hit rates and AMAT. Increase the padding from 0 to 1 and note the change.

### Step 5: Performance summary (tab 4)

1. Read the AMAT and memory traffic of every scenario under all four write policies.
2. Switch the operation mix between reads, writes, and read-then-write, and note which policy gives the lowest AMAT and the least traffic.
3. Work out at least three of the results on paper (TC1, TC2 and the stride/array cases) and compare them with the simulator.
