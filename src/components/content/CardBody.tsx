import { LuEye } from 'react-icons/lu'
import { formatContentDate } from '@/lib/content/format-date'
import { formatCount } from '@/lib/firebase/postStats'

interface CardBodyProps {
  /** Translated category or topic name shown as a chip */
  kicker: string
  /** `h2` when the list sits right under the page title. */
  heading?: 'h2' | 'h3'
  title: string
  summary: string
  date: string
  /** Active locale, used to format the publish date */
  locale: string
  /** Pre-translated reading-time string, e.g. "12 min read" */
  readingLabel: string
  /** View count injected client-side; shown only when >= 100 */
  viewCount?: number
  /** Translated "views" label */
  viewsLabel?: string
}

/** Text of a blog or note card. No client code: `BlogPostCard` also renders on the server. */
export default function CardBody({
  kicker,
  heading: Heading = 'h3',
  title,
  summary,
  date,
  locale,
  readingLabel,
  viewCount,
  viewsLabel,
}: CardBodyProps) {
  return (
    <div className="blog-card__body">
      <span className="blog-card__kicker">{kicker}</span>
      <Heading className="blog-card__title">{title}</Heading>
      <p className="blog-card__summary">{summary}</p>
      <div className="blog-card__meta">
        <time dateTime={date}>{formatContentDate(date, locale)}</time>
        <span aria-hidden="true">·</span>
        <span>{readingLabel}</span>
        {typeof viewCount === 'number' && viewCount >= 100 && (
          <>
            <span aria-hidden="true">·</span>
            <span className="blog-card__views">
              <LuEye aria-hidden="true" />
              {formatCount(viewCount)}{viewsLabel ? ` ${viewsLabel}` : ''}
            </span>
          </>
        )}
      </div>
    </div>
  )
}
