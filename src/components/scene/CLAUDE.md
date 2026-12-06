# scene/

> L2 | 父级: /CLAUDE.md

全站的场景，切换入口在首页。场景三选一：`default`（默认）、`sunny`（午后树荫）、`dawn`（Dawn）。场景由访客手动切换，不读系统时间，也不跟随系统深浅色。

## 数据流

`scene-store.js` 是唯一状态源，值存在 localStorage 的 `home-scene`。 `scene-window.js`
写场景；`components/sunny-mode.js` 的 `SunnyOverlay` 和 `dawn-mode.js` 读场景。旧版只有布尔值 `sunny-mode`。`home-scene`
没写过时，`parseScene` 把旧值 `true` 读成 `sunny`。

## 成员清单

scene-store.js: 场景状态。`useSyncExternalStore` 读，`setScene` 写并广播；支持 View
Transition 的浏览器里整页交叉淡入 0.5 秒。scene-store.test.js: 场景轮换顺序和旧键回退的测试。scene-window.js: 舷窗形状的切换按钮。点一下：遮光板关上、换到下一个场景、遮光板打开。遮光板位置逐帧写 CSS 变量，不触发 React 重渲染。scene-window.module.css: 舷窗的材质。浅色与 Dawn 各一套图层，按
`data-scene` 交叉淡入。颜色是实物固有色，写字面值。dawn-mode.js: 无界面组件。场景是 `dawn` 时给 `<html>` 写
`data-scene="dawn"`。样式在 `src/styles/scene-dawn.css`。

## 约定

场景全站生效：`SunnyOverlay` 和 `DawnMode` 挂在 `app/layout.js`。切换入口 `SceneWindow` 只在首页。切换音效
`public/assets/shade-flip.mp3` 是一段文件：关窗声在 0 秒，开窗声在 0.6 秒，和 `scene-window.js` 的 `CLOSE_MS`、`HOLD_MS`
对齐；改动画时长要重剪音效。当前素材是爱给网条目 window_metal_sm_5（小金属窗滑开、滑合）的高品质 MP3，由芃芃的账号下载；该条目没有写明授权协议，上线前先确认授权。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
