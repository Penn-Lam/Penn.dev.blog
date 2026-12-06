/**
 * [INPUT]: 依赖 scripts/og/home-scene.html 的 window.render(t)；playwright（仓库没有这个依赖，用 PLAYWRIGHT_PATH 指向它的 node_modules）；系统 ffmpeg
 * [OUTPUT]: 写出 src/assets/og/home.png（第 0 帧，首页 og:image）和 public/og/home.mp4（16 秒无声 H.264，首页 og:video）
 * [POS]: 首页 OG 图的导出脚本。图和视频来自同一次截帧，所以视频第一帧就是静态图。改了 home-scene.html 就重跑。
 *        用法：PLAYWRIGHT_PATH=<含 playwright 的 node_modules> node scripts/og/render-home.mjs
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const FPS = 30

const SIZE = { width: 1200, height: 630 }

const here = dirname(fileURLToPath(import.meta.url))

const root = resolve(here, '../..')

const require = createRequire(join(process.env.PLAYWRIGHT_PATH || join(root, 'node_modules'), '/'))

const { chromium } = require('playwright')

const frames = mkdtempSync(join(tmpdir(), 'home-og-'))

const browser = await chromium.launch()

try {
  const page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1 })

  await page.goto(`file://${join(here, 'home-scene.html')}`)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForLoadState('networkidle')

  const loop = await page.evaluate(() => window.LOOP)
  const total = Math.round((loop / 1000) * FPS)

  for (let index = 0; index < total; index++) {
    await page.evaluate((t) => window.render(t), (index * loop) / total)
    await page.screenshot({ path: join(frames, `${String(index).padStart(4, '0')}.png`) })
  }

  mkdirSync(join(root, 'public/og'), { recursive: true })
  copyFileSync(join(frames, '0000.png'), join(root, 'src/assets/og/home.png'))
  // yuv420p + faststart：聊天应用内嵌播放器要求的最保守组合；不带音轨。
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-framerate',
    String(FPS),
    '-i',
    join(frames, '%04d.png'),
    '-c:v',
    'libx264',
    '-profile:v',
    'high',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '27',
    '-preset',
    'veryslow',
    '-movflags',
    '+faststart',
    '-an',
    join(root, 'public/og/home.mp4')
  ])
  console.log(`wrote src/assets/og/home.png and public/og/home.mp4 (${total} frames)`)
} finally {
  await browser.close()
  rmSync(frames, { recursive: true, force: true })
}
