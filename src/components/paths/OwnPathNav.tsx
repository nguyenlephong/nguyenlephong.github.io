'use client'

import { useEffect, useState } from 'react'
import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import { loadOwnPath, type OwnStop } from './own-path'
import { fillWords } from './paths-math'

interface OwnPathNavProps {
  slug: string
  locale: string
  /** The page of paths, without the language. */
  home: string
  words: { next: string; done: string; name: string; back: string; position: string }
}

/** For an article on the path a reader has put together: its next stop. It takes the place of the path of the site. */
export default function OwnPathNav({ slug, locale, home, words }: Readonly<OwnPathNavProps>) {
  const [stops, setStops] = useState<OwnStop[]>([])

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setStops(loadOwnPath(locale)))
    return () => window.cancelAnimationFrame(frame)
  }, [locale])

  const at = stops.findIndex((stop) => stop.slug === slug)
  if (at < 0) return null
  const next = stops[at + 1]
  return (
    <nav className="blog-series-nav blog-series-nav--path blog-series-nav--own" aria-label={words.name}>
      <IntentPrefetchLink href={next?.href ?? `${home}#own`} className="blog-series-nav__link" data-related-link="own_next">
        <span className="blog-series-nav__dir">{next ? words.next : words.done} →</span>
        <span className="blog-series-nav__title">{next?.title ?? words.back}</span>
      </IntentPrefetchLink>
      <IntentPrefetchLink href={`${home}#own`} className="blog-series-nav__path" data-related-link="own">
        {fillWords(words.position, { part: at + 1, total: stops.length })}: {words.name}
      </IntentPrefetchLink>
    </nav>
  )
}
