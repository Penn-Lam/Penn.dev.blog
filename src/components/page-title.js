/**
 * [INPUT]: 依赖 @/lib/utils 的 cn；依赖 theme.css 的 --font-display（经 font-display 工具类）
 * [OUTPUT]: 对外提供 PageTitle 组件
 * [POS]: components 的页面标题。Stack、Journey、Books 这类栏目页的标题默认用手写体 font-display；
 *        文章标题是内容不是标签，传 plain 保持界面字体（globals.css 的 h1 样式）。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import { cn } from '@/lib/utils'

// 手写体只有 400：盖掉 globals.css 给 h1 的 font-semibold 和 tracking-tighter，避免合成粗体
const DISPLAY_TITLE = 'font-display font-normal tracking-normal'

export const PageTitle = ({ title, subtitle, className, plain = false, ...rest }) => {
  return (
    <div className={cn('mb-6', className)}>
      <h1 className={cn('text-balance', !plain && DISPLAY_TITLE)} {...rest}>
        {title}
      </h1>
      {subtitle}
    </div>
  )
}
