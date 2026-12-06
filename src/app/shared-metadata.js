/**
 * [INPUT]: 无运行时依赖；图标文件来自 public/ 与 src/app/favicon.ico
 * [OUTPUT]: 对外提供 sharedMetadata（站点名、标题、描述、OG、icons），供 layout 与 manifest 共用；
 *           sharedOpenGraph（根布局的 openGraph）、homeOpenGraph（首页专用，多一条 og:video）
 * [POS]: app 根契约常量，站点名与图标清单的单一来源
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
export const sharedMetadata = {
  name: 'Penn Lam',
  title: 'Penn Lam — Product, Design & Growth Engineering',
  description:
    'Living in Beijing, spending my days on product, design, and growth engineering—building interesting software for humans.',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'https://pennlam.com',
  ogImage: {
    width: 1200,
    height: 630,
    type: 'image/png'
  },
  // 首页 OG 图的动态版。第一帧就是 /opengraph-image，两者由 scripts/og/render-home.mjs 一次导出。
  ogVideo: {
    path: '/og/home.mp4',
    type: 'video/mp4'
  },
  // favicon.ico 由 src/app/favicon.ico 文件约定注入，勿在此重复声明
  icons: {
    icon: [
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' }
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }]
  }
}

export const sharedOpenGraph = {
  title: {
    default: sharedMetadata.title,
    template: `%s — ${sharedMetadata.title}`
  },
  description: sharedMetadata.description,
  alt: sharedMetadata.title,
  type: 'website',
  url: sharedMetadata.url,
  siteName: sharedMetadata.name,
  locale: 'en_IE',
  images: [
    {
      url: '/opengraph-image',
      width: sharedMetadata.ogImage.width,
      height: sharedMetadata.ogImage.height,
      alt: sharedMetadata.title
    }
  ]
}

// 只挂在首页：页面自己导出的 openGraph 不会传给其他路由，所以 og:video 不会漏到别的页面。
// 不支持视频的平台只读 og:image；twitter:card 保持 summary_large_image。
// Next 不会用 metadataBase 补全 videos 的相对地址，这里必须写绝对地址。
const homeOgVideoUrl = new URL(sharedMetadata.ogVideo.path, sharedMetadata.url).href

export const homeOpenGraph = {
  ...sharedOpenGraph,
  title: sharedMetadata.title,
  videos: [
    {
      url: homeOgVideoUrl,
      secureUrl: homeOgVideoUrl,
      type: sharedMetadata.ogVideo.type,
      width: sharedMetadata.ogImage.width,
      height: sharedMetadata.ogImage.height
    }
  ]
}
