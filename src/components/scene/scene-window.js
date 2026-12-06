'use client'

/**
 * [INPUT]: 依赖 ./scene-store 的 useScene、readScene、nextScene、SCENE_LABELS、announceUpcomingScene；依赖 @/utils/cx；
 *          依赖 ./scene-window-shapes 的各层轮廓；依赖 react-dom 的 createPortal（把全屏暗场挂到 body）；
 *          云海图 public/assets/window-sky.webp 与 window-sky-dusk.webp；
 *          音效 public/assets/shade-flip.mp3（关窗声在 0 秒，开窗声在 0.6 秒，和动画时间对齐）
 * [OUTPUT]: SceneWindow（舷窗形状的场景切换按钮）、playFlipSound
 * [POS]: scene/ 的唯一切换入口，放在首页自我介绍右侧。点一下：遮光板关上、场景换到下一个、遮光板打开。
 *        遮光板位置只是过场动画，不代表场景；静止时窗总是开着。
 *        舷窗是一张内联 SVG：形状来自 scene-window-shapes.js，颜色和光影在 scene-window.module.css。
 *        整页的明暗跟着遮光板走，舷窗是光源：板越往下页面越暗，离窗越远暗得越早，关严时全黑，场景在全黑里换。
 *        拖动遮光板时同样生效。
 *        触屏：轻点整扇窗切换；拉板只从上半截的把手区（.grip）起手，窗身其余位置不拦页面滚动。
 *        手指拉过四成或往下一甩就算关窗，换场景那一下手机轻震（浏览器支持时）。
 *        预热：舷窗挂上后在浏览器空闲时先把翻板音效加载好，并预告下一个场景，让那个场景的声音提前加载；
 *        每切一次再预告一次。访客开了省流量模式时只预热翻板音效（23KB），不预告。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'

import { cx } from '@/utils/cx'

import { announceUpcomingScene, nextScene, readScene, SCENE_LABELS, useScene } from './scene-store'
import styles from './scene-window.module.css'
import { GLASS, OUTER, RIDGE, SHADE, SHADE_LIP, STEP, WINDOW_HEIGHT } from './scene-window-shapes'

// 以下长度都在舷窗的基准坐标系里（宽 120，高 WINDOW_HEIGHT）
// 遮光板从全开到全关的行程：关严时下沿落到第一级台阶的底边，把台阶线全部盖住
const SHADE_TRAVEL = 124

// 遮光板全开时下沿的 y 坐标
const SHADE_REST_BOTTOM = 33.5

// 玻璃下沿的 y 坐标
const PANE_BOTTOM = 145.6

// SVG 内部引用用的 id 前缀。页面上只有一个舷窗
const ID = 'scene-window'

// 关窗 440ms + 停 160ms 后开窗。音效文件按这个时间剪好，一次播放覆盖整个过场
const CLOSE_MS = 440

const HOLD_MS = 160

const OPEN_MS = 560

/* 暗场是以舷窗为圆心的径向渐变，从圆心到最远处七个色标。每个色标的不透明度都是遮光板位置的幂：
   指数越大暗得越晚。窗口处最晚（4 次方），屏幕最远处最早（1.15 次方），关严时七个色标同时到 1。
   相邻指数只差一点，光从窗口向外平滑衰减，没有光圈的边 */
const DIM_POWERS = [4, 3.3, 2.7, 2.2, 1.8, 1.45, 1.15]

// 渐变半径从整屏对角线收到它的 65%：光随遮光板合上略微收拢
const DIM_SHRINK = 0.35

const FLIP_SOUND_SRC = '/assets/shade-flip.mp3'

const FLIP_SOUND_VOLUME = 0.5

// 拖过六成松手算一次切换，没拖够弹回
const DRAG_COMMIT = 0.6

// 手指拉板比鼠标短促：拉过四成就算数；或者往下甩一下（松手前的速度够快、且已经拉出一小段）
const TOUCH_DRAG_COMMIT = 0.4

const FLING_SPEED = 0.5 // 窗坐标系下的像素每毫秒

const FLING_MIN_TRAVEL = 0.12

// 换场景那一下的震动时长（毫秒）。只有支持 Vibration API 的手机会震，iOS Safari 不支持
const SWITCH_BUZZ_MS = 10

