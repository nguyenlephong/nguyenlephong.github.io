import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'
import { SITE_URL } from '@/app/seo.config'
import PageTracker from '@/components/analytics/PageTracker'
import GuessQuiz from '@/components/play/GuessQuiz'
import SectionBreadcrumbJsonLd from '@/components/seo/SectionBreadcrumbJsonLd'
import { GUESS_PATH, guessCopy, listGuessQuestions } from '@/lib/content/guess-quiz'
import { CONTENT_HUB_LOCALES, isContentHubLocale } from '@/lib/content/route-contract'
import { shareCard } from '@/lib/og/share-card'
import { serializeJsonLd } from '@/lib/seo/json-ld'
import { buildListingMetadata } from '@/lib/seo/listing-metadata'
import { canonicalFor } from '@/lib/seo/locale'
import './guess.css'

type Props = { params: Promise<{ locale: string }> }

export function generateStaticParams() {
  if (process.env.NODE_ENV === 'development') return []
  return CONTENT_HUB_LOCALES.map((locale) => ({ locale }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  if (!isContentHubLocale(locale)) notFound()
  const copy = guessCopy(locale)
  return buildListingMetadata({
    locale,
    path: GUESS_PATH,
    locales: CONTENT_HUB_LOCALES,
    title: copy.metaTitle,
    description: copy.metaDescription,
    images: [shareCard(locale, GUESS_PATH, copy.title)],
  })
}

/** Every "guess, then change the numbers" figure from the articles, as one quiz. */
export default async function GuessPage({ params }: Readonly<Props>) {
  const { locale } = await params
  if (!isContentHubLocale(locale)) notFound()
  setRequestLocale(locale)

  const copy = guessCopy(locale)
  const canonical = canonicalFor(locale, GUESS_PATH)
  const pageLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${canonical}#quiz`,
    name: copy.title,
    description: copy.metaDescription,
    url: canonical,
    inLanguage: locale,
    isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}/#website` },
    author: { '@type': 'Person', '@id': `${SITE_URL}/#person` },
  }

  return (
    <main className="guess" data-content-locales={CONTENT_HUB_LOCALES.join(' ')} data-content-locale-fallback="/blog">
      <PageTracker page="guess" eventName="guess_view" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(pageLd) }} />
      <SectionBreadcrumbJsonLd locale={locale} name={copy.title} url={canonical} />
      <GuessQuiz locale={locale} copy={copy} questions={listGuessQuestions(locale)}>
        <header>
          <h1 className="guess__title">{copy.title}</h1>
          <p className="guess__intro">{copy.intro}</p>
        </header>
      </GuessQuiz>
    </main>
  )
}
