'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { memo, useEffect, useRef } from 'react'

import { ButtonLink } from '@/components/base/buttons/button'
import { ArrowLeft01Icon, RssIcon } from '@/components/icons'
import { LoadingSpinner } from '@/components/loading-spinner'

const MobileDrawer = dynamic(() => import('@/components/mobile-drawer').then((mod) => mod.MobileDrawer))

const SubmitBookmarkDrawer = dynamic(
  () => import('@/components/submit-bookmark/drawer').then((mod) => mod.SubmitBookmarkDrawer),
  {
    loading: () => <LoadingSpinner />,
    ssr: false
  }
)

import { MOBILE_SCROLL_THRESHOLD, SCROLL_AREA_ID } from '@/lib/constants'

/**
 * [INPUT]: 依赖 @/lib/constants 的 MOBILE_SCROLL_THRESHOLD、SCROLL_AREA_ID；依赖 @/components/base/buttons/button 的 ButtonLink
 * [OUTPUT]: 对外提供 FloatingHeader 组件，移动端顶部栏
 * [POS]: components/ 导航系统的一部分。传了 scrollTitle 时，标题随 #scroll-area 的滚动从下方滑入并渐显。
 *        标题位置在每一帧读取当时的 scrollTop 后直接写进 DOM，不经 React 状态：
 *        这样最后一个滚动事件一定生效，快速滑回顶部时标题不会停在半路。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

// 标题的位移和透明度，由滚动距离算出；scrollY 小于 0 是 iOS 顶部回弹
function titleStyleAt(scrollY) {
  const y = Math.max(scrollY, 0)

  return {
    transform: `translateY(${Math.max(100 - y, 0)}%)`,
    opacity: String(Math.min(y / MOBILE_SCROLL_THRESHOLD, 1))
  }
}

const HIDDEN_TITLE_STYLE = titleStyleAt(0)

export const FloatingHeader = memo(({ scrollTitle, title, goBackLink, bookmarks, currentBookmark, children }) => {
  const titleRef = useRef(null)
  const pathname = usePathname()
  const isWritingIndexPage = pathname === '/writing'
  const isWritingPath = pathname.startsWith('/writing')
  const isBookmarksIndexPage = pathname === '/bookmarks'
  const isBookmarkPath = pathname.startsWith('/bookmarks')

  useEffect(() => {
    if (!scrollTitle) return

    const scrollAreaElem = document.querySelector(`#${SCROLL_AREA_ID}`)

    if (!scrollAreaElem) return

    let frame = 0

    // 每帧最多更新一次，且总是用这一帧的 scrollTop，不丢最后的位置
    const apply = () => {
      frame = 0
      if (titleRef.current) Object.assign(titleRef.current.style, titleStyleAt(scrollAreaElem.scrollTop))
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply)
    }

    // 页面恢复到中途的滚动位置时，先按当前位置摆一次
    apply()
    scrollAreaElem.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      scrollAreaElem.removeEventListener('scroll', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [scrollTitle])

  const titleElement = scrollTitle ? (
    <span ref={titleRef} className="text-body-semibold line-clamp-2" style={HIDDEN_TITLE_STYLE}>
      {scrollTitle}
    </span>
  ) : null

  return (
    <header className="border-separator-border bg-background-primary-default text-body-medium sticky inset-x-0 top-0 z-10 mx-auto flex h-12 w-full shrink-0 items-center overflow-hidden border-b lg:hidden">
      <div className="flex size-full items-center px-3">
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex flex-1 items-center gap-1">
            {goBackLink ? (
              <Link
                href={goBackLink}
                title="Go back"
                className="text-foreground-icon-primary hover:bg-background-primary-hover focus-visible:ring-border-focus-ring inline-flex size-9 shrink-0 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2"
              >
                <ArrowLeft01Icon size={16} />
              </Link>
            ) : (
              <MobileDrawer />
            )}
            <div className="flex flex-1 items-center justify-between">
              {titleElement}
              {title && <span className="text-body-semibold line-clamp-2 text-balance">{title}</span>}
              <div className="flex items-center gap-2">
                {(isWritingIndexPage || isBookmarksIndexPage) && (
                  <ButtonLink
                    href={isWritingIndexPage ? '/writing.xml' : '/bookmarks.xml'}
                    title="RSS feed"
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="secondary"
                    size="xs"
                    leadingIcon={RssIcon}
                  >
                    RSS feed
                  </ButtonLink>
                )}
                {isBookmarkPath && <SubmitBookmarkDrawer bookmarks={bookmarks} currentBookmark={currentBookmark} />}
              </div>
            </div>
          </div>
          {/* This is a hack to show writing views with framer motion reveal effect */}
          {scrollTitle && isWritingPath && <div className="flex min-w-[50px] justify-end">{children}</div>}
        </div>
      </div>
    </header>
  )
})

FloatingHeader.displayName = 'FloatingHeader'
