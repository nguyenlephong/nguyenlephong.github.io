import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { hasLocale } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { LOCALE_LABELS, routing } from '@/i18n/routing'
import { PROFILE_URL, SITE_URL } from '@/app/seo.config'
import { buildArticleDescription } from '@/lib/seo/article-description'
import {
  breadcrumbLd,
  buildArticleMetadata,
  faqLd,
  reviewedPageLd,
} from '@/lib/seo/article-seo'
import { feedAlternateTypes } from '@/lib/seo/content-feeds'
import { canonicalFor, resolveContentLocale } from '@/lib/seo/locale'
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
import { linkedSlugs } from '@/lib/content/mention-text'
import { listMentions } from '@/lib/content/mentions'
import { rankRelated } from '@/lib/content/related'
import { getCategoryNeighbors } from '@/lib/blog/neighbors'
import type { BlogPostMeta } from '@/lib/blog/types'
import {
  articleDek,
  articleTagLinks,
} from '@/lib/blog/article-header'
import { buildArticleOutline, MIN_OUTLINE_ITEMS } from '@/lib/content/article-outline'
import { CONTENT_HUB_LOCALES, isContentHubLocale } from '@/lib/content/route-contract'
import { blogPostCoverUrl } from '@/lib/og/article-cover'
import BlogContent from '@/components/article/BlogContent'
import BlogToc from '@/components/article/BlogToc'
import ArticleReaderTools from '@/components/article/ArticleReaderTools'
import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import BlogReadingTracker from '@/components/article/BlogReadingTracker'
import ContentHubReadingTracker from '@/components/article/ContentHubReadingTracker'
import { EngagementProvider } from '@/components/article/EngagementProvider'
import BlogViewCount from '@/components/article/BlogViewCount'
import BlogShareDock from '@/components/article/BlogShareDock'
import ArticleMentions from '@/components/content/ArticleMentions'
import ArticlePathNav from '@/components/content/ArticlePathNav'
import ArticleRelatedLinks from '@/components/content/ArticleRelatedLinks'
import { ArticleAuthorBox, ArticleByline } from '@/components/content/ArticleAuthor'
import {
  ArticleFaq,
  ArticlePrevNext,
  ArticleReactions,
  ArticleTags,
} from '@/components/content/ArticleParts'
import LocalizedArticleFallback from '@/components/content/LocalizedArticleFallback'
import JsonLd from '@/components/seo/JsonLd'
import '../../blog.css'
import ArticleDates from '@/components/content/ArticleDates'

type Props = {
  params: Promise<{ locale: string; category: string; slug: string }>
}

