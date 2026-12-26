/**
 * [INPUT]: 依赖 X 官方公开的 oEmbed 接口 publish.x.com/oembed（不用登录、不用 key）
 * [OUTPUT]: 对外提供 getTweetPreview（按推文 id 取作者、正文、日期、链接）、parseTweetOembed（把 oEmbed 响应转成纯文本字段）
 * [POS]: lib/ 的推文文字来源，只在服务端调用。结果交给 components/tweet-card 当文字卡片；图片、视频和点赞数由 X 官方组件显示。
 *        2026-12 起 X 的 syndication 接口对普通请求返回 403，react-tweet 因此失效，已移除。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', mdash: '—' }

const decodeEntities = (text) =>
  text.replace(/&(?:#(\d+)|(\w+));/g, (match, code, name) =>
    code ? String.fromCodePoint(Number(code)) : (ENTITIES[name] ?? match)
  )

/**
 * oEmbed 只给 HTML。这里只取纯文本，不把 X 返回的标签放进页面。
 */
export function parseTweetOembed({ html, author_name: author, author_url: authorUrl, url }) {
  const body = html.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? ''
  const date = html.match(/>([^<]+)<\/a>\s*<\/blockquote>/)?.[1]

  const text = decodeEntities(body.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, ''))
    // 末尾的 t.co / pic.twitter.com 短链指向推文自带的图片或引用，卡片本身已经链接到原文
    .replace(/(?:\s*(?:https:\/\/t\.co|pic\.twitter\.com)\/\w+)+\s*$/, '')
    .trim()

  return { author, handle: authorUrl?.split('/').pop(), text, date, url }
}

export async function getTweetPreview(id) {
  try {
    const postUrl = encodeURIComponent(`https://x.com/i/status/${id}`)

    const response = await fetch(`https://publish.x.com/oembed?url=${postUrl}&omit_script=1&dnt=true`, {
      cache: 'force-cache',
      signal: AbortSignal.timeout(5000)
    })

    if (!response.ok) throw new Error(`oEmbed responded with ${response.status}`)

    return parseTweetOembed(await response.json())
  } catch (error) {
    console.error(`Failed to load the text of tweet ${id}`, error)

    return null
  }
}
