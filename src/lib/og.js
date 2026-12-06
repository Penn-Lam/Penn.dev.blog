/**
 * [INPUT]: 依赖 next/og 的 ImageResponse、components/og-image.js 的版式、lib/fonts.js 的 getOgFonts、src/assets/og 里的素材
 * [OUTPUT]: 导出 renderOgImage（栏目页、文章页的 OG 图）、readHomeOgImage（首页预渲染 PNG）、ogSize、formatOgDate
 * [POS]: OG 图的唯一出图入口。各路由的 opengraph-image.js 和 og.png/route.js 只调用这里，不自己拼 ImageResponse。
 *        素材在构建时从磁盘读成 data URI（Satori 不能读本地路径）。封面按 seed 取固定的一张，同一篇文章每次出同一张图。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { readFile } from 'node:fs/promises'

import { ImageResponse } from 'next/og'
import { cache } from 'react'

import { sharedMetadata } from '@/app/shared-metadata'
import { OpenGraphImage } from '@/components/og-image'
import { getOgFonts } from '@/lib/fonts'

const ASSET_DIR = 'src/assets/og'

const COVERS = ['5', '3', '9', '10', '7', '2']

export const ogSize = { width: sharedMetadata.ogImage.width, height: sharedMetadata.ogImage.height }

const readDataUri = cache(async (file, mime) => {
  const bytes = await readFile(`${ASSET_DIR}/${file}`)

  return `data:${mime};base64,${bytes.toString('base64')}`
})

const pickCover = (seed) => {
  const hash = [...String(seed)].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7)

  return COVERS[hash % COVERS.length]
}

export const formatOgDate = (value) => {
  const date = value ? new Date(value) : null

  return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10).replaceAll('-', '.') : undefined
}

export const readHomeOgImage = cache(() => readFile(`${ASSET_DIR}/home.png`))

/**
 * @param {object} options
 * @param {'post' | 'section'} options.variant 文章页或栏目页版式
 * @param {string} options.title 文章标题或栏目名
 * @param {string} [options.path] 网址行里域名后面的路径
 * @param {string} [options.date] 已格式化的日期
 * @param {string} [options.seed] 选封面用的种子，默认用 title
 * @param {string} [options.cover] 直接指定封面（COVERS 里的文件名），栏目页用它保证各栏目不撞图
 * @param {'record' | 'cart'} [options.object] 栏目页夹的东西，默认唱片
 */
export const renderOgImage = async ({ variant = 'post', title, path, date, seed, cover, object = 'record' }) => {
  const coverName = COVERS.includes(cover) ? cover : pickCover(seed || title)

  const [fonts, vinyl, coverImage, cart] = await Promise.all([
    getOgFonts(),
    readDataUri('vinyl.png', 'image/png'),
    readDataUri(`covers/${coverName}.jpg`, 'image/jpeg'),
    object === 'cart' ? readDataUri('cart.png', 'image/png') : null
  ])

  return new ImageResponse(
    <OpenGraphImage
      variant={variant}
      title={title}
      path={path}
      date={date}
      media={{ vinyl, cover: coverImage, cart }}
    />,
    { ...ogSize, fonts }
  )
}
