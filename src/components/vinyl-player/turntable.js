'use client'

import { useEffect, useRef } from 'react'

import { IconButton } from '@/components/base/buttons/icon-button'
import { EjectIcon, PauseIcon, PlayIcon, SkipBackIcon, SkipForwardIcon } from '@/components/icons'

import { HOUSE_SOURCE, useMusicPlayer } from './music-player'
import styles from './turntable.module.css'
import { useTurntable } from './turntable-context'
import { VinylRecord } from './vinyl-record'

/**
 * [INPUT]: 依赖 ./music-player 的 useMusicPlayer 与 HOUSE_SOURCE；依赖 ./turntable-context 的 useTurntable；依赖 ./vinyl-record 的 VinylRecord；依赖 BoardUI 的 IconButton；依赖 public/turntable 的 body.webp 与 arm.webp
 * [OUTPUT]: 对外提供 Turntable 组件
 * [POS]: vinyl-player 的唱机，放在 /bookmarks/music 顶部。外形是一台方形的浅灰唱机：居中的唱片、右上角的白色唱臂、左下角的音量旋钮。
 *        机身（含旋钮）和唱臂是设计稿导出的原图（public/turntable/），刻度和铭牌是这里画的，因为它们会变。
 *        转盘上的唱片用 VinylRecord，和黑胶柜封套里的那张是同一种画法：片芯印当前这首歌的封面。
 *        唱机自己不出声。它是全站播放器（music-player.js）的界面：播放、切歌、音量都转给播放器，所以离开这个页面声音不停。
 *        架上的唱片是歌单里的歌：把一张拖上来（或点一下），播放器跳到那一首；歌单播到下一首时，转盘上的唱片跟着换。
 *        从别的页面回来时，播放器还在放，转盘按它正在放的那一首把唱片摆上。
 *        点唱片本身是播放/暂停，旋钮调音量。退出键让播放器停下并卸载。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

// 机身和唱臂的出处。CC BY 4.0 要求署名并注明做过修改，所以页面上要留这一行
const DESIGN_CREDIT = {
  author: 'Lotta Anidi',
  source: 'https://www.figma.com/community/file/1650279101562799100/vinyl-player-component',
  license: 'https://creativecommons.org/licenses/by/4.0/'
}

const CREDIT_LINK_CLASS =
  'underline decoration-current/35 underline-offset-2 outline-none hover:text-text-secondary focus-visible:ring-2 focus-visible:ring-border-focus-ring'

// 旋钮刻度：从正上方顺时针排到正右方，共 7 格
const KNOB_TICKS = [0, 1, 2, 3, 4, 5, 6]

const KNOB_SWEEP_DEGREES = 90

const VOLUME_KEY_STEP = 0.05

// 拖动旋钮时，指针每移动这么多像素对应音量从 0 到 1
const VOLUME_DRAG_PIXELS = 120

const clampVolume = (value) => Math.max(0, Math.min(1, value))

function statusText({ isArmed, isReady, isPlaying, isSkipping, isRecordHeld }) {
  if (isRecordHeld) return 'Drop it on the turntable'

  if (isSkipping) return 'Not available here, skipping'

  if (isArmed && !isReady) return 'Cueing'

  if (isPlaying) return 'Playing'

  return isReady ? 'Paused' : 'Press play, or drag a record here'
}

export function Turntable() {
  const { platterRef, records, record, placeRecord, isRecordHeld } = useTurntable()

  const {
    isArmed,
    isReady,
    isPlaying,
    isSkipping,
    currentTrack,
    currentIndex,
    source,
    volume,
    togglePlay,
    playIndex,
    loadSource,
    stop,
    next,
    prev,
    setVolume
  } = useMusicPlayer()

  const knobDragRef = useRef(null)

  // 架上的唱片有两种：歌单里的一首歌（记着自己在歌单里的位置），或者自带音源的一张
  const playlistIndex = record?.audio?.playlistIndex ?? null
  const isPlaylistRecord = playlistIndex != null
  const isHousePlaying = source === HOUSE_SOURCE

  const cover = (isPlaylistRecord ? currentTrack?.cover : null) ?? record?.cover ?? currentTrack?.cover

  // 转盘上换了一张唱片：歌单里的歌让播放器跳到那一首，自带音源的让播放器换音源。
  // 播放器已经在放这一张时什么都不做：从别的页面回来、或歌单自己切歌时，下面那个 effect 会把唱片摆上来，不能因此重播
  useEffect(() => {
    if (!record) return

    if (isPlaylistRecord) {
      if (!isHousePlaying || playlistIndex !== currentIndex) playIndex(playlistIndex)
    } else if (record.id !== source.id) {
      loadSource({ id: record.id, title: record.title, audio: record.audio })
    }
    // 只在换了唱片时触发
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record?.id])

  // 转盘跟着播放器走：歌单播到了另一首（播完自动切、按了上一首下一首、在别的页面听了一路才回来），
  // 把架上对应的那张换到转盘上，原来那张回封套
  useEffect(() => {
    if (!isArmed || (isHousePlaying && currentIndex == null)) return

    const playing =
      records?.find((item) => (isHousePlaying ? item.audio?.playlistIndex === currentIndex : item.id === source.id)) ??
      null

    if (playing?.id !== record?.id) placeRecord(playing)
    // 只跟随曲目位置和音源的变化
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, source])

  const handleEject = () => {
    stop()
    placeRecord(null)
  }

  const handleKnobPointerMove = (event) => {
    const start = knobDragRef.current

    if (!start) return

    // 往右或往上拖都是调大
    const travel = event.clientX - start.x + (start.y - event.clientY)

    setVolume(clampVolume(start.volume + travel / VOLUME_DRAG_PIXELS))
  }

  const handleKnobKeyDown = (event) => {
    const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key]

    if (!step) return

    event.preventDefault()
    setVolume(clampVolume(volume + step * VOLUME_KEY_STEP))
  }

  const handleKnobPointerDown = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    knobDragRef.current = { x: event.clientX, y: event.clientY, volume }
  }

  return (
    <div className={styles.deck} data-playing={isPlaying || undefined} data-wanting={isRecordHeld || undefined}>
      <div className={styles.unit} role="group" aria-label="Turntable">
        {/* 机身和唱臂是从设计稿里导出的原图，画布四周比机身多留 5% 给投影 */}
        <img className={styles.body} src="/turntable/body.webp" alt="" width={880} height={880} draggable={false} />
        <span className={styles.badge} aria-hidden>
          PENN
        </span>

        <button
          ref={platterRef}
          type="button"
          className={styles.record}
          onClick={togglePlay}
          disabled={isArmed && !isReady}
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          <span className={styles.spin}>
            <VinylRecord coverUrl={cover} />
          </span>
        </button>

        <img className={styles.arm} src="/turntable/arm.webp" alt="" width={880} height={880} draggable={false} />

        <div className={styles.knobArea}>
          {KNOB_TICKS.map((tick) => (
            <i
              key={tick}
              className={styles.tick}
              data-lit={tick / (KNOB_TICKS.length - 1) <= volume + 0.001 || undefined}
              style={{ '--angle': `${(tick / (KNOB_TICKS.length - 1)) * KNOB_SWEEP_DEGREES}deg` }}
            />
          ))}
          <button
            type="button"
            className={styles.knob}
            role="slider"
            aria-label="Volume"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(volume * 100)}
            style={{ '--turn': `${volume * KNOB_SWEEP_DEGREES}deg` }}
            onPointerDown={handleKnobPointerDown}
            onPointerMove={handleKnobPointerMove}
            onPointerUp={() => (knobDragRef.current = null)}
            onPointerCancel={() => (knobDragRef.current = null)}
            onKeyDown={handleKnobKeyDown}
          />
        </div>
      </div>

      <div className={styles.panel}>
        <div className="flex min-w-0 flex-col gap-1" aria-live="polite">
          <span className="text-title-3-semibold text-text-primary truncate">{currentTrack?.name ?? source.title}</span>
          <span className="text-body-2-regular text-text-secondary truncate">
            {statusText({ isArmed, isReady, isPlaying, isSkipping, isRecordHeld })}
            {currentTrack?.artist ? ` · ${currentTrack.artist}` : ''}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <IconButton icon={SkipBackIcon} size="small" aria-label="Previous track" onClick={prev} disabled={!isReady} />
          <IconButton
            icon={isPlaying ? PauseIcon : PlayIcon}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            onClick={togglePlay}
            disabled={isArmed && !isReady}
          />
          <IconButton icon={SkipForwardIcon} size="small" aria-label="Next track" onClick={next} disabled={!isReady} />
          {record && (
            <IconButton
              icon={EjectIcon}
              size="small"
              className="[&_svg]:rotate-180"
              aria-label={`Put ${record.title} back in its sleeve`}
              onClick={handleEject}
            />
          )}
        </div>
        <p className="text-caption-1-regular text-text-tertiary">
          Turntable design by{' '}
          <a href={DESIGN_CREDIT.source} target="_blank" rel="noopener noreferrer" className={CREDIT_LINK_CLASS}>
            {DESIGN_CREDIT.author}
          </a>
          , adapted,{' '}
          <a href={DESIGN_CREDIT.license} target="_blank" rel="noopener noreferrer" className={CREDIT_LINK_CLASS}>
            CC BY 4.0
          </a>
        </p>
      </div>
    </div>
  )
}
