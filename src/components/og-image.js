/**
 * [INPUT]: 只吃 props；图片是调用方传入的 data URI，字体由 lib/fonts.js 的 getOgFonts 注册
 * [OUTPUT]: 导出 OpenGraphImage（栏目页和文章页的 OG 画面，1200×630）
 * [POS]: OG 图的唯一版式。lib/og.js 负责读素材并交给 next/og 渲染。首页 OG 图是预渲染的 PNG，不走这里。
 *        版式规则“字中间夹一样东西”：栏目页是 唱片（或卡带）+ 斜体栏目名；
 *        文章页里唱片顶替标题的第一个标点，标题没有标点时唱片排在末尾。
 *        Satori 只支持 flex 布局，所以标题被拆成一个个 flex 子项来换行，唱片是其中一项。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
const FONT = { serif: 'Instrument Serif', title: 'FZ YaSong', mono: 'Paper Mono' }

const INK = '#151515'

const PAPER = '#f1eee7'

const MARGIN = 72

const TITLE_WIDTH = 1200 - MARGIN * 2

const RECORD_ADVANCE = 1.9

const MIN_ONE_LINE_SIZE = 60

// 唱片能顶替的标点。只认标题中间的那一个，句末标点保留。
const BREAK_MARK = /——|[，,：:、；;—–|｜]/

const CLOSING = '，。？！、；：）》」』”’,.?!:;)'

const OPENING = '（《「『“‘('

// 全角字算 1，半角字算 0.5，用来挑字号和判断一行放不放得下。
const visualLength = (text) => [...text].reduce((sum, char) => sum + (char.charCodeAt(0) > 0xff ? 1 : 0.5), 0)

const titleSize = (length) => (length <= 5 ? 150 : length <= 8 ? 104 : length <= 24 ? 76 : length <= 36 ? 64 : 52)

// 拆成换行单位：英文单词和数字整块不拆，中文一字一块；收尾标点粘在前一块，开头标点粘在后一块。
const tokenize = (text) => {
  const tokens = []
  let prefix = ''

  for (const raw of text.match(/[A-Za-z0-9][A-Za-z0-9'’.+#-]*|\s+|./gu) || []) {
    const last = tokens[tokens.length - 1]

    if (/^\s+$/.test(raw)) {
      if (last) last.space = true
    } else if (CLOSING.includes(raw) && last && !last.space) {
      last.text += raw
    } else if (OPENING.includes(raw)) {
      prefix += raw
    } else {
      tokens.push({ text: prefix + raw, space: false })
      prefix = ''
    }
  }

  return tokens
}

const splitTitle = (title) => {
  const match = BREAK_MARK.exec(title)
  const usable = match && match.index > 0 && match.index + match[0].length < title.length

  if (!usable) return { head: title.trim(), tail: '' }

  return { head: title.slice(0, match.index).trim(), tail: title.slice(match.index + match[0].length).trim() }
}

// peek 是黑胶露在封套右侧的起点，按封套边长的比例算。
const Record = ({ size, cover, vinyl, peek }) => {
  const disc = size * 0.94
  const label = disc * 0.36
  const discLeft = size * peek
  const discTop = size * 0.03

  return (
    <div style={{ display: 'flex', position: 'relative', flexShrink: 0, width: discLeft + disc, height: size }}>
      <img
        alt=""
        src={vinyl}
        width={disc}
        height={disc}
        style={{
          position: 'absolute',
          left: discLeft,
          top: discTop,
          borderRadius: '50%',
          boxShadow: '0 6px 18px rgba(0, 0, 0, 0.35)'
        }}
      />
      <img
        alt=""
        src={cover}
        width={label}
        height={label}
        style={{
          position: 'absolute',
          left: discLeft + (disc - label) / 2,
          top: discTop + (disc - label) / 2,
          borderRadius: '50%',
          border: '2px solid #0b0b0b'
        }}
      />
      <img
        alt=""
        src={cover}
        width={size}
        height={size}
        style={{ position: 'absolute', left: 0, top: 0, borderRadius: 3, boxShadow: '0 12px 26px rgba(0, 0, 0, 0.32)' }}
      />
    </div>
  )
}

// 返回数组而不是组件：Satori 不接受渲染结果是数组的组件。
const renderWords = (text, fontSize, keyPrefix) =>
  tokenize(text).map((token, index) => (
    <span key={keyPrefix + index} style={{ marginRight: token.space ? fontSize * 0.26 : 0 }}>
      {token.text}
    </span>
  ))

const PostTitle = ({ title, media }) => {
  const { head, tail } = splitTitle(title)
  const length = visualLength(head + tail)
  // 唱片约占 1.9 个字宽。只差一点就能排成一行时，缩小字号排成一行，免得唱片独自掉到下一行。
  const oneLineSize = Math.floor(TITLE_WIDTH / (length + RECORD_ADVANCE))
  const fontSize = oneLineSize >= MIN_ONE_LINE_SIZE ? Math.min(titleSize(length), oneLineSize) : titleSize(length)
  const recordSize = fontSize * 1.12
  // 一行放不下、又有标点可断时，在唱片后面换行。
  const oneLine = (length + RECORD_ADVANCE) * fontSize <= TITLE_WIDTH

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        width: TITLE_WIDTH,
        fontFamily: FONT.title,
        fontSize,
        lineHeight: 1.34
      }}
    >
      {renderWords(head, fontSize, 'head')}
      <div style={{ display: 'flex', marginLeft: fontSize * 0.16, marginRight: fontSize * 0.22 }}>
        <Record size={recordSize} cover={media.cover} vinyl={media.vinyl} peek={0.38} />
      </div>
      {tail && !oneLine ? <div style={{ display: 'flex', width: '100%', height: 0 }} /> : null}
      {renderWords(tail, fontSize, 'tail')}
    </div>
  )
}

const SectionTitle = ({ title, media }) => (
  <div style={{ display: 'flex', alignItems: 'center', fontFamily: FONT.serif, fontSize: 180, letterSpacing: -4 }}>
    {media.cart ? (
      <img alt="" src={media.cart} width={236} height={157} />
    ) : (
      <Record size={236} cover={media.cover} vinyl={media.vinyl} peek={0.59} />
    )}
    <span style={{ marginLeft: 34, fontStyle: 'italic', lineHeight: 1 }}>{title}</span>
  </div>
)

export const OpenGraphImage = ({ variant = 'post', title, path, date, media }) => (
  <div
    style={{
      display: 'flex',
      position: 'relative',
      width: '100%',
      height: '100%',
      alignItems: 'center',
      justifyContent: variant === 'section' ? 'center' : 'flex-start',
      paddingLeft: variant === 'section' ? 0 : MARGIN,
      backgroundColor: PAPER,
      color: INK
    }}
  >
    <div
      style={{
        display: 'flex',
        position: 'absolute',
        left: MARGIN,
        top: 56,
        fontFamily: FONT.mono,
        fontSize: 22,
        color: 'rgba(21, 21, 21, 0.55)'
      }}
    >
      {['pennlam.com' + (path ? `/${path}` : ''), date].filter(Boolean).join(' · ')}
    </div>
    {variant === 'section' ? <SectionTitle title={title} media={media} /> : <PostTitle title={title} media={media} />}
    <div
      style={{ display: 'flex', position: 'absolute', left: MARGIN, bottom: 50, fontFamily: FONT.serif, fontSize: 46 }}
    >
      <span>Penn</span>
      <span style={{ marginLeft: 10, fontStyle: 'italic' }}>Lam</span>
    </div>
  </div>
)
