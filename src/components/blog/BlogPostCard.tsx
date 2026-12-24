import CardBody from '@/components/content/CardBody'
import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import type { BlogAccent } from '@/lib/blog/types'
import type { BlogSearchItem } from '@/lib/content/search-index'

interface BlogPostCardProps {
  post: BlogSearchItem
  /** Accent family from the owning category, drives the chip color */
  accent: BlogAccent
  /** Translated category name shown as a chip */
  categoryTitle: string
  /** Active locale, used to format the publish date */
  locale: string
  /** Locale that owns the linked article body. Defaults to the active locale. */
  contentLocale?: string
  /** Pre-translated reading-time string, e.g. "12 min read" */
  readingLabel: string
  /** View count injected client-side; shown only when >= 100 */
  viewCount?: number
  /** Translated "views" label */
  viewsLabel?: string
  /** `h2` when the list sits right under the page title. */
  heading?: 'h2' | 'h3'
  /** Listing surface that produced this card click. */
  source?: string
}

/**
 * Server-rendered card. `blog_card_click` is reported by one delegated
 * listener (`BlogCardClickTracker`) reading the `data-blog-card*` attributes.
 */
export default function BlogPostCard({
  post,
  accent,
  categoryTitle,
  locale,
  contentLocale = locale,
  readingLabel,
  viewCount,
  viewsLabel,
  heading,
  source = 'blog_list',
}: BlogPostCardProps) {
  return (
    <article className={`blog-card blog-card--${accent}`}>
      <IntentPrefetchLink
        href={`/blog/${post.category}/${post.slug}`}
        locale={contentLocale}
        className="blog-card__link"
        data-blog-card={post.slug}
        data-blog-card-category={post.category}
        data-blog-card-source={source}
      >
        <CardBody
          kicker={categoryTitle}
          heading={heading}
          title={post.title}
          summary={post.summary}
          date={post.date}
          locale={locale}
          readingLabel={readingLabel}
          viewCount={viewCount}
          viewsLabel={viewsLabel}
        />
      </IntentPrefetchLink>
    </article>
  )
}
