'use client'

/**
 * [INPUT]: 依赖 ./scene-store 的 useScene；样式在 styles/scene-dusk.css
 * [OUTPUT]: DuskMode（无界面，只写 <html data-scene>）
 * [POS]: scene/ 的 Dusk 主题开关。挂在 app/layout.js，全站生效。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useLayoutEffect } from 'react'

import { useScene } from './scene-store'

export function DuskMode() {
  const { scene } = useScene()

  // 用 layout effect：场景在全屏暗场全黑的那一帧换，属性要在浏览器下一次绘制前写好
  useLayoutEffect(() => {
    const root = document.documentElement

    if (scene === 'dusk') root.dataset.scene = 'dusk'
    else delete root.dataset.scene

    return () => {
      delete root.dataset.scene
    }
  }, [scene])

  return null
}
