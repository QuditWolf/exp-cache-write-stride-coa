## Theory

### 1. Why a cache, and the desk-and-library picture

A processor can do useful work in about one clock cycle, while one main-memory access takes tens to hundreds of cycles. A **cache** is a small, fast memory between the processor and main memory that keeps copies of recently used data. When the requested data is in the cache, we have a **hit**. When it is not, we have a **miss**, and the data must be fetched from main memory. That fetch costs the **miss penalty**.

Throughout this lab we use one picture:

| Library world | Cache world |
|:--|:--|
| Your small study desk | The cache |
| The campus library | Main memory |
| A book (it holds several pages) | A **block** or **line** (it holds several words) |
| Walking to the library | The miss penalty |
| A sticky note saying "I wrote in this book" | The **dirty bit** |

Caches work because programs show **locality of reference**:

- **Temporal locality**: a word used now is likely to be used again soon (you reopen the same book).
- **Spatial locality**: words near a used word are likely to be used soon (you read the next page of the same book). This is why a whole block is fetched on a miss, not just one word.

### 2. How an address finds its place in the cache

Let the cache hold $C$ bytes in blocks of $B$ bytes, organised as $S$ **sets** of $A$ blocks each (**$A$-way set-associative**). Then

$$S = \frac{C}{B \cdot A}.$$

- $A = 1$ is a **direct-mapped** cache: each block has exactly one possible slot.
- $S = 1$ (that is, $A = C/B$) is a **fully associative** cache: any block may go in any slot.

An $n$-bit byte address is split into three fields:

$$\underbrace{\text{tag}}_{n - s - b \text{ bits}} \;\Big|\; \underbrace{\text{index}}_{s = \log_2 S \text{ bits}} \;\Big|\; \underbrace{\text{offset}}_{b = \log_2 B \text{ bits}}$$

$$\text{block number} = \left\lfloor \frac{\text{address}}{B} \right\rfloor, \qquad \text{index} = \text{block number} \bmod S, \qquad \text{tag} = \left\lfloor \frac{\text{block number}}{S} \right\rfloor.$$

The **index** selects the set, which is the desk slot assigned by the book's call number. The **tag** stored with each line is compared with the address tag to confirm which block is actually there. The **offset** picks the byte inside the block. A **valid bit** marks lines holding real data. When a set is full, a **replacement policy** chooses the victim. This lab offers **LRU** (least recently used) and **FIFO** (first in, first out).

*Example.* For $C = 256$ B, $B = 16$ B and $A = 1$ we get $S = 16$, $b = 4$ and $s = 4$. Address $420 = \texttt{0x1A4}$ is in block $\lfloor 420/16 \rfloor = 26$. It maps to set $26 \bmod 16 = 10$ with tag $\lfloor 26/16 \rfloor = 1$ and offset $420 \bmod 16 = 4$.

### 3. Write policies

Reads never change memory. A write, however, creates two copies of the same word: one in the cache and one in main memory. Two independent decisions settle how the copies are kept consistent.

**(a) On a write hit: when is main memory updated?**

- **Write-through (WT).** The word is written to the cache **and** to main memory at the same time. Memory is always up to date, so evicting a line costs nothing extra. However, *every* write produces memory traffic. Without a write buffer, the processor stalls for the memory access time $t_{mem}$ on each write. A **write buffer** queues these writes so the processor can continue; in this lab an ideal buffer hides the stall but not the traffic.
- **Write-back (WB).** Only the cached copy is updated, and the line's **dirty bit** is set. Memory is updated only when a dirty line is **evicted**, and then the whole block is written back. Repeated writes to the same block therefore cost just one write-back. The price is a dirty bit per line and a slower eviction of dirty lines.

**(b) On a write miss: is the block brought into the cache?**

- **Write-allocate (WA), also called fetch-on-write.** The block is first fetched into the cache, as for a read miss, and then the write proceeds as a write hit. This pays off when the program soon reads or writes nearby words again.
- **No-write-allocate (NWA), also called write-around.** The word is written directly to main memory, and the cache is not changed. This pays off for data that is written once and not reused soon, such as logging or initialising a large output array.

The natural pairings are **WB + WA** (writes are expected to be reused, so keep them in the cache) and **WT + NWA** (writes go to memory anyway, so why fetch?). This lab simulates all four combinations side by side.

**Memory traffic accounting used in this lab.** A block fetch moves $B$ bytes from memory. A write-through or no-write-allocate word write moves one word (4 bytes) to memory. A dirty write-back moves $B$ bytes to memory. Dirty lines still in the cache when the program ends can optionally be charged as a final flush.

### 4. Classifying misses: the 3C model

Every miss falls into exactly one of three classes (Hill and Smith, 1989):

