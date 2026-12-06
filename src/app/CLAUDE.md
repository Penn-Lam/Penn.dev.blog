# src/app/
> L2 | 父级: /CLAUDE.md

App Router 根。不要再写动态 `icon.js`。

## 站点图标
favicon.ico: 多尺寸 ICO（16/32/48），文件约定自动注入 `/favicon.ico`
shared-metadata.js: 标题、描述、OG，以及 16/32 PNG 与 apple-touch-icon 的 icons 清单；layout.js 原样导出
manifest.js: 生成 `/manifest.webmanifest`，只放 Android 192/512（安装到主屏幕，不进标签页 `<link rel="icon">`）

## 根契约
layout.js: 根布局 + `metadata` / `viewport`（主题色 white，与 manifest 对齐）；用 next/font/local 加载四款 web font（iA Writer 用可变字重版并预加载；栏目标题手写体 Covered By Your Grace 带 size-adjust 110%），字体栈只在 styles/theme.css 写
shared-metadata.js: 站点标题、描述、OG 尺寸，被 layout 与 manifest 共用；另导出 sharedOpenGraph（根布局用）和 homeOpenGraph（首页用，多一条 og:video）
opengraph-image.js: 首页 OG 图，直接返回预渲染的 src/assets/og/home.png（黑底屏保版式）
page.js: 首页；导出 metadata 只为挂 og:video（public/og/home.mp4）

## OG 图
首页一种版式，其余页面一种版式，不再有第三种。
首页：黑底、名字居中、五张专辑封面弹跳。画面源头是 scripts/og/home-scene.html；scripts/og/render-home.mjs 逐帧截图，一次导出静态图和 16 秒无声 MP4。视频第一帧就是静态图。
栏目页（writing、bookmarks、journey、workspace、visual、stack 的 opengraph-image.js）：唱片 + 斜体英文栏目名，stack 用卡带。栏目名和封面写死在各文件里，不读 Contentful。
文章类页面（writing/[slug]、bookmarks/[slug]、[slug] 的 og.png/route.js）：标题里夹一张唱片。唱片顶替标题的第一个标点；标题没有标点时排在末尾。封面按 slug 取固定的一张。
出图入口只有 lib/og.js 的 renderOgImage；版式只在 components/og-image.js；字体清单只在 lib/fonts.js 的 getOgFonts。
og:video 只在首页。Next 不补全 videos 的相对地址，所以 shared-metadata.js 里拼成绝对地址。
not-found.js: 全局 404
robots.js / sitemap.js: 爬虫入口
llms.txt/: AI agent 使用与发现入口

## 路由
[slug]/: 构建时已知的 Contentful 动态页；未知 slug 必须保持真实 404
about/ contact/ privacy/: 静态信任页
writing/ bookmarks/ journey/ stack/ workspace/ visual/ friends/ musings/: 内容分区
sign-in/: 登录
api/: Route Handlers（auth、comments、draft、revalidate、提交表单、唱机歌单 playlist 等）

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
