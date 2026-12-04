'use client'

import { useState } from 'react'

import { Link02Icon } from '@/components/icons'
import { getFaviconUrl } from '@/lib/url'
import { cx } from '@/utils/cx'

/**
 * [INPUT]: 依赖 @/lib/url 的 getFaviconUrl；依赖 @/components/icons 的 Link02Icon；依赖 @/utils/cx
 * [OUTPUT]: 对外提供 UrlFavicon 组件
 * [POS]: components/ 的站点图标。NotionMentionLink 和它的预览卡用它。图标加载失败时换成链接图标。
 *        globals.css 给所有 img 加了边框；图标自带形状，这里用 border-0 去掉。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export function UrlFavicon({ value, className }) {
  const [failedSrc, setFailedSrc] = useState(null)
  const src = getFaviconUrl(value)

  if (!src || src === failedSrc) return <Link02Icon className={cx('size-5 shrink-0', className)} aria-hidden />

  return (
    <img
      src={src}
      alt=""
      className={cx('size-5 shrink-0 rounded-sm border-0', className)}
      onError={() => setFailedSrc(src)}
    />
  )
}
