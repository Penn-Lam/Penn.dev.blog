import { spineAuthor, spineRuns, spineTitle, spineType, spineWidth } from '@/lib/book-spine'
import { hashString } from '@/lib/utils'

import { BOOK, slotWidth } from './book-pose'
import { BookshelfRows } from './bookshelf-rows'
import { ShelfImage } from './shelf-image'
import { ShelfLink } from './shelf-link'
import styles from './shelves.module.css'

/**
 * [INPUT]: 依赖 ./bookshelf-rows 的 BookshelfRows（ul 外壳，驱动姿态）；依赖 ./book-pose 的 BOOK 尺寸、slotWidth；依赖 @/lib/book-spine 的 spineTitle、spineAuthor、spineRuns、spineType、spineWidth；
 *          依赖 ./shelf-image 的 ShelfImage、./shelf-link 的 ShelfLink；依赖 @/lib/utils 的 hashString；接收陈列条目数组（带 spine 颜色）
 * [OUTPUT]: 对外提供 Bookshelf 组件；SpineText（书脊上的一段竖排字，黑胶柜的侧脊也用它）
 * [POS]: components/shelves 的书架，/bookmarks/books 用它。书脊朝外排在层板上，每层有一本封面朝外。
 *        这里只出静态结构：每本书一个书脊宽的占位，里面是一个立体，书脊面是按钮（选这本书），封面面是去阅读页的链接。
 *        书脊上的字和宽度来自 lib/book-spine.js；颜色来自条目的 spine 字段，取不到时用按 id 算出的布面颜色。
 *        书脊按中文书的上下分区排：汉字直立、用中文衬线（--font-serif）；西文整词侧转、用界面字体（--font-sans）；
 *        两位以内的西文和数字纵中横。spineType 算书名字号和作者分列，书名和作者全名都印全；分列在这里按算好的结果渲染，不靠浏览器折行。
 *        书名含汉字的书脊另带 lang="zh"，读屏按中文读，浏览器按中文选标点字形。
 *        没有封面的书，封面渲染成印着书名的布面精装。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const SHELF_STYLE = {
  '--book-h': `${BOOK.height}px`,
  '--cover-w': `${BOOK.coverWidth}px`,
  '--open-reserve': `${BOOK.openReserve}px`
}

// 含汉字的书脊标成中文：读屏按中文读；字体由 SpineText 按段指定，不靠 :lang(zh) 规则
const HAN_PATTERN = /\p{Script=Han}/u

// 书脊上的一行竖排字：每段一个 span，样式按段类别给字体和朝向
const RUN_CLASS = { han: styles.spineHan, latin: styles.spineLatin, tcy: styles.spineTcy }

// 书脊上能排字的高度：书高减去按钮上下内边距（10px × 2）和书名、作者之间的间距（6px），和 .bookSpine 的样式对应
const SPINE_TEXT_HEIGHT = BOOK.height - 26

function SpineRuns({ text }) {
  return spineRuns(text).map((run, index) => (
    <span key={index} className={RUN_CLASS[run.kind]}>
      {run.text}
    </span>
  ))
}

// 书脊上的一段竖排字：每列一个块（竖排里块就是列，从右往左排），列里每段一个 span
export function SpineText({ className, columns }) {
  return (
    <span className={className}>
      {columns.map((column, index) => (
        <span key={index} className={styles.spineColumn}>
          <SpineRuns text={column} />
        </span>
      ))}
    </span>
  )
}

// 纸纹图边长 256，书脊最宽 34、高 190：偏移在这个范围内取，每条书脊落在纸纹的不同位置且不露接缝
const TEXTURE_SHIFT = { x: 220, y: 64 }

const clothPalette = (hue) => ({ color: `hsl(${hue} 28% 34%)`, ink: `hsl(${hue} 40% 92%)` })

export function Bookshelf({ items }) {
  const books = items.map((item) => ({ id: item.id, spine: spineWidth(item.id) }))

  return (
    <BookshelfRows books={books} style={SHELF_STYLE}>
      {items.map((item, index) => {
        const { spine } = books[index]
        const clothHue = hashString(item.id) % 360
        const palette = item.spine ?? clothPalette(clothHue)
        const seed = hashString(item.id)
        const label = item.subtitle ? `${item.title}, ${item.subtitle}` : item.title
        const title = spineTitle(item.title)
        const author = spineAuthor(item.subtitle)
        const type = spineType(title, author, SPINE_TEXT_HEIGHT)

        return (
          <li
            key={item.id}
            className={styles.bookFrame}
            style={{
              width: slotWidth(spine),
              '--spine-color': palette.color,
              '--spine-ink': palette.ink,
              '--spine-texture-x': `${-(seed % TEXTURE_SHIFT.x)}px`,
              '--spine-texture-y': `${-((seed >> 8) % TEXTURE_SHIFT.y)}px`
            }}
          >
            <span className={styles.bookShadow} aria-hidden />
            <span className={styles.bookLift}>
              <span className={styles.bookInner} data-book-inner>
                <ShelfLink
                  item={item}
                  className={styles.bookFace}
                  style={{ transform: `translateZ(${spine}px)` }}
                  tabIndex={-1}
                  data-book-face
                >
                  <ShelfImage
                    src={item.cover}
                    fallbackSrc={item.fallbackCover}
                    className={styles.bookCover}
                    fallback={
                      <span className={styles.clothCover} style={{ '--cloth-hue': clothHue }}>
                        <b>{item.title}</b>
                        {item.subtitle && <i>{item.subtitle}</i>}
                      </span>
                    }
                  />
                </ShelfLink>
                <button
                  type="button"
                  className={styles.bookSpine}
                  style={{
                    width: spine,
                    '--spine-title-size': `${type.titleSize}px`,
                    '--spine-author-size': `${type.authorSize}px`
                  }}
                  aria-label={label}
                  aria-pressed={false}
                  tabIndex={index === 0 ? 0 : -1}
                  data-book-spine
                  lang={HAN_PATTERN.test(item.title) ? 'zh' : undefined}
                >
                  <SpineText className={styles.spineTitle} columns={[title]} />
                  <SpineText className={styles.spineAuthor} columns={type.authorColumns} />
                </button>
              </span>
            </span>
          </li>
        )
      })}
    </BookshelfRows>
  )
}
