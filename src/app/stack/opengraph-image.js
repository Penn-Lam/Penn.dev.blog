/**
 * [INPUT]: 依赖 lib/og.js 的 renderOgImage、ogSize
 * [OUTPUT]: /stack 的 OG 图（栏目页版式：卡带 + 斜体栏目名）
 * [POS]: stack 分区的 OG 文件约定入口。版式在 components/og-image.js。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { ogSize, renderOgImage } from '@/lib/og'

export const alt = 'Stack'

export const size = ogSize

export const contentType = 'image/png'

export default function Image() {
  return renderOgImage({ variant: 'section', title: 'Stack', path: 'stack', object: 'cart' })
}
