'use client'

import { useEffect } from 'react'
import { track } from '@/lib/analytics'
import { formatCount } from '@/lib/firebase/postStats'
import type { MostReadItem } from './most-read'
import './most-read.css'

// The ranked list itself. Lazy, with its words, so pages carry none of it until it is shown.

const WORDS: Record<string, { heading: string; reads: string; minutes: string }> = {
  en: { heading: 'Most read', reads: '{count} reads', minutes: '{minutes} min' },
  vi: { heading: 'Được đọc nhiều', reads: '{count} lượt đọc', minutes: '{minutes} phút' },
}

/** Below this, a view count says more about the site's age than about the piece; the cards use the same bar. */
const SHOW_VIEWS_FROM = 100

interface MostReadListProps {
  kind: 'blog' | 'notes'
  locale: string
  items: MostReadItem[]
}

export default function MostReadList({ kind, locale, items }: Readonly<MostReadListProps>) {
  const words = WORDS[locale] ?? WORDS['en']!
  const headingId = `most-read-${kind}`
  // One unit for the whole column: counts only when every row has earned one, otherwise reading time.
  const showViews = items.every((item) => item.views >= SHOW_VIEWS_FROM)

  useEffect(() => {
    track('most_read_shown', { content_surface: kind, items: items.length })
  }, [kind, items.length])

  return (
    <section className="blog-home__section most-read" aria-labelledby={headingId}>
      <h2 id={headingId} className="blog-home__section-title">
        {words.heading}
      </h2>
      <ol className="most-read__list">
        {items.map((item, index) => (
          <li key={item.href} className="most-read__item">
            <span className="most-read__rank" aria-hidden="true">
              {index + 1}
            </span>
            <a
              className="most-read__link"
              href={item.href}
              onClick={() => track('most_read_click', { content_surface: kind, rank: index + 1 })}
            >
              {item.title}
            </a>
            <span className="most-read__meta">
              {showViews
                ? words.reads.replace('{count}', formatCount(item.views))
                : words.minutes.replace('{minutes}', String(item.minutes))}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
