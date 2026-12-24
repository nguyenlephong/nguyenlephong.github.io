import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import { fillCopy, listReadingPaths, readingPathCopy, READING_PATHS_PATH } from '@/lib/content/reading-paths'
import { isContentHubLocale } from '@/lib/content/route-contract'

/** For an article on a reading path: which stop this is, and the one after it. */
export default function ArticlePathNav({ slug, locale }: Readonly<{ slug: string; locale: string }>) {
  if (!isContentHubLocale(locale)) return null
  const copy = readingPathCopy(locale)

  return listReadingPaths(locale).map(({ id, situation, stops }) => {
    const index = stops.findIndex((stop) => stop.slug === slug)
    if (index < 0) return null
    const next = stops[index + 1]
    const sentence = `${copy.subject} ${situation}`
    return (
      <nav key={id} className="blog-series-nav" aria-label={sentence}>
        <IntentPrefetchLink
          href={`${READING_PATHS_PATH}#${id}`}
          className="blog-series-nav__link"
          data-related-link="path"
          data-related-target-slug={id}
        >
          <span className="blog-series-nav__dir">{fillCopy(copy.position, { part: index + 1, total: stops.length })}</span>
          <span className="blog-series-nav__title">{sentence}</span>
        </IntentPrefetchLink>
        <IntentPrefetchLink
          href={next?.href ?? READING_PATHS_PATH}
          className="blog-series-nav__link blog-series-nav__link--next"
          data-related-link="path_next"
          data-related-target-category={next?.category}
          data-related-target-slug={next?.slug ?? 'paths'}
        >
          <span className="blog-series-nav__dir">{next ? copy.next : copy.done} →</span>
          <span className="blog-series-nav__title">{next?.title ?? copy.others}</span>
        </IntentPrefetchLink>
      </nav>
    )
  })
}
