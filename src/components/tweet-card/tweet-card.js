'use client'

import { useEffect, useRef, useState } from 'react'

import { cx } from '@/utils/cx'

/**
 * [INPUT]: 依赖 X 官方嵌入脚本 platform.twitter.com/widgets.js；preview 由调用方传入（服务端用 lib/tweet 的 getTweetPreview，书签用自带的摘要）
 * [OUTPUT]: 对外提供 TweetCard 组件
 * [POS]: 全站嵌入推文的唯一组件。先显示 preview 文字卡片；滚动到附近时加载官方组件，成功后换成带图片的完整推文。
 *        脚本被拦截或 X 打不开时，文字卡片留在原位。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

let widgetsPromise

function loadWidgets() {
  widgetsPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://platform.twitter.com/widgets.js'
    script.async = true
    script.onload = () => window.twttr.ready(resolve)
    script.onerror = () => {
      widgetsPromise = undefined
      script.remove()
      reject(new Error('X widgets script failed to load'))
    }

    document.head.append(script)
  })

  return widgetsPromise
}

export const TweetCard = ({ id, preview, className }) => {
  const cardRef = useRef(null)
  const embedRef = useRef(null)
  const [isNear, setIsNear] = useState(false)
  const [isEmbedded, setIsEmbedded] = useState(false)

  useEffect(() => {
    const card = cardRef.current

    if (!card) return

    // Pages scroll inside ScrollArea, so rootMargin only works with that element as the root
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return

        setIsNear(true)
        observer.disconnect()
      },
      { root: card.closest('.scrollable-area'), rootMargin: '600px 0px' }
    )

    observer.observe(card)

    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!isNear || !id) return

    // Each run owns its mount node, so a cancelled run cannot leave a second embed behind
    const mount = document.createElement('div')
    embedRef.current.append(mount)

    let isCancelled = false

    loadWidgets()
      .then((twttr) => (isCancelled ? null : twttr.widgets.createTweet(id, mount, { dnt: true })))
      .then((element) => {
        if (element && !isCancelled) setIsEmbedded(true)
      })
      .catch(() => {})

    return () => {
      isCancelled = true
      mount.remove()
      setIsEmbedded(false)
    }
  }, [isNear, id])

  if (!id) return null

  return (
    <div ref={cardRef} className={cx('w-full min-w-0', className)}>
      {!isEmbedded && (
        <a
          href={preview?.url ?? `https://x.com/i/status/${id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="thumbnail-shadow bg-background-primary-default hover:bg-background-secondary-default focus-visible:ring-border-focus-ring flex flex-col gap-3 rounded-xl p-4 focus-visible:ring-2"
        >
          {preview?.author && (
            <span className="text-body-medium text-text-primary">
              {preview.author} <span className="text-text-secondary">@{preview.handle}</span>
            </span>
          )}
          {preview?.text && (
            <span className="text-body-regular text-text-primary leading-relaxed text-pretty wrap-anywhere whitespace-pre-line">
              {preview.text}
            </span>
          )}
          <span className="text-caption-1-regular text-text-secondary flex justify-between gap-3">
            {preview?.date && <span>{preview.date}</span>}
            <span>View on X</span>
          </span>
        </a>
      )}
      <div ref={embedRef} className="[&_.twitter-tweet]:my-0!" />
    </div>
  )
}
