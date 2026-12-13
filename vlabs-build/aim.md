### Aim

To study how a cache memory handles writes, why cache misses happen, and how the order in which a program touches memory changes performance. In this experiment the learner will:

1. Compare the four write-policy combinations: **write-through** and **write-back**, each with **write-allocate** and **no-write-allocate**. The comparison covers memory traffic and access time.
2. Classify every miss as **compulsory**, **capacity** or **conflict** (the "3C" model).
3. Simulate access-stride scenarios: unit stride, stride equal to the block size, power-of-two strides that cause conflicts, and row-major vs column-major array traversal.
4. Compute the hit rate, the total miss penalty and the **average memory access time (AMAT)** from user-supplied timing parameters, and plot hit rate against stride.
