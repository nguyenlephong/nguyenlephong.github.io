'use client'

import { useEffect, useState } from 'react'
import { whenIdle } from '@/components/motion/loadGsap'
import {
  fetchVersionedSearchIndex,
  isBlogSearchIndex,
  type BlogSearchIndex,
} from '@/lib/content/search-index'
import BlogConstellation from './BlogConstellation'
import type { StarTuple } from './constellationLayout'

type Props = Omit<Parameters<typeof BlogConstellation>[0], 'stars'> & {
  /** The revisioned blog search index the explorer already uses; it carries every article. */
  searchIndexUrl: string
}

// The star map is decorative, so its 200+ stars stay out of the page HTML and RSC payload (performance
// budgets): once the browser is idle it reads the search index and draws. Until then a box of the same
// size holds the space, so nothing below moves.
export default function BlogConstellationLazy({ searchIndexUrl, ...rest }: Readonly<Props>) {
  const [stars, setStars] = useState<StarTuple[] | null>(null)

  useEffect(() => {
    const abort = new AbortController()
    const cancelIdle = whenIdle(() => {
      void fetchVersionedSearchIndex<BlogSearchIndex>(searchIndexUrl, isBlogSearchIndex, abort.signal).then(
        (index) => {
          // No index (offline, stale revision): the box stays empty rather than showing half a map.
          if (!index || abort.signal.aborted) return
          setStars(index.items.map((item) => [item.slug, item.category, item.readingMinutes, item.title] as const))
        },
      )
    })
    return () => {
      cancelIdle()
      abort.abort()
    }
  }, [searchIndexUrl])

  if (!stars) {
    return (
      <div className="blog-constellation" aria-hidden="true">
        <div className="blog-constellation__map" />
      </div>
    )
  }
  return <BlogConstellation stars={stars} {...rest} />
}