const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)

const easeOut = (k) => 1 - Math.pow(1 - k, 3)

// 暗场挂在 body 上，服务端渲染时没有 body
const subscribeNever = () => () => {}

const getBody = () => document.body

const getNoBody = () => null

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// 提前把音效下载好：第一次切换时点下去就有声，不用等网络
export function warmFlipSound(createAudio = () => new Audio(FLIP_SOUND_SRC)) {
  const sound = createAudio()

  sound.preload = 'auto'
  sound.load()

  return sound
}

// 浏览器空闲时再做，不和首屏抢资源；不支持 requestIdleCallback 的浏览器（Safari）退回到延时
const whenIdle = (work) => {
  if (window.requestIdleCallback) {
    const id = window.requestIdleCallback(work, { timeout: 2000 })

    return () => window.cancelIdleCallback(id)
  }

  const id = setTimeout(work, 600)

  return () => clearTimeout(id)
}

const wantsLessData = () => navigator.connection?.saveData === true

// 没预热过时在这里创建。必须在点击的调用栈里 play()，浏览器才放行
export function playFlipSound(audio, createAudio = () => new Audio(FLIP_SOUND_SRC)) {
  const sound = audio ?? createAudio()
  sound.volume = FLIP_SOUND_VOLUME
  sound.currentTime = 0
  sound.play().catch(() => {})

  return sound
}

/* ========================================================================
   舷窗 — 遮光板位置 p 逐帧写进 CSS 变量，不触发 React 重渲染。
   外框各层都不透明，按从外到内的顺序叠放，玻璃盖在最上面
   ======================================================================== */
