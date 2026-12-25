import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import OwnPathNav from '@/components/paths/OwnPathNav'
import { fillWords } from '@/components/paths/paths-math'
import { listReadingPaths, readingPathCopy, READING_PATHS_PATH } from '@/lib/content/reading-paths'
import { isContentHubLocale } from '@/lib/content/route-contract'

/**
 * For an article on a reading path: the next stop and why to read it, then which path this is.
 * An article on several paths shows the first one that still goes on, so readers get one clear next step.
 * A path of the reader's own comes first: only their browser knows it, and it hides the one of the site.
 */
export default function ArticlePathNav({ slug, locale }: Readonly<{ slug: string; locale: string }>) {
  if (!isContentHubLocale(locale)) return null
  const copy = readingPathCopy(locale)
  const places = listReadingPaths(locale).flatMap(({ id, situation, stops }) => {
    const index = stops.findIndex((stop) => stop.slug === slug)
    return index < 0 ? [] : [{ id, situation, part: index + 1, total: stops.length, next: stops[index + 1] }]
  })
  const place = places.find(({ next }) => next) ?? places[0]
  const own = (
    <OwnPathNav
      slug={slug}
      locale={locale}
      home={READING_PATHS_PATH}
      words={{ next: copy.next, done: copy.done, name: copy.ownWords.name, back: copy.ownWords.back, position: copy.position }}
    />
  )
  if (!place) return own

  const { id, situation, part, total, next } = place
  const sentence = `${copy.subject} ${situation}`
  return (
    <>
      {own}
      <nav className="blog-series-nav blog-series-nav--path" aria-label={sentence}>
        <IntentPrefetchLink
          href={next?.href ?? READING_PATHS_PATH}
          className="blog-series-nav__link"
          data-related-link="path_next"
        >
          <span className="blog-series-nav__dir">{next ? copy.next : copy.done} →</span>
          <span className="blog-series-nav__title">{next?.title ?? copy.others}</span>
          {next && <span className="blog-series-nav__reason">{next.reason}</span>}
        </IntentPrefetchLink>
        <IntentPrefetchLink
          href={`${READING_PATHS_PATH}#${id}`}
          className="blog-series-nav__path"
          data-related-link="path"
        >
          {fillWords(copy.position, { part, total })}: {sentence}
        </IntentPrefetchLink>
      </nav>
    </>
  )
}
