import type { CSSProperties } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'
import { SITE_URL } from '@/app/seo.config'
import PageTracker from '@/components/analytics/PageTracker'
import NextStop from '@/components/paths/NextStop'
import OwnLine from '@/components/paths/OwnLine'
import OwnPath from '@/components/paths/OwnPath'
import PathActions from '@/components/paths/PathActions'
import StopCard from '@/components/paths/StopCard'
import TimeBudget from '@/components/paths/TimeBudget'
import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import SectionBreadcrumbJsonLd from '@/components/seo/SectionBreadcrumbJsonLd'
import { listPosts } from '@/lib/blog/data'
import { fillCopy, interchanges, listReadingPaths, mapLines, readingPathCopy, READING_PATHS_PATH, type PathStop } from '@/lib/content/reading-paths'
import { CONTENT_HUB_LOCALES, isContentHubLocale } from '@/lib/content/route-contract'
import { globalSearchConfig } from '@/lib/content/global-search.server'
import { listNotes } from '@/lib/notes/data'
import { shareCard } from '@/lib/og/share-card'
import { serializeJsonLd } from '@/lib/seo/json-ld'
import { buildListingMetadata } from '@/lib/seo/listing-metadata'
import { canonicalFor } from '@/lib/seo/locale'
import './paths.css'

type Props = { params: Promise<{ locale: string }> }

