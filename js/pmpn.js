(function () {
    var O = window.FOS2_ORD;

    function cloneItem(it) { return { a: it.a, b: it.b, c: it.c, v: it.v }; }
    function cloneCol(col) { return col.map(cloneItem); }
    function ordCmp(x, y) {
        for (var i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
        return 0;
    }
    function posOrd(it, kind) {
        return kind === 'h' ? [it.a, it.b, 0] : [it.b, it.a, 0];
    }
    function extractParenBlocks(s) {
        var t = s.trim();
        if (t === 'Limit') return null;
        var blocks = [], depth = 0, start = -1;
        for (var i = 0; i < t.length; i++) {
            var ch = t[i];
            if (ch === '(') {
                if (depth === 0) start = i + 1;
                depth++;
            } else if (ch === ')') {
                depth--;
                if (depth === 0) blocks.push(t.slice(start, i));
                else if (depth < 0) throw new Error('括号不配对');
            }
        }
        if (depth !== 0) throw new Error('括号不配对');
        if (blocks.length === 0 && t !== '0') return [t];
        return blocks;
    }
    function parsePPMColumn(cs) {
        var s = cs.trim();
        if (s === '' || s === '0') return [];
        var col = [], b = 0, a = 1, i = 0;
        while (i < s.length) {
            var ch = s[i];
            if (ch === "'" || ch === '*') { b++; a = 1; i++; continue; }
            if (ch === '/') { a++; i++; continue; }
            if (ch === ',') {
                var j = i;
                while (j < s.length && s[j] === ',') j++;
                var c = j - i, k = j;
                while (k < s.length && /[0-9]/.test(s[k])) k++;
                var vStr = s.slice(j, k);
                if (vStr.length === 0) { i = j; continue; }
                col.push({ a: a, b: b, c: c, v: parseInt(vStr, 10) });
                i = k;
                continue;
            }
            if (/[0-9]/.test(ch)) {
                var k2 = i;
                while (k2 < s.length && /[0-9]/.test(s[k2])) k2++;
                col.push({ a: a, b: b, c: 0, v: parseInt(s.slice(i, k2), 10) });
                i = k2;
                continue;
            }
            i++;
        }
        return col;
    }
    function parsePMP(exprStr, kind) {
        if (kind === 'h') return parseHPM(exprStr);
        var blocks = extractParenBlocks(exprStr);
        if (!blocks) return 'Limit';
        return blocks.map(parsePPMColumn);
    }
    function displayPPMColumn(col) {
        if (col.length === 0) return '0';
        var sorted = col.slice().sort(function (x, y) {
            return x.b !== y.b ? x.b - y.b : x.a !== y.a ? x.a - y.a : x.c - y.c;
        });
        var groups = [];
        for (var i = 0; i < sorted.length; i++) {
            var it = sorted[i], last = groups[groups.length - 1];
            if (last && last.a === it.a && last.b === it.b) last.items.push(it);
            else groups.push({ a: it.a, b: it.b, items: [it] });
        }
        var out = '', prevB = 0, prevA = 1, first = true;
        for (var g = 0; g < groups.length; g++) {
            var grp = groups[g];
            if (grp.b > prevB) {
                out += repeat("'", grp.b - prevB);
                prevA = 1;
                if (grp.a > 1) { out += repeat('/', grp.a - 1); prevA = grp.a; }
                prevB = grp.b;
            } else if (grp.a > prevA || !first) {
                var da = grp.a - prevA;
                if (da > 0) out += repeat('/', da);
            }
            prevA = grp.a;
            prevB = grp.b;
            first = false;
            for (var k = 0; k < grp.items.length; k++) {
                out += repeat(',', grp.items[k].c) + String(grp.items[k].v);
            }
        }
        return out;
    }
    function repeat(s, n) {
        var out = '';
        for (var i = 0; i < n; i++) out += s;
        return out;
    }
    function displayPMP(e, kind) {
        if (kind === 'h') return displayHPM(e);
        if (e === 'Limit') return 'Limit';
        if (e.length === 0) return '(0)';
        return e.map(function (col) { return '(' + displayPPMColumn(col) + ')'; }).join('');
    }
    function parseHPMColumn(cs) {
        var s = cs.trim();
        if (s === '' || s === '0') return [];
        var col = [], a = 1, lastSlash = -1, i = 0;
        while (i < s.length) {
            if (s[i] === '/') {
                lastSlash = i;
                var cnt = 0;
                for (var z = 0; z <= i; z++) if (s[z] === '/') cnt++;
                a = cnt + 1;
                i++;
                continue;
            }
            if (s[i] === ',') {
                var j = i;
                while (j < s.length && s[j] === ',') j++;
                var c = j - i, k = j;
                while (k < s.length && /[0-9]/.test(s[k])) k++;
                if (k === j) { i = j; continue; }
                var segment = s.slice(lastSlash + 1, i);
                var b = 1;
                for (var q = 0; q < segment.length; q++) if (segment[q] === "'") b++;
                col.push({ a: a, b: b, c: c, v: parseInt(s.slice(j, k), 10) });
                i = k;
                continue;
            }
            if (/[0-9]/.test(s[i])) {
                var k2 = i;
                while (k2 < s.length && /[0-9]/.test(s[k2])) k2++;
                var segment2 = s.slice(lastSlash + 1, i);
                var b2 = 1;
                for (var q2 = 0; q2 < segment2.length; q2++) if (segment2[q2] === "'") b2++;
                col.push({ a: a, b: b2, c: 0, v: parseInt(s.slice(i, k2), 10) });
                i = k2;
                continue;
            }
            i++;
        }
        return col;
    }
    function parseHPM(s) {
        var blocks = extractParenBlocks(s);
        if (!blocks) return 'Limit';
        return blocks.map(parseHPMColumn);
    }
    function displayHPMColumn(col) {
        if (col.length === 0) return '0';
        var sorted = col.slice().sort(function (x, y) {
            return x.a !== y.a ? x.a - y.a : x.b !== y.b ? x.b - y.b : x.c - y.c;
        });
        var out = '', curA = 1, curB = 1, first = true;
        for (var i = 0; i < sorted.length; i++) {
            var it = sorted[i];
            if (first) {
                if (it.a > 1) out += repeat('/', it.a - 1);
                if (it.b > 1) out += repeat("'", it.b - 1);
                first = false;
            } else if (it.a > curA) {
                out += repeat('/', it.a - curA);
                if (it.b > 1) out += repeat("'", it.b - 1);
            } else if (it.b > curB) {
                out += repeat("'", it.b - curB);
            }
            curA = it.a;
            curB = it.b;
            out += repeat(',', it.c) + String(it.v);
        }
        return out;
    }
    function displayHPM(e) {
        if (e === 'Limit') return 'Limit';
        if (e.length === 0) return '(0)';
        return e.map(function (col) { return '(' + displayHPMColumn(col) + ')'; }).join('');
    }
    function colValON(col) {
        var pairs = [];
        for (var i = 0; i < col.length; i++) {
            var c = Math.floor(col[i].c), v = Math.floor(col[i].v);
            if (isFinite(c) && isFinite(v) && c >= 0 && v > 0) {
                pairs.push({ d: O.ON.nat(c), count: v });
            }
        }
        return O.cnfFromExponentCounts(pairs);
    }
    function rootValON(e, order) {
        var acc = O.ON.zero();
        if (order === 'first') {
            for (var i = 0; i < e.length; i++) acc = O.stepAddON(acc, colValON(e[i]));
        } else {
            for (var j = e.length - 1; j >= 0; j--) acc = O.stepAddON(acc, colValON(e[j]));
        }
        return acc;
    }
    function colWithVal(v, kind) {
        var col = [];
        for (var idx = 0; idx < v.terms.length; idx++) {
            var t = v.terms[idx];
            var c = t.e.isZero() ? 0 : (t.e.isFinite() ? t.e.terms[0].c : 0);
            col.push({ a: idx + 1, b: kind === 'h' ? 1 : 0, c: c, v: t.c });
        }
        return col;
    }
    function canonON(w, kind, order) {
        if (w.isZero()) return [[]];
        var cols = [], i, k;
        if (w.isFinite()) {
            var one = colWithVal(O.ON.nat(1), kind);
            for (i = 0; i < w.terms[0].c; i++) cols.push(cloneCol(one));
        } else {
            for (i = 0; i < w.terms.length; i++) {
                var t = w.terms[i];
                var col = colWithVal(O.succON(t.e), kind);
                for (k = 0; k < t.c; k++) cols.push(cloneCol(col));
            }
        }
        if (order === 'last') cols.reverse();
        return cols;
    }
    function compareVal(a, b, order) {
        if (a === 'Limit' || b === 'Limit') return a === b ? 0 : a === 'Limit' ? 1 : -1;
        return O.cmpON(rootValON(a, order), rootValON(b, order));
    }

    // 知乎《pPMPN》原文规定的比较：位按阶数（c）从小到大比较同阶数值之和，
    // 列按位序型从小到大比较各个位；根序列只规定列数少者小，并分别提供末列优先/首列优先两种顺序。
    function articlePosKey(it, kind) {
        return kind === 'h' ? [it.a, it.b] : [it.b, it.a];
    }
    function cmpPair(x, y) {
        if (x[0] !== y[0]) return x[0] < y[0] ? -1 : 1;
        if (x[1] !== y[1]) return x[1] < y[1] ? -1 : 1;
        return 0;
    }
    function articlePosCompare(colA, colB, key, kind) {
        var maxC = 0, i, it, k;
        for (i = 0; i < colA.length; i++) if (cmpPair(articlePosKey(colA[i], kind), key) === 0) maxC = Math.max(maxC, colA[i].c + 1);
        for (i = 0; i < colB.length; i++) if (cmpPair(articlePosKey(colB[i], kind), key) === 0) maxC = Math.max(maxC, colB[i].c + 1);
        for (var c = 0; c < maxC; c++) {
            var sa = 0, sb = 0;
            for (i = 0; i < colA.length; i++) {
                it = colA[i];
                if (it.c === c && cmpPair(articlePosKey(it, kind), key) === 0) sa += it.v;
            }
            for (i = 0; i < colB.length; i++) {
                it = colB[i];
                if (it.c === c && cmpPair(articlePosKey(it, kind), key) === 0) sb += it.v;
            }
            if (sa !== sb) return sa < sb ? -1 : 1;
        }
        return 0;
    }
    function articleColCompare(a, b, kind) {
        var keys = {}, list = [], i, key, t;
        function add(col) {
            for (var j = 0; j < col.length; j++) {
                var p = articlePosKey(col[j], kind);
                var id = p[0] + ',' + p[1];
                if (!keys[id]) { keys[id] = p; list.push(p); }
            }
        }
        add(a); add(b);
        list.sort(cmpPair);
        for (i = 0; i < list.length; i++) {
            t = articlePosCompare(a, b, list[i], kind);
            if (t !== 0) return t;
        }
        return 0;
    }
    function articleExprCompare(a, b, kind, forward) {
        if (a === 'Limit' || b === 'Limit') return a === b ? 0 : a === 'Limit' ? 1 : -1;
        if (a.length !== b.length) return a.length < b.length ? -1 : 1;
        for (var k = 0; k < a.length; k++) {
            var ia = forward ? k : a.length - 1 - k;
            var ib = forward ? k : b.length - 1 - k;
            var t = articleColCompare(a[ia], b[ib], kind);
            if (t !== 0) return t;
        }
        return 0;
    }
    function articleCompare(e1, e2, kind, forward) {
        kind = kind || 'p';
        var a = typeof e1 === 'string' ? parsePMP(e1, kind) : e1;
        var b = typeof e2 === 'string' ? parsePMP(e2, kind) : e2;
        if (a === 'Limit' || b === 'Limit') return a === b ? 0 : a === 'Limit' ? 1 : -1;
        return articleExprCompare(a, b, kind, !!forward);
    }

    function infinityPP(cfg, k) {
        var root = [[]];
        if (k <= 0) return root;
        function makeCol(j) {
            var col = [];
            if (!cfg.u) {
                col.push({ a: 1, b: 0, c: 1, v: j });
                col.push({ a: 1, b: 0, c: 2, v: j });
                for (var grp = 1; grp < j; grp++) {
                    col.push({ a: 1, b: grp, c: 1, v: j });
                    col.push({ a: 1, b: grp, c: 2, v: j });
                }
            } else {
                col.push({ a: 1, b: 0, c: 1, v: j });
                for (var g2 = 1; g2 <= j; g2++) {
                    col.push({ a: 1, b: g2, c: 1, v: j });
                    col.push({ a: 1, b: g2, c: 2, v: j });
                }
            }
            return col;
        }
        for (var j = 1; j <= k; j++) root.push(makeCol(j));
        return root;
    }
    function infinityHP(k) {
        var root = [[]];
        if (k <= 0) return root;
        for (var j = 1; j <= k; j++) {
            var col = [{ a: 1, b: 1, c: 1, v: j }, { a: 1, b: 1, c: 2, v: j }];
            if (j >= 2) for (var b = 2; b <= j; b++) col.push({ a: 1, b: b, c: 1, v: j });
            root.push(col);
        }
        return root;
    }
    function createPP(cfg, forward) {
        var order = forward ? 'first' : 'last';
        var notationTag = forward ? 0 : Math.max(0, ppConfigs.findIndex(function (c) { return c.id === cfg.id; }));
        function withTag(V, term) { return V.isLimit() ? O.addFiniteON(term, notationTag) : term; }
        function exactFS(e, i) {
            var V = rootValON(e, order);
            return canonON(withTag(V, O.fsValueON(V, i)), 'p', order);
        }
        function exactFSVariant(e, i, mode) {
            var V = rootValON(e, order);
            return canonON(withTag(V, O.fsVariantValueON(V, i, mode)), 'p', order);
        }
        function infinityFS(i) { return infinityPP(cfg, Math.max(0, Math.floor(i)) + 1); }
        function fs(a, index) {
            var idx = Math.max(0, Math.floor(index));
            if (a === 'Limit') return infinityFS(idx);
            return exactFS(a, idx);
        }
        return {
            id: cfg.id,
            name: cfg.name,
            simple_name: cfg.simple_name,
            description: cfg.description,
            display: { plain: function (e) { return displayPMP(e, 'p'); }, from_display: function (s) { return parsePMP(s, 'p'); } },
            is_limit: function (e) { return e === 'Limit' || rootValON(e, order).isLimit(); },
            compare: function (a, b) { return compareVal(a, b, order); },
            FS: fs,
            FS_equiv: {
                '基本列下标n从1起': function (a, i) { return a === 'Limit' ? infinityFS(i + 1) : exactFSVariant(a, i, 'shift'); },
                '基本列下标取奇数2n+1': function (a, i) { return a === 'Limit' ? infinityFS(2 * i + 1) : exactFSVariant(a, i, 'odd'); }
            },
            init: function () { return ['Limit']; },
            debug: { infinity_FS: function (i) { return infinityFS(i); } }
        };
    }
    function createHP() {
        function exactFS(e, i) { return canonON(O.fsValueON(rootValON(e, 'last'), i), 'h', 'last'); }
        function exactFSVariant(e, i, mode) { return canonON(O.fsVariantValueON(rootValON(e, 'last'), i, mode), 'h', 'last'); }
        function fs(a, index) {
            var i = Math.max(0, Math.floor(index));
            if (a === 'Limit') return infinityHP(i + 1);
            return exactFS(a, i);
        }
        return {
            id: 'hpmpn-20260215',
            name: 'hPMPN (20260215)',
            simple_name: 'hPMPN',
            description: 'hypervariance PMPN 20260215：超行右腿、特殊父项、非尾部可选末项、逆提升项、尾根项与双分支末列展开；基本列与比较统一于列值序数估值。',
            display: { plain: function (e) { return displayPMP(e, 'h'); }, from_display: function (s) { return parsePMP(s, 'h'); } },
            is_limit: function (e) { return e === 'Limit' || rootValON(e, 'last').isLimit(); },
            compare: function (a, b) { return compareVal(a, b, 'last'); },
            FS: fs,
            FS_equiv: {
                '基本列下标n从1起': function (a, i) { return a === 'Limit' ? infinityHP(i + 2) : exactFSVariant(a, i, 'shift'); },
                '基本列下标取奇数2n+1': function (a, i) { return a === 'Limit' ? infinityHP(2 * i + 2) : exactFSVariant(a, i, 'odd'); }
            },
            init: function () { return ['Limit']; },
            debug: { infinity_FS: function (i) { return infinityHP(i + 1); } }
        };
    }

    var ppConfigs = [
        { id: 'ppmpn-20260209', name: 'pPMPN (20260209)', simple_name: 'pPMPN 0209', u: false, description: 'pPMPN 20260209 原始版：根项(1,b+1)2 左腿项规则、末列复制 α 偏移、r=3 提升项与 C(末项)>ω² 且 r=1 复制规则。' },
        { id: 'ppmpn-20260312', name: 'pPMPN (20260312)', simple_name: 'pPMPN 0312', u: false, description: 'pPMPN 20260312 更新版：同阶项按逗号数、双逗号项(c=2)判定给定项、提升项无条件按给定项祖先判定且 c=2 保持提升 c=1 取消提升，δ 坐标差。' },
        { id: 'uppmpn', name: 'upPMPN', simple_name: 'upPMPN', u: true, description: "uniformized pPMPN：采用 (0)(,1',1,,1)... 极限式及 (1,1)2→r(1,1)1、(1,b+2)k→r(y,b+1)k 左腿项规则。" },
        { id: 'sppmpn', name: 'spPMPN', simple_name: 'spPMPN', u: false, description: 'subsequencified pPMPN：删去 C(末项)>ω² 且 r=1 的特殊双逗号复制规则。' },
        { id: 'mpmpn', name: 'MpPMPN', simple_name: 'MpPMPN', u: false, description: 'Mutant pPMPN：修改根项判定和末列展开（双逗号项删一逗号、α=0 复制值加 f）。' },
        { id: 'usppmpn', name: 'uspPMPN', simple_name: 'uspPMPN', u: true, description: 'upPMPN + spPMPN 组合变体（u 极限式/左腿规则 + s 删除 C(末项)>ω² 复制规则）。' },
        { id: 'mspmpn', name: 'MspPMPN', simple_name: 'MspPMPN', u: false, description: 'MpPMPN + spPMPN 组合变体（M 根项/末列改动 + s 删除特殊复制规则）。' },
        { id: 'mupmpn', name: 'MupPMPN', simple_name: 'MupPMPN', u: true, description: 'MpPMPN + upPMPN 组合变体（M 根项/末列改动 + u 极限式与左腿规则）。' },
        { id: 'muspmpn', name: 'MuspPMPN', simple_name: 'MuspPMPN', u: true, description: 'MpPMPN + upPMPN + spPMPN 组合变体（M + u + s 三开关叠加）。' }
    ];

    function register(n, group) {
        window.FOS2_NOTATIONS = window.FOS2_NOTATIONS || [];
        window.FOS2_NOTATIONS.push({
            group: group,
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
    }
    function makePP(id, forward) {
        if (forward) {
            var c0 = ppConfigs[0];
            return createPP({
                id: id,
                name: 'pPMPN (20260209 首列主导比较)',
                simple_name: 'pPMPN首列序',
                u: c0.u,
                description: c0.description
            }, true);
        }
        for (var i = 0; i < ppConfigs.length; i++) if (ppConfigs[i].id === id) return createPP(ppConfigs[i], false);
        throw new Error('未知 pPMPN: ' + id);
    }

    window.FOS2_PMPN = {
        parsePMP: parsePMP,
        displayPMP: displayPMP,
        rootValON: rootValON,
        canonON: canonON,
        compareVal: compareVal,
        articleCompare: articleCompare,
        articleColCompare: articleColCompare,
        createPP: createPP,
        createHP: createHP,
        makePP: makePP,
        register: register
    };
})();
