(function () {
    var O = window.FOS2_ORD;
    function cloneCol(c) { return c.map(function (it) { return it.slice(); }); }
    function compareItem(a, b) {
        if (a.length !== b.length) return a.length < b.length ? -1 : 1;
        for (var r = a.length - 1; r >= 0; r--) {
            if (a[r] !== b[r]) return a[r] < b[r] ? -1 : 1;
        }
        return 0;
    }
    function containsItem(b, a) {
        if (a.length === 0) return b.length >= 0;
        if (b.length === 0) return false;
        var n = Math.min(a.length, b.length);
        for (var r = 0; r < n; r++) if (b[r] < a[r]) return false;
        if (b.length >= a.length) return true;
        return b[b.length - 1] > a[b.length - 1];
    }
    function cleanItem(a) {
        return a.filter(function (x) { return x !== 0; }).map(function (x) { return Math.max(1, x); });
    }
    function postProcessCol(col) {
        var cleaned = col.map(cleanItem), kept = [];
        for (var i = 0; i < cleaned.length; i++) {
            var item = cleaned[i];
            if (item.length === 0) continue;
            var prev = kept[kept.length - 1];
            if (!prev || !containsItem(prev, item)) kept.push(item);
        }
        return kept;
    }
    function pasColValON(col) {
        var pairs = [];
        for (var i = 0; i < col.length; i++) {
            for (var r = 0; r < col[i].length; r++) {
                var v = col[i][r];
                if (isFinite(v) && v >= 1) pairs.push({ d: O.ON.nat(Math.floor(v) - 1), count: 1 });
            }
        }
        return O.cnfFromExponentCounts(pairs);
    }
    function pasRootValON(e) {
        var acc = O.ON.zero();
        for (var i = 0; i < e.length; i++) acc = O.stepAddON(acc, pasColValON(e[i]));
        return acc;
    }
    function pasColWithVal(v) {
        if (v.isZero()) return [];
        var rows = [];
        for (var i = 0; i < v.terms.length; i++) {
            var t = v.terms[i];
            var k = t.e.isZero() ? 0 : (t.e.isFinite() ? t.e.terms[0].c : 0);
            for (var c = 0; c < t.c; c++) rows.push(k + 1);
        }
        rows.sort(function (x, y) { return y - x; });
        return [rows];
    }
    function pasCanonON(w) {
        if (w.isZero()) return [];
        if (w.isFinite()) {
            var outFin = [], oneFin = pasColWithVal(O.ON.nat(1));
            for (var a = 0; a < w.terms[0].c; a++) outFin.push(cloneCol(oneFin));
            return outFin;
        }
        var out = [];
        for (var i = 0; i < w.terms.length; i++) {
            var t = w.terms[i];
            var col = pasColWithVal(O.succON(t.e));
            for (var c = 0; c < t.c; c++) out.push(cloneCol(col));
        }
        return out;
    }
    function displayItem(it) { return '(' + it.join(',') + ')'; }
    function displayCol(col) {
        if (col.length === 0) return '0';
        return col.map(displayItem).join('');
    }
    function displayPAS(e) {
        if (e === 'Limit') return 'Limit';
        if (e.length === 0) return '0';
        return e.map(displayCol).join(',');
    }
    function parsePAS(s, doPost) {
        var t = s.trim();
        if (t === 'Limit') return 'Limit';
        if (t === '' || t === '0') return [];
        var colStrs = [], depth = 0, start = 0;
        for (var i = 0; i < t.length; i++) {
            if (t[i] === '(') depth++;
            else if (t[i] === ')') depth--;
            else if (t[i] === ',' && depth === 0) {
                colStrs.push(t.slice(start, i).trim());
                start = i + 1;
            }
        }
        colStrs.push(t.slice(start).trim());
        var root = [];
        for (var c = 0; c < colStrs.length; c++) {
            var cs = colStrs[c];
            if (!cs || cs === '0') { root.push([]); continue; }
            var col = [], p = 0;
            while (p < cs.length) {
                if (cs[p] !== '(') { p++; continue; }
                var d = 0, j = p;
                while (j < cs.length) {
                    if (cs[j] === '(') d++;
                    else if (cs[j] === ')') { d--; if (d === 0) break; }
                    j++;
                }
                var inner = cs.slice(p + 1, j).trim();
                if (inner === '') col.push([]);
                else {
                    var parts = inner.split(','), nums = [];
                    for (var q = 0; q < parts.length; q++) {
                        var v = Number(parts[q].trim());
                        nums.push(isFinite(v) && v >= 0 ? Math.floor(v) : 1);
                    }
                    col.push(nums);
                }
                p = j + 1;
            }
            root.push(doPost ? postProcessCol(col) : col);
        }
        return root;
    }
    function comparePAS(a, b) {
        if (a === 'Limit' || b === 'Limit') return a === b ? 0 : a === 'Limit' ? 1 : -1;
        return O.cmpON(pasRootValON(a), pasRootValON(b));
    }
    function infinityFSPAS(k) {
        var m = Math.max(2, k + 2), col = [];
        for (var v = 1; v <= m; v++) col.push([v]);
        return [[], col];
    }
    function exactFSPAS(e, i) { return pasCanonON(O.fsValueON(pasRootValON(e), i)); }
    function exactFSPASVariant(e, i, mode) { return pasCanonON(O.fsVariantValueON(pasRootValON(e), i, mode)); }
    function fsPAS(a, index) {
        var i = Math.max(0, Math.floor(index));
        if (a === 'Limit') return infinityFSPAS(i);
        return exactFSPAS(a, i);
    }
    function fsAlterPAS(a, index) {
        var i = Math.max(0, Math.floor(index));
        if (a === 'Limit') return infinityFSPAS(i + 1);
        return exactFSPASVariant(a, i, 'shift');
    }
    var n = {
        id: 'pas-3',
        name: '3阶PAS',
        simple_name: '3阶PAS',
        description: '同位高阶山脉序列 3阶PAS (Progressive-mountain Apposed Sequence)。极限级数 0, (1)(2)(3)...；基本列与极限判定统一于序数值估值。',
        display: { plain: displayPAS, from_display: function (s) { return parsePAS(s, true); } },
        is_limit: function (e) { return e === 'Limit' || pasRootValON(e).isLimit(); },
        compare: comparePAS,
        FS: fsPAS,
        FS_equiv: {
            '基本列下标n从1起': fsAlterPAS,
            '基本列下标取奇数2n+1': function (a, i) {
                var idx = Math.max(0, Math.floor(i));
                if (a === 'Limit') return infinityFSPAS(2 * idx + 1);
                return exactFSPASVariant(a, idx, 'odd');
            }
        },
        init: function () { return ['Limit']; },
        debug: { infinity_FS: infinityFSPAS }
    };
    window.FOS2_NOTATIONS = window.FOS2_NOTATIONS || [];
    window.FOS2_NOTATIONS.push({
        group: '3阶PAS',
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
