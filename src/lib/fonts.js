/**
 * [INPUT]: 依赖 src/assets/fonts 里的静态 TTF（Satori 不读 WOFF2 和可变字体）
 * [OUTPUT]: 导出 getOgFonts（新版 OG 图的四款字体清单）、getRegularFont / getBoldFont（/visual 的旧版 OG 图在用）
 * [POS]: lib 里 OG 图字体的唯一读取层。字体名在这里定，components/og-image.js 按同名引用。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { readFile } from 'node:fs/promises'

import { cache } from 'react'

const readFont = cache(async (file) => Uint8Array.from(await readFile(`src/assets/fonts/${file}`)).buffer)

export const getRegularFont = () => readFont('iAWriterQuattroSRegular.ttf')

export const getBoldFont = () => readFont('iAWriterQuattroSBold.ttf')

// 字体名与 components/og-image.js 的 FONT 常量一一对应。
// 标题用方正屏显雅宋（中文），栏目名和署名用 Instrument Serif，网址行用 Paper Mono。
export const getOgFonts = cache(async () => {
  const [serif, serifItalic, yasong, mono] = await Promise.all([
    readFont('InstrumentSerif-Regular.ttf'),
    readFont('InstrumentSerif-Italic.ttf'),
    readFont('FZPingXianYaSong-Regular.ttf'),
    readFont('PaperMono-Regular.ttf')
  ])

  return [
    { name: 'Instrument Serif', data: serif, style: 'normal', weight: 400 },
    { name: 'Instrument Serif', data: serifItalic, style: 'italic', weight: 400 },
    { name: 'FZ YaSong', data: yasong, style: 'normal', weight: 400 },
    { name: 'Paper Mono', data: mono, style: 'normal', weight: 400 }
  ]
})
