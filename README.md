# expandFOS

FOS 2.0 的展开器，树展开逻辑从 ne-rewritten 拆出来简化过，记号是 FOS 2.0 文档里的那 20 个，外加一个首列主导比较的 pPMPN 歧义解释。

纯 HTML + JS，没有框架也不用编译，浏览器直接打开 `index.html` 就能跑。

- `index.html` / `style.css`：界面
- `js/tree.js`：树的列表结构、bound、单次/单层展开和标准性检查
- `js/app.js`：页面按钮和树渲染
- `js/notations/*.js`：每个记号一个文件，往 `window.FOS2_NOTATIONS` 注册
