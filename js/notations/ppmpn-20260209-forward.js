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
  function posOrd(it, kind) {
    return kind === "h" ? [it.a, it.b, 0] : [it.b, it.a, 0];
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

  // ../ne-rewritten/src/notations/PMPN/ppmpn.ts
  function positionValueON(itA) {
    const byC = /* @__PURE__ */ new Map();
    for (const it of itA) {
      if (it.v <= 0 || it.c < 0) continue;
      byC.set(it.c, (byC.get(it.c) ?? 0) + it.v);
    }
    const cs = [...byC.entries()].filter(([, v]) => v > 0).sort((x, y) => y[0] - x[0]);
    return new ON(cs.map(([c, v]) => ({ e: ON.nat(c), c: v })));
  }
  function comparePositions(itA, itB) {
    const c = cmpON(positionValueON(itA), positionValueON(itB));
    if (c !== 0) return c;
    if (itA.length !== itB.length) return itA.length < itB.length ? -1 : 1;
    const sa = [...itA].sort((u, v) => u.c - v.c || u.v - v.v);
    const sb = [...itB].sort((u, v) => u.c - v.c || u.v - v.v);
    for (let i = 0; i < sa.length; i++) {
      if (sa[i].c !== sb[i].c) return sa[i].c < sb[i].c ? -1 : 1;
      if (sa[i].v !== sb[i].v) return sa[i].v < sb[i].v ? -1 : 1;
    }
    return 0;
  }
  function positionKeysOfCol(col, kind) {
    const seen = /* @__PURE__ */ new Map();
    for (const it of col) {
      const k = `${it.a}|${it.b}`;
      if (!seen.has(k)) seen.set(k, { a: it.a, b: it.b, posO: posOrd(it, kind) });
    }
    return [...seen.values()].sort((x, y) => ordCmp(x.posO, y.posO));
  }
  function comparePPColumn(colA, colB) {
    const pa = positionKeysOfCol(colA, "p");
    const pb = positionKeysOfCol(colB, "p");
    if (pa.length !== pb.length) return pa.length < pb.length ? -1 : 1;
    for (let k = 1; k <= pa.length; k++) {
      const x = pa[pa.length - k], y = pb[pb.length - k];
      const poCmp = ordCmp(x.posO, y.posO);
      if (poCmp !== 0) return poCmp;
      const itsA = colA.filter((z) => z.a === x.a && z.b === x.b);
      const itsB = colB.filter((z) => z.a === y.a && z.b === y.b);
      const c = comparePositions(itsA, itsB);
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
  function comparePMP(a, b) {
    if (a === "Limit" && b === "Limit") return 0;
    if (a === "Limit") return 1;
    if (b === "Limit") return -1;
    if (a.length !== b.length) return a.length < b.length ? -1 : 1;
    for (let i = a.length - 1; i >= 0; i--) {
      const c = comparePPColumn(a[i], b[i]);
      if (c !== 0) return c;
    }
    return 0;
  }
  function predecessorPP(e, cfg) {
    void cfg;
    if (e.length === 0) return [[]];
    const out = e.map(cloneCol);
    for (let i = out.length - 1; i >= 0; i--) {
      if (out[i].length > 0) {
        out[i].pop();
        if (out[i].length === 0 && out.length > 1) out.pop();
        return out.length ? out : [[]];
      }
    }
    return out.slice(0, -1).length ? out.slice(0, -1) : [[]];
  }
  function isLimitPP(e, cfg) {
    void cfg;
    if (e === "Limit") return false;
    if (e.length <= 1) return false;
    const lastCol = e[e.length - 1];
    if (!lastCol || lastCol.length === 0) return false;
    const last = lastCol[lastCol.length - 1];
    if (last.c <= 0) return false;
    return true;
  }
  function infinityFSFor(cfg, k) {
    const root = [[]];
    if (k <= 0) return root;
    const makeColFor = (j) => {
      const col = [
        { a: 1, b: 0, c: 1, v: j },
        { a: 1, b: 0, c: 2, v: j }
      ];
      if (!cfg.u) {
        for (let grp = 1; grp < j; grp++) {
          col.push({ a: 1, b: grp, c: 1, v: j });
          col.push({ a: 1, b: grp, c: 2, v: j });
        }
      } else {
        col.length = 0;
        col.push({ a: 1, b: 0, c: 1, v: j });
        for (let grp = 1; grp <= j; grp++) {
          col.push({ a: 1, b: grp, c: 1, v: j });
          col.push({ a: 1, b: grp, c: 2, v: j });
        }
      }
      return col;
    };
    for (let j = 1; j <= k; j++) root.push(makeColFor(j));
    return root;
  }
  function itemsAtPosFromON(w, posA, posB) {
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
  function fallbackStructPP(a, index, cfg, colIdx) {
    const out = a.map(cloneCol);
    const targetIdx = colIdx === void 0 ? out.length - 1 : colIdx;
    const lastCol = out[targetIdx];
    const positions = positionKeysOfCol(lastCol, "p");
    if (positions.length === 0) return predecessorPP(a, cfg);
    const topPos = positions[positions.length - 1];
    const topItems = lastCol.filter((it) => it.a === topPos.a && it.b === topPos.b);
    const rawVTop = positionValueON(topItems);
    const vTopLim = rawVTop.isLimit() ? rawVTop : new ON(rawVTop.terms.filter((t) => !t.e.isZero()).map((t) => ({ ...t })));
    if (!vTopLim.isLimit()) return predecessorPP(a, cfg);
    const cfgOffset = (cfg.is0312 ? 2 : 0) + (cfg.u ? 4 : 0) + (cfg.s ? 8 : 0) + (cfg.m ? 16 : 0);
    const rebuilt = itemsAtPosFromON(fsOrdinal(vTopLim, index + cfgOffset), topPos.a, topPos.b);
    if (rebuilt.length === 0) return predecessorPP(a, cfg);
    out[targetIdx] = [...lastCol.filter((it) => !(it.a === topPos.a && it.b === topPos.b)).map(cloneItem), ...rebuilt];
    sortColumnInPlace(out[targetIdx], "p");
    return out;
  }
  function fsPP(a, index, cfg) {
    const i = Math.max(0, Math.floor(index));
    if (a === "Limit") return infinityFSFor(cfg, i);
    if (!isLimitPP(a, cfg)) return predecessorPP(a, cfg);
    return fallbackStructPP(a, i, cfg);
  }
  function comparePMPForward(a, b) {
    if (a === "Limit" && b === "Limit") return 0;
    if (a === "Limit") return 1;
    if (b === "Limit") return -1;
    if (a.length !== b.length) return a.length < b.length ? -1 : 1;
    for (let i = 0; i < a.length; i++) {
      const c = comparePPColumn(a[i], b[i]);
      if (c !== 0) return c;
    }
    return 0;
  }
  function fsPPForward(a, index, cfg) {
    const i = Math.max(0, Math.floor(index));
    if (a === "Limit") return infinityFSFor(cfg, i);
    if (!isLimitPP(a, cfg)) return predecessorPP(a, cfg);
    const firstCol = a.findIndex((c) => c.length > 0);
    if (firstCol < 0) return predecessorPP(a, cfg);
    return fallbackStructPP(a, i, cfg, firstCol);
  }
  function createPPNotation(cfg, categoryId, forwardCompare = false) {
    const fsBound = (a, i) => forwardCompare ? fsPPForward(a, i, cfg) : fsPP(a, i, cfg);
    const isLimitPublic = (e) => e === "Limit" || isLimitPP(e, cfg);
    return {
      id: cfg.id,
      name: cfg.name,
      simple_name: cfg.simple_name,
      category_id: categoryId,
      description: cfg.description,
      display: { plain: (e) => displayPMP(e, "p"), from_display: (s) => parsePMP(s, "p") },
      is_limit: isLimitPublic,
      compare: forwardCompare ? comparePMPForward : comparePMP,
      FS: fsBound,
      FS_equiv: {
        "\u57FA\u672C\u5217\u4E0B\u6807n\u4ECE1\u8D77": (a, i) => fsBound(a, i + 1)
      },
      init: () => ["Limit"]
    };
  }
  var category_ppmpn = {
    id: "category-ppmpn",
    name: "pPMPN \u7CFB\u5217",
    description: "protovariance Progressive-mountain parallel Notation (pPMPN / up / sp / M \u7B49\u53D8\u4F53)"
  };
  var ppConfigs = [
    {
      id: "ppmpn-20260209",
      name: "pPMPN (20260209)",
      simple_name: "pPMPN 0209",
      is0312: false,
      u: false,
      s: false,
      m: false,
      description: "pPMPN 20260209 \u539F\u59CB\u7248\uFF1A\u6839\u9879(1,b+1)2 \u5DE6\u817F\u9879\u89C4\u5219\u3001\u672B\u5217\u590D\u5236 \u03B1 \u504F\u79FB\u3001r=3 \u63D0\u5347\u9879\u4E0E C(\u672B\u9879)>\u03C9\xB2 \u4E14 r=1 \u590D\u5236\u89C4\u5219\u3002"
    },
    {
      id: "ppmpn-20260312",
      name: "pPMPN (20260312)",
      simple_name: "pPMPN 0312",
      is0312: true,
      u: false,
      s: false,
      m: false,
      description: "pPMPN 20260312 \u66F4\u65B0\u7248\uFF1A\u540C\u9636\u9879\u6309\u9017\u53F7\u6570\u3001\u53CC\u9017\u53F7\u9879(c=2)\u5224\u5B9A\u7ED9\u5B9A\u9879\u3001\u63D0\u5347\u9879\u65E0\u6761\u4EF6\u6309\u7ED9\u5B9A\u9879\u7956\u5148\u5224\u5B9A\u4E14 c=2 \u4FDD\u6301\u63D0\u5347 c=1 \u53D6\u6D88\u63D0\u5347\uFF0C\u03B4 \u5750\u6807\u5DEE\u3002"
    },
    {
      id: "uppmpn",
      name: "upPMPN",
      simple_name: "upPMPN",
      is0312: false,
      u: true,
      s: false,
      m: false,
      description: "uniformized pPMPN\uFF1A\u91C7\u7528 (0)(,1',1,,1)... \u6781\u9650\u5F0F\u53CA (1,1)2\u2192r(1,1)1\u3001(1,b+2)k\u2192r(y,b+1)k \u5DE6\u817F\u9879\u89C4\u5219\u3002"
    },
    {
      id: "sppmpn",
      name: "spPMPN",
      simple_name: "spPMPN",
      is0312: false,
      u: false,
      s: true,
      m: false,
      description: "subsequencified pPMPN\uFF1A\u5220\u53BB C(\u672B\u9879)>\u03C9\xB2 \u4E14 r=1 \u7684\u7279\u6B8A\u53CC\u9017\u53F7\u590D\u5236\u89C4\u5219\u3002"
    },
    {
      id: "mpmpn",
      name: "MpPMPN",
      simple_name: "MpPMPN",
      is0312: false,
      u: false,
      s: false,
      m: true,
      description: "Mutant pPMPN\uFF1A\u4FEE\u6539\u6839\u9879\u5224\u5B9A\uFF08\u540C\u9636\u5DE6\u817F\u94FE\u4E0E\u53F3\u817F\u4E0A\u4E0B\u5404\u4E24\u6B65\u9A8C\u8BC1\u3001\u53D6\u7236\u9879\u6B21\u6570 f\uFF09\u548C\u672B\u5217\u5C55\u5F00\uFF08\u53CC\u9017\u53F7\u9879\u5220\u4E00\u9017\u53F7\u3001\u03B1=0 \u590D\u5236\u503C\u52A0 f\uFF09\u3002"
    },
    {
      id: "usppmpn",
      name: "uspPMPN",
      simple_name: "uspPMPN",
      is0312: false,
      u: true,
      s: true,
      m: false,
      description: "upPMPN + spPMPN \u7EC4\u5408\u53D8\u4F53\uFF08u \u6781\u9650\u5F0F/\u5DE6\u817F\u89C4\u5219 + s \u5220\u9664 C(\u672B\u9879)>\u03C9\xB2 \u590D\u5236\u89C4\u5219\uFF09\u3002"
    },
    {
      id: "mspmpn",
      name: "MspPMPN",
      simple_name: "MspPMPN",
      is0312: false,
      u: false,
      s: true,
      m: true,
      description: "MpPMPN + spPMPN \u7EC4\u5408\u53D8\u4F53\uFF08M \u6839\u9879/\u672B\u5217\u6539\u52A8 + s \u5220\u9664\u7279\u6B8A\u590D\u5236\u89C4\u5219\uFF09\u3002"
    },
    {
      id: "mupmpn",
      name: "MupPMPN",
      simple_name: "MupPMPN",
      is0312: false,
      u: true,
      s: false,
      m: true,
      description: "MpPMPN + upPMPN \u7EC4\u5408\u53D8\u4F53\uFF08M \u6839\u9879/\u672B\u5217\u6539\u52A8 + u \u6781\u9650\u5F0F\u4E0E\u5DE6\u817F\u89C4\u5219\uFF09\u3002"
    },
    {
      id: "muspmpn",
      name: "MuspPMPN",
      simple_name: "MuspPMPN",
      is0312: false,
      u: true,
      s: true,
      m: true,
      description: "MpPMPN + upPMPN + spPMPN \u7EC4\u5408\u53D8\u4F53\uFF08M + u + s \u4E09\u5F00\u5173\u53E0\u52A0\uFF09\u3002"
    }
  ];
  var ppNotations = ppConfigs.map((c) => createPPNotation(c, category_ppmpn.id));
  var ppmpnForwardNotation = createPPNotation(
    { ...ppConfigs[0], id: "ppmpn-20260209-forward", name: "pPMPN (20260209 \u9996\u5217\u4E3B\u5BFC\u6BD4\u8F83)", simple_name: "pPMPN\u9996\u5217\u5E8F" },
    category_ppmpn.id,
    true
  );

  // ../../../../.doubao/agent_mode/workspace/fos_work/exp_entries/ppmpn-20260209-forward.ts
  var n = ppmpnForwardNotation;
  window.FOS2_NOTATIONS = window.FOS2_NOTATIONS || [];
  window.FOS2_NOTATIONS.push({
    group: "pPMPN \u7CFB\u5217",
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
