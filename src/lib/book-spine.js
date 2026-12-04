/**
 * [INPUT]: 依赖 @/lib/utils 的 hashString
 * [OUTPUT]: 对外提供 spineTitle、spineAuthor、spineRuns、spineType、spineWidth、spinePalette、SPINE_SAMPLE
 * [POS]: lib/ 的书脊规则，全是纯函数。书架数据源只有封面图，没有书脊图：书脊的文字从书名和作者裁出，宽度由书的 id 决定，颜色取自封面左缘。
 *        spineRuns 把书脊文字按文字类别切段：汉字直立、西文整词侧转、两位以内的西文和数字纵中横；spineType 算书名字号，保证书名和作者全名放得下。
 *        lib/spine-color.js 负责取图和解码，把像素交给这里的 spinePalette；components/shelves/bookshelf.js 用其余函数。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { hashString } from '@/lib/utils'

// ==========================================================================
// 文字
// 书脊只有一行竖排字，副标题和版次放不下：在第一个分隔符处截断。
// ==========================================================================

const HAS_HAN = /\p{Script=Han}/u

const TITLE_BREAK = /[：:（(【［[—｜|]|\s-\s/

const MIN_TITLE_LENGTH = 2

export function spineTitle(title) {
  const text = String(title ?? '').trim()
  const head = text.split(TITLE_BREAK)[0].trim()

  return head.length >= MIN_TITLE_LENGTH ? head : text
}

// 作者栏常见写法：“[美]安德鲁·陈”“甲 乙 丙”“甲 / 乙”“某某等”。书脊上只印第一位作者的全名，不带国籍和“等”“著”
const AUTHOR_NATIONALITY = /^\s*[[［【(（〔][^\]］】)）〕]*[\]］】)）〕]\s*/

const AUTHOR_SEPARATOR = /\s{2,}|\s*[/／,，;；、]\s*|\s+(?=[[［【(（〔一-鿿])/

const AUTHOR_SUFFIX = /\s*(等|著|编著|主编|编)$/

export function spineAuthor(author) {
  const first = String(author ?? '')
    .replace(AUTHOR_NATIONALITY, '')
    .split(AUTHOR_SEPARATOR)[0]

  return first.replace(AUTHOR_SUFFIX, '').trim()
}

// ==========================================================================
// 竖排分段
// 中文书脊的通行做法（上下分区）：汉字和中文标点直立；西文整词顺时针转 90°，跟中文一样从上往下读。
// 不把西文拆成单个字母直立堆叠，那样认不出单词。
// 两位以内的西文或数字（AI、5、10）和问号、叹号直立并排占一个字位，即纵中横。
// 切段同时给汉字段和西文段各配字体（先西后中）。
// ==========================================================================

// 归入汉字段的字符：汉字、CJK 标点、全角形式，以及中文译名里的间隔号和破折号、省略号
const HAN_RUN_CHAR = /[\p{Script=Han}\u3000-\u303f\uff00-\uffef\u00b7\u2014\u2026]/u

// 纵中横最多两个字符：三位数并排在 12px 的书脊上挤得看不清。问号、叹号也走纵中横，见下
const TATE_CHU_YOKO = /^[A-Za-z0-9?!]{1,2}$/

// 竖排前的字符规整：
// 全角问号、叹号换成半角走纵中横——方正屏显雅宋的竖排问号挤在格子右下角，纵中横能让它居中，合乎竖排标点规范；
// 罗马数字字符（Ⅲ）展开成字母（III），跟前后的西文一起整词侧转，不出现一半直立一半侧躺；
// 中文译名里的缩写首字母（约翰·Z.森梅兹、J.E.戈登）把句点换成间隔号：字母单独成段走纵中横直立，
// 不然“Z.”整段侧转，Z 转 90° 读成 N。后面跟空格的（Eric S. Raymond）属于西文名，整段侧转，不动
const VERTICAL_NORMALIZE = [
  [/？/g, '?'],
  [/！/g, '!'],
  [/(?<![A-Za-z])([A-Z])\.(?=[\p{Script=Han}A-Z]|$)/gu, '$1·'],
  [/[\u2160-\u217f]/g, (char) => char.normalize('NFKC')]
]

const normalizeVertical = (text) =>
  VERTICAL_NORMALIZE.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), text)

/**
 * @param {string} text 书脊上的一行字（已经过 spineTitle / spineAuthor）
 * @returns {Array<{ kind: 'han' | 'latin' | 'tcy', text: string }>}
 *   han：直立的汉字段；latin：整词侧转的西文段；tcy：纵中横
 */
export function spineRuns(text) {
  const value = normalizeVertical(String(text ?? '').trim())

  if (!value) return []

  const runs = []

  for (const char of value) {
    const kind = HAN_RUN_CHAR.test(char) ? 'han' : 'latin'
    const last = runs.at(-1)

    if (last?.kind === kind) last.text += char
    else runs.push({ kind, text: char })
  }

  // 汉字和西文之间的空格在竖排里是一段空白，改由样式给西文段留上下间距
  return runs
    .map((run) => (run.kind === 'latin' ? { ...run, text: run.text.trim() } : run))
    .filter((run) => run.text)
    .map((run) => (run.kind === 'latin' && TATE_CHU_YOKO.test(run.text) ? { ...run, kind: 'tcy' } : run))
}

