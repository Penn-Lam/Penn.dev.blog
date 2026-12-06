'use client'

/**
 * [INPUT]: 依赖 react 的 useSyncExternalStore；依赖 ./scene-boot 的 STORAGE_KEY；读写 localStorage
 * [OUTPUT]: SCENES、SCENE_LABELS、parseScene、nextScene、readScene、setScene、onSceneSwitch、announceUpcomingScene、onUpcomingScene、useScene
 * [POS]: scene/ 的唯一状态源。全站场景三选一（default / sunny / dusk）。SceneWindow 写它，SunnyOverlay 和 DuskMode 读它。
 *        这里只换值，不做过场。过场（遮光板与全屏暗场）归 SceneWindow。
 *        SCENE_LABELS 是给访客看的名字：一天里的三个时段，Morning、Afternoon、Dusk。
 *        announceUpcomingScene / onUpcomingScene 是预热通道：舷窗在空闲时预告“再点一下会到哪个场景”，
 *        那个场景的声音（sunny 的环境音、dusk 的歌单）趁这段时间先加载，切过去时不用等。预告不改场景。
 *        onSceneSwitch 只报访客在本页亲手切的那一次，不报进页面时读到的旧值，也不报别的标签页的改动。场景彩蛋用它。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useSyncExternalStore } from 'react'

import { STORAGE_KEY } from './scene-boot'

export const SCENES = ['default', 'sunny', 'dusk']

export const SCENE_LABELS = { default: 'Morning', sunny: 'Afternoon', dusk: 'Dusk' }

// 旧版只有阳光模式一个布尔值。新键没写过时，沿用旧键的选择。
const LEGACY_SUNNY_KEY = 'sunny-mode'

const EVENT_NAME = 'home-scene-change'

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
  localStorage.setItem(STORAGE_KEY, scene)
  window.dispatchEvent(new Event(EVENT_NAME))
}

// 只听本页 setScene 发出的事件：storage 事件和首次读取都不算“切换”
export function onSceneSwitch(onSwitch) {
  const handle = () => onSwitch(readScene())

  window.addEventListener(EVENT_NAME, handle)

  return () => window.removeEventListener(EVENT_NAME, handle)
}

/* ========================================================================
   预热 — 预告下一个场景，让它的声音提前加载。只是通知，不改状态
   ======================================================================== */
const UPCOMING_EVENT_NAME = 'home-scene-upcoming'

export function announceUpcomingScene(scene) {
  window.dispatchEvent(new CustomEvent(UPCOMING_EVENT_NAME, { detail: scene }))
}

export function onUpcomingScene(onUpcoming) {
  const handle = (event) => onUpcoming(event.detail)

  window.addEventListener(UPCOMING_EVENT_NAME, handle)

  return () => window.removeEventListener(UPCOMING_EVENT_NAME, handle)
}

export function useScene() {
  const scene = useSyncExternalStore(subscribe, readScene, getServerSnapshot)

  return { scene, setScene }
}
