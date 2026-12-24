import type { Metadata } from 'next'
import { SITE, SITE_URL } from '@/app/seo.config'
import type { Locale } from '@/i18n/routing'
import type { EditorialMetadata, Faq } from '@/lib/content/types'
import { buildArticleDescription } from '@/lib/seo/article-description'
import { htmlToPlainText } from '@/lib/seo/html-text'
import { shareCard } from '@/lib/og/share-card'
import { canonicalFor, localeAlternates, ogLocaleFor } from '@/lib/seo/locale'

/** Metadata and JSON-LD that blog posts and notes share. Each page keeps its own article schema. */

interface ArticleMetadataInput {
  article: EditorialMetadata & {
    title: string
    summary: string
    html: string
    date: string
    updated?: string
    tags: string[]
  }
  /** Locale-less path, for example `/notes/some-slug`. */
  path: string
  canonicalLocale: Locale
  contentLocales: readonly Locale[]
  hasLocalizedContent: boolean
  /** Author profile URLs for Open Graph. */
  authors?: string[]
  /** `alternates.types` naming the feed this article comes out in, so a feed app finds it from any article. */
  feedTypes: NonNullable<Metadata['alternates']>['types']
}

export function buildArticleMetadata({
  article,
  path,
  canonicalLocale,
  contentLocales,
  hasLocalizedContent,
  authors,
  feedTypes,
}: ArticleMetadataInput): Metadata {
  const title = article.seoTitle ?? article.title
  const description =
    article.seoDescription ?? buildArticleDescription(article.summary || article.html)
  const canonical = canonicalFor(canonicalLocale, path)
  const card = shareCard(canonicalLocale, path, article.title)

  return {
    title: { absolute: title },
    description,
    keywords: article.tags,
    alternates: {
      canonical,
      ...(hasLocalizedContent ? { languages: localeAlternates(path, contentLocales) } : {}),
      types: feedTypes,
    },
    openGraph: {
      type: 'article',
      url: canonical,
      title,
      description,
      siteName: SITE.name,
      locale: ogLocaleFor(canonicalLocale),
      alternateLocale: contentLocales
        .filter((locale) => locale !== canonicalLocale)
        .map((locale) => ogLocaleFor(locale)),
      publishedTime: article.date,
      ...(article.updated ? { modifiedTime: article.updated } : {}),
      ...(authors ? { authors } : {}),
      tags: article.tags,
      images: [card],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      site: SITE.twitter,
      creator: SITE.twitter,
      images: [card],
    },
  }
}

interface ReviewedPageInput {
  article: EditorialMetadata & { title: string }
  canonical: string
  description: string
  locale: Locale
}

/** The page's review date; null when the article was never reviewed. */
export function reviewedPageLd({ article, canonical, description, locale }: ReviewedPageInput) {
  if (!article.reviewedAt) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${canonical}#webpage`,
    url: canonical,
    name: article.seoTitle ?? article.title,
    description,
    inLanguage: locale,
    lastReviewed: article.reviewedAt,
    mainEntity: { '@id': `${canonical}#article` },
    isPartOf: { '@id': `${SITE_URL}/#website` },
  }
}

export function breadcrumbLd(crumbs: readonly { name: string; item: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(({ name, item }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item,
    })),
  }
}

export function faqLd(faqs: readonly Faq[] | undefined, canonical: string) {
  if (!faqs || faqs.length === 0) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${canonical}#faq`,
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: { '@type': 'Answer', text: htmlToPlainText(faq.a) },
    })),
  }
}
