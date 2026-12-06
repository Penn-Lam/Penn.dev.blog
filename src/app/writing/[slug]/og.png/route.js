/**
 * [INPUT]: 依赖 lib/og.js 的 renderOgImage、formatOgDate；lib/contentful 的 getAllPostSlugs、getWritingSeo
 * [OUTPUT]: /writing/<slug>/og.png（文章页版式：标题里夹一张唱片，网址行带发布日期）
 * [POS]: 文章 OG 图的路由。构建时按全部文章 slug 静态生成；取数失败时退回只有栏目名的图，不让分享图 500。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { draftMode } from 'next/headers'

import { getAllPostSlugs, getWritingSeo } from '@/lib/contentful'
import { formatOgDate, renderOgImage } from '@/lib/og'
import { isDevelopment } from '@/lib/utils'

export const dynamic = 'force-static'

const FALLBACK = { variant: 'section', title: 'Writing', path: 'writing', cover: '9' }

export async function generateStaticParams() {
  const allPosts = await getAllPostSlugs()

  return allPosts.map((post) => ({ slug: post.slug }))
}

export async function GET(_, props) {
  const { slug } = await props.params
  const { isEnabled } = await draftMode()

  try {
    const seoData = await getWritingSeo(slug, isDevelopment ? true : isEnabled)
    // 没填 SEO 条目的文章用文章自己的标题，不退回栏目图。
    const title = seoData?.seo?.ogImageTitle || seoData?.seo?.title || seoData?.title

    if (!title) return renderOgImage(FALLBACK)

    return renderOgImage({
      title,
      path: 'writing',
      date: formatOgDate(seoData.date || seoData.sys?.firstPublishedAt),
      seed: slug
    })
  } catch (error) {
    console.error('Error generating OG image for slug:', slug, error)

    return renderOgImage(FALLBACK)
  }
}