1. **Compulsory (cold-start) miss**: the very first time a block is brought into the cache. Even an infinitely large cache would miss here. Larger blocks reduce these misses because each fetch brings more neighbours along.
2. **Capacity miss**: the block was in the cache before but has been evicted because the program's working set is larger than the cache. A **fully associative** cache of the same size, using LRU, would also miss. Only a bigger cache helps.
3. **Conflict (collision) miss**: the block was evicted only because too many blocks map to **the same set**, even though other sets had room. A fully associative cache of the same size *would have hit*. Higher associativity or a different data layout removes these misses.

**Classification procedure used by the simulator.** For each miss on block $X$:

1. If $X$ has never been resident in the cache, the miss is **compulsory**.
2. Otherwise, consult a *shadow* fully associative LRU cache with the same number of blocks, which sees the same reference stream. If the shadow cache holds $X$, the miss is a **conflict** miss. If it does not, the miss is a **capacity** miss.

(For no-write-allocate, a write miss does not bring the block in. The next access to that block is therefore still counted as compulsory, because the block has never been on the desk.)

### 5. Timing and the average memory access time

The lab takes three timing parameters, all in clock cycles:

- **hit time** $t_{hit}$: the time to look up the cache, paid on every access;
- **memory access time** $t_{mem}$: the time to write one word to memory (used by write-through and no-write-allocate writes);
- **miss penalty** $t_{MP}$: the extra time to bring one block from memory. The same time is charged to write a dirty block back.

The textbook average memory access time is

$$\text{AMAT} = t_{hit} + m \cdot t_{MP}, \qquad m = \text{miss rate} = \frac{\text{misses}}{\text{accesses}} = 1 - \text{hit rate}.$$

The simulator also reports a **measured AMAT**, the total cycles divided by the number of accesses. Its per-access costs are:

| Event | Cycles charged |
|:--|:--|
| Read hit, or write hit under write-back | $t_{hit}$ |
| Write hit under write-through | $t_{hit} + t_{mem}$ (only $t_{hit}$ with a write buffer) |
| Miss that allocates (any read miss, write miss under WA) | $t_{hit} + t_{MP}$, plus $t_{MP}$ if a dirty victim is written back, plus $t_{mem}$ for the WT word write |
| Write miss under no-write-allocate | $t_{hit} + t_{mem}$ (only $t_{hit}$ with a write buffer) |

For a trace of reads only, the two AMAT values are identical. With writes, the measured value shows the real cost of each write policy. The **total miss penalty** is the sum of all cycles above $t_{hit}$.

### 6. Stride and spatial locality

Consider a loop that touches `a[0], a[s], a[2s], ...` with elements of $e$ bytes. Each step jumps $s \cdot e$ bytes.

- **Unit stride** ($s = 1$): one block serves $B/e$ consecutive accesses, so the first sweep has hit rate $1 - \frac{e}{B}$. For $B = 16$ and $e = 4$ that is $75\%$.
- **Stride $< B/e$**: the first-sweep hit rate is about $1 - \frac{s \cdot e}{B}$.
- **Stride $\ge B/e$ (jump $\ge$ block size)**: every access needs a new block, so the first sweep has a $0\%$ hit rate. *Spatial locality is lost.* Only reuse in later sweeps (temporal locality) can produce hits.
- **Power-of-two strides**: if the jump is a multiple of $C/A$ bytes (the cache size divided by the associativity), every access maps to **the same set**:

$$\text{index}(i) = \left\lfloor \frac{i \cdot s \cdot e}{B} \right\rfloor \bmod S = \text{const}.$$

  Only $A$ blocks can then live in the cache, however large the cache is, and repeated sweeps produce **conflict misses**. Adding one block's worth of **padding** to the stride spreads the blocks across all sets.

### 7. Row-major versus column-major traversal

C and C++ store a 2-D array `a[R][N]` **row by row** (row-major order). Element $a[i][j]$ is at

$$\text{address}(i, j) = \text{base} + (i \cdot N + j) \cdot e.$$

- Iterating with `j` in the inner loop (**row-major traversal**) has unit stride, so the hit rate is $1 - e/B$.
- Iterating with `i` in the inner loop (**column-major traversal**) has a stride of $N$ elements. When $N \cdot e$ is a multiple of $C/A$, consecutive rows of a column land in the same few sets. The blocks are then evicted before the next column can reuse them, and the hit rate can drop to $0\%$.

Two fixes: **loop interchange** (make the inner loop run along the row) and **array padding** (declare `a[R][N + p]` so rows no longer align on set boundaries).

*Example.* A $16 \times 16$ array of 4-byte integers (1 KB) with a 256 B direct-mapped cache and 16 B blocks: row-major traversal gives $64$ misses out of $256$ accesses, so AMAT $= 1 + 0.25 \times 40 = 11$ cycles. Column-major traversal misses on all $256$ accesses, so AMAT $= 1 + 1 \times 40 = 41$ cycles, nearly four times slower for the same arithmetic.
