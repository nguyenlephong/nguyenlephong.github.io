'use client'

import { useTranslations } from 'next-intl'
import { LuArrowRight, LuClock3, LuShuffle } from 'react-icons/lu'
import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import { useRouter } from '@/i18n/navigation'
import type { GlobalSearchConfig } from '@/lib/content/search-index'
import type { SearchEntry } from './search-entries'

export type SuggestionKind = 'recent' | 'pick' | 'topic' | 'paths' | 'random' | 'see_all'

interface GlobalSearchStartProps {
  config: GlobalSearchConfig
  entries: SearchEntry[] | null
  /** `empty`: the query found nothing, so recent queries step aside. */
  mode: 'start' | 'empty'
  recent: string[]
  onRecent: (query: string) => void
  onClearRecent: () => void
  onNavigate: (kind: SuggestionKind, position?: number) => void
}

const PICK_LIMIT = 4

/**
 * Two curated blog posts and the two newest notes, interleaved, so a reader
 * who came for life notes sees one in the first two rows.
 */
function picksFor(entries: SearchEntry[]): SearchEntry[] {
  const curated = entries.filter((e) => e.pick).sort((a, b) => (a.pick ?? 0) - (b.pick ?? 0))
  const notes = entries.filter((e) => e.surface === 'notes')
  const mixed = [0, 1].flatMap((i) => [curated[i], notes[i]]).filter((e): e is SearchEntry => Boolean(e))
  return [...mixed, ...notes.slice(2)].slice(0, PICK_LIMIT)
}

/**
 * What the dialog shows before the first letter, and when a query finds
 * nothing: a way back to recent queries, a few posts worth starting with,
 * every topic, and a random read. A blank sheet on a phone is where readers
 * leave; this gives them somewhere to go next.
 */
export default function GlobalSearchStart({
  config,
  entries,
  mode,
  recent,
  onRecent,
  onClearRecent,
  onNavigate,
}: GlobalSearchStartProps) {
  const t = useTranslations('Nav.search')
  const router = useRouter()
  const picks = entries ? picksFor(entries) : []
  const topics = [
    ...Object.entries(config.notesSections).map(([id, label]) => ({ href: `/notes/topics/${id}`, label })),
    ...Object.entries(config.blogSections).map(([slug, label]) => ({ href: `/blog/${slug}`, label })),
  ]

  const surprise = () => {
    if (!entries?.length) return
    const entry = entries[Math.floor(Math.random() * entries.length)]
    onNavigate('random')
    router.push(entry.href, { locale: config.locale })
  }

  return (
    <div className="gsearch__start">
      {mode === 'start' && recent.length > 0 && (
        <section className="gsearch__block" aria-labelledby="gsearch-recent">
          <div className="gsearch__block-head">
            <h2 id="gsearch-recent" className="gsearch__group-label">{t('recent')}</h2>
            <button type="button" className="gsearch__text-btn" onClick={onClearRecent}>
              {t('clearRecent')}
            </button>
          </div>
          <ul className="gsearch__chips">
            {recent.map((query) => (
              <li key={query}>
                <button type="button" className="gsearch__chip" onClick={() => onRecent(query)}>
                  <LuClock3 aria-hidden="true" />
                  {query}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* A plain-language problem rarely matches a title; the paths start from the reader's situation. */}
      <IntentPrefetchLink
        href="/paths"
        locale={config.locale}
        className="gsearch__see-all"
        onClick={() => onNavigate('paths')}
      >
        {t('paths')}
        <LuArrowRight aria-hidden="true" />
      </IntentPrefetchLink>

      {topics.length > 0 && (
        <section className="gsearch__block" aria-labelledby="gsearch-topics">
          <h2 id="gsearch-topics" className="gsearch__group-label">{t('topics')}</h2>
          <ul className="gsearch__chips gsearch__chips--scroll">
            {topics.map((topic) => (
              <li key={topic.href}>
                <IntentPrefetchLink
                  href={topic.href}
                  locale={config.locale}
                  className="gsearch__chip"
                  onClick={() => onNavigate('topic')}
                >
                  {topic.label}
                </IntentPrefetchLink>
              </li>
            ))}
          </ul>
        </section>
      )}

      {picks.length > 0 && (
        <section className="gsearch__block" aria-labelledby="gsearch-picks">
          <h2 id="gsearch-picks" className="gsearch__group-label">
            {mode === 'start' ? t('picks') : t('related')}
          </h2>
          <ul className="gsearch__group">
            {picks.map((entry, index) => (
              <li key={entry.href}>
                <IntentPrefetchLink
                  href={entry.href}
                  locale={config.locale}
                  className="gsearch__option"
                  onClick={() => onNavigate('pick', index + 1)}
                >
                  <span className="gsearch__title">{entry.title}</span>
                  {entry.summary && <span className="gsearch__summary">{entry.summary}</span>}
                  <span className="gsearch__section">
                    {[entry.section, t('minutes', { count: entry.minutes })].filter(Boolean).join(' · ')}
                  </span>
                </IntentPrefetchLink>
              </li>
            ))}
          </ul>
        </section>
      )}

      {entries && entries.length > 0 && (
        <button type="button" className="gsearch__surprise" onClick={surprise}>
          <LuShuffle aria-hidden="true" />
          {t('surprise')}
        </button>
      )}

    </div>
  )
}

