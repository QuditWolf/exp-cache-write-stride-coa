# Test Cases: Write Policies, Miss Types and Stride Performance

EEM713 Computer Architecture, VLAB Problem 16. Shabd Sahni (2301399).

Each case lists the expected values derived from the formulas, step by step, together with the simulator's result. The automated check `node tests/verify.test.js` asserts that all 64 values match.

**Abbreviations:** M = miss, H = hit, comp = compulsory, cap = capacity, conf = conflict, WT/WB = write-through/back, WA/NWA = write-allocate / no-write-allocate, MP = miss penalty.

**Formulas used**

- Sets $S = C / (B \cdot A)$, offset bits $= \log_2 B$, index bits $= \log_2 S$
- Block number $= \lfloor \text{addr} / B \rfloor$, set $=$ block mod $S$, tag $= \lfloor \text{block} / S \rfloor$
- AMAT (textbook) $= t_{hit} + (\text{miss rate}) \times t_{MP}$
- Measured AMAT $=$ total cycles / accesses, with costs:
  - hit: $t_{hit}$
  - allocating miss: $t_{hit} + t_{MP}$ (plus $t_{MP}$ for a dirty victim)
  - each WT/NWA word write to memory: $+ t_{mem}$ (no write buffer)

---

## TC1: Four write policies on one trace

**Configuration.** $C = 64$ B, $B = 16$ B, direct-mapped ($A = 1$), word $= 4$ B. $t_{hit} = 1$, $t_{mem} = 10$, $t_{MP} = 40$ cycles. No write buffer. LRU.

**Derived values.** $S = 64 / 16 = 4$ sets. Offset $= 4$ bits, index $= 2$ bits.

**Trace (address decoding)**

| # | Op | Addr | Block = ⌊addr/16⌋ | Set = block mod 4 | Tag |
|:-:|:-:|:-:|:-:|:-:|:-:|
| 1 | R | 0x00 (0) | 0 | 0 | 0 |
| 2 | W | 0x04 (4) | 0 | 0 | 0 |
| 3 | W | 0x40 (64) | 4 | 0 | 1 |
| 4 | R | 0x00 (0) | 0 | 0 | 0 |
| 5 | W | 0x14 (20) | 1 | 1 | 0 |
| 6 | R | 0x14 (20) | 1 | 1 | 0 |

Blocks 0 and 4 both map to set 0, so they fight over the same slot.

### TC1-a: Write-back + write-allocate

| # | Set 0 before | Outcome | Action | Cycles |
|:-:|:-:|:-:|:--|:-:|
| 1 | empty | M (comp) | fetch B0 | 1+40 = 41 |
| 2 | B0 | H | write in cache, D=1 | 1 |
| 3 | B0 (dirty) | M (comp) | write back B0 (40) + fetch B4 (40), D=1 | 1+40+40 = 81 |
| 4 | B4 (dirty) | M (conf)\* | write back B4 (40) + fetch B0 (40) | 81 |
| 5 | set 1 empty | M (comp) | fetch B1, write, D=1 | 41 |
| 6 | B1 | H | read | 1 |

\* B0 was resident before. A fully associative 4-block cache would still hold {B0, B4}, so the miss is a **conflict** miss.

- Totals: hits = 2, misses = 4 (comp 3, conf 1, cap 0)
- Cycles = 41 + 1 + 81 + 81 + 41 + 1 = **246**. Measured AMAT = 246/6 = **41.0**
- Traffic: 4 blocks fetched = **64 B read**. 2 write-backs = **32 B written**. 1 block (B1) still dirty at the end.

### TC1-b: Write-through + no-write-allocate

| # | Outcome | Action | Cycles |
|:-:|:-:|:--|:-:|
| 1 | M (comp) | fetch B0 | 41 |
| 2 | H | write cache + memory word | 1+10 = 11 |
| 3 | M (comp) | NWA: word written to memory only, cache unchanged | 1+10 = 11 |
| 4 | H | B0 still in set 0 | 1 |
| 5 | M (comp) | NWA: word to memory | 11 |
| 6 | M (comp)\*\* | fetch B1 | 41 |

