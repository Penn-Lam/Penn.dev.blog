'use client'

/**
 * [INPUT]: 依赖 scene/scene-store 的 useScene、onUpcomingScene；使用 public/assets/leaves.png 素材和 public/assets/summer-garden-ambience.mp3 BGM
 * [OUTPUT]: 对外提供 SunnyOverlay（光影覆盖层）、syncSunnyAudio、warmSunnyAudio
 * [POS]: 场景 sunny（界面上叫 Afternoon，午后树荫）的光影层，挂在 app/layout.js，全站生效。它只读场景，切换入口是 scene/scene-window.js。
 *        环境音有 770KB。舷窗预告下一个场景是 sunny 时（onUpcomingScene）先把它下载好，切过去那一刻直接响。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useRef } from 'react'

import { onUpcomingScene, useScene } from '@/components/scene/scene-store'

const SHUTTER_COUNT = 23

/* ========================================================================
   阳光光影覆盖层 — fixed 定位，不阻挡交互
   ======================================================================== */
const BGM_SRC = '/assets/summer-garden-ambience.mp3'

export function syncSunnyAudio(active, audio, createAudio = () => new Audio(BGM_SRC)) {
  if (!active) {
    audio?.pause()

    if (audio) audio.currentTime = 0

    return audio
  }

  const nextAudio = audio ?? createAudio()
  nextAudio.loop = true
  nextAudio.volume = 0.4
  nextAudio.play().catch(() => {})

  return nextAudio
}

// 只创建并开始下载，不播放。播放仍由 syncSunnyAudio 在场景切到 sunny 时发起
export function warmSunnyAudio(audio, createAudio = () => new Audio(BGM_SRC)) {
  if (audio) return audio

  const warmed = createAudio()

  warmed.preload = 'auto'
  warmed.load()

  return warmed
}

export function SunnyOverlay() {
  const { scene } = useScene()
  const active = scene === 'sunny'
  const audioRef = useRef(null)

  useEffect(() => {
    audioRef.current = syncSunnyAudio(active, audioRef.current)
  }, [active])

  useEffect(
    () =>
      onUpcomingScene((upcoming) => {
        if (upcoming === 'sunny') audioRef.current = warmSunnyAudio(audioRef.current)
      }),
    []
  )

  return (
    <div className="pointer-events-none fixed inset-0 z-40" aria-hidden="true">
      {/* 百叶窗 + 树叶 — blur(3px) 柔化阴影边缘 */}
      <div
        className="absolute transition-opacity duration-800"
        style={{
          opacity: active ? 0.07 : 0,
          top: '-30vh',
          right: 0,
          width: '80vw',
          height: '130vh',
          filter: 'blur(3px)',
          backgroundBlendMode: 'darken',
          transformOrigin: 'top right',
          transformStyle: 'preserve-3d',
          transform: `matrix3d(
            0.75, -0.0625, 0, 0.0008,
            0, 1, 0, 0,
            0, 0, 1, 0,
            0, 0, 0, 1
          )`
        }}
      >
        <div
          className="sunny-leaves absolute"
          style={{
            bottom: -20,
            right: -700,
            width: 1600,
            height: 1400,
            backgroundImage: active ? 'url(/assets/leaves.png)' : undefined,
            backgroundSize: 'cover',
            backgroundRepeat: 'no-repeat',
            filter: 'url(#sunny-wind)'
          }}
        />
        <div className="relative w-full">
          <div className="flex flex-col items-end" style={{ gap: 60 }}>
            {Array.from({ length: SHUTTER_COUNT }, (_, i) => (
              <div key={i} className="w-full" style={{ height: 40, backgroundColor: 'var(--color-text-primary)' }} />
            ))}
          </div>
          <div className="absolute inset-0 flex justify-around">
            <div style={{ width: 5, height: '100%', backgroundColor: 'var(--color-text-primary)' }} />
            <div style={{ width: 5, height: '100%', backgroundColor: 'var(--color-text-primary)' }} />
          </div>
        </div>
      </div>

      <svg className="absolute h-0 w-0">
        <defs>
          <filter id="sunny-wind" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" numOctaves="2" seed="1">
              <animate
                attributeName="baseFrequency"
                dur="16s"
                keyTimes="0;0.33;0.66;1"
                values="0.005 0.003;0.01 0.009;0.008 0.004;0.005 0.003"
                repeatCount="indefinite"
              />
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic">
              <animate
                attributeName="scale"
                dur="20s"
                keyTimes="0;0.25;0.5;0.75;1"
                values="45;55;75;55;45"
                repeatCount="indefinite"
              />
            </feDisplacementMap>
          </filter>
        </defs>
      </svg>
    </div>
  )
}
