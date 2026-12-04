/**
 * [INPUT]: 接收 coverUrl（片芯上印的封面图地址，可空）；依赖 ./vinyl-record.module.css
 * [OUTPUT]: 对外提供 VinylRecord 纯展示组件
 * [POS]: vinyl-player 里唯一的唱片画法：黑胶盘面、几圈曲目间隔、两道反光、片芯和中心孔。
 *        黑胶柜封套里的黑胶（shelves/record-disc.js）和唱机转盘上的唱片（turntable.js）都用它，所以一张唱片从封套飞到转盘上，样子不变。
 *        它只管长相。尺寸由调用方的 --vinyl-size 决定；转不转由调用方在外层做，这里没有动画。
 *        有封面时片芯印封面；没有封面或封面取不到时，片芯是红色。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { memo } from 'react'

import styles from './vinyl-record.module.css'

export const VinylRecord = memo(({ coverUrl }) => (
  <span className={styles.record}>
    <span className={styles.label} style={coverUrl ? { '--cover': `url("${coverUrl}")` } : undefined} />
  </span>
))

VinylRecord.displayName = 'VinylRecord'
