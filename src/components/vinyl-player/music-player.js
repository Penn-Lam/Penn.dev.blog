'use client'

import Script from 'next/script'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

import { onSceneSwitch, onUpcomingScene } from '@/components/scene/scene-store'
import { NETEASE_PLAYLIST_ID } from '@/lib/constants'

import { useMeting } from './use-meting'

/**
 * [INPUT]: 依赖 ./use-meting 的 useMeting；依赖 @/components/scene/scene-store 的 onSceneSwitch、onUpcomingScene；依赖 @/lib/constants 的 NETEASE_PLAYLIST_ID；依赖 next/script 按需加载 APlayer 与 MetingJS
 * [OUTPUT]: 对外提供 MusicPlayerProvider 组件、useMusicPlayer hook、HOUSE_SOURCE、unplayableKey
 * [POS]: vinyl-player 的全站播放器，挂在 app/layout.js。它持有唯一的 <meting-js> 实例，所以换页面时声音不停。
 *        /bookmarks/music 的唱机（turntable.js）和其他页面底部的迷你播放器（mini-player.js）都只是它的界面，自己不出声。
 *        音源默认是站点的网易云歌单（HOUSE_SOURCE）；架上自带音源的唱片经 loadSource 换音源。
 *        播放实例有两种来由：isArmed 是访客要听（按了播放、放了唱片、触发了彩蛋），isWarm 是预热。
 *        预热：舷窗预告下一个场景是 dusk 时（onUpcomingScene），先加载播放脚本、取歌单、缓冲第一首，但不出声，迷你播放器也不出现；
 *        访客真切到 dusk 时直接播，不用等这一串网络请求。两者都没有时不加载任何播放脚本。
 *        stop 卸载 <meting-js>，声音随之停止，迷你播放器也随之消失。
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
  const [isWarm, setIsWarm] = useState(false)
  const [isAPlayerReady, setIsAPlayerReady] = useState(false)
  const [isMetingReady, setIsMetingReady] = useState(false)
  const [source, setSource] = useState(HOUSE_SOURCE)
  const [startIndex, setStartIndex] = useState(null)
  const [volume, setVolumeLevel] = useState(DEFAULT_VOLUME)
  const [unplayableKeys, setUnplayableKeys] = useState(() => new Set())

  // 要不要有播放实例：访客要听，或者在预热
  const isLoaded = isArmed || isWarm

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

  // 按播放键：播放器还没就绪就记下“要听”，实例接管后自己开始播；已经就绪（含预热好的）就切换播放/暂停
  const togglePlay = useCallback(() => {
    setIsArmed(true)

    if (isReady) toggle()
  }, [isReady, toggle])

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
    setIsWarm(false)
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

        // 预热好了就直接播；还没好就记下“要听”，实例接管后自己开始播
        setIsArmed(true)

        if (player.isReady) player.toggle()
      }),
    []
  )

  // 预热：下一个场景是彩蛋场景时，先把播放器和第一首歌准备好
  useEffect(
    () =>
      onUpcomingScene((upcoming) => {
        if (upcoming === EGG_SCENE) setIsWarm(true)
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
      {isLoaded ? (
        <Script
          src="https://cdn.jsdelivr.net/npm/aplayer/dist/APlayer.min.js"
          strategy="afterInteractive"
          onReady={() => setIsAPlayerReady(true)}
        />
      ) : null}
      {isLoaded && isAPlayerReady ? (
        <Script
          src="https://cdn.jsdelivr.net/npm/meting@2/dist/Meting.min.js"
          strategy="afterInteractive"
          onReady={() => setIsMetingReady(true)}
        />
      ) : null}
      {isLoaded && isMetingReady ? (
        <div ref={containerRef} className="pointer-events-none fixed -left-[9999px] opacity-0">
          {/* preload="auto"：实例一建好就开始缓冲第一首，预热靠它 */}
          <meting-js key={source.id} {...source.audio} preload="auto" />
        </div>
      ) : null}
      {children}
    </MusicPlayerContext.Provider>
  )
}

export const useMusicPlayer = () => useContext(MusicPlayerContext)
