'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { getTopViewedPostStats } from '@/lib/firebase/postStats'
import { missingChunk } from '@/components/missing-chunk'
import {
  fetchVersionedSearchIndex,
  isBlogSearchIndex,
  isNotesSearchIndex,
  type BlogSearchIndex,
  type NotesSearchIndex,
} from '@/lib/content/search-index'
import ContinueReading from '@/components/article/ContinueReading'
import { pickMostRead, type MostReadItem } from './most-read'

const MostReadList = dynamic(() => import('./MostReadList').catch(missingChunk), { ssr: false })

// "Most read" on /blog and /notes, from the same Firestore view counters the cards show.
// Nothing of it is in the page HTML (the notes archive is at its size budget): after the reader starts
// browsing, it reads the top counters and the search index once, then inserts the list only while its
// spot is still below the screen, so nothing the reader is looking at moves. It also carries the
// "continue reading" card on these pages: one client island instead of two keeps the page payload in budget.

interface MostReadProps {
  kind: 'blog' | 'notes'
  /** Locale of the links and titles (the archive locale for notes). */
  locale: string
  searchIndexUrl: string
}

const TOP_COUNTERS = 80 // blog and notes share one collection; this leaves room for five of either kind

async function loadItems(kind: MostReadProps['kind'], locale: string, url: string): Promise<MostReadItem[]> {
  const [top, index] = await Promise.all([
    getTopViewedPostStats(TOP_COUNTERS),
    kind === 'notes'
      ? fetchVersionedSearchIndex<NotesSearchIndex>(url, isNotesSearchIndex)
      : fetchVersionedSearchIndex<BlogSearchIndex>(url, isBlogSearchIndex),
  ])
  return index ? pickMostRead(top, index.items, kind, locale) : []
}

export default function MostRead({ kind, locale, searchIndexUrl }: Readonly<MostReadProps>) {
  const spot = useRef<HTMLDivElement>(null)
  const [items, setItems] = useState<MostReadItem[] | null>(null)

  useEffect(() => {
    // Save-Data readers skip it, like the cards' counts: no Firebase for an optional list.
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return
    let cancelled = false
    let pending: MostReadItem[] | null = null
    const belowScreen = () => (spot.current?.getBoundingClientRect().top ?? 0) > window.innerHeight
    const place = () => {
      if (!pending || !belowScreen()) return
      setItems(pending)
      pending = null
      window.removeEventListener('scroll', place)
    }
    const start = () => {
      window.removeEventListener('scroll', start)
      void loadItems(kind, locale, searchIndexUrl).then((found) => {
        if (cancelled || found.length === 0) return
        pending = found
        place()
        if (pending) window.addEventListener('scroll', place, { passive: true })
      })
    }
    // Same intent signal as the cards' view counts: the first scroll.
    window.addEventListener('scroll', start, { passive: true, once: true })
    return () => {
      cancelled = true
      window.removeEventListener('scroll', start)
      window.removeEventListener('scroll', place)
    }
  }, [kind, locale, searchIndexUrl])

  return (
    <div ref={spot}>
      <ContinueReading kind={kind} locale={locale} />
      {items ? <MostReadList kind={kind} locale={locale} items={items} /> : null}
    </div>
  )
}
