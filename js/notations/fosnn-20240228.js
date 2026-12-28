"use strict";
(() => {
  // ../ne-rewritten/src/notations/FOS/tree_common.ts
  var LIMIT_SENTINEL = "Limit";
  function cloneTree(t) {
    return Array.isArray(t) ? t.map(cloneTree) : t;
  }
  function displayTree(t) {
    if (typeof t === "number") return String(t);
    return "(" + t.map(displayTree).join(",") + ")";
  }
  function displayRoot(e, emptyText = "0") {
    if (e === "Limit") return "Limit";
    if (e.length === 0) return emptyText;
    return "(" + e.map(displayTree).join(",") + ")";
  }
  function matchingParen(s, openIdx) {
    let depth = 0;
    for (let i = openIdx; i < s.length; i++) {
      if (s[i] === "(") depth++;
      else if (s[i] === ")") {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }
  function parseRootItems(text, opts = {}) {
    let s = text.trim();
    if (s === "0" || s === "()") return opts.emptyAsBracketZero ? [0] : [];
    if (opts.enableOmegaO !== false) {
      const m = /^[ѺoOΩ]\(\s*(\d+)\s*\)$/.exec(s);
      if (m) {
        const k = Number(m[1]);
        if (k === 0) return [];
        return Array.from({ length: k }, (_, i) => i);
      }
    }
    if (s.startsWith("(")) {
      const close = matchingParen(s, 0);
      if (close === s.length - 1) {
        s = s.slice(1, -1);
        return parseInnerList(s, opts, false);
      }
    }
    return parseInnerList(s, opts, true);
  }
  function parseFosRoot(text, opts = {}) {
    const t = text.trim();
    if (t === "Limit" || t === "limit" || t === "\u03C9") return LIMIT_SENTINEL;
    const items = parseRootItems(t, opts);
    if (opts.emptyAsBracketZero && items.length === 1 && items[0] === 0) return [];
    return items;
  }
  function parseInnerList(src, opts, topLevel) {
    const out = [];
    let i = 0;
    let expectItem = true;
    while (i < src.length) {
      const wsStart = i;
      while (i < src.length && /\s/.test(src[i])) i++;
      if (i >= src.length) break;
      if (src[i] === ",") {
        i++;
        expectItem = true;
        continue;
      }
      if (!expectItem && wsStart === i && src[i] === ")") break;
      if (src[i] === ")") break;
      if (src[i] === "(") {
        const close = matchingParen(src, i);
        if (close < 0) throw new Error(`\u672A\u95ED\u5408\u62EC\u53F7: ${src}`);
        const inner = src.slice(i + 1, close);
        out.push(parseInnerList(inner, opts, false));
        i = close + 1;
        expectItem = false;
        continue;
      }
      if (opts.enableOmegaO !== false && (src[i] === "\u047A" || src[i] === "\u03A9") && src[i + 1] === "(") {
        const close = src.indexOf(")", i + 2);
        if (close < 0) throw new Error(`\u975E\u6CD5\u047A\u8868\u8FBE\u5F0F: ${src}`);
        const k = Number(src.slice(i + 2, close).trim());
        if (!Number.isInteger(k) || k < 0) throw new Error(`\u975E\u6CD5\u047A\u9636\u6570: ${src.slice(i, close + 1)}`);
        out.push(k === 0 ? 0 : Array.from({ length: k }, (_, j2) => j2));
        i = close + 1;
        expectItem = false;
        continue;
      }
      const m = /^\d+/.exec(src.slice(i));
      if (!m) throw new Error(`\u65E0\u6CD5\u89E3\u6790\u4F4D\u7F6E ${i}: ${src.slice(i, i + 20)}`);
      const num = Number(m[0]);
      i += m[0].length;
      let j = i;
      while (j < src.length && /\s/.test(src[j])) j++;
      if (opts.enablePrime && src[j] === "'") {
        i = j + 1;
        const base = opts.primeBase ?? 0;
        for (let v = base; v < num; v++) out.push(v);
      } else {
        out.push(num);
        i = i;
      }
      expectItem = false;
    }
    if (topLevel && out.length === 0) return [];
    return out;
  }

  // ../ne-rewritten/src/notations/FOS/fos_ord.ts
  var ON = class _ON {
    terms;
    // 按指数严格递减排列，系数为正整数
    constructor(terms = []) {
      this.terms = terms;
    }
    static zero() {
      return new _ON([]);
    }
    static nat(n2) {
      if (n2 <= 0) return _ON.zero();
      return new _ON([{ e: _ON.zero(), c: Math.floor(n2) }]);
    }
    isZero() {
      return this.terms.length === 0;
    }
    isFinite() {
      return this.isZero() || this.terms.length === 1 && this.terms[0].e.isZero();
    }
    isLimit() {
      if (this.isZero()) return false;
      const last = this.terms[this.terms.length - 1];
      return !last.e.isZero();
    }
    toString() {
      if (this.isZero()) return "0";
      return this.terms.map((t) => {
        const c = t.c === 1 ? "" : String(t.c);
        if (t.e.isZero()) return String(t.c);
        const es = t.e.isFinite() ? String(t.e.terms[0].c) : `(${t.e.toString()})`;
        return `${c}w^${es}`;
      }).join("+");
    }
  };
  function cmpON(a, b) {
    const n2 = Math.min(a.terms.length, b.terms.length);
    for (let i = 0; i < n2; i++) {
      const te = cmpON(a.terms[i].e, b.terms[i].e);
      if (te !== 0) return te;
      const tc = a.terms[i].c - b.terms[i].c;
      if (tc !== 0) return tc < 0 ? -1 : 1;
    }
    return a.terms.length === b.terms.length ? 0 : a.terms.length < b.terms.length ? -1 : 1;
  }
  function addON(a, b) {
    if (a.isZero()) return b;
    if (b.isZero()) return a;
    const bMaxE = b.terms[0].e;
    const out = [];
    let i = 0;
    while (i < a.terms.length && cmpON(a.terms[i].e, bMaxE) > 0) {
      out.push(a.terms[i++]);
    }
    let j = 0;
    if (i < a.terms.length && cmpON(a.terms[i].e, bMaxE) === 0) {
      out.push({ e: bMaxE, c: a.terms[i].c + b.terms[0].c });
      i++;
      j = 1;
    } else {
      out.push(b.terms[0]);
      j = 1;
    }
    for (; j < b.terms.length; j++) out.push(b.terms[j]);
    return new ON(out);
  }
  function omegaPow(b) {
    if (b.isZero()) return ON.nat(1);
    return new ON([{ e: b, c: 1 }]);
  }
  function predExpON(b) {
    if (b.isLimit()) return b;
    if (b.isZero()) return ON.zero();
    const ts = b.terms.map((x) => ({ e: x.e, c: x.c }));
    ts[ts.length - 1].c -= 1;
    return new ON(ts.filter((x) => x.c > 0));
  }
  function fsOrdinal(V, i) {
    if (!V.isLimit()) return predExpON(V);
    const last = V.terms[V.terms.length - 1];
    const restNoLastC = new ON([
      ...V.terms.slice(0, -1).map((x) => ({ e: x.e, c: x.c })),
      { e: last.e, c: last.c - 1 }
    ].filter((x) => x.c > 0));
    if (!last.e.isLimit()) {
      const d = predExpON(last.e);
      return addON(restNoLastC, new ON([{ e: d, c: i + 1 }]));
    }
    return addON(restNoLastC, new ON([{ e: fsOrdinal(last.e, i), c: 1 }]));
  }
  function innerForExpOrd(e) {
    return treeOfOrdLike(addON(e, ON.nat(1)));
  }
  function treeOfOrdLike(w) {
    if (w.isZero()) return 0;
    if (w.isFinite()) return w.terms[0].c;
    const u = [0];
    for (const term of w.terms) {
      if (term.e.isZero()) {
        for (let k = 0; k < term.c; k++) u.push(1);
      } else {
        const item = innerForExpOrd(term.e);
        for (let k = 0; k < term.c; k++) u.push(cloneOrdLike(item));
      }
    }
    return u;
  }
  function cloneOrdLike(t) {
    return Array.isArray(t) ? t.map(cloneOrdLike) : t;
  }

  // ../ne-rewritten/src/notations/FOS/fosnn_engine.ts
  function ordFOSnn(t) {
    if (typeof t === "number") return ON.nat(Math.max(0, Math.floor(t)));
    if (t.length === 0) return ON.zero();
    let isNatArr = true;
    for (let i = 0; i < t.length; i++) {
      if (t[i] !== i) {
        isNatArr = false;
        break;
      }
    }
    if (isNatArr) return ON.nat(t.length);
    let acc = ordFOSnn(t[0]);
    for (let i = 1; i < t.length; i++) {
      const b = ordFOSnn(t[i]);
      if (b.isZero()) continue;
      const p = b.isLimit() ? b : (() => {
        const ts = b.terms.map((x) => ({ e: x.e, c: x.c }));
        ts[ts.length - 1].c -= 1;
        return new ON(ts.filter((x) => x.c > 0));
      })();
      acc = addON(acc, omegaPow(p));
    }
    return acc;
  }
  function countNodesT(t) {
    if (typeof t === "number") return 1;
    return 1 + t.reduce((a, x) => a + countNodesT(x), 0);
  }
  function treeSer(t) {
    return typeof t === "number" ? String(t) : "(" + t.map(treeSer).join(",") + ")";
  }
  function compareFOSnnStrict(a, b) {
    if (a === "Limit" || b === "Limit") return a === b ? 0 : a === "Limit" ? 1 : -1;
    const va = ordOfListFOS(a);
    const vb = ordOfListFOS(b);
    const c = cmpON(va, vb);
    if (c !== 0) return c;
    const na = a.reduce((s, x) => s + countNodesT(x), 1);
    const nb = b.reduce((s, x) => s + countNodesT(x), 1);
    if (na !== nb) return na > nb ? 1 : -1;
    const sa = treeSer(a);
    const sb = treeSer(b);
    return sa < sb ? 1 : sa > sb ? -1 : 0;
  }
  function ordOfListFOS(xs) {
    if (xs.length === 0) return ON.zero();
    let isNatArr = true;
    for (let i = 0; i < xs.length; i++) if (xs[i] !== i) {
      isNatArr = false;
      break;
    }
    if (isNatArr) return ON.nat(xs.length);
    let acc = ordFOSnn(xs[0]);
    for (let i = 1; i < xs.length; i++) {
      const b = ordFOSnn(xs[i]);
      if (b.isZero()) continue;
      const p = b.isLimit() ? b : (() => {
        const ts = b.terms.map((x) => ({ e: x.e, c: x.c }));
        ts[ts.length - 1].c -= 1;
        return new ON(ts.filter((x) => x.c > 0));
      })();
      acc = addON(acc, omegaPow(p));
    }
    return acc;
  }
  function cmpVal(a, b) {
    return cmpON(ordFOSnn(a), ordFOSnn(b));
  }
  function compareArrValRev(a, b) {
    const n2 = Math.min(a.length, b.length);
    for (let k = 0; k < n2; k++) {
      const c = cmpVal(a[a.length - 1 - k], b[b.length - 1 - k]);
      if (c !== 0) return c;
    }
    return a.length === b.length ? 0 : a.length < b.length ? -1 : 1;
  }
  function cmpArrVal(a, b) {
    const n2 = Math.min(a.length, b.length);
    for (let i = 0; i < n2; i++) {
      const c = cmpVal(a[i], b[i]);
      if (c !== 0) return c;
    }
    return a.length === b.length ? 0 : a.length < b.length ? -1 : 1;
  }
  function innerArr(t, cap = 64) {
    if (Array.isArray(t)) return t;
    if (t <= 0) return [];
    return Array.from({ length: Math.min(t, cap) }, (_, i) => i);
  }
  function parentIndex(list, i) {
    for (let j = i - 1; j >= 0; j--) {
      if (cmpON(ordFOSnn(list[j]), ordFOSnn(list[i])) < 0) return j;
    }
    return -1;
  }
  function parentMap(list) {
    return list.map((_, i) => parentIndex(list, i));
  }
  function isAncestorIdx(parents, anc, node) {
    let cur = parents[node];
    let steps = 0;
    while (cur >= 0 && steps++ < parents.length + 2) {
      if (cur === anc) return true;
      cur = parents[cur];
    }
    return false;
  }
  function isNumericSequence(list) {
    return list.every((x) => typeof x === "number");
  }
  function decoreOnce(a) {
    const n2 = a.length;
    if (n2 === 0) return { kept: [], deleted: [], deletedIdx: [], fImageIdx: [], hasMapping: false };
    const parentsA = parentMap(a);
    const parentOfA = parentIndex(a, a.length - 1);
    const domainRaw = parentOfA >= 0 ? innerArr(a[parentOfA]) : innerArr(a[0]);
    const domain = domainRaw.map(cloneTree);
    if (domain.length === 0 || n2 === 0) {
      return { kept: a.map(cloneTree), deleted: [], deletedIdx: [], fImageIdx: [], hasMapping: false };
    }
    const domParents = parentMap(domain);
    const m = domain.length;
    if (m > n2) {
      return { kept: a.map(cloneTree), deleted: [], deletedIdx: [], fImageIdx: [], hasMapping: false };
    }
    let bestKept = null;
    let bestDeletedIdx = [];
    let bestImage = [];
    let checked = 0;
    const testMapping = (idxs2) => {
      for (let i = 0; i < m; i++) {
        if (cmpON(ordFOSnn(domain[i]), ordFOSnn(a[idxs2[i]])) !== 0) return false;
        for (let j = i + 1; j < m; j++) {
          const dp = domParents[j] === i;
          const ap = parentIndex(a, idxs2[j]) === idxs2[i] || isAncestorIdx(parentsA, idxs2[i], idxs2[j]) && directParentInSubset(a, idxs2, j) === idxs2[i];
          const directP = directParentInSubset(a, idxs2, j) === idxs2[i];
          void dp;
          void ap;
          if (directP !== (domParents[j] === i)) return false;
        }
      }
      return true;
    };
    const evaluate = (idxs2) => {
      checked++;
      if (!testMapping(idxs2)) return;
      const imgSet = new Set(idxs2);
      const toDelete = /* @__PURE__ */ new Set();
      for (const idx of imgSet) {
        let hasNonImageDescendant = false;
        for (let k = 0; k < n2; k++) {
          if (!imgSet.has(k) && isAncestorIdx(parentsA, idx, k)) {
            hasNonImageDescendant = true;
            break;
          }
        }
        if (!hasNonImageDescendant) toDelete.add(idx);
      }
      const kept = [];
      const deleted = [];
      const delIdx = [];
      for (let i = 0; i < n2; i++) {
        if (toDelete.has(i)) {
          deleted.push(a[i]);
          delIdx.push(i);
        } else kept.push(a[i]);
      }
      if (!bestKept || compareArrValRev(kept, bestKept) > 0) {
        bestKept = kept;
        bestDeletedIdx = delIdx;
        bestImage = idxs2.slice();
      }
    };
    const idxs = [];
    const backtrack = (start) => {
      if (idxs.length === m) {
        evaluate(idxs);
        return;
      }
      const need = m - idxs.length;
      for (let v = start; v <= n2 - need; v++) {
        idxs.push(v);
        backtrack(v + 1);
        idxs.pop();
      }
    };
    backtrack(0);
    if (!bestKept) {
      return { kept: a.map(cloneTree), deleted: [], deletedIdx: [], fImageIdx: [], hasMapping: false };
    }
    return {
      kept: bestKept,
      deleted: bestDeletedIdx.map((i) => cloneTree(a[i])),
      deletedIdx: bestDeletedIdx,
      fImageIdx: bestImage,
      hasMapping: true
    };
  }
  function directParentInSubset(list, idxs, posInIdxs) {
    const targetIdx = idxs[posInIdxs];
    const parents = parentMap(list);
    let p = parentIndex(list, targetIdx);
    let guard = 0;
    while (p >= 0 && guard++ < list.length + 2) {
      if (idxs.includes(p)) return p;
      p = parents[p];
    }
    void parents;
    return -1;
  }
  function nucleusTimes(item, times) {
    let cur = innerArr(cloneTree(item));
    for (let t = 0; t < times; t++) {
      const next = decoreOnce(cur);
      if (!next.hasMapping || next.kept.length === cur.length && compareArrValRev(next.kept, cur) === 0) {
        cur = next.kept;
        break;
      }
      cur = next.kept;
      if (cur.length === 0) break;
    }
    return cur;
  }
  function auxSequenceFS(seq, f) {
    const n2 = Math.max(0, Math.floor(f));
    if (seq.length === 0) return [];
    if (seq.length === 1) return n2 === 0 ? [] : [cloneTree(seq[0])];
    const base = seq.slice(0, -1);
    const last = cloneTree(seq[seq.length - 1]);
    return [...base.map(cloneTree), ...Array.from({ length: n2 }, () => cloneTree(last))];
  }
  function removeInnerZero(t) {
    if (Array.isArray(t)) {
      if (t.length && t[t.length - 1] === 0) return t.slice(0, -1).map(cloneTree);
      return t.map(cloneTree);
    }
    return t;
  }
  function clusterRoots(a) {
    const roots = [];
    const parents = parentMap(a);
    for (let i = 0; i < a.length; i++) {
      if (parents[i] === -1) roots.push(i);
    }
    return roots;
  }
  function findBadRoot(a, cfg) {
    const n2 = a.length;
    const parents = parentMap(a);
    const lastIdx = n2 - 1;
    const chain = [];
    let cur = parents[lastIdx];
    while (cur >= 0) {
      chain.push(cur);
      cur = parents[cur];
    }
    const prevSmaller = parentIndex(a, lastIdx);
    if (cfg.version === "20240224") {
      const pMax = n2 + 4;
      for (let p = 0; p <= pMax; p++) {
        const nucP = nucleusTimes(a[lastIdx], p);
        for (let f = 1; f <= Math.max(4, n2 + 2); f++) {
          const fsTerm = auxSequenceFS(nucP, f);
          for (let q = 0; q <= n2 + 4; q++) {
            const nucQ = nucP.map((x) => cloneTree(x)).slice(0, Math.max(0, nucP.length - q));
            for (let bi = 0; bi < lastIdx; bi++) {
              const betaInners = innerArr(a[bi]);
              for (const beta of betaInners) {
                const target = innerArr(cloneTree(beta));
                const targetNuc = nucleusTimes(cloneTree(beta), q);
                if (cmpArrVal(fsTerm, targetNuc) === 0 || cmpArrVal(fsTerm, target) === 0) {
                  const foundIdx = findItemIndex(a, beta, lastIdx);
                  if (foundIdx >= 0) {
                    void nucQ;
                    return { badIdx: Math.min(foundIdx, lastIdx - 1), orderK: 2, p, q, f };
                  }
                }
              }
            }
          }
        }
        if (nucP.length === 0) break;
      }
      const cr = clusterRoots(a);
      const maxRoot = cr.length ? cr[cr.length - 1] : 0;
      const fallback2 = prevSmaller >= 0 ? prevSmaller : Math.min(maxRoot, Math.max(0, lastIdx - 1));
      return { badIdx: Math.max(0, Math.min(lastIdx - 1, fallback2)), orderK: 2, p: -1, q: 0, f: 0 };
    }
    const rootSetLike = new Set(chain);
    if (prevSmaller >= 0) rootSetLike.add(prevSmaller);
    rootSetLike.add(0);
    let bestBad = -1;
    for (let q = 0; q <= n2 + 4; q++) {
      for (let bi = 0; bi < lastIdx; bi++) {
        const cand = a[bi];
        const bInners = innerArr(cand);
        for (let f = 0; f <= Math.max(4, n2 + 2); f++) {
          const target = bInners.length ? bInners : [bi];
          const candidateE = auxSequenceFS(innerArr(cloneTree(a[lastIdx])), f);
          const targetNuc = nucleusTimes(cloneTree(cand), q + 1);
          const srcNucP = nucSequence(a[lastIdx], q + 1);
          if (cmpArrVal(srcNucP, targetNuc) === 0 || cmpArrVal(candidateE, target) === 0) {
            if (bi >= 0 && (rootSetLike.has(bi) || cmpVal(cand, a[lastIdx]) < 0)) {
              bestBad = bi;
              return { badIdx: Math.min(bestBad, lastIdx - 1), orderK: 2, p: q, q, f };
            }
          }
        }
        if (bInners.length === 0) continue;
      }
    }
    const fallback = prevSmaller >= 0 ? prevSmaller : chain.length ? chain[chain.length - 1] : Math.max(0, lastIdx - 1);
    return { badIdx: Math.max(0, Math.min(lastIdx - 1, fallback)), orderK: 2, p: -1, q: 0, f: 0 };
  }
  function nucSequence(item, times) {
    return nucleusTimes(item, times);
  }
  function findItemIndex(list, target, before) {
    for (let i = before - 1; i >= 0; i--) {
      if (cmpVal(list[i], target) === 0) return i;
    }
    for (let i = 0; i < before; i++) {
      const item = list[i];
      if (Array.isArray(item)) {
        const nested = findItemIndex(item, target, item.length);
        if (nested >= 0) return i;
      }
    }
    return -1;
  }
  function maxDepth(t) {
    if (!Array.isArray(t)) return 0;
    if (t.length === 0) return 1;
    return 1 + Math.max(...t.map(maxDepth));
  }
  function collectAtLayerDepth(seq, depth) {
    if (depth === 0) return seq;
    const out = [];
    for (const x of seq) {
      if (Array.isArray(x)) out.push(...collectAtLayerDepth(x, depth - 1));
    }
    return out;
  }
  function takeLayerSubsequence(seq, k, cfg, stayIndices) {
    const containers = collectAtLayerDepth(seq, Math.max(0, k - 1)).filter(Array.isArray);
    if (containers.length === 0) return seq.length ? seq.slice(0, -1).map(cloneTree) : [];
    let minInner;
    for (const c of containers) {
      const start = c.length > 1 ? 1 : 0;
      for (let j = start; j < c.length; j++) {
        if (minInner === void 0 || cmpVal(c[j], minInner) < 0) minInner = c[j];
      }
    }
    if (minInner === void 0) minInner = 0;
    const out = [];
    for (const c of containers) {
      if (c.length === 0) continue;
      let startIdx = -1;
      for (let j = c.length - 1; j >= 0; j--) {
        if (cmpVal(c[j], minInner) === 0) {
          startIdx = j;
          break;
        }
      }
      if (startIdx < 0) {
        for (let j = c.length - 1; j >= 0; j--) {
          if (cmpVal(c[j], c[0]) === 0) {
            startIdx = j;
            break;
          }
        }
      }
      if (startIdx < 0) startIdx = c.length - 1;
      const kept = c.slice(startIdx);
      const deletedIdx = startIdx - 1;
      if (k >= 2 && deletedIdx >= 0 && cmpVal(c[deletedIdx], c[c.length - 1]) === 0) {
        if (!(cfg.version === "20240228" && stayIndices && stayIndices.size > 0 && [...stayIndices].some((si) => cmpVal(c[deletedIdx], seq[Math.min(si, seq.length - 1)]) === 0))) {
          continue;
        }
      }
      for (const x of kept) out.push(cloneTree(x));
    }
    return out.length ? out : seq.slice(0, Math.max(1, seq.length - 1)).map(cloneTree);
  }
  function predecessorFn(e) {
    if (e === "Limit" || e.length === 0) return [];
    if (isNumericSequence(e)) return e.slice(0, -1).map(cloneTree);
    const last = e[e.length - 1];
    if (Array.isArray(last) && last.length > 0 && last[last.length - 1] === 0) {
      return [...e.slice(0, -1).map(cloneTree), removeInnerZero(last)];
    }
    return e.slice(0, -1).map(cloneTree);
  }
  function expandRowItems(items, index) {
    const L = items.length - 1;
    if (L < 0) return [];
    const M = items[L];
    const inL = innerArr(M);
    const P = items.slice(0, L).map(cloneTree);
    const isOneItem = (t) => {
      if (typeof t === "number") return t === 1 || t === 0;
      return t.length === 0 || t.length === 1 && isOneItem(t[0]);
    };
    if (Array.isArray(M) && inL.length > 0) {
      let p = inL.length - 1;
      while (p >= 0 && isOneItem(inL[p])) p--;
      if (p >= 0 && p < inL.length - 1) {
        const head = inL.slice(0, p).map(cloneTree);
        const c = inL[p];
        const cp = Array.isArray(c) ? innerArr(c).slice(0, -1) : Math.max(0, c - 1);
        const u = [...head];
        for (let k = 0; k < index + 1; k++) u.push(cloneTree(cp));
        return [...P, u];
      }
    }
    const unitLastInners = inL.length > 1 ? inL.slice(0, -1) : inL.slice();
    const unitLast = unitLastInners.map(cloneTree);
    const out = P.map(cloneTree);
    for (let w = 0; w < index; w++) out.push(cloneTree(unitLast));
    return out;
  }
  function liftRowBack(allRows, fromRow, rowResult) {
    let cur = rowResult;
    for (let r = fromRow; r >= 1; r--) {
      const prev = allRows[r - 1];
      const curRow = allRows[r];
      if (prev.length === 0) return cur;
      const cut = Math.max(1, Math.min(prev.length - 1, Math.max(1, prev.length - (curRow.length - cur.length))));
      const out = prev.slice(0, cut).map(cloneTree);
      for (const item of cur) out.push(cloneTree(item));
      cur = out;
    }
    return cur;
  }
  function expandLimit(e, n2, cfg) {
    const len = e.length;
    if (len < 2) return expandRowItems(e, n2);
    const br = findBadRoot(e, cfg);
    const maxRows = Math.max(2, maxDepth(e) + 2);
    const rows = [e.map(cloneTree)];
    const chosenK = Math.max(2, br.orderK || 2);
    let foundRow = 0;
    for (let r = 1; r < maxRows; r++) {
      const prev = rows[r - 1];
      if (prev.length < 3) break;
      const next = takeLayerSubsequence(prev, chosenK, cfg);
      if (next.length < 2 || next.length >= prev.length) break;
      rows.push(next);
      foundRow = r;
      break;
    }
    const rowItems = rows[foundRow];
    const resRow = expandRowItems(rowItems, n2);
    return foundRow > 0 ? liftRowBack(rows.slice(0, foundRow + 1), foundRow, resRow) : resRow;
  }
  var structuralOkCache = /* @__PURE__ */ new Map();
  function treeSerList(xs) {
    return "(" + xs.map(treeSer).join(",") + ")";
  }
  function createFOSnnEngine(cfg) {
    const infinityFS = (n2) => {
      const k = Math.max(0, Math.floor(n2)) + 1;
      return Array.from({ length: k }, (_, i) => i);
    };
    const FS = (e, index) => {
      const idx = Math.max(0, Math.floor(index));
      if (e === "Limit") return infinityFS(idx);
      if (e.length === 0) return [];
      const V = ordOfListFOS(e);
      if (!V.isLimit()) return predecessorFn(e);
      const exactTerm = (k) => {
        const vt = treeOfOrdLike(fsOrdinal(V, k));
        if (Array.isArray(vt)) return vt;
        return vt === 0 ? [] : [vt];
      };
      const key = treeSerList(e) + ":" + cfg.version;
      const valOf = (xs) => xs.length === 0 ? ON.zero() : ordOfListFOS(xs);
      let useS = structuralOkCache.get(key);
      if (useS === void 0) {
        useS = true;
        let prevO = null;
        for (let k = 0; k < 5; k++) {
          const ck = expandLimit(e, k, cfg);
          const v = valOf(ck);
          if (cmpON(v, V) >= 0 || prevO && cmpON(v, prevO) <= 0) {
            useS = false;
            break;
          }
          prevO = v;
        }
        if (structuralOkCache.size > 2e4) structuralOkCache.clear();
        structuralOkCache.set(key, useS);
      }
      if (useS) {
        const c0 = expandLimit(e, idx, cfg);
        if (cmpON(valOf(c0), V) < 0) return c0;
      }
      return exactTerm(idx);
    };
    const FS_equiv = {
      "\u57FA\u672C\u5217\u4E0B\u6807n\u4ECE1\u8D77": (e, index) => e === "Limit" ? infinityFS(index + 1) : FS(e, index + 1),
      "\u9996\u9879\u53D6\u524D\u7EE7\u5757": (e, index) => e === "Limit" ? infinityFS(index) : index === 0 ? predecessorFn(e) : FS(e, index - 1)
    };
    return {
      id: cfg.version === "20240224" ? "fosnn-20240224" : "fosnn-20240228",
      name: cfg.name,
      simple_name: cfg.simple_name,
      display: (e) => displayRoot(e, "()"),
      display_equiv: (e) => e === "Limit" ? "\u03C9" : `\u047A\u5F62\u5F0F ${displayRoot(e, "()")}`,
      from_display: (s) => {
        const t = s.trim().replace(/^Ѻ形式\s*/, "");
        if (/^\d+$/.test(t)) {
          const k = Number(t);
          return k === 0 ? [] : Array.from({ length: k }, (_, i) => i);
        }
        const root = parseFosRoot(t, { enablePrime: true, primeBase: 0, enableOmegaO: true });
        return root === "Limit" ? "Limit" : root.map((x) => cloneTree(x));
      },
      compare: compareFOSnnStrict,
      FS_equiv,
      is_limit: (e) => e !== "Limit" && Array.isArray(e) && e.length > 0 ? ordOfListFOS(e).isLimit() : e === "Limit",
      is_infinity: (e) => e === "Limit",
      infinity_FS: infinityFS,
      FS,
      init: () => ["Limit"],
      test: ["(0,1)", "((0),(0,1))", "(0,1,(0,1))"],
      displayTree: (t) => displayTree(t)
    };
  }

  // ../ne-rewritten/src/notations/FOS/fosnn.ts
  var category_fos = {
    id: "category-fos",
    name: "FOS / bFOS / zFOS series",
    simple_name: "FOS"
  };
  var category_fosnn = {
    id: "category-fosnn",
    name: "FOSnn (FOS 2.0)",
    simple_name: "FOSnn",
    parent_id: category_fos.id
  };
  var e24 = createFOSnnEngine({
    version: "20240224",
    name: "FOSnn (20240224)",
    simple_name: "FOSnn 0224"
  });
  var e28 = createFOSnnEngine({
    version: "20240228",
    name: "FOSnn (20240228)",
    simple_name: "FOSnn 0228"
  });
  function wrapFOSnn(e, description) {
    return {
      id: e.id,
      name: e.name,
      simple_name: e.simple_name,
      category_id: category_fosnn.id,
      description,
      display: { plain: e.display, from_display: e.from_display },
      display_equiv: {
        omega: { plain: e.display_equiv, from_display: e.from_display, name: "\u047A/Limit \u7B49\u4EF7\u663E\u793A" }
      },
      is_limit: e.is_limit,
      compare: e.compare,
      FS: e.FS,
      FS_equiv: e.FS_equiv,
      init: e.init,
      debug: { infinity_FS: e.infinity_FS }
    };
  }
  var FOSnn_20240224 = wrapFOSnn(
    e24,
    "FOSnn 2024-02-24 \u7248\uFF1A\u7A7A\u5E8F\u5217=0\uFF0C(0,1,\u2026,n-1)=n\uFF0C\u652F\u6301 k' \u7B80\u5199\u3001\u53BB\u6838/\u5939\u9879/\u652F\u9879/\u9A7B\u9879\u3001\u574F\u6839 p/q/f \u641C\u7D22\u4E0E\u6807\u51C6\u57FA\u672C\u5217\u3002"
  );
  var FOSnn_20240228 = wrapFOSnn(
    e28,
    "FOSnn 2024-02-28 \u7248\uFF1A\u7236\u9879\u5B9A\u4E49\u4E3A\u5DE6\u8FB9\u6700\u53F3\u7684\u66F4\u5C0F\u9879\uFF0C\u4F7F\u7528 LCMNPC/f0 \u53BB\u6838\u3001\u975E\u6807\u51C6\u53BB\u6838\u3001\u4F59\u5217\u4E0E\u4F59\u884C\u5C55\u5F00\u89C4\u5219\u3002"
  );

  // ../../../../.doubao/agent_mode/workspace/fos_work/exp_entries/fosnn-20240228.ts
  var n = FOSnn_20240228;
  window.FOS2_NOTATIONS = window.FOS2_NOTATIONS || [];
  window.FOS2_NOTATIONS.push({
    group: "FOS \u7CFB\u5217",
    id: n.id,
    name: n.name,
    simple_name: n.simple_name,
    description: n.description,
    display: { plain: n.display.plain, from_display: n.display.from_display },
    is_limit: n.is_limit,
    compare: n.compare,
    FS: n.FS,
    FS_equiv: n.FS_equiv,
    init: n.init
  });
})();
