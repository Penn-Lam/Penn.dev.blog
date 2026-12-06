'use client'

/**
 * [INPUT]: 依赖 ./scene-store 的 useScene、readScene；依赖 ./scene-boot 的 THEMED_SCENE；样式在 styles/scene-dusk.css
 * [OUTPUT]: DuskMode（无界面，只写 <html data-scene>）
 * [POS]: scene/ 的 Dusk 主题开关。挂在 app/layout.js，全站生效。它管访客在页面里切换的那一刻；
 *        整页加载时的第一帧归 scene-boot.js 的内联脚本。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useLayoutEffect } from 'react'

import { THEMED_SCENE } from './scene-boot'
import { readScene, useScene } from './scene-store'

export function DuskMode() {
  const { scene } = useScene()

  // 用 layout effect：场景在全屏暗场全黑的那一帧换，属性要在浏览器下一次绘制前写好。
  // 写的是 readScene() 的真实值，不是 scene：水合那一遍 scene 还是服务端的 default，
  // 照它写会把首帧脚本（scene-boot.js）刚写好的属性擦掉，页面闪一下默认主题。scene 只用来触发重跑。
  // 没有清理函数：本组件挂在根布局，不卸载；清理会在每次切换时先擦一遍属性
  useLayoutEffect(() => {
    const root = document.documentElement

    if (readScene() === THEMED_SCENE) root.dataset.scene = THEMED_SCENE
    else delete root.dataset.scene
  }, [scene])

  return null
}
