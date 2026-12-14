import { getTranslations } from 'next-intl/server'
import { LuArrowRight } from 'react-icons/lu'
import { APP_ROUTE } from '@/app/app.const'
import { email, social } from '@/content/social'
import { feedLocales, feedPath, type FeedKind } from '@/lib/seo/content-feeds'
import { canonicalFor } from '@/lib/seo/locale'

interface ArticleAuthorProps {
  locale: string
  name: string
}

interface ArticleAuthorBoxProps extends ArticleAuthorProps {
  /** The collection the article belongs to: its feed is offered to follow. */
  feed: FeedKind
}

/**
 * Server-rendered byline and author box for posts and notes. Role, claim and bio
 * reuse the homepage `Hero` strings so one fact keeps one wording. Clicks are
 * measured by the delegated listener in `useRelatedLinkClickTracking`
 * (`data-author-link`), so neither piece ships client JavaScript.
 */
export async function ArticleByline({ locale, name }: ArticleAuthorProps) {
  const [t, hero] = await Promise.all([
    getTranslations({ locale, namespace: 'Author' }),
    getTranslations({ locale, namespace: 'Hero' }),
  ])

  return (
    <span className="article-byline">
      {t.rich('byline', {
        name,
        role: hero('role'),
        author: (chunks) => (
          <a href={`/${locale}`} rel="author" data-author-link="byline">
            {chunks}
          </a>
        ),
      })}
    </span>
  )
}

export async function ArticleAuthorBox({ locale, name, feed }: ArticleAuthorBoxProps) {
  const [t, hero] = await Promise.all([
    getTranslations({ locale, namespace: 'Author' }),
    getTranslations({ locale, namespace: 'Hero' }),
  ])

  return (
    <section className="article-author" aria-labelledby="article-author-heading">
      <h2 id="article-author-heading" className="article-author__heading">
        {t('heading')}
      </h2>
      <p className="article-author__name">
        <a href={`/${locale}`} rel="author" data-author-link="cv">
          {name}
        </a>
      </p>
      <ul className="article-author__roles">
        <li>{hero('role')} @ Zalo PC</li>
        <li>
          {hero('cofounder')} @ BonBon Mobility
        </li>
      </ul>
      <p className="article-author__claim">{hero('claim')}</p>
      <p className="article-author__bio">{hero('bio')}</p>
      <ul className="article-author__links">
        <li>
          <a
            href={`/${locale}`}
            className="article-author__primary"
            data-author-link="cv"
          >
            {t('cvLink')} <LuArrowRight size={14} aria-hidden="true" />
          </a>
        </li>
        <li>
          <a
            href={APP_ROUTE.CV_PDF}
            target="_blank"
            rel="noopener noreferrer"
            data-author-link="resume"
          >
            {hero('downloadResume')}
          </a>
        </li>
        <li>
          <a href={`mailto:${email}`} data-author-link="email">
            {hero('getInTouch')}
          </a>
        </li>
      </ul>
      {feedLocales(feed).includes(locale) && (
        <FollowLinks
          label={t(feed === 'notes' ? 'followNotes' : 'followBlog')}
          feedUrl={canonicalFor(locale, feedPath(feed))}
        />
      )}
    </section>
  )
}

// Readers who just finished a piece are the ones most likely to want the next. One-click subscribe links
// for the two big feed readers, the raw feed for any other, and LinkedIn for readers who live there.
function FollowLinks({ label, feedUrl }: Readonly<{ label: string; feedUrl: string }>) {
  const encoded = encodeURIComponent(feedUrl)
  return (
    <ul className="article-author__links article-author__follow">
      <li className="article-author__follow-label">{label}</li>
      <li>
        <a href={`https://feedly.com/i/subscription/feed/${encoded}`} target="_blank" rel="noopener noreferrer" data-author-link="feedly">
          Feedly
        </a>
      </li>
      <li>
        <a href={`https://www.inoreader.com/?add_feed=${encoded}`} target="_blank" rel="noopener noreferrer" data-author-link="inoreader">
          Inoreader
        </a>
      </li>
      <li>
        <a href={feedUrl} type="application/rss+xml" data-author-link="rss">
          RSS
        </a>
      </li>
      <li>
        <a href={social.linkedin} target="_blank" rel="noopener noreferrer" data-author-link="linkedin">
          LinkedIn
        </a>
      </li>
    </ul>
  )
}
