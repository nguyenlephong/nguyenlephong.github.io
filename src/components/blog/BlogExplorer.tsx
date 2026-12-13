'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { postStatsId } from '@/lib/firebase/postStats'
import BlogPostCard from './BlogPostCard'
import { useBlogCardClickTracking } from './BlogCardClickTracker'
import {
  useExplorer,
  type ExplorerFilterOption,
} from '@/components/explorer/useExplorer'
import { ExplorerShell, type ExplorerLabels } from '@/components/explorer/ExplorerShell'
import { useDeferredPostStats } from '@/components/explorer/useDeferredPostStats'
import type { BlogAccent } from '@/lib/blog/types'
import { CONTENT_PAGE_SIZE } from '@/lib/content/pagination'
import BlogConstellation from './BlogConstellation'
import type { StarTuple } from './constellationLayout'
import {
  fetchVersionedSearchIndex,
  isBlogSearchIndex,
  type BlogSearchIndex,
  type BlogSearchItem,
} from '@/lib/content/search-index'

interface CardMeta {
  post: BlogSearchItem
  accent: BlogAccent
  categoryTitle: string
  readingLabel: string
}

interface CategoryOption {
  slug: string
  title: string
  accent: BlogAccent
}

interface BlogExplorerProps {
  cards: CardMeta[]
  categories: CategoryOption[]
  popularTags: string[]
  locale: string
  currentPage: number
  totalPages: number
  totalItems: number
  searchIndexUrl: string
  /** Threshold below which the view badge is hidden (default 100). */
  viewThreshold?: number
  /** Unfiltered-only content above the list (Start here, list heading). */
  lead?: ReactNode
  /** Every article as a compact tuple for the constellation above the search box (page 1 only). */
  stars?: readonly StarTuple[]
}

/**
 * Progressive blog explorer. The initial payload contains one static page;
 * full-corpus card metadata is fetched only after search/filter intent.
 */
