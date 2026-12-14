'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { postStatsId } from '@/lib/firebase/postStats'
import NoteCard from './NoteCard'
import {
  useExplorer,
  type ExplorerFilterOption,
} from '@/components/explorer/useExplorer'
import { ExplorerShell, type ExplorerLabels } from '@/components/explorer/ExplorerShell'
import { useDeferredPostStats } from '@/components/explorer/useDeferredPostStats'
import { CONTENT_PAGE_SIZE } from '@/lib/content/pagination'
import {
  fetchVersionedSearchIndex,
  isNotesSearchIndex,
  type NotesSearchIndex,
  type NoteSearchItem,
} from '@/lib/content/search-index'

interface NoteCardMeta {
  note: NoteSearchItem
  topicLabel: string
  topicColor: string
  readingLabel: string
}

interface TopicOption {
  id: string
  label: string
  color: string
  /** Topic hub page, when the topic has one. */
  href?: string
}

interface NotesExplorerProps {
  cards: NoteCardMeta[]
  topics: TopicOption[]
  popularTags: string[]
  locale: string
  /** Authored locale that owns article and static archive URLs. */
  archiveLocale: 'en' | 'vi'
  currentPage: number
  totalPages: number
  totalItems: number
  searchIndexUrl: string
  fallbackTopicColor: string
  /** Threshold below which the view badge is hidden (default 100). */
  viewThreshold?: number
}

/**
 * Progressive notes explorer. The initial payload contains one static page;
 * full-corpus card metadata is fetched only after search/filter intent.
 */
export default function NotesExplorer({
  cards,
  topics,
  popularTags,
  locale,
  archiveLocale,
  currentPage,
  totalPages,
  totalItems,
  searchIndexUrl,
  fallbackTopicColor,
  viewThreshold = 100,
}: NotesExplorerProps) {
  const t = useTranslations('Pages.notes')
  const [loadedSearch, setLoadedSearch] = useState<{
    cards: NoteCardMeta[]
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
      topics.map((tp) => ({ id: tp.id, label: tp.label, color: tp.color, href: tp.href })),
    [topics],
  )

  const topicById = useMemo(
    () => new Map(topics.map((topic) => [topic.id, topic])),
    [topics],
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
        const payload = await fetchVersionedSearchIndex<NotesSearchIndex>(
          searchIndexUrl,
          isNotesSearchIndex,
          controller.signal,
        )
        if (!payload) {
          throw new Error('Invalid or stale notes search index')
        }
        if (controller.signal.aborted || searchLoadRef.current?.controller !== controller) {
          return
        }

        setLoadedSearch({
          url: searchIndexUrl,
          cards: payload.items.map((note) => {
            const topic = note.topic ? topicById.get(note.topic) : undefined
            return {
              note,
              topicLabel: topic?.label ?? note.topic ?? '',
              topicColor: topic?.color ?? fallbackTopicColor,
              readingLabel: t('readingTime', { minutes: note.readingMinutes }),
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
  }, [fallbackTopicColor, searchCards, searchIndexUrl, t, topicById])

  useEffect(() => () => {
    searchLoadRef.current?.controller.abort()
    searchLoadRef.current = null
  }, [])

  const explorer = useExplorer<NoteCardMeta>(
    cards,
    filters,
    {
      key: (c) => c.note.slug,
      filterId: (c) => c.note.topic,
      tags: (c) => c.note.tags,
      searchFields: (c) => ({
        title: c.note.title,
        meta: [c.topicLabel, ...c.note.tags, c.note.slug].join(' '),
        summary: c.note.cardSummary,
      }),
    },
    {
      filterParam: 'topic',
      locale,
      pageSize: CONTENT_PAGE_SIZE,
      staticPagination: {
        current: currentPage,
        total: totalPages,
        totalItems,
        basePath: '/notes',
        linkLocale: archiveLocale,
      },
      searchItems: searchCards,
      searchFailed: searchStatus === 'error',
    },
  )

  const visibleStatsIds = explorer.pageItems.map((card) =>
    postStatsId('notes', card.note.slug),
  )
  const {
    signalBrowsingIntent,
    status: postStatsStatus,
    viewCounts,
  } = useDeferredPostStats(visibleStatsIds, viewThreshold)

  useEffect(() => {
    if (!explorer.initialSearchIntent) return
    signalBrowsingIntent()
    void loadSearchIndex()
  }, [explorer.initialSearchIntent, loadSearchIndex, signalBrowsingIntent])

  const labels: ExplorerLabels = {
    searchPlaceholder: t('controls.searchPlaceholder'),
    searchLabel: t('controls.searchLabel'),
    clearSearch: t('controls.clearSearch'),
    filtersLabel: t('controls.filtersLabel'),
    clear: t('controls.clear'),
    allFilters: t('controls.allTopics'),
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
    <ExplorerShell<NoteCardMeta>
      explorer={explorer}
      filters={filters}
      popularTags={popularTags}
      labels={labels}
      paletteId="notes-command-palette"
      className="notes-explorer"
      trackingSurface="notes"
      searchStatus={searchStatus}
      postStatsStatus={postStatsStatus}
      searchUnavailableLabel={t('controls.searchUnavailable')}
      onSearchIntent={() => {
        signalBrowsingIntent()
        void loadSearchIndex()
      }}
      renderItem={(c) => (
        <NoteCard
          key={c.note.slug}
          note={c.note}
          topicLabel={c.topicLabel}
          topicColor={c.topicColor}
          locale={locale}
          readingLabel={c.readingLabel}
          viewCount={viewCounts[postStatsId('notes', c.note.slug)]}
          viewsLabel={t('engagement.views')}
          contentLocale={archiveLocale}
        />
      )}
    />
  )
}
