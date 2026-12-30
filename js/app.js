(function () {
    // 每个记号文件往 window.FOS2_NOTATIONS 里 push 自己，按出现顺序分组
    var notations = window.FOS2_NOTATIONS || [];
    var groups = [];
    notations.forEach(function (n) {
        var g = null;
        for (var i = 0; i < groups.length; i++) {
            if (groups[i].label === n.group) { g = groups[i]; break; }
        }
        if (!g) { g = { label: n.group, list: [] }; groups.push(g); }
        g.list.push(n);
    });

    var $ = function (id) { return document.getElementById(id); };
    var notation_sel = $('notation');
    var preset_sel = $('preset');
    var tree_div = $('tree');
    var msg_span = $('msg');
    var variant_sel = $('fs-variant');

    var cur = groups[0].list[0];
    var root = init_tree(cur);
    var selected = root.children.length ? root.children[0] : null;

    function setMsg(text) {
        msg_span.textContent = text || '';
    }

    function plain(e) {
        return cur.display.plain(e);
    }

    function currentFS() {
        var key = variant_sel.value;
        if (key && cur.FS_equiv && cur.FS_equiv[key]) return cur.FS_equiv[key];
        return cur.FS;
    }

    function buildVariants() {
        variant_sel.innerHTML = '';
        var def = document.createElement('option');
        def.value = '';
        def.textContent = '默认';
        variant_sel.appendChild(def);
        var eq = cur.FS_equiv || {};
        Object.keys(eq).forEach(function (k) {
            var opt = document.createElement('option');
            opt.value = k;
            opt.textContent = k;
            variant_sel.appendChild(opt);
        });
    }

    function currentTier() {
        var r = document.querySelector('input[name="tier"]:checked');
        return r ? parseInt(r.value, 10) : 0;
    }

    function buildNotationSelect() {
        groups.forEach(function (g) {
            var og = document.createElement('optgroup');
            og.label = g.label;
            g.list.forEach(function (n) {
                var opt = document.createElement('option');
                opt.value = n.id;
                opt.textContent = n.name;
                og.appendChild(opt);
            });
            notation_sel.appendChild(og);
        });
    }

    function buildPresets() {
        preset_sel.innerHTML = '';
        var items = ['Limit'];
        for (var k = 0; k < 6; k++) {
            items.push(plain(cur.FS('Limit', k)));
        }
        items.forEach(function (s, idx) {
            var opt = document.createElement('option');
            opt.value = s;
            opt.textContent = (idx === 0 ? 'Limit' : '基本列第 ' + (idx - 1) + ' 项: ' + s);
            preset_sel.appendChild(opt);
        });
    }

    function addRootExpr(expr) {
        var node = append_root_child(root, expr);
        selected = node;
        render();
        return node;
    }

    function doExpand(node, tier) {
        if (!node) return;
        selected = node;
        try {
            var child = expand_item(node, cur, tier, variant_sel.value);
            if (child) selected = child;
            setMsg(child ? '' : '展不动了：没有落在下一项之上的新项');
        } catch (e) {
            setMsg(e && e.message ? e.message : String(e));
        }
        render();
    }

    function renderNode(node, ul) {
        var li = document.createElement('li');
        var sp = document.createElement('span');
        sp.className = 'expr' + (node === selected ? ' selected' : '');
        sp.textContent = plain(node.expr);
        sp.onclick = function () { doExpand(node, currentTier()); };
        li.appendChild(sp);

        var btns = document.createElement('span');
        btns.className = 'node-btns';
        var ops = [
            ['单次', function () { doExpand(node, 0); }],
            ['单层', function () { doExpand(node, 1); }],
            ['选中', function () { selected = node; render(); }],
            ['删', function () {
                remove_node(node);
                if (selected === node) selected = null;
                render();
            }]
        ];
        ops.forEach(function (pair) {
            var b = document.createElement('button');
            b.type = 'button';
            b.textContent = pair[0];
            b.onclick = pair[1];
            btns.appendChild(b);
        });
        li.appendChild(btns);

        if (node.children.length > 0) {
            var sub = document.createElement('ul');
            sub.className = 'tree';
            node.children.forEach(function (c) { renderNode(c, sub); });
            li.appendChild(sub);
        }
        ul.appendChild(li);
    }

    function renderSide(forceFs) {
        var info = $('node-info');
        info.innerHTML = '';
        if (selected) {
            var lines = [
                '表达式: ' + plain(selected.expr),
                '下一项 bound: ' + (get_bound(selected) !== undefined ? plain(get_bound(selected)) : '(无)'),
                '是否极限: ' + (cur.is_limit(selected.expr) ? '是' : '否') + '，子节点数: ' + selected.children.length
            ];
            lines.forEach(function (t) {
                var d = document.createElement('div');
                d.textContent = t;
                info.appendChild(d);
            });
        } else {
            info.textContent = '未选中';
        }

        var tbl = $('fs-table');
        var needFs = forceFs || $('fs-auto').checked || tbl.rows.length === 0 || tbl.getAttribute('data-node') !== String(selected ? selected.uid : '');
        tbl.setAttribute('data-node', String(selected ? selected.uid : ''));
        if (!needFs) {
            renderFlat();
            return;
        }
        tbl.innerHTML = '';
        if (selected) {
            var trh = document.createElement('tr');
            var th1 = document.createElement('th');
            th1.textContent = 'n';
            var th2 = document.createElement('th');
            th2.textContent = 'FS(选中项, n)';
            trh.appendChild(th1);
            trh.appendChild(th2);
            tbl.appendChild(trh);

            var count = parseInt($('fs-num').value, 10);
            if (isNaN(count) || count < 1) count = 6;
            if (count > 30) count = 30;
            for (var i = 0; i < count; i++) {
                var tr = document.createElement('tr');
                var td0 = document.createElement('td');
                td0.textContent = String(i);
                var td1 = document.createElement('td');
                try {
                    td1.textContent = plain(currentFS()(selected.expr, i));
                } catch (e) {
                    td1.textContent = '出错: ' + (e && e.message ? e.message : e);
                }
                tr.appendChild(td0);
                tr.appendChild(td1);
                tbl.appendChild(tr);
            }
        }
        renderFlat();
    }

    function renderFlat() {
        var flat = $('flat-list');
        flat.innerHTML = '';
        preorder_nodes(root).forEach(function (n, idx) {
            var line = document.createElement('div');
            line.textContent = (idx + 1) + '. ' + plain(n.expr);
            flat.appendChild(line);
        });
    }

    function render() {
        tree_div.innerHTML = '';
        if (root.children.length === 0) {
            var empty = document.createElement('div');
            empty.textContent = '（空，点上面的“重置为默认初值”或在上方加入表达式）';
            tree_div.appendChild(empty);
        } else {
            var ul = document.createElement('ul');
            ul.className = 'tree';
            root.children.forEach(function (c) { renderNode(c, ul); });
            tree_div.appendChild(ul);
        }
        renderSide();
    }

    function switchNotation(id) {
        for (var i = 0; i < notations.length; i++) {
            if (notations[i].id === id) {
                cur = notations[i];
                break;
            }
        }
        root = init_tree(cur);
        selected = root.children.length ? root.children[0] : null;
        buildPresets();
        buildVariants();
        setMsg('');
        render();
    }

    notation_sel.onchange = function () { switchNotation(notation_sel.value); };

    $('btn-init').onclick = function () {
        root = init_tree(cur);
        selected = root.children.length ? root.children[0] : null;
        setMsg('');
        render();
    };

    $('btn-clear').onclick = function () {
        root = { expr: null, children: [], parent: null, index: -1, path: '', uid: 0 };
        selected = null;
        setMsg('');
        render();
    };

    $('btn-add-preset').onclick = function () {
        var s = preset_sel.value;
        try {
            var e = s === 'Limit' ? 'Limit' : cur.display.from_display(s);
            addRootExpr(e);
            setMsg('');
        } catch (err) {
            setMsg('预设加入失败: ' + (err && err.message ? err.message : err));
        }
    };

    function addCustom() {
        var s = $('custom-expr').value.trim();
        if (!s) {
            setMsg('先输入表达式');
            return;
        }
        try {
            var e = s === 'Limit' ? 'Limit' : cur.display.from_display(s);
            addRootExpr(e);
            setMsg('');
        } catch (err) {
            setMsg('表达式解析失败，检查一下格式');
        }
    }

    $('btn-add-custom').onclick = addCustom;
    $('custom-expr').onkeydown = function (e) {
        if (e.key === 'Enter') addCustom();
    };

    $('btn-node-single').onclick = function () { doExpand(selected, 0); };
    $('btn-node-tier1').onclick = function () { doExpand(selected, 1); };
    $('btn-node-std').onclick = function () {
        if (!selected) return;
        var t0 = new Date().getTime();
        var ok = check_is_standard(selected.expr, cur, variant_sel.value);
        setMsg('标准性检查: ' + (ok ? '标准' : '非标准或超出检查上限') + ' (' + (new Date().getTime() - t0) + 'ms)');
    };
    $('btn-node-del').onclick = function () {
        if (!selected) return;
        remove_node(selected);
        selected = null;
        setMsg('');
        render();
    };
    $('btn-fs').onclick = function () { renderSide(true); };
    variant_sel.onchange = function () { renderSide(true); };
    $('fs-auto').onchange = function () { renderSide(); };

    buildNotationSelect();
    buildPresets();
    buildVariants();
    render();

    // 留几个句柄方便在控制台或脚本里直接调
    window.notations = notations;
    window.expandFOS = {
        root: function () { return root; },
        selected: function () { return selected; },
        notation: function () { return cur; },
        switchNotation: switchNotation,
        doExpand: doExpand,
        addRootExpr: addRootExpr
    };
})();
