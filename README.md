# aigc-3d

用 AI + Three.js 把热门剧集里的建筑做成可在线漫游的 3D 网页场景。每个建筑一个文件夹，纯静态，GitHub Pages 直接发布。

| 文件夹 | 剧集 | 建筑 | 在线 |
|---|---|---|---|
| `zhifou-gufu/` | 《知否知否应是绿肥红瘦》 | 顾廷烨 · 宁远侯府（v2：可进入正厅/正房、步行模式、斗拱筒瓦、荷塘倒影） | https://huichen.dev/aigc-3d/zhifou-gufu/ （v1：`zhifou-gufu/v1/`） |
| `zhifou-chengyuan/jiaxiju/` | 《知否知否应是绿肥红瘦》 | 澄园 · 嘉禧居（明兰与顾廷烨的正房小院，院落+室内+机位导览） | https://huichen.dev/aigc-3d/zhifou-chengyuan/jiaxiju/ |

每个文件夹里：`index.html` + `main.js`（入口）+ `js/`（按模块拆分的场景代码：贴图、材质、屋顶、建筑、室内、园林、植物、天空、后期、操控、漫游、总平面）+ `assets/` + `PROMPT.md`（生成这个场景的提示词）。three.js 走 npmmirror CDN。

新增建筑：复制一个文件夹，改 `PROMPT.md` 的「场景设定」，让 Codex 按提示词改 `js/layout.js`（总平面）和相关模块，再在根目录 `index.html` 加一张卡片。

非官方二创，仅作建筑美学致敬，不含剧照、片段与演员肖像。