// ==========================================================================
// 字号与分列
// 书名和作者都印全，不用省略号。汉字一格一个字；侧转的西文按 iA Writer 的字宽从宽估算，宁可书名小半号也不被裁。
// 作者固定小字号，排一列或在空格、间隔号处分成两列（两列尽量等长），分列在这里算好，不交给浏览器折行。
// 书名默认 12px，和作者加起来放不下时缩小，最小 9px；书名长的书，作者改排两列给书名让出空间。
// ==========================================================================

export const SPINE_TYPE = {
  title: 12,
  minTitle: 9,
  author: 8,
  // 汉字段的字距（em），样式里的 .spineHan 用同一个值
  tracking: 0.08,
  // 侧转西文每个字符按 0.68em 估：iA Writer Quattro 的字宽在 0.3em（i）到 0.9em（W）之间，常见字母 0.6em，留出余量
  latinAdvance: 0.68,
  // 作者名单列超过这个长度（px）就分成两列
  authorColumn: 64
}

// 一段书脊文字排成一列的长度，单位 em
function columnEm(text) {
  return spineRuns(text).reduce((sum, run) => {
    if (run.kind === 'tcy') return sum + 1
    if (run.kind === 'latin') return sum + [...run.text].length * SPINE_TYPE.latinAdvance

    return sum + [...run.text].length * (1 + SPINE_TYPE.tracking)
  }, 0)
}

// 作者名的分列点：间隔号之后、空格处。间隔号留在上一列末尾
const AUTHOR_BREAK = /(?<=·)|\s+/

const joinName = (parts) => parts.join(' ').replace(/· /g, '·')

// 两列里最接近等长的分法；没有分列点时返回 null
function balancedColumns(author) {
  const parts = author.split(AUTHOR_BREAK).filter(Boolean)
  let best = null

  for (let index = 1; index < parts.length; index++) {
    const columns = [joinName(parts.slice(0, index)), joinName(parts.slice(index))]
    const length = Math.max(...columns.map(columnEm))

    if (!best || length < best.length) best = { columns, length }
  }

  return best?.columns ?? null
}

// 估算和实际排版之间的余量（px）：间隔号、标点的竖排字形比一格略长，长书名差几像素就会被裁
const TITLE_SLACK = 6

const titleSizeFor = (title, authorLength, height) => {
  const fit = (height - authorLength - TITLE_SLACK) / Math.max(columnEm(title), 1)

  return Math.max(SPINE_TYPE.minTitle, Math.min(SPINE_TYPE.title, Math.floor(fit * 2) / 2))
}

/**
 * @param {string} title 书脊书名（spineTitle 的结果）
 * @param {string} author 书脊作者（spineAuthor 的结果）
 * @param {number} height 书脊上能排字的高度（px）
 * @returns {{ titleSize: number, authorSize: number, authorColumns: string[] }} authorColumns 是作者名的一列或两列
 */
export function spineType(title, author, height) {
  const size = SPINE_TYPE.author
  const single = author ? [author] : []
  const split = author ? balancedColumns(author) : null
  const lengthOf = (columns) => (columns.length ? Math.max(...columns.map(columnEm)) * size : 0)

  const options = [single, split].filter(Boolean).map((columns) => ({
    columns,
    titleSize: titleSizeFor(title, lengthOf(columns), height)
  }))
  // 单列放得下就排单列；单列太长，或分两列能让书名更大，就分两列
  const singleFits = lengthOf(single) <= SPINE_TYPE.authorColumn
  const [first, second] = options
  const chosen = !second || (singleFits && first.titleSize >= second.titleSize) ? first : second

  return { titleSize: chosen.titleSize, authorSize: size, authorColumns: chosen.columns }
}

// ==========================================================================
// 宽度
// 数据源没有页数。宽度由 id 决定：同一本书每次渲染一样宽，一排书有厚有薄。
// ==========================================================================

const SPINE_WIDTHS = [24, 26, 28, 30, 32, 34]

export const spineWidth = (id) => SPINE_WIDTHS[hashString(id) % SPINE_WIDTHS.length]

// ==========================================================================
// 颜色
// 实体书的书脊紧挨封面左缘，印的通常是同一块底色，所以取封面最左一条的平均色。
// 字色只在深浅两种里选，保证读得清。
// ==========================================================================

// 封面先缩到这个尺寸再取色；EDGE_COLUMNS 是左缘参与平均的列数
export const SPINE_SAMPLE = { width: 24, height: 36, channels: 3 }

const EDGE_COLUMNS = 3

const LIGHT_INK = '#f7f4ed'

const DARK_INK = '#1c1b19'

const INK_SWITCH_LUMINANCE = 0.52

const toHex = (value) => Math.round(value).toString(16).padStart(2, '0')

/**
 * @param {ArrayLike<number>} pixels 按行排列的 RGB 字节，尺寸为 SPINE_SAMPLE
 * @returns {{ color: string, ink: string } | null} 像素数量不对时为 null
 */
export function spinePalette(pixels) {
  const { width, height, channels } = SPINE_SAMPLE

  if (pixels?.length !== width * height * channels) return null

  const sum = [0, 0, 0]

  for (let row = 0; row < height; row++) {
    for (let column = 0; column < EDGE_COLUMNS; column++) {
      const offset = (row * width + column) * channels

      for (let channel = 0; channel < channels; channel++) sum[channel] += pixels[offset + channel]
    }
  }

  const [red, green, blue] = sum.map((value) => value / (height * EDGE_COLUMNS))
  const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255

  return {
    color: `#${toHex(red)}${toHex(green)}${toHex(blue)}`,
    ink: luminance > INK_SWITCH_LUMINANCE ? DARK_INK : LIGHT_INK
  }
}
