import 'server-only'

import sharp from 'sharp'

import { SPINE_SAMPLE, spinePalette } from '@/lib/book-spine'
import { BROWSER_USER_AGENT } from '@/lib/constants'

/**
 * [INPUT]: 依赖 sharp 解码并缩小封面；依赖 @/lib/constants 的 BROWSER_USER_AGENT；依赖 @/lib/book-spine 的 spinePalette、SPINE_SAMPLE；请求条目的封面地址
 * [OUTPUT]: 对外提供 withSpineColors
 * [POS]: lib/ 的书脊取色，只在服务端运行。lib/bookshelf.js 拿到书架条目后调它，给每个条目补上 spine: { color, ink }；lib/netease.js 对唱片做同样的事，颜色用在封套侧脊上。
 *        取色用小图（fallbackCover），小图没有时用大图。封面请求进 Next 的数据缓存且不过期：同一张封面只下载一次。
 *        取图或解码失败时 spine 为 null，书架改用按书名算出的布面颜色，页面不受影响。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const COVER_TIMEOUT_MS = 8000

// 有的图床（唱片封面走的 Meting 接口）对没有浏览器 User-Agent 的请求返回人机验证页
const REQUEST_HEADERS = { 'User-Agent': BROWSER_USER_AGENT }

async function readSpinePalette(coverUrl) {
  if (!coverUrl) return null

  try {
    const response = await fetch(coverUrl, {
      headers: REQUEST_HEADERS,
      cache: 'force-cache',
      signal: AbortSignal.timeout(COVER_TIMEOUT_MS)
    })

    if (!response.ok) throw new Error(`HTTP ${response.status}`)

    const pixels = await sharp(Buffer.from(await response.arrayBuffer()))
      .resize(SPINE_SAMPLE.width, SPINE_SAMPLE.height, { fit: 'fill' })
      .flatten({ background: '#ffffff' })
      .removeAlpha()
      .raw()
      .toBuffer()

    return spinePalette(pixels)
  } catch (error) {
    console.info(`Spine colour unavailable for ${coverUrl}: ${error.message}`)

    return null
  }
}

/**
 * @param {Array<object>} items 陈列条目
 * @returns {Promise<Array<object>>} 同一批条目，各多一个 spine 字段
 */
export const withSpineColors = (items) =>
  Promise.all(items.map(async (item) => ({ ...item, spine: await readSpinePalette(item.fallbackCover || item.cover) })))
