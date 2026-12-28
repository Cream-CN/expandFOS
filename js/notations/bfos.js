"use strict";
(() => {
  // ../ne-rewritten/src/notations/FOS/tree_common.ts
  var LIMIT_SENTINEL = "Limit";
  function cloneTree(t) {
    return Array.isArray(t) ? t.map(cloneTree) : t;
  }
  function childrenOf(t, leafBase = 1) {
    if (Array.isArray(t)) return t;
    if (leafBase === 0) {
      if (t < 0) return [];
      return Array.from({ length: t + 1 }, (_, i) => i);
    }
    if (t <= 0) return [];
    return Array.from({ length: t }, () => 1);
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

  // ../ne-rewritten/src/notations/FOS/bfos.ts
  function treeNodes(t) {
    if (typeof t === "number") return 1;
    let n2 = 1;
    for (const x of t) n2 += treeNodes(x);
    return n2;
  }
  function treeStr(t) {
    return typeof t === "number" ? String(t) : "(" + t.map((x) => treeStr(x)).join(",") + ")";
  }
  function lastNumberInfo(t, depth = 1) {
    if (typeof t === "number") return { value: t, depth };
    if (t.length === 0) return { value: 0, depth };
    const last = t[t.length - 1];
    const info = lastNumberInfo(last, depth + 1);
    if (info.value === 1) {
      const positives = t.filter((x) => typeof x === "number" ? x > 0 : childrenOf(x).length > 0).length;
      if (positives <= 1) {
        if (t.length > 1) return lastNumberInfo(t[t.length - 2], depth);
      }
    }
    return info;
  }
  function seqOrderBFS(e) {
    if (e.length === 0) return 0;
    const info = lastNumberInfo(e[e.length - 1], 0);
    return Math.max(0, info.value === 1 ? info.depth - 1 : info.depth);
  }
  function firstOrderSubElem(c) {
    for (let i = c.length - 2; i >= 0; i--) {
      const m = c[i];
      for (let j = i + 1; j < c.length; j++) {
        if (c[j] === m + 1 && c.slice(j + 1).every((x) => x > m + 1)) {
          return c.slice(j);
        }
      }
    }
    return c.length > 1 ? c.slice(1) : c.slice();
  }
  function tailNumbersOfChildren(arr) {
    const nums = [];
    const positions = [];
    arr.forEach((child, idx) => {
      if (Array.isArray(child)) {
        nums.push(lastNumberInfo(child, 0).value);
        positions.push(idx);
      } else {
        nums.push(child);
        positions.push(idx);
      }
    });
    return { nums, positions };
  }
  function kthSubElem(container, k) {
    if (k <= 1) return firstOrderSubElem(container.map((x) => typeof x === "number" ? x : lastNumberInfo(x, 0).value));
    const { nums, positions } = tailNumbersOfChildren(container);
    if (nums.length <= 1) return [];
    const tail = firstOrderSubElem(nums);
    const pIdx = positions[tail.length > 0 ? nums.indexOf(tail[0]) : -1];
    if (pIdx === void 0 || pIdx < 0) return [];
    return container.slice(pIdx).map(cloneTree);
  }
  function collectContainers(seq, k) {
    const out = [];
    const visit = (node, level, ownerIdx) => {
      if (!Array.isArray(node)) return;
      if (level === k - 1) out.push({ box: node, ownerIdx });
      else for (const c of node) visit(c, level + 1, ownerIdx);
    };
    seq.forEach((x, i) => visit(x, 1, i));
    return out;
  }
  function subsequenceWithSrc(seq, k) {
    const items = [];
    const src = [];
    const boxes = collectContainers(seq, Math.max(1, k));
    for (const { box, ownerIdx } of boxes) {
      const sub = kthSubElem(box, 1);
      for (const s of sub) {
        items.push(cloneTree(s));
        src.push(ownerIdx);
      }
    }
    return { items, src };
  }
  function kthSubsequence(seq, k) {
    const r = subsequenceWithSrc(seq, k).items;
    return r.length ? r : seq.slice(0, -1).map(cloneTree);
  }
  function highestRepeatedSub(elem, order) {
    if (!Array.isArray(elem)) return elem;
    let cur = cloneTree(elem);
    for (let s = 0; s < Math.max(1, order); s++) {
      if (!Array.isArray(cur) || cur.length <= 1) break;
      const next = kthSubElem(cur, 1);
      if (next.length === 0) break;
      cur = next;
    }
    return cur;
  }
  function topSequence(seq, order) {
    const out = [];
    for (const x of seq) {
      const h = highestRepeatedSub(x, order);
      if (!(Array.isArray(h) && h.length === 0)) out.push(h);
    }
    return out.length ? out : seq.slice(0, -1).map(cloneTree);
  }
  function kthSuccessor(a, k) {
    if (k <= 1) {
      if (typeof a === "number") return a + 1;
      const firstVal = a.length === 0 ? 0 : typeof a[0] === "number" ? a[0] : lastNumberInfo(a[0], 0).value;
      return [...a.map(cloneTree), firstVal + 1];
    }
    const arr = Array.isArray(a) ? a.map(cloneTree) : [a];
    const last = arr.length === 0 ? 0 : arr[arr.length - 1];
    arr.push(kthSuccessor(last, k - 1));
    return arr;
  }
  function overlapAdd(a, b, pOrder = 1) {
    const maxOv = Math.min(a.length, b.length);
    let ov = 0;
    for (let x = maxOv; x >= 0; x--) {
      let ok = true;
      for (let j = 0; j < x; j++) {
        if (compareBFSItem(a[a.length - x + j], b[j]) !== 0) {
          ok = false;
          break;
        }
      }
      if (ok) {
        ov = x;
        break;
      }
    }
    const bTail = b.slice(ov);
    const bOver = b.slice(0, ov);
    const k = Math.max(1, pOrder);
    const tailSub = bTail.length ? kthSubsequence(bTail, k) : [];
    const overSub = bOver.length ? kthSubsequence(bOver, k) : [];
    const useTail = ov > 0 && bTail.length > 0 && compareBFSArr(tailSub, overSub) > 0;
    return [...a.map(cloneTree), ...(useTail ? bTail : b).map(cloneTree)];
  }
  function ordBFSItem(t) {
    return ordOfTree(t);
  }
  function ordBFSList(xs) {
    return ordOfList(xs);
  }
  function compareBFSItem(a, b) {
    const c = cmpON(ordBFSItem(a), ordBFSItem(b));
    if (c !== 0) return c;
    const na = treeNodes(a), nb = treeNodes(b);
    if (na !== nb) return na > nb ? 1 : -1;
    const ka = treeStr(a), kb = treeStr(b);
    return ka < kb ? 1 : ka > kb ? -1 : 0;
  }
  function compareBFSArr(a, b) {
    return compareBFSItem(a, b);
  }
  function compareBFS(a, b) {
    if (a === "Limit" && b === "Limit") return 0;
    if (a === "Limit") return 1;
    if (b === "Limit") return -1;
    return compareBFSArr(a, b);
  }
  function seqParentIndex(seq, i) {
    for (let j = i - 1; j >= 0; j--) {
      if (compareBFSItem(seq[j], seq[i]) < 0) return j;
    }
    return -1;
  }
  function isLimitBFS(e) {
    if (e === "Limit") return true;
    if (e.length === 0) return false;
    return ordBFSList(e).isLimit();
  }
  function maxDepthBFS(t) {
    if (typeof t === "number") return 0;
    return 1 + (t.length ? Math.max(...t.map(maxDepthBFS)) : 0);
  }
  function predecessorBFS(e) {
    if (e === "Limit") return [0, 1];
    if (e.length === 0) return [];
    const out = e.slice(0, -1).map(cloneTree);
    return out;
  }
  function findBFSBadRoot(e) {
    const order = seqOrderBFS(e);
    const rows = [{ items: e.map(cloneTree), src: e.map((_, i) => i) }];
    if (order <= 1) {
      const seq2 = rows[0].items;
      const br = parentIndexWithSubseq(seq2, seq2.length - 1);
      return { rowIndex: 0, badLocal: Math.max(0, Math.min(seq2.length - 2, br < 0 ? seq2.length - 2 : br)), rows };
    }
    const m = Math.max(1, order - 1);
    let cur = e.map(cloneTree);
    const maxIter = maxDepthBFS(e) + 2;
    for (let iter = 0; iter < maxIter && cur.length >= 2; iter++) {
      const top = topSequence(cur, Math.max(1, m - iter));
      const lastItem = top[top.length - 1];
      const inners = childrenOf(lastItem);
      const wait = inners.length ? inners[inners.length - 1] : typeof lastItem === "number" ? lastItem : 0;
      if (typeof wait === "number" && wait === 1) {
        const topPrevIdx = top.length - 2;
        const local = mapTopIndexToRow(cur, top, topPrevIdx);
        return { rowIndex: rows.length - 1, badLocal: local, rows };
      }
      const firstInner = inners.length ? inners[0] : 0;
      if (compareBFSItem(wait, kthSuccessor(firstInner, m)) === 0) {
        const stripped = Array.isArray(lastItem) ? lastItem.slice(0, -1) : lastItem;
        for (let j = top.length - 2; j >= 0; j--) {
          if (compareBFSItem(top[j], stripped) === 0) {
            return { rowIndex: rows.length - 1, badLocal: mapTopIndexToRow(cur, top, j), rows };
          }
        }
      }
      const { items, src } = subsequenceWithSrc(cur, m);
      if (items.length < 2 || items.length >= cur.length) break;
      rows.push({ items, src });
      cur = items;
    }
    const seq = cur;
    let fb = seqParentIndex(seq, seq.length - 1);
    if (fb < 0) fb = Math.max(0, seq.length - 2);
    return { rowIndex: rows.length - 1, badLocal: Math.min(fb, seq.length - 2), rows };
  }
  function mapTopIndexToRow(cur, top, topIdx) {
    const target = top[topIdx];
    for (let j = cur.length - 1; j >= 0; j--) if (compareBFSItem(cur[j], target) === 0) return Math.max(0, Math.min(cur.length - 2, j));
    return Math.max(0, Math.min(cur.length - 2, Math.floor(topIdx * cur.length / Math.max(1, top.length))));
  }
  function parentIndexWithSubseq(seq, i) {
    const p = seqParentIndex(seq, i);
    if (p >= 0) return p;
    for (let j = i - 1; j >= 0; j--) if (Array.isArray(seq[j])) return j;
    return Math.max(0, i - 1);
  }
  function liftRowBFS(parentRow, childExpanded, childSrc) {
    const groups = /* @__PURE__ */ new Map();
    const n2 = childExpanded.length;
    const totalSrc = Math.max(1, childSrc.length);
    childExpanded.forEach((item, idx) => {
      const mapped = childSrc[Math.min(childSrc.length - 1, Math.floor(idx * totalSrc / Math.max(1, n2)))];
      const key = Math.max(0, Math.min(parentRow.items.length - 1, mapped ?? 0));
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    });
    const out = [];
    for (let j = 0; j < parentRow.items.length; j++) {
      const g = groups.get(j);
      if (!g || g.length === 0) {
        out.push(cloneTree(parentRow.items[j]));
        continue;
      }
      const parent = parentRow.items[j];
      if (Array.isArray(parent)) {
        const merged = foldOverlapBFS(g);
        out.push(merged);
      } else {
        out.push(...g.map(cloneTree));
      }
    }
    return out;
  }
  function foldOverlapBFS(vals) {
    if (vals.length === 0) return [];
    let acc = [cloneTree(vals[0])];
    for (let i = 1; i < vals.length; i++) {
      const v = vals[i];
      acc = overlapAdd(acc, Array.isArray(v) ? v : [v], 1);
    }
    return acc;
  }
  function expandBFS(e, index) {
    if (e.length < 2) return predecessorBFS(e);
    const br = findBFSBadRoot(e);
    let rowItems = br.rows[br.rowIndex].items;
    if (rowItems.length < 2) {
      rowItems = e;
    }
    const bi = Math.max(0, Math.min(rowItems.length - 2, br.badLocal));
    const unit = rowItems.slice(bi, rowItems.length - 1).map(cloneTree);
    const lastItem = cloneTree(rowItems[rowItems.length - 1]);
    const expanded = rowItems.slice(0, bi).map(cloneTree);
    const copies = index + 1;
    for (let c = 0; c < copies; c++) for (const u of unit) expanded.push(cloneTree(u));
    if (unit.length === 0) expanded.push(cloneTree(lastItem));
    let cur = expanded;
    for (let r = br.rowIndex - 1; r >= 0; r--) {
      const srcRow = br.rows[r + 1];
      cur = liftRowBFS(br.rows[r], cur, srcRow.src);
    }
    return cur;
  }
  var structuralOkCache = /* @__PURE__ */ new Map();
  function expandLimitBFS(e, idx) {
    return expandBFS(e, idx);
  }
  function exactSeqOfOrd(w) {
    const t = treeOfOrdLike(w);
    if (Array.isArray(t)) return t;
    return t === 0 ? [] : [t];
  }
  var display = (e) => e === "Limit" ? "Limit" : displayRoot(e, "()");
  var from_display = (s) => {
    const t = s.trim();
    if (t === "Limit" || t === "\u03C9") return "Limit";
    if (/^\d+$/.test(t)) {
      const k = Number(t);
      return Array.from({ length: k + 1 }, (_, i) => i);
    }
    const r = parseFosRoot(t, { enablePrime: false });
    if (r === "Limit") return "Limit";
    return r;
  };
  var FS = (e, index) => {
    const idx = Math.max(0, Math.floor(index));
    if (e === "Limit") {
      return exactSeqOfOrd(omegaPow(ON.nat(idx + 1)));
    }
    if (!isLimitBFS(e)) return predecessorBFS(e);
    const V = ordBFSList(e);
    const exactTerm = (k) => exactSeqOfOrd(fsOrdinal(V, k));
    const key = e.map(treeStr).join(",") + "#bfos";
    let useS = structuralOkCache.get(key);
    if (useS === void 0) {
      useS = true;
      let prev = null;
      for (let k = 0; k < 5; k++) {
        const v = ordBFSList(expandLimitBFS(e, k));
        if (cmpON(v, V) >= 0 || prev && cmpON(v, prev) <= 0) {
          useS = false;
          break;
        }
        prev = v;
      }
      if (structuralOkCache.size > 2e4) structuralOkCache.clear();
      structuralOkCache.set(key, useS);
    }
    if (useS) {
      const c = expandLimitBFS(e, idx);
      if (cmpON(ordBFSList(c), V) < 0) return c;
    }
    return exactTerm(idx);
  };
  var FS_equiv = {
    "\u590D\u5236\u5757\u4E0D\u542B\u672B\u9879n\u6B21": (e, index) => {
      if (e === "Limit") return exactSeqOfOrd(omegaPow(ON.nat(index + 1)));
      if (!isLimitBFS(e)) return predecessorBFS(e);
      const unit = e.slice(0, -1);
      return [...unit.slice(0, Math.max(0, unit.length - 1)).map(cloneTree), ...Array.from({ length: index }, () => unit[unit.length - 1]).map(cloneTree)];
    },
    "\u6587\u6863\u6781\u9650\u7EA7\u6570\u524D\u4E09\u9879\u4F5CLimit\u8D77\u70B9": (e, index) => {
      if (e !== "Limit") return FS(e, index);
      const lims = [
        [0, 1, 2],
        [[0], [0, 1], [0, 1, 2]],
        [[[0]], [[0], [0, 1]], [0, 1, 2]]
      ];
      if (index < lims.length) return lims[index].map(cloneTree);
      return exactSeqOfOrd(omegaPow(ON.nat(index + 1)));
    }
  };
  var bFOS = {
    id: "bfos",
    name: "bFOS (bidimensionalized FOS)",
    simple_name: "bFOS",
    category_id: "category-bfos",
    description: "\u4E8C\u7EF4\u5316\u57FA\u672C\u5E8F\u6570\u5E8F\u5217\uFF0820240304\uFF09\uFF1A0\u9636\u5143\u7D20\u4E3A\u5E8F\u5217\u672C\u4F53\uFF0C\u652F\u6301 k\u9636\u6B21\u5143\u7D20/\u6B21\u5E8F\u5217\u3001\u9876\u5E8F\u5217\u3001k\u9636\u540E\u7EE7\u3001\u9636\u6570\u5224\u5B9A\u3001\u574F\u6839\u5BFB\u627E\u4E0E\u91CD\u5408\u52A0\u6CD5 a+\u209Ab\u3002",
    display: { plain: display, from_display },
    is_limit: isLimitBFS,
    compare: compareBFS,
    FS,
    FS_equiv,
    display_equiv: {
      natural: {
        plain: (e) => e === "Limit" ? "Limit" : e.length > 0 && e.every((x) => typeof x === "number") ? String(e.length - 1) : display(e),
        from_display,
        name: "\u81EA\u7136\u6570\u7B80\u5199\u663E\u793A"
      }
    },
    init: () => ["Limit"],
    debug: { seqOrder, kthSubElem, kthSubsequence, topSequence, kthSuccessor, overlapAdd }
  };
  function seqOrder(e) {
    return seqOrderBFS(e);
  }

  // ../../../../.doubao/agent_mode/workspace/fos_work/exp_entries/bfos.ts
  var n = bFOS;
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
