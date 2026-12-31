# expandFOS

FOS 2.0 的展开器，树展开逻辑从 ne-rewritten 拆出来简化过，记号是 FOS 2.0 文档里的那 20 个，外加一个首列主导比较的 pPMPN 歧义解释。

纯 HTML + JS，没有框架也不用编译，浏览器直接打开 `index.html` 就能跑。

- `index.html` / `style.css`：界面
- `js/tree.js`：树的列表结构、bound、单次/单层展开和标准性检查
- `js/app.js`：页面按钮和树渲染
- `js/notations/*.js`：每个记号一个文件，往 `window.FOS2_NOTATIONS` 注册

`tools-headless-test.js` 是 Node 下的无头自检脚本（`node tools-headless-test.js`）：加载页面全部记号脚本，检查每个记号的基本列、比较与连续展开，并验证知乎《pPMPN》原稿位比较下 `[c=k+1] < [c=k]` 的下降链。`js/pmpn.js` 额外导出 `FOS2_PMPN.articleCompare(exprA, exprB, 'p'|'h', forward)` 供核对原稿定义；页面树展开仍使用可良基的规范形基本列与比较。
