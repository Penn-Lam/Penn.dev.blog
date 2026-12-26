import { domAnimation, LazyMotion, m } from 'framer-motion'
import Link from 'next/link'

import { shortDateFormatter, viewCountFormatter } from '@/lib/utils'
import { cx } from '@/utils/cx'

export const WritingLink = ({ post, viewCount, isMobile, isActive, isLoading }) => {
  const date = post.date || post.sys.firstPublishedAt
  const formattedDate = shortDateFormatter.format(new Date(date))
  const formattedViewCount = viewCount ? viewCountFormatter.format(viewCount) : null

  return (
    <LazyMotion features={domAnimation}>
      <Link
        key={post.slug}
        href={`/writing/${post.slug}`}
        className={cx(
          'flex flex-col gap-1 p-2 transition-colors duration-300',
          !isMobile && 'rounded-2lg',
          !isMobile && isActive
            ? 'from-accent-500 to-accent-600 shadow-nav-selected bg-linear-to-b text-white'
            : 'hover:bg-background-secondary-default',
          isMobile && 'border-separator-border text-body-regular rounded-none border-b px-4 py-3'
        )}
      >
        <span className="text-body-medium text-balance">{post.title}</span>
        <span
          className={cx(
            'text-caption-1-regular flex items-baseline justify-between gap-3 tabular-nums transition-colors duration-300',
            isActive ? 'text-white/80' : 'text-text-secondary'
          )}
        >
          <time dateTime={date}>{formattedDate}</time>
          <span>
            {isLoading ? (
              <m.span
                key={`${post.slug}-views-loading`}
                className="animate-pulse"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
              >
                ...
              </m.span>
            ) : formattedViewCount ? (
              <m.span
                key={`${post.slug}-views-loaded`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
              >
                {formattedViewCount} {viewCount === 1 ? 'view' : 'views'}
              </m.span>
            ) : (
              <m.span key={`${post.slug}-views-empty`} />
            )}
          </span>
        </span>
      </Link>
    </LazyMotion>
  )
}
