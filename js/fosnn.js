(function () {
    var O = window.FOS2_ORD;

    function cloneTree(t) {
        if (!Array.isArray(t)) return t;
        return t.map(cloneTree);
    }
    function displayTree(t) {
        if (typeof t === 'number') return String(t);
        return '(' + t.map(displayTree).join(',') + ')';
    }
    function displayRoot(e) {
        if (e === 'Limit') return 'Limit';
        if (e.length === 0) return '()';
        return '(' + e.map(displayTree).join(',') + ')';
    }
    function parseRootItems(text, opts) {
        var s = text.trim();
        if (s === '0' || s === '()') return [];
        if (!opts || opts.enableOmegaO !== false) {
            var m = /^[ѺoOΩ]\(\s*(\d+)\s*\)$/.exec(s);
            if (m) {
                var k = Number(m[1]);
                var out = [];
                for (var i = 0; i < k; i++) out.push(i);
                return out;
            }
        }
        if (s.charAt(0) === '(') {
            var close = matchingParen(s, 0);
            if (close === s.length - 1) return parseInnerList(s.slice(1, -1), opts, false);
        }
        return parseInnerList(s, opts, true);
    }
    function matchingParen(s, openIdx) {
        var depth = 0;
        for (var i = openIdx; i < s.length; i++) {
            if (s[i] === '(') depth++;
            else if (s[i] === ')') {
                depth--;
                if (depth === 0) return i;
            }
        }
        return -1;
    }
    function parseInnerList(src, opts, topLevel) {
        var out = [], i = 0;
        while (i < src.length) {
            while (i < src.length && /\s/.test(src[i])) i++;
            if (i >= src.length) break;
            if (src[i] === ',') { i++; continue; }
            if (src[i] === ')') break;
            if (src[i] === '(') {
                var close = matchingParen(src, i);
                if (close < 0) throw new Error('未闭合括号: ' + src);
                out.push(parseInnerList(src.slice(i + 1, close), opts, false));
                i = close + 1;
                continue;
            }
            if ((!opts || opts.enableOmegaO !== false) && (src[i] === 'Ѻ' || src[i] === 'Ω') && src[i + 1] === '(') {
                var close2 = src.indexOf(')', i + 2);
                if (close2 < 0) throw new Error('非法Ѻ表达式: ' + src);
                var k = Number(src.slice(i + 2, close2).trim());
                if (!Number.isInteger(k) || k < 0) throw new Error('非法Ѻ阶数');
                if (k === 0) out.push(0);
                else {
                    var arr = [];
                    for (var j = 0; j < k; j++) arr.push(j);
                    out.push(arr);
                }
                i = close2 + 1;
                continue;
            }
            var m = /^\d+/.exec(src.slice(i));
            if (!m) throw new Error('无法解析: ' + src.slice(i, i + 20));
            var num = Number(m[0]);
            i += m[0].length;
            var j2 = i;
            while (j2 < src.length && /\s/.test(src[j2])) j2++;
            if (opts && opts.enablePrime && src[j2] === "'") {
                i = j2 + 1;
                var base = opts.primeBase || 0;
                for (var v = base; v < num; v++) out.push(v);
            } else {
                out.push(num);
            }
        }
        return out;
    }
    function parseFosRoot(text, opts) {
        var t = text.trim();
        if (t === 'Limit' || t === 'limit' || t === 'ω') return 'Limit';
        return parseRootItems(t, opts);
    }

    function ordFOSnn(t) {
        if (typeof t === 'number') return O.ON.nat(Math.max(0, Math.floor(t)) + 1);
        return ordOfListFOS(t);
    }
    function ordOfListFOS(xs) {
        var acc = O.ON.zero();
        for (var i = 0; i < xs.length; i++) acc = O.stepAddON(acc, ordFOSnn(xs[i]));
        return acc;
    }
    function compareFOSnn(a, b) {
        if (a === 'Limit' || b === 'Limit') return a === b ? 0 : a === 'Limit' ? 1 : -1;
        return O.cmpON(ordOfListFOS(a), ordOfListFOS(b));
    }
    function itemForExpNN(E) {
        if (E.isFinite()) return E.isZero() ? 0 : E.terms[0].c;
        return canonNN(O.succON(E));
    }
    function canonNN(w) {
        if (w.isZero()) return [];
        if (w.isFinite()) {
            var arr = [];
            for (var i = 0; i < w.terms[0].c; i++) arr.push(0);
            return arr;
        }
        var out = [];
        for (var j = 0; j < w.terms.length; j++) {
            var t = w.terms[j];
            for (var k = 0; k < t.c; k++) out.push(cloneTree(itemForExpNN(t.e)));
        }
        return out;
    }

    function create(cfg) {
        function infinityFS(n) {
            var k = Math.max(0, Math.floor(n)) + 1;
            return canonNN(O.omegaPow(O.ON.nat(k)));
        }
        function fsValue(e, index) {
            var idx = Math.max(0, Math.floor(index));
            if (e === 'Limit') return infinityFS(idx);
            return canonNN(O.fsValueON(ordOfListFOS(e), idx));
        }
        function fsVariant(e, index, mode) {
            var idx = Math.max(0, Math.floor(index));
            if (e === 'Limit') return infinityFS(mode === 'shift' ? idx + 1 : 2 * idx + 1);
            return canonNN(O.fsVariantValueON(ordOfListFOS(e), idx, mode));
        }
        return {
            id: cfg.id,
            name: cfg.name,
            simple_name: cfg.simple_name,
            description: cfg.description,
            display: {
                plain: function (e) { return displayRoot(e); },
                from_display: function (s) {
                    var t = s.trim().replace(/^Ѻ形式\s*/, '');
                    if (/^\d+$/.test(t)) return canonNN(O.ON.nat(Number(t)));
                    var root = parseFosRoot(t, { enablePrime: true, primeBase: 0, enableOmegaO: true });
                    return root === 'Limit' ? 'Limit' : root.map(cloneTree);
                }
            },
            is_limit: function (e) { return e === 'Limit' || ordOfListFOS(e).isLimit(); },
            compare: compareFOSnn,
            FS: fsValue,
            FS_equiv: {
                '基本列下标n从1起': function (e, i) { return fsVariant(e, i, 'shift'); },
                '基本列下标取奇数2n+1': function (e, i) { return fsVariant(e, i, 'odd'); }
            },
            init: function () { return ['Limit']; },
            debug: { infinity_FS: infinityFS }
        };
    }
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
    window.FOS2_FOSnn = { create: create, register: register };
})();