export function generateStaticParams() {
  if (process.env.NODE_ENV === 'development') return []
  return CONTENT_HUB_LOCALES.map((locale) => ({ locale }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  if (!isContentHubLocale(locale)) notFound()
  const copy = readingPathCopy(locale)
  return buildListingMetadata({
    locale,
    path: READING_PATHS_PATH,
    locales: CONTENT_HUB_LOCALES,
    title: copy.metaTitle,
    description: copy.metaDescription,
    images: [shareCard(locale, READING_PATHS_PATH, copy.title)],
  })
}

/** From the subject to a line of the map; the box is one row high and the curve reaches out of it. */
function Branch({ row, rows }: Readonly<{ row: number; rows: number }>) {
  return (
    <>
      <svg className="paths__branch paths__branch--wide" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
        <path d={`M0 ${rows / 2 - row}C.55 ${rows / 2 - row} .45 .8 1 .8`} />
      </svg>
      <svg className="paths__branch paths__branch--tall" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
        <path d={`M.1 ${-row - 0.1}V.55Q.1 .8 1 .8`} />
      </svg>
    </>
  )
}

/** Situations a reader may be in, each with a few articles in order. */
export default async function ReadingPathsPage({ params }: Readonly<Props>) {
  const { locale } = await params
  if (!isContentHubLocale(locale)) notFound()
  setRequestLocale(locale)

  const copy = readingPathCopy(locale)
  const paths = listReadingPaths(locale)
  const lines = mapLines(paths)
  const longest = Math.max(...lines.map(({ minutes }) => minutes))
  const changes = interchanges(lines)
  /** The other paths an article is on. */
  const alsoOn = (slug: string, here: string) => {
    const at = changes.find((change) => change.slug === slug)?.at ?? []
    return paths.filter(({ id }) => id !== here && at.some((place) => place.id === id))
  }
  const actions = {
    send: copy.send,
    sent: copy.sent,
    sendFailed: copy.sendFailed,
    daily: copy.daily,
    dailyDone: copy.dailyDone,
    offline: copy.offline,
    offlineWait: copy.offlineWait,
    offlineDone: copy.offlineDone,
    offlineSome: copy.offlineSome,
    offlineNone: copy.offlineNone,
  }
  /** Every path, and the one the reader puts together. */
  const rows = lines.length + 1
  const totalOf = (stops: readonly PathStop[]) =>
    fillCopy(copy.total, { count: stops.length, minutes: stops.reduce((sum, { minutes }) => sum + minutes, 0) })
  const canonical = canonicalFor(locale, READING_PATHS_PATH)
  const pageLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonical}#collection`,
    name: copy.title,
    description: copy.metaDescription,
    url: canonical,
    inLanguage: locale,
    isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}/#website` },
    author: { '@type': 'Person', '@id': `${SITE_URL}/#person` },
    // Each path as an ordered list, so a search engine sees which article comes after which.
    mainEntity: paths.map(({ id, situation, stops }) => ({
      '@type': 'ItemList',
      '@id': `${canonical}#${id}`,
      name: `${copy.subject} ${situation}`,
      numberOfItems: stops.length,
      itemListOrder: 'https://schema.org/ItemListOrderAscending',
      itemListElement: stops.map(({ href, title }, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: title,
        url: canonicalFor(locale, href),
      })),
    })),
  }

  return (
    <main className="paths" data-content-locales={CONTENT_HUB_LOCALES.join(' ')} data-content-locale-fallback="/blog">
      <PageTracker page="paths" eventName="paths_view" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(pageLd) }} />
      <SectionBreadcrumbJsonLd locale={locale} name={copy.title} url={canonical} />

      <header className="paths__head">
        <h1 className="paths__title">{copy.title}</h1>
        <p className="paths__intro">
          {fillCopy(copy.intro, { count: listPosts(locale).length + listNotes(locale).length })}
        </p>
        <nav className="paths__map" aria-label={copy.title}>
          <span className="paths__subject" aria-hidden="true">
            {copy.subject}
          </span>
          <TimeBudget
            locale={locale}
            ends={lines.map(({ stops }) => stops.map(({ until }) => until))}
            longest={longest}
            words={{ ask: copy.timeAsk, have: copy.timeHave, fits: copy.timeFits, whole: copy.timeWhole }}
          />
          <ul>
            {lines.map(({ id, situation, minutes, end, stops }, row) => (
              <li key={id} style={{ '--row': row, '--end': end } as CSSProperties}>
                <Branch row={row} rows={rows} />
                <a href={`#${id}`} data-cross-link data-source={`paths_menu_${id}`}>
                  {situation}
                </a>
                <span className="paths__rail" aria-hidden="true">
                  {stops.map(({ slug, href, start, until }) => (
                    <i
                      key={slug}
                      data-path={id}
                      data-stop={href}
                      data-shared={changes.some((change) => change.slug === slug) || undefined}
                      style={{ '--at': start, '--to': until / longest } as CSSProperties}
                    />
                  ))}
                </span>
                <span className="paths__length">{fillCopy(copy.short, { minutes })}</span>
              </li>
            ))}
            <OwnLine locale={locale} row={lines.length} longest={longest} short={copy.short}>
              <Branch row={lines.length} rows={rows} />
              <a href="#own" data-cross-link data-source="paths_menu_own">
                {copy.own}
              </a>
            </OwnLine>
          </ul>
          {/* The same article on two lines: a dashed walk between them. */}
          <svg className="paths__changes" viewBox={`0 0 1 ${rows}`} preserveAspectRatio="none" aria-hidden="true">
            {changes.flatMap(({ slug, at }) =>
              at.slice(1).map((to, index) => {
                const from = at[index]!
                const [top, bottom] = [from.row + 0.8, to.row + 0.8]
                const bend = (bottom - top) / 2
                return (
                  <path
                    key={`${slug}-${to.id}`}
                    d={`M${from.start} ${top}C${from.start} ${top + bend} ${to.start} ${bottom - bend} ${to.start} ${bottom}`}
                  />
                )
              }),
            )}
          </svg>
          <p className="paths__key" aria-hidden="true">{copy.key}</p>
          <StopCard />
        </nav>
      </header>

      <div className="paths__lines">
        {/* Stays put while the situations pass: each heading joins it when it gets here. */}
        <span className="paths__rider" aria-hidden="true">
          {copy.subject}
        </span>
        {paths.map(({ id, situation, stops }) => (
          <section key={id} id={id} className="paths__path" aria-labelledby={`${id}-title`}>
            <h2 id={`${id}-title`} className="paths__situation">
              <span className="paths__spoken">{copy.subject} </span>
              {situation}
            </h2>
            <p className="paths__total">{totalOf(stops)}</p>
            <PathActions
              id={id}
              sentence={`${copy.subject} ${situation}: ${totalOf(stops)}.`}
              readings={stops.map(({ title, href, reason, minutes }) => ({
                title,
                url: `/${locale}${href}`,
                note: reason,
                minutes,
              }))}
              words={actions}
            />
            <ol className="paths__stops">
              {stops.map((stop) => (
                <li
                  key={stop.slug}
                  className="paths__stop"
                  data-shared={alsoOn(stop.slug, id).length > 0 || undefined}
                  style={{ '--minutes': stop.minutes } as CSSProperties}
                >
                  <IntentPrefetchLink
                    href={stop.href}
                    locale={locale}
                    className="paths__link"
                    data-cross-link
                    data-source={`paths_${id}`}
                  >
                    {stop.title}
                  </IntentPrefetchLink>
                  <p className="paths__reason">{stop.reason}</p>
                  {alsoOn(stop.slug, id).map((other) => (
                    <p key={other.id} className="paths__change">
                      {copy.also}{' '}
                      <a href={`#${other.id}`} data-cross-link data-source={`paths_change_${other.id}`}>
                        {copy.subject} {other.situation}
                      </a>
                    </p>
                  ))}
                  <span className="paths__minutes">{fillCopy(copy.minutes, { minutes: stop.minutes })}</span>
                </li>
              ))}
            </ol>
          </section>
        ))}
        <section id="own" className="paths__path" aria-labelledby="own-title">
          <h2 id="own-title" className="paths__situation">
            <span className="paths__spoken">{copy.subject} </span>
            {copy.own}
          </h2>
          <p className="paths__reason">{copy.ownIntro}</p>
          <OwnPath
            config={globalSearchConfig(locale)}
            actions={actions}
            words={{
              find: copy.ownFind,
              none: copy.ownNone,
              failed: copy.ownFailed,
              add: copy.ownAdd,
              up: copy.ownUp,
              down: copy.ownDown,
              remove: copy.ownRemove,
              full: copy.ownFull,
              given: copy.ownGiven,
              gone: copy.ownGone,
              keep: copy.ownKeep,
              back: copy.ownBack,
              noRoom: copy.ownNoRoom,
              total: copy.total,
              minutes: copy.minutes,
              name: copy.ownName,
            }}
          />
        </section>
      </div>
      <NextStop
        locale={locale}
        paths={paths.map(({ id, stops }) => ({
          id,
          stops: stops.map(({ href, title, minutes }) => ({ href, title, minutes })),
        }))}
        position={copy.position}
      />
    </main>
  )
}
