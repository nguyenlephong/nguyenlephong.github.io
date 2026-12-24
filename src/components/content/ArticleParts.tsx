import BlogReactions from '@/components/article/BlogReactions'
import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import type { ArticleTagLink } from '@/lib/blog/article-header'
import { localizeArticleHtmlLinks } from '@/lib/content/article-html'
import type { Faq } from '@/lib/content/types'

/**
 * Server-rendered sections that blog posts and notes share. Each page decides
 * where a section goes; a section with nothing to show renders nothing.
 */

interface ArticleFaqProps {
  headingId: string
  heading: string
  faqs: readonly Faq[] | undefined
  locale: string
}

export function ArticleFaq({ headingId, heading, faqs, locale }: ArticleFaqProps) {
  return faqs && faqs.length > 0 && (
    <section className="blog-faq" aria-labelledby={headingId}>
      <h2 id={headingId} className="blog-faq__heading">
        {heading}
      </h2>
      <dl className="blog-faq__list">
        {faqs.map((f, i) => (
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
  )
}

interface ArticleTagsProps {
  locale: string
  links: readonly ArticleTagLink[]
}

export function ArticleTags({ locale, links }: ArticleTagsProps) {
  return links.length > 0 && (
    <ul className="blog-article__tags blog-article__tags--links">
      {links.map(({ tag, href }) => (
        <li key={tag}>
          <a href={`/${locale}${href}`} data-tag-link={tag}>
            {tag}
          </a>
        </li>
      ))}
    </ul>
  )
}

interface ArticleReactionsProps {
  /** Translator of the page's own namespace (`Pages.blog` or `Pages.notes`). */
  t: (key: string) => string
  surface: 'blog' | 'notes'
  category: string
  slug: string
}

export function ArticleReactions({ t, surface, category, slug }: ArticleReactionsProps) {
  return (
    <BlogReactions
      prompt={t('engagement.reactionsPrompt')}
      surface={surface}
      category={category}
      slug={slug}
      reactionLabels={{
        like: t('engagement.reactions.like'),
        love: t('engagement.reactions.love'),
        insightful: t('engagement.reactions.insightful'),
        clap: t('engagement.reactions.clap'),
      }}
    />
  )
}

interface ArticleNeighbor {
  /** Locale-less path, for example `/notes/some-slug`. */
  href: string
  title: string
  category: string
  slug: string
}

interface ArticlePrevNextProps {
  label: string
  previousLabel: string
  nextLabel: string
  prev: ArticleNeighbor | null
  next: ArticleNeighbor | null
}

export function ArticlePrevNext({
  label,
  previousLabel,
  nextLabel,
  prev,
  next,
}: ArticlePrevNextProps) {
  return (prev || next) && (
    <nav className="blog-series-nav" aria-label={label}>
      {prev ? (
        <IntentPrefetchLink
          href={prev.href}
          className="blog-series-nav__link blog-series-nav__link--prev"
          data-related-link="prev"
          data-related-target-category={prev.category}
          data-related-target-slug={prev.slug}
        >
          <span className="blog-series-nav__dir">← {previousLabel}</span>
          <span className="blog-series-nav__title">{prev.title}</span>
        </IntentPrefetchLink>
      ) : (
        <span />
      )}
      {next ? (
        <IntentPrefetchLink
          href={next.href}
          className="blog-series-nav__link blog-series-nav__link--next"
          data-related-link="next"
          data-related-target-category={next.category}
          data-related-target-slug={next.slug}
        >
          <span className="blog-series-nav__dir">{nextLabel} →</span>
          <span className="blog-series-nav__title">{next.title}</span>
        </IntentPrefetchLink>
      ) : (
        <span />
      )}
    </nav>
  )
}
