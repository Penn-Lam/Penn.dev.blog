/**
 * [INPUT]: 依赖 lib/og.js 的 renderOgImage；lib/bookmark-collections 的 getBookmarkCollections
 * [OUTPUT]: /bookmarks/<slug>/og.png（文章页版式，标题是收藏夹名）
 * [POS]: 收藏夹 OG 图的路由。构建时按全部收藏夹静态生成；找不到收藏夹或取数失败时退回 Bookmarks 栏目图。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { getBookmarkCollections } from '@/lib/bookmark-collections'
import { renderOgImage } from '@/lib/og'

export const dynamic = 'force-static'

const FALLBACK = { variant: 'section', title: 'Bookmarks', path: 'bookmarks', cover: '2' }

export async function generateStaticParams() {
  const bookmarks = await getBookmarkCollections()

  return (bookmarks || []).map((bookmark) => ({ slug: bookmark.slug }))
}

export async function GET(_, props) {
  const { slug } = await props.params

  try {
    const bookmarks = await getBookmarkCollections()
    const current = bookmarks?.find((bookmark) => bookmark.slug === slug)

    if (!current) return renderOgImage(FALLBACK)

    return renderOgImage({ title: current.title, path: 'bookmarks', seed: slug })
  } catch (error) {
    console.error('Error generating bookmark OG image for slug:', slug, error)

    return renderOgImage(FALLBACK)
  }
}
