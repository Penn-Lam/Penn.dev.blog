/**
 * [INPUT]: 依赖 lib/og.js 的 renderOgImage、ogSize
 * [OUTPUT]: /workspace 的 OG 图（栏目页版式：唱片 + 斜体栏目名）
 * [POS]: workspace 分区的 OG 文件约定入口。版式在 components/og-image.js。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { ogSize, renderOgImage } from '@/lib/og'

export const alt = 'Workspace'

export const size = ogSize

export const contentType = 'image/png'

export default function Image() {
  return renderOgImage({ variant: 'section', title: 'Workspace', path: 'workspace', cover: '5' })
}
