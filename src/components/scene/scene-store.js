'use client'

/**
 * [INPUT]: 依赖 react 的 useSyncExternalStore、react-dom 的 flushSync；读写 localStorage
 * [OUTPUT]: SCENES、SCENE_LABELS、parseScene、nextScene、readScene、setScene、useScene
 * [POS]: scene/ 的唯一状态源。全站场景三选一（default / sunny / dawn）。SceneWindow 写它，SunnyOverlay 和 DawnMode 读它。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

export const SCENES = ['default', 'sunny', 'dawn']

export const SCENE_LABELS = { default: '默认', sunny: '午后树荫', dawn: 'Dawn' }

const STORAGE_KEY = 'home-scene'

// 旧版只有阳光模式一个布尔值。新键没写过时，沿用旧键的选择。
const LEGACY_SUNNY_KEY = 'sunny-mode'

const EVENT_NAME = 'home-scene-change'

// 场景切换时整页交叉淡入的标记类，样式在 styles/scene-dawn.css
const SWITCHING_CLASS = 'scene-switching'

/* ========================================================================
   纯函数 — 不碰浏览器，供测试直接调用
   ======================================================================== */
export function parseScene(stored, legacySunny) {
  if (SCENES.includes(stored)) return stored

  return legacySunny === 'true' ? 'sunny' : 'default'
}

export function nextScene(scene) {
  return SCENES[(SCENES.indexOf(scene) + 1) % SCENES.length]
}

/* ========================================================================
   共享状态 — localStorage 存值，CustomEvent 通知同页组件，storage 事件通知其他标签页
   ======================================================================== */
export function readScene() {
  return parseScene(localStorage.getItem(STORAGE_KEY), localStorage.getItem(LEGACY_SUNNY_KEY))
}

function subscribe(onChange) {
  window.addEventListener(EVENT_NAME, onChange)
  window.addEventListener('storage', onChange)

  return () => {
    window.removeEventListener(EVENT_NAME, onChange)
    window.removeEventListener('storage', onChange)
  }
}

function getServerSnapshot() {
  return 'default'
}

export function setScene(scene) {
  const apply = () => {
    localStorage.setItem(STORAGE_KEY, scene)
    window.dispatchEvent(new Event(EVENT_NAME))
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (reduceMotion || !document.startViewTransition) return apply()

  // View Transition 要求回调返回时 DOM 已是新状态，所以用 flushSync 同步完成 React 渲染
  const root = document.documentElement
  root.classList.add(SWITCHING_CLASS)
  document.startViewTransition(() => flushSync(apply)).finished.finally(() => root.classList.remove(SWITCHING_CLASS))
}

export function useScene() {
  const scene = useSyncExternalStore(subscribe, readScene, getServerSnapshot)

  return { scene, setScene }
}
