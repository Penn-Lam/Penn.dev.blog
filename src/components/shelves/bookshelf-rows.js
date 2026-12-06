'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'

import { BOOK, bookLean, easeInOutCubic, rowPoses, shapeVars, targetTilt } from './book-pose'
import styles from './shelves.module.css'

/**
 * [INPUT]: 依赖 react 的 useRef、useLayoutEffect、useEffect；依赖 ./book-pose 的 BOOK、bookLean、targetTilt、rowPoses、easeInOutCubic；
 *          按需加载 ./spine-texture 的 createSpineTextures（书脊纸纹，写成 --spine-paper、--spine-grain 两个 CSS 变量）；
 *          按需加载 ./wood-grain 的 createWoodGrain、composeWoodTile（木板的木纹，写成 --wood-planks、--wood-rows、--wood-grain 三个 CSS 变量）；
 *          接收 books（每本书的 id 和书脊宽，顺序与子节点一致）、shape（book-pose.js 的 BOOK 或 RECORD，默认 BOOK）、compactShape（窄屏用的尺寸，带 below 分界，可不传）、texture（spine-texture.js 的纸张种类，默认 book）、grain（木纹铺在哪：plank 只铺层板，row 铺满一整层，默认 plank）、opensOnLoad（进页面时每层默认打开哪本：true 随机一本，'last' 每层最后一本，false 全部合上，默认 true）、className（ul 的类名，默认书架）；子节点是渲染好的 li
 * [OUTPUT]: 对外提供 BookshelfRows 组件
 * [POS]: components/shelves 书架的 ul 外壳，书架唯一的交互层。黑胶柜（record-shelf.js）也用它：传 RECORD 尺寸和自己的类名，唱片就按书的方式侧脊朝外排。
 *       子节点的结构由 bookshelf.js 在服务端渲染，这里只改它们的 transform 和几个属性，不触发 React 重渲染。
 *        传了 compactShape 时，ul 内宽小于它的 below 就换用它：改写 ul 上的三个尺寸变量并加 data-compact，样式表靠这个属性换黑胶的滑出距离。
 *        层：ul 按书脊宽折行，哪些书在同一层由浏览器决定。这里按占位的纵向位置把书分层，宽度变化时重新分。
 *        每层最多一本打开（封面朝外）。opensOnLoad 为 false 时进页面全部侧脊朝外，为 'last' 时（黑胶柜）每层默认打开最后一张，为 true 时（书架）每层随机打开一本。初始打开只发生在浏览器里，不影响服务端渲染出的结构。
 *        点另一本的书脊，那一层换成它；别的层不动。
 *        换书时全层一起动 650 毫秒；动到一半再点，从当前帧接着走，不从头重来。
 *        键盘：整个书架只有一个书脊在 Tab 顺序里，左右方向键、Home、End 换书并立刻到位；打开的书的封面链接也在 Tab 顺序里。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

export function BookshelfRows({
  books,
  shape = BOOK,
  compactShape,
  texture = 'book',
  grain = 'plank',
  opensOnLoad = true,
  className = styles.bookshelf,
  style,
  children
}) {
  const shelfRef = useRef(null)
  const controllerRef = useRef(null)

  useIsomorphicLayoutEffect(() => {
    const controller = createShelfController(shelfRef.current, books, shape, compactShape, opensOnLoad)

    controllerRef.current = controller

    return () => controller.dispose()
  }, [books, shape, compactShape, opensOnLoad])

  // 纸纹渲染一次，地址写在书架的 CSS 变量上，所有书脊共用
  useEffect(() => {
    const shelf = shelfRef.current
    let textures = null
    let isCancelled = false

    import('./spine-texture')
      .then(({ createSpineTextures }) => createSpineTextures(texture))
      .then((created) => {
        if (isCancelled) return created.dispose()

        textures = created
        shelf.style.setProperty('--spine-paper', `url(${created.paper})`)
        shelf.style.setProperty('--spine-grain', `url(${created.grain})`)
      })
      // 不支持 WebGL 的浏览器书脊保持平色
      .catch((error) => console.info('Spine texture unavailable', error))

    return () => {
      isCancelled = true
      shelf.style.removeProperty('--spine-paper')
      shelf.style.removeProperty('--spine-grain')
      textures?.dispose()
    }
  }, [texture])

  // 木纹渲染一次；层高变了（窄屏换尺寸）只重新拼图。变量写在带 data-wood 的祖先上，没有就写在架子自己身上
  useEffect(() => {
    const shelf = shelfRef.current
    const host = shelf.closest('[data-wood]') ?? shelf
    const urls = []
    let isCancelled = false
    let observer = null

    const paint = async ({ createWoodGrain, composeWoodTile }) => {
      const wood = createWoodGrain()
      let paintedHeight = 0

      const grainUrl = await new Promise((resolve) => wood.toBlob((blob) => resolve(URL.createObjectURL(blob))))

      urls.push(grainUrl)

      if (isCancelled) return

      host.style.setProperty('--wood-grain', `url(${grainUrl})`)

      const compose = async () => {
        const rowHeight = shelf.firstElementChild?.offsetHeight ?? 0

        if (!rowHeight || rowHeight === paintedHeight) return

        paintedHeight = rowHeight

        const shelfStyle = getComputedStyle(shelf)
        const length = (name) => parseFloat(shelfStyle.getPropertyValue(name)) || 0
        const bottom = rowHeight - length('--under')
        const top = grain === 'row' ? 0 : bottom - length('--plank-top') - length('--plank-front')
        const tile = await composeWoodTile(wood, { rowHeight, band: { top, bottom } })

        urls.push(tile.url)

        if (isCancelled) return

        host.style.setProperty('--wood-planks', `url(${tile.url})`)
        host.style.setProperty('--wood-rows', tile.rows)
      }

      await compose()
      observer = new ResizeObserver(compose)
      observer.observe(shelf)
    }

    import('./wood-grain')
      .then(paint)
      // 不支持 WebGL 的浏览器木板保持渐变的平色
      .catch((error) => console.info('Wood grain unavailable', error))

    return () => {
      isCancelled = true
      observer?.disconnect()
      ;['--wood-grain', '--wood-planks', '--wood-rows'].forEach((name) => host.style.removeProperty(name))
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [grain])

  const handleClick = (event) => {
    const index = controllerRef.current?.indexOfSpine(event.target)

    if (index >= 0) controllerRef.current.select(index, 'animated')
  }

  const handleKeyDown = (event) => {
    const controller = controllerRef.current
    const index = controller?.indexOfSpine(event.target) ?? -1

    if (index < 0) return

    const count = books.length

    const next = {
      ArrowLeft: (index - 1 + count) % count,
      ArrowRight: (index + 1) % count,
      Home: 0,
      End: count - 1
    }[event.key]

    if (next === undefined) return

    event.preventDefault()
    controller.select(next, 'instant')
    controller.focusSpine(next)
  }

  return (
    <ul ref={shelfRef} className={className} style={style} onClick={handleClick} onKeyDown={handleKeyDown}>
      {children}
    </ul>
  )
}

// ==========================================================================
// 书架控制器
// 持有每本书的进度（0 书脊朝外，1 封面朝外）和倾斜角，逐帧写进 DOM。
// ==========================================================================

function createShelfController(shelf, books, baseShape, compactShape, opensOnLoad) {
  const frames = [...shelf.children]
  const inners = frames.map((frame) => frame.querySelector('[data-book-inner]'))
  const spines = frames.map((frame) => frame.querySelector('[data-book-spine]'))
  const faces = frames.map((frame) => frame.querySelector('[data-book-face]'))
  const leans = books.map((book) => bookLean(book.id))
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  let shape = baseShape
  let rows = []
  let rowOfBook = []
  let openOfRow = []
  let progress = books.map(() => 0)
  let tilts = books.map(() => 0)
  let animationFrame = 0

  // 同一层的占位纵向位置相同
  const measureRows = () => {
    const byTop = new Map()

    frames.forEach((frame, index) => {
      const top = frame.offsetTop

      if (!byTop.has(top)) byTop.set(top, [])
      byTop.get(top).push(index)
    })

    return [...byTop.values()]
  }

  const targets = () => {
    const toProgress = books.map(() => 0)
    const toTilts = books.map(() => 0)

    rows.forEach((row, rowIndex) => {
      const openPosition = row.indexOf(openOfRow[rowIndex])

      row.forEach((bookIndex, position) => {
        toProgress[bookIndex] = position === openPosition ? 1 : 0
        // 这一层没有打开的：没有可以靠的那本，各自按自己的幅度朝右微微歪着
        const tilt = openPosition < 0 ? leans[bookIndex] : targetTilt(position, openPosition, leans[bookIndex])

        toTilts[bookIndex] = tilt * (shape.tiltScale ?? 1)
      })
    })

    return { toProgress, toTilts }
  }

  const applyPoses = () => {
    for (const row of rows) {
      const poses = rowPoses(
        row.map((index) => ({ spine: books[index].spine, progress: progress[index], tilt: tilts[index] })),
        shape
      )

      row.forEach((index, position) => {
        const pose = poses[position]

        frames[index].style.transform = `translateX(${pose.frameX.toFixed(2)}px)`
        frames[index].style.setProperty('--shadow-scale', (pose.width / shape.coverWidth).toFixed(4))
        inners[index].style.transform =
          `translateX(${pose.offsetX.toFixed(2)}px) rotate(${pose.tilt.toFixed(3)}deg) rotateY(${pose.rotateY.toFixed(3)}deg)`
      })
    }
  }

  // 打开状态写在属性上：样式靠 data-open 决定层叠和悬停，读屏靠 aria-pressed，封面链接只有打开时能 Tab 到
  const syncAttributes = () => {
    const openBooks = new Set(openOfRow)

    frames.forEach((frame, index) => {
      const isOpen = openBooks.has(index)

      frame.toggleAttribute('data-open', isOpen)
      spines[index].setAttribute('aria-pressed', String(isOpen))

      if (faces[index].tagName === 'A') faces[index].tabIndex = isOpen ? 0 : -1
    })
  }

  const settle = (mode) => {
    cancelAnimationFrame(animationFrame)
    animationFrame = 0

    const { toProgress, toTilts } = targets()

    const finish = () => {
      progress = toProgress
      tilts = toTilts
      animationFrame = 0
      applyPoses()
    }

    if (mode === 'instant' || reducedMotion.matches) return finish()

    const fromProgress = progress
    const fromTilts = tilts
    const startedAt = performance.now()

    const tick = (now) => {
      const elapsed = Math.min(1, (now - startedAt) / shape.duration)
      const eased = easeInOutCubic(elapsed)

      if (elapsed === 1) return finish()

      progress = fromProgress.map((value, index) => value + (toProgress[index] - value) * eased)
      tilts = fromTilts.map((value, index) => value + (toTilts[index] - value) * eased)
      applyPoses()
      animationFrame = requestAnimationFrame(tick)
    }

    animationFrame = requestAnimationFrame(tick)
  }

  // 宽度变了，书会换层。每层保留原来打开的那本（它还在这一层时）；否则按 opensOnLoad 挑默认打开的那本
  const defaultOpenInRow = (row) => {
    if (!opensOnLoad) return null
    if (opensOnLoad === 'last') return row[row.length - 1]

    return row[Math.floor(Math.random() * row.length)]
  }

  const layout = (mode) => {
    // 先定尺寸再量层：尺寸变了，每层放得下的数量也跟着变
    const nextShape = compactShape && shelf.clientWidth < compactShape.below ? compactShape : baseShape
    const hasNewShape = nextShape !== shape

    if (hasNewShape) {
      shape = nextShape
      Object.entries(shapeVars(shape)).forEach(([name, value]) => shelf.style.setProperty(name, value))
      shelf.toggleAttribute('data-compact', shape === compactShape)
    }

    const nextRows = measureRows()
    const signature = (list) => list.map((row) => row.length).join(',')

    if (!hasNewShape && signature(nextRows) === signature(rows)) return

    const wasOpen = new Set(openOfRow)

    rows = nextRows
    rowOfBook = []
    rows.forEach((row, rowIndex) => row.forEach((index) => (rowOfBook[index] = rowIndex)))
    openOfRow = rows.map((row) => row.find((index) => wasOpen.has(index)) ?? defaultOpenInRow(row))
    syncAttributes()
    settle(mode)
  }

  // 首次排布：先按全部书脊朝外摆好，再把每层随机挑中的那本转出来，作为进场
  layout('instant')
  progress = books.map(() => 0)
  applyPoses()
  settle('animated')

  const resizeObserver = new ResizeObserver(() => layout('instant'))

  resizeObserver.observe(shelf)

  return {
    indexOfSpine: (target) => {
      const spine = target instanceof Element ? target.closest('[data-book-spine]') : null

      return spine ? spines.indexOf(spine) : -1
    },
    select: (index, mode) => {
      const rowIndex = rowOfBook[index]

      spines.forEach((spine, spineIndex) => (spine.tabIndex = spineIndex === index ? 0 : -1))

      if (openOfRow[rowIndex] === index) return

      openOfRow[rowIndex] = index
      syncAttributes()
      settle(mode)
    },
    focusSpine: (index) => spines[index]?.focus({ preventScroll: false }),
    dispose: () => {
      cancelAnimationFrame(animationFrame)
      resizeObserver.disconnect()
    }
  }
}
