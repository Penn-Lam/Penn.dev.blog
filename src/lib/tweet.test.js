import { expect, test } from 'bun:test'

import { parseTweetOembed } from '@/lib/tweet'

test('turns an oEmbed response into plain text without markup or trailing media links', () => {
  const preview = parseTweetOembed({
    url: 'https://x.com/karpathy/status/1',
    author_name: 'Andrej Karpathy',
    author_url: 'https://x.com/karpathy',
    html: '<blockquote class="twitter-tweet"><p lang="en" dir="ltr">+1 for &quot;context&quot; -&gt; you&#39;d see <a href="https://t.co/a1">https://t.co/a1</a><br><br>Second &amp; last <a href="https://t.co/b2">https://t.co/b2</a> <a href="https://t.co/c3">pic.twitter.com/c3</a></p>&mdash; Andrej Karpathy (@karpathy) <a href="https://x.com/karpathy/status/1?ref_src=x">June 25, 2025</a></blockquote>\n\n'
  })

  expect(preview).toEqual({
    author: 'Andrej Karpathy',
    handle: 'karpathy',
    text: '+1 for "context" -> you\'d see https://t.co/a1\n\nSecond & last',
    date: 'June 25, 2025',
    url: 'https://x.com/karpathy/status/1'
  })
})
