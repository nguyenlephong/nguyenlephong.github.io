'use client'

import {
  Fragment,
  type KeyboardEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslations } from 'next-intl'
import { LuArrowRight, LuSearch, LuX } from 'react-icons/lu'
import SettledStatus from '@/components/explorer/SettledStatus'
import { useDebouncedValue } from '@/components/explorer/useDebouncedValue'
import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import { isPlainClick } from '@/components/navigation/plain-link'
import { useRouter } from '@/i18n/navigation'
import { track } from '@/lib/analytics'
import {
  highlightParts,
  highlightTerms,
  parseSearchQuery,
  scoreSearch,
  topMatches,
  type SearchTerm,
} from '@/lib/content/search'
import type { GlobalSearchConfig } from '@/lib/content/search-index'
import GlobalSearchStart, { type SuggestionKind } from './GlobalSearchStart'
import {
  clearRecentSearches,
  readRecentSearches,
  saveRecentSearch,
} from './recent-searches'
import { preloadSearch, type SearchEntry, type Surface } from './search-entries'
import './global-search.css'

export { preloadSearch }

const GROUP_LIMIT = 5
// Report a query once the reader pauses, not on every keystroke.
const QUERY_EVENT_DELAY = 800
// Skips mid-word prefixes but still lands before a thumb reaches the result.
const PREFETCH_DELAY = 150

const hasHit = (text: string, terms: SearchTerm[]) => highlightParts(text, terms).some(([, hit]) => hit)

function matchedTag(entry: SearchEntry, terms: SearchTerm[]): string | null {
  if (hasHit(entry.title, terms)) return null
  const tag = entry.tags.find((value) => hasHit(value, terms) && value !== entry.section)
  return tag ? `#${tag}` : null
}

function Highlight({ text, terms }: { text: string; terms: SearchTerm[] }) {
  return highlightParts(text, terms).map(([run, hit], i) =>
    hit ? (
      <mark key={i} className="gsearch__hit">
        {run}
      </mark>
    ) : (
      <Fragment key={i}>{run}</Fragment>
    ),
  )
}

interface GlobalSearchDialogProps {
  open: boolean
  onClose: () => void
  config: GlobalSearchConfig
}

/**
 * Modal combobox over the blog and notes indexes. Native `<dialog>` gives the
 * modal semantics, the focus trap and Escape; results are one grouped listbox.
 */
