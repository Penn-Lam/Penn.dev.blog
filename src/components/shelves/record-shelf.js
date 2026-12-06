import { Turntable } from '@/components/vinyl-player/turntable'
import { TurntableProvider } from '@/components/vinyl-player/turntable-context'
import { spineTitle } from '@/lib/book-spine'
import { hashString } from '@/lib/utils'

import { RECORD, RECORD_COMPACT, shapeVars, slotWidth } from './book-pose'
import { SpineText } from './bookshelf'
import { BookshelfRows } from './bookshelf-rows'
import { RecordDisc } from './record-disc'
import { ShelfImage } from './shelf-image'
import { ShelfLink } from './shelf-link'
import styles from './shelves.module.css'

/**
 * [INPUT]: 依赖 @/components/vinyl-player 的 Turntable 与 TurntableProvider；依赖 ./bookshelf-rows 的 BookshelfRows（ul 外壳，驱动姿态）；依赖 ./book-pose 的 RECORD、RECORD_COMPACT 尺寸、shapeVars、slotWidth；
 *          依赖 ./bookshelf 的 SpineText；依赖 @/lib/book-spine 的 spineTitle；依赖 ./record-disc 的 RecordDisc；依赖 ./shelf-image、./shelf-link；依赖 @/lib/utils 的 hashString；接收陈列条目数组（带 spine 颜色）
 * [OUTPUT]: 对外提供 RecordShelf 组件
 * [POS]: components/shelves 的黑胶柜，/bookmarks/music 用它。唱机摆在柜子上方；柜子里的唱片和书架上的书是同一种摆法：
 *        侧脊朝外排在隔板上。进页面时每层默认展开最后一张；点一条侧脊，那张转出封面，同一层原来朝外的那张转回侧脊。姿态由 BookshelfRows 驱动。
 *        只有正面朝外的那张露出黑胶：黑胶从封套右侧露出一截，悬停时多滑出一截并转动，有音源的可以拖到唱机上播放。封套正面是外链。
 *        封套侧脊很薄（9 到 12 像素），只印一行 7px 的歌名，不印歌手；纸纹用 spine-texture.js 的 sleeve（覆膜卡纸，带横向折痕）；颜色来自条目的 spine 字段，取不到时用按 id 算出的颜色。
 *        窄屏上封套缩小（RECORD_COMPACT），由 BookshelfRows 切换；歌名超出侧脊的部分被裁掉。
 *        黑胶不放进转动的立体里，放在占位（li）下：立体带 3D 变换，黑胶要平着飞到唱机上。没有封面的条目渲染成一张印着标题的素色封套。
 *        柜子下方是音乐审美短笺，其下保留唱机原稿的 CC BY 4.0 署名（Lotta Anidi）。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const SHELF_STYLE = shapeVars(RECORD)

// 机身和唱臂的出处。CC BY 4.0 要求署名并注明做过修改，所以页面上要留这一行
const TURNTABLE_CREDIT = {
  author: 'Lotta Anidi',
  source: 'https://www.figma.com/community/file/1650279101562799100/vinyl-player-component',
  license: 'https://creativecommons.org/licenses/by/4.0/'
}

const CREDIT_LINK_CLASS =
  'rounded-xs underline decoration-current/35 underline-offset-2 outline-none transition-colors duration-150 ease-out hover:text-text-secondary focus-visible:ring-2 focus-visible:ring-border-focus-ring'

// 封套侧脊比书脊薄得多：真唱片的侧脊只有几毫米。再薄就印不下字，所以取能排一行 7px 小字的宽度
const SPINE_WIDTHS = [9, 10, 11, 12]

const SPINE_TITLE_SIZE = 7

// 纸纹图边长 256：偏移在这个范围内取，每条侧脊落在纸纹的不同位置且不露接缝
const TEXTURE_SHIFT = { x: 230, y: 100 }

const HAN_PATTERN = /\p{Script=Han}/u

const plainPalette = (hue) => ({ color: `hsl(${hue} 30% 86%)`, ink: `hsl(${hue} 35% 24%)` })

export function RecordShelf({ items }) {
  // 交给唱机和黑胶的只有它们用得到的四项
  const records = items.map((item) => ({ id: item.id, title: item.title, cover: item.cover, audio: item.audio }))
  const spines = items.map((item) => ({ id: item.id, spine: SPINE_WIDTHS[hashString(item.id) % SPINE_WIDTHS.length] }))

  return (
    <TurntableProvider records={records}>
      <div className={styles.cabinetTop}>
        <Turntable />
      </div>
      <div className={styles.cabinet} data-wood>
        <BookshelfRows
          books={spines}
          shape={RECORD}
          compactShape={RECORD_COMPACT}
          texture="sleeve"
          grain="row"
          opensOnLoad="last"
          className={styles.crate}
          style={SHELF_STYLE}
        >
          {items.map((item, index) => {
            const { spine } = spines[index]
            const seed = hashString(item.id)
            const hue = seed % 360
            const palette = item.spine ?? plainPalette(hue)
            const label = item.subtitle ? `${item.title}, ${item.subtitle}` : item.title
            const title = spineTitle(item.title)

            return (
              <li
                key={item.id}
                className={styles.bookFrame}
                style={{
                  width: slotWidth(spine, RECORD),
                  '--spine-color': palette.color,
                  '--spine-ink': palette.ink,
                  '--spine-texture-x': `${-(seed % TEXTURE_SHIFT.x)}px`,
                  '--spine-texture-y': `${-((seed >> 8) % TEXTURE_SHIFT.y)}px`
                }}
              >
                <RecordDisc record={records[index]} />
                <span className={styles.bookShadow} aria-hidden />
                <span className={styles.bookLift}>
                  <span className={styles.bookInner} data-book-inner>
                    <ShelfLink
                      item={item}
                      className={`${styles.bookFace} ${styles.sleeve}`}
                      style={{ transform: `translateZ(${spine}px)` }}
                      tabIndex={-1}
                      data-book-face
                    >
                      <ShelfImage
                        src={item.cover}
                        className={styles.sleeveArt}
                        fallback={
                          <span className={styles.plainSleeve} style={{ '--sleeve-hue': hue }}>
                            {item.title}
                          </span>
                        }
                      />
                    </ShelfLink>
                    <button
                      type="button"
                      className={styles.bookSpine}
                      style={{ width: spine, '--spine-title-size': `${SPINE_TITLE_SIZE}px` }}
                      aria-label={label}
                      aria-pressed={false}
                      tabIndex={index === 0 ? 0 : -1}
                      data-book-spine
                      lang={HAN_PATTERN.test(item.title) ? 'zh' : undefined}
                    >
                      <SpineText className={styles.spineTitle} columns={[title]} />
                    </button>
                  </span>
                </span>
              </li>
            )
          })}
        </BookshelfRows>
      </div>
      <footer className="mt-10 max-w-[42ch]">
        <div className="text-body-regular text-text-secondary flex flex-col gap-4 leading-[1.75]">
          <p className="mb-0 text-pretty">
            Lexie Liu, MJ, Joji,
            <br />
            Leah Dou, GorDoN, No Party for Cao Dong.
          </p>
          <p className="mb-0 text-pretty">
            Alternative R&amp;B is home:
            <br />
            lush atmosphere, private feeling,
            <br />
            delicate vocals, electronic textures,
            <br />
            where R&amp;B, soul, hip-hop, and indie blur.
          </p>
          <p className="mb-0 text-pretty">
            A few free tracks, picked for you here.
            <br />
            Hope one of them stays with you.
          </p>
        </div>
        <p className="border-separator-border text-caption-1-regular text-text-tertiary mt-7 mb-0 border-t pt-4 text-pretty">
          Turntable design by{' '}
          <a href={TURNTABLE_CREDIT.source} target="_blank" rel="noopener noreferrer" className={CREDIT_LINK_CLASS}>
            {TURNTABLE_CREDIT.author}
          </a>
          , adapted,{' '}
          <a href={TURNTABLE_CREDIT.license} target="_blank" rel="noopener noreferrer" className={CREDIT_LINK_CLASS}>
            CC BY 4.0
          </a>
        </p>
      </footer>
    </TurntableProvider>
  )
}
