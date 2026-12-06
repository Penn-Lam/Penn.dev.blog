'use client'

import { Penflow } from 'penflow/react'
import { useEffect, useRef, useState } from 'react'
import { useInView } from 'react-intersection-observer'

import { useScene } from '@/components/scene/scene-store'
import { SCROLL_AREA_ID } from '@/lib/constants'

/**
 * [INPUT]: 依赖 penflow/react 的 Penflow（在 canvas 上逐笔写字）；依赖 react-intersection-observer 的 useInView；
 *          依赖 @/components/scene/scene-store 的 useScene；依赖 @/lib/constants 的 SCROLL_AREA_ID；字体 public/fonts/BrittanySignature.ttf
 * [OUTPUT]: 对外提供 PenflowSignature 组件
 * [POS]: 首页底部的手写签名。每次滚进视口重写一遍。
 *        Penflow 画在 canvas 上，颜色只能传具体色值，吃不到 CSS 变量。所以这里从容器上读出主题的正文色再传进去；
 *        场景切换后重新读一次并重写签名，否则 Dusk 下仍是浅色主题的黑字。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

// 读不到主题色之前先用浅色主题的墨色
const FALLBACK_INK = '#222222'

export function PenflowSignature() {
  const [root, setRoot] = useState(null)
  const [playCount, setPlayCount] = useState(0)
  const [ink, setInk] = useState(FALLBACK_INK)
  const inkRef = useRef(null)
  const { scene } = useScene()

  // 场景的主题色在 layout 阶段写好（scene/dusk-mode.js），这里在它之后读
  useEffect(() => {
    if (inkRef.current) setInk(getComputedStyle(inkRef.current).color)
  }, [scene])

  useEffect(() => {
    setRoot(document.getElementById(SCROLL_AREA_ID))
  }, [])

  const { ref, inView } = useInView({
    root,
    rootMargin: '0px',
    triggerOnce: false,
    fallbackInView: true
  })

  useEffect(() => {
    if (inView) {
      setPlayCount((count) => count + 1)
    }
  }, [inView])

  return (
    <section ref={ref} className="mt-14 pt-10">
      <div ref={inkRef} className="text-text-primary mx-auto flex max-w-xs justify-center">
        {inView ? (
          <Penflow
            key={`${playCount}-${ink}`}
            text="Penn Lam"
            fontUrl="/fonts/BrittanySignature.ttf"
            color={ink}
            size={32}
            lineHeight={1.1}
            speed={1}
            className="w-36 max-w-full"
          />
        ) : (
          <div className="h-12 w-36 max-w-full" />
        )}
      </div>
    </section>
  )
}
