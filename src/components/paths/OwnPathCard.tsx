import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import data from '@/content/reading-paths.json'
import type { OwnStop } from './own-path'
import { fillWords } from './paths-math'

interface OwnPathCardProps {
  locale: 'en' | 'vi'
  stops: readonly OwnStop[]
  /** Place of the open article on the path. */
  at: number
}

/** The next stop of the reader's own path. It takes the place of the path of the site. */
export default function OwnPathCard({ locale, stops, at }: Readonly<OwnPathCardProps>) {
  const { next: ahead, done, position, ownWords } = data.copy[locale]
  const next = stops[at + 1]
  return (
    <nav className="blog-series-nav blog-series-nav--path blog-series-nav--own" aria-label={ownWords.name}>
      <IntentPrefetchLink href={next?.href ?? '/paths#own'} className="blog-series-nav__link" data-related-link="own_next">
        <span className="blog-series-nav__dir">{next ? ahead : done} →</span>
        <span className="blog-series-nav__title">{next?.title ?? ownWords.back}</span>
      </IntentPrefetchLink>
      <IntentPrefetchLink href="/paths#own" className="blog-series-nav__path" data-related-link="own">
        {fillWords(position, { part: at + 1, total: stops.length })}: {ownWords.name}
      </IntentPrefetchLink>
    </nav>
  )
}
