// 树结构和展开规则跟 ne-rewritten 的 core/tree.ts、core/expander.ts 保持一致：
// 列表（先根遍历）严格递减，bound 取列表里的下一项，只能往首子或末兄弟两端插。
var TREE_MAX_FIND_FS = 10;
var tree_uid = 0;

function create_node(expr, parent, index) {
    var path = parent && parent.path !== undefined ? (parent.path ? parent.path + ',' + index : '' + index) : '' + index;
    return { expr: expr, children: [], parent: parent, index: index, path: path, uid: ++tree_uid };
}

function init_tree(notation) {
    var root = { expr: null, children: [], parent: null, index: -1, path: '', uid: 0 };
    var exprs = notation.init();
    for (var i = 0; i < exprs.length; i++) {
        root.children.push(create_node(exprs[i], root, i));
    }
    return root;
}

function prepend_child(node, expr) {
    var first_index = node.children.length > 0 ? node.children[0].index : 1;
    var child = create_node(expr, node, first_index - 1);
    node.children.unshift(child);
    return child;
}

function append_sibling(node, expr) {
    var p = node.parent;
    var last_index = p.children.length > 0 ? p.children[p.children.length - 1].index : -1;
    var child = create_node(expr, p, last_index + 1);
    p.children.push(child);
    return child;
}

function append_root_child(root, expr) {
    var last_index = root.children.length > 0 ? root.children[root.children.length - 1].index : -1;
    var child = create_node(expr, root, last_index + 1);
    root.children.push(child);
    return child;
}

function remove_node(node) {
    var p = node.parent;
    if (!p) return;
    var pos = node.index - p.children[0].index;
    if (pos >= 0 && pos < p.children.length && p.children[pos] === node) {
        p.children.splice(pos, 1);
    } else {
        var i = p.children.indexOf(node);
        if (i >= 0) p.children.splice(i, 1);
    }
}

function array_pos(node) {
    return node.parent.children.indexOf(node);
}

function refresh_paths(node) {
    var p = node.parent;
    node.path = p ? (p.path ? p.path + ',' + node.index : '' + node.index) : '';
    for (var i = 0; i < node.children.length; i++) refresh_paths(node.children[i]);
}

function adopt_bound_as_child(node, next, result_expr, notation) {
    if (node.children.length > 0) return undefined;
    if (notation.compare(next.expr, result_expr) !== 0) return undefined;
    var old_parent = next.parent;
    if (!old_parent) return undefined;
    var pos = old_parent.children.indexOf(next);
    if (pos < 0) return undefined;
    old_parent.children.splice(pos, 1);
    next.parent = node;
    next.index = (node.children.length > 0 ? node.children[0].index : 1) - 1;
    node.children.unshift(next);
    refresh_paths(next);
    return next;
}

function next_sibling(node, skip) {
    var parent = node.parent;
    if (!parent) return undefined;
    if (skip & 2) return next_sibling(parent, 0);
    var pos = array_pos(node);
    if (pos < parent.children.length - 1) return parent.children[pos + 1];
    return next_sibling(parent, 0);
}

function find_next(node, skip) {
    if (!(skip & 1) && node.children.length > 0) return node.children[0];
    return next_sibling(node, skip || 0);
}

function get_bound(node) {
    var next = find_next(node, 0);
    return next ? next.expr : undefined;
}

function resolve_fs(notation, variant) {
    if (variant && notation.FS_equiv && notation.FS_equiv[variant]) return notation.FS_equiv[variant];
    if (variant && variant === 'FS') return notation.FS;
    return notation.FS;
}

function generate_fs(node, notation, fs, bound, variant) {
    var i = node.fs_state && node.fs_state.variant === variant ? node.fs_state.index + 1 : 0;
    var reject = 0;
    var start_time = new Date().getTime();
    while (true) {
        if (new Date().getTime() - start_time > 8000) {
            throw new Error('基本列试展开超过 8 秒，已中止本次展开');
        }
        if (node.children.length === 0 && reject > TREE_MAX_FIND_FS) {
            var err = new Error('当前节点试展开次数过多，基本列可能没有超过它的下一项');
            err.name = 'FsTrialError';
            throw err;
        }
        var res = fs(node.expr, i);
        if (bound === undefined || notation.compare(res, bound) > 0) {
            node.fs_state = { index: i, variant: variant };
            return res;
        }
        i++;
        reject++;
    }
}

function expand_single(node, notation, fs, variant, as_sibling) {
    var bound = get_bound(node);
    var result_expr;
    if (notation.is_limit(node.expr)) {
        result_expr = generate_fs(node, notation, fs, bound, variant);
    } else {
        result_expr = fs(node.expr, 0);
        if (notation.compare(result_expr, node.expr) >= 0) return undefined;
        if (bound !== undefined && notation.compare(result_expr, bound) <= 0) {
            if (notation.compare(result_expr, bound) === 0) {
                var next = find_next(node, 0);
                if (next) {
                    var adopted = adopt_bound_as_child(node, next, result_expr, notation);
                    if (adopted) return { node: adopted, fresh: false };
                }
            }
            return undefined;
        }
    }
    var new_node = as_sibling && node.children.length === 0
        ? append_sibling(node, result_expr)
        : prepend_child(node, result_expr);
    return { node: new_node, fresh: true };
}

function expand_tier_impl(node, notation, fs, variant, tier, as_sibling) {
    var inserted_as_sibling = as_sibling && node.children.length === 0;
    var step = expand_single(node, notation, fs, variant, inserted_as_sibling);
    if (!step) return undefined;
    var new_node = step.node;
    if (step.fresh && tier > 0) {
        var next_as_sibling = inserted_as_sibling || node.children.length === 1;
        expand_tier_impl(new_node, notation, fs, variant, tier, next_as_sibling);
        if (tier > 1) {
            if (new_node.children.length > 0) {
                expand_tier_impl(new_node.children[new_node.children.length - 1], notation, fs, variant, tier - 1, true);
            } else {
                expand_tier_impl(new_node, notation, fs, variant, tier - 1, false);
            }
        }
    }
    return new_node;
}

function expand_item(node, notation, tier, variant) {
    var v = variant || '';
    var fs = resolve_fs(notation, v);
    var t = tier || 0;
    var parent = node.parent;
    var is_last = parent && parent.children.length > 0 &&
        parent.children[parent.children.length - 1] === node;
    var as_sibling = !!(parent && parent.parent && is_last && node.children.length === 0);
    return expand_tier_impl(node, notation, fs, v, t, as_sibling);
}

function check_is_standard(expr, notation, variant) {
    var fs = resolve_fs(notation, variant || '');
    var upper;
    var upper_i = 0;
    var initial = notation.init();
    for (var i = 0; i < initial.length; i++) {
        var cmp = notation.compare(initial[i], expr);
        if (cmp === 0) return true;
        if (cmp > 0) upper = initial[i];
        else break;
    }
    if (upper === undefined) return false;
    while (true) {
        if (upper_i > TREE_MAX_FIND_FS) return false;
        if (upper_i > 0 && !notation.is_limit(upper)) return false;
        var cur = fs(upper, upper_i);
        var c = notation.compare(cur, expr);
        upper_i++;
        if (c === 0) return true;
        if (c > 0) {
            upper = cur;
            upper_i = 0;
        }
    }
}

function preorder_nodes(root) {
    var out = [];
    function walk(n) {
        if (n.expr !== null) out.push(n);
        for (var i = 0; i < n.children.length; i++) walk(n.children[i]);
    }
    walk(root);
    return out;
}
