'use client'

/**
 * [INPUT]: 依赖 ./scene-store 的 useScene；样式在 styles/scene-dawn.css
 * [OUTPUT]: DawnMode（无界面，只写 <html data-scene>）
 * [POS]: scene/ 的 Dawn 主题开关。挂在 app/layout.js，全站生效。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useLayoutEffect } from 'react'

import { useScene } from './scene-store'

export function DawnMode() {
  const { scene } = useScene()

  // 用 layout effect：setScene 的 View Transition 在 flushSync 返回时就要拿到新主题
  useLayoutEffect(() => {
    const root = document.documentElement

    if (scene === 'dawn') root.dataset.scene = 'dawn'
    else delete root.dataset.scene

    return () => {
      delete root.dataset.scene
    }
  }, [scene])

  return null
}