export function SceneWindow({ className }) {
  const { scene, setScene } = useScene()
  const rootRef = useRef(null)

  const motion = useRef({
    p: 0,
    raf: 0,
    busy: false,
    startY: null,
    dragged: false,
    isTouch: false,
    lastY: 0,
    lastAt: 0,
    speed: 0
  })

  const soundRef = useRef(null)
  const dimRef = useRef(null)
  const body = useSyncExternalStore(subscribeNever, getBody, getNoBody)

  useEffect(() => {
    const state = motion.current

    return () => cancelAnimationFrame(state.raf)
  }, [])

  // 预热翻板音效：只做一次
  useEffect(() => whenIdle(() => (soundRef.current ??= warmFlipSound())), [])

  // 预告下一个场景：进页面时一次，之后每切一次再来一次。下一个场景的声音趁访客还没点先加载
  useEffect(() => {
    if (wantsLessData()) return

    return whenIdle(() => announceUpcomingScene(nextScene(readScene())))
  }, [scene])

  // 光源在玻璃还露着的那一段的中心：遮光板越往下，光圈中心越靠窗底
  const paintDim = (p) => {
    const dim = dimRef.current
    const root = rootRef.current

    if (!dim || !root) return

    const box = root.getBoundingClientRect()
    const scale = box.height / WINDOW_HEIGHT
    const shadeBottom = SHADE_REST_BOTTOM + p * SHADE_TRAVEL
    const reach = Math.hypot(window.innerWidth, window.innerHeight)

    dim.style.setProperty('--x', `${(box.left + box.width / 2).toFixed(1)}px`)
    dim.style.setProperty(
      '--y',
      `${(box.top + ((Math.min(shadeBottom, PANE_BOTTOM) + PANE_BOTTOM) / 2) * scale).toFixed(1)}px`
    )
    dim.style.setProperty('--r', `${(reach * (1 - DIM_SHRINK * p)).toFixed(1)}px`)
    DIM_POWERS.forEach((power, i) => dim.style.setProperty(`--a${i}`, Math.pow(p, power).toFixed(4)))
  }

  const paint = (p) => {
    motion.current.p = p
    rootRef.current?.style.setProperty('--p', p.toFixed(4))
    paintDim(p)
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

  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  // 从遮光板当前位置关到底，关严时换场景，停一拍再打开
  const flip = async () => {
    const state = motion.current

    if (state.busy) return

    // 系统要求减少动态效果时直接换场景：没有过场动画，没有暗场，也不播音效
    if (prefersReducedMotion()) {
      paint(0)
      setScene(nextScene(readScene()))

      return
    }

    state.busy = true
    soundRef.current = playFlipSound(soundRef.current)

    await tween(1, CLOSE_MS * (1 - state.p), easeInOut)
    setScene(nextScene(readScene()))

    if (state.isTouch) navigator.vibrate?.(SWITCH_BUZZ_MS)

    await pause(HOLD_MS)
    // 开窗用缓入缓出：页面从全黑慢慢亮起来，不在第一帧就跳亮
    await tween(0, OPEN_MS, easeInOut)
    state.busy = false
  }

  const onPointerDown = (event) => {
    const state = motion.current

    if (state.busy) return

    state.isTouch = event.pointerType === 'touch'
    state.dragged = false

    // 手指只有落在把手区才能拉板；落在窗身其他位置时不接管，页面照常滚动，轻点仍然走 onClick
    if (state.isTouch && !event.target.closest('[data-grip]')) return

    state.startY = event.clientY
    state.lastY = event.clientY
    state.lastAt = event.timeStamp
    state.speed = 0
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event) => {
    const state = motion.current

    if (state.startY == null) return

    const scale = event.currentTarget.getBoundingClientRect().height / WINDOW_HEIGHT
    const dy = (event.clientY - state.startY) / scale
    const elapsed = event.timeStamp - state.lastAt

    // 松手时要用的速度：只看最近一小段，停住再松手就不算甩
    if (elapsed > 0) {
      state.speed = (event.clientY - state.lastY) / scale / elapsed
      state.lastY = event.clientY
      state.lastAt = event.timeStamp
    }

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

    // 手指停住超过这段时间再松手，不算甩
    const isFling = event.timeStamp - state.lastAt < 80 && state.speed > FLING_SPEED && state.p > FLING_MIN_TRAVEL
    const commitAt = state.isTouch ? TOUCH_DRAG_COMMIT : DRAG_COMMIT

    if (event.type !== 'pointercancel' && (state.p > commitAt || isFling)) flip()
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
    <>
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
        <svg className={styles.frame} viewBox={`0 0 120 ${WINDOW_HEIGHT}`} aria-hidden="true">
          <defs>
            <clipPath id={`${ID}-ridge`}>
              <path d={RIDGE} />
            </clipPath>
            <clipPath id={`${ID}-outer`}>
              <path d={OUTER} />
            </clipPath>
            <clipPath id={`${ID}-step`}>
              <path d={STEP} />
            </clipPath>
            <clipPath id={`${ID}-glass`}>
              <path d={GLASS} />
            </clipPath>
            <linearGradient id={`${ID}-housing`} gradientUnits="userSpaceOnUse" x1="0" x2="120">
              <stop offset="0" className={styles.bodyLo} />
              <stop offset="0.08" className={styles.body} />
              <stop offset="0.56" className={styles.body} />
              <stop offset="0.8" className={styles.lit} />
              <stop offset="0.92" className={styles.lit} />
              <stop offset="1" className={styles.bodyHi} />
            </linearGradient>
            <linearGradient id={`${ID}-top`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="46">
              <stop offset="0" className={styles.cast} stopOpacity="0.2" />
              <stop offset="1" className={styles.cast} stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`${ID}-bezel`} gradientUnits="userSpaceOnUse" x1="10" x2="108">
              <stop offset="0" className={styles.bezelLo} />
              <stop offset="0.16" className={styles.bezel} />
              <stop offset="0.62" className={styles.lit} />
            </linearGradient>
            <linearGradient id={`${ID}-slant`} gradientUnits="userSpaceOnUse" x1="32.6" y1="181.9" x2="87.4" y2="-9.3">
              <stop offset="0" className={styles.cast} stopOpacity="0.2" />
              <stop offset="0.165" className={styles.cast} stopOpacity="0.15" />
              <stop offset="0.19" className={styles.cast} stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`${ID}-shade`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="34" y2="-90">
              <stop offset="0" className={styles.bodyHi} />
              <stop offset="0.04" className={styles.panelHi} />
              <stop offset="0.1" className={styles.panel} />
              <stop offset="1" className={styles.panelLo} />
            </linearGradient>
            <linearGradient id={`${ID}-pocket`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="16" y2="40">
              <stop offset="0" className={styles.cast} stopOpacity="0.62" />
              <stop offset="0.4" className={styles.cast} stopOpacity="0.3" />
              <stop offset="1" className={styles.cast} stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`${ID}-sheen`} gradientUnits="userSpaceOnUse" x1="28" y1="50" x2="96" y2="78">
              <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.56" stopColor="#fff" stopOpacity="0.13" />
              <stop offset="0.7" stopColor="#fff" stopOpacity="0.13" />
              <stop offset="0.76" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`${ID}-shade-side`} gradientUnits="userSpaceOnUse" x1="10" x2="108">
              <stop offset="0" className={styles.cast} stopOpacity="0.24" />
              <stop offset="0.24" className={styles.cast} stopOpacity="0" />
              <stop offset="0.68" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#fff" stopOpacity="0.2" />
            </linearGradient>
            <filter id={`${ID}-grain`} x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="7" />
              <feColorMatrix values="0 0 0 0 0.3 0 0 0 0 0.26 0 0 0 0 0.22 0 0 0 0.4 -0.14" />
            </filter>
          </defs>

          {/* 外壳 */}
          <path d={OUTER} className={styles.drop} />
          <path d={OUTER} fill={`url(#${ID}-housing)`} />
          <path d={OUTER} fill={`url(#${ID}-top)`} />
          <g clipPath={`url(#${ID}-outer)`}>
            <path d={OUTER} className={styles.housingRoll} />
            <path d={OUTER} className={styles.housingSheen} />
          </g>
          <path d={OUTER} className={styles.outline} />

          {/* 两级台阶 */}
          <path d={RIDGE} className={styles.ridgeGlow} />
          <path d={RIDGE} fill={`url(#${ID}-bezel)`} className={styles.ridge} />
          <g clipPath={`url(#${ID}-ridge)`}>
            <path d={RIDGE} className={styles.innerShadow} />
            <path d={RIDGE} className={styles.innerLight} />
          </g>
          <path d={STEP} fill={`url(#${ID}-bezel)`} className={styles.step} />
          <g clipPath={`url(#${ID}-step)`}>
            <path d={STEP} className={styles.innerShadow} />
            <path d={STEP} className={styles.innerLight} />
          </g>
          <path d={OUTER} fill={`url(#${ID}-slant)`} />
          <rect width="120" height={WINDOW_HEIGHT} filter={`url(#${ID}-grain)`} clipPath={`url(#${ID}-outer)`} />

          {/* 胶条和玻璃 */}
          <path d={GLASS} className={styles.gasketRim} />
          <path d={GLASS} className={styles.gasket} />
          <g clipPath={`url(#${ID}-glass)`}>
            <image
              href="/assets/window-sky.webp"
              width="120"
              height={WINDOW_HEIGHT}
              preserveAspectRatio="xMidYMid slice"
            />
            <image
              href="/assets/window-sky-dusk.webp"
              width="120"
              height={WINDOW_HEIGHT}
              preserveAspectRatio="xMidYMid slice"
              className={styles.skyDusk}
            />
            <rect width="120" height={WINDOW_HEIGHT} fill={`url(#${ID}-sheen)`} className={styles.sheen} />
            <path d={GLASS} className={styles.glassEdge} />
            <path d={GLASS} className={styles.glassGlint} />
          </g>

          {/* 遮光板：被第一级台阶的形状裁切 */}
          <g clipPath={`url(#${ID}-ridge)`}>
            <g className={styles.shade}>
              <path d={SHADE} fill={`url(#${ID}-shade)`} className={styles.shadePanel} />
              <path d={SHADE} fill={`url(#${ID}-shade-side)`} />
              <path d="M41 22.4h38a19 3.8 0 0 1-38 0Z" className={styles.shadeGrip} />
              <path d={SHADE_LIP} className={styles.shadeLip} />
            </g>
            <rect x="0" y="14" width="120" height="28" fill={`url(#${ID}-pocket)`} />
          </g>
        </svg>
        <span className={styles.grip} data-grip aria-hidden="true" />
      </button>
      {body && createPortal(<div ref={dimRef} className={styles.dim} aria-hidden="true" />, body)}
    </>
  )
}
