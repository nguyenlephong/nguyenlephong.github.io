import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { LOCALE_LABELS, routing, type Locale } from '@/i18n/routing'
import { PROFILE_URL, SITE, SITE_URL } from '@/app/seo.config'
import { htmlToPlainText } from '@/lib/blog/seo'
import { buildArticleDescription } from '@/lib/seo/article-description'
import {
  OG_LOCALE_MAP,
  canonicalFor,
  localeAlternates,
  preferredContentLocale,
} from '@/lib/seo/locale'
import { serializeJsonLd } from '@/lib/seo/json-ld'
import {
  getCategory,
  getBlogSeries,
  getPostContentLocales,
  getSeriesContext,
  listBlogArticleRouteParams,
  listPosts,
  loadPost,
} from '@/lib/blog/data'
import { resolveNoteAuthorIdentity } from '@/lib/notes/authorship'
import { getLegacyBlogLocaleFallback } from '@/lib/blog/legacy-locale-fallbacks'
import { getRelatedPosts } from '@/lib/blog/related'
import { getCategoryNeighbors } from '@/lib/blog/neighbors'
import {
  articleDek,
  articleTagLinks,
} from '@/lib/blog/article-header'
import { localizeArticleHtmlLinks } from '@/lib/content/article-html'
import { buildArticleOutline, MIN_OUTLINE_ITEMS } from '@/lib/content/article-outline'
import { CONTENT_HUB_LOCALES } from '@/lib/content/route-contract'
import { blogPostOgImageUrl } from '@/lib/og/static-images'
import BlogContent from '@/components/blog/BlogContent'
import BlogToc from '@/components/blog/BlogToc'
import ArticleReaderTools from '@/components/blog/ArticleReaderTools'
import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import BlogReadingTracker from '@/components/blog/BlogReadingTracker'
import ContentHubReadingTracker from '@/components/blog/ContentHubReadingTracker'
import { EngagementProvider } from '@/components/blog/EngagementProvider'
import BlogViewCount from '@/components/blog/BlogViewCount'
import BlogShareDock from '@/components/blog/BlogShareDock'
import BlogReactions from '@/components/blog/BlogReactions'
import ArticleRelatedLinks from '@/components/content/ArticleRelatedLinks'
import { ArticleAuthorBox, ArticleByline } from '@/components/content/ArticleAuthor'
import LocalizedArticleFallback from '@/components/content/LocalizedArticleFallback'
import '../../blog.css'

type Props = {
  params: Promise<{ locale: string; category: string; slug: string }>
}

export function generateStaticParams() {
  if (process.env.NODE_ENV === 'development') return []
  return listBlogArticleRouteParams()
}

