'use client'

/**
 * [INPUT]: 依赖 ./scene-store 的 useScene、readScene、nextScene、SCENE_LABELS；依赖 @/utils/cx；
 *          云海图 public/assets/window-sky.jpg 与 window-sky-dawn.jpg（由样式引用）；
 *          音效 public/assets/shade-flip.mp3（关窗声在 0 秒，开窗声在 0.6 秒，和动画时间对齐）
 * [OUTPUT]: SceneWindow（舷窗形状的场景切换按钮）、playFlipSound
 * [POS]: scene/ 的唯一切换入口，放在首页自我介绍右侧。点一下：遮光板关上、场景换到下一个、遮光板打开。
 *        遮光板位置只是过场动画，不代表场景；静止时窗总是开着。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useRef } from 'react'

import { cx } from '@/utils/cx'

import { nextScene, readScene, SCENE_LABELS, useScene } from './scene-store'
import styles from './scene-window.module.css'

// 基准尺寸 120×160，遮光板从全开到全关走 125px
const BASE_HEIGHT = 160

const SHADE_TRAVEL = 125

// 关窗 440ms + 停 160ms 后开窗。音效文件按这个时间剪好，一次播放覆盖整个过场
const CLOSE_MS = 440

const HOLD_MS = 160

const FLIP_SOUND_SRC = '/assets/shade-flip.mp3'

const FLIP_SOUND_VOLUME = 0.5

// 拖过六成松手算一次切换，没拖够弹回
const DRAG_COMMIT = 0.6

// 外框四环：[样式名, 距外沿的距离]。每环都挖出窗玻璃形状的洞，窗框半透明时不会盖住窗外
const RINGS = [
  ['housing', 0],
  ['bevel', 4],
  ['channel', 9],
  ['inner', 14]
]

function holeMask(inset) {
  const w = 120 - inset * 2
  const h = BASE_HEIGHT - inset * 2
  const o = 19 - inset
  const d = `M0 0H${w}V${h}H0ZM${o + 27} ${o}h28a27 31 0 0 1 27 31v60a27 31 0 0 1-27 31h-28a27 31 0 0 1-27-31v-60a27 31 0 0 1 27-31Z`
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}'><path fill-rule='evenodd' d='${d}'/></svg>`

  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") center/100% 100% no-repeat`
}

const RING_MASKS = Object.fromEntries(RINGS.map(([name, inset]) => [name, holeMask(inset)]))

const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)

const easeOut = (k) => 1 - Math.pow(1 - k, 3)

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// 音效在第一次切换时才创建。必须在点击的调用栈里 play()，浏览器才放行
export function playFlipSound(audio, createAudio = () => new Audio(FLIP_SOUND_SRC)) {
  const sound = audio ?? createAudio()
  sound.volume = FLIP_SOUND_VOLUME
  sound.currentTime = 0
  sound.play().catch(() => {})

  return sound
}

/* ========================================================================
   材质层 — 浅色与 Dawn 各画一套，由 CSS 按 data-scene 交叉淡入
   ======================================================================== */
function Layer({ name }) {
  const mask = RING_MASKS[name]
  const style = mask ? { WebkitMask: mask, mask } : undefined

  return (
    <>
      <i className={cx(styles[name], styles.light)} style={style} />
      <i className={cx(styles[name], styles.dusk)} style={style} />
    </>
  )
}

/* ========================================================================
   舷窗 — 遮光板位置 p 逐帧写进 CSS 变量，不触发 React 重渲染
   ======================================================================== */
export function SceneWindow({ className }) {
  const { scene, setScene } = useScene()
  const rootRef = useRef(null)
  const motion = useRef({ p: 0, raf: 0, busy: false, startY: null, dragged: false })
  const soundRef = useRef(null)

  useEffect(() => {
    const state = motion.current

    return () => cancelAnimationFrame(state.raf)
  }, [])

  const paint = (p) => {
    motion.current.p = p
    rootRef.current?.style.setProperty('--p', p.toFixed(4))
  }

  const tween = (to, duration, ease) =>
    new Promise((resolve) => {
      const state = motion.current
      const from = state.p

      cancelAnimationFrame(state.raf)

      if (prefersReducedMotion() || from === to) {
        paint(to)
        resolve()

        return
      }

      const startedAt = performance.now()
      rootRef.current?.classList.add(styles.moving)

      const step = (now) => {
        const k = Math.min(1, (now - startedAt) / duration)
        paint(from + (to - from) * ease(k))

        if (k < 1) {
          state.raf = requestAnimationFrame(step)
        } else {
          rootRef.current?.classList.remove(styles.moving)
          resolve()
        }
      }

      state.raf = requestAnimationFrame(step)
    })

  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, prefersReducedMotion() ? 0 : ms))

  // 从遮光板当前位置关到底，关严时换场景，停一拍再打开
  const flip = async () => {
    const state = motion.current

    if (state.busy) return

    state.busy = true

    // 系统要求减少动态效果时没有过场动画，也不播音效
    if (!prefersReducedMotion()) soundRef.current = playFlipSound(soundRef.current)

    await tween(1, CLOSE_MS * (1 - state.p), easeInOut)
    setScene(nextScene(readScene()))
    await pause(HOLD_MS)
    await tween(0, 560, easeOut)
    state.busy = false
  }

  const onPointerDown = (event) => {
    const state = motion.current

    if (state.busy) return

    state.startY = event.clientY
    state.dragged = false
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event) => {
    const state = motion.current

    if (state.startY == null) return

    const scale = event.currentTarget.getBoundingClientRect().height / BASE_HEIGHT
    const dy = (event.clientY - state.startY) / scale

    if (!state.dragged && Math.abs(dy) > 3) {
      state.dragged = true
      event.currentTarget.classList.add(styles.dragging)
    }

    if (state.dragged) paint(Math.max(0, Math.min(1, dy / SHADE_TRAVEL)))
  }

  const onPointerEnd = (event) => {
    const state = motion.current

    if (state.startY == null) return

    state.startY = null
    event.currentTarget.classList.remove(styles.dragging)

    // 没拖动时交给 onClick 处理，键盘的回车和空格也走 onClick
    if (!state.dragged) return

    if (state.p > DRAG_COMMIT) flip()
    else tween(0, 320, easeOut)
  }

  const onClick = () => {
    const state = motion.current

    // 拖动结束后浏览器还会补发一次 click，这里吞掉
    if (state.dragged) {
      state.dragged = false

      return
    }

    flip()
  }

  return (
    <button
      ref={rootRef}
      type="button"
      data-scene={scene}
      aria-label={`切换首页场景，当前是${SCENE_LABELS[scene]}`}
      className={cx(
        styles.window,
        'focus-visible:ring-border-focus-ring outline-none focus-visible:ring-2 focus-visible:ring-offset-4',
        className
      )}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <Layer name="drop" />
      <Layer name="housing" />
      <Layer name="bevel" />
      <Layer name="channel" />
      <Layer name="inner" />
      <i className={styles.pane}>
        <i className={cx(styles.sky, styles.light)} />
        <i className={cx(styles.sky, styles.skyDawn, styles.dusk)} />
        <i className={styles.glass} />
      </i>
      <i className={styles.track}>
        <i className={styles.shade}>
          <Layer name="face" />
        </i>
      </i>
    </button>
  )
}
