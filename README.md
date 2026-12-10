# aigc-3d

用 AI + Three.js 把热门剧集里的建筑做成可在线漫游的 3D 网页场景。每个建筑一个文件夹，纯静态，GitHub Pages 直接发布。

| 文件夹 | 剧集 | 建筑 | 在线 |
|---|---|---|---|
| `zhifou-gufu/` | 《知否知否应是绿肥红瘦》 | 顾廷烨 · 宁远侯府 | https://huichen.dev/aigc-3d/zhifou-gufu/ |

每个文件夹里：`index.html` + `main.js`（场景代码）+ `vendor/`（本地 three.js）+ `assets/` + `PROMPT.md`（生成这个场景的提示词）。

新增建筑：复制一个文件夹，改 `PROMPT.md` 的「场景设定」，让 Codex 按提示词改 `main.js`，再在根目录 `index.html` 加一张卡片。

非官方二创，仅作建筑美学致敬，不含剧照、片段与演员肖像。
