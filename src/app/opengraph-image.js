/**
 * [INPUT]: 依赖 lib/og.js 的 readHomeOgImage、ogSize；shared-metadata 的站点名
 * [OUTPUT]: 首页 OG 图 /opengraph-image（预渲染 PNG，黑底屏保版式）
 * [POS]: 站点默认 OG 图。它是 public/og/home.mp4 的第一帧，两者由 scripts/og/render-home.mjs 一次导出，不单独替换其中一个。
 *        子路由用各自的 opengraph-image.js 或 og.png/route.js 覆盖。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { sharedMetadata } from '@/app/shared-metadata'
import { ogSize, readHomeOgImage } from '@/lib/og'

export const alt = sharedMetadata.name

export const size = ogSize

export const contentType = sharedMetadata.ogImage.type

export default async function Image() {
  return new Response(await readHomeOgImage(), { headers: { 'Content-Type': contentType } })
}
