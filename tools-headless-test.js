// 无头自检：node tools-headless-test.js
// 加载 index.html 用到的全部记号脚本和 tree.js，逐个检查基本列、比较与展开。
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const root = path.join(__dirname);
const ctx = { console, window: {} };
ctx.window = ctx;
vm.createContext(ctx);
const files = ["js/ord_canon.js", "js/pmpn.js", "js/fosnn.js"];
for (const f of fs.readdirSync(path.join(root, "js/notations")).filter(x => x.endsWith(".js")).sort()) {
    files.push("js/notations/" + f);
}
files.push("js/tree.js");
for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f });
let failed = 0;
for (const n of ctx.FOS2_NOTATIONS) {
    let msg = "";
    try {
        for (let i = 0; i < 6; i++) n.display.plain(n.FS("Limit", i));
        let node = ctx.init_tree(n).children[0];
        for (let i = 0; i < 4 && n.is_limit(node.expr); i++) {
            const child = ctx.expand_item(node, n, 0, "");
            if (!child) throw new Error("极限项展不动：" + n.display.plain(node.expr));
            node = child;
        }
        const sample = n.FS("Limit", 0);
        const c = n.compare(sample, n.FS("Limit", 1));
        if (!(c < 0)) throw new Error("基本列未递增");
    } catch (e) {
        failed++;
        msg = " :: " + (e && e.message ? e.message : String(e));
    }
    console.log((msg ? "FAIL " : "OK   ") + n.id + msg);
}
// 知乎原稿 PMPN 位比较：单列 c=k 产生 E_{k+1} < E_k 的下降链。
const O = ctx.FOS2_PMPN;
let down = true;
for (let k = 0; k < 4; k++) {
    // 项 (a,b,c,v) = (1,1,k,1)，单列表达式 [ [项] ]
    const A = [[{ a: 1, b: 1, c: k + 1, v: 1 }]];
    const B = [[{ a: 1, b: 1, c: k, v: 1 }]];
    if (!(O.articleCompare(A, B, "p", false) < 0)) down = false;
}
if (!down) { failed++; console.log("FAIL pmpn article low-order chain"); }
else console.log("OK   pmpn article low-order chain");
console.log(failed ? ("FAILED " + failed) : "ALL OK");
process.exit(failed ? 1 : 0);
