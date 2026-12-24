import { Link } from '@/i18n/navigation'
import type { Mention } from '@/lib/content/mentions'

/** Articles that link to this one, with the sentence that does. Clicks are measured by the reading tracker. */
export default function ArticleMentions({ heading, items }: Readonly<{ heading: string; items: readonly Mention[] }>) {
  if (items.length === 0) return null

  return (
    <section className="blog-related" aria-labelledby="article-mentions-heading">
      <h2 id="article-mentions-heading" className="blog-related__title">
        {heading}
      </h2>
      <ul className="blog-mentions">
        {items.map((item) => (
          <li key={item.slug}>
            <Link
              href={item.href}
              prefetch={false}
              data-related-link="mention"
              data-related-target-category={item.category}
              data-related-target-slug={item.slug}
            >
              {item.title}
            </Link>
            <p>
              {item.before}
              <b>{item.link}</b>
              {item.after}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
