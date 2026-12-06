'use client'

import { createContext, useContext, useMemo, useRef, useState } from 'react'

import { HOUSE_SOURCE, unplayableKey, useMusicPlayer } from './music-player'

/**
 * [INPUT]: 依赖 react 的 createContext、useContext、useMemo、useRef、useState；依赖 ./music-player 的 useMusicPlayer、unplayableKey、HOUSE_SOURCE
 * [OUTPUT]: 对外提供 TurntableProvider 组件、useTurntable hook
 * [POS]: vinyl-player 的共享状态。唱机（Turntable）和黑胶柜上的唱片（shelves/record-disc.js）隔着服务端渲染的列表，靠它对话：
 *        record 是转盘上那张唱片（null 表示转盘上没有架上的唱片），platterRef 是转盘的位置（唱片飞过去时要量），isRecordHeld 表示有唱片正被拿在手里。
 *        records 是架上全部唱片：歌单自己播到下一首时，唱机靠它找到对应的那张，换到转盘上。
 *        unplayableIds 是这位访客取不到音频的唱片（地区版权、会员专享、已下架）。记录在全站播放器里（按歌单位置记），这里对照架上的唱片换算成唱片 id。
 *        这里的状态只活在 /bookmarks/music 页面上；声音和播放进度归 music-player.js，离开页面不丢。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const TurntableContext = createContext(null)

export function TurntableProvider({ records, children }) {
  const platterRef = useRef(null)
  const [record, setRecord] = useState(null)
  const [isRecordHeld, setIsRecordHeld] = useState(false)
  const { unplayableKeys } = useMusicPlayer()

  const unplayableIds = useMemo(() => {
    const keyOf = (item) =>
      item.audio?.playlistIndex == null ? item.id : unplayableKey(HOUSE_SOURCE.id, item.audio.playlistIndex)

    return new Set(records.filter((item) => unplayableKeys.has(keyOf(item))).map((item) => item.id))
  }, [records, unplayableKeys])

  const value = useMemo(
    () => ({
      platterRef,
      records,
      record,
      placeRecord: setRecord,
      isRecordHeld,
      setIsRecordHeld,
      unplayableIds
    }),
    [records, record, isRecordHeld, unplayableIds]
  )

  return <TurntableContext.Provider value={value}>{children}</TurntableContext.Provider>
}

export const useTurntable = () => useContext(TurntableContext)