function formatDate(iso: string, locale: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date)
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, category, slug } = await params
  const contentLocales = getPostContentLocales(slug)
  const hasLocalizedContent = contentLocales.includes(locale as Locale)
  const canonicalLocale = hasLocalizedContent
    ? (locale as Locale)
    : preferredContentLocale(contentLocales)
  const post = loadPost(slug, canonicalLocale)
  if (!post || post.category !== category) return { title: 'Post not found' }

  const title = post.seoTitle ?? post.title
  const description = post.seoDescription ??
    buildArticleDescription(post.summary || post.html)
  const canonical = canonicalFor(canonicalLocale, `/blog/${category}/${slug}`)
  const imageUrl = blogPostOgImageUrl(slug)
  const languages = localeAlternates(`/blog/${category}/${slug}`, contentLocales)
  const legacyFallback = getLegacyBlogLocaleFallback(locale, category, slug)

  return {
    title: { absolute: title },
    description,
    keywords: post.tags,
    alternates: {
      canonical,
      ...(hasLocalizedContent ? { languages } : {}),
    },
    openGraph: {
      type: 'article',
      url: canonical,
      title,
      description,
      siteName: SITE.name,
      locale: OG_LOCALE_MAP[canonicalLocale as Locale] ?? OG_LOCALE_MAP.en,
      alternateLocale: contentLocales
        .filter((l) => l !== canonicalLocale)
        .map((l) => OG_LOCALE_MAP[l as Locale]),
      publishedTime: post.date,
      ...(post.updated ? { modifiedTime: post.updated } : {}),
      authors: [SITE_URL],
      tags: post.tags,
      images: [{ url: imageUrl, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      site: SITE.twitter,
      creator: SITE.twitter,
      images: [imageUrl],
    },
    // Only meta-refresh redirects are noindex. Other fallbacks, including hidden
    // translations (MEP-91), consolidate through the canonical to the authored URL.
    ...(legacyFallback
      ? {
          robots: {
            index: false,
            follow: true,
            googleBot: { index: false, follow: true },
          },
        }
      : {}),
  }
}

export default async function BlogPostPage({ params }: Props) {
  const { locale, category, slug } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)

  const contentLocales = getPostContentLocales(slug)
  const requestedLocale = locale as Locale
  const hasLocalizedContent = contentLocales.includes(requestedLocale)
  const canonicalLocale = hasLocalizedContent
    ? requestedLocale
    : preferredContentLocale(contentLocales)
  const post = loadPost(slug, canonicalLocale)
  if (!post || post.category !== category) notFound()

  if (!hasLocalizedContent) {
    const fallbackT = await getTranslations({ locale, namespace: 'ContentFallback' })
    const accent = getCategory(category, canonicalLocale)?.accent ?? 'ocean'
    const legacyFallback = getLegacyBlogLocaleFallback(locale, category, slug)
    const redirectHref = legacyFallback
      ? `/${legacyFallback.targetLocale}/blog/${category}/${slug}`
      : undefined
    return (
      <LocalizedArticleFallback
        articlePath={`/blog/${category}/${slug}`}
        availableVariants={contentLocales.map((contentLocale) => ({
          label: fallbackT('action', {
            language: LOCALE_LABELS[contentLocale].name,
          }),
          locale: contentLocale,
        }))}
        className={`blog-article blog-article--${accent}`}
        requestedLocale={requestedLocale}
        redirectHref={redirectHref}
        slug={slug}
        surface="blog"
        title={post.title}
        titleLocale={canonicalLocale}
        labels={{
          description: fallbackT('description'),
          eyebrow: fallbackT('eyebrow'),
        }}
      />
    )
  }

  const cat = getCategory(category, locale)
  const series = getSeriesContext(slug, locale)
  const seriesHubLocale = CONTENT_HUB_LOCALES.find(
    (candidate) => candidate === canonicalLocale,
  )
  const seriesMeta =
    series && seriesHubLocale
      ? getBlogSeries(series.series, seriesHubLocale)
      : null
  const t = await getTranslations({ locale, namespace: 'Pages.blog' })
  const tReader = await getTranslations({ locale, namespace: 'ReaderTools' })
  const outline = buildArticleOutline(post.html)
  const hasToc = outline.items.length >= MIN_OUTLINE_ITEMS
  const seriesLabel = series
    ? seriesMeta?.title ?? t(`seriesNames.${series.series}`)
    : null
  const canonical = canonicalFor(canonicalLocale, `/blog/${category}/${slug}`)
  const imageUrl = blogPostOgImageUrl(slug)
  const share = {
    url: canonical,
    title: post.title,
    surface: 'blog' as const,
    category,
    slug,
    labels: {
      share: t('engagement.share'),
      copyLink: t('engagement.copyLink'),
      copied: t('engagement.copied'),
      copyFailed: tReader('copyFailed'),
      nativeShare: tReader('nativeShare'),
    },
  }
  // Only the site owner links to the CV; a guest author keeps a plain name.
  const isSiteOwner = Boolean(resolveNoteAuthorIdentity(post.author)?.profileUrl)
  const description =
    post.seoDescription ?? (post.summary || buildArticleDescription(post.html))
  const localePosts = listPosts(locale)
  // Series posts already link to prev/next through the series order; others get
  // chronological neighbours inside their category so every article has them.
  const neighbors = series
    ? { prev: series.prev, next: series.next }
    : getCategoryNeighbors(slug, category, localePosts)
  const adjacentSlugs = new Set(
    [neighbors.prev?.slug, neighbors.next?.slug].filter((value): value is string =>
      Boolean(value),
    ),
  )
  const relatedPosts = getRelatedPosts(post, localePosts, 5, adjacentSlugs)
  const tagLinks = articleTagLinks(
    post.tags,
    [cat?.title, getCategory(category)?.title].filter(
      (name): name is string => Boolean(name),
    ),
  )
  const relatedItems = relatedPosts.map((relatedPost) => ({
    href: `/blog/${relatedPost.category}/${relatedPost.slug}`,
    title: relatedPost.title,
    kicker:
      getCategory(relatedPost.category, locale)?.title ?? relatedPost.category,
    meta: t('readingTime', { minutes: relatedPost.readingMinutes }),
    slug: relatedPost.slug,
    category: relatedPost.category,
  }))

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': canonical + '#article',
    headline: post.title,
    description,
    inLanguage: canonicalLocale,
    url: canonical,
    image: imageUrl,
    mainEntityOfPage: canonical,
    datePublished: post.date,
    dateModified: post.updated ?? post.date,
    timeRequired: `PT${Math.max(1, Math.round(post.readingMinutes))}M`,
    ...(post.contentMode ? { genre: post.contentMode } : {}),
    keywords: post.tags.join(', '),
    articleSection: cat?.title ?? category,
    isRelatedTo: relatedPosts.map((relatedPost) => ({
      '@type': 'BlogPosting',
      headline: relatedPost.title,
      url: canonicalFor(
        getPostContentLocales(relatedPost.slug).includes(canonicalLocale)
          ? canonicalLocale
          : preferredContentLocale(getPostContentLocales(relatedPost.slug)),
        `/blog/${relatedPost.category}/${relatedPost.slug}`,
      ),
      image: blogPostOgImageUrl(relatedPost.slug),
    })),
    isPartOf: seriesMeta && seriesHubLocale
      ? {
          '@type': 'CollectionPage',
          '@id': `${canonicalFor(
            seriesHubLocale,
            `/blog/series/${seriesMeta.id}`,
          )}#collection`,
        }
      : {
          '@type': 'Blog',
          '@id': canonicalFor(canonicalLocale, '/blog') + '#blog',
        },
    ...(post.book
      ? {
          isBasedOn: {
            '@type': 'Book',
            name: post.book.title,
            alternateName: post.book.originalTitle,
            author: post.book.authors.map((name) => ({
              '@type': 'Person',
              name,
            })),
            publisher: post.book.publisher,
            datePublished: post.book.published,
            isbn: post.book.isbn,
          },
        }
      : {}),
    author: {
      '@type': 'Person',
      '@id': `${SITE_URL}/#person`,
      name: post.author,
      url: PROFILE_URL,
    },
    publisher: {
      '@type': 'Person',
      '@id': `${SITE_URL}/#person`,
      name: 'Nguyen Le Phong',
      url: PROFILE_URL,
    },
  }

  const reviewedPageLd = post.reviewedAt
    ? {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: post.seoTitle ?? post.title,
        description,
        inLanguage: canonicalLocale,
        lastReviewed: post.reviewedAt,
        mainEntity: { '@id': `${canonical}#article` },
        isPartOf: { '@id': `${SITE_URL}/#website` },
      }
    : null

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: t('title'),
        item: canonicalFor(canonicalLocale, '/blog'),
      },
      ...(seriesMeta && seriesHubLocale
        ? [
            {
              '@type': 'ListItem',
              position: 2,
              name: seriesMeta.title,
              item: canonicalFor(
                seriesHubLocale,
                `/blog/series/${seriesMeta.id}`,
              ),
            },
          ]
        : [
            {
              '@type': 'ListItem',
              position: 2,
              name: cat?.title ?? category,
              item: canonicalFor(canonicalLocale, `/blog/${category}`),
            },
          ]),
      {
        '@type': 'ListItem',
        position: 3,
        name: post.title,
        item: canonical,
      },
    ],
  }

  const faqLd =
    post.faqs && post.faqs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          '@id': canonical + '#faq',
          mainEntity: post.faqs.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: htmlToPlainText(f.a) },
          })),
        }
      : null

  return (
    <EngagementProvider category={category} slug={slug}>
      <main
        className={`blog-article blog-article--${cat?.accent ?? 'ocean'}${
          hasToc ? ' blog-article--with-toc' : ''
        }`}
        data-content-locales={contentLocales.join(' ')}
        data-content-locale-fallback="/blog"
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(articleLd) }}
        />
        {reviewedPageLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializeJsonLd(reviewedPageLd) }}
          />
        )}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbLd) }}
        />
        {faqLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqLd) }}
          />
        )}

        {seriesMeta && seriesHubLocale ? (
          <ContentHubReadingTracker
            category={category}
            slug={slug}
            readingMinutes={post.readingMinutes}
            surface="blog"
          />
        ) : (
          <BlogReadingTracker
            category={category}
            slug={slug}
            readingMinutes={post.readingMinutes}
            surface="blog"
          />
        )}
        <div className="blog-article__main">
          <div className="blog-article__reader">
            <BlogShareDock {...share} />
            <div className="blog-article__reader-content">
              <nav className="blog-breadcrumb" aria-label="Breadcrumb">
                <IntentPrefetchLink href="/blog">{t('title')}</IntentPrefetchLink>
                <span aria-hidden="true">/</span>
                {seriesMeta && seriesHubLocale ? (
                  <Link
                    href={`/blog/series/${seriesMeta.id}`}
                    locale={seriesHubLocale}
                    prefetch={false}
                    data-content-hub-action="hub"
                    data-content-hub-kind="blog_series"
                    data-content-hub-id={seriesMeta.id}
                    data-content-hub-page="1"
                    data-source="blog_article_breadcrumb"
                  >
                    {seriesMeta.title}
                  </Link>
                ) : (
                  <IntentPrefetchLink href={`/blog/${category}`}>
                    {cat?.title ?? category}
                  </IntentPrefetchLink>
                )}
              </nav>

              <header className="blog-article__head">
                {series && (
                  <p className="blog-article__series">
                    {seriesMeta && seriesHubLocale ? (
                      <Link
                        href={`/blog/series/${series.series}`}
                        locale={seriesHubLocale}
                        prefetch={false}
                        data-content-hub-action="hub"
                        data-content-hub-kind="blog_series"
                        data-content-hub-id={series.series}
                        data-content-hub-page="1"
                        data-source="blog_article_series"
                      >
                        {seriesLabel}
                      </Link>
                    ) : (
                      seriesLabel
                    )}
                    <span aria-hidden="true"> · </span>
                    {t('partOf', { part: series.part, total: series.total })}
                  </p>
                )}
                <h1 className="blog-article__title">{post.title}</h1>
                <p className="blog-article__summary">{articleDek(post.summary)}</p>
                <div className="blog-article__meta">
                  {isSiteOwner ? (
                    <ArticleByline locale={locale} name={post.author} />
                  ) : (
                    <span>{post.author}</span>
                  )}
                  <span aria-hidden="true">·</span>
                  <time dateTime={post.date}>{formatDate(post.date, locale)}</time>
                  <span aria-hidden="true">·</span>
                  <span>{t('readingTime', { minutes: post.readingMinutes })}</span>
                  <BlogViewCount label={t('engagement.views')} />
                </div>
              </header>

              {hasToc && (
                <BlogToc
                  items={outline.items}
                  label={t('onThisPage')}
                  surface="blog"
                  variant="inline"
                  jumpLabel={tReader('jumpToContents')}
                />
              )}

              <BlogContent html={outline.html} locale={locale} />

              {tagLinks.length > 0 && (
                <ul className="blog-article__tags blog-article__tags--links">
                  {tagLinks.map(({ tag, href }) => (
                    <li key={tag}>
                      <a href={`/${locale}${href}`} data-tag-link={tag}>
                        {tag}
                      </a>
                    </li>
                  ))}
                </ul>
              )}

              <BlogReactions
                prompt={t('engagement.reactionsPrompt')}
                surface="blog"
                category={category}
                slug={slug}
                reactionLabels={{
                  like: t('engagement.reactions.like'),
                  love: t('engagement.reactions.love'),
                  insightful: t('engagement.reactions.insightful'),
                  clap: t('engagement.reactions.clap'),
                }}
              />

              {post.faqs && post.faqs.length > 0 && (
                <section className="blog-faq" aria-labelledby="blog-faq-heading">
                  <h2 id="blog-faq-heading" className="blog-faq__heading">
                    {t('faqHeading')}
                  </h2>
                  <dl className="blog-faq__list">
                    {post.faqs.map((f, i) => (
                      <div className="blog-faq__item" key={i}>
                        <dt className="blog-faq__q">{f.q}</dt>
                        <dd
                          className="blog-faq__a"
                          dangerouslySetInnerHTML={{
                            __html: localizeArticleHtmlLinks(f.a, locale),
                          }}
                        />
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              {isSiteOwner && (
                <ArticleAuthorBox locale={locale} name={post.author} feed="blog" />
              )}
            </div>
          </div>

          <ArticleRelatedLinks
            heading={t('relatedHeading')}
            intro={t('relatedIntro')}
            items={relatedItems}
          />

          {(neighbors.prev || neighbors.next) && (
            <nav
              className="blog-series-nav"
              aria-label={seriesLabel ?? cat?.title ?? category}
            >
              {neighbors.prev ? (
                <IntentPrefetchLink
                  href={`/blog/${neighbors.prev.category}/${neighbors.prev.slug}`}
                  className="blog-series-nav__link blog-series-nav__link--prev"
                  data-related-link="prev"
                  data-related-target-category={neighbors.prev.category}
                  data-related-target-slug={neighbors.prev.slug}
                >
                  <span className="blog-series-nav__dir">
                    ← {t('previously')}
                  </span>
                  <span className="blog-series-nav__title">
                    {neighbors.prev.title}
                  </span>
                </IntentPrefetchLink>
              ) : (
                <span />
              )}
              {neighbors.next ? (
                <IntentPrefetchLink
                  href={`/blog/${neighbors.next.category}/${neighbors.next.slug}`}
                  className="blog-series-nav__link blog-series-nav__link--next"
                  data-related-link="next"
                  data-related-target-category={neighbors.next.category}
                  data-related-target-slug={neighbors.next.slug}
                >
                  <span className="blog-series-nav__dir">
                    {t('nextUp')} →
                  </span>
                  <span className="blog-series-nav__title">
                    {neighbors.next.title}
                  </span>
                </IntentPrefetchLink>
              ) : (
                <span />
              )}
            </nav>
          )}

          <footer className="blog-article__footer">
            <IntentPrefetchLink href={`/blog/${category}`} className="blog-back">
              ← {t('backToCategory', { category: cat?.title ?? category })}
            </IntentPrefetchLink>
          </footer>
        </div>

        {hasToc && (
          <aside className="blog-article__toc">
            <BlogToc items={outline.items} label={t('onThisPage')} surface="blog" />
          </aside>
        )}
      </main>
      <ArticleReaderTools locale={locale} share={share} readingMinutes={post.readingMinutes} />
    </EngagementProvider>
  )
}
