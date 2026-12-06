/**
 * [INPUT]: 依赖 @/globals.css、BoardUI 语义 token、SiteSidebar、shared-metadata、Contentful preload、
 *          场景层 SunnyOverlay 与 DuskMode（全站生效，切换入口在首页的 SceneWindow）、<head> 里的 SceneBootScript（首帧前写好场景主题）、
 *          vinyl-player 的 MusicPlayerProvider 与 MiniPlayer（全站播放器挂在根布局，换页面时声音不停）
 * [OUTPUT]: RootLayout, metadata, viewport; site shell, theme, and local font variables
 *           (--font-ia-writer-quattro-s / --font-paper-mono / --font-covered-by-your-grace / --font-fz-pingxian-yasong；
 *           字体栈在 styles/theme.css)
 * [POS]: App Router 根布局，所有路由的 HTML 壳
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import '@/globals.css'
import 'katex/dist/katex.min.css'

import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import classix from 'classix'
import localFont from 'next/font/local'
import { draftMode } from 'next/headers'
import Script from 'next/script'

import { sharedMetadata } from '@/app/shared-metadata'
import { ConsoleEasterEgg } from '@/components/console-easter-egg'
import { EyeIcon } from '@/components/icons'
import { SiteNotifications } from '@/components/notifications'
import { DialogStateProvider } from '@/components/quick-post-button'
import { DuskMode } from '@/components/scene/dusk-mode'
import { SceneBootScript } from '@/components/scene/scene-boot'
import { SidebarCollapseProvider } from '@/components/sidebar-collapse'
import { SiteSidebar } from '@/components/site-sidebar'
import { SunnyOverlay } from '@/components/sunny-mode'
import { TailwindIndicator } from '@/components/tailwind-indicator'
import { ErrorBoundary } from '@/components/ui/error-boundary'
import { MiniPlayer } from '@/components/vinyl-player/mini-player'
import { MusicPlayerProvider } from '@/components/vinyl-player/music-player'
import { PROFILES } from '@/lib/constants'
import { preloadGetAllPosts } from '@/lib/contentful'

const paperMono = localFont({
  src: [{ path: '../assets/fonts/PaperMono-Variable.woff2', weight: '100 800', style: 'normal' }],
  variable: '--font-paper-mono',
  display: 'swap',
  preload: false
})

// 全站界面字体：iA 官方可变字重版（wght 400–700；官方 TTF 只做无损 WOFF2 封装，未改字形与轴），typography 的 400/500/600/700 都是真字重。
// display: 'optional' 是首页性能约定（daa3723，home-performance.test.js 守着）：字体不拖首屏渲染，没赶上就用系统字体。
// 静态 TTF 只留给 lib/fonts.js 生成 OG 图（Satori 不读 WOFF2 和可变字体）。
const iaWriterQuattroS = localFont({
  src: [
    { path: '../assets/fonts/iAWriterQuattroV.woff2', weight: '400 700', style: 'normal' },
    { path: '../assets/fonts/iAWriterQuattroV-Italic.woff2', weight: '400 700', style: 'italic' }
  ],
  variable: '--font-ia-writer-quattro-s',
  display: 'optional',
  preload: false
})

const fzPingXianYaSong = localFont({
  src: [{ path: '../assets/fonts/FZPingXianYaSong-Regular.ttf', weight: '400', style: 'normal' }],
  variable: '--font-fz-pingxian-yasong',
  display: 'swap',
  preload: false
})

// 栏目标题字体：Covered By Your Grace（OFL，只有 400，只含拉丁字形；从 Google Fonts 取 latin 子集自托管）。
// size-adjust 110%：它的字面比 iA Writer 小，放大一档后和栏目标题原字号的视觉大小对齐。
// 和界面字体同一条性能约定用 optional；文件只有 15KB，预加载让它多半赶得上首屏。
const coveredByYourGrace = localFont({
  src: [{ path: '../assets/fonts/CoveredByYourGrace.woff2', weight: '400', style: 'normal' }],
  variable: '--font-covered-by-your-grace',
  declarations: [{ prop: 'size-adjust', value: '110%' }],
  display: 'optional',
  preload: true
})

export const fetchCache = 'default-cache'

export default async function RootLayout({ children }) {
  const { isEnabled } = await draftMode()
  preloadGetAllPosts(isEnabled)

  return (
    <html
      lang="en"
      data-theme="light"
      className={classix(
        paperMono.variable,
        iaWriterQuattroS.variable,
        coveredByYourGrace.variable,
        fzPingXianYaSong.variable
      )}
      suppressHydrationWarning
    >
      <head>
        {/* 画第一帧之前写好场景主题，整页加载时不闪默认主题 */}
        <SceneBootScript />
      </head>
      <body className="bg-background-full text-text-primary" suppressHydrationWarning>
        <ErrorBoundary>
          <DialogStateProvider>
            <MusicPlayerProvider>
              <main vaul-drawer-wrapper="" className="bg-background-full min-h-screen">
                {isEnabled && (
                  <div className="bg-state-success-base text-body-medium text-state-success-text absolute inset-x-0 bottom-0 z-50 flex h-12 w-full items-center justify-center text-center">
                    <div className="flex items-center gap-2">
                      <EyeIcon size={16} />
                      <span>Draft mode is enabled</span>
                    </div>
                  </div>
                )}
                <SidebarCollapseProvider>
                  <div className="lg:flex">
                    <SiteSidebar />
                    <div className="flex flex-1">{children}</div>
                  </div>
                </SidebarCollapseProvider>
              </main>
              <MiniPlayer />
            </MusicPlayerProvider>
            <SunnyOverlay />
            <DuskMode />
            <SiteNotifications />
            <TailwindIndicator />
            <ConsoleEasterEgg />
          </DialogStateProvider>
        </ErrorBoundary>
        <Analytics />
        <SpeedInsights />
        {process.env.NEXT_PUBLIC_TINYBIRD_TRACKER_HOST && process.env.NEXT_PUBLIC_TINYBIRD_TOKEN ? (
          <Script
            src="https://unpkg.com/@tinybirdco/flock.js"
            data-host={process.env.NEXT_PUBLIC_TINYBIRD_TRACKER_HOST}
            data-token={process.env.NEXT_PUBLIC_TINYBIRD_TOKEN}
            strategy="lazyOnload"
          />
        ) : null}
      </body>
    </html>
  )
}

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://pennlam.com'),
  robots: {
    index: true,
    follow: true
  },
  title: {
    default: sharedMetadata.title,
    template: `%s — ${sharedMetadata.title}`
  },
  description: sharedMetadata.description,
  applicationName: sharedMetadata.name,
  authors: [{ name: sharedMetadata.name, url: sharedMetadata.url }],
  creator: sharedMetadata.name,
  publisher: sharedMetadata.name,
  category: 'technology',
  keywords: ['Penn Lam', '林芃芃', 'product', 'design', 'growth engineering', 'pennlam.com'],
  openGraph: {
    title: {
      default: sharedMetadata.title,
      template: `%s — ${sharedMetadata.title}`
    },
    description: sharedMetadata.description,
    alt: sharedMetadata.title,
    type: 'website',
    url: process.env.NEXT_PUBLIC_SITE_URL || 'https://pennlam.com',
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
  },
  alternates: {
    canonical: '/'
  },
  twitter: {
    card: 'summary_large_image',
    site: `@${PROFILES.twitter.username}`,
    creator: `@${PROFILES.twitter.username}`,
    images: ['/opengraph-image']
  },
  other: {
    pinterest: 'nopin'
  },
  icons: sharedMetadata.icons
}

export const viewport = {
  themeColor: 'white',
  colorScheme: 'only light',
  width: 'device-width',
  initialScale: 1
}
