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
  function predExp(b) {
    if (b.isZero()) return null;
    if (b.isLimit()) return b;
    const terms = b.terms.map((t) => ({ e: t.e, c: t.c }));
    terms[terms.length - 1].c -= 1;
    return new ON(terms.filter((t) => t.c > 0));
  }
  function nextStep(acc, b) {
    const p = predExp(b);
    if (p === null) return acc;
    return addON(acc, omegaPow(p));
  }
  function ordOfList(xs, depth = 0) {
    if (xs.length === 0) return ON.zero();
    let acc = ordOfTree(xs[0], depth + 1);
    for (let i = 1; i < xs.length; i++) {
      const b = ordOfTree(xs[i], depth + 1);
      acc = nextStep(acc, b);
    }
    return acc;
  }
  function ordOfTree(t, depth = 0) {
    if (typeof t === "number") return ON.nat(Math.max(0, Math.floor(t)));
    return ordOfList(t, depth + 1);
  }
  function compareOrdTrees(a, b) {
    return cmpON(ordOfList(a), ordOfList(b));
  }
  function treeNodeCount(t) {
    if (typeof t === "number") return 1;
    let c = 1;
    for (const x of t) c += treeNodeCount(x);
    return c;
  }
  function treeKey(t) {
    if (typeof t === "number") return String(t);
    return "(" + t.map(treeKey).join(",") + ")";
  }
  function compareOrdItemsStrict(a, b) {
    const c = cmpON(ordOfTree(a), ordOfTree(b));
    if (c !== 0) return c;
    const na = treeNodeCount(a);
    const nb = treeNodeCount(b);
    if (na !== nb) return na > nb ? 1 : -1;
    const ka = treeKey(a);
    const kb = treeKey(b);
    return ka < kb ? 1 : ka > kb ? -1 : 0;
  }
  function compareOrdTreesStrict(a, b) {
    return compareOrdItemsStrict(a, b);
  }

  // ../ne-rewritten/src/notations/FOS/fos_subseq.ts
  var idCounter = 1;
  function nextItemId() {
    return idCounter++;
  }
  function compareFosTree(a, b, base = 1) {
    return compareOrdItemsStrict(a, b);
  }
  function compareFosArray(a, b, base = 1) {
    return compareOrdTreesStrict(a, b);
  }
  function innerArrFos(t, leafBase = 1) {
    if (Array.isArray(t)) return t.map(cloneTree);
    if (leafBase === 0) {
      if (t < 0) return [];
      return Array.from({ length: t + 1 }, (_, i) => i);
    }
    if (t <= 0) return [];
    return Array.from({ length: t }, () => 1);
  }
  function seqFromInners(inners) {
    return inners.map(cloneTree);
  }
  function collapseNaturals(t, leafBase = 1) {
    if (typeof t === "number") return t;
    const ch = t.map((x) => collapseNaturals(x, leafBase));
    if (leafBase === 1) {
      if (ch.length === 0) return 0;
      if (ch.every((x) => x === 1)) return ch.length;
      return ch;
    }
    if (ch.length === 0) return 0;
    if (ch.every((x, i) => x === i)) return ch.length - 1;
    return ch;
  }
  function isNatTree(t, base = 1) {
    return typeof collapseNaturals(t, base) === "number";
  }
  function itemOrderFos(t, base = 1) {
    if (isNatTree(t, base)) return 1;
    const inners = innerArrFos(t, base);
    if (inners.length === 0) return 1;
    let m = 1;
    for (const x of inners) m = Math.max(m, itemOrderFos(x, base));
    return m + 1;
  }
  function lastInnerOf(t, leafBase = 1) {
    const inners = innerArrFos(t, leafBase);
    return inners.length ? cloneTree(inners[inners.length - 1]) : t;
  }
  function firstInnerOf(t, leafBase = 1) {
    const inners = innerArrFos(t, leafBase);
    return inners.length ? cloneTree(inners[0]) : t;
  }
  function lastInnerChainFos(t, steps, base = 1) {
    let cur = cloneTree(t);
    for (let i = 0; i < steps; i++) cur = lastInnerOf(cur, base);
    return cur;
  }
  function parentInInnerList(inners, i, base = 1) {
    for (let j = i - 1; j >= 0; j--) {
      if (compareFosArray(innerArrFos(inners[j], base), innerArrFos(inners[i], base), base) < 0 || compareFosTree(inners[j], inners[i], base) < 0) {
        return j;
      }
    }
    return -1;
  }
  function ancestorsOf(parents, node) {
    const out = [];
    let cur = node >= 0 && node < parents.length ? parents[node] : -1;
    let guard = 0;
    while (cur >= 0 && guard++ <= parents.length) {
      out.push(cur);
      cur = parents[cur];
    }
    return out;
  }
  function computeRowParents(items, srcIdx, prev, base, colLabels) {
    const out = [];
    for (let i = 0; i < items.length; i++) {
      let found = -1;
      for (let j = i - 1; j >= 0; j--) {
        if (compareFosTree(items[j], items[i], base) >= 0) continue;
        if (!prev) {
          found = j;
          break;
        }
        const colSelf = srcIdx[i];
        const colCand = srcIdx[j];
        if (colSelf === void 0 || colCand === void 0) continue;
        const ancCols = new Set(ancestorsOf(prev.parents, colSelf));
        ancCols.add(colSelf);
        const sameColByLabel = labelsEqual(colLabels[j], colLabels[i]) || prev.colLabels[colCand] !== void 0 && labelsEqual(prev.colLabels[colCand], prev.colLabels[colSelf]);
        if (ancCols.has(colCand) || sameColByLabel || prev.parents[colSelf] === colCand) {
          found = j;
          break;
        }
      }
      out.push(found);
    }
    return out;
  }
  function labelsEqual(a, b) {
    const n2 = Math.max(a.length, b.length);
    for (let i = 0; i < n2; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return false;
    return true;
  }
  function makeRootRow(items, base = 1, seqOrder = 1) {
    const cloned = items.map(cloneTree);
    const parents = cloned.map((_, i) => {
      for (let j = i - 1; j >= 0; j--) {
        if (compareFosTree(cloned[j], cloned[i], base) < 0) return j;
      }
      return -1;
    });
    return {
      items: cloned,
      ids: cloned.map(() => nextItemId()),
      parents,
      rightLeg: cloned.map((_, i) => i),
      leftLeg: parents.slice(),
      remainders: /* @__PURE__ */ new Set(),
      colLabels: cloned.map((_, i) => {
        const c = Array.from({ length: Math.max(1, seqOrder) }, () => 0);
        c[0] = i + 1;
        return c;
      }),
      srcIdx: cloned.map((_, i) => i),
      remKinds: cloned.map(() => ["none"])
    };
  }
  function fosSuccessor(item, orderStep, leafBase = 1, variant = "729") {
    const base = leafBase === 0 ? 0 : 1;
    if (orderStep <= 0) return cloneTree(item);
    if (orderStep === 1) {
      const inners = innerArrFos(item, base);
      const unit = base === 1 ? 1 : inners.length ? Number(inners[inners.length - 1]) + 1 || 1 : 1;
      if (typeof item === "number") return base === 1 ? item + 1 : item + 1;
      if (inners.length === 0) return base === 1 ? [1] : [0, 1];
      const lastNum = collapseNaturals(lastInnerOf(item, base), base);
      const addEnd = typeof lastNum === "number" ? base === 1 ? 1 : lastNum + 1 : base === 1 ? 1 : 0;
      void unit;
      return seqFromInners([...inners.map(cloneTree), addEnd]);
    }
    if (variant === "812") {
      const target = leftmostOrderItem(item, orderStep - 1, base);
      const added2 = fosSuccessor(target, orderStep - 1, base, variant);
      return seqFromInners([...innerArrFos(item, base), added2]);
    }
    const fi = firstInnerOf(item, base);
    const added = fosSuccessor(fi, orderStep - 1, base, variant);
    return seqFromInners([...innerArrFos(item, base), added]);
  }
  function leftmostOrderItem(t, k, base) {
    const inners = innerArrFos(t, base);
    for (const x of inners) {
      if (itemOrderFos(x, base) === k) return x;
    }
    for (const x of inners) {
      if (Array.isArray(x)) {
        const r = leftmostOrderItem(x, k, base);
        if (itemOrderFos(r, base) === k) return r;
      }
    }
    return inners.length ? inners[0] : t;
  }
  function splitToUnits(items, k, base = 1, srcIdx) {
    const out = [];
    const walk = (t, pIdx) => {
      if (itemOrderFos(t, base) > k && Array.isArray(t) && t.length > 0) {
        for (const ch of t) walk(ch, pIdx);
        return;
      }
      const inners = innerArrFos(t, base);
      out.push({ inners, val: seqFromInners(inners), prevIdx: pIdx, origInnerIdx: inners.map((_, i) => i) });
    };
    items.forEach((t, i) => walk(t, srcIdx ? srcIdx[i] : i));
    return out;
  }
  function findPS(containers, base = 1) {
    let best;
    for (const c of containers) {
      for (let j = 1; j < c.length; j++) {
        if (best === void 0 || compareFosTree(c[j], best, base) < 0) best = c[j];
      }
    }
    return best === void 0 ? void 0 : cloneTree(best);
  }
  function findPS910(units, rowDepth, psExcludeFirstAtZero = false, base = 1) {
    let best;
    for (const u of units) {
      const start = rowDepth !== 0 || psExcludeFirstAtZero ? 1 : 0;
      for (let j = start; j < u.inners.length; j++) {
        if (best === void 0 || compareFosTree(u.inners[j], best, base) < 0) best = u.inners[j];
      }
    }
    return best === void 0 ? void 0 : cloneTree(best);
  }
  function isRemOf(row, idx) {
    return row.remainders.has(idx);
  }
  function preSubInfo(prev, k, rowDepth, base, variant, psExcludeFirstAtZero = false) {
    const keptItems = [];
    const keptSrc = [];
    for (let i = 0; i < prev.items.length; i++) {
      if (isRemOf(prev, i)) continue;
      keptItems.push(prev.items[i]);
      keptSrc.push(prev.srcIdx[i] ?? i);
    }
    const units = splitToUnits(keptItems, k, base, keptSrc);
    const is910 = variant === "910" || variant === "911";
    const ps = is910 ? findPS910(units, rowDepth, psExcludeFirstAtZero, base) : findPS(units.map((u) => u.inners), base);
    const lastUnitIdx = units.length - 1;
    let preIdxInLastUnit = -1;
    if (lastUnitIdx >= 0 && ps !== void 0) {
      const inners = units[lastUnitIdx].inners;
      for (let j = inners.length - 1; j >= 0; j--) {
        if (compareFosTree(inners[j], ps, base) === 0) {
          preIdxInLastUnit = j;
          break;
        }
      }
    }
    return { units, ps, lastUnitIdx, preIdx: preIdxInLastUnit, preIdxInLastUnit };
  }
  function canTakeSubK(prev, k, rowDepth, base, variant, psExcludeFirstAtZero = false) {
    const info = preSubInfo(prev, k, rowDepth, base, variant, psExcludeFirstAtZero);
    if (info.units.length === 0) return false;
    if (variant === "812") {
      if (info.ps === void 0) return true;
      const lastIn = info.units[info.lastUnitIdx].inners;
      return !(info.preIdxInLastUnit === lastIn.length - 1 && info.preIdxInLastUnit >= 0);
    }
    return info.lastUnitIdx >= 0 && info.lastUnitIdx < info.units.length - 1;
  }
  function subsequenceRow(prev, opts) {
    const k = opts.k;
    const base = opts.leafBase ?? 1;
    const rowDepth = opts.rowDepth ?? 1;
    const variant = opts.variant ?? "812";
    const is910 = variant === "910" || variant === "911";
    const ignoreRemOfLevel = prev.remainders;
    const keptItems = [];
    const keptSrc = [];
    for (let i = 0; i < prev.items.length; i++) {
      if (ignoreRemOfLevel.has(i)) continue;
      keptItems.push(prev.items[i]);
      keptSrc.push(prev.srcIdx[i] ?? i);
    }
    const units = splitToUnits(keptItems, k, base, keptSrc);
    const ps = is910 ? findPS910(units, rowDepth, opts.psExcludeFirstAtZero ?? false, base) : findPS(units.map((u) => u.inners), base);
    const outItems = [];
    const rightLeg = [];
    const srcIdx = [];
    const colLabels = [];
    const ids = [];
    const keptStartIndices = [];
    const vLen = Math.max(1, opts.seqOrder ?? 1);
    for (let ui = 0; ui < units.length; ui++) {
      const u = units[ui];
      if (u.inners.length === 0) continue;
      let startIdx = -1;
      if (ps !== void 0) {
        if (is910) {
          for (let j = u.inners.length - 1; j >= 0; j--) {
            if (compareFosTree(u.inners[j], ps, base) === 0) {
              startIdx = j;
              break;
            }
          }
          if (startIdx < 0) {
            const inParents = u.inners.map((_, j) => parentInInnerList(u.inners, j, base));
            const chain = [];
            let cur = u.inners.length - 1;
            while (cur >= 0) {
              chain.push(cur);
              cur = inParents[cur];
            }
            const leftMostGt = chain.filter((idx) => compareFosTree(u.inners[idx], ps, base) > 0).pop();
            startIdx = leftMostGt !== void 0 ? leftMostGt : u.inners.length - 1;
          }
        } else {
          for (let j = u.inners.length - 1; j >= 0; j--) {
            if (compareFosTree(u.inners[j], ps, base) === 0) {
              startIdx = j;
              break;
            }
          }
        }
      }
      if (startIdx < 0) {
        for (let j = u.inners.length - 1; j >= 0; j--) {
          if (compareFosTree(u.inners[j], u.inners[0], base) === 0) {
            startIdx = j;
            break;
          }
        }
      }
      if (startIdx < 0) startIdx = 0;
      keptStartIndices.push(startIdx);
      const kept = u.inners.slice(startIdx).map(cloneTree);
      if (kept.length === 0) continue;
      outItems.push(seqFromInners(kept));
      const rIdx = Math.min(prev.items.length - 1, Math.max(0, u.prevIdx));
      rightLeg.push(rIdx);
      srcIdx.push(u.prevIdx);
      const baseCol = prev.colLabels[rIdx] ? prev.colLabels[rIdx].slice() : [rIdx + 1, ...Array(Math.max(0, vLen - 1)).fill(0)];
      const zPos = baseCol.indexOf(0);
      if (zPos >= 0) baseCol[zPos] = startIdx + 1;
      colLabels.push(baseCol);
      ids.push(nextItemId());
    }
    const leftLeg = rightLeg.map((r) => r >= 0 && prev.parents[r] !== void 0 ? prev.parents[r] : -1);
    const parents = computeRowParents(outItems, srcIdx, prev, base, colLabels);
    for (let i = 0; i < outItems.length; i++) {
      if (parents[i] < 0) {
        for (let j = i - 1; j >= 0; j--) {
          if (compareFosArray(innerArrFos(outItems[j], base), innerArrFos(outItems[i], base), base) < 0 || compareFosTree(outItems[j], outItems[i], base) < 0) {
            parents[i] = j;
            break;
          }
        }
      }
    }
    const lastIdx = ps !== void 0 ? units.length - 1 : 0;
    void lastIdx;
    let preLastIdx = 0;
    if (ps !== void 0 && units.length) {
      const inL = units[units.length - 1].inners;
      for (let j = inL.length - 1; j >= 0; j--) if (compareFosTree(inL[j], ps, base) === 0) {
        preLastIdx = j;
        break;
      }
    }
    const newRow = {
      items: outItems,
      ids,
      parents,
      rightLeg,
      leftLeg,
      remainders: /* @__PURE__ */ new Set(),
      colLabels,
      srcIdx,
      remKinds: outItems.map(() => ["none"]),
      psInfo: { ps: ps ?? 1, lastIdx: preLastIdx, outerLen: prev.items.length }
    };
    for (let i = 0; i < newRow.items.length; i++) {
      if (keptStartIndices.length === 0) break;
      const origPrevIdx = findOrigPrevIndex(prev, newRow.srcIdx[i]);
      if (origPrevIdx >= 0 && prev.remainders.has(origPrevIdx)) newRow.remainders.add(i);
    }
    return newRow;
  }
  function findOrigPrevIndex(prev, src) {
    for (let i = 0; i < prev.srcIdx.length; i++) if (prev.srcIdx[i] === src) return i;
    return src < prev.items.length ? src : -1;
  }
  function kthSubseqItems(items, k, base = 1, variant = "812") {
    if (items.length === 0) return [];
    const fakeRow = makeRootRow(items, base, Math.max(1, k));
    const next = subsequenceRow(fakeRow, { k: Math.max(1, k), rowDepth: 1, leafBase: base, variant, seqOrder: Math.max(1, k) });
    return next.items.map(cloneTree);
  }
  function inRootSet(item, rootSet, leafBase = 1) {
    const inner = innerArrFos(item, leafBase);
    for (const r of rootSet) {
      if (compareFosArray(inner, r, leafBase) === 0) return true;
    }
    return false;
  }
  function overlapAddSame(a, b, order = 1, version = "812", subOrder, base = 1) {
    if (a.length === 0) return b.map(cloneTree);
    let ov = 0;
    const maxOv = Math.min(a.length, b.length);
    for (let x = maxOv; x >= 1; x--) {
      let ok = true;
      for (let j = 0; j < x; j++) {
        if (compareFosTree(a[a.length - x + j], b[j], base) !== 0) {
          ok = false;
          break;
        }
      }
      if (ok) {
        ov = x;
        break;
      }
    }
    if (version === "911") {
      return [...a.map(cloneTree), ...b.map(cloneTree)];
    }
    const bTail = b.slice(ov);
    const bOrder = order;
    const sK = subOrder ?? Math.max(1, bOrder - 1);
    const tailSub = kthSubseqItems(bTail, Math.max(1, sK), base, version);
    const fullSub = kthSubseqItems(b, Math.max(1, sK), base, version);
    const useTail = bTail.length > 0 && compareFosArray(tailSub, fullSub, base) > 0;
    return [...a.map(cloneTree), ...(useTail ? bTail : b).map(cloneTree)];
  }
  function overlapAddDiff(a, b, level, version = "812", base = 1, subOrder) {
    const k = Math.max(1, level);
    const toKItems = (seq) => {
      const out = [];
      const walk = (t) => {
        if (itemOrderFos(t, base) > k && Array.isArray(t) && t.length) {
          for (const ch of t) walk(ch);
        } else {
          out.push(seqFromInners(innerArrFos(t, base)));
        }
      };
      seq.forEach(walk);
      return out;
    };
    const seqA = toKItems(a);
    const seqB = toKItems(b);
    if (seqB.length === 0) return a.map(cloneTree);
    if (seqA.length === 0) return b.map(cloneTree);
    const parentB = seqB.map((x, j) => {
      for (let p = j - 1; p >= 0; p--) {
        if (compareFosTree(seqB[p], x, base) < 0) return p;
      }
      return -1;
    });
    const combine = (remA) => {
      if (remA.length === 0) return seqB.map(cloneTree);
      const C = [];
      for (let j = 0; j < seqB.length; j++) {
        const bIn = innerArrFos(seqB[j], base);
        let aSideIn;
        if (j === 0) {
          aSideIn = innerArrFos(remA[remA.length - 1], base);
        } else {
          const pb = parentB[j];
          const srcParentItem = pb >= 0 ? C[pb] : remA[remA.length - 1];
          aSideIn = innerArrFos(srcParentItem, base);
        }
        const combIn = version === "911" && j === 0 ? overlapAddDiffInner911(remA, seqB[j], k, base) : overlapAddSame(aSideIn, bIn, k, version, subOrder, base);
        C.push(seqFromInners(combIn));
      }
      return [...remA.map(cloneTree), ...C.map(cloneTree)];
    };
    for (let cut = seqA.length; cut >= 1; cut--) {
      const remA = seqA.slice(0, seqA.length - cut);
      const deleted = seqA.slice(seqA.length - cut);
      const full = combine(remA);
      const tail = full.slice(remA.length);
      if (cut >= seqA.length) return seqB.map(cloneTree);
      if (tail.length > deleted.length) {
        let matchPrefix = true;
        for (let i = 0; i < deleted.length; i++) {
          if (compareFosTree(tail[i], deleted[i], base) !== 0) {
            matchPrefix = false;
            break;
          }
        }
        if (matchPrefix) return full;
        let p = 0;
        for (const t of tail) {
          if (p < deleted.length && compareFosTree(t, deleted[p], base) === 0) p++;
        }
        if (p === deleted.length) return full;
      }
    }
    return combine(seqA);
  }
  function overlapAddDiffInner911(remA, b0, k, base) {
    const lastIn = innerArrFos(remA[remA.length - 1], base);
    return overlapAddSame(lastIn, innerArrFos(b0, base), k, "812", void 0, base);
  }

  // ../ne-rewritten/src/notations/FOS/fos_engine.ts
  var DEFAULT_INTERP = {
    extraBlocks: 0,
    missingThirdOrderFrom: "second",
    lastInnerOneDirectExpand: false,
    succOrderSource: "root",
    psExcludeFirstAtZero: false,
    overlapSubOrder: "orderMinus1",
    keepUnchangedPositions: false
  };
  function resolveInterp(cfg, interp) {
    return {
      ...DEFAULT_INTERP,
      lastInnerOneDirectExpand: cfg.variant === "812",
      ...interp
    };
  }
  function baseOf(cfg) {
    return cfg.leafBase === 0 ? 0 : 1;
  }
  function innerCount(t, base) {
    return innerArrFos(t, base).length;
  }
  function isOneTree(t, base) {
    return compareFosTree(t, 1, base) === 0;
  }
  function stepsLastInnerToOne(t, base) {
    if (isOneTree(t, base)) return 0;
    let cur = cloneTree(t);
    let steps = 0;
    const seen = /* @__PURE__ */ new Set();
    while (!isOneTree(cur, base)) {
      const key = JSON.stringify(cur);
      if (seen.has(key)) return steps;
      seen.add(key);
      const inners = innerArrFos(cur, base);
      if (inners.length === 0) return steps;
      cur = inners[inners.length - 1];
      steps++;
      if (typeof cur === "number" && cur === 1) return steps;
    }
    return steps;
  }
  function computeOrderZFos(root, base) {
    if (root.length === 1 && compareFosTree(root[0], 0, base) === 0) return 0;
    let bestPos = null;
    const walk = (arr, path) => {
      for (let i = arr.length - 1; i >= 0; i--) {
        const x = arr[i];
        const nat = collapseNaturals(x, base);
        if (nat === 1) {
          const cand = path.concat([i]);
          if (!bestPos || cand.length > bestPos.length) bestPos = cand;
        }
        if (Array.isArray(x) && nat === null) walk(x, path.concat([i]));
      }
    };
    walk(root, []);
    if (!bestPos) return 1;
    return bestPos.length + 2;
  }
  function computeSequenceOrder(root, cfg, interp) {
    if (root.length === 0) return 0;
    const base = baseOf(cfg);
    const it = resolveInterp(cfg, interp);
    if (isOneTree(seqFromInners(root), base) || root.length === 1 && isOneTree(root[0], base)) {
      if (root.length === 0 || root.length === 1 && (compareFosTree(root[0], 0, base) === 0 || isOneTree(root[0], base))) return 0;
    }
    if (root.length === 1 && (root[0] === 0 || root[0] === 1)) return 0;
    if (cfg.variant === "zfos") return computeOrderZFos(root, base);
    const third = cfg.variant === "729" || cfg.variant === "729cut" ? root[2] !== void 0 ? root[2] : it.missingThirdOrderFrom === "last" ? root[root.length - 1] : root[1] : root[1];
    if (third === void 0) return 0;
    const steps = stepsLastInnerToOne(third, base);
    return Math.max(1, steps);
  }
  function isLimitTreeExpr(e, cfg) {
    if (e === "Limit") return true;
    if (e === null || e === void 0 || !Array.isArray(e)) return false;
    if (e.length === 0) return false;
    return canExpandDocument(e, cfg, void 0).ok;
  }
  function predecessorTreeExpr(e, cfg) {
    if (e === "Limit" || e === null || e === void 0 || e.length === 0) return [];
    const base = cfg && cfg.leafBase === 0 ? 0 : 1;
    const last = e[e.length - 1];
    const inners = innerArrFos(last, base);
    if (isOneTree(last, base)) return e.slice(0, -1).map(cloneTree);
    if (inners.length === 0) return e.slice(0, -1).map(cloneTree);
    return e.slice(0, -1).map(cloneTree);
  }
  function limitSeriesTerm(variant, index) {
    const k = Math.max(0, Math.floor(index));
    if (variant === "zfos") {
      let cur2 = [0, 1, 2];
      for (let i = 1; i <= k; i++) {
        cur2 = [0, [0, cloneTree(cur2[1])], cloneTree(cur2)];
      }
      return cur2;
    }
    let cur = [1, 2];
    for (let i = 1; i <= k; i++) cur = [1, cloneTree(cur)];
    return cur;
  }
  function rowInners(row, i, base) {
    return innerArrFos(row.items[i], base);
  }
  var innerRemMap = /* @__PURE__ */ new WeakMap();
  function keyIR(i, j) {
    return i + ":" + j;
  }
  function buildStrippedView(row, base, seqOrder, extraIgnore) {
    void seqOrder;
    const remSet = innerRemMap.get(row);
    const items = [];
    const origPos = [];
    const origInnerPos = [];
    const rightLeg = [];
    const leftLeg = [];
    const colLabels = [];
    const srcIdx = [];
    const ids = [];
    const remKinds = [];
    const oldToNew = new Array(row.items.length).fill(-1);
    for (let i = 0; i < row.items.length; i++) {
      const innersAll = rowInners(row, i, base);
      const kept = [];
      const keptOrigJ = [];
      for (let j = 0; j < innersAll.length; j++) {
        const k = keyIR(i, j);
        if (remSet && remSet.has(k)) continue;
        if (extraIgnore && extraIgnore.has(k)) continue;
        kept.push(innersAll[j]);
        keptOrigJ.push(j);
      }
      let val;
      if (typeof row.items[i] === "number" && keptOrigJ.length === innersAll.length) val = cloneTree(row.items[i]);
      else val = seqFromInners(kept);
      oldToNew[i] = items.length;
      items.push(val);
      origPos.push(i);
      origInnerPos.push(keptOrigJ);
      rightLeg.push(row.rightLeg[i] ?? -1);
      leftLeg.push(row.leftLeg[i] ?? -1);
      srcIdx.push(row.srcIdx[i] ?? i);
      colLabels.push(row.colLabels[i] ? row.colLabels[i].slice() : [i + 1]);
      ids.push(row.ids[i]);
      remKinds.push(["none"]);
    }
    const parents = items.map((_, ni) => {
      const oi = origPos[ni];
      const p = row.parents[oi];
      return p !== void 0 && p >= 0 ? oldToNew[p] ?? -1 : -1;
    });
    const view = { items, ids, parents, rightLeg, leftLeg, remainders: /* @__PURE__ */ new Set(), colLabels, srcIdx, remKinds };
    return { view, origPos, origInnerPos };
  }
  function setInnerRem(row, i, j, on = true) {
    let s = innerRemMap.get(row);
    if (!s) {
      s = /* @__PURE__ */ new Set();
      innerRemMap.set(row, s);
    }
    if (on) s.add(keyIR(i, j));
    else s.delete(keyIR(i, j));
  }
  function markChainRemainders(row, base, variant) {
    const L = row.items.length - 1;
    if (L < 1) return;
    const chain = [L, ...ancestorsOf(row.parents, L)];
    const chainSet = new Set(chain);
    const is910 = variant === "910" || variant === "911";
    const inLen = (i) => innerCount(row.items[i], base);
    if (!is910) {
      for (const idx of chain) {
        if (idx === L) continue;
        const p = row.parents[idx];
        if (p < 0) continue;
        const pInLen = inLen(p);
        const innersLen = inLen(idx);
        const minL = basicRootInfo(row.items[idx], base, variant).minRootLen;
        const chainChild = chain.filter((c) => c < idx && row.parents[c] === idx);
        const cond3 = chainChild.some((c) => basicRootInfo(row.items[c], base, variant).minRootLen >= innersLen);
        if (!cond3) continue;
        for (let j = 0; j < Math.min(minL, innersLen); j++) {
          if (j >= pInLen) setInnerRem(row, idx, j, true);
        }
      }
      for (let pass = 0; pass < row.items.length; pass++) {
        let changed = false;
        for (let i = 0; i < L; i++) {
          const p = row.parents[i];
          if (p < 0) continue;
          for (let j = 0; j < inLen(i); j++) {
            const remSet = innerRemMap.get(row);
            if (remSet && remSet.has(keyIR(p, j)) && !remSet.has(keyIR(i, j))) {
              setInnerRem(row, i, j, true);
              changed = true;
            }
          }
        }
        if (!changed) break;
      }
      return;
    }
    for (const idx of chain) {
      if (idx === L) continue;
      const p = row.parents[idx];
      if (p < 0) continue;
      const pInLen = inLen(p);
      const bRoot = basicRootInfo(row.items[idx], base, variant).rootOrigin;
      const idxInLen = inLen(idx);
      const children = row.items.map((_, i) => i).filter((i) => row.parents[i] === idx);
      for (let c = 0; c < idxInLen; c++) {
        if (c > bRoot) continue;
        if (c < pInLen) continue;
        const cond3 = children.some((ch) => {
          for (let q = idxInLen; q < inLen(ch); q++) {
            const qParentInCh = parentInInnerList(innerArrFos(row.items[ch], base), q, base);
            if (qParentInCh >= 0 && qParentInCh === c) return true;
          }
          return false;
        });
        if (cond3) setInnerRem(row, idx, c, true);
      }
    }
    for (let pass = 0; pass < row.items.length; pass++) {
      let changed = false;
      for (let i = 0; i < L; i++) {
        const p = row.parents[i];
        if (p < 0) continue;
        for (let j = 0; j < inLen(i); j++) {
          const remSet = innerRemMap.get(row);
          if (remSet && remSet.has(keyIR(p, j)) && !remSet.has(keyIR(i, j))) {
            setInnerRem(row, i, j, true);
            changed = true;
          }
        }
      }
      if (!changed) break;
    }
    void chainSet;
  }
  function basicRootInfo(item, base, variant) {
    const inners = innerArrFos(item, base);
    if (inners.length <= 1) {
      return { minRootLen: 0, basicIdx: -1, innerBadIdx: inners.length ? 0 : -1, rootOrigin: 1 };
    }
    const inParents = inners.map((_, j) => parentInInnerList(inners, j, base));
    let innerBad = inParents[inners.length - 1];
    if (innerBad < 0) innerBad = 0;
    const chain = [inners.length - 1];
    let cur = inParents[inners.length - 1];
    let guard = 0;
    while (cur >= 0 && guard++ <= inners.length) {
      chain.push(cur);
      cur = inParents[cur];
    }
    let basicIdx = -1;
    for (const idx of chain) {
      if (inParents[idx] === innerBad) {
        basicIdx = idx;
        break;
      }
    }
    if (basicIdx < 0) basicIdx = Math.min(innerBad + 1, inners.length - 1);
    void variant;
    const bPos = inners.indexOf(inners[basicIdx]);
    const bIdx = Math.max(1, bPos + 1);
    return { minRootLen: basicIdx, basicIdx, innerBadIdx: innerBad, rootOrigin: bIdx };
  }
  function rootSetForItem(item, base, variant) {
    const info = basicRootInfo(item, base, variant);
    const inners = innerArrFos(item, base);
    const set = [];
    const startLen = inners.length > 0 ? inners.length - 1 : 0;
    const target = Math.min(info.minRootLen, startLen);
    for (let len = startLen; len >= target; len--) set.push(inners.slice(0, len).map(cloneTree));
    if (set.length === 0 || set[set.length - 1].length !== info.minRootLen) {
      if (info.minRootLen <= inners.length) set.push(inners.slice(0, info.minRootLen).map(cloneTree));
    }
    return set;
  }
  function collectUnfindableInners(history, subOrders) {
    const out = [];
    for (let r = 1; r < history.length; r++) {
      if ((subOrders[r - 1] ?? 0) < 3) continue;
      const row = history[r];
      for (const t of row.items) {
        const inners = innerArrFos(t, 1);
        if (inners.length === 0) continue;
        const fi = inners[0];
        const isSecondLevel = Array.isArray(t) && t.some((x) => Array.isArray(x));
        if (isSecondLevel && !out.some((o) => compareFosTree(o, fi, 1) === 0)) out.push(cloneTree(fi));
      }
    }
    return out;
  }
  function checkFindableParentCondition(badIn, lastIn, unfindable, base) {
    const secondInnerList = [];
    for (let i = 0; i < badIn.length; i++) {
      const sub = innerArrFos(badIn[i], base);
      for (const x of sub) secondInnerList.push({ t: x, parentInnerPos: i });
    }
    if (secondInnerList.length === 0) return true;
    for (const s of secondInnerList) {
      const unfind = unfindable.some((u) => compareFosTree(u, s.t, base) === 0);
      if (unfind) continue;
      const mappedPos = s.parentInnerPos;
      const lastParentOfEnd = parentInInnerList(lastIn, lastIn.length - 1, base);
      if (mappedPos >= 0 && mappedPos < lastIn.length) {
        const posInLast = compareFosTree(lastIn[Math.min(mappedPos, lastIn.length - 1)], s.t, base) === 0 ? Math.min(mappedPos, lastIn.length - 1) : lastIn.findIndex((x) => compareFosTree(x, s.t, base) === 0);
        if (posInLast >= 0) {
          if (lastParentOfEnd === posInLast || lastParentOfEnd < 0) return true;
        }
      }
    }
    return false;
  }
  function computeSForRow(row, v, cfg, it, history, subOrders) {
    const base = baseOf(cfg);
    const variant = cfg.variant;
    const { view } = buildStrippedView(row, base, v);
    const kMax = Math.max(2, v);
    if (variant === "910" || variant === "911") {
      const lastClean = view.items.length ? view.items[view.items.length - 1] : 1;
      for (let k = 2; k <= kMax; k++) {
        const info = preSubInfo(view, k, history ? history.length - 1 : 0, base, variant, it.psExcludeFirstAtZero);
        if (info.ps === void 0) continue;
        const steps = v - k + 2;
        const rightVal = steps > 0 ? lastInnerChainFos(lastClean, steps, base) : lastClean;
        if (compareFosTree(info.ps, rightVal, base) !== 0) return { s: k };
      }
      return { s: void 0 };
    }
    const rowDepth = history ? history.length - 1 : 0;
    for (let k = 2; k <= kMax; k++) {
      if (variant === "812") {
        if (canTakeSubK(view, k, rowDepth, base, variant)) return { s: k };
      } else {
        if (canTakeSubK(view, k, rowDepth, base, variant)) return { s: k };
      }
    }
    return { s: void 0 };
  }
  function markGrandparentRemainders(rows, curIdx, s, base, cfg) {
    if (curIdx < 1) return;
    const row = rows[curIdx];
    const prev = rows[curIdx - 1];
    const variant = cfg.variant;
    const info = preSubInfo(row, s, curIdx, base, variant, false);
    if (info.ps === void 0) return;
    if (variant === "812") {
      const preLastUnit = info.units[info.lastUnitIdx];
      if (!preLastUnit || preLastUnit.inners.length === 0) return;
      const preInners = preLastUnit.inners;
      const prePosInLast = Math.max(0, info.preIdxInLastUnit);
      const L = row.items.length - 1;
      const legPrevIdx = row.leftLeg[L] >= 0 ? row.leftLeg[L] : prev.items.length - 1;
      const prevFirstInner = prev.items.length ? innerArrFos(prev.items[0], base)[0] : void 0;
      let anc = legPrevIdx;
      while (anc >= 0 && prev.parents[anc] !== void 0 && prev.parents[anc] >= 0) {
        const pIdx = prev.parents[anc];
        const pIn = innerArrFos(prev.items[pIdx], base);
        if (prevFirstInner !== void 0 && pIn.some((x) => compareFosTree(x, prevFirstInner, base) === 0) && pIdx !== anc) {
        }
        if (prev.parents[pIdx] < 0) {
          anc = pIdx;
          break;
        }
        anc = pIdx;
      }
      const startCol = anc >= 0 ? prev.srcIdx[anc] ?? anc : 0;
      let preSrc = L < row.srcIdx.length ? row.srcIdx[L] : L;
      const lastRowSrc = row.srcIdx[L] ?? L;
      void preSrc;
      const endCol = lastRowSrc;
      for (let i = 0; i < row.items.length; i++) {
        const colI = row.srcIdx[i] ?? i;
        if (colI >= Math.min(startCol, endCol) && colI < Math.max(startCol, endCol)) {
          const inners = rowInners(row, i, base);
          for (let j = 0; j < Math.min(inners.length, prePosInLast + 1); j++) setInnerRem(row, i, j, true);
        }
      }
    } else {
      const L = row.items.length - 1;
      const leftPrev = row.leftLeg[L] >= 0 ? row.leftLeg[L] : Math.max(0, prev.items.length - 1);
      let anc = leftPrev;
      while (prev.parents[anc] !== void 0 && prev.parents[anc] >= 0 && prev.parents[prev.parents[anc]] !== void 0 && prev.parents[prev.parents[anc]] >= 0) {
        anc = prev.parents[anc];
      }
      const pIdx = prev.items.length ? prev.parents[leftPrev] : -1;
      const pColIdx = pIdx >= 0 ? prev.srcIdx[pIdx] ?? pIdx : 0;
      const ancInners = anc >= 0 && anc < prev.items.length ? innerArrFos(prev.items[anc], base) : [];
      const psPos = info.preIdxInLastUnit >= 0 ? info.preIdxInLastUnit + 1 : 1;
      const b = Math.max(1, psPos);
      const c = pIdx >= 0 ? innerArrFos(prev.items[pIdx], base).length : ancInners.length || 1;
      const lo = Math.max(b, c);
      const hi = Math.max(1, pColIdx > 0 ? pColIdx : innerCount(prev.items[anc] ?? 1, base));
      void info.units;
      for (let i = 0; i < row.items.length; i++) {
        const inners = rowInners(row, i, base);
        for (let j = 0; j < inners.length; j++) {
          const oneBased = j + 1;
          if (oneBased >= lo && oneBased < hi) setInnerRem(row, i, j, true);
        }
      }
    }
  }
  function tryBadRootOnRow(cleanRow, cleanOrigPos, rows, d, v, sNext, cfg, it, history, subOrders) {
    const base = baseOf(cfg);
    const variant = cfg.variant;
    const M = cleanRow.items.length;
    if (M < 2) return { ok: false, badRowPos: -1 };
    const L = M - 1;
    const lastItem = cleanRow.items[L];
    if (isOneTree(lastItem, base)) return { ok: false, badRowPos: -1 };
    const lastInners = innerArrFos(lastItem, base);
    const lastInner = lastInners.length ? lastInners[lastInners.length - 1] : lastItem;
    const parentRowPos = cleanRow.parents[L];
    if (it.lastInnerOneDirectExpand && isOneTree(lastInner, base)) {
      if (parentRowPos >= 0) return { ok: true, badRowPos: parentRowPos };
    }
    const parentClean = parentRowPos >= 0 ? parentRowPos : -1;
    const candidates = [];
    if (parentClean >= 0) candidates.push(parentClean);
    let qualifiedPreRoot = -1;
    for (const cand of candidates) {
      const itemForRootSet = lastItem;
      const rSet = rootSetForItem(itemForRootSet, base, variant);
      const candIn = innerArrFos(cleanRow.items[cand], base);
      const belongs = inRootSet(cleanRow.items[cand], rSet, base) || rSet.some((r) => {
        return compareInnerArrs(candIn, r, base) || compareInnerArrs(innerArrFos(seqFromInners(candIn), base), r, base);
      });
      if (belongs) {
        qualifiedPreRoot = cand;
        break;
      }
    }
    if (variant === "729" || variant === "729cut" || variant === "zfos") {
      if (qualifiedPreRoot < 0) return { ok: false, badRowPos: -1 };
      const badPos = qualifiedPreRoot;
      if (checkCanExpandCommon(cleanRow, badPos, v, sNext, cfg, it, history, subOrders, d)) return { ok: true, badRowPos: badPos };
      return { ok: false, badRowPos: -1 };
    }
    if (qualifiedPreRoot >= 0) {
      const cand = qualifiedPreRoot;
      if (checkCanExpandCommon(cleanRow, cand, v, sNext, cfg, it, history, subOrders, d)) return { ok: true, badRowPos: cand };
    }
    if ((variant === "910" || variant === "911") && sNext === void 0) {
      return { ok: false, badRowPos: -1 };
    }
    return { ok: false, badRowPos: -1 };
  }
  function compareInnerArrs(a, b, base) {
    return a.length === b.length && a.every((x, i) => compareFosTree(x, b[i], base) === 0);
  }
  function currentRowOrder(row, cfg) {
    const base = baseOf(cfg);
    return computeSequenceOrder(row.items, cfg, { missingThirdOrderFrom: "second" }) || 1;
  }
  function checkCanExpandCommon(cleanRow, badPos, v, sNext, cfg, it, history, subOrders, d) {
    const base = baseOf(cfg);
    const variant = cfg.variant;
    const L = cleanRow.items.length - 1;
    const lastItem = cleanRow.items[L];
    const badItem = cleanRow.items[badPos];
    const lastIn = innerArrFos(lastItem, base);
    const badIn = innerArrFos(badItem, base);
    void sNext;
    void history;
    void subOrders;
    void d;
    if (variant === "910" || variant === "911") {
      if (lastIn.length !== badIn.length + 1) return false;
      if (badIn.length === 0) return false;
      const extra = lastIn[lastIn.length - 1];
      const firstB = badIn[0];
      const maxK = Math.max(2, innerArrFos(extra, base).length + itemOrderFos(extra, base) + 4);
      for (let k = 1; k <= maxK; k++) {
        if (compareFosTree(fosSuccessor(firstB, k, base, variant), extra, base) === 0) return true;
      }
      return false;
    }
    if (lastIn.length !== badIn.length + 1) return false;
    if (badIn.length === 0) return false;
    for (let i = 0; i < badIn.length; i++) {
      if (compareFosTree(lastIn[i], badIn[i], base) !== 0) return false;
    }
    const seqOrder = it.succOrderSource === "row" ? currentRowOrder(cleanRow, cfg) : Math.max(1, v);
    const needOrder = Math.max(0, seqOrder - 1);
    const extraInner = lastIn[lastIn.length - 1];
    const firstBad = badIn[0];
    const succVal = fosSuccessor(firstBad, needOrder, base, variant);
    if (variant === "zfos") {
      const nf = collapseNaturals(firstBad, base);
      const ne = collapseNaturals(extraInner, base);
      if (typeof nf === "number" && typeof ne === "number") {
        if (nf + needOrder !== ne) return false;
      } else if (compareFosTree(succVal, extraInner, base) !== 0) {
        return false;
      }
    } else if (compareFosTree(succVal, extraInner, base) !== 0) {
      return false;
    }
    if (variant === "729") {
      const unfind = collectUnfindableInners(history, subOrders);
      if (!checkFindableParentCondition(badIn, lastIn, unfind, base)) return false;
    }
    return true;
  }
  function findExpansionSite(e, cfg, it) {
    const base = baseOf(cfg);
    it = resolveInterp(cfg, it);
    const v = computeSequenceOrder(e, cfg, it);
    const rootRow = makeRootRow(e, base, Math.max(1, v));
    const rows = [rootRow];
    const sStack = [];
    const subOrdersForUnfind = [];
    const last0 = e[e.length - 1];
    if (last0 === void 0) return { ok: false, rowIdx: 0, badRowPosInClean: -1, cleanOrigPos: [], rows, sStack };
    if (cfg.variant === "812" || it.lastInnerOneDirectExpand) {
      const in0 = innerArrFos(last0, base);
      const li0 = in0.length ? in0[in0.length - 1] : last0;
      if (isOneTree(li0, base) && rootRow.parents[rootRow.items.length - 1] >= 0) {
        return { ok: true, rowIdx: 0, badRowPosInClean: rootRow.parents[rootRow.items.length - 1], cleanOrigPos: rootRow.items.map((_, i) => i), rows, sStack };
      }
    }
    if (cfg.variant === "910" || cfg.variant === "911") {
      const in0 = innerArrFos(last0, base);
      const li0 = in0.length ? in0[in0.length - 1] : last0;
      if (isOneTree(li0, base) || typeof last0 === "number" && last0 > 1) {
        if (rootRow.parents[rootRow.items.length - 1] >= 0 && !isOneTree(last0, base)) {
          return { ok: true, rowIdx: 0, badRowPosInClean: rootRow.parents[rootRow.items.length - 1], cleanOrigPos: rootRow.items.map((_, i) => i), rows, sStack };
        }
      }
    }
    let sPrev = 0;
    const seenRowSigs = /* @__PURE__ */ new Set([JSON.stringify(rootRow.items)]);
    const maxRowDepthNatural = Math.max(2, v + maxTreeDepthOfList(e) + e.length + 4);
    for (let d = 0; d < maxRowDepthNatural; d++) {
      const row = rows[d];
      if (row.items.length < 2) break;
      const { s } = computeSForRow(row, v, cfg, it, rows, subOrdersForUnfind);
      if (s !== void 0 && v > s) {
        markChainRemainders(row, base, cfg.variant);
      }
      if (d >= 1 && s !== void 0 && v > s) {
        markGrandparentRemainders(rows, d, s, base, cfg);
      }
      const clean = buildStrippedView(row, base, Math.max(1, v));
      const trial = tryBadRootOnRow(clean.view, clean.origPos, rows, d, v, s, cfg, it, rows, subOrdersForUnfind);
      if (trial.ok) {
        return { ok: true, rowIdx: d, badRowPosInClean: trial.badRowPos, cleanOrigPos: clean.origPos, rows, sStack };
      }
      if (s === void 0) break;
      const nextRow = subsequenceRow(row, {
        k: s,
        rowDepth: d + 1,
        leafBase: base,
        variant: cfg.variant,
        seqOrder: Math.max(1, v),
        psExcludeFirstAtZero: it.psExcludeFirstAtZero
      });
      sStack[d] = s;
      subOrdersForUnfind.push(s);
      const sig = JSON.stringify(nextRow.items);
      if (nextRow.items.length === 0 || seenRowSigs.has(sig)) {
        rows.push(nextRow);
        const clean2 = buildStrippedView(nextRow, base, Math.max(1, v));
        const lastTry = tryBadRootOnRow(clean2.view, clean2.origPos, rows, d + 1, v, void 0, cfg, it, rows, subOrdersForUnfind);
        if (lastTry.ok) return { ok: true, rowIdx: d + 1, badRowPosInClean: lastTry.badRowPos, cleanOrigPos: clean2.origPos, rows, sStack };
        rows.pop();
        sStack.pop();
        subOrdersForUnfind.pop();
        break;
      }
      seenRowSigs.add(sig);
      rows.push(nextRow);
      sPrev = s;
      void sPrev;
    }
    return { ok: false, rowIdx: 0, badRowPosInClean: -1, cleanOrigPos: [], rows, sStack };
  }
  function maxTreeDepthOfList(list) {
    let m = 0;
    const walk = (t, d) => {
      if (d > m) m = d;
      if (Array.isArray(t)) for (const x of t) walk(x, d + 1);
    };
    list.forEach((x) => walk(x, 0));
    return m;
  }
  function canExpandDocument(e, cfg, interp) {
    if (e.length === 0) return { ok: false };
    const base = baseOf(cfg);
    const last = e[e.length - 1];
    if (isOneTree(last, base)) return { ok: false };
    const it = resolveInterp(cfg, interp);
    const site = findExpansionSite(e, cfg, it);
    if (!site.ok) return { ok: false };
    return { ok: true, plan: site };
  }
  function ordEq(a, b) {
    return compareOrdTrees([a], [b]) === 0;
  }
  function overlapItem(leftTree, curTree, s, cfg, it) {
    const base = baseOf(cfg);
    const variant = cfg.variant;
    const aIn = innerArrFos(leftTree, base);
    const bIn = innerArrFos(curTree, base);
    const subO = it.overlapSubOrder === "orderMinus1" ? Math.max(1, s - 1) : Math.max(1, s);
    const ordLeft = itemOrderFos(leftTree, base);
    const ordCur = itemOrderFos(curTree, base);
    if (variant !== "911" && ordLeft !== ordCur && s >= 1) {
      const aList = aIn.length ? aIn : [leftTree];
      const bList = bIn.length ? bIn : [curTree];
      return seqFromInners(overlapAddDiff(aList, bList, Math.max(1, s), variant, base, subO));
    }
    return seqFromInners(overlapAddSame(aIn, bIn, Math.max(1, s), variant, subO, base));
  }
  function predecessorSequence(e, base) {
    if (e.length === 0) return [];
    const last = e[e.length - 1];
    const inL = innerArrFos(last, base);
    if (inL.length > 1) {
      return [...e.slice(0, -1).map(cloneTree), seqFromInners(inL.slice(0, -1).map(cloneTree))];
    }
    return e.slice(0, -1).map(cloneTree);
  }
  function seamReplicateOnRow(row, index, cfg) {
    const base = baseOf(cfg);
    const items = row.items;
    const L = items.length - 1;
    const M = items[L];
    const inL = innerArrFos(M, base);
    const P = items.slice(0, L).map(cloneTree);
    if (Array.isArray(M)) {
      let p = inL.length - 1;
      while (p >= 0 && isOneTree(inL[p], base)) p--;
      if (p >= 0) {
        const head = inL.slice(0, p).map(cloneTree);
        const c = inL[p];
        const cp = Array.isArray(c) ? seqFromInners(innerArrFos(c, base).slice(0, -1).map(cloneTree)) : Math.max(0, c - 1);
        const innerRep = Math.max(1, index + 1);
        const u = [...head];
        for (let k = 0; k < innerRep; k++) u.push(cloneTree(cp));
        return [...P, u.map(cloneTree)];
      }
    }
    const lastIn = inL;
    const unitLast = lastIn.length > 1 ? seqFromInners(lastIn.slice(0, -1).map(cloneTree)) : seqFromInners(lastIn.map(cloneTree));
    const out = P.map(cloneTree);
    for (let w = 1; w < index + 1; w++) out.push(cloneTree(unitLast));
    return out;
  }
  function sequenceFS(e, index, cfg, it, depth = 0) {
    const base = baseOf(cfg);
    if (e.length === 0) return [];
    const site = findExpansionSite(e, cfg, it);
    if (!site.ok) return predecessorSequence(e, base);
    const d = site.rowIdx;
    const rowD = site.rows[d];
    const rClean = site.badRowPosInClean;
    const rRow = site.cleanOrigPos[rClean] !== void 0 ? site.cleanOrigPos[rClean] : rClean;
    const L = rowD.items.length - 1;
    const rounds = Math.max(1, Math.floor(index) + 1 + (it.extraBlocks ?? 0));
    const M = rowD.items[L];
    const inM = Array.isArray(M) ? M.map(cloneTree) : innerArrFos(M, base);
    const selfEqual = inM.length === rowD.items.length && inM.every((x, i) => ordEq(x, rowD.items[i]));
    if (depth < 40 && !selfEqual && rowD.items.length >= 2 && ordOfList(inM).isLimit() && findExpansionSite(inM, cfg, it).ok) {
      const innerFS = sequenceFS(inM, index, cfg, it, depth + 1);
      const outItems = rowD.items.slice(0, L).map(cloneTree);
      outItems.push(innerFS.map(cloneTree));
      const expanded2 = {
        items: outItems,
        srcRowIdx: outItems.map((_, i) => i < L ? i : L),
        blockIdx: outItems.map((_, i) => i < L ? 0 : 1)
      };
      return liftBackToRoot(site.rows, site.sStack, d, expanded2, e, cfg, it);
    }
    const rowFS = seamReplicateOnRow(rowD, index, cfg);
    const expanded = {
      items: rowFS,
      srcRowIdx: rowFS.map((_, i) => Math.min(i, L)),
      blockIdx: rowFS.map((_, i) => i < L ? 0 : i - L + 1)
    };
    return liftBackToRoot(site.rows, site.sStack, d, expanded, e, cfg, it);
  }
  function liftBackToRoot(rows, sStack, d, exp, origRoot, cfg, it) {
    const base = baseOf(cfg);
    let curItems = exp.items;
    let curSrc = exp.srcRowIdx;
    let curBlock = exp.blockIdx;
    for (let curD = d; curD >= 1; curD--) {
      const rowD = rows[curD];
      const rowPrev = rows[curD - 1];
      const s = sStack[curD - 1] ?? 2;
      const entries = [];
      const fixedPrevCols = /* @__PURE__ */ new Set();
      let maxFixedPrev = -1;
      for (let i = 0; i < curItems.length; i++) {
        const sd = Math.min(curSrc[i], rowD.items.length - 1);
        const rlRaw = rowD.rightLeg[sd];
        const rl = rlRaw !== void 0 && rlRaw >= 0 ? Math.min(rowPrev.items.length - 1, rlRaw) : Math.min(rowPrev.items.length - 1, sd);
        if (curBlock[i] === 0) {
          fixedPrevCols.add(rl);
          if (rl > maxFixedPrev) maxFixedPrev = rl;
        } else {
          const ll = rowD.leftLeg[sd];
          const leftTree = ll >= 0 && ll < curItems.length ? curItems[ll] : ll >= 0 && ll < rowPrev.items.length ? rowPrev.items[ll] : curItems[i];
          entries.push({ rl, order: i, val: overlapItem(leftTree, curItems[i], s, cfg, it), block: curBlock[i] });
        }
      }
      entries.sort((a, b) => a.rl - b.rl || a.order - b.order);
      const nextItems = [];
      const nextSrc = [];
      const nextBlock = [];
      let eIdx = 0;
      for (let pi = 0; pi <= maxFixedPrev && pi < rowPrev.items.length; pi++) {
        nextItems.push(cloneTree(rowPrev.items[pi]));
        nextSrc.push(pi);
        nextBlock.push(0);
      }
      for (; eIdx < entries.length; eIdx++) {
        nextItems.push(entries[eIdx].val);
        nextSrc.push(Math.min(rowPrev.items.length - 1, entries[eIdx].rl));
        nextBlock.push(entries[eIdx].block);
      }
      if (nextItems.length === 0) {
        return origRoot.map(cloneTree);
      }
      curItems = nextItems;
      curSrc = nextSrc;
      curBlock = nextBlock;
    }
    return curItems.map((t) => collapseNaturals(t, base));
  }
  function formatDisplayRoot(e, variant) {
    if (e === "Limit") return "Limit";
    if (e.length === 0) return variant === "zfos" ? "(0)" : "0";
    return "(" + e.map((t) => displayTree(t)).join(",") + ")";
  }
  function createFosTreeEngine(cfg, interp, displayStyle = "natural") {
    const base = baseOf(cfg);
    const it = resolveInterp(cfg, interp);
    const compare = (a, b) => {
      if (a === null || b === null) return a === b ? 0 : a === null ? -1 : 1;
      if (a === "Limit" || b === "Limit") return a === b ? 0 : a === "Limit" ? 1 : -1;
      return compareOrdTreesStrict(a, b);
    };
    const infinityFS = (n2) => limitSeriesTerm(cfg.variant, n2);
    const fsCache = /* @__PURE__ */ new Map();
    const rawTerm = (e, idx) => {
      if (!canExpandDocument(e, cfg, interp).ok) return predecessorTreeExpr(e, cfg);
      return sequenceFS(e, idx, cfg, it);
    };
    const FS = (e, index) => {
      const idx = Math.max(0, Math.floor(index));
      if (e === "Limit") return infinityFS(idx);
      if (e.length === 0) return [];
      if (!canExpandDocument(e, cfg, interp).ok) return predecessorTreeExpr(e, cfg);
      const key = JSON.stringify(e);
      let arr = fsCache.get(key);
      if (!arr) {
        arr = [];
        fsCache.set(key, arr);
      }
      while (arr.length <= idx) {
        const i = arr.length;
        arr.push(rawTerm(e, i));
      }
      return JSON.parse(JSON.stringify(arr[idx]));
    };
    const FS_alter = (e, index) => {
      if (e === "Limit") return infinityFS(index + 1);
      return FS(e, index + 1);
    };
    const FS_short = (e, index) => {
      if (e === "Limit") return infinityFS(index);
      if (!canExpandDocument(e, cfg, interp).ok) return predecessorTreeExpr(e, cfg);
      if (index === 0) return predecessorTreeExpr(e, cfg);
      return FS(e, index - 1);
    };
    const display = (e) => {
      if (displayStyle === "raw" && e !== "Limit") return formatRawRoot(e);
      return formatDisplayRoot(e, cfg.variant);
    };
    const from_display = (s) => {
      const t = s.trim();
      if (/^\d+$/.test(t)) {
        const num = Number(t);
        if (cfg.variant === "zfos") {
          if (num === 0) return [0];
          return Array.from({ length: num + 1 }, (_, i) => i);
        }
        if (num === 0) return [];
        return Array.from({ length: num }, () => 1);
      }
      const r = parseFosRoot(t, { enablePrime: false });
      if (r === "Limit") return "Limit";
      if (cfg.variant !== "zfos" && r.length === 1 && r[0] === 0) return [];
      return r;
    };
    return {
      is_limit: (e) => e !== null && e !== void 0 && isLimitTreeExpr(e, cfg),
      compare: (a, b) => a === null || b === null ? a === b ? 0 : a === null ? -1 : 1 : compare(a, b),
      FS: (e, i) => e === null ? "Limit" : FS(e, i),
      FS_alter,
      FS_short,
      infinity_FS: infinityFS,
      from_display,
      display
    };
  }
  function formatRawRoot(e) {
    if (e.length === 0) return "()";
    return "(" + e.map(displayTree).join(",") + ")";
  }
  function makeFosNotationDef(cfg, categoryId, description, categoryExtra) {
    const engine = createFosTreeEngine(cfg);
    const mkInterpFS = (it) => createFosTreeEngine(cfg, it).FS;
    const docIndexFS = (interp) => {
      const raw = createFosTreeEngine(cfg, interp ?? {}, "natural");
      return (a, i) => {
        const ii = Math.max(0, i);
        if (a === "Limit") return limitSeriesTerm(cfg.variant, ii);
        return raw.FS(a, ii);
      };
    };
    const FS_equiv = {
      "\u590D\u5236\u5757\u4ECE\u7B2C2\u5757\u8D77": (a, i) => {
        const ii = i + 1;
        if (a === "Limit") return limitSeriesTerm(cfg.variant, ii);
        return engine.FS(a, ii);
      },
      "\u6587\u6863\u6B21\u5E8F\u5217\u4E0B\u6807[n]\u4ECE1\u8D77": docIndexFS({ extraBlocks: 1 })
    };
    if (cfg.variant === "729" || cfg.variant === "729cut") {
      FS_equiv["\u672B\u9879\u7F3A\u7B2C\u4E09\u9879\u770B\u672B\u9879\u5B9A\u9636"] = mkInterpFS({ missingThirdOrderFrom: "last" });
      FS_equiv["\u5141\u8BB8\u672B\u5185\u9879\u4E3A1\u76F4\u63A5\u5C55\u5F00"] = mkInterpFS({ lastInnerOneDirectExpand: true });
    }
    if (cfg.variant === "812") {
      FS_equiv["\u591A1\u5185\u9879\u7528\u5F53\u524D\u884C\u9636\u6570"] = mkInterpFS({ succOrderSource: "row" });
    }
    if (cfg.variant === "910" || cfg.variant === "911") {
      FS_equiv["PS_k\u539F\u5E8F\u5217\u4E5F\u6392\u9664\u9996\u5185\u9879"] = mkInterpFS({ psExcludeFirstAtZero: true });
      FS_equiv["\u540E\u7EE7\u9636\u6570\u6309\u5F53\u524D\u884C\u9636\u6570"] = mkInterpFS({ succOrderSource: "row" });
    }
    if (cfg.variant === "zfos") {
      FS_equiv["\u6781\u9650\u7EA7\u6570\u8865(0)\u8D77\u70B9"] = (a, i) => {
        if (a === "Limit") return i === 0 ? [0] : limitSeriesTerm("zfos", i - 1);
        return engine.FS(a, i);
      };
    }
    const notation = {
      id: cfg.id,
      name: cfg.name,
      simple_name: cfg.simple_name,
      category_id: categoryId,
      description,
      display: { plain: engine.display, from_display: engine.from_display },
      display_equiv: {
        rawTree: {
          plain: (e) => e === "Limit" ? "Limit" : formatRawRoot(e),
          from_display: engine.from_display,
          name: "\u4FDD\u7559\u663E\u5F0F\u62EC\u53F7\u9879\u5F62\u5F0F\u663E\u793A"
        }
      },
      is_limit: (e) => e !== null && e !== void 0 && isLimitTreeExpr(e, cfg),
      compare: engine.compare,
      FS: engine.FS,
      FS_equiv,
      init: () => ["Limit"],
      debug: { infinity_FS: engine.infinity_FS },
      ...categoryExtra
    };
    return { notation, engine };
  }

  // ../ne-rewritten/src/notations/FOS/fos_variants.ts
  var category_fos_variants = {
    id: "category-fos-variants",
    name: "zFOS / FOS729 / FOS812 / FOS910 / FOS911",
    simple_name: "FOS variants",
    parent_id: "category-fos"
  };
  var configs = [
    {
      cfg: { variant: "zfos", id: "zfos", name: "zFOS", simple_name: "zFOS", leafBase: 0 },
      desc: "\u03B6\u70B9\u4F20\u9012\u578B\u57FA\u672C\u5E8F\u6570\u5E8F\u5217\uFF0820240721\uFF09\uFF1A0=(0)\u30011=(0,1)\uFF0C\u9636\u6570\u6309\u6700\u672B\u5C3E1\u7684\u5916\u9879\u8BA1\u7B97\uFF0C\u542B k \u9636\u6B21\u5E8F\u5217\u3001\u6839\u96C6\u3001\u6839\u96C6/\u7956\u7236\u4F59\u9879\u3001\u4F59\u9879\u63D0\u524D\u4E0E\u91CD\u5408\u52A0\u6CD5\u8FD4\u56DE\u3002"
    },
    {
      cfg: { variant: "729", id: "fos729", name: "FOS729", simple_name: "FOS729", leafBase: 1 },
      desc: "FOS729 \u5B8C\u6574\u7248\uFF0820250729\uFF09\uFF1A\u9636\u6570\u89C2\u5BDF\u7B2C\u4E09\u9879\uFF0C\u5C55\u5F00\u5224\u5B9A\u5305\u542B\u201C\u4EE5\u574F\u6839\u5185\u53EF\u627E\u5143\u7D20\u5728\u672B\u9879\u7684\u6620\u5C04\u9879\u4E3A\u7236\u9879\u201D\uFF08\u6392\u9664 k\u22653 \u6B21\u5E8F\u5217\u4EA7\u751F\u7684\u4E0D\u53EF\u627E\u5143\u7D20\uFF09\u3002"
    },
    {
      cfg: { variant: "729cut", id: "fos729-cut", name: "FOS729\u9609\u5272\u7248", simple_name: "FOS729\u9609\u5272", leafBase: 1 },
      desc: "FOS729 \u9609\u5272\u7248\uFF1A\u4E0E FOS729 \u76F8\u540C\u9AA8\u67B6\uFF0C\u4F46\u5C55\u5F00\u53EF\u5C55\u5F00\u6761\u4EF6\u4E0D\u542B\u53EF\u627E\u5143\u7D20/\u4E0D\u53EF\u627E\u5143\u7D20\u7684\u7236\u9879\u9650\u5236\u3002"
    },
    {
      cfg: { variant: "812", id: "fos812", name: "FOS812", simple_name: "FOS812", leafBase: 1 },
      desc: "FOS812\uFF0820250812\uFF09\uFF1Av \u9636\u89C2\u5BDF\u7B2C\u4E8C\u9879\uFF0C2.1~2.5 \u5FAA\u73AF\u542B\u53EF\u505A\u6B21\u5E8F\u5217\u5224\u5B9A\u3001\u94FE\u8282\u4F59\u9879\u3001\u7956\u7236\u4F59\u9879\u3001\u9884\u6839\u4E0E 2.4.3 \u4E24\u79CD\u5C55\u5F00\u5206\u652F\u30013.1\u2460\u2461\u2462 \u4F59\u9879\u63D0\u524D\u53CA 3.3 \u91CD\u5408\u52A0\u6CD5\u8FD4\u56DE\u3002"
    },
    {
      cfg: { variant: "910", id: "fos910", name: "FOS910", simple_name: "FOS910", leafBase: 1 },
      desc: "FOS910\uFF0820250910\uFF09\uFF1APS_k \u5224\u5B9A s\u3001\u94FE\u8282\u4F59\u9879\u3001\u7956\u7236\u4F59\u9879\u3001psd \u6839\u96C6\u4F59\u9879\u4E0E\u5185\u574F\u6839\u5C42\u7EA7\u67E5\u627E\u30013.1 \u4F59\u9879\u63D0\u524D\u53CA 3.3\u2460\u2461 \u91CD\u5408\u52A0\u6CD5\u8FD4\u56DE\u3002"
    },
    {
      cfg: { variant: "911", id: "fos911", name: "FOS911", simple_name: "FOS911", leafBase: 1 },
      desc: "FOS911\uFF0820250911\uFF09\uFF1A\u5728 FOS910 \u57FA\u7840\u4E0A\u589E\u52A0 2.1 \u5FFD\u7565 s-1 \u9636\u4F59\u9879\u30012.4.1 \u627E\u4E0D\u5230 p \u65F6\u8DF3\u5230 2.5\u30012.4.2 \u8BB0\u5F55\u540E\u7EE7\u9636\u6570 n_s\uFF0C\u4EE5\u53CA\u65B0\u7248 3.3 \u5DE6\u817F\u89C4\u5219\u3002"
    }
  ];
  var built = configs.map(({ cfg, desc }) => makeFosNotationDef(cfg, category_fos_variants.id, desc));
  var Z_FOS = built[0].notation;
  var FOS729 = built[1].notation;
  var FOS729_CUT = built[2].notation;
  var FOS812 = built[3].notation;
  var FOS910 = built[4].notation;
  var FOS911 = built[5].notation;
  var fosVariantNotations = built.map((b) => b.notation);
  var fosVariantEngines = built.map((b) => b.engine);

  // ../../../../.doubao/agent_mode/workspace/fos_work/exp_entries/fos729-cut.ts
  var n = FOS729_CUT;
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
