'use client'

/**
 * [INPUT]: 依赖 SubmitFriendForm 组件、ui/drawer、BoardUI Button 组件
 * [OUTPUT]: 对外提供 SubmitFriendDrawer 组件
 * [POS]: components/submit-friend 的移动端抽屉包装，与 dialog.js 共用表单
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useState } from 'react'

import { Button } from '@/components/base/buttons/button'
import { SendIcon } from '@/components/icons'
import { SubmitFriendForm } from '@/components/submit-friend/form'
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger
} from '@/components/ui/drawer'

export const SubmitFriendDrawer = () => {
  const [open, setOpen] = useState(false)

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <Button size="xs" leadingIcon={SendIcon} className="relative">
          Submit
        </Button>
      </DrawerTrigger>
      <DrawerContent
        className="max-h-[90dvh]"
        onOpenAutoFocus={(event) => {
          // Focus the drawer itself instead of the first input, so the keyboard does not cover the form on open
          event.preventDefault()
          event.currentTarget.focus()
        }}
      >
        <DrawerBody className="px-6">
          <DrawerHeader className="sm:text-center">
            <DrawerTitle>Submit a friend link</DrawerTitle>
            <DrawerDescription className="m-0">
              Share your site and I'll add you to the friends page after review.
            </DrawerDescription>
          </DrawerHeader>
          <SubmitFriendForm setFormOpen={setOpen} className="py-8" />
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  )
}
