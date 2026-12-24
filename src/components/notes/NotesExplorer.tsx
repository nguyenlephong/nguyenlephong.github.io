'use client'

import { useCallback, useEffect, useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { postSearchFields } from '@/lib/content/search'
import { postStatsId } from '@/lib/firebase/postStats'
import NoteCard from './NoteCard'
import {
  useExplorer,
  type ExplorerFilterOption,
} from '@/components/explorer/useExplorer'
import { ExplorerShell } from '@/components/explorer/ExplorerShell'
import { explorerLabels } from '@/components/explorer/explorer-labels'
import { useDeferredPostStats } from '@/components/explorer/useDeferredPostStats'
import { useSearchIndex } from '@/components/explorer/useSearchIndex'
import { CONTENT_PAGE_SIZE } from '@/lib/content/pagination'
import type { ContentHubLocale } from '@/lib/content/route-contract'
import {
  isNotesSearchIndex,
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
  archiveLocale: ContentHubLocale
  currentPage: number
  totalPages: number
  totalItems: number
  searchIndexUrl: string
  fallbackTopicColor: string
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
}: NotesExplorerProps) {
  const t = useTranslations('Pages.notes')
  const filters: ExplorerFilterOption[] = useMemo(
    () =>
      topics.map((tp) => ({ id: tp.id, label: tp.label, color: tp.color, href: tp.href })),
    [topics],
  )

  const topicById = useMemo(
    () => new Map(topics.map((topic) => [topic.id, topic])),
    [topics],
  )

  const toCard = useCallback(
    (note: NoteSearchItem): NoteCardMeta => {
      const topic = note.topic ? topicById.get(note.topic) : undefined
      return {
        note,
        topicLabel: topic?.label ?? note.topic ?? '',
        topicColor: topic?.color ?? fallbackTopicColor,
        readingLabel: t('readingTime', { minutes: note.readingMinutes }),
      }
    },
    [fallbackTopicColor, t, topicById],
  )
  const { searchCards, searchStatus, loadSearchIndex } = useSearchIndex(searchIndexUrl, isNotesSearchIndex, toCard)

  const explorer = useExplorer<NoteCardMeta>(
    cards,
    filters,
    {
      key: (c) => c.note.slug,
      filterId: (c) => c.note.topic,
      tags: (c) => c.note.tags,
      minutes: (c) => c.note.readingMinutes,
      searchFields: (c) => postSearchFields(c.topicLabel, c.note, c.note.cardSummary, locale),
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
  } = useDeferredPostStats(visibleStatsIds)

  useEffect(() => {
    if (!explorer.initialSearchIntent) return
    signalBrowsingIntent()
    void loadSearchIndex()
  }, [explorer.initialSearchIntent, loadSearchIndex, signalBrowsingIntent])

  return (
    <ExplorerShell<NoteCardMeta>
      explorer={explorer}
      filters={filters}
      popularTags={popularTags}
      labels={explorerLabels(t, t('controls.allTopics'))}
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
