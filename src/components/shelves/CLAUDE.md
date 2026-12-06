# shelves/
> L2 | 父级: /CLAUDE.md

/bookmarks 下三个收藏夹的实物陈列：Art 是画廊墙，books 是书架，Music 是一台唱机加一个黑胶柜。
其余收藏夹仍用卡片列表（`bookmark-list.jsx`）。

## 数据从哪来
Art: 本地。条目在 `src/data/shelves/art.json`，封面在 `public/shelves/art/`，由 `lib/local-shelves.js` 读出。不从 Raindrop 同步。
Music: 网易云歌单。`lib/netease.js` 取唱机播的那份歌单（`NETEASE_PLAYLIST_ID`），最新加入的 60 首各是一张唱片，封面是歌的专辑图；`lib/spine-color.js` 同样给唱片补上 `spine` 颜色，用在封套侧脊上。取不到歌单时才退回本地的 `src/data/shelves/music.json`。
books: `lib/bookshelf.js`。微信读书优先，取书架上所有非私密的书（不管读没读完）；未配置 `WEREAD_API_KEY` 或请求失败时回退到 Raindrop 的 books 收藏夹（id 登记在 `lib/constants.js` 的 `BOOKMARK_SHELVES`）。
两个上游都只有封面图，没有书脊图。`lib/spine-color.js` 取封面左缘的平均色当书脊颜色，写进条目的 `spine` 字段；书脊的字和宽度由 `lib/book-spine.js` 从书名、作者和 id 算出；书脊按中文书的上下分区排（`spineRuns`、`spineType`）：汉字直立用中文衬线，西文整词侧转用界面字体，两位以内的西文和数字纵中横；书名和作者全名都印全，书名字号自动收缩，作者太长时折成两列。
三者和 Raindrop 收藏夹一起出现在 /bookmarks 的列表里，列表由 `lib/bookmark-collections.js` 拼出。

## 成员清单
index.js: 出口 `BookmarkShelf`，按 kind 选陈列，条目为空时给一行空状态。
gallery-wall.js: 画廊墙。挂线、钉子、画框、卡纸、画芯，下面一块只写标题的展签。
bookshelf.js: 书架的静态结构。书脊朝外排在层板上；每本书是一个立体，书脊面是选书的按钮，封面面是去阅读页的链接。
bookshelf-rows.js: 客户端组件，书架和黑胶柜共用的 ul 外壳和唯一的交互层；`shape` 选尺寸，`compactShape` 在窄屏上替换它。按占位的纵向位置把书分层，每层保持一本封面朝外；点书脊换书，逐帧写 transform，不触发 React 重渲染。
book-pose.js: 书和唱片共用的姿态规则，纯函数。三组尺寸常量（`BOOK`、`RECORD`、窄屏用的 `RECORD_COMPACT`）、朝打开的那本歪斜的角度、一层每一帧的位置。改写自 cali.so（MIT 许可）。
wood-grain.js: 书架层板和黑胶柜木板的木纹。自己写的 WebGL 着色器渲染一张透明底纹理，再按层高用 2D 画布拼成平铺图；思路参考 kynd 的 Wood（The Book of Shaders），代码是重写的。由 bookshelf-rows.js 按需加载。
spine-texture.js: 书脊和唱片侧脊的纸张质感，两组参数：`book` 装帧纸（竖向颗粒和纤维）、`sleeve` 封套卡纸（光滑，带横向折痕和压皱）。用 Paper Shaders 的 Paper Texture 滤镜渲染两张纸纹，截成图片后销毁画布；只开一个 WebGL 画布，因为书有一百多本。由 bookshelf-rows.js 按需加载。
book-pose.test.js: 姿态规则的测试：打开的书按封面宽占位、同层的书不重叠、一层多出的宽度不超过预留的空位。
record-shelf.js: 黑胶柜。上方是 `vinyl-player/turntable.js` 的唱机；柜子有顶板、侧板、隔板和腿。唱片和书同一种摆法：薄侧脊朝外。进页面时每层默认展开最后一张（`opensOnLoad="last"`）；点侧脊后那张封套正面朝外并露出一截黑胶，每层最多一张。柜子下方放音乐短笺和唱机原稿的 CC BY 4.0 署名。
record-disc.js: 客户端组件，封套里的黑胶，只有正面朝外的那张露出来。有音源的可以拖到唱机上或点一下飞过去；用 framer-motion 做拖拽和弹簧。
shelf-link.js: 外壳，有链接是 `a`，没有链接是 `span`；标题只进 aria-label 和悬停提示。
shelf-image.js: 客户端组件。封面加载失败时依次换备用地址、换无图样式。
shelves.module.css: 三种陈列的全部样式。

## 约定
只画实物：不显示摘要、域名、标签，不带标签筛选和分页，条目一次铺开。
三种陈列只认一种条目形状 `{ id, title, subtitle, cover, fallbackCover, href, width, height, audio, spine }`。`spine` 是 `{ color, ink }` 或 null，只有书架用。
交互按实物来：画绕钉子摆动、玻璃反光跟指针走；书脊朝外的书朝打开的那本歪过去，点一本书脊，它转出封面、原来打开的那本转回书脊；唱片和书一样点侧脊换片；正面朝外的那张黑胶滑出封套转动，能拿到唱机上。
指针位置由 `components/pointer-tilt.js` 写成 `--px`、`--py`，样式表决定怎么用。跟随指针的变换不加 CSS 过渡，否则会发黏。
被拖拽的黑胶不能放在带 transform 的祖先里：那会新建层叠上下文，黑胶就盖不过唱机和别的封套。黑胶柜的占位（li）带 translateX，所以黑胶放在占位下、转动的立体之外，并靠 `.bookFrame:has([data-lifted])` 把那一格提到最上层；柜子在 DOM 里排在唱机之后，才盖得过唱机。木板全部用 `.cabinet` 和 `.crate` 的背景画。
唱片封套的尺寸在 book-pose.js 的 `RECORD`、`RECORD_COMPACT`；正面朝外的那张右边多占 `openExtra` 给滑出的黑胶，样式表里的 `--pull` 不能超过它，否则黑胶盖住后面的侧脊、点不到。
唱片侧脊按真唱片取薄（9 到 12 像素），只印一行 7px 的歌名。
书架的尺寸只在 book-pose.js 的 `BOOK` 定义，bookshelf.js 把它写成 CSS 变量；样式表不重复这些数。
书架按书脊宽折行，每层右边留 `BOOK.openReserve` 的空位给打开的那本；改歪斜角度或封面宽度后跑 book-pose.test.js，它会指出空位够不够。
外站封面一律带 `referrerPolicy="no-referrer"`。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
