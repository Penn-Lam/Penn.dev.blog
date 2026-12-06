import Link from 'next/link'
import { Suspense } from 'react'

import { homeOpenGraph } from '@/app/shared-metadata'
import { ClientOnly } from '@/components/client-only'
import { FloatingHeader } from '@/components/floating-header'
import { PageTitle } from '@/components/page-title'
import { PenflowSignature } from '@/components/penflow-signature'
import { SceneWindow } from '@/components/scene/scene-window'
import { ScreenLoadingSpinner } from '@/components/screen-loading-spinner'
import { ScrollArea } from '@/components/scroll-area'
import { WritingList } from '@/components/writing-list'
import { HOME_CONTENT, PROFILE_URLS, SITE_URL } from '@/data/site-content'
import { getAllPosts } from '@/lib/contentful'
import { getItemsByYear, getSortedPosts } from '@/lib/utils'

export const metadata = { openGraph: homeOpenGraph }

async function fetchData() {
  const allPosts = await getAllPosts()
  const sortedPosts = getSortedPosts(allPosts)
  const items = getItemsByYear(sortedPosts)

  return { items }
}

export default async function Home() {
  const { items } = await fetchData()

  const personJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${SITE_URL}/#penn-lam`,
    name: 'Penn Lam',
    alternateName: '林芃芃',
    url: SITE_URL,
    image: `${SITE_URL}/assets/me.avif`,
    jobTitle: 'Product, Design & Growth Engineer',
    description:
      'Beijing-based builder focused on product, design, and growth engineering, crafting interesting software for humans.',
    sameAs: PROFILE_URLS
  }

  return (
    <ScrollArea useScrollAreaId>
      <FloatingHeader scrollTitle="Penn" />
      <div className="content-wrapper">
        <div className="content">
          <PageTitle title={HOME_CONTENT.title} className="sr-only" />
          <div className="flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between md:gap-8">
            <div aria-hidden="true" className="flex max-w-[46ch] min-w-0 flex-1 flex-col gap-3">
              <p className="text-text-primary mb-0 leading-[1.7] font-medium text-balance">
                Hi, I’m Penn Lam (林芃芃).
              </p>
              <p className="text-text-secondary mb-0 leading-[1.75] text-pretty">
                Living in Beijing, spending my days on product, design, and growth engineering. Good coffee and popping
                keep the rhythm.
              </p>
              <p className="text-text-secondary mb-0 leading-[1.75] text-pretty">
                I want to build interesting things for humans. Software with warmth, quiet craft, and a little light
                left on inside.
              </p>
            </div>
            <SceneWindow className="shrink-0 self-center md:self-auto" />
          </div>
          <div className="sr-only">
            {HOME_CONTENT.introduction.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <Link
            href="/writing"
            className="text-text-primary inline-flex underline-offset-4 transition-colors hover:underline"
          >
            <h2 className="font-display mt-8 mb-4 font-normal tracking-normal">Writing</h2>
          </Link>
          <Suspense fallback={<ScreenLoadingSpinner />}>
            <WritingList items={items} header="Writing" />
          </Suspense>
          <ClientOnly>
            <PenflowSignature />
          </ClientOnly>
        </div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }} />
    </ScrollArea>
  )
}
