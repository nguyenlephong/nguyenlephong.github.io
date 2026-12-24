import type { Metadata } from 'next'
import { SITE } from '@/app/seo.config'
import type { Locale } from '@/i18n/routing'
import { isPagedArchivePath } from '@/lib/content/pagination'
import { canonicalFor, localeAlternates, ogLocaleFor } from '@/lib/seo/locale'

interface ListingMetadataOptions {
  /** Locale of the canonical URL and the social card text. */
  locale: string
  path: string
  /** Locales that list this page: its hreflang and og:locale:alternate set. */
  locales: readonly Locale[]
  title: string
  description: string
  images: NonNullable<Metadata['openGraph']>['images']
  indexable?: boolean
}

/** Head tags shared by every listing page: archives, categories, hubs and the site index. */
export function buildListingMetadata({
  locale,
  path,
  locales,
  title,
  description,
  images,
  indexable = true,
}: ListingMetadataOptions): Metadata {
  const canonical = canonicalFor(locale, path)
  const paged = isPagedArchivePath(path)

  return {
    title,
    description,
    alternates: {
      canonical,
      ...(paged || !indexable ? {} : { languages: localeAlternates(path, locales) }),
    },
    openGraph: {
      type: 'website',
      url: canonical,
      title,
      description,
      siteName: SITE.name,
      locale: ogLocaleFor(locale),
      alternateLocale: paged
        ? []
        : locales.filter((candidate) => candidate !== locale).map(ogLocaleFor),
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      site: SITE.twitter,
      creator: SITE.twitter,
    },
    robots: {
      index: indexable,
      follow: true,
      googleBot: { index: indexable, follow: true, 'max-image-preview': 'large' },
    },
  }
}
