'use client'

import { useEffect, useState } from 'react'
import { whenIdle } from '@/components/motion/loadGsap'
import {
  fetchVersionedSearchIndex,
  isNotesSearchIndex,
  type NotesSearchIndex,
} from '@/lib/content/search-index'
import GardenBed, { type BedNote } from './GardenBed'

type Props = Omit<Parameters<typeof GardenBed>[0], 'notes'> & {
  /** The revisioned notes search index the explorer already uses; it carries every published note. */
  searchIndexUrl: string
}

// One plant per note would put ~135 links twice (wide and narrow drawings) into the page HTML and RSC
// payload, far past the notes performance budget. The bed is decorative, so it reads the search index once
// the browser is idle and plants then; an empty bed of the same size holds the space until it does.
export default function GardenBedLazy({ searchIndexUrl, ...rest }: Readonly<Props>) {
  const [notes, setNotes] = useState<BedNote[] | null>(null)

  useEffect(() => {
    const abort = new AbortController()
    const cancelIdle = whenIdle(() => {
      void fetchVersionedSearchIndex<NotesSearchIndex>(searchIndexUrl, isNotesSearchIndex, abort.signal).then(
        (index) => {
          // No index (offline, stale revision): leave the empty bed rather than half a garden.
          if (!index || abort.signal.aborted) return
          setNotes(
            index.items.map((item) => ({
              slug: item.slug,
              title: item.title,
              topic: item.topic ?? '',
              minutes: item.readingMinutes,
            })),
          )
        },
      )
    })
    return () => {
      cancelIdle()
      abort.abort()
    }
  }, [searchIndexUrl])

  if (!notes) {
    return (
      <section className="notes-bed" aria-hidden="true">
        <div className="notes-bed__stage notes-bed__placeholder" />
      </section>
    )
  }
  return <GardenBed notes={notes} {...rest} />
}
