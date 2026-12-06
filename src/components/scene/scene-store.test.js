import { expect, test } from 'bun:test'

import { nextScene, parseScene } from './scene-store'
import { playFlipSound } from './scene-window'

test('cycles default → sunny → dusk → default', () => {
  expect(nextScene('default')).toBe('sunny')
  expect(nextScene('sunny')).toBe('dusk')
  expect(nextScene('dusk')).toBe('default')
})

test('falls back to the legacy sunny-mode flag only when no scene is stored', () => {
  expect(parseScene(null, null)).toBe('default')
  expect(parseScene(null, 'true')).toBe('sunny')
  expect(parseScene(null, 'false')).toBe('default')
  expect(parseScene('default', 'true')).toBe('default')
  expect(parseScene('dusk', 'true')).toBe('dusk')
  expect(parseScene('not-a-scene', null)).toBe('default')
})

test('creates the flip sound once and replays it from the start', () => {
  let createCount = 0

  const audio = {
    currentTime: 0.9,
    volume: 1,
    playCount: 0,
    play() {
      this.playCount += 1

      return Promise.resolve()
    }
  }

  const createAudio = () => {
    createCount += 1

    return audio
  }

  expect(playFlipSound(null, createAudio)).toBe(audio)
  expect(audio).toMatchObject({ currentTime: 0, volume: 0.5, playCount: 1 })

  audio.currentTime = 0.7
  expect(playFlipSound(audio, createAudio)).toBe(audio)
  expect(createCount).toBe(1)
  expect(audio).toMatchObject({ currentTime: 0, playCount: 2 })
})
