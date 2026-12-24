import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { SITE_URL } from '@/app/seo.config'
import { routing } from '@/i18n/routing'
import { canonicalFor } from '@/lib/seo/locale'
import { buildListingMetadata } from '@/lib/seo/listing-metadata'
import { serializeJsonLd } from '@/lib/seo/json-ld'
import SectionBreadcrumbJsonLd from '@/components/seo/SectionBreadcrumbJsonLd'
import { collectionPageTitle } from '@/lib/seo/collection-title'
import { collectionPagePath, paginate } from '@/lib/content/pagination'
import { guessCopy, GUESS_PATH } from '@/lib/content/guess-quiz'
import { readingPathCopy, READING_PATHS_PATH } from '@/lib/content/reading-paths'
import { isContentHubLocale } from '@/lib/content/route-contract'
import { toNoteSearchItem } from '@/lib/content/search-index'
import { searchIndexUrl } from '@/lib/content/global-search.server'
import {
  listNotes,
  listNotesArchiveLocales,
  listNoteHubs,
  listTopics,
  notesArchiveLocale,
} from '@/lib/notes/data'
import { FALLBACK_TOPIC_COLOR } from '@/lib/notes/urls'
import { popularTags } from '@/lib/blog/article-header'
import { noteCoverUrl } from '@/lib/og/article-cover'
import { shareCard } from '@/lib/og/share-card'
import ContentHubPageTracker from '@/components/analytics/ContentHubPageTracker'
import ContinueReading from '@/components/article/ContinueReading'
import HubCatalog from '@/components/content/HubCatalog'
import MostRead from '@/components/most-read/MostRead'
import PageTracker from '@/components/analytics/PageTracker'
import NotesExplorer from '@/components/notes/NotesExplorer'
import NotesStartLine, { type StartLine } from '@/components/notes/NotesStartLine'
import startLines from '@/content/notes-start-lines.json'
import ScopedIntlProvider from '@/i18n/ScopedIntlProvider'
import { formatContentDate } from '@/lib/content/format-date'

export function notesPageCount(locale: string): number {
  return paginate(listNotes(locale), 1)?.totalPages ?? 1
}

export async function notesCollectionMetadata(
  locale: string,
  page: number,
): Promise<Metadata> {
  if (!hasLocale(routing.locales, locale)) notFound()
  const archiveLocale = notesArchiveLocale(locale)
  const pageData = paginate(listNotes(archiveLocale), page)
  if (!pageData) notFound()

  const t = await getTranslations({ locale, namespace: 'Pages.notes' })
  const seoT = await getTranslations({ locale, namespace: 'SEO.notes' })
  const path = collectionPagePath('/notes', page)
  const pageLabel = t('controls.pagination.pageLabel', {
    page,
    total: pageData.totalPages,
  })
  // Page 1 carries the full SEO title (brand included); later pages get the layout's name suffix.
  const title =
    page === 1
      ? seoT('title')
      : collectionPageTitle(page, t('title'), t('eyebrow'), pageLabel)
  const description =
    page === 1
      ? seoT('description')
      : t('controls.pagination.pageDescription', {
          page,
          total: pageData.totalPages,
        })
  // Canonical consolidation is the indexing signal for fallback landings: they stay indexable,
  // because combining it with noindex can prevent Google from consolidating links.
  const metadata = buildListingMetadata({
    locale: archiveLocale,
    path,
    locales: listNotesArchiveLocales(page),
    title,
    description,
    images: [shareCard(locale, path, seoT('title'))],
  })

  return {
    ...metadata,
    title: page === 1 ? { absolute: title } : title,
    // The only listing that declares no og:locale:alternate.
    openGraph: { ...metadata.openGraph, alternateLocale: undefined },
  }
}

interface NotesCollectionPageProps {
  locale: string
  page: number
}

