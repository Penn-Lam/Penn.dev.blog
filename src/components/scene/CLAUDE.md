# scene/

> L2 | 父级: /CLAUDE.md

全站的场景，切换入口在首页。场景三选一：`default`（界面上叫 Morning）、`sunny`（Afternoon，午后树荫）、`dusk`（Dusk）。场景由访客手动切换，不读系统时间，也不跟随系统深浅色。

## 数据流

`scene-store.js` 是唯一状态源，值存在 localStorage 的 `home-scene`。 `scene-window.js`
写场景；`components/sunny-mode.js` 的 `SunnyOverlay` 和 `dusk-mode.js` 读场景。旧版只有布尔值 `sunny-mode`。`home-scene`
没写过时，`parseScene` 把旧值 `true` 读成 `sunny`。

## 成员清单

scene-store.js: 场景状态。`useSyncExternalStore` 读，`setScene` 写并广播。只换值，不做过场。

scene-store.test.js: 场景轮换顺序、旧键回退和音效播放的测试。

scene-window.js: 舷窗形状的切换按钮，也是过场的唯一执行者。舷窗是一张内联 SVG。点一下：遮光板关上、换到下一个场景、遮光板打开。遮光板位置
`p`（0 全开，1 全关）逐帧写 CSS 变量，不触发 React 重渲染。同一个 `p`
驱动全屏暗场。暗场是以舷窗为圆心的径向渐变，七个色标平滑衰减，没有光圈的边：舷窗是光源，离窗越远暗得越早，关严时整屏全黑，场景在全黑里换。暗场用
`createPortal` 挂到 `body`，组件卸载时一起消失。

scene-window-shapes.js: 舷窗各层的轮廓（外壳、两级台阶、玻璃、遮光板），SVG 路径，坐标系宽 120、高 172.61。从一张真实舷窗照片上逐条描出来，数值由脚本生成，不手改单个坐标。被遮光板挡住的顶部是估计值。

scene-window.module.css: 舷窗的颜色、光影和全屏暗场
`.dim`。形状不在这里。光照约定：窗玻璃是光源，外壳背光发灰，台阶受光发白，右侧一束斜光，左下角一条斜向明暗交界线。浅色与 Dusk 是挂在
`.window` 上的两套调色板变量，按 `data-scene` 切换。颜色是实物固有色，写字面值。

scene-boot.js: 服务端组件 `SceneBootScript` 与存储键 `STORAGE_KEY`。一段放在 `<head>` 的内联脚本，在浏览器画第一帧之前读 `localStorage` 并写好 `<html data-scene>`。没有它，整页加载时会先闪一下默认主题。
dusk-mode.js: 无界面组件。场景是 `dusk` 时给 `<html>` 写 `data-scene="dusk"`。样式在 `src/styles/scene-dusk.css`。

## 约定

场景全站生效：`SunnyOverlay` 和 `DuskMode` 挂在 `app/layout.js`。切换入口 `SceneWindow` 只在首页。切换音效
`public/assets/shade-flip.mp3` 是一段文件：关窗声在 0 秒，开窗声在 0.6 秒，和 `scene-window.js` 的 `CLOSE_MS`、`HOLD_MS`
对齐；改动画时长要重剪音效。系统设置了“减少动态效果”时，点击直接换场景：没有遮光板动画，没有暗场，也不播音效。当前素材是爱给网条目 window_metal_sm_5（小金属窗滑开、滑合）的高品质 MP3，由芃芃的账号下载；该条目没有写明授权协议，上线前先确认授权。

彩蛋：访客把场景切到 `dusk` 时，全站播放器开始放歌单。订阅方是 `vinyl-player/music-player.js`，经 `scene-store.js` 的
`onSceneSwitch`；scene/ 不依赖 vinyl-player。

触屏约定：整扇窗 `touch-action: manipulation`，手指落在窗身上页面照常滚动；只有上半截的把手区
`.grip`（`touch-action: none`）能起手拉板。不要把 `touch-action: none` 写回整扇窗，窗会变成滚动陷阱。悬停探板只在
`(hover: hover)` 下生效，触屏用 `:active`。窄屏上舷窗在首页水平居中（`app/page.js` 的 `self-center md:self-auto`）。

首帧约定：`<html data-scene>` 有两个写入方。整页加载的第一帧由 `scene-boot.js` 写；之后的切换由 `dusk-mode.js` 写，它读 `readScene()` 的真实值，不读水合期间还是 `default` 的 hook 值。场景只存在访客的浏览器里，服务端渲染不出主题，所以首帧只能靠内联脚本。

云海图是 480×720 的 WebP，用 `slimdeer` 压缩（每张约 2KB）。换图时先出 PNG 再 `slimdeer <图>.png --format webp`；slimdeer 0.3.1 不认 ffmpeg 写出的 JPEG（文件头没有 JFIF 段），所以不要拿 JPEG 直接喂。

预热约定：为了第一次切换不卡，声音提前加载。舷窗挂上后在浏览器空闲时加载翻板音效，并经 `scene-store.js` 的 `announceUpcomingScene` 预告下一个场景；`components/sunny-mode.js`（环境音 770KB）和 `vinyl-player/music-player.js`（播放器与第一首歌）经 `onUpcomingScene` 各自预热。预告只在有舷窗的页面发出，所以其他页面不会白下载。访客开省流量模式时不预告。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
