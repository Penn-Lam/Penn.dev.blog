'use client'

import { memo } from 'react'
import { Drawer as DrawerPrimitive } from 'vaul'

import { cn } from '@/lib/utils'

/**
 * [INPUT]: 依赖 vaul 的 Drawer 组件
 * [OUTPUT]: 对外提供 Drawer 组件，带平滑滑入动画；DrawerBody 供表单抽屉在键盘弹出时滚动
 * [POS]: components/ui 的底部抽屉组件
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

// ==========================================================================
// 抽屉动画优化:
// 1. 背板添加 backdrop-blur
// 2. 抽屉内容带圆角和阴影
// 3. 拖动手柄样式优化
// ==========================================================================

const Drawer = memo(({ shouldScaleBackground = true, ...props }) => {
  return (
    <DrawerPrimitive.Root
      shouldScaleBackground={shouldScaleBackground}
      autoFocus={true} // https://github.com/emilkowalski/vaul/issues/517#issuecomment-2571619213
      {...props}
    />
  )
})

Drawer.displayName = 'Drawer'

const DrawerTrigger = memo(DrawerPrimitive.Trigger)

const DrawerPortal = memo(DrawerPrimitive.Portal)

const DrawerClose = memo(DrawerPrimitive.Close)

const DrawerOverlay = memo(({ className, ...props }) => {
  return (
    <DrawerPrimitive.Overlay
      className={cn('fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity', className)}
      {...props}
    />
  )
})

DrawerOverlay.displayName = 'DrawerOverlay'

const DrawerContent = memo(({ className, children, ...props }) => {
  return (
    <DrawerPortal>
      <DrawerOverlay />
      <DrawerPrimitive.Content
        className={cn(
          'border-border-button-default bg-background-primary-default fixed inset-x-0 bottom-0 z-50 mt-24 flex h-auto flex-col rounded-t-2xl border shadow-xl',
          className
        )}
        {...props}
      >
        {/* 拖动手柄 - 视觉反馈 */}
        <div className="bg-background-tertiary-default hover:bg-background-tertiary-hover mx-auto mt-3 mb-2 h-1.5 w-12 shrink-0 rounded-full transition-transform duration-200" />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  )
})

DrawerContent.displayName = 'DrawerContent'

// Scroll the focused input into view once the keyboard has resized the viewport (and vaul has resized the drawer)
function revealFocusedInput(event) {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return

  const reveal = () => input.scrollIntoView({ block: 'nearest' })
  window.visualViewport?.addEventListener('resize', reveal, { once: true })
  requestAnimationFrame(reveal)
}

// Scrollable body for drawers with forms: vaul shrinks the drawer above the keyboard, so the content must scroll
function DrawerBody({ className, ...props }) {
  return (
    <div
      className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain', className)}
      onFocus={revealFocusedInput}
      {...props}
    />
  )
}

function DrawerHeader({ className, ...props }) {
  return <div className={cn('grid gap-1.5 p-4 text-center sm:text-left', className)} {...props} />
}

function DrawerFooter({ className, ...props }) {
  return <div className={cn('mt-auto flex flex-col gap-2 p-4', className)} {...props} />
}

const DrawerTitle = memo(({ className, ...props }) => {
  return <DrawerPrimitive.Title className={cn('text-title-3-semibold', className)} {...props} />
})

DrawerTitle.displayName = 'DrawerTitle'

const DrawerDescription = memo(({ className, ...props }) => {
  return <DrawerPrimitive.Description className={cn('text-body-regular text-text-secondary', className)} {...props} />
})

DrawerDescription.displayName = 'DrawerDescription'

export {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  DrawerPortal,
  DrawerTitle,
  DrawerTrigger
}