export default function GlobalSearchDialog({ open, onClose, config }: GlobalSearchDialogProps) {
  const t = useTranslations('Nav.search')
  const router = useRouter()
  const baseId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [entries, setEntries] = useState<SearchEntry[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [recent, setRecent] = useState<string[]>([])
  const [active, setActive] = useState({ query: '', index: 0 })
  const settledQuery = useDebouncedValue(query, QUERY_EVENT_DELAY)
  const prefetchQuery = useDebouncedValue(query, PREFETCH_DELAY)
  const reportedRef = useRef('')

  // Runs on every open, so a load that failed offline is tried again; a loaded index is cached.
  useEffect(() => {
    if (!open) return
    let live = true
    void preloadSearch(config).then((loaded) => {
      if (!live) return
      if (loaded) setEntries(loaded)
      setFailed(!loaded)
    })
    return () => {
      live = false
    }
  }, [config, open])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      setRecent(readRecentSearches())
      dialog.showModal()
      inputRef.current?.select()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  const terms = useMemo(() => parseSearchQuery(query, config.locale), [config.locale, query])
  const lit = useMemo(() => highlightTerms(terms, config.locale), [config.locale, terms])
  const groups = useMemo(() => {
    const ranked = (['blog', 'notes'] as const).map((surface: Surface) => {
      const all =
        terms.length && entries
          ? topMatches(entries.filter((entry) => entry.surface === surface), terms, Infinity)
          : []
      return { surface, all, best: all[0] ? scoreSearch(all[0].index, terms) : 0 }
    })
    // The group with the stronger top hit leads; blog wins a tie.
    ranked.sort((a, b) => b.best - a.best)
    let offset = 0
    return ranked.map(({ surface, all }) => {
      const group = { surface, items: all.slice(0, GROUP_LIMIT), total: all.length, offset }
      offset += group.items.length
      return group
    })
  }, [entries, terms])

  const options = groups.flatMap((group) => group.items)
  const total = groups.reduce((sum, group) => sum + group.total, 0)
  const activeIndex = active.query === query ? Math.min(active.index, options.length - 1) : 0
  const optionId = (index: number) => `${baseId}-option-${index}`
  const listId = `${baseId}-list`
  const hasResults = options.length > 0
  const trimmed = query.trim()
  const activeHref = hasResults ? options[activeIndex]?.href : undefined

  useEffect(() => {
    if (!hasResults) return
    document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: 'nearest' })
    // optionId only depends on the stable baseId.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, hasResults])

  // The top result is the likely tap, so its page starts loading once typing pauses.
  useEffect(() => {
    if (!activeHref || prefetchQuery !== query) return
    router.prefetch(activeHref, { locale: config.locale })
  }, [activeHref, config.locale, prefetchQuery, query, router])

  useEffect(() => {
    const settled = settledQuery.trim()
    if (!entries || !settled || settled !== trimmed || reportedRef.current === settled) return
    reportedRef.current = settled
    track('global_search_query', { query_length: settled.length, result_count: total })
    if (!total) track('global_search_no_results', { query_length: settled.length })
  }, [entries, settledQuery, trimmed, total])

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!hasResults) return
    // Japanese, Chinese and Korean input uses Enter and the arrows to pick a word. Vietnamese
    // Telex also counts as composing, but there Enter means "open".
    if (event.nativeEvent.isComposing && config.locale !== 'vi') return
    const last = options.length - 1
    const move = (index: number) => {
      event.preventDefault()
      setActive({ query, index })
    }
    if (event.key === 'ArrowDown') move(activeIndex >= last ? 0 : activeIndex + 1)
    else if (event.key === 'ArrowUp') move(activeIndex <= 0 ? last : activeIndex - 1)
    else if (event.key === 'Home' && event.ctrlKey) move(0)
    else if (event.key === 'End' && event.ctrlKey) move(last)
    else if (event.key === 'Enter') {
      event.preventDefault()
      document.getElementById(optionId(activeIndex))?.click()
    }
  }

  // Cmd or Ctrl click opens a result in a new tab: the list stays for the next one.
  const newTab = useRef(false)
  const leave = () => {
    if (!newTab.current) onClose()
  }

  const onSuggestion = (kind: SuggestionKind, position?: number) => {
    track('global_search_suggestion_click', position ? { kind, position } : { kind })
    if (kind !== 'recent') leave()
  }

  let status: string
  // A failed refresh does not matter while an earlier load still answers.
  if (!entries) status = failed ? t('error') : t('loading')
  else if (!trimmed) status = t('hint')
  else if (!hasResults) status = t('empty', { query: trimmed })
  else status = t('results', { count: total })

  return (
    <dialog
      ref={dialogRef}
      className="gsearch"
      aria-label={t('dialogLabel')}
      aria-modal="true"
      onClose={onClose}
      onClickCapture={(event) => {
        newTab.current = !isPlainClick(event)
      }}
      onKeyDown={(event) => {
        // The dialog's own cancel closes it; the open mobile menu beneath must not see this Escape.
        if (event.key === 'Escape') event.stopPropagation()
      }}
      onMouseDown={(event) => {
        // A press on the backdrop lands on the dialog element itself.
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="gsearch__bar">
        <LuSearch className="gsearch__icon" aria-hidden="true" />
        <input
          ref={inputRef}
          className="gsearch__input"
          type="text"
          inputMode="search"
          role="combobox"
          aria-label={t('label')}
          aria-expanded={hasResults}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={hasResults ? optionId(activeIndex) : undefined}
          placeholder={t('placeholder')}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <button type="button" className="gsearch__close" onClick={onClose} aria-label={t('close')}>
          <LuX aria-hidden="true" />
        </button>
      </div>
      <p className="gsearch__status" aria-hidden="true">
        {status}
      </p>
      <SettledStatus text={status} />
      <div
        className="gsearch__list"
        onTouchMove={() => {
          // Scrolling the results on a phone puts the keyboard away, as native search does.
          if (document.activeElement === inputRef.current) inputRef.current?.blur()
        }}
      >
        <div id={listId} role="listbox" aria-label={t('dialogLabel')}>
          {groups.map(({ surface, items, offset }) =>
            items.length === 0 ? null : (
              <ul key={surface} role="group" aria-labelledby={`${baseId}-${surface}`} className="gsearch__group">
                <li role="presentation" id={`${baseId}-${surface}`} className="gsearch__group-label">
                  {t(surface)}
                </li>
                {items.map((entry, i) => {
                  const index = offset + i
                  return (
                    <li key={entry.href} role="none">
                      <IntentPrefetchLink
                        id={optionId(index)}
                        href={entry.href}
                        locale={config.locale}
                        role="option"
                        aria-selected={index === activeIndex}
                        tabIndex={-1}
                        className="gsearch__option"
                        onMouseMove={() => {
                          if (index !== activeIndex) setActive({ query, index })
                        }}
                        onClick={() => {
                          track('global_search_result_click', {
                            surface: entry.surface,
                            position: index + 1,
                            query_length: trimmed.length,
                          })
                          setRecent(saveRecentSearch(trimmed))
                          leave()
                        }}
                      >
                        <span className="gsearch__title">
                          <Highlight text={entry.title} terms={lit} />
                        </span>
                        {entry.summary && (
                          <span className="gsearch__summary">
                            <Highlight text={entry.summary} terms={lit} />
                          </span>
                        )}
                        <span className="gsearch__section">
                          {[
                            entry.section,
                            // Says why a post with no visible match is here.
                            matchedTag(entry, lit),
                            t('minutes', { count: entry.minutes }),
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </IntentPrefetchLink>
                    </li>
                  )
                })}
              </ul>
            ),
          )}
        </div>
        {groups.some((group) => group.total > group.items.length) && (
          <nav className="gsearch__more" aria-label={t('results', { count: total })}>
            {groups.map(({ surface, items, total: count }) =>
              count > items.length ? (
                // A plain link: on the archive itself it loads the page again, so the list reads the new `q`.
                <a
                  key={surface}
                  className="gsearch__see-all"
                  href={`/${config.locale}/${surface}?q=${encodeURIComponent(trimmed)}`}
                  onClick={() => {
                    setRecent(saveRecentSearch(trimmed))
                    onSuggestion('see_all')
                  }}
                >
                  {t('seeAll', { count, surface: t(surface) })}
                  <LuArrowRight aria-hidden="true" />
                </a>
              ) : null,
            )}
          </nav>
        )}
        {(!trimmed || (entries && !hasResults)) && (
          <GlobalSearchStart
            config={config}
            entries={entries}
            mode={trimmed ? 'empty' : 'start'}
            recent={recent}
            onRecent={(value) => {
              setQuery(value)
              onSuggestion('recent')
              inputRef.current?.focus()
            }}
            onClearRecent={() => {
              clearRecentSearches()
              setRecent([])
            }}
            onNavigate={onSuggestion}
          />
        )}
      </div>
    </dialog>
  )
}
