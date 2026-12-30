"use strict";
(() => {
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

  // ../ne-rewritten/src/notations/PMPN/pmpn_common.ts
  function cloneItem(it) {
    return { a: it.a, b: it.b, c: it.c, v: it.v };
  }
  function cloneCol(col) {
    return col.map(cloneItem);
  }
  function ordCmp(x, y) {
    for (let i = 0; i < 3; i++) {
      if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
    }
    return 0;
  }
  function itemOrdC(it, kind) {
    return kind === "h" ? [it.a, it.b, it.c] : [it.b, it.a, it.c];
  }
  function posOrd(it, kind) {
    return kind === "h" ? [it.a, it.b, 0] : [it.b, it.a, 0];
  }
  function itemToRef(colX, idx, col) {
    const it = col[idx];
    return { colX, a: it.a, b: it.b, c: it.c, v: it.v, found: true, itemIndex: idx };
  }
  function getItemAt(root, colX, a, b, c) {
    if (a === 0 && b === 0) {
      return { colX, a: 0, b: 0, c, v: Math.max(0, colX - 1), found: true, virtual: true };
    }
    if (colX < 1 || colX > root.length) return null;
    const col = root[colX - 1];
    let foundIdx = -1;
    for (let i = col.length - 1; i >= 0; i--) {
      if (col[i].a === a && col[i].b === b && col[i].c === c) {
        foundIdx = i;
        break;
      }
    }
    if (foundIdx >= 0) return itemToRef(colX, foundIdx, col);
    return null;
  }
  function rightLegChain(root, start, rightLegFn, maxSteps = 1e5) {
    const out = [];
    let cur = rightLegFn(start);
    let g = 0;
    while (cur && g++ < maxSteps) {
      out.push(cur);
      cur = rightLegFn(cur);
    }
    return out;
  }
  function extractParenBlocks(s) {
    const t = s.trim();
    if (t === "Limit") return null;
    const blocks = [];
    let depth = 0, start = -1;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (ch === "(") {
        if (depth === 0) start = i + 1;
        depth++;
      } else if (ch === ")") {
        depth--;
        if (depth === 0) blocks.push(t.slice(start, i));
        else if (depth < 0) throw new Error("Unbalanced parentheses in PMPN expression");
      }
    }
    if (depth !== 0) throw new Error("Unbalanced parentheses");
    if (blocks.length === 0 && t !== "0") {
      return [t];
    }
    return blocks;
  }
  function parsePPMColumn(cs) {
    const s = cs.trim();
    if (s === "" || s === "0") return [];
    const col = [];
    let b = 0, a = 1;
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "'" || ch === "*") {
        b++;
        a = 1;
        i++;
        continue;
      }
      if (ch === "/") {
        a++;
        i++;
        continue;
      }
      if (ch === ",") {
        let j = i;
        while (j < s.length && s[j] === ",") j++;
        const c = j - i;
        let k = j;
        while (k < s.length && /[0-9]/.test(s[k])) k++;
        const vStr = s.slice(j, k);
        if (vStr.length === 0) {
          i = j;
          continue;
        }
        col.push({ a, b, c, v: parseInt(vStr, 10) });
        i = k;
        continue;
      }
      if (/[0-9]/.test(ch)) {
        let k = i;
        while (k < s.length && /[0-9]/.test(s[k])) k++;
        col.push({ a, b, c: 0, v: parseInt(s.slice(i, k), 10) });
        i = k;
        continue;
      }
      i++;
    }
    return col;
  }
  function parsePMP(exprStr, kind) {
    if (kind === "h") return parseHPM(exprStr);
    const blocks = extractParenBlocks(exprStr);
    if (!blocks) return "Limit";
    return blocks.map(parsePPMColumn);
  }
  function displayPPMColumn(col) {
    if (col.length === 0) return "0";
    const sorted = [...col].sort((x, y) => x.b !== y.b ? x.b - y.b : x.a !== y.a ? x.a - y.a : x.c - y.c);
    const groups = [];
    for (const it of sorted) {
      const last = groups[groups.length - 1];
      if (last && last.a === it.a && last.b === it.b) last.items.push(it);
      else groups.push({ a: it.a, b: it.b, items: [it] });
    }
    let out = "";
    let prevB = 0, prevA = 1, first = true;
    for (const g of groups) {
      if (g.b > prevB) {
        out += "'".repeat(g.b - prevB);
        prevA = 1;
        if (g.a > 1) {
          out += "/".repeat(g.a - 1);
          prevA = g.a;
        }
        prevB = g.b;
      } else if (g.a > prevA || !first) {
        const da = g.a - prevA;
        if (da > 0) out += "/".repeat(da);
      }
      prevA = g.a;
      prevB = g.b;
      first = false;
      for (const it of g.items) {
        out += ",".repeat(it.c) + String(it.v);
      }
    }
    return out;
  }
  function displayPMP(e, kind) {
    if (kind === "h") return displayHPM(e);
    if (e === "Limit") return "Limit";
    if (e.length === 0) return "(0)";
    return e.map((col) => "(" + displayPPMColumn(col) + ")").join("");
  }
  function parseHPMColumn(cs) {
    const s = cs.trim();
    if (s === "" || s === "0") return [];
    const col = [];
    let a = 1, lastSlash = -1;
    let i = 0;
    while (i < s.length) {
      if (s[i] === "/") {
        lastSlash = i;
        a = 1;
        a = s.slice(0, i + 1).split("").filter((c) => c === "/").length + 1;
        i++;
        continue;
      }
      if (s[i] === ",") {
        let j = i;
        while (j < s.length && s[j] === ",") j++;
        const c = j - i;
        let k = j;
        while (k < s.length && /[0-9]/.test(s[k])) k++;
        if (k === j) {
          i = j;
          continue;
        }
        const segment = s.slice(lastSlash + 1, i);
        const b = segment.split("").filter((ch) => ch === "'").length + 1;
        col.push({ a, b, c, v: parseInt(s.slice(j, k), 10) });
        i = k;
        continue;
      }
      if (/[0-9]/.test(s[i])) {
        let k = i;
        while (k < s.length && /[0-9]/.test(s[k])) k++;
        const segment = s.slice(lastSlash + 1, i);
        const b = segment.split("").filter((ch) => ch === "'").length + 1;
        col.push({ a, b, c: 0, v: parseInt(s.slice(i, k), 10) });
        i = k;
        continue;
      }
      i++;
    }
    return col;
  }
  function parseHPM(s) {
    const blocks = extractParenBlocks(s);
    if (!blocks) return "Limit";
    return blocks.map(parseHPMColumn);
  }
  function displayHPMColumn(col) {
    if (col.length === 0) return "0";
    const sorted = [...col].sort((x, y) => x.a !== y.a ? x.a - y.a : x.b !== y.b ? x.b - y.b : x.c - y.c);
    let out = "";
    let curA = 1, curB = 1, first = true;
    for (const it of sorted) {
      if (first) {
        if (it.a > 1) out += "/".repeat(it.a - 1);
        if (it.b > 1) out += "'".repeat(it.b - 1);
        first = false;
      } else if (it.a > curA) {
        out += "/".repeat(it.a - curA);
        if (it.b > 1) out += "'".repeat(it.b - 1);
      } else if (it.b > curB) {
        out += "'".repeat(it.b - curB);
      }
      curA = it.a;
      curB = it.b;
      out += ",".repeat(it.c) + String(it.v);
    }
    return out;
  }
  function displayHPM(e) {
    if (e === "Limit") return "Limit";
    if (e.length === 0) return "(0)";
    return e.map((col) => "(" + displayHPMColumn(col) + ")").join("");
  }
  function sortColumnInPlace(col, kind) {
    col.sort((x, y) => {
      const cx = posOrd(x, kind), cy = posOrd(y, kind);
      const c = ordCmp(cx, cy);
      if (c !== 0) return c;
      if (x.c !== y.c) return x.c - y.c;
      return x.v - y.v;
    });
  }

  // ../ne-rewritten/src/notations/PMPN/hpmpn.ts
  var naturalLimitItems = (cols) => cols.reduce((s, c) => s + c.length, 0) + cols.length * 10 + 100;
  function makeHPContext(orig) {
    const posItems = (colX, a, b) => {
      if (a === 0) return [];
      if (colX < 1 || colX > orig.length) return [];
      return orig[colX - 1].filter((it) => it.a === a && it.b === b);
    };
    const comparePosItems = (A, B) => {
      const cs = /* @__PURE__ */ new Set([...A.map((x) => x.c), ...B.map((x) => x.c)]);
      const sc = [...cs].sort((a, b) => a - b);
      for (const c of sc) {
        const va = A.find((x) => x.c === c)?.v ?? 0;
        const vb = B.find((x) => x.c === c)?.v ?? 0;
        if (va !== vb) return va < vb ? -1 : 1;
      }
      return 0;
    };
    const posEmpty = (colX, a, b) => posItems(colX, a, b).length === 0;
    const posEqual = (c1, a1, b1, c2, a2, b2) => {
      return comparePosItems(posItems(c1, a1, b1), posItems(c2, a2, b2)) === 0;
    };
    const posGt = (c1, a1, b1, c2, a2, b2) => {
      return comparePosItems(posItems(c1, a1, b1), posItems(c2, a2, b2)) > 0;
    };
    const refOfItemAt = (colX, idx) => itemToRef(colX, idx, orig[colX - 1]);
    const parentFn = (r) => {
      if (r.a === 0) {
        if (r.colX <= 1) return null;
        return { colX: r.colX - 1, a: 0, b: r.b, c: r.c, v: r.colX - 2, found: true, virtual: true };
      }
      const nCol = r.v;
      if (r.a === 1) {
        const found = getItemAt(orig, nCol, 1, r.b, r.c);
        if (found) return found;
        return { colX: Math.max(1, nCol), a: 1, b: r.b, c: r.c, v: nCol, found: false };
      }
      const rl = rightLegFn(r);
      let startCol = nCol, mInit = r.a - 1, foundStart = null;
      if (rl) {
        let anc = rl;
        let g = 0;
        while (anc && g++ < naturalLimitItems(orig)) {
          if (anc.colX === nCol) {
            foundStart = anc;
            break;
          }
          anc = anc.found ? parentFn(anc) : null;
        }
      }
      if (foundStart) {
        startCol = foundStart.colX;
        mInit = foundStart.a;
      } else {
        if (nCol >= 1 && nCol <= orig.length) {
          const cand = orig[nCol - 1].filter((it) => it.b === r.b && it.c === r.c);
          if (cand.length) mInit = Math.max(...cand.map((it) => it.a));
        }
      }
      void startCol;
      let m = mInit;
      let lastRef = null;
      for (let step = 0; step < 30; step++) {
        const anchor = getItemAt(orig, nCol, m, r.b, r.c);
        const anchorRef = anchor ?? { colX: Math.max(1, nCol), a: m, b: r.b, c: r.c, v: nCol, found: false };
        const up = rightLegFn(anchorRef);
        const m1 = up ? up.a : m;
        lastRef = { colX: Math.max(1, nCol), a: m1, b: r.b, c: r.c, v: nCol, found: !!up, itemIndex: up?.itemIndex };
        if (posEqual(nCol, m1, r.b + 1, r.colX, r.a, r.b + 1)) {
          return { colX: Math.max(1, nCol), a: m1, b: r.b, c: r.c, v: nCol, found: !!up, itemIndex: up?.itemIndex };
        }
        if (posGt(nCol, m1, r.b + 1, r.colX, r.a, r.b + 1)) {
          return { colX: Math.max(1, nCol), a: m1 - 0.5, b: r.b, c: r.c, v: nCol, found: false };
        }
        if (up && m1 !== m) {
          m = m1;
        } else {
          const anchorIdx = up?.itemIndex;
          if (anchorIdx === void 0) break;
          const prevCands = orig[Math.max(1, nCol) - 1]?.filter((it) => it.b === r.b && it.c === r.c && it.a < m1) ?? [];
          if (!prevCands.length) break;
          m = Math.max(...prevCands.map((it) => it.a));
        }
      }
      let L = mInit;
      if (nCol >= 1 && nCol <= orig.length) {
        for (const it of orig[nCol - 1]) if (it.b === r.b && it.a > L) L = it.a;
      }
      void lastRef;
      return { colX: Math.max(1, nCol), a: L + 1, b: r.b, c: r.c, v: nCol, found: false };
    };
    const rightLegInHyperRow = (colX, it, orderFilter) => {
      if (colX < 1 || colX > orig.length) return null;
      const col = orig[colX - 1];
      const cIt = itemOrdC(it, "h");
      let best = null, bestC = null;
      for (let i = 0; i < col.length; i++) {
        const y = col[i];
        if (y.b !== it.b) continue;
        if (orderFilter !== void 0 && y.c !== orderFilter) continue;
        const cy = itemOrdC(y, "h");
        if (ordCmp(cy, cIt) >= 0) continue;
        let hasAnc = colX === it.v;
        let curP = parentFn(itemToRef(colX, i, col));
        let g = 0;
        while (!hasAnc && curP && g++ < naturalLimitItems(orig)) {
          if (curP.colX === it.v) hasAnc = true;
          curP = curP.found ? parentFn(curP) : null;
        }
        if (!hasAnc) continue;
        if (!bestC || ordCmp(cy, bestC) > 0) {
          best = itemToRef(colX, i, col);
          bestC = cy;
        }
      }
      return best;
    };
    const rightLegFn = (r) => rightLegInHyperRow(r.colX, r);
    const sameOrderRightLeg = (r) => {
      const chain = rightLegChain(orig, r, rightLegFn, naturalLimitItems(orig));
      let best = null;
      for (const x of chain) {
        if (x.c !== r.c) continue;
        if (!best || ordCmp(itemOrdC(x, "h"), itemOrdC(best, "h")) > 0) best = x;
      }
      return best ?? rightLegInHyperRow(r.colX, r, r.c);
    };
    const leftLegFn = (r) => {
      const colX = r.colX, a = r.a, b = r.b, k = r.c, rv = r.v;
      if (a === 1 && k === 1) {
        const targetCol = Math.max(1, colX - 1);
        return { colX: targetCol, a: 0, b, c: 1, v: Math.max(0, targetCol - 1), found: true, virtual: true };
      }
      if (posEmpty(colX, a, b + 1)) {
        if (k === 1) {
          let L = k;
          if (rv >= 1 && rv <= orig.length) {
            const cand = orig[rv - 1].filter((it) => it.a === Math.max(1, a - 1) && it.b === b);
            if (cand.length) L = Math.max(...cand.map((it) => it.c));
          }
          const ex2 = getItemAt(orig, rv, Math.max(1, a - 1), b, L);
          return ex2 ?? { colX: Math.max(1, rv), a: Math.max(1, a - 1), b, c: L, v: rv, found: false };
        }
        if (k === 2) {
          const ex2 = getItemAt(orig, rv, a, b, 1);
          return ex2 ?? { colX: Math.max(1, rv), a, b, c: 1, v: rv, found: false };
        }
        const itemAt1 = getItemAt(orig, colX, a, b + 1, 1);
        let sLabel = rv, dCoord = a - 1;
        if (itemAt1) {
          const p1 = parentFn(itemAt1);
          if (p1) {
            sLabel = p1.colX;
            dCoord = p1.a;
          }
        } else {
          const pseudo = { colX, a, b: b + 1, c: 1, v: Math.max(1, rv), found: false };
          const p1 = parentFn(pseudo);
          if (p1) {
            sLabel = p1.colX;
            dCoord = p1.a;
          }
        }
        void sLabel;
        if (rv >= 1 && rv <= orig.length) {
          const col = orig[rv - 1];
          const cIt = itemOrdC(r, "h");
          let best = null, bestC = null;
          for (let i = 0; i < col.length; i++) {
            const y = col[i];
            if (y.c !== k || y.b !== b) continue;
            const cy = itemOrdC(y, "h");
            if (ordCmp(cy, cIt) >= 0) continue;
            if (!bestC || ordCmp(cy, bestC) > 0) {
              best = itemToRef(rv, i, col);
              bestC = cy;
            }
          }
          if (best) return best;
        }
      }
      if (rv >= 1 && rv <= orig.length) {
        const col = orig[rv - 1];
        const cIt = itemOrdC(r, "h");
        let best = null, bestC = null;
        for (let i = 0; i < col.length; i++) {
          const y = col[i];
          if (y.c !== k) continue;
          const cy = itemOrdC(y, "h");
          if (ordCmp(cy, cIt) >= 0) continue;
          if (!bestC || ordCmp(cy, bestC) > 0) {
            best = itemToRef(rv, i, col);
            bestC = cy;
          }
        }
        if (best) return best;
      }
      const ex = getItemAt(orig, rv, a, b, k);
      return ex ?? { colX: Math.max(1, rv), a: Math.max(1, a), b, c: k, v: rv, found: false };
    };
    const candidateLastItems = () => {
      if (orig.length === 0) return [];
      const lastColX = orig.length;
      const lastCol = orig[lastColX - 1];
      const bs = [...new Set(lastCol.map((it) => it.b))].sort((x, y) => x - y);
      const out = [];
      for (const b of bs) {
        const rowsWithB = lastCol.filter((it) => it.b === b);
        if (!rowsWithB.length) continue;
        const L1 = Math.max(...rowsWithB.map((it) => it.a));
        const atL1 = rowsWithB.filter((it) => it.a === L1);
        const L2 = Math.max(...atL1.map((it) => it.c));
        const idxMax = lastCol.findIndex((it) => it.b === b && it.a === L1 && it.c === L2);
        out.push({ ref: itemToRef(lastColX, idxMax, lastCol), a: L1, b, c: L2 });
        const idx2 = lastCol.findIndex((it) => it.b === b && it.a === L1 && it.c === 2);
        if (idx2 >= 0 && idx2 !== idxMax) out.push({ ref: itemToRef(lastColX, idx2, lastCol), a: L1, b, c: 2 });
      }
      return out;
    };
    const pickLastItem = () => {
      const cands = candidateLastItems();
      if (!cands.length) return null;
      const c2WithParent = [];
      for (const c of cands) {
        if (c.c === 2) {
          const p = parentFn(c.ref);
          if (p) c2WithParent.push(c.ref);
        }
      }
      const pool = c2WithParent.length ? c2WithParent : cands.map((x) => x.ref);
      let best = pool[0], bestC = itemOrdC(best, "h");
      for (const r of pool) {
        const cr = itemOrdC(r, "h");
        if (c2WithParent.length ? ordCmp(cr, bestC) < 0 : ordCmp(cr, bestC) > 0) {
          best = r;
          bestC = cr;
        }
      }
      return best;
    };
    const hasParent = (r) => parentFn(r) !== null;
    return { posItems, posEmpty, parentFn, rightLegFn, sameOrderRightLeg, leftLegFn, candidateLastItems, pickLastItem, hasParent, comparePosItems };
  }
  function computeRootHP(ctx, last) {
    if (ctx.posEmpty(last.colX, last.a, last.b + 1)) {
      return ctx.parentFn(last) ?? ctx.leftLegFn(last);
    }
    return ctx.leftLegFn(last);
  }
  function positionKeysH(col) {
    const m = /* @__PURE__ */ new Map();
    for (const it of col) {
      const k = `${it.a}|${it.b}`;
      if (!m.has(k)) m.set(k, { a: it.a, b: it.b, posO: posOrd(it, "h") });
    }
    return [...m.values()].sort((x, y) => ordCmp(x.posO, y.posO));
  }
  function positionValueONHP(itA) {
    const byC = /* @__PURE__ */ new Map();
    for (const it of itA) {
      if (it.v <= 0 || it.c < 0) continue;
      byC.set(it.c, (byC.get(it.c) ?? 0) + it.v);
    }
    const cs = [...byC.entries()].filter(([, v]) => v > 0).sort((x, y) => y[0] - x[0]);
    return new ON(cs.map(([c, v]) => ({ e: ON.nat(c), c: v })));
  }
  function compareHPColumn(colA, colB) {
    const pa = positionKeysH(colA), pb = positionKeysH(colB);
    if (pa.length !== pb.length) return pa.length < pb.length ? -1 : 1;
    for (let k = 1; k <= pa.length; k++) {
      const x = pa[pa.length - k], y = pb[pb.length - k];
      const po = ordCmp(x.posO, y.posO);
      if (po !== 0) return po;
      const itsA = colA.filter((z) => z.a === x.a && z.b === x.b);
      const itsB = colB.filter((z) => z.a === y.a && z.b === y.b);
      const c = cmpON(positionValueONHP(itsA), positionValueONHP(itsB));
      if (c !== 0) return c;
    }
    if (colA.length !== colB.length) return colA.length < colB.length ? -1 : 1;
    const sa = [...colA].sort((u, v) => u.c - v.c || u.v - v.v || u.a - v.a || u.b - v.b);
    const sb = [...colB].sort((u, v) => u.c - v.c || u.v - v.v || u.a - v.a || u.b - v.b);
    for (let i = 0; i < sa.length; i++) {
      if (sa[i].c !== sb[i].c) return sa[i].c < sb[i].c ? -1 : 1;
      if (sa[i].v !== sb[i].v) return sa[i].v < sb[i].v ? -1 : 1;
      if (sa[i].a !== sb[i].a) return sa[i].a < sb[i].a ? -1 : 1;
      if (sa[i].b !== sb[i].b) return sa[i].b < sb[i].b ? -1 : 1;
    }
    return 0;
  }
  function compareHPM(a, b) {
    if (a === "Limit" && b === "Limit") return 0;
    if (a === "Limit") return 1;
    if (b === "Limit") return -1;
    if (a.length !== b.length) return a.length < b.length ? -1 : 1;
    for (let i = a.length - 1; i >= 0; i--) {
      const c = compareHPColumn(a[i], b[i]);
      if (c !== 0) return c;
    }
    return 0;
  }
  function predecessorHP(e) {
    const out = e.map(cloneCol);
    for (let i = out.length - 1; i >= 0; i--) {
      if (out[i].length) {
        out[i].pop();
        if (out[i].length === 0 && out.length > 1) out.pop();
        return out.length ? out : [[]];
      }
    }
    return [[]];
  }
  function infinityHPF(k) {
    const root = [[]];
    if (k <= 0) return root;
    for (let j = 1; j <= k; j++) {
      const col = [{ a: 1, b: 1, c: 1, v: j }, { a: 1, b: 1, c: 2, v: j }];
      if (j >= 2) for (let b = 2; b <= j; b++) col.push({ a: 1, b, c: 1, v: j });
      root.push(col);
    }
    return root;
  }
  function isLimitHP(e) {
    if (e === "Limit") return false;
    if (e.length <= 1 || e[e.length - 1].length === 0) return false;
    const ctx = makeHPContext(e);
    const last = ctx.pickLastItem();
    if (!last || last.c <= 0) return false;
    const root = computeRootHP(ctx, last);
    return !!root;
  }
  function itemsAtPosHP(w, posA, posB) {
    const out = [];
    for (const t of w.terms) {
      if (t.c <= 0) continue;
      if (t.e.isZero()) out.push({ a: posA, b: posB, c: 0, v: t.c });
      else if (t.e.terms.length === 1 && t.e.terms[0].e.isZero()) {
        out.push({ a: posA, b: posB, c: t.e.terms[0].c, v: t.c });
      }
    }
    return out;
  }
  function fallbackStructHP(a, index) {
    const out = a.map(cloneCol);
    const lastCol = out[out.length - 1];
    const positions = positionKeysH(lastCol);
    if (positions.length === 0) return predecessorHP(a);
    let targetPos = null;
    let targetValue = null;
    for (const pos of positions) {
      const items = lastCol.filter((it) => it.a === pos.a && it.b === pos.b);
      const raw = positionValueONHP(items);
      const lim = raw.isLimit() ? raw : new ON(raw.terms.filter((t) => !t.e.isZero()).map((t) => ({ ...t })));
      if (lim.isLimit()) {
        targetPos = pos;
        targetValue = lim;
        break;
      }
    }
    if (!targetPos || !targetValue) return predecessorHP(a);
    const rebuilt = itemsAtPosHP(fsOrdinal(targetValue, index), targetPos.a, targetPos.b);
    if (rebuilt.length === 0) return predecessorHP(a);
    out[out.length - 1] = [...lastCol.filter((it) => !(it.a === targetPos.a && it.b === targetPos.b)).map(cloneItem), ...rebuilt];
    sortColumnInPlace(out[out.length - 1], "h");
    return out;
  }
  function fsHP(a, index) {
    const i = Math.max(0, Math.floor(index));
    if (a === "Limit") return infinityHPF(i);
    if (!isLimitHP(a)) return predecessorHP(a);
    return fallbackStructHP(a, i);
  }
  var category_hpmpn = {
    id: "category-hpmpn",
    name: "hPMPN",
    description: "hypervariance Progressive-mountain parallel Notation"
  };
  var HPM = {
    id: "hpmpn-20260215",
    name: "hPMPN (20260215)",
    simple_name: "hPMPN",
    category_id: category_hpmpn.id,
    description: "hypervariance PMPN 20260215\uFF1A\u8D85\u884C\u53F3\u817F\u3001\u7279\u6B8A\u7236\u9879(\u542B m1-1+\u03B5 \u5750\u6807)\u3001\u975E\u5C3E\u90E8\u53EF\u9009\u672B\u9879\u3001\u9006\u63D0\u5347\u9879\u3001\u5C3E\u6839\u9879\u4E0E\u53CC\u5206\u652F\u672B\u5217\u5C55\u5F00\u3002",
    display: { plain: (e) => displayPMP(e, "h"), from_display: (s) => parsePMP(s, "h") },
    is_limit: (e) => e === "Limit" || isLimitHP(e),
    compare: compareHPM,
    FS: fsHP,
    FS_equiv: {
      "\u57FA\u672C\u5217\u4E0B\u6807n\u4ECE1\u8D77": (a, i) => fsHP(a, i + 1)
    },
    init: () => ["Limit"]
  };

  // ../../../../.doubao/agent_mode/workspace/fos_work/exp_entries/hpmpn-20260215.ts
  var n = HPM;
  window.FOS2_NOTATIONS = window.FOS2_NOTATIONS || [];
  window.FOS2_NOTATIONS.push({
    group: "hPMPN",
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
