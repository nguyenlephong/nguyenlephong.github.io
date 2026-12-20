'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchVersionedSearchIndex, type SearchIndex } from '@/lib/content/search-index'

type SearchStatus = 'idle' | 'loading' | 'ready' | 'error'

interface SearchIndexState<Card> {
  /** Every card of the corpus once loaded, null before that. */
  searchCards: Card[] | null
  searchStatus: SearchStatus
  loadSearchIndex: () => Promise<void>
}

/**
 * Loads the full-corpus search index on demand. Repeated calls share one
 * request, and a new URL aborts the old one. `toCard` must be stable (useCallback).
 */
export function useSearchIndex<Item, Card>(
  url: string,
  isIndex: (value: unknown) => value is SearchIndex<Item>,
  toCard: (item: Item) => Card,
): SearchIndexState<Card> {
  const [loaded, setLoaded] = useState<{ cards: Card[]; url: string } | null>(null)
  const searchCards = loaded?.url === url ? loaded.cards : null
  const [searchStatus, setSearchStatus] = useState<SearchStatus>('idle')
  const loadRef = useRef<{ controller: AbortController; promise: Promise<void>; url: string } | null>(null)

  const loadSearchIndex = useCallback((): Promise<void> => {
    if (searchCards) return Promise.resolve()
    if (loadRef.current?.url === url) return loadRef.current.promise

    loadRef.current?.controller.abort()
    const controller = new AbortController()
    const isStale = (): boolean => controller.signal.aborted || loadRef.current?.controller !== controller

    setSearchStatus('loading')
    const promise = (async () => {
      try {
        const payload = await fetchVersionedSearchIndex<SearchIndex<Item>>(url, isIndex, controller.signal)
        if (!payload) throw new Error('Invalid or stale search index')
        if (isStale()) return
        setLoaded({ url, cards: payload.items.map(toCard) })
        setSearchStatus('ready')
      } catch {
        if (!isStale()) setSearchStatus('error')
      }
    })().finally(() => {
      if (loadRef.current?.controller === controller) loadRef.current = null
    })

    loadRef.current = { controller, promise, url }
    return promise
  }, [isIndex, searchCards, toCard, url])

  useEffect(() => () => {
    loadRef.current?.controller.abort()
    loadRef.current = null
  }, [])

  return { searchCards, searchStatus, loadSearchIndex }
}
