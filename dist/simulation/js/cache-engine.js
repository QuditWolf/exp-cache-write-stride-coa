/* =====================================================================
 * cache-engine.js  —  pure, UI-free cache simulator
 * Write policies (WT/WB × WA/NWA), 3C miss classification, timing.
 * Works in the browser (window.CacheEngine) and in Node (module.exports).
 * ===================================================================== */
(function (root) {
  'use strict';

  const log2 = (n) => Math.log2(n);
  const isPow2 = (n) => n > 0 && (n & (n - 1)) === 0;

  /**
   * cfg = {
   *   cacheBytes, blockBytes, wordBytes, assoc ('full' or number), addrBits,
   *   write: 'WT'|'WB', alloc: 'WA'|'NWA', repl: 'LRU'|'FIFO',
   *   hitTime, memTime, missPenalty, writeBuffer (bool)
   * }
   */
  function normalize(cfg) {
    const c = Object.assign({
      cacheBytes: 64, blockBytes: 16, wordBytes: 4, assoc: 1, addrBits: 16,
      write: 'WB', alloc: 'WA', repl: 'LRU',
      hitTime: 1, memTime: 100, missPenalty: 100, writeBuffer: false,
    }, cfg || {});
    c.numBlocks = Math.floor(c.cacheBytes / c.blockBytes);
    c.ways = (c.assoc === 'full' || c.assoc >= c.numBlocks) ? c.numBlocks : Number(c.assoc);
    c.numSets = c.numBlocks / c.ways;
    c.offsetBits = log2(c.blockBytes);
    c.indexBits = log2(c.numSets);
    c.tagBits = c.addrBits - c.indexBits - c.offsetBits;
    c.wordsPerBlock = c.blockBytes / c.wordBytes;
    const errs = [];
    if (!isPow2(c.cacheBytes)) errs.push('Cache size must be a power of two');
    if (!isPow2(c.blockBytes)) errs.push('Block size must be a power of two');
    if (c.blockBytes < c.wordBytes) errs.push('Block must hold at least one word');
    if (c.blockBytes > c.cacheBytes) errs.push('Block larger than cache');
    if (!Number.isInteger(c.numSets) || !isPow2(c.numSets)) errs.push('Associativity must divide the number of blocks');
    if (c.tagBits < 0) errs.push('Address too short for this cache');
    c.errors = errs;
    return c;
  }

  function split(c, addr) {
    const offset = addr & (c.blockBytes - 1);
    const blockAddr = Math.floor(addr / c.blockBytes);
    const index = blockAddr & (c.numSets - 1);
    const tag = Math.floor(blockAddr / c.numSets);
    return { addr, blockAddr, tag, index, offset, word: offset / c.wordBytes | 0 };
  }

  /* ---- a minimal fully-associative LRU shadow (for 3C classification) ---- */
  class ShadowFA {
    constructor(capacity) { this.cap = capacity; this.list = []; } // MRU at end
    has(b) { return this.list.includes(b); }
    touch(b) { // returns true on hit
      const i = this.list.indexOf(b);
      if (i >= 0) { this.list.splice(i, 1); this.list.push(b); return true; }
      return false;
    }
    insert(b) {
      if (this.touch(b)) return;
      if (this.list.length >= this.cap) this.list.shift();
      this.list.push(b);
    }
  }

  class Cache {
    constructor(cfg) {
      this.cfg = normalize(cfg);
      this.reset();
    }
    reset() {
      const c = this.cfg;
      this.sets = [];
      for (let s = 0; s < c.numSets; s++) {
        const ways = [];
        for (let w = 0; w < c.ways; w++) ways.push({ valid: false, dirty: false, tag: 0, blockAddr: -1, lastUse: -1, loadedAt: -1 });
        this.sets.push(ways);
      }
      this.time = 0;                 // access counter (for LRU / FIFO)
      this.everResident = new Set(); // blocks ever brought into the cache
      this.shadow = new ShadowFA(c.numBlocks);
      this.stats = {
        accesses: 0, reads: 0, writes: 0, hits: 0, misses: 0, readHits: 0, writeHits: 0,
        readMisses: 0, writeMisses: 0,
        compulsory: 0, capacity: 0, conflict: 0,
        blocksFetched: 0, wordsWrittenToMem: 0, blocksWrittenBack: 0,
        bytesRead: 0, bytesWritten: 0,
        cycles: 0, missPenaltyCycles: 0,
      };
      this.history = [];
    }

    /** classify a miss on blockAddr BEFORE mutating shadow state */
    classify(blockAddr) {
      if (!this.everResident.has(blockAddr)) return 'compulsory';
      if (this.shadow.has(blockAddr)) return 'conflict'; // a fully-assoc cache of same size would have hit
      return 'capacity';
    }

    access(addr, isWrite) {
      const c = this.cfg, st = this.stats;
      const f = split(c, addr);
      const set = this.sets[f.index];
      this.time++;
      st.accesses++; isWrite ? st.writes++ : st.reads++;

      const r = {
        n: st.accesses, addr, op: isWrite ? 'W' : 'R', ...f,
        hit: false, way: -1, missType: null, allocated: false,
        evicted: null, actions: [], traffic: { blockRead: 0, wordWrite: 0, blockWrite: 0 }, cycles: 0,
      };

      let way = set.findIndex((l) => l.valid && l.tag === f.tag);
      const allocates = !isWrite || c.alloc === 'WA';

      if (way >= 0) {
        // ---------------- HIT ----------------
        r.hit = true; r.way = way; st.hits++;
        isWrite ? st.writeHits++ : st.readHits++;
        const line = set[way];
        line.lastUse = this.time;
        r.cycles = c.hitTime;
        if (isWrite) {
          if (c.write === 'WT') {
            r.traffic.wordWrite = 1;
            r.actions.push('Write hit: update desk copy AND send the word to memory (write-through)');
            if (!c.writeBuffer) r.cycles += c.memTime;
          } else {
            line.dirty = true;
            r.actions.push('Write hit: update desk copy only, set dirty bit (write-back)');
          }
        } else r.actions.push('Read hit: served from cache');
        this.shadow.insert(f.blockAddr); // shadow FA sees every allocating reference
      } else {
        // ---------------- MISS ----------------
        st.misses++; isWrite ? st.writeMisses++ : st.readMisses++;
        r.missType = this.classify(f.blockAddr);
        st[r.missType]++;
        r.cycles = c.hitTime; // tag check always paid

        if (allocates) {
          // choose victim
          let v = set.findIndex((l) => !l.valid);
          if (v < 0) {
            v = 0;
            for (let w = 1; w < set.length; w++) {
              const key = c.repl === 'FIFO' ? 'loadedAt' : 'lastUse';
              if (set[w][key] < set[v][key]) v = w;
            }
            const old = set[v];
            r.evicted = { tag: old.tag, blockAddr: old.blockAddr, dirty: old.dirty };
            if (old.dirty) {
              r.traffic.blockWrite = 1;
              r.cycles += c.missPenalty;
              r.actions.push(`Evict dirty block ${old.blockAddr}: write whole block back to memory`);
            } else r.actions.push(`Evict clean block ${old.blockAddr}: just discard`);
          }
          const line = set[v];
          Object.assign(line, { valid: true, dirty: false, tag: f.tag, blockAddr: f.blockAddr, lastUse: this.time, loadedAt: this.time });
          r.way = v; r.allocated = true;
          r.traffic.blockRead = 1;
          r.cycles += c.missPenalty;
          this.everResident.add(f.blockAddr);
          this.shadow.insert(f.blockAddr);
          r.actions.push(`${isWrite ? 'Write' : 'Read'} miss (${r.missType}): fetch block ${f.blockAddr} into set ${f.index}, way ${v}`);
          if (isWrite) {
            if (c.write === 'WT') {
              r.traffic.wordWrite = 1;
              if (!c.writeBuffer) r.cycles += c.memTime;
              r.actions.push('Then write the word to cache AND memory (write-through)');
            } else {
              line.dirty = true;
              r.actions.push('Then write the word into the cache, set dirty bit');
            }
          }
        } else {
          // write miss, no-write-allocate: go straight to memory
          r.traffic.wordWrite = 1;
          if (!c.writeBuffer) r.cycles += c.memTime;
          r.actions.push(`Write miss (${r.missType}), no-write-allocate: word written directly to memory, cache unchanged`);
        }
      }

      st.blocksFetched += r.traffic.blockRead;
      st.wordsWrittenToMem += r.traffic.wordWrite;
      st.blocksWrittenBack += r.traffic.blockWrite;
      st.bytesRead += r.traffic.blockRead * c.blockBytes;
      st.bytesWritten += r.traffic.wordWrite * c.wordBytes + r.traffic.blockWrite * c.blockBytes;
      st.cycles += r.cycles;
      st.missPenaltyCycles += r.cycles - c.hitTime;
      this.history.push(r);
      return r;
    }

    dirtyCount() {
      let n = 0;
      for (const s of this.sets) for (const l of s) if (l.valid && l.dirty) n++;
      return n;
    }

    summary() {
      const s = this.stats, c = this.cfg;
      const hr = s.accesses ? s.hits / s.accesses : 0;
      return Object.assign({}, s, {
        hitRate: hr,
        missRate: 1 - hr,
        amat: s.accesses ? s.cycles / s.accesses : 0,                 // measured, includes write costs
        amatFormula: c.hitTime + (1 - hr) * c.missPenalty,            // textbook: Hit + MR × MP
        dirtyAtEnd: this.dirtyCount(),
        trafficBytes: s.bytesRead + s.bytesWritten,
      });
    }
  }

  /* --------------------------- trace helpers --------------------------- */
  // parse lines like "R 0x10", "W 24", "r 0b1100"; returns [{op, addr}] or throws
  function parseTrace(text) {
    const out = [];
    const lines = String(text).split(/[\n,;]+/);
    lines.forEach((raw, i) => {
      const line = raw.replace(/#.*/, '').trim();
      if (!line) return;
      const m = line.match(/^([RrWw])\s+(0x[0-9a-fA-F]+|0b[01]+|\d+)$/);
      if (!m) throw new Error(`Line ${i + 1}: "${raw.trim()}" — expected e.g. "R 0x1C" or "W 40"`);
      out.push({ op: m[1].toUpperCase(), addr: Number(m[2]) });
    });
    return out;
  }

  function run(cfg, trace) {
    const cache = new Cache(cfg);
    for (const t of trace) cache.access(t.addr, t.op === 'W');
    return cache;
  }

  /** strided sweep: touch `count` elements a[0], a[s], a[2s]... `passes` times */
  function strideTrace({ stride, count, elemBytes = 4, base = 0, passes = 1, op = 'R' }) {
    const t = [];
    for (let p = 0; p < passes; p++)
      for (let i = 0; i < count; i++) t.push({ op, addr: base + i * stride * elemBytes, i });
    return t;
  }

  /** matrix traversal; rows×cols elements, row-major storage with optional padding cols */
  function matrixTrace({ rows, cols, elemBytes = 4, order = 'row', pad = 0, base = 0, op = 'R' }) {
    const t = [];
    const rowLen = cols + pad;
    if (order === 'row') {
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) t.push({ op, addr: base + (i * rowLen + j) * elemBytes, i, j });
    } else {
      for (let j = 0; j < cols; j++) for (let i = 0; i < rows; i++) t.push({ op, addr: base + (i * rowLen + j) * elemBytes, i, j });
    }
    return t;
  }

  const POLICIES = [
    { write: 'WT', alloc: 'WA', name: 'Write-Through + Write-Allocate', short: 'WT+WA' },
    { write: 'WT', alloc: 'NWA', name: 'Write-Through + No-Write-Allocate', short: 'WT+NWA' },
    { write: 'WB', alloc: 'WA', name: 'Write-Back + Write-Allocate', short: 'WB+WA' },
    { write: 'WB', alloc: 'NWA', name: 'Write-Back + No-Write-Allocate', short: 'WB+NWA' },
  ];

  const API = { normalize, split, Cache, ShadowFA, parseTrace, run, strideTrace, matrixTrace, POLICIES, isPow2 };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.CacheEngine = API;
})(typeof window !== 'undefined' ? window : globalThis);
