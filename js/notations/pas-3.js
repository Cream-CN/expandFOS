"use strict";
(() => {
  // ../ne-rewritten/src/notations/PAS/pas3.ts
  function cloneItem(a) {
    return a.slice();
  }
  function cloneCol(c) {
    return c.map(cloneItem);
  }
  function compareItem(a, b) {
    if (a.length !== b.length) return a.length < b.length ? -1 : 1;
    for (let r = a.length - 1; r >= 0; r--) {
      if (a[r] !== b[r]) return a[r] < b[r] ? -1 : 1;
    }
    return 0;
  }
  function containsItem(b, a) {
    if (a.length === 0) return b.length >= 0;
    if (b.length === 0) return false;
    const n2 = Math.min(a.length, b.length);
    for (let r = 0; r < n2; r++) {
      if (b[r] < a[r]) return false;
    }
    if (b.length >= a.length) return true;
    return b[b.length - 1] > a[b.length - 1];
  }
  function addItem(a, b) {
    const out = a.slice();
    for (const v of b) {
      let pos = -1;
      for (let i = out.length - 1; i >= 0; i--) {
        if (out[i] === v) {
          pos = i;
          break;
        }
      }
      if (pos < 0) out.push(v);
      else out.splice(pos + 1, 0, v);
    }
    return out;
  }
  function cleanItem(a) {
    return a.filter((x) => x !== 0).map((x) => Math.max(1, x));
  }
  function postProcessCol(col) {
    const cleaned = col.map(cleanItem);
    const kept = [];
    for (const item of cleaned) {
      if (item.length === 0) continue;
      const prev = kept[kept.length - 1];
      if (!prev || !containsItem(prev, item)) kept.push(item);
    }
    return kept;
  }
  function comparePAS(a, b) {
    if (a === "Limit" && b === "Limit") return 0;
    if (a === "Limit") return 1;
    if (b === "Limit") return -1;
    const flatA = [];
    const flatB = [];
    for (const c of a) for (const it of c) flatA.push(it);
    for (const c of b) for (const it of c) flatB.push(it);
    const n2 = Math.min(flatA.length, flatB.length);
    for (let i = 0; i < n2; i++) {
      const c = compareItem(flatA[i], flatB[i]);
      if (c !== 0) return c;
    }
    if (flatA.length !== flatB.length) return flatA.length < flatB.length ? -1 : 1;
    const ca = a.map((c) => c.length);
    const cb = b.map((c) => c.length);
    for (let i = 0; i < Math.min(ca.length, cb.length); i++) if (ca[i] !== cb[i]) return ca[i] < cb[i] ? -1 : 1;
    return ca.length === cb.length ? 0 : ca.length < cb.length ? -1 : 1;
  }
  function displayItem(it) {
    return "(" + it.join(",") + ")";
  }
  function displayCol(col) {
    if (col.length === 0) return "0";
    return col.map(displayItem).join("");
  }
  function displayPAS(e) {
    if (e === "Limit") return "Limit";
    if (e.length === 0) return "0";
    return e.map(displayCol).join(",");
  }
  function parsePAS(s, postProcess = true) {
    const t = s.trim();
    if (t === "Limit") return "Limit";
    if (t === "" || t === "0") return [];
    const colStrs = [];
    let depth = 0, start = 0;
    for (let i = 0; i < t.length; i++) {
      if (t[i] === "(") depth++;
      else if (t[i] === ")") depth--;
      else if (t[i] === "," && depth === 0) {
        colStrs.push(t.slice(start, i).trim());
        start = i + 1;
      }
    }
    colStrs.push(t.slice(start).trim());
    const root = [];
    for (const cs of colStrs) {
      if (!cs || cs === "0") {
        root.push([]);
        continue;
      }
      const col = [];
      let i = 0;
      while (i < cs.length) {
        if (cs[i] !== "(") {
          i++;
          continue;
        }
        let d = 0, j = i;
        while (j < cs.length) {
          if (cs[j] === "(") d++;
          else if (cs[j] === ")") {
            d--;
            if (d === 0) break;
          }
          j++;
        }
        const inner = cs.slice(i + 1, j).trim();
        if (inner === "") col.push([]);
        else {
          const nums = inner.split(",").map((x) => {
            const v = Number(x.trim());
            return Number.isFinite(v) && v >= 0 ? Math.floor(v) : 1;
          });
          col.push(nums);
        }
        i = j + 1;
      }
      root.push(postProcess ? postProcessCol(col) : col);
    }
    return root;
  }
  var parentCache = /* @__PURE__ */ new Map();
  function makeCtx(root, cols, depth) {
    const nodes = [];
    for (let c = 0; c < root.length; c++) {
      const col = cols[c] ?? [];
      for (let p = 0; p < col.length; p++) {
        nodes.push({ id: `n${c}_${p}`, key: `${c}:${p}:o`, col: c, pos: p, order: nodes.length, item: col[p] });
      }
    }
    return { root, cols, nodes, memo: /* @__PURE__ */ new Map(), depth };
  }
  function virtualExpandedColForNode(node, ctx) {
    if (ctx.depth > 10) return ctx.cols[node.col] ? cloneCol(ctx.cols[node.col]) : [];
    const origRoot = ctx.root;
    const origCols = ctx.cols;
    const sub = buildCtxParents(ctx);
    const mu = sub.isMuNode(node) ? sub.parentNode(node) : null;
    let muBefore = null;
    for (const nd of ctx.nodes) {
      if (nd.order >= node.order) break;
      if (sub.isMuNode(nd)) muBefore = nd;
    }
    let refNode = muBefore;
    for (const nd of ctx.nodes) {
      if (nd.col !== node.col || nd.pos > node.pos) continue;
      const pnd = sub.parentNode(nd);
      if (muBefore && pnd && pnd.id === muBefore.id) refNode = nd;
    }
    const vcRef = refNode ? virtualColumnForNode(refNode, ctx) : ctx.cols[node.col] ? cloneCol(ctx.cols[node.col]) : [];
    void vcRef;
    const refVirtualCol = muBefore ? virtualColumnForNode(muBefore, ctx) : origCols[node.col] ? cloneCol(origCols[node.col]) : [];
    const truncRoot = origCols.slice(0, node.col).map(cloneCol);
    const curTrunc = (origCols[node.col] ?? []).slice(0, node.pos + 1).map(cloneItem);
    const replaced = curTrunc.map((it, idx) => idx < refVirtualCol.length ? cloneItem(refVirtualCol[idx]) : cloneItem(it));
    truncRoot.push(replaced.length ? replaced : [cloneItemSafe(node.item)]);
    const exp = expandPASOnce(truncRoot, 1, ctx.depth + 2);
    if (exp.length > 0 && exp[exp.length - 1].length > 0) return cloneCol(exp[exp.length - 1]);
    return replaced.length ? replaced : origCols[node.col] ? cloneCol(origCols[node.col]) : [cloneItemSafe(node.item)];
  }
  function cloneItemSafe(it) {
    return it ? it.slice() : [1];
  }
  function virtualColumnForNode(a, ctx) {
    if (ctx.depth > Math.max(10, ctx.root.length * 2 + 4)) return ctx.cols[a.col] ? cloneCol(ctx.cols[a.col]) : [];
    let curCols = ctx.cols.map(cloneCol);
    for (let iter = 0; iter < Math.max(5, ctx.cols.length * 2 + 4); iter++) {
      const subCtx = makeCtx(ctx.root, curCols, ctx.depth + 1);
      const target = subCtx.nodes.find((n2) => n2.col === a.col && n2.pos === Math.min(a.pos, Math.max(0, (curCols[a.col] ?? []).length - 1)));
      if (!target || target.item.length === 0) return curCols[a.col] ? cloneCol(curCols[a.col]) : [];
      const sub = buildCtxParents(subCtx);
      const mu = sub.muNode(target);
      if (!mu) {
        const p = sub.parentNode(target);
        if (!p) return curCols[a.col] ? cloneCol(curCols[a.col]) : [];
        const ve2 = virtualExpandedColForNode(p, subCtx);
        return ve2.length ? ve2 : cloneCol(curCols[a.col]);
      }
      const ve = virtualExpandedColForNode(mu, subCtx);
      curCols = curCols.map((c, idx) => idx === mu.col ? cloneCol(ve) : cloneCol(c));
    }
    return cloneCol(curCols[a.col] ?? []);
  }
  function parentInCtx(cur, ctx) {
    if (ctx.memo.has(cur.id)) return ctx.memo.get(cur.id);
    if (cur.item.length === 0) {
      ctx.memo.set(cur.id, null);
      return null;
    }
    const computeDepth = ctx._depth ?? 0;
    if (computeDepth > 30) return null;
    ctx._depth = computeDepth + 1;
    try {
      const ans = computeParentInCtx(cur, ctx, computeDepth);
      ctx.memo.set(cur.id, ans);
      return ans;
    } finally {
      ctx._depth = computeDepth;
    }
  }
  function computeParentInCtx(cur, ctx, depth) {
    if (cur.item.length === 0) return null;
    if (cur.pos === 0) {
      let found = null;
      for (const x of ctx.nodes) {
        if (x.col >= cur.col || x.pos !== 0) continue;
        if (x.item.length < cur.item.length) found = x;
      }
      return found;
    }
    let C = null;
    for (const x of ctx.nodes) {
      if (x.order >= cur.order) break;
      if (x.item.length === 0) continue;
      if (x.item[0] !== cur.item[0] - 1) continue;
      if (containsItem(cur.item, x.item)) C = x;
    }
    if (!C) return null;
    const chain = [C];
    for (let p = 1; p <= ctx.nodes.length + 1; p++) {
      const prevAnc = chain[p - 1];
      if (!prevAnc) break;
      let pAnc = chain[p];
      if (pAnc === void 0) {
        pAnc = parentInCtx(prevAnc, ctx);
        chain.push(pAnc);
      }
      const prevParent = parentInCtx(prevAnc, ctx);
      const hasFu = prevParent !== null && containsItem(prevAnc.item, prevParent.item);
      const hasMu = prevParent !== null && !containsItem(prevAnc.item, prevParent.item);
      if (hasFu) {
        const baseOrder = pAnc ? pAnc.order : prevAnc.order;
        const pool = ctx.nodes.filter((x) => x.order > baseOrder && x.id !== cur.id);
        const found = applyRuleOneOnPool(pool, cur.item, cur.pos + 1);
        if (found) return found;
      } else if (hasMu) {
        const vc = virtualColumnForNode(prevAnc, ctx);
        const pAncLabel = pAnc ? pAnc.pos + 1 : prevAnc.pos + 1;
        const pool = [];
        for (let idx = 0; idx < vc.length; idx++) {
          if (idx + 1 <= pAncLabel) continue;
          pool.push({ id: `v_${prevAnc.id}_${idx}`, key: `${prevAnc.col}:${idx}:v`, col: prevAnc.col, pos: idx, order: cur.order + idx + 1, item: vc[idx], virtual: true });
        }
        const found = applyRuleOneOnPool(pool, cur.item, cur.pos + 1);
        if (found) return found;
      }
    }
    return null;
  }
  function applyRuleOneOnPool(pool, curItem, curPosLabel) {
    let best = null;
    for (const x of pool) {
      if (x.item.length >= curItem.length) continue;
      if (curItem.length > 1 && x.item[0] !== curItem[0]) continue;
      const xLabel = x.pos + 1;
      if (xLabel > curPosLabel) continue;
      if (!best || xLabel > best.pos + 1 || xLabel === best.pos + 1 && x.order > best.order) best = x;
    }
    return best;
  }
  function buildCtxParents(ctx) {
    const parentNode = (n2) => {
      const p = parentInCtx(n2, ctx);
      if (!p) return null;
      return ctx.nodes.find((x) => x.id === p.id) ?? null;
    };
    return {
      parentNode,
      isFuNode: (n2) => {
        const p = parentNode(n2);
        return p !== null && containsItem(n2.item, p.item);
      },
      isMuNode: (n2) => {
        const p = parentNode(n2);
        return p !== null && !containsItem(n2.item, p.item);
      },
      fuNode: (n2) => {
        const p = parentNode(n2);
        return p && containsItem(n2.item, p.item) ? p : null;
      },
      muNode: (n2) => {
        const p = parentNode(n2);
        return p && !containsItem(n2.item, p.item) ? p : null;
      },
      ancestorsOf: (n2) => {
        const out = [];
        let c = parentNode(n2);
        let g = 0;
        while (c && g++ < ctx.nodes.length + 5) {
          out.push(c);
          c = parentNode(c);
        }
        return out;
      }
    };
  }
  function buildParentSnapshot(root, allowVirtual = true) {
    void allowVirtual;
    const keyCache = JSON.stringify(root);
    const hit = parentCache.get(keyCache);
    if (hit) return hit;
    const ctx = makeCtx(root, root, 0);
    const helpers = buildCtxParents(ctx);
    const parentKey = /* @__PURE__ */ new Map();
    const virtualParent = /* @__PURE__ */ new Set();
    for (const n2 of ctx.nodes) {
      const p = helpers.parentNode(n2);
      parentKey.set(n2.key, p ? `${p.col}:${p.pos}:o` : null);
    }
    const nodeFor = (col, pos) => {
      const it = root[col]?.[pos];
      if (it === void 0) return null;
      return { key: `${col}:${pos}:o`, col, pos, item: it };
    };
    const byKey = /* @__PURE__ */ new Map();
    for (const n2 of ctx.nodes) byKey.set(n2.key, nodeFor(n2.col, n2.pos));
    const items = ctx.nodes.map((n2) => byKey.get(n2.key));
    const snap = {
      root,
      items,
      byKey,
      parentKey,
      virtualParent,
      parentOf: (col, pos) => getParentAt(snap, col, pos),
      isFu: (it) => {
        const p = snap.parentOf(it.col, it.pos);
        return p !== null && containsItem(it.item, p.item);
      },
      isMu: (it) => {
        const p = snap.parentOf(it.col, it.pos);
        return p !== null && !containsItem(it.item, p.item);
      },
      muItem: (it) => {
        if (!snap.isMu(it)) return null;
        return snap.parentOf(it.col, it.pos);
      },
      fuItem: (it) => {
        if (!snap.isFu(it)) return null;
        return snap.parentOf(it.col, it.pos);
      },
      ancestors: (it, maxCount = 60) => {
        const out = [];
        let cur = it;
        for (let k = 0; k < maxCount && cur; k++) {
          cur = snap.parentOf(cur.col, cur.pos);
          if (cur) out.push(cur);
        }
        return out;
      },
      hasAncestorInColumn: (it, colIdx) => snap.ancestors(it).some((a) => a.col === colIdx)
    };
    parentCache.set(keyCache, snap);
    if (parentCache.size > 300) parentCache.clear();
    return snap;
  }
  function getParentAt(snap, col, pos) {
    const pk = snap.parentKey.get(`${col}:${pos}:o`);
    if (!pk) return null;
    return snap.byKey.get(pk) ?? null;
  }
  function getParentSnapshot(root) {
    return buildParentSnapshot(root, true);
  }
  function descendOne(it, parentItem) {
    if (it.length === 0) return { d: 0, rowLabel: 1, becameZero: true };
    let maxVal = -1, idx = 0;
    for (let i = 0; i < it.length; i++) {
      if (it[i] >= maxVal) {
        maxVal = it[i];
        idx = i;
      }
    }
    const d = maxVal;
    it[idx] = it[idx] - 1;
    for (let q = 0; q < idx; q++) {
      if (parentItem && q < parentItem.length) it[q] = parentItem[q];
      else if (it[q] < 1) it[q] = 1;
    }
    const cleaned = cleanItem(it);
    it.length = 0;
    it.push(...cleaned);
    return { d, rowLabel: idx + 1, becameZero: it.length === 0 || it.every((v) => v === 0) };
  }
  function maxItemNotContaining(list, target) {
    let best = null;
    for (const it of list) {
      if (containsItem(it, target)) continue;
      if (!best || compareItem(it, best) > 0) best = it;
    }
    return best ? cloneItem(best) : list.length ? cloneItem(list[list.length - 1]) : [1];
  }
  function expandPASOnce(input, copyCount, depth = 0) {
    if (input.length === 0) return [];
    const root = input.map(cloneCol);
    const snap = getParentSnapshot(root);
    const n2 = Math.max(0, copyCount);
    const lastColIdx = root.length - 1;
    const lastCol = root[lastColIdx];
    if (lastCol.length === 0) {
      const out2 = root.slice(0, -1).map(cloneCol);
      return out2.length ? out2 : [[]];
    }
    const lastPos = lastCol.length - 1;
    const lastItem = cloneItem(lastCol[lastPos]);
    const s = lastPos + 1;
    const brFlat = snap.parentOf(lastColIdx, lastPos);
    if (!brFlat) {
      const reduced = lastCol.slice(0, -1).map(cloneItem);
      root[lastColIdx] = postProcessCol(reduced);
      return postProcessRoot(root);
    }
    const brParent = snap.parentOf(brFlat.col, brFlat.pos);
    const hasDingCol = brParent !== null;
    const dingColIdx = hasDingCol ? brParent.col : -1;
    const parentColIdx = brFlat.col;
    const parentCol = root[parentColIdx];
    const t = brFlat.pos + 1;
    const prevItemForLast = lastPos > 0 ? lastCol[lastPos - 1] : lastColIdx > 0 && root[lastColIdx - 1].length ? root[lastColIdx - 1][root[lastColIdx - 1].length - 1] : [];
    let curLast = cloneItem(lastItem);
    let dVal = lastItem.length ? Math.max(...lastItem) : 1;
    let zLabel = lastItem.length;
    let curLastDeleted = false;
    let sumIt = 0;
    for (const v of curLast) sumIt += v;
    const maxDesc = sumIt + curLast.length + 8;
    for (let step = 0; step < maxDesc; step++) {
      if (curLast.length === 0) {
        curLastDeleted = true;
        break;
      }
      const info = descendOne(curLast, brFlat.item);
      if (step === 0) dVal = info.d;
      zLabel = info.rowLabel;
      if (info.becameZero) {
        curLastDeleted = true;
        break;
      }
      const containedByPrev = containsItem(prevItemForLast, curLast);
      if (!containedByPrev) break;
    }
    if (curLastDeleted) {
      lastCol.pop();
    } else {
      lastCol[lastPos] = postProcessCol([curLast])[0] ?? [];
    }
    const colItems = lastCol.map((it, idx) => ({
      item: cloneItem(it),
      parentOverride: null,
      origPos: idx
    }));
    let uMuLabel = 0;
    let muItemForU = null;
    for (const it of snap.items) {
      if (it.col !== lastColIdx) continue;
      if (snap.isMu(it) && it.pos + 1 > uMuLabel) {
        uMuLabel = it.pos + 1;
        muItemForU = snap.muItem(it);
      }
    }
    const canDoExpand1 = brFlat.item !== void 0;
    if (canDoExpand1) {
      const segments = Math.max(1, n2 + 1);
      for (let seg = 0; seg < segments; seg++) {
        const segStartLen = colItems.length;
        const unitSpan = Math.max(1, Math.min(parentCol.length - t + 1, parentCol.length - t + 2));
        const positionsInSeg = Math.max(1, parentCol.length - t + 1);
        for (let j = 0; j < positionsInSeg; j++) {
          const nLabel = colItems.length + 1;
          const srcIndex = t + nLabel - s - 1;
          if (srcIndex < 0 || srcIndex >= parentCol.length) continue;
          const srcItem = cloneItem(parentCol[srcIndex]);
          const srcFlat = { key: `${parentColIdx}:${srcIndex}:o`, col: parentColIdx, pos: srcIndex, item: parentCol[srcIndex] };
          const baseItem = colItems.length > 0 ? cloneItem(colItems[colItems.length - 1].item) : [];
          const newIt = baseItem.map((v, r) => {
            const rowLabel = r + 1;
            if (rowLabel < zLabel) return srcItem[r] !== void 0 ? srcItem[r] : v;
            return v;
          });
          for (let r = 0; r < zLabel - 1; r++) {
            if (r >= newIt.length) newIt.push(srcItem[r] ?? 1);
            else newIt[r] = srcItem[r] !== void 0 ? srcItem[r] : newIt[r];
          }
          const cleaned = cleanItem(newIt);
          let itemFinal = cleaned;
          const canKuoda1 = !hasDingCol || snap.hasAncestorInColumn(srcFlat, dingColIdx) || srcFlat.col === dingColIdx;
          if (canKuoda1) {
            const candidates = colItems.filter((c) => !containsItem(c.item, lastItem)).map((c) => c.item);
            const target = maxItemNotContaining(candidates, lastItem);
            if (target.length) itemFinal = cleanItem(addItem(target, cleaned));
          }
          colItems.push({ item: itemFinal, parentOverride: srcFlat, origPos: null });
        }
        if (colItems.length === segStartLen) break;
      }
    }
    const rLabel = colItems.length;
    const lastParentWasVirtual = !!(snap.virtualParent.has(`${lastColIdx}:${lastPos}:o`) || brFlat.virtual && parentColIdx < 0);
    const lastContainedBefore = containsItem(lastItem, brFlat.item);
    const lastContainedAfter = !curLastDeleted && containsItem(curLast, brFlat.item);
    const canKuo2 = !lastParentWasVirtual && lastContainedBefore && !lastContainedAfter;
    const buKeKuo2 = lastParentWasVirtual;
    if (buKeKuo2 || canKuo2) {
      for (let mLabel = rLabel + 1; ; mLabel++) {
        const srcPosLabel = buKeKuo2 ? uMuLabel + mLabel - rLabel - 1 : t + mLabel - rLabel - 1;
        const srcIdx = srcPosLabel - 1;
        if (srcIdx >= parentCol.length) break;
        if (srcIdx < 0) continue;
        const srcItem = cloneItem(parentCol[srcIdx]);
        const srcFlat = { key: `${parentColIdx}:${srcIdx}:o`, col: parentColIdx, pos: srcIdx, item: parentCol[srcIdx] };
        let newIt = srcItem;
        const canKuoThis = !hasDingCol || snap.hasAncestorInColumn(srcFlat, dingColIdx) || srcFlat.col === dingColIdx;
        if (canKuoThis) {
          const candidates = colItems.filter((c) => !containsItem(c.item, brFlat.item)).map((c) => c.item);
          const target = maxItemNotContaining(candidates, brFlat.item);
          if (target.length) newIt = cleanItem(addItem(target, newIt));
        }
        colItems.push({ item: newIt, parentOverride: srcFlat, origPos: null });
      }
    }
    const effectiveParentOf = (colIdx, pos, item) => {
      const entry = colIdx === lastColIdx ? colItems[pos] : null;
      if (entry && entry.parentOverride) return entry.parentOverride;
      if (entry && entry.origPos !== null) return snap.parentOf(colIdx, entry.origPos);
      return snap.parentOf(colIdx, pos);
    };
    const weiRefItems = [];
    const tolerances = [];
    for (let kIdx = 0; kIdx < colItems.length; kIdx++) {
      const kLabel = kIdx + 1;
      let curP = effectiveParentOf(lastColIdx, kIdx, colItems[kIdx].item);
      const ancestorsChain = [];
      let guard = 0;
      while (curP && guard++ < snap.items.length + 5) {
        ancestorsChain.push(curP);
        curP = snap.parentOf(curP.col, curP.pos);
      }
      let ref = null;
      for (const a of ancestorsChain) {
        if (a.col <= parentColIdx) {
          if (!ref || a.col > ref.col || a.col === ref.col && a.pos >= ref.pos) ref = a;
        }
      }
      if (ref) weiRefItems.push({ key: ref.key, item: ref.item, col: ref.col, pos: ref.pos });
      const gongchaRows = Math.max(0, colItems[kIdx].item.length - (ref ? ref.item.length : 0));
      const itemK = colItems[kIdx].item;
      let startRow = -1;
      for (let r = 0; r < itemK.length; r++) if (itemK[r] < dVal) {
        startRow = r;
        break;
      }
      const tol = startRow >= 0 && gongchaRows > 0 ? itemK.slice(startRow, startRow + gongchaRows) : [];
      tolerances.push(tol);
      void kLabel;
    }
    const out = root.map(cloneCol);
    for (let cIdx = 0; cIdx < lastColIdx; cIdx++) {
      const origCol = root[cIdx];
      if (origCol.length === 0) {
        out[cIdx] = [];
        continue;
      }
      const isBadRegion = cIdx >= parentColIdx || hasDingCol && cIdx >= dingColIdx || cIdx >= Math.max(0, lastColIdx - 2);
      if (!isBadRegion) {
        out[cIdx] = cloneCol(origCol);
        continue;
      }
      const colList = [];
      const blocks = Math.max(1, n2 + 1);
      for (let b = 0; b < blocks; b++) {
        for (let pIdx = 0; pIdx < origCol.length; pIdx++) {
          const it = origCol[pIdx];
          const ancestors = snap.ancestors({ key: `${cIdx}:${pIdx}:o`, col: cIdx, pos: pIdx, item: it });
          let matchedK = -1;
          for (let kIdx = 0; kIdx < weiRefItems.length; kIdx++) {
            if (ancestors.some((a) => `${a.col}:${a.pos}:o` === weiRefItems[kIdx].key || a.col === weiRefItems[kIdx].col && a.pos === weiRefItems[kIdx].pos)) {
              matchedK = kIdx;
              break;
            }
          }
          if (matchedK >= 0) {
            const samePosPrev = b > 0 && colList.length >= origCol.length ? colList[colList.length - origCol.length] : it;
            colList.push(cleanItem(addItem(samePosPrev, tolerances[matchedK] ?? [])));
          } else {
            colList.push(cloneItem(it));
          }
        }
      }
      out[cIdx] = postProcessCol(colList);
    }
    out[lastColIdx] = postProcessCol(colItems.map((c) => c.item));
    void muItemForU;
    return postProcessRoot(out);
  }
  function postProcessRoot(root) {
    const out = root.map(postProcessCol);
    while (out.length > 1 && out[0].length === 0 && out.every((c) => c.length === 0)) {
      return [];
    }
    return out;
  }
  function predecessorRoot(e) {
    if (e.length === 0) return [];
    const out = e.map(cloneCol);
    for (let i = out.length - 1; i >= 0; i--) {
      if (out[i].length > 0) {
        out[i].pop();
        out[i] = postProcessCol(out[i]);
        return postProcessRoot(out);
      }
    }
    return out.slice(0, -1).map(cloneCol);
  }
  function isLimitPAS(e) {
    if (e === "Limit") return false;
    if (e.length <= 1) return false;
    const lastCol = e[e.length - 1];
    if (!lastCol || lastCol.length < 2) return false;
    const lastItem = lastCol[lastCol.length - 1];
    if (lastItem.length === 0) return false;
    const snap = getParentSnapshot(e);
    const br = snap.parentOf(e.length - 1, lastCol.length - 1);
    return !!br;
  }
  function infinityFSPAS(k) {
    const m = Math.max(1, k + 1);
    const col = [];
    for (let v = 1; v <= m; v++) col.push([v]);
    return [col];
  }
  function descendCandidate(A, par) {
    if (A.length === 0) return [];
    const cur = cloneItem(A);
    descendOne(cur, par);
    let u = cleanItem(cur);
    if (u.length > 0 && compareItem(u, A) < 0) return u;
    const shortU = A.length > 1 ? A.slice(0, -1) : A[0] > 1 ? [A[0] - 1] : [];
    if (shortU.length > 0 && compareItem(shortU, A) < 0) return cleanItem(shortU);
    return [];
  }
  function appendNonContained(prev, srcNums) {
    const candidates = [...srcNums, 1, 2, 3, prev[0] + 1, prev[prev.length - 1] + 1];
    for (const v2 of candidates) {
      const vv = Math.max(1, Math.floor(v2));
      if (prev.includes(vv)) continue;
      const cand = cleanItem(addItem(prev, [vv]));
      if (cand.length > prev.length && !containsItem(prev, cand)) return cand;
    }
    const v = prev.length ? Math.max(...prev) + 1 : 1;
    return cleanItem([...prev, v]);
  }
  function buildStructFS(e, index) {
    const snap = getParentSnapshot(e);
    let chosenCol = -1, firstU = [], srcItem = [];
    for (let ci = e.length - 1; ci >= 0; ci--) {
      const A = e[ci][0];
      if (!A || A.length === 0) continue;
      const par = snap.parentOf(ci, 0)?.item ?? null;
      const u = descendCandidate(A, par);
      if (u.length > 0 && compareItem(u, A) < 0) {
        chosenCol = ci;
        firstU = u;
        srcItem = par && par.length ? par : A;
        break;
      }
    }
    if (chosenCol < 0) return predecessorRoot(e);
    const srcNums = srcItem.filter((x) => x >= 1);
    const tail = [cloneItem(firstU)];
    for (let k = 1; k <= index + 1; k++) {
      tail.push(appendNonContained(tail[tail.length - 1], srcNums));
    }
    const outCols = [];
    for (let ci = 0; ci < chosenCol; ci++) outCols.push(cloneCol(e[ci]));
    outCols.push(postProcessCol(tail));
    return outCols;
  }
  function fsPAS(a, index) {
    const i = Math.max(0, Math.floor(index));
    if (a === "Limit") return infinityFSPAS(i);
    if (!isLimitPAS(a)) return predecessorRoot(a);
    return buildStructFS(a, i);
  }
  var fsAlterPAS = (a, index) => {
    const idx = Math.max(0, Math.floor(index));
    if (a === "Limit") return infinityFSPAS(idx + 1);
    if (!isLimitPAS(a)) return predecessorRoot(a);
    return buildStructFS(a, idx + 1);
  };
  var PAS3 = {
    id: "pas-3",
    name: "3\u9636PAS",
    simple_name: "3\u9636PAS",
    category_id: "category-pas-3",
    description: "\u540C\u4F4D\u9AD8\u9636\u5C71\u8109\u5E8F\u5217 3\u9636PAS (Progressive-mountain Apposed Sequence)\u3002\u6781\u9650\u7EA7\u6570 0, (1)(2)(3)...\uFF1B\u5B9E\u73B0\u9879/\u5217\u6BD4\u8F83\u4E0E\u5305\u542B\u3001\u9879\u52A0\u6CD5\u3001\u540E\u5904\u7406\u3001\u7236\u6BCD\u9879/\u865A\u62DF\u5217\u5FEB\u7167\u3001\u964D\u3001\u672B\u5217\u5C55\u5F001/2\u4E0E\u6269\u5927\u3001\u5176\u4ED6\u5217\u516C\u5DEE\u590D\u5236\u3002",
    display: { plain: displayPAS, from_display: (s) => parsePAS(s, true) },
    is_limit: (e) => e === "Limit" || isLimitPAS(e),
    compare: comparePAS,
    FS: fsPAS,
    FS_equiv: {
      "\u57FA\u672C\u5217\u4E0B\u6807n\u4ECE1\u8D77": fsAlterPAS
    },
    init: () => ["Limit"]
  };

  // ../../../../.doubao/agent_mode/workspace/fos_work/exp_entries/pas-3.ts
  var n = PAS3;
  window.FOS2_NOTATIONS = window.FOS2_NOTATIONS || [];
  window.FOS2_NOTATIONS.push({
    group: "3\u9636PAS",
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
