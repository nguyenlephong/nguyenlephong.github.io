'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import { track } from '@/lib/analytics'
import type { GlobalSearchConfig } from '@/lib/content/search-index'
import { askArticles, dismissArticles } from './ask-articles'
import { joinStops, loadOwnPath, MAX_STOPS, moveStop, ownHash, readOwnHash, saveOwnPath, type OwnStop } from './own-path'
import PathActions, { type PathActionWords } from './PathActions'
import { fillWords } from './paths-math'

export interface OwnPathWords {
  find: string
  none: string
  failed: string
  add: string
  up: string
  down: string
  remove: string
  full: string
  given: string
  gone: string
  keep: string
  back: string
  noRoom: string
  total: string
  minutes: string
  name: string
}

interface OwnPathProps {
  config: GlobalSearchConfig
  words: OwnPathWords
  actions: PathActionWords
}

const PAUSE_MS = 180

/** The last line of the map: articles the reader picks and puts in order, or a path a friend has sent. */
export default function OwnPath({ config, words, actions }: Readonly<OwnPathProps>) {
  const box = useRef<HTMLDivElement>(null)
  const [mine, setMine] = useState<OwnStop[]>([])
  /** From a link. It is shown in place of the reader's own path and never saved over it. */
  const [given, setGiven] = useState<OwnStop[]>([])
  const [gone, setGone] = useState(false)
  /** The articles of a link could not be loaded yet. */
  const missed = useRef(false)
  const [round, setRound] = useState(0)
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<OwnStop[] | 'failed'>()
  const stops = given.length > 0 ? given : mine

  useEffect(() => dismissArticles, [])

  useEffect(() => {
    const enter = async () => {
      const slugs = readOwnHash(window.location.hash)
      if (slugs.length === 0) return
      if (!missed.current) box.current?.closest('section')?.scrollIntoView({ block: 'start' })
      const articles = await askArticles(config, { slugs })
      missed.current = !articles
      if (!articles) return setFound('failed')
      const sent = slugs.flatMap((slug) => articles.find((article) => article.slug === slug) ?? [])
      setGone(sent.length === 0)
      setGiven(sent)
    }
    const frame = window.requestAnimationFrame(() => {
      setMine(loadOwnPath(config.locale))
      void enter()
    })
    const linked = () => {
      if (window.location.hash.startsWith('#own=')) void enter()
      if (window.location.hash !== '#own') return
      setGiven([])
      setGone(false)
    }
    window.addEventListener('hashchange', linked)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('hashchange', linked)
    }
  }, [config, round])

  useEffect(() => {
    let current = true
    const wait = window.setTimeout(async () => {
      if (!query.trim()) return setFound((before) => (before === 'failed' ? before : undefined))
      const articles = await askArticles(config, { query })
      if (!current) return
      setFound(articles ?? 'failed')
      if (articles && missed.current) setRound((before) => before + 1)
    }, PAUSE_MS)
    return () => {
      current = false
      window.clearTimeout(wait)
    }
  }, [config, query])

  const change = (next: OwnStop[], action: 'add' | 'move' | 'remove' | 'keep') => {
    setMine(next)
    saveOwnPath(config.locale, next)
    track('paths_own', { action, stops: next.length })
  }
  const merged = joinStops(mine, given)
  const has = (slug: string) => mine.some((stop) => stop.slug === slug)
  const without = (slug: string) => mine.filter((stop) => stop.slug !== slug)
  const total = fillWords(words.total, { count: stops.length, minutes: stops.reduce((sum, { minutes }) => sum + minutes, 0) })
  const matches = Array.isArray(found) ? found : []
  const status =
    found === 'failed'
      ? words.failed
      : found && matches.length === 0
        ? words.none
        : mine.length >= MAX_STOPS
          ? fillWords(words.full, { count: MAX_STOPS })
          : ''

  return (
    <div className="paths__own" ref={box} tabIndex={-1}>
      {gone && <p className="paths__given">{words.gone}</p>}
      {given.length > 0 ? (
        <p className="paths__given">
          {words.given}{' '}
          {merged.length <= MAX_STOPS ? (
            <button
              type="button"
              onClick={() => {
                change(merged, 'keep')
                setGiven([])
                window.history.replaceState(window.history.state, '', '#own')
              }}
            >
              {words.keep}
            </button>
          ) : (
            fillWords(words.noRoom, { mine: mine.length, count: MAX_STOPS })
          )}{' '}
          {mine.length > 0 && <a href="#own">{words.back}</a>}
        </p>
      ) : (
        <>
          <label className="paths__find">
            <span>{words.find}</span>
            <input type="search" value={query} autoComplete="off" onChange={({ target }) => setQuery(target.value)} />
          </label>
          <ul className="paths__found">
            {matches.map((article) => (
              <li key={article.slug}>
                <button
                  type="button"
                  aria-label={fillWords(words.add, { title: article.title })}
                  aria-pressed={has(article.slug)}
                  onClick={() => {
                    if (has(article.slug)) change(without(article.slug), 'remove')
                    else if (mine.length < MAX_STOPS) change([...mine, article], 'add')
                  }}
                >
                  <span>{article.title}</span>
                  <small>{fillWords(words.minutes, { minutes: article.minutes })}</small>
                </button>
              </li>
            ))}
          </ul>
          <p className="paths__found-none" role="status">
            {status}
          </p>
        </>
      )}

      {stops.length > 0 && (
        <>
          <p className="paths__total">{total}</p>
          <PathActions
            id="own"
            hash={ownHash(stops)}
            sentence={`${words.name}: ${total}.`}
            readings={stops.map(({ title, href, minutes }) => ({ title, url: `/${config.locale}${href}`, note: '', minutes }))}
            words={actions}
          />
          <ol className="paths__stops">
            {stops.map(({ slug, href, title, minutes }, index) => (
              <li key={slug} className="paths__stop" style={{ '--minutes': minutes } as CSSProperties}>
                <IntentPrefetchLink
                  href={href}
                  locale={config.locale}
                  className="paths__link"
                  data-cross-link
                  data-source="paths_own"
                >
                  {title}
                </IntentPrefetchLink>
                {given.length === 0 && (
                  <p className="paths__order">
                    <button
                      type="button"
                      aria-disabled={index === 0}
                      aria-label={`${words.up}: ${title}`}
                      onClick={() => change(moveStop(mine, slug, -1), 'move')}
                    >
                      {words.up}
                    </button>
                    <button
                      type="button"
                      aria-disabled={index === stops.length - 1}
                      aria-label={`${words.down}: ${title}`}
                      onClick={() => change(moveStop(mine, slug, 1), 'move')}
                    >
                      {words.down}
                    </button>
                    <button
                      type="button"
                      aria-label={`${words.remove}: ${title}`}
                      onClick={() => {
                        change(without(slug), 'remove')
                        // The button goes with its stop.
                        box.current?.focus({ preventScroll: true })
                      }}
                    >
                      {words.remove}
                    </button>
                  </p>
                )}
                <span className="paths__minutes">{fillWords(words.minutes, { minutes })}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}
