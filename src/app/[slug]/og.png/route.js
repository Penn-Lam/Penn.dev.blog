/**
 * [INPUT]: 依赖 lib/og.js 的 renderOgImage；lib/contentful 的 getAllPageSlugs、getPageSeo
 * [OUTPUT]: /<slug>/og.png（文章页版式，标题取 Contentful 页面的 SEO 标题）
 * [POS]: Contentful 动态页的 OG 图路由。有自定义页面的 slug（/journey 等）不在这里生成。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { getAllPageSlugs, getPageSeo } from '@/lib/contentful'
import { renderOgImage } from '@/lib/og'

export const dynamic = 'force-static'

export async function generateStaticParams() {
  const allPages = await getAllPageSlugs()

  return allPages
    .filter((page) => !page.hasCustomPage) // filter out pages that have custom pages, e.g. /journey
    .map((page) => ({
      slug: page.slug
    }))
}

export async function GET(_, props) {
  const { slug } = await props.params
  const seoData = await getPageSeo(slug)
  const title = seoData?.seo?.ogImageTitle || seoData?.seo?.title || slug

  return renderOgImage({ title, path: slug, seed: slug })
}