export default function BlogExplorer({
  cards,
  categories,
  popularTags,
  locale,
  currentPage,
  totalPages,
  totalItems,
  searchIndexUrl,
  viewThreshold = 100,
  lead,
  stars,
}: BlogExplorerProps) {
  const t = useTranslations('Pages.blog')
  useBlogCardClickTracking()
  const [loadedSearch, setLoadedSearch] = useState<{
    cards: CardMeta[]
    url: string
  } | null>(null)
  const searchCards = loadedSearch?.url === searchIndexUrl ? loadedSearch.cards : null
  const [searchStatus, setSearchStatus] = useState<
    'idle' | 'loading' | 'ready' | 'error'
  >('idle')
  const searchLoadRef = useRef<{
    controller: AbortController
    promise: Promise<void>
    url: string
  } | null>(null)

  const filters: ExplorerFilterOption[] = useMemo(
    () =>
      categories.map((c) => ({
        id: c.slug,
        label: c.title,
        href: `/${locale}/blog/${c.slug}`,
      })),
    [categories, locale],
  )

  const categoryBySlug = useMemo(
    () => new Map(categories.map((category) => [category.slug, category])),
    [categories],
  )

  const loadSearchIndex = useCallback(() => {
    if (searchCards) return Promise.resolve()
    if (searchLoadRef.current?.url === searchIndexUrl) {
      return searchLoadRef.current.promise
    }

    searchLoadRef.current?.controller.abort()
    const controller = new AbortController()

    setSearchStatus('loading')
    const pending = (async () => {
      try {
        const payload = await fetchVersionedSearchIndex<BlogSearchIndex>(
          searchIndexUrl,
          isBlogSearchIndex,
          controller.signal,
        )
        if (!payload) {
          throw new Error('Invalid or stale blog search index')
        }
        if (controller.signal.aborted || searchLoadRef.current?.controller !== controller) {
          return
        }

        setLoadedSearch({
          url: searchIndexUrl,
          cards: payload.items.map((post) => {
            const category = categoryBySlug.get(post.category)
            return {
              post,
              accent: category?.accent ?? 'ocean',
              categoryTitle: category?.title ?? post.category,
              readingLabel: t('readingTime', { minutes: post.readingMinutes }),
            }
          }),
        })
        setSearchStatus('ready')
      } catch {
        if (controller.signal.aborted || searchLoadRef.current?.controller !== controller) {
          return
        }
        setSearchStatus('error')
      }
    })().finally(() => {
      if (searchLoadRef.current?.controller === controller) {
        searchLoadRef.current = null
      }
    })

    searchLoadRef.current = { controller, promise: pending, url: searchIndexUrl }
    return pending
  }, [categoryBySlug, searchCards, searchIndexUrl, t])

  useEffect(() => () => {
    searchLoadRef.current?.controller.abort()
    searchLoadRef.current = null
  }, [])

  const explorer = useExplorer<CardMeta>(
    cards,
    filters,
    {
      key: (c) => c.post.slug,
      filterId: (c) => c.post.category,
      tags: (c) => c.post.tags,
      searchFields: (c) => ({
        title: c.post.title,
        meta: [c.categoryTitle, ...c.post.tags].join(' '),
        summary: c.post.summary,
      }),
    },
    {
      filterParam: 'cat',
      locale,
      pageSize: CONTENT_PAGE_SIZE,
      staticPagination: {
        current: currentPage,
        total: totalPages,
        totalItems,
        basePath: '/blog',
      },
      searchItems: searchCards,
      searchFailed: searchStatus === 'error',
    },
  )

  const visibleStatsIds = explorer.pageItems.map((card) =>
    postStatsId(card.post.category, card.post.slug),
  )
  const {
    signalBrowsingIntent,
    status: postStatsStatus,
    viewCounts,
  } = useDeferredPostStats(visibleStatsIds, viewThreshold)

  // A bookmarked query/filter is explicit browsing intent, so restore both
  // progressive enhancements without affecting an ordinary archive visit.
  useEffect(() => {
    if (!explorer.initialSearchIntent) return
    signalBrowsingIntent()
    void loadSearchIndex()
  }, [explorer.initialSearchIntent, loadSearchIndex, signalBrowsingIntent])

  // Dim only once the full-corpus search has answered; before that `filtered` is just the current page.
  const constellationActive = useMemo(
    () =>
      explorer.isStaticBrowsing
        ? null
        : new Set(explorer.filtered.map((card) => card.post.slug)),
    [explorer.isStaticBrowsing, explorer.filtered],
  )

  const labels: ExplorerLabels = {
    searchPlaceholder: t('controls.searchPlaceholder'),
    searchLabel: t('controls.searchLabel'),
    clearSearch: t('controls.clearSearch'),
    filtersLabel: t('controls.filtersLabel'),
    clear: t('controls.clear'),
    allFilters: t('controls.allCategories'),
    popularTags: t('controls.popularTags'),
    noResults: t('controls.noResults'),
    results: (count) => t('controls.results', { count }),
    searching: t('controls.searching'),
    pagination: {
      label: t('controls.pagination.label'),
      prev: t('controls.pagination.prev'),
      next: t('controls.pagination.next'),
      goToPage: t('controls.pagination.goToPage', { page: '{page}' }),
    },
  }

  return (
    <>
    {stars && stars.length > 0 && (
      <BlogConstellation stars={stars} categories={categories} active={constellationActive} />
    )}
    <ExplorerShell<CardMeta>
      explorer={explorer}
      filters={filters}
      popularTags={popularTags}
      labels={labels}
      paletteId="blog-command-palette"
      trackingSurface="blog"
      searchStatus={searchStatus}
      postStatsStatus={postStatsStatus}
      searchUnavailableLabel={t('controls.searchUnavailable')}
      lead={lead}
      onSearchIntent={() => {
        signalBrowsingIntent()
        void loadSearchIndex()
      }}
      renderItem={(c) => (
        <BlogPostCard
          key={c.post.slug}
          post={c.post}
          accent={c.accent}
          categoryTitle={c.categoryTitle}
          locale={locale}
          readingLabel={c.readingLabel}
          viewCount={viewCounts[postStatsId(c.post.category, c.post.slug)]}
          viewsLabel={t('engagement.views')}
          source="blog_explorer"
          contentLocale={locale}
        />
      )}
    />
    </>
  )
}
