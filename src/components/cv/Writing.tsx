import { getTranslations } from 'next-intl/server'
import Section from './Section'
import { listPosts, listStartHere } from '@/lib/blog/data'
import { listNotes, notesArchiveLocale } from '@/lib/notes/data'
import { guessCopy, GUESS_PATH } from '@/lib/content/guess-quiz'
import { readingPathCopy, READING_PATHS_PATH } from '@/lib/content/reading-paths'
import { isContentHubLocale } from '@/lib/content/route-contract'

// Home: the bridge from the CV into the writing. The heading is Phong's own stance ("writing is how
// thinking finishes", owner-voice belief 7); the counts come from the content, and the four picks and
// their reasons are the curated blog "Start here" list, one per pillar of the profile.
// Styling is mostly borrowed (project index nodes, .case-links, two inline spacings); its only CSS is the
// title link treatment in projects.css, because the home CSS sits at its brotli budget.
const PICKS = [
  'observability-at-scale', // reliability at scale
  'the-outbox-pattern', // multi-party trust: data and events that agree
  'navigating-office-politics', // leading through change
  'cognitive-debt-ai-assisted-development', // AI as a practice with guardrails
]

export default async function Writing({ locale }: Readonly<{ locale: string }>) {
  const t = await getTranslations({ locale, namespace: 'HomeWriting' })
  const startHere = new Map(listStartHere(locale).map((item) => [item.post.slug, item]))
  const picks = PICKS.flatMap((slug) => startHere.get(slug) ?? [])
  if (picks.length === 0) return null
  const notesLocale = notesArchiveLocale(locale)

  return (
    <Section id="writing" title={t('title')}>
      <p style={{ margin: "0 0 1.5rem", maxWidth: "62ch", color: "var(--fg-muted)" }}>
        {t('lede', { posts: listPosts(locale).length, notes: listNotes(notesLocale).length })}
      </p>
      <ul className="pm-list writing-list">
        {picks.map(({ post, reason }) => (
          <li key={post.slug} className="pm-item">
            <h3 className="pm-name">
              <a
                href={`/${locale}/blog/${post.category}/${post.slug}`}
                className="writing-link"
                data-cross-link
                data-source="home_writing"
              >
                {post.title}
              </a>{' '}
              <span className="pm-period">{t('minutes', { minutes: post.readingMinutes })}</span>
            </h3>
            <p className="pm-proof">{reason}</p>
          </li>
        ))}
      </ul>
      <ul className="case-links" style={{ marginTop: "1.5rem" }}>
        {isContentHubLocale(locale) && (
          <li>
            <a href={`/${locale}${READING_PATHS_PATH}`} data-cross-link data-source="home_writing_paths">
              {readingPathCopy(locale).invite} →
            </a>
          </li>
        )}
        {isContentHubLocale(locale) && (
          <li>
            <a href={`/${locale}${GUESS_PATH}`} data-cross-link data-source="home_writing_guess">
              {guessCopy(locale).invite} →
            </a>
          </li>
        )}
        <li>
          <a href={`/${locale}/blog`} data-cross-link data-source="home_writing_all">
            {t('allPosts')} →
          </a>
        </li>
        <li>
          <a href={`/${notesLocale}/notes`} data-cross-link data-source="home_writing_notes">
            {t('allNotes')} →
          </a>
        </li>
      </ul>
    </Section>
  )
}
