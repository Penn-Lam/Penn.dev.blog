'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { PauseIcon, PlayIcon } from '@/components/icons'

import { useMusicPlayer } from './music-player'

/**
 * [INPUT]: 依赖 ./music-player 的 useMusicPlayer；依赖 next/navigation 的 usePathname；依赖 next/link；依赖 @/components/icons 的 PlayIcon、PauseIcon
 * [OUTPUT]: 对外提供 MiniPlayer 组件
 * [POS]: vinyl-player 的迷你播放器，挂在 app/layout.js，贴在视口右下角。
 *        只在播放器已经加载、且访客不在唱机页面（MUSIC_PATH）时出现：唱机页面上有唱机，不需要第二套控制。
 *        它只做两件事：播放/暂停，和带访客回唱机页面（点曲名）。切歌、音量、退出都留在唱机上。
 *        平时只是一个半透明的圆形播放/暂停键；悬停或键盘聚焦时变实，并向右展开歌名。
 *        触屏没有悬停：点一下圆键是播放/暂停，歌名不一定展开，回唱机页面走导航。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const MUSIC_PATH = '/bookmarks/music'

const FOCUS_RING = 'outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring'

export function MiniPlayer() {
  const pathname = usePathname()
  const { isArmed, isReady, isPlaying, currentTrack, togglePlay } = useMusicPlayer()

  if (!isArmed || pathname === MUSIC_PATH) return null

  return (
    <div className="group border-border-button-default bg-background-primary-default/80 text-text-secondary fixed right-4 bottom-4 z-30 flex max-w-[calc(100vw-2rem)] items-center rounded-full border p-1 opacity-50 backdrop-blur-sm transition-opacity duration-200 focus-within:opacity-100 hover:opacity-100">
      <button
        type="button"
        className={`hover:bg-background-secondary-hover flex size-6 shrink-0 items-center justify-center rounded-full disabled:opacity-40 ${FOCUS_RING}`}
        onClick={togglePlay}
        disabled={!isReady}
        aria-label={isPlaying ? 'Pause music' : 'Play music'}
      >
        {isPlaying ? <PauseIcon size={12} weight="fill" /> : <PlayIcon size={12} weight="fill" />}
      </button>
      {/* 歌名平时收成 0 宽，悬停或键盘聚焦时展开。用网格的 0fr → 1fr 过渡，宽度跟着歌名长短走 */}
      <span className="grid grid-cols-[0fr] transition-[grid-template-columns] duration-200 ease-out group-focus-within:grid-cols-[1fr] group-hover:grid-cols-[1fr]">
        <span className="min-w-0 overflow-hidden">
          <Link
            href={MUSIC_PATH}
            className={`text-caption-1-regular block max-w-40 truncate rounded-sm pr-2 pl-1 hover:underline ${FOCUS_RING}`}
            aria-label={`Open the turntable${currentTrack ? `, now on ${currentTrack.name}` : ''}`}
          >
            {currentTrack?.name ?? 'Cueing'}
          </Link>
        </span>
      </span>
    </div>
  )
}