\*\* B1 has never been resident (the write at #5 did not allocate), so the miss is **compulsory**.

- Hits = 2, misses = 4 (all compulsory)
- Cycles = 41 + 11 + 11 + 1 + 11 + 41 = **116**. AMAT = 116/6 = **19.33**
- Traffic: 2 blocks = **32 B read**. 3 words = **12 B written**.

### TC1-c: Write-through + write-allocate

| # | Outcome | Action | Cycles |
|:-:|:-:|:--|:-:|
| 1 | M (comp) | fetch B0 | 41 |
| 2 | H | write cache + memory | 11 |
| 3 | M (comp) | evict B0 (clean, free), fetch B4, write word through | 1+40+10 = 51 |
| 4 | M (conf) | evict B4 (clean), fetch B0 | 41 |
| 5 | M (comp) | fetch B1, write through | 51 |
| 6 | H | read | 1 |

- Hits = 2, misses = 4 (comp 3, conf 1)
- Cycles = 41 + 11 + 51 + 41 + 51 + 1 = **196**. AMAT = **32.67**
- Traffic: 4 blocks = **64 B read**. 3 words = **12 B written**.

### TC1-d: Write-back + no-write-allocate

| # | Outcome | Action | Cycles |
|:-:|:-:|:--|:-:|
| 1 | M (comp) | fetch B0 | 41 |
| 2 | H | write cache, D=1 | 1 |
| 3 | M (comp) | NWA: word to memory | 11 |
| 4 | H | B0 still present | 1 |
| 5 | M (comp) | NWA: word to memory | 11 |
| 6 | M (comp) | fetch B1 | 41 |

- Hits = 2, misses = 4 (all compulsory)
- Cycles = **106**. AMAT = **17.67**
- Traffic: 2 blocks = **32 B read**. 2 words = **8 B written**. 1 dirty block (B0) at the end.

### TC1 summary (expected = simulator)

| Policy | Hits | Comp/Cap/Conf | Blocks fetched | Words → mem | Write-backs | Bytes R/W | Cycles | AMAT |
|:--|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| WB+WA | 2 | 3/0/1 | 4 | 0 | 2 | 64 / 32 | 246 | 41.00 |
| WT+NWA | 2 | 4/0/0 | 2 | 3 | 0 | 32 / 12 | 116 | 19.33 |
| WT+WA | 2 | 3/0/1 | 4 | 3 | 0 | 64 / 12 | 196 | 32.67 |
| WB+NWA | 2 | 4/0/0 | 2 | 2 | 0 | 32 / 8 | 106 | 17.67 |

**Observation.** On this trace the written blocks (B4, B1) are not reused before eviction, so no-write-allocate wins. Allocating B4 even evicts the useful B0.

---

## TC2: 3C miss classification

**Configuration.** $C = 16$ B, $B = 4$ B, direct-mapped, so 4 sets. All accesses are reads. Addresses = block × 4.

**Block trace:** 0, 1, 2, 3, 4, 0, 8, 0, 1, 4. Set = block mod 4.

The shadow fully associative LRU cache holds 4 blocks, listed LRU → MRU.

| # | Block | Set | Real set content before | Ever resident? | Shadow FA before | Outcome | Shadow FA after |
|:-:|:-:|:-:|:-:|:-:|:--|:-:|:--|
| 1 | 0 | 0 | — | no | [ ] | **comp** | [0] |
| 2 | 1 | 1 | — | no | [0] | **comp** | [0,1] |
| 3 | 2 | 2 | — | no | [0,1] | **comp** | [0,1,2] |
| 4 | 3 | 3 | — | no | [0,1,2] | **comp** | [0,1,2,3] |
| 5 | 4 | 0 | B0 | no | [0,1,2,3] | **comp** (evicts B0) | [1,2,3,4] |
| 6 | 0 | 0 | B4 | yes | [1,2,3,4], 0 absent | **capacity** | [2,3,4,0] |
| 7 | 8 | 0 | B0 | no | [2,3,4,0] | **comp** | [3,4,0,8] |
| 8 | 0 | 0 | B8 | yes | [3,4,0,8], 0 present | **conflict** | [3,4,8,0] |
| 9 | 1 | 1 | B1 | — | — | **HIT** | [4,8,0,1] |
| 10 | 4 | 0 | B0 | yes | [4,8,0,1], 4 present | **conflict** | [8,0,1,4] |

**Result.** Hits = 1. Compulsory = 6, capacity = 1, conflict = 2. Outcome string: `M M M M M A M X H X` (M = comp, A = cap, X = conf). The simulator gives the same string.

---

## TC3: Stride and hit rate

**Configuration.** $C = 256$ B, $B = 16$ B (4 ints per block), direct-mapped, so $S = 16$. Elements are 4-byte ints at address 0.

| Scenario | Reasoning | Hit rate |
|:--|:--|:-:|
| Stride 1, 32 elements, 1 pass | 32 × 4 B = 128 B = 8 blocks. Each block: 1 miss + 3 hits | 24/32 = **75%** |
| Stride 2, 32 elements, 1 pass | 2 elements per block: 1 miss + 1 hit | 16/32 = **50%** |
| Stride 4 (= block), 32 elements | every access in a new block | 0/32 = **0%** |
| Stride 1, 32 elements, 2 passes | pass 1: 8 misses. 128 B ≤ 256 B fits, so pass 2 is all hits | 56/64 = **87.5%** |
| Stride 64 (256 B = cache size), 4 elements, 2 passes | blocks 0, 16, 32, 48 all map to set 0 (block mod 16 = 0), so all 8 accesses miss | **0%** (4 comp + 4 conf) |
| Stride 68 (272 B, padded), 4 elements, 2 passes | blocks 0, 17, 34, 51 map to sets 0, 1, 2, 3. Pass 2 all hits | 4/8 = **50%** |

**Where spatial locality is lost:** once the jump (stride × 4 B) reaches the 16 B block size, every access needs a new block. **Power-of-two conflict:** a jump that is a multiple of 256 B keeps the index constant.

---

## TC4: Row-major vs column-major and AMAT

**Configuration.** Same cache as TC3. $t_{hit} = 1$, $t_{MP} = 40$. `int a[16][16]` (1024 B = 4 × cache). Address of $a[i][j] = (16i + j) \times 4$.

**Row-major (j inner).** Unit stride. Each 16 B block holds 4 elements, so there is 1 miss per 4 accesses.

- Misses = 256/4 = **64**, hit rate = **75%**
- AMAT = 1 + 0.25 × 40 = **11 cycles**

**Column-major (i inner).** The stride is 16 elements = 64 B. Block of $a[i][j]$ = $4i + \lfloor j/4 \rfloor$, set = $(4i + \lfloor j/4 \rfloor) \bmod 16$. For a fixed $j$, rows $i, i+4, i+8, i+12$ share one set, so a column uses only 4 sets. After walking column $j$, each of those sets holds the block of the *last* row that mapped to it (rows 12–15). Column $j+1$ needs row 0's block first, which was evicted. So every access misses.

- Misses = **256**, hit rate = **0%**
- AMAT = 1 + 1 × 40 = **41 cycles**

**Conclusion.** The same loop body runs about 3.7× slower in memory time just from the loop order.

---

## How to re-run the verification

```
node tests/verify.test.js
# → 64 passed, 0 failed
```
