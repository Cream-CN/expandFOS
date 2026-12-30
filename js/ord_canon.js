(function () {
    function ON(terms) { this.terms = terms || []; }
    ON.zero = function () { return new ON([]); };
    ON.nat = function (n) {
        if (n <= 0) return ON.zero();
        return new ON([{ e: ON.zero(), c: Math.floor(n) }]);
    };
    ON.prototype.isZero = function () { return this.terms.length === 0; };
    ON.prototype.isFinite = function () {
        return this.isZero() || (this.terms.length === 1 && this.terms[0].e.isZero());
    };
    ON.prototype.isLimit = function () {
        if (this.isZero()) return false;
        return !this.terms[this.terms.length - 1].e.isZero();
    };

    function cmpON(a, b) {
        var n = Math.min(a.terms.length, b.terms.length);
        for (var i = 0; i < n; i++) {
            var te = cmpON(a.terms[i].e, b.terms[i].e);
            if (te !== 0) return te;
            var tc = a.terms[i].c - b.terms[i].c;
            if (tc !== 0) return tc < 0 ? -1 : 1;
        }
        if (a.terms.length === b.terms.length) return 0;
        return a.terms.length < b.terms.length ? -1 : 1;
    }

    function addON(a, b) {
        if (a.isZero()) return b;
        if (b.isZero()) return a;
        var bMaxE = b.terms[0].e;
        var out = [];
        var i = 0;
        while (i < a.terms.length && cmpON(a.terms[i].e, bMaxE) > 0) out.push(a.terms[i++]);
        var j = 0;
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
        var ts = b.terms.map(function (x) { return { e: x.e, c: x.c }; });
        ts[ts.length - 1].c -= 1;
        return new ON(ts.filter(function (x) { return x.c > 0; }));
    }

    function fsOrdinal(V, i) {
        if (!V.isLimit()) return predExpON(V);
        var last = V.terms[V.terms.length - 1];
        var rest = [];
        for (var k = 0; k < V.terms.length - 1; k++) rest.push({ e: V.terms[k].e, c: V.terms[k].c });
        if (last.c - 1 > 0) rest.push({ e: last.e, c: last.c - 1 });
        var restNoLastC = new ON(rest);
        if (!last.e.isLimit()) {
            var d = predExpON(last.e);
            return addON(restNoLastC, new ON([{ e: d, c: i + 1 }]));
        }
        return addON(restNoLastC, new ON([{ e: fsOrdinal(last.e, i), c: 1 }]));
    }

    function succON(a) { return addON(a, ON.nat(1)); }
    function stepExpON(b) {
        if (b.isZero()) return null;
        if (b.isLimit()) return b;
        var terms = b.terms.map(function (t) { return { e: t.e, c: t.c }; });
        terms[terms.length - 1].c -= 1;
        return new ON(terms.filter(function (t) { return t.c > 0; }));
    }
    function stepAddON(acc, u) {
        var p = stepExpON(u);
        if (p === null) return acc;
        return addON(acc, omegaPow(p));
    }
    function ordPredON(v) {
        var p = stepExpON(v);
        if (p === null) return ON.zero();
        if (v.isLimit()) return v;
        return p;
    }
    function cnfFromExponentCounts(pairs) {
        var groups = [];
        for (var i = 0; i < pairs.length; i++) {
            var p = pairs[i];
            if (!(p.count > 0)) continue;
            var found = false;
            for (var j = 0; j < groups.length; j++) {
                if (cmpON(groups[j].d, p.d) === 0) { groups[j].c += p.count; found = true; break; }
            }
            if (!found) groups.push({ d: p.d, c: p.count });
        }
        groups.sort(function (x, y) { return -cmpON(x.d, y.d); });
        return new ON(groups.map(function (g) { return { e: g.d, c: g.c }; }));
    }

    function floorLimitON(e) {
        if (e.isZero() || e.isLimit()) return e;
        var terms = e.terms.slice();
        if (terms[terms.length - 1].e.isZero()) terms.pop();
        return new ON(terms);
    }
    function jumpBaseON(V) {
        if (V.isZero() || !V.isLimit()) return V;
        var e = V.terms[V.terms.length - 1].e;
        if (!e.isLimit()) return omegaPow(floorLimitON(e));
        return omegaPow(jumpBaseON(e));
    }
    function largestSuffixON(V) {
        if (V.terms.length <= 1) return null;
        return new ON(V.terms.slice(1).map(function (t) { return { e: t.e, c: t.c }; }));
    }
    function addFiniteON(v, n) {
        var k = Math.floor(n);
        if (!(k > 0)) return v;
        return addON(v, ON.nat(k));
    }
    function rawFSValueON(V, idx, indexMap) {
        if (idx === 0) return jumpBaseON(V);
        var suffix = largestSuffixON(V);
        if (idx === 1 && suffix) return suffix;
        var t = idx - (suffix ? 1 : 0);
        var k = Math.max(1, Math.floor(indexMap ? indexMap(t) : t));
        return fsOrdinal(V, k);
    }
    function fsValueON(V, i, indexMap) {
        if (V.isZero()) return V;
        if (!V.isLimit()) return ordPredON(V);
        var idx = Math.max(0, Math.floor(i));
        return succON(rawFSValueON(V, idx, indexMap));
    }
    function variantBaseON(V) {
        if (V.isZero() || !V.isLimit()) return V;
        var b = jumpBaseON(V);
        if (b.isZero()) return b;
        if (b.isLimit()) return jumpBaseON(b);
        return ordPredON(b);
    }
    function fsVariantValueON(V, i, mode, indexMap) {
        if (V.isZero()) return V;
        if (!V.isLimit()) return ordPredON(V);
        var idx = Math.max(0, Math.floor(i));
        var extra = mode === 'shift' ? 1 : 2;
        if (idx === 0) return addFiniteON(succON(variantBaseON(V)), extra);
        return addFiniteON(succON(rawFSValueON(V, idx, indexMap)), extra);
    }

    window.FOS2_ORD = {
        ON: ON,
        cmpON: cmpON,
        addON: addON,
        omegaPow: omegaPow,
        predExpON: predExpON,
        fsOrdinal: fsOrdinal,
        succON: succON,
        stepExpON: stepExpON,
        stepAddON: stepAddON,
        ordPredON: ordPredON,
        cnfFromExponentCounts: cnfFromExponentCounts,
        floorLimitON: floorLimitON,
        jumpBaseON: jumpBaseON,
        largestSuffixON: largestSuffixON,
        addFiniteON: addFiniteON,
        fsValueON: fsValueON,
        variantBaseON: variantBaseON,
        fsVariantValueON: fsVariantValueON
    };
})();