export function generateStaticParams() {
  if (process.env.NODE_ENV === 'development') return []
  return listBlogArticleRouteParams()
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, category, slug } = await params
  const contentLocales = getPostContentLocales(slug)
  const { canonicalLocale, hasLocalizedContent } = resolveContentLocale(locale, contentLocales)
  const post = loadPost(slug, canonicalLocale)
  if (!post || post.category !== category) return { title: 'Post not found' }

  const legacyFallback = getLegacyBlogLocaleFallback(locale, category, slug)

  return {
    ...buildArticleMetadata({
      article: post,
      path: `/blog/${category}/${slug}`,
      canonicalLocale,
      contentLocales,
      hasLocalizedContent,
      authors: [SITE_URL],
      feedTypes: await feedAlternateTypes('blog', canonicalLocale),
    }),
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

function neighborLink({ category, slug, title }: BlogPostMeta) {
  return { href: `/blog/${category}/${slug}`, title }
}

export default async function BlogPostPage({ params }: Props) {
  const { locale, category, slug } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)

  const contentLocales = getPostContentLocales(slug)
  const { canonicalLocale, hasLocalizedContent } = resolveContentLocale(locale, contentLocales)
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
        requestedLocale={locale}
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
  const tSite = await getTranslations({ locale, namespace: 'SiteIndex' })
  const outline = buildArticleOutline(post.html)
  // The FAQ renders after the body, so the contents list has to be told about it.
  if (post.faqs?.length) outline.items.push({ id: 'blog-faq-heading', text: t('faqHeading'), level: 2 })
  const hasToc = outline.items.length >= MIN_OUTLINE_ITEMS
  const seriesLabel = series
    ? seriesMeta?.title ?? t(`seriesNames.${series.series}`)
    : null
  const canonical = canonicalFor(canonicalLocale, `/blog/${category}/${slug}`)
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
  const mentions = isContentHubLocale(locale) ? listMentions(slug, locale, adjacentSlugs) : []
  const relatedPosts = rankRelated(post, localePosts, {
    // The body's own links count too: a suggestion at the end should be one the reader has not met.
    exclude: new Set([...adjacentSlugs, ...mentions.map((mention) => mention.slug), ...linkedSlugs(post.html)]),
  })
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
  }))

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': canonical + '#article',
    headline: post.title,
    description,
    inLanguage: canonicalLocale,
    url: canonical,
    image: blogPostCoverUrl(slug),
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
        resolveContentLocale(canonicalLocale, getPostContentLocales(relatedPost.slug))
          .canonicalLocale,
        `/blog/${relatedPost.category}/${relatedPost.slug}`,
      ),
      image: blogPostCoverUrl(relatedPost.slug),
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
            // Some editions carry words ("First e-book edition, April 2025"); schema.org wants a date.
            datePublished: /^\d{4}(-\d\d){0,2}$/.test(post.book.published ?? '')
              ? post.book.published
              : undefined,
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

  const breadcrumbs = [
    { name: t('title'), item: canonicalFor(canonicalLocale, '/blog') },
    seriesMeta && seriesHubLocale
      ? {
          name: seriesMeta.title,
          item: canonicalFor(seriesHubLocale, `/blog/series/${seriesMeta.id}`),
        }
      : {
          name: cat?.title ?? category,
          item: canonicalFor(canonicalLocale, `/blog/${category}`),
        },
    { name: post.title, item: canonical },
  ]

  const prevNext = (
    <ArticlePrevNext
      label={seriesLabel ?? cat?.title ?? category}
      previousLabel={t('previously')}
      nextLabel={t('nextUp')}
      prev={neighbors.prev && neighborLink(neighbors.prev)}
      next={neighbors.next && neighborLink(neighbors.next)}
    />
  )

  return (
    <EngagementProvider category={category} slug={slug}>
      <main
        className={`blog-article blog-article--${cat?.accent ?? 'ocean'}${
          hasToc ? ' blog-article--with-toc' : ''
        }`}
        data-content-locales={contentLocales.join(' ')}
        data-content-locale-fallback="/blog"
      >
        <JsonLd data={articleLd} />
        <JsonLd
          data={reviewedPageLd({ article: post, canonical, description, locale: canonicalLocale })}
        />
        <JsonLd data={breadcrumbLd(breadcrumbs)} />
        <JsonLd data={faqLd(post.faqs, canonical)} />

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
              <nav className="blog-breadcrumb" aria-label={tSite('breadcrumbLabel')}>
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
                  <ArticleDates locale={locale} date={post.date} updated={post.updated} />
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

              <ArticleFaq
                headingId="blog-faq-heading"
                heading={t('faqHeading')}
                faqs={post.faqs}
                locale={locale}
              />

              <ArticleTags locale={locale} links={tagLinks} />

              <ArticleReactions t={t} surface="blog" category={category} slug={slug} />

              {isSiteOwner && (
                <ArticleAuthorBox locale={locale} name={post.author} feed="blog" />
              )}
            </div>
          </div>

          <ArticlePathNav slug={slug} locale={locale} />

          {/* Part 2 is what a reader of part 1 came for; outside a series the neighbours are only the next by date. */}
          {seriesLabel && prevNext}

          <ArticleMentions heading={t('mentionsHeading')} items={mentions} />

          <ArticleRelatedLinks
            heading={t('relatedHeading')}
            intro={t('relatedIntro')}
            items={relatedItems}
          />

          {!seriesLabel && prevNext}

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
