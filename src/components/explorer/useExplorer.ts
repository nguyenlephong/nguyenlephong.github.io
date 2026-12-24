'use client'

import { type RefObject, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useDebouncedValue } from '@/components/explorer/useDebouncedValue'
import type { Locale } from '@/i18n/routing'
import {
  indexSearchFields,
  parseSearchQuery,
  readUrlParam,
  scoreSearch,
  type SearchFields,
} from '@/lib/content/search'

/** A selectable filter (blog category / notes topic). `color` drives `--blog-accent`. */
export interface ExplorerFilterOption {
  id: string
  label: string
  color?: string
  /** Static page for this filter; the no-JS fallback links to it (MEP-53). */
  href?: string
}

/** How to read filter/search/tag data off an arbitrary card item. */
export interface ExplorerAccessors<T> {
  /** Stable key (slug). */
  key: (item: T) => string
  /** Owning filter id (category slug / topic id), or null/undefined. */
  filterId: (item: T) => string | null | undefined
  /** Tags used by the tag filter. */
  tags: (item: T) => string[]
  /** Title, topic/tags and summary; matched by word prefix and ranked by field. */
  searchFields: (item: T) => SearchFields
}

export interface ExplorerView {
  query: string
  filter: string | null
  tag: string | null
  page: number
}

export interface UseExplorerOptions {
  /** URL query key for the active filter (`cat` | `topic`). */
  filterParam: string
  pageSize: number
  /** Current static archive page. Used while no client-side filter is active. */
  staticPagination: StaticPagination
  /** Full-corpus items loaded on demand after search/filter intent. */
  searchItems?: readonly unknown[] | null
  /** Keeps static browsing usable when the optional search index fails. */
  searchFailed?: boolean
  /** Reader's UI locale; only 'vi' treats a typed tone mark as a whole syllable. */
  locale: string
}

export interface StaticPagination {
  current: number
  total: number
  totalItems: number
  basePath: string
  /** Locale that owns the exported archive chain. Defaults to the active UI locale. */
  linkLocale?: Locale
}

export interface ExplorerApi<T> {
  view: ExplorerView
  filtered: T[]
  pageItems: T[]
  totalPages: number
  safePage: number
  count: number
  paletteOpen: boolean
  palettePlacement: 'dropdown' | 'dropup'
  commandRef: RefObject<HTMLDivElement | null>
  listTopRef: RefObject<HTMLDivElement | null>
  hasFilters: boolean
  activeFilter: ExplorerFilterOption | null
  activeColor: string | undefined
  isStaticBrowsing: boolean
  initialSearchIntent: boolean
  staticPagination: StaticPagination
  onSearch: (value: string) => void
  closePalette: () => void
  togglePaletteVisibility: () => void
  clearAll: () => void
  clearTag: () => void
  changePage: (next: number) => void
  chooseAllFilters: () => void
  chooseFilter: (id: string) => void
  chooseTag: (value: string) => void
}

const INITIAL_VIEW: ExplorerView = { query: '', filter: null, tag: null, page: 1 }

/**
 * Headless engine for the blog/notes index: instant search, single-filter +
 * tag narrowing, numbered pagination, and URL mirroring (?q=&<filter>=&tag=&page=).
 * Presentation lives in {@link ExplorerShell}; both surfaces share this so the
 * filtering/URL/palette logic exists in exactly one place.
 */
