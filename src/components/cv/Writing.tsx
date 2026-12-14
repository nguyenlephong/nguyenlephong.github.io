import { getTranslations } from 'next-intl/server'
import Section from './Section'
import { listPosts, listStartHere } from '@/lib/blog/data'
import { listNotes, NOTE_CONTENT_LOCALES } from '@/lib/notes/data'

// Home: the bridge from the CV into the writing. The heading is Phong's own stance ("writing is how
// thinking finishes", owner-voice belief 7); the counts come from the content, and the four picks and
// their reasons are the curated blog "Start here" list, one per pillar of the profile.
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
  const notesLocale = (NOTE_CONTENT_LOCALES as readonly string[]).includes(locale) ? locale : 'en'

  return (
    <Section id="writing" title={t('title')}>
      <p className="writing-lede">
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
      <p className="writing-more">
        <a href={`/${locale}/blog`} className="writing-link" data-cross-link data-source="home_writing_all">
          {t('allPosts')} →
        </a>
        <a href={`/${notesLocale}/notes`} className="writing-link" data-cross-link data-source="home_writing_notes">
          {t('allNotes')} →
        </a>
      </p>
    </Section>
  )
}
