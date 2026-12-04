/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 BOOK、RECORD、RECORD_COMPACT 三组尺寸与时长常量、shapeVars、slotWidth、bookLean、targetTilt、rowPoses、easeInOutCubic
 * [POS]: components/shelves 书架和黑胶柜共用的姿态规则，纯函数，不碰 DOM。bookshelf.js、record-shelf.js 读尺寸，bookshelf-rows.js 每帧调 rowPoses。
 *        书和唱片是同一种立体，只是尺寸不同：BOOK 是书，RECORD 是唱片封套。slotWidth、rowPoses 的最后一个参数选尺寸，默认是书。
 *        一层板上同时只有一本书封面朝外，其余的书脊朝外，并朝打开的那本歪过去：挨得越近歪得越多。
 *        做法改写自 Cali Castle 的 cali.so（MIT 许可，components/bookshelf.tsx）：书脊宽的静态占位加 translateX，布局不参与动画。
 *        与原版的差别：封面等宽，一层板一组，不整体缩放。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

// 单位是 CSS 像素。coverWidth 按微信读书封面的常见比例（约 0.7）取整
export const BOOK = {
  height: 190,
  coverWidth: 133,
  gap: 1,
  // 占位比书脊宽出的量：书脊朝外的书都带一点歪斜，歪了就比书脊宽，折行时要算进去
  leanAllowance: 4,
  // 每层右边留的空位：一本书转成封面、它两边的书朝它歪过来，这一层比占位总宽多出的量不超过这个数（测试里有穷举）
  openReserve: 150,
  // 一次换书的时长，毫秒
  duration: 650
}

// 唱片封套是正方形，侧脊比书脊窄。openReserve 同样由测试穷举保证
export const RECORD = {
  height: 150,
  coverWidth: 150,
  gap: 1,
  // 唱片挨得紧：歪斜角只取书的四成，占位只比侧脊宽 1 像素。一层的实际间距由歪斜后的投影宽度决定，角度小了间距才小
  tiltScale: 0.4,
  leanAllowance: 1,
  // 正面朝外的那张右边多占的宽度：黑胶从封套右侧滑出来，后面的侧脊要让开，不然黑胶盖住它们、点不到
  openExtra: 54,
  openReserve: 232,
  duration: 650
}

// 窄屏上的唱片：封套缩小，一层才排得下七八条侧脊。below 是柜子内宽的分界，窄于它就用这一组
export const RECORD_COMPACT = {
  height: 104,
  coverWidth: 104,
  gap: 1,
  tiltScale: 0.4,
  leanAllowance: 1,
  openExtra: 30,
  openReserve: 130,
  duration: 650,
  below: 520
}

// 样式表要的三个尺寸变量。服务端渲染时写在 ul 上；窄屏换尺寸时由 bookshelf-rows.js 改写
export const shapeVars = (shape) => ({
  '--book-h': `${shape.height}px`,
  '--cover-w': `${shape.coverWidth}px`,
  '--open-reserve': `${shape.openReserve}px`
})

const DEGREE = Math.PI / 180

const MAX_TILT = 3.4

// ==========================================================================
// 倾斜
// ==========================================================================

// 每本书自带的歪斜幅度，0.65 到 1.55 度，由 id 决定
export function bookLean(id) {
  let hash = 0

  for (const char of String(id)) hash = (hash * 31 + char.charCodeAt(0)) | 0

  return 0.65 + (Math.abs(hash) % 90) / 100
}

/**
 * 书在这一层里的目标倾斜角，单位度。正值向右倒。
 * @param {number} index 这本书在层里的序号
 * @param {number} openIndex 层里打开的那本的序号
 * @param {number} lean bookLean 的结果
 */
export function targetTilt(index, openIndex, lean) {
  if (index === openIndex) return 0

  const distance = Math.abs(index - openIndex)
  const toward = index < openIndex ? -1 : 1
  const tilt = lean * Math.max(0.7, 1 - 0.04 * distance) + Math.max(0, 1.85 - 0.26 * distance)

  return toward * Math.min(MAX_TILT, tilt)
}

export const slotWidth = (spine, shape = BOOK) => spine + shape.leanAllowance

export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

// ==========================================================================
// 投影
// 书是一个立体：书脊面宽 spine，封面在书脊的深度处。绕左边转 rotateY、再在屏幕上歪 tilt 之后，
// 算它在层板横轴上占的范围。不算透视，误差在 1px 内。
// ==========================================================================

function bookBounds(spine, rotateY, tilt, shape) {
  const cosY = Math.cos(rotateY * DEGREE)
  const sinY = Math.sin(rotateY * DEGREE)
  const cosZ = Math.cos(tilt * DEGREE)
  const sinZ = Math.sin(tilt * DEGREE)
  const projected = []

  const faces = [
    { depth: 0, xs: [0, spine] },
    { depth: spine, xs: [0, shape.coverWidth] }
  ]

  for (const face of faces) {
    for (const x of face.xs) {
      for (const y of [-shape.height / 2, shape.height / 2]) {
        projected.push((x * cosY + face.depth * sinY) * cosZ - y * sinZ)
      }
    }
  }

  const left = Math.min(...projected)

  return { width: Math.max(...projected) - left, offsetX: -left }
}

/**
 * 一层板上每本书这一帧的姿态。
 * @param {Array<{ spine: number, progress: number, tilt: number }>} books progress 0 是书脊朝外，1 是封面朝外
 * @param {typeof BOOK} [shape] 这一层摆的是书还是唱片
 * @returns {Array<{ rotateY: number, tilt: number, offsetX: number, width: number, frameX: number }>}
 *   frameX 是占位元素要平移的距离：占位按 slotWidth 排开，书实际占的宽度不同，差额靠平移补上
 */
export function rowPoses(books, shape = BOOK) {
  let slotX = 0
  let projectedX = 0

  return books.map(({ spine, progress, tilt }) => {
    const closed = 1 - Math.min(1, Math.max(0, progress))
    const rotateY = 90 * closed
    const visibleTilt = tilt * closed
    const bounds = bookBounds(spine, rotateY, visibleTilt, shape)
    const pose = { ...bounds, rotateY, tilt: visibleTilt, frameX: projectedX - slotX }

    slotX += slotWidth(spine, shape) + shape.gap
    projectedX += bounds.width + (shape.openExtra ?? 0) * (1 - closed) + shape.gap

    return pose
  })
}