export function useExplorer<T>(
  items: T[],
  filters: ExplorerFilterOption[],
  accessors: ExplorerAccessors<T>,
  {
    filterParam,
    pageSize,
    staticPagination,
    searchItems: untypedSearchItems,
    searchFailed = false,
    locale,
  }: UseExplorerOptions,
): ExplorerApi<T> {
  const [view, setView] = useState<ExplorerView>(INITIAL_VIEW)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [palettePlacement, setPalettePlacement] = useState<'dropdown' | 'dropup'>(
    'dropdown',
  )

  // The URL waits for a pause; results follow every keystroke at low priority.
  const debouncedQuery = useDebouncedValue(view.query, 200)
  const deferredQuery = useDeferredValue(view.query)
  const commandRef = useRef<HTMLDivElement>(null)
  const listTopRef = useRef<HTMLDivElement>(null)
  const [urlStateRestored, setUrlStateRestored] = useState(false)
  const [initialSearchIntent, setInitialSearchIntent] = useState(false)

  // Restore state from the URL on mount so deep links / bookmarks work.
  useEffect(() => {
    const q = readUrlParam('q') ?? ''
    const f = readUrlParam(filterParam)
    const tg = readUrlParam('tag')
    const pg = Number(readUrlParam('page'))
    const hasSearchState = Boolean(q || f || tg)
    const next: ExplorerView = {
      query: q,
      filter: f && filters.some((x) => x.id === f) ? f : null,
      // Any tag deep-links (article tag rows), not just the popular chips;
      // an unknown tag simply filters to the empty state (MEP-51).
      tag: tg?.trim() || null,
      page: hasSearchState && Number.isInteger(pg) && pg > 1 ? pg : 1,
    }
    if (next.query || next.filter || next.tag || next.page > 1) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setView(next)
    }
    if (next.query || next.filter || next.tag) {
      setInitialSearchIntent(true)
      // A deep link (from site search or a tag) lands on the results, not the
      // hub cards above them, which push them below the fold on a phone.
      // Instant: the page's smooth scrolling gets cut short while hydration renders.
      requestAnimationFrame(() => commandRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' }))
    }
    // State readiness must change only after the incoming values have been
    // queued. A ref flips inside the original effect flush and lets the URL
    // writer erase a deep link while it still sees INITIAL_VIEW.
    setUrlStateRestored(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const queryTerms = useMemo(
    () => parseSearchQuery(deferredQuery, locale),
    [deferredQuery, locale],
  )

  const hasFilters = Boolean(view.query || view.filter || view.tag)
  const searchItems = untypedSearchItems as readonly T[] | null | undefined
  const hasSearchIndex = searchItems !== null && searchItems !== undefined
  const isStaticBrowsing = !hasFilters || !hasSearchIndex || searchFailed
  const activeItems = isStaticBrowsing ? items : searchItems

  // Precompute word indexes only for the active data source. The full
  // corpus does not exist in memory until the optional search index resolves.
  const searchable = useMemo(
    () =>
      activeItems.map((item) => ({
        item,
        index: indexSearchFields(accessors.searchFields(item)),
      })),
    // accessors are pure/static; recompute only when the active source changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeItems],
  )

  const filtered = useMemo(
    () => {
      if (isStaticBrowsing) return [...items]
      const narrowed = searchable
        .filter(({ item }) => !view.filter || accessors.filterId(item) === view.filter)
        .filter(({ item }) => !view.tag || accessors.tags(item).includes(view.tag as string))
      if (!queryTerms.length) return narrowed.map(({ item }) => item)
      // Stable sort: equal scores keep the incoming newest-first order.
      return narrowed
        .map(({ item, index }) => ({ item, score: scoreSearch(index, queryTerms) }))
        .filter(({ score }) => score > 0)
        .sort((a, b) => b.score - a.score)
        .map(({ item }) => item)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isStaticBrowsing, items, searchable, view.filter, view.tag, queryTerms],
  )

  const clientTotalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const clientSafePage = Math.min(view.page, clientTotalPages)
  const totalPages = isStaticBrowsing ? staticPagination.total : clientTotalPages
  const safePage = isStaticBrowsing ? staticPagination.current : clientSafePage
  const pageItems = isStaticBrowsing
    ? [...items]
    : filtered.slice((clientSafePage - 1) * pageSize, clientSafePage * pageSize)
  const count = isStaticBrowsing ? staticPagination.totalItems : filtered.length

  // Keep the URL in sync with the active view (skip first render so we don't
  // clobber an incoming deep link before it's been read). A restored query
  // also waits for the debounced value to catch up before replacing history.
  useEffect(() => {
    if (!urlStateRestored || debouncedQuery !== view.query) return
    const params = new URLSearchParams()
    if (debouncedQuery.trim()) params.set('q', debouncedQuery.trim())
    if (view.filter) params.set(filterParam, view.filter)
    if (view.tag) params.set('tag', view.tag)
    if (hasFilters && clientSafePage > 1) params.set('page', String(clientSafePage))
    const qs = params.toString()
    window.history.replaceState(
      null,
      '',
      qs ? `${window.location.pathname}?${qs}` : window.location.pathname,
    )
  }, [
    debouncedQuery,
    view.query,
    view.filter,
    view.tag,
    hasFilters,
    clientSafePage,
    filterParam,
    urlStateRestored,
  ])

  // Close the palette on outside pointer / Escape.
  useEffect(() => {
    if (!paletteOpen) return
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Node && commandRef.current?.contains(target)) return
      setPaletteOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPaletteOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [paletteOpen])

  const scrollToTop = () =>
    listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const updatePalettePlacement = () => {
    const rect = commandRef.current?.getBoundingClientRect()
    if (!rect) return
    const spaceBelow = window.innerHeight - rect.bottom
    setPalettePlacement(spaceBelow < 300 && rect.top > spaceBelow ? 'dropup' : 'dropdown')
  }

  const onSearch = (value: string) => setView((v) => ({ ...v, query: value, page: 1 }))
  const closePalette = () => setPaletteOpen(false)
  const togglePaletteVisibility = () => {
    if (!paletteOpen) updatePalettePlacement()
    setPaletteOpen((open) => !open)
  }
  const toggleFilter = (id: string) =>
    setView((v) => ({ ...v, filter: v.filter === id ? null : id, page: 1 }))
  const toggleTag = (value: string) =>
    setView((v) => ({ ...v, tag: v.tag === value ? null : value, page: 1 }))
  const clearTag = () => setView((v) => ({ ...v, tag: null, page: 1 }))
  const clearAll = () => setView(INITIAL_VIEW)
  const changePage = (next: number) => {
    setView((v) => ({ ...v, page: next }))
    scrollToTop()
  }
  const chooseAllFilters = () => {
    setView((v) => ({ ...v, filter: null, page: 1 }))
    setPaletteOpen(false)
  }
  const chooseFilter = (id: string) => {
    toggleFilter(id)
    setPaletteOpen(false)
  }
  const chooseTag = (value: string) => {
    toggleTag(value)
    setPaletteOpen(false)
  }

  const activeFilter = view.filter
    ? (filters.find((f) => f.id === view.filter) ?? null)
    : null

  return {
    view,
    filtered,
    pageItems,
    totalPages,
    safePage,
    count,
    paletteOpen,
    palettePlacement,
    commandRef,
    listTopRef,
    hasFilters,
    activeFilter,
    activeColor: activeFilter?.color,
    isStaticBrowsing,
    initialSearchIntent,
    staticPagination,
    onSearch,
    closePalette,
    togglePaletteVisibility,
    clearAll,
    clearTag,
    changePage,
    chooseAllFilters,
    chooseFilter,
    chooseTag,
  }
}
