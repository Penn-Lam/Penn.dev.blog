'use client'

import Script from 'next/script'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

import { onSceneSwitch } from '@/components/scene/scene-store'
import { NETEASE_PLAYLIST_ID } from '@/lib/constants'

import { useMeting } from './use-meting'

/**
 * [INPUT]: 依赖 ./use-meting 的 useMeting；依赖 @/components/scene/scene-store 的 onSceneSwitch；依赖 @/lib/constants 的 NETEASE_PLAYLIST_ID；依赖 next/script 按需加载 APlayer 与 MetingJS
 * [OUTPUT]: 对外提供 MusicPlayerProvider 组件、useMusicPlayer hook、HOUSE_SOURCE、unplayableKey
 * [POS]: vinyl-player 的全站播放器，挂在 app/layout.js。它持有唯一的 <meting-js> 实例，所以换页面时声音不停。
 *        /bookmarks/music 的唱机（turntable.js）和其他页面底部的迷你播放器（mini-player.js）都只是它的界面，自己不出声。
 *        音源默认是站点的网易云歌单（HOUSE_SOURCE）；架上自带音源的唱片经 loadSource 换音源。
 *        播放脚本在第一次要出声时（isArmed）才加载。stop 卸载 <meting-js>，声音随之停止，迷你播放器也随之消失。
 *        unplayableKeys 记这位访客取不到音频的曲目，键由 unplayableKey 生成；只记在本次访问里，刷新即清空。
 *        彩蛋：访客把场景切到 dusk 时，歌单开始播放；已经在播就不打扰。浏览器拒绝自动播放时播放器停在暂停，访客点一下迷你播放器即可。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export const HOUSE_SOURCE = {
  id: 'house',
  title: 'House playlist',
  // server、type、id 三项是 <meting-js> 走接口模式的开关；真正请求的是 api 指向的本站接口，它不看这三个参数
  audio: { server: 'netease', type: 'playlist', id: NETEASE_PLAYLIST_ID, api: '/api/playlist' }
}

const DEFAULT_VOLUME = 0.7

const EGG_SCENE = 'dusk'

// 歌单里的歌按位置记，自带音源的唱片按它自己的 id 记
export const unplayableKey = (sourceId, index) => (sourceId === HOUSE_SOURCE.id ? `${sourceId}:${index}` : sourceId)

const MusicPlayerContext = createContext(null)

export function MusicPlayerProvider({ children }) {
  const [isArmed, setIsArmed] = useState(false)
  const [isAPlayerReady, setIsAPlayerReady] = useState(false)
  const [isMetingReady, setIsMetingReady] = useState(false)
  const [source, setSource] = useState(HOUSE_SOURCE)
  const [startIndex, setStartIndex] = useState(null)
  const [volume, setVolumeLevel] = useState(DEFAULT_VOLUME)
  const [unplayableKeys, setUnplayableKeys] = useState(() => new Set())

  const handleTrackError = useCallback(
    (index) => {
      const key = unplayableKey(source.id, index)

      setUnplayableKeys((keys) => (keys.has(key) ? keys : new Set(keys).add(key)))
    },
    [source.id]
  )

  const {
    containerRef,
    isReady,
    isPlaying,
    isSkipping,
    currentTrack,
    currentIndex,
    toggle,
    next,
    prev,
    switchTo,
    setVolume
  } = useMeting(isArmed && isMetingReady, source.id, isArmed, startIndex, handleTrackError)

  // 新的播放实例接管后，把当前音量交给它
  useEffect(() => {
    if (isReady) setVolume(volume)
  }, [isReady, volume, setVolume])

  // 按播放键：播放器还没加载就先加载并开始播，否则切换播放/暂停
  const togglePlay = useCallback(() => (isReady ? toggle() : setIsArmed(true)), [isReady, toggle])

  // 跳到歌单的第几首并播放；播放器还没加载时记下位置，接管实例的那一刻跳过去
  const playIndex = useCallback(
    (index) => {
      setSource(HOUSE_SOURCE)
      setStartIndex(index)
      setIsArmed(true)

      if (isReady && source === HOUSE_SOURCE) switchTo(index)
    },
    [isReady, source, switchTo]
  )

  // 换成一张自带音源的唱片，立即开始播
  const loadSource = useCallback((next) => {
    setSource(next)
    setStartIndex(null)
    setIsArmed(true)
  }, [])

  const stop = useCallback(() => {
    setIsArmed(false)
    setSource(HOUSE_SOURCE)
    setStartIndex(null)
  }, [])

  // 彩蛋读最新状态，但订阅只建一次
  const eggRef = useRef(null)

  useEffect(() => {
    eggRef.current = { isArmed, isReady, isPlaying, toggle }
  })

  useEffect(
    () =>
      onSceneSwitch((scene) => {
        const player = eggRef.current

        if (scene !== EGG_SCENE || player.isPlaying) return

        if (player.isReady) player.toggle()
        else setIsArmed(true)
      }),
    []
  )

  const value = useMemo(
    () => ({
      isArmed,
      isReady,
      isPlaying,
      isSkipping,
      currentTrack,
      currentIndex,
      source,
      volume,
      unplayableKeys,
      togglePlay,
      playIndex,
      loadSource,
      stop,
      next,
      prev,
      setVolume: setVolumeLevel
    }),
    [
      isArmed,
      isReady,
      isPlaying,
      isSkipping,
      currentTrack,
      currentIndex,
      source,
      volume,
      unplayableKeys,
      togglePlay,
      playIndex,
      loadSource,
      stop,
      next,
      prev
    ]
  )

  return (
    <MusicPlayerContext.Provider value={value}>
      {isArmed ? (
        <Script
          src="https://cdn.jsdelivr.net/npm/aplayer/dist/APlayer.min.js"
          strategy="afterInteractive"
          onReady={() => setIsAPlayerReady(true)}
        />
      ) : null}
      {isArmed && isAPlayerReady ? (
        <Script
          src="https://cdn.jsdelivr.net/npm/meting@2/dist/Meting.min.js"
          strategy="afterInteractive"
          onReady={() => setIsMetingReady(true)}
        />
      ) : null}
      {isArmed && isMetingReady ? (
        <div ref={containerRef} className="pointer-events-none fixed -left-[9999px] opacity-0">
          <meting-js key={source.id} {...source.audio} preload="none" />
        </div>
      ) : null}
      {children}
    </MusicPlayerContext.Provider>
  )
}

export const useMusicPlayer = () => useContext(MusicPlayerContext)
