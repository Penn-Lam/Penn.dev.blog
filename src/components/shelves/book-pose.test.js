import { expect, test } from 'bun:test'

import { BOOK, bookLean, easeInOutCubic, RECORD, RECORD_COMPACT, rowPoses, slotWidth, targetTilt } from './book-pose'

const row = (openIndex, count = 5, spine = 26) =>
  Array.from({ length: count }, (_, index) => ({
    spine,
    progress: index === openIndex ? 1 : 0,
    tilt: targetTilt(index, openIndex, 1)
  }))

test('bookLean is stable per id and stays within its range', () => {
  for (const id of ['weread-1', 'weread-2', 'x']) {
    expect(bookLean(id)).toBe(bookLean(id))
    expect(bookLean(id)).toBeGreaterThanOrEqual(0.65)
    expect(bookLean(id)).toBeLessThan(1.56)
  }
})

test('closed books lean towards the open one, harder when adjacent', () => {
  expect(targetTilt(2, 2, 1)).toBe(0)
  expect(targetTilt(1, 2, 1)).toBeLessThan(0)
  expect(targetTilt(3, 2, 1)).toBeGreaterThan(0)
  expect(Math.abs(targetTilt(3, 2, 1))).toBeGreaterThan(Math.abs(targetTilt(6, 2, 1)))
  expect(Math.abs(targetTilt(3, 2, 5))).toBeLessThanOrEqual(3.4)
})

test('an open book faces out at cover width and the books after it move over', () => {
  const poses = rowPoses(row(1))

  expect(poses[1].rotateY).toBe(0)
  expect(poses[1].tilt).toBe(0)
  expect(poses[1].width).toBeCloseTo(BOOK.coverWidth)
  expect(poses[0].rotateY).toBe(90)
  // 打开的书之前的书不用让位；之后的书平移的距离约等于封面比书脊多出的宽度
  expect(poses[1].frameX - poses[0].frameX).toBeLessThan(12)
  expect(poses[2].frameX - poses[1].frameX).toBeCloseTo(BOOK.coverWidth - slotWidth(26))
})

test('books in a row never overlap', () => {
  for (const openIndex of [0, 2, 4]) {
    const poses = rowPoses(row(openIndex))
    let slotX = 0
    let previousRight = -Infinity

    for (const pose of poses) {
      const left = slotX + pose.frameX

      expect(left).toBeGreaterThanOrEqual(previousRight)
      previousRight = left + pose.width
      slotX += slotWidth(26) + BOOK.gap
    }
  }
})

test('easing starts at 0, ends at 1 and is symmetric', () => {
  expect(easeInOutCubic(0)).toBe(0)
  expect(easeInOutCubic(1)).toBe(1)
  expect(easeInOutCubic(0.5)).toBe(0.5)
  expect(easeInOutCubic(0.25) + easeInOutCubic(0.75)).toBeCloseTo(1)
})

// 最不利的情形：书脊最窄（占位最小）、每本的歪斜幅度取上限
function worstOverflow(shape, spine) {
  const count = 30
  let worst = 0

  for (let openIndex = 0; openIndex < count; openIndex++) {
    const poses = rowPoses(
      Array.from({ length: count }, (_, index) => ({
        spine,
        progress: index === openIndex ? 1 : 0,
        tilt: targetTilt(index, openIndex, 1.55) * (shape.tiltScale ?? 1)
      })),
      shape
    )

    const last = poses.at(-1)
    const step = slotWidth(spine, shape) + shape.gap

    // 最后一本自己打开时，它右边多占的宽度（唱片滑出的黑胶）也算在内
    const extra = openIndex === count - 1 ? (shape.openExtra ?? 0) : 0

    worst = Math.max(worst, (count - 1) * step + last.frameX + last.width + extra - (count * step - shape.gap))
  }

  return worst
}

test('a row never outgrows its slots by more than the reserved space', () => {
  for (const [shape, narrowestSpine] of [
    [BOOK, 24],
    [RECORD, 9],
    [RECORD_COMPACT, 9]
  ]) {
    const worst = worstOverflow(shape, narrowestSpine)

    expect(worst).toBeLessThanOrEqual(shape.openReserve)
    expect(worst).toBeGreaterThan(shape.openReserve - 30)
  }
})