export default async function NotesCollectionPage({
  locale,
  page,
}: NotesCollectionPageProps) {
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)

  const t = await getTranslations({ locale, namespace: 'Pages.notes' })
  const archiveLocale = notesArchiveLocale(locale)
  const notes = listNotes(archiveLocale)
  const topics = listTopics(archiveLocale)
  const hasCuratedHubs = isContentHubLocale(locale)
  const hubCatalog = hasCuratedHubs ? listNoteHubs(archiveLocale) : []
  const hubTopicIds = new Set(listNoteHubs(archiveLocale).map((hub) => hub.topic))
  const pageData = paginate(notes, page)
  if (!pageData) notFound()
  const indexUrl = searchIndexUrl('notes', archiveLocale)

  const topicBySlug = new Map(topics.map((topic) => [topic.id, topic]))
  // The page opens on the first (best) line of the curated list; the reader shuffles the rest in the browser.
  const openingLine = hasCuratedHubs
    ? startLines[archiveLocale]
        .map(({ slug, text }) => ({ text, note: notes.find((note) => note.slug === slug) }))
        .flatMap(({ text, note }): StartLine[] =>
          note ? [{ slug: note.slug, text, title: note.title, minutes: note.readingMinutes, topic: note.topic ?? null }] : [],
        )[0]
    : undefined
  // The newest change, as in the sitemap, not the newest note.
  const latestDate = notes.map((note) => note.updated ?? note.date).sort((a, b) => a.localeCompare(b)).at(-1)
  const path = collectionPagePath('/notes', page)
  const canonical = canonicalFor(archiveLocale, path)
  const pageLabel = t('controls.pagination.pageLabel', {
    page,
    total: pageData.totalPages,
  })

  const collectionLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonical}#notes`,
    name: `${t('title')} | ${t('eyebrow')}`,
    description: t.markup('intro', { blog: (chunks) => chunks }),
    url: canonical,
    inLanguage: archiveLocale,
    isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}/#website` },
    author: { '@type': 'Person', '@id': `${SITE_URL}/#person` },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: pageData.items.length,
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
      itemListElement: pageData.items.map((note, index) => ({
        '@type': 'ListItem',
        position: pageData.startIndex + index + 1,
        item: {
          '@type': 'Article',
          headline: note.title,
          url: canonicalFor(archiveLocale, `/notes/${note.slug}`),
          image: noteCoverUrl(note.slug),
          datePublished: note.date,
        },
      })),
    },
  }

  return (
    // Page 1 exists in every locale; deeper pages only where the corpus reaches.
    <main
      className="notes-archive notes-home"
      data-content-locales={page > 1 ? listNotesArchiveLocales(page).join(' ') : undefined}
      data-content-locale-fallback={page > 1 ? '/notes' : undefined}
    >
      {page === 1 && hasCuratedHubs ? (
        <ContentHubPageTracker
          page="notes"
          eventName="notes_view"
          section="index"
        />
      ) : (
        <PageTracker
          page="notes"
          eventName="notes_view"
          section={page === 1 ? 'index' : `index_page_${page}`}
        />
      )}
      {page === 1 && hasCuratedHubs ? null : <ContinueReading kind="notes" locale={locale} />}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(collectionLd) }}
      />
      {page === 1 ? (
        <SectionBreadcrumbJsonLd
          locale={archiveLocale}
          name={t('title')}
          url={canonical}
        />
      ) : null}
      <header className="notes-archive__title-page">
        <h1 className="notes-archive__title">{t('title')}</h1>
        <p className="notes-archive__subtitle">
          {t.rich('intro', {
            blog: (chunks) => (
              <a href={`/${locale}/blog`} className="content-cross-link" data-cross-link data-source="notes_intro">
                {chunks}
              </a>
            ),
          })}
        </p>
        {page > 1 && <p className="content-page-label">{pageLabel}</p>}
        <div className="notes-archive__rule" aria-hidden="true" />
        <dl className="notes-archive__stats">
          <div>
            <dt>{t('stats.topics')}</dt>
            <dd>{topics.length}</dd>
          </div>
          <div>
            <dt>{t('stats.articles')}</dt>
            <dd>{notes.length}</dd>
          </div>
          {latestDate && (
            <div>
              <dt>{t('stats.updated')}</dt>
              <dd>{formatContentDate(latestDate, locale, 'long')}</dd>
            </div>
          )}
        </dl>
        {page === 1 && isContentHubLocale(locale) && (
          <p className="notes-archive__subtitle">
            <a href={`/${locale}${READING_PATHS_PATH}`} className="content-cross-link" data-cross-link data-source="notes_paths">
              {readingPathCopy(locale).invite}
            </a>
            <br />
            <a href={`/${locale}${GUESS_PATH}`} className="content-cross-link" data-cross-link data-source="notes_guess">
              {guessCopy(locale).invite}
            </a>
          </p>
        )}
      </header>

      {page === 1 && openingLine && (
        <NotesStartLine
          initial={openingLine}
          archiveLocale={archiveLocale}
          searchIndexUrl={indexUrl}
          labels={{
            heading: t('startLine.heading'),
            next: t('startLine.next'),
            nextFailed: t('startLine.nextFailed'),
            readingTime: t('readingTime', { minutes: '{minutes}' }),
          }}
        />
      )}

      {page === 1 && hubCatalog.length > 0 && (
        <HubCatalog
          heading={t('hubs.heading')}
          headingId="notes-hubs-heading"
          kind="notes_topic"
          source="notes_index"
          items={hubCatalog.map(({ topic, title, intro }) => ({
            id: topic,
            href: `/${archiveLocale}/notes/topics/${topic}`,
            title,
            intro,
          }))}
        />
      )}

      {page === 1 && hasCuratedHubs && (
        <MostRead
          kind="notes"
          locale={archiveLocale}
          searchIndexUrl={indexUrl}
        />
      )}

      <ScopedIntlProvider scope="notes">
        {pageData.items.length > 0 ? (
          <NotesExplorer
            cards={pageData.items.map((note) => {
              const topic = note.topic ? topicBySlug.get(note.topic) : undefined
              return {
                note: toNoteSearchItem(note),
                topicLabel: topic?.label ?? note.topic ?? '',
                topicColor: topic?.color ?? FALLBACK_TOPIC_COLOR,
                readingLabel: t('readingTime', {
                  minutes: note.readingMinutes,
                }),
              }
            })}
            topics={topics.map((topic) => ({
              id: topic.id,
              label: topic.label,
              color: topic.color,
              ...(hubTopicIds.has(topic.id)
                ? { href: `/${archiveLocale}/notes/topics/${topic.id}` }
                : {}),
            }))}
            popularTags={popularTags(notes)}
            locale={locale}
            archiveLocale={archiveLocale}
            currentPage={page}
            totalPages={pageData.totalPages}
            totalItems={pageData.totalItems}
            searchIndexUrl={indexUrl}
            fallbackTopicColor={FALLBACK_TOPIC_COLOR}
          />
        ) : (
          <p className="blog-empty">{t('empty')}</p>
        )}
      </ScopedIntlProvider>
    </main>
  )
}
