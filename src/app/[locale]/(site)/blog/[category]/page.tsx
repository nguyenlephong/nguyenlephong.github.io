import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'
import ScopedIntlProvider from '@/i18n/ScopedIntlProvider'
import { SITE_URL } from '@/app/seo.config'
import { canonicalFor } from '@/lib/seo/locale'
import { buildListingMetadata } from '@/lib/seo/listing-metadata'
import { serializeJsonLd } from '@/lib/seo/json-ld'
import {
  getCategory,
  getPostsByCategory,
  listCategorySlugs,
} from '@/lib/blog/data'
import { blogPostCoverUrl } from '@/lib/og/article-cover'
import { shareCard } from '@/lib/og/share-card'
import PageTracker from '@/components/analytics/PageTracker'
import BlogPostCard from '@/components/blog/BlogPostCard'
import BlogCardClickTracker from '@/components/blog/BlogCardClickTracker'
import HiddenBlogLocaleNotice from '@/components/blog/HiddenBlogLocaleNotice'
import { BLOG_CONTENT_LOCALES, isBlogLocaleHidden } from '@/lib/blog/locale-visibility'
import '../archive.css'

type Props = { params: Promise<{ locale: string; category: string }> }

export function generateStaticParams() {
  if (process.env.NODE_ENV === 'development') return []
  const slugs = listCategorySlugs()
  return routing.locales.flatMap((locale) =>
    slugs.map((category) => ({ locale, category })),
  )
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, category } = await params
  const cat = getCategory(category, locale)
  if (!cat) return { title: 'Category not found' }

  const t = await getTranslations({ locale, namespace: 'Pages.blog' })
  const indexable = !isBlogLocaleHidden(locale)

  return buildListingMetadata({
    locale,
    path: `/blog/${category}`,
    locales: BLOG_CONTENT_LOCALES,
    title: `${cat.title} | ${t('title')}`,
    description: cat.description,
    images: [shareCard(locale, `/blog/${category}`, cat.title)],
    indexable,
  })
}

export default async function BlogCategoryPage({ params }: Props) {
  const { locale, category } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)

  const cat = getCategory(category, locale)
  if (!cat) notFound()
  if (isBlogLocaleHidden(locale)) {
    return (
      <HiddenBlogLocaleNotice
        accent={cat.accent}
        locale={locale}
        path={`/blog/${category}`}
        title={cat.title}
      />
    )
  }

  const t = await getTranslations({ locale, namespace: 'Pages.blog' })
  const posts = getPostsByCategory(category, locale)

  const collectionLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': canonicalFor(locale, `/blog/${category}`) + '#collection',
    name: `${cat.title} | ${t('title')}`,
    description: cat.description,
    url: canonicalFor(locale, `/blog/${category}`),
    inLanguage: locale,
    isPartOf: { '@type': 'Blog', '@id': canonicalFor(locale, '/blog') + '#blog' },
    author: { '@type': 'Person', '@id': `${SITE_URL}/#person` },
    hasPart: posts.map((p) => ({
      '@type': 'BlogPosting',
      headline: p.title,
      url: canonicalFor(locale, `/blog/${p.category}/${p.slug}`),
      image: blogPostCoverUrl(p.slug),
    })),
  }

  return (
    <main className={`blog-category blog-category--${cat.accent}`}>
      <PageTracker page="blog_category" eventName="blog_category_view" section={category} />
      <BlogCardClickTracker />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(collectionLd) }}
      />
      <Link href="/blog" className="blog-back">
        ← {t('backToBlog')}
      </Link>

      <header className="blog-category__head">
        <p className="blog-category__eyebrow">{t('eyebrow')}</p>
        <h1 className="blog-category__title">{cat.title}</h1>
        <p className="blog-category__tagline">{cat.tagline}</p>
        <p className="blog-category__description">{cat.description}</p>
      </header>

      <ScopedIntlProvider scope="blog">
        {posts.length > 0 ? (
          <div className="blog-post-list">
            {posts.map((p) => (
              <BlogPostCard
                key={p.slug}
                post={p}
                accent={cat.accent}
                categoryTitle={cat.title}
                locale={locale}
                contentLocale={locale}
                readingLabel={t('readingTime', { minutes: p.readingMinutes })}
                heading="h2"
                source="blog_category"
              />
            ))}
          </div>
        ) : (
          <p className="blog-empty">{t('empty')}</p>
        )}
      </ScopedIntlProvider>
    </main>
  )
}
