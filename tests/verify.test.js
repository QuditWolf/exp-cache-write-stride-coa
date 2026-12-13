// Run: node tests/verify.test.js
// Expected values are derived step by step in tests/TEST_CASES.md.
const E = require('../experiment/simulation/js/cache-engine.js');
let pass = 0, fail = 0;
function eq(label, got, want) {
  const ok = typeof want === 'number' ? Math.abs(got - want) < 1e-9 : got === want;
  if (ok) pass++; else { fail++; console.log(`  ✗ ${label}: got ${got}, want ${want}`); }
}

/* ---------------- TC1: write policies ---------------- */
console.log('TC1  write policies (64B DM cache, 16B blocks, hit=1, mem=10, MP=40, no write buffer)');
const tc1 = E.parseTrace('R 0x00\nW 0x04\nW 0x40\nR 0x00\nW 0x14\nR 0x14');
const base1 = { cacheBytes: 64, blockBytes: 16, wordBytes: 4, assoc: 1, addrBits: 8, hitTime: 1, memTime: 10, missPenalty: 40, writeBuffer: false };
const want1 = {
  'WB+WA':  { hits: 2, compulsory: 3, conflict: 1, capacity: 0, cycles: 246, blocksFetched: 4, wordsWrittenToMem: 0, blocksWrittenBack: 2, dirtyAtEnd: 1, bytesRead: 64, bytesWritten: 32 },
  'WT+NWA': { hits: 2, compulsory: 4, conflict: 0, capacity: 0, cycles: 116, blocksFetched: 2, wordsWrittenToMem: 3, blocksWrittenBack: 0, dirtyAtEnd: 0, bytesRead: 32, bytesWritten: 12 },
  'WT+WA':  { hits: 2, compulsory: 3, conflict: 1, capacity: 0, cycles: 196, blocksFetched: 4, wordsWrittenToMem: 3, blocksWrittenBack: 0, dirtyAtEnd: 0, bytesRead: 64, bytesWritten: 12 },
  'WB+NWA': { hits: 2, compulsory: 4, conflict: 0, capacity: 0, cycles: 106, blocksFetched: 2, wordsWrittenToMem: 2, blocksWrittenBack: 0, dirtyAtEnd: 1, bytesRead: 32, bytesWritten: 8 },
};
for (const p of E.POLICIES) {
  const s = E.run({ ...base1, write: p.write, alloc: p.alloc }, tc1).summary();
  for (const [k, v] of Object.entries(want1[p.short])) eq(`${p.short} ${k}`, s[k], v);
}

/* ---------------- TC2: 3C classification ---------------- */
console.log('TC2  3C classification (16B DM cache, 4 blocks of 4B, all reads)');
const tc2 = [0, 1, 2, 3, 4, 0, 8, 0, 1, 4].map((b) => ({ op: 'R', addr: b * 4 }));
const c2 = E.run({ cacheBytes: 16, blockBytes: 4, assoc: 1, addrBits: 8 }, tc2);
// H = hit, M = compulsory, A = capacity, X = conflict
const code = { compulsory: 'M', capacity: 'A', conflict: 'X' };
const types = c2.history.map((r) => (r.hit ? 'H' : code[r.missType])).join('');
eq('outcome sequence', types, 'MMMMMAMXHX');
const s2 = c2.summary();
eq('hits', s2.hits, 1); eq('compulsory', s2.compulsory, 6); eq('capacity', s2.capacity, 1); eq('conflict', s2.conflict, 2);

/* ---------------- TC3: stride ---------------- */
console.log('TC3  stride (256B DM cache, 16B blocks, 4B elements)');
const c3 = { cacheBytes: 256, blockBytes: 16, assoc: 1, addrBits: 16 };
const hr = (o) => E.run(c3, E.strideTrace(o)).summary().hitRate;
eq('stride 1, 32 elems, 1 pass', hr({ stride: 1, count: 32 }), 0.75);
eq('stride 2, 32 elems, 1 pass', hr({ stride: 2, count: 32 }), 0.5);
eq('stride 4 (=block), 32 elems', hr({ stride: 4, count: 32 }), 0);
eq('stride 1, 32 elems, 2 passes', hr({ stride: 1, count: 32, passes: 2 }), 56 / 64);
eq('stride 64 (=cache size), 4 elems, 2 passes', hr({ stride: 64, count: 4, passes: 2 }), 0);
eq('stride 68 (padded), 4 elems, 2 passes', hr({ stride: 68, count: 4, passes: 2 }), 0.5);
const s3 = E.run(c3, E.strideTrace({ stride: 64, count: 4, passes: 2 })).summary();
eq('stride 64 conflict misses', s3.conflict, 4); eq('stride 64 compulsory misses', s3.compulsory, 4);

/* ---------------- TC4: row vs column major + AMAT ---------------- */
console.log('TC4  16x16 int matrix, row vs column major, AMAT (hit=1, MP=40)');
const c4 = { cacheBytes: 256, blockBytes: 16, assoc: 1, addrBits: 16, hitTime: 1, missPenalty: 40 };
const row = E.run(c4, E.matrixTrace({ rows: 16, cols: 16, order: 'row' })).summary();
const col = E.run(c4, E.matrixTrace({ rows: 16, cols: 16, order: 'col' })).summary();
eq('row-major misses', row.misses, 64); eq('row-major hit rate', row.hitRate, 0.75); eq('row-major AMAT', row.amat, 11);
eq('col-major misses', col.misses, 256); eq('col-major hit rate', col.hitRate, 0); eq('col-major AMAT', col.amat, 41);
eq('row AMAT formula == measured (reads only)', row.amatFormula, row.amat);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
