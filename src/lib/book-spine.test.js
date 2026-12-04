import { expect, test } from 'bun:test'

import { SPINE_SAMPLE, spineAuthor, spinePalette, spineRuns, spineTitle, spineType, spineWidth } from '@/lib/book-spine'

test('spineTitle keeps the main title and drops subtitle and edition', () => {
  expect(spineTitle('写给大家看的设计书（第4版）')).toBe('写给大家看的设计书')
  expect(spineTitle('冷启动：如何获取首批用户')).toBe('冷启动')
  expect(spineTitle('Just for Fun: The Story of an Accidental Revolutionary')).toBe('Just for Fun')
  expect(spineTitle('创新者')).toBe('创新者')
  expect(spineTitle('生死疲劳【中国诺奖得主代表作】')).toBe('生死疲劳')
  // 截断后剩不到两个字就保留原书名
  expect(spineTitle('A: 一个字母的历史')).toBe('A: 一个字母的历史')
})

test('spineAuthor keeps the first author without nationality or suffix', () => {
  expect(spineAuthor('[美]安德鲁·陈')).toBe('安德鲁·陈')
  expect(spineAuthor('俞军等')).toBe('俞军')
  expect(spineAuthor('J.E.戈登')).toBe('J.E.戈登')
  expect(spineAuthor('Tim Wu')).toBe('Tim Wu')
  expect(spineAuthor('[美]林纳斯·托瓦兹  [美]戴维·戴蒙德')).toBe('林纳斯·托瓦兹')
  expect(spineAuthor('[美]Eric S. Raymond')).toBe('Eric S. Raymond')
  expect(spineAuthor('')).toBe('')
})

test('spineRuns splits Han and Latin and combines short Latin', () => {
  expect(spineRuns('Just for Fun')).toEqual([{ kind: 'latin', text: 'Just for Fun' }])
  expect(spineRuns('创新者')).toEqual([{ kind: 'han', text: '创新者' }])
  expect(spineRuns('AI 时代')).toEqual([
    { kind: 'tcy', text: 'AI' },
    { kind: 'han', text: '时代' }
  ])
  expect(spineRuns('从 0 到 1')).toEqual([
    { kind: 'han', text: '从' },
    { kind: 'tcy', text: '0' },
    { kind: 'han', text: '到' },
    { kind: 'tcy', text: '1' }
  ])
  expect(spineRuns('深入理解 TypeScript')).toEqual([
    { kind: 'han', text: '深入理解' },
    { kind: 'latin', text: 'TypeScript' }
  ])
  // 问号、叹号居中占一格；罗马数字跟前后西文一起侧转
  expect(spineRuns('结构是什么？')).toEqual([
    { kind: 'han', text: '结构是什么' },
    { kind: 'tcy', text: '?' }
  ])
  expect(spineRuns('克苏鲁神话I-Ⅲ')).toEqual([
    { kind: 'han', text: '克苏鲁神话' },
    { kind: 'latin', text: 'I-III' }
  ])
  // 逗号的竖排字形由字体负责（在格子右上角），不改
  expect(spineRuns('约翰·Z.森梅兹')).toEqual([
    { kind: 'han', text: '约翰·' },
    { kind: 'tcy', text: 'Z' },
    { kind: 'han', text: '·森梅兹' }
  ])
  expect(spineRuns('J.E.戈登')).toEqual([
    { kind: 'tcy', text: 'J' },
    { kind: 'han', text: '·' },
    { kind: 'tcy', text: 'E' },
    { kind: 'han', text: '·戈登' }
  ])
  expect(spineRuns('Eric S. Raymond')).toEqual([{ kind: 'latin', text: 'Eric S. Raymond' }])
  expect(spineRuns('读，写，拥有')).toEqual([{ kind: 'han', text: '读，写，拥有' }])
  // 间隔号跟着汉字走，不切出西文段
  expect(spineRuns('安德鲁·陈')).toEqual([{ kind: 'han', text: '安德鲁·陈' }])
  expect(spineRuns('  ')).toEqual([])
})

test('spineType keeps short titles at full size and shrinks long ones to fit', () => {
  expect(spineType('创新者', '沃尔特·艾萨克森', 164).titleSize).toBe(12)
  expect(spineType('从0到1', '', 164)).toEqual({ titleSize: 12, authorSize: 8, authorColumns: [] })
  const long = spineType('阿瑟·克拉克科幻短篇全集', '阿瑟·克拉克', 164)

  expect(long.titleSize).toBeGreaterThanOrEqual(9)
  // 书名长，作者让出空间排两列
  expect(long.authorColumns).toEqual(['阿瑟·', '克拉克'])
})

test('spineType splits long author names into two balanced columns', () => {
  expect(spineType('这就是ChatGPT', '斯蒂芬·沃尔弗拉姆', 164).authorColumns).toEqual(['斯蒂芬·', '沃尔弗拉姆'])
  expect(spineType('黑天鹅', '纳西姆·尼古拉斯·塔勒布', 164).authorColumns).toEqual(['纳西姆·', '尼古拉斯·塔勒布'])
  expect(spineType('大教堂与集市', 'Eric S. Raymond', 164).authorColumns).toEqual(['Eric S.', 'Raymond'])
  // 短名字一列
  expect(spineType('结构是什么？', 'J.E.戈登', 164).authorColumns).toEqual(['J.E.戈登'])
  expect(spineType('从0到1', '彼得·蒂尔', 164).authorColumns).toEqual(['彼得·蒂尔'])
})

test('spineWidth is stable per book and varies across books', () => {
  const widths = Array.from({ length: 40 }, (_, index) => spineWidth(`weread-${index}`))

  expect(spineWidth('weread-7')).toBe(widths[7])
  expect(new Set(widths).size).toBeGreaterThan(2)
  expect(Math.min(...widths)).toBeGreaterThanOrEqual(24)
})

test('spinePalette reads the left edge of the cover and picks a readable ink', () => {
  const { width, height, channels } = SPINE_SAMPLE

  // 左缘三列是 edge 色，其余是 body 色
  const cover = (edge, body) =>
    Uint8Array.from({ length: width * height * channels }, (_, index) => {
      const column = Math.floor(index / channels) % width

      return (column < 3 ? edge : body)[index % channels]
    })

  expect(spinePalette(cover([20, 40, 160], [255, 255, 255]))).toEqual({ color: '#1428a0', ink: '#f7f4ed' })
  expect(spinePalette(cover([250, 248, 240], [0, 0, 0]))).toEqual({ color: '#faf8f0', ink: '#1c1b19' })
  expect(spinePalette(new Uint8Array(10))).toBeNull()
})
