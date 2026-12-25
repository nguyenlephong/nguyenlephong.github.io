'use client'

import { useEffect, useState } from 'react'
import type { GlobalSearchConfig } from '@/lib/content/search-index'
import { askArticles } from './ask-articles'
import { MAX_STOPS, type OwnStop } from './own-path'
import { fillWords } from './paths-math'

export interface FindWords {
  find: string
  none: string
  failed: string
  add: string
  full: string
  minutes: string
}

interface FindArticlesProps {
  config: GlobalSearchConfig
  words: FindWords
  picked: readonly OwnStop[]
  onPick: (article: OwnStop) => void
  /** The articles could not be loaded before the reader typed anything. */
  failed: boolean
  onLoaded: () => void
}

const PAUSE_MS = 180

/** Looks articles up as the reader types. A picked one stays in the list, so its button does not go away. */
export default function FindArticles({ config, words, picked, onPick, failed, onLoaded }: Readonly<FindArticlesProps>) {
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<OwnStop[] | 'failed'>()

  useEffect(() => {
    let current = true
    const wait = window.setTimeout(async () => {
      if (!query.trim()) return setFound(undefined)
      const articles = await askArticles(config, { query })
      if (!current) return
      setFound(articles ?? 'failed')
      if (articles) onLoaded()
    }, PAUSE_MS)
    return () => {
      current = false
      window.clearTimeout(wait)
    }
  }, [config, onLoaded, query])

  let status = ''
  if (found === 'failed' || (failed && !found)) status = words.failed
  else if (found?.length === 0) status = words.none
  else if (picked.length >= MAX_STOPS) status = fillWords(words.full, { count: MAX_STOPS })

  return (
    <>
      <label className="paths__find">
        <span>{words.find}</span>
        <input type="search" value={query} autoComplete="off" onChange={({ target }) => setQuery(target.value)} />
      </label>
      <ul className="paths__found">
        {Array.isArray(found) &&
          found.map((article) => (
            <li key={article.slug}>
              <button
                type="button"
                aria-label={fillWords(words.add, { title: article.title })}
                aria-pressed={picked.some(({ slug }) => slug === article.slug)}
                onClick={() => onPick(article)}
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
  )
}
