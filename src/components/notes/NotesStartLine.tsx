'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import { track } from '@/lib/analytics'
import type { ContentHubLocale } from '@/lib/content/route-contract'
import {
  fetchVersionedSearchIndex,
  isNotesSearchIndex,
  type NotesSearchIndex,
} from '@/lib/content/search-index'
import { START_LINE_SEEN_KEY, markSeen, parseSeen, pickVisitLine } from './start-line-rotation'

// "One line to start" on the notes index: one sentence from a note, set like a quote in a book,
// with the note it came from. The page ships only the first line; the other lines and their titles
// load on the first "Another line" click (lines file + the notes search index the explorer already uses),
// so the notes HTML stays inside its budget. A returning reader gets a line they have not seen yet:
// the same deck loads after mount and the page's line gives way to it (start-line-rotation.ts).

export interface StartLine {
  slug: string
  text: string
  title: string
  minutes: number
  topic: string | null
}

interface NotesStartLineProps {
  initial: StartLine
  archiveLocale: ContentHubLocale
  searchIndexUrl: string
  labels: {
    heading: string
    next: string
    /** Replaces `next` after a failed load; pressing again retries. */
    nextFailed: string
    /** The notes reading-time message with its {minutes} placeholder left in. */
    readingTime: string
  }
}

const OUT_MS = 170

/** The deck in play order with the line on screen last, so every other line comes up once per round. */
const playOrder = (deck: StartLine[], shown: string): StartLine[] => [
  ...deck.filter((line) => line.slug !== shown),
  ...deck.filter((line) => line.slug === shown),
]

function readSeen(): Record<string, string[]> {
  try {
    return parseSeen(window.localStorage.getItem(START_LINE_SEEN_KEY))
  } catch {
    return {}
  }
}

function writeSeen(locale: string, seen: string[]): void {
  try {
    window.localStorage.setItem(START_LINE_SEEN_KEY, JSON.stringify({ ...readSeen(), [locale]: seen.slice(-40) }))
  } catch {
    // Private mode or full storage: the reader just sees the page's line next time.
  }
}

async function loadDeck(archiveLocale: ContentHubLocale, searchIndexUrl: string): Promise<StartLine[]> {
  const [{ default: lines }, index] = await Promise.all([
    import('@/content/notes-start-lines.json'),
    fetchVersionedSearchIndex<NotesSearchIndex>(searchIndexUrl, isNotesSearchIndex),
  ])
  if (!index) return []
  const notes = new Map(index.items.map((item) => [item.slug, item]))
  const deck = lines[archiveLocale].flatMap(({ slug, text }) => {
    const note = notes.get(slug)
    // A line whose note was renamed or unpublished is skipped rather than linking to a 404.
    return note
      ? [{ slug, text, title: note.title, minutes: note.readingMinutes, topic: note.topic ?? null }]
      : []
  })
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j]!, deck[i]!]
  }
  return deck
}

export default function NotesStartLine({ initial, archiveLocale, searchIndexUrl, labels }: Readonly<NotesStartLineProps>) {
  const [line, setLine] = useState(initial)
  const [leaving, setLeaving] = useState(false)
  const [turns, setTurns] = useState(0)
  const [failed, setFailed] = useState(false)
  const deck = useRef<{ lines: StartLine[]; next: number } | null>(null)
  const busy = useRef(false)

  const figureRef = useRef<HTMLElement>(null)

  const swapTo = useCallback(async (next: StartLine, keepHeight: boolean) => {
    writeSeen(archiveLocale, markSeen(readSeen()[archiveLocale] ?? [], next.slug))
    // A line swapped in on arrival keeps the box at least as tall as before, so the page below does not jump up.
    const figure = figureRef.current
    if (keepHeight && figure) figure.style.minHeight = `${figure.offsetHeight}px`
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setLine(next)
      return
    }
    setLeaving(true)
    await new Promise((resolve) => window.setTimeout(resolve, OUT_MS))
    setLine(next)
    setLeaving(false)
  }, [archiveLocale])

  useEffect(() => {
    let cancelled = false
    const seen = readSeen()[archiveLocale] ?? []
    if (!seen.includes(initial.slug)) {
      writeSeen(archiveLocale, markSeen(seen, initial.slug))
      return
    }
    busy.current = true
    loadDeck(archiveLocale, searchIndexUrl)
      .then(async (lines) => {
        if (cancelled || lines.length === 0) return
        const pick = pickVisitLine(lines.map((l) => l.slug), seen, initial.slug)
        const next = lines.find((l) => l.slug === pick.slug)
        deck.current = { lines: playOrder(lines, pick.slug), next: 0 }
        if (!next || next.slug === initial.slug) return
        writeSeen(archiveLocale, pick.seen)
        track('notes_start_line_shuffle', { content_surface: 'notes', content_slug: next.slug, source: 'visit' })
        await swapTo(next, true)
      })
      .catch(() => {
        // The page's own line stays; "Another line" will try again.
      })
      .finally(() => {
        busy.current = false
      })
    return () => {
      cancelled = true
    }
  }, [archiveLocale, searchIndexUrl, initial.slug, swapTo])

  async function showAnother() {
    if (busy.current) return
    busy.current = true
    setTurns((n) => n + 1)
    try {
      if (!deck.current) {
        const loaded = await loadDeck(archiveLocale, searchIndexUrl)
        // Offline or a failed download: nothing is kept, so the next press loads again.
        setFailed(loaded.length === 0)
        if (loaded.length === 0) return
        deck.current = { lines: playOrder(loaded, initial.slug), next: 0 }
      }
      const { lines } = deck.current
      const next = lines[deck.current.next % lines.length]!
      deck.current.next += 1
      track('notes_start_line_shuffle', { content_surface: 'notes', content_slug: next.slug, source: 'click' })
      await swapTo(next, false)
    } catch {
      setFailed(true)
    } finally {
      busy.current = false
    }
  }

  return (
    <section className="notes-line" aria-labelledby="notes-line-heading">
      <h2 id="notes-line-heading" className="notes-line__heading">
        {labels.heading}
      </h2>
      <figure ref={figureRef} id="notes-line-figure" className="notes-line__figure" data-leaving={leaving || undefined} aria-live="polite">
        <div key={line.slug} className="notes-line__body">
          <span className="notes-line__mark" aria-hidden="true">
            “
          </span>
          <blockquote className="notes-line__quote" cite={`/${archiveLocale}/notes/${line.slug}`}>
            {line.text}
          </blockquote>
          <figcaption className="notes-line__source">
            <IntentPrefetchLink
              href={`/notes/${line.slug}`}
              locale={archiveLocale}
              className="notes-line__link"
              onClick={() => {
                track('notes_card_click', {
                  content_surface: 'notes',
                  content_category: line.topic,
                  content_slug: line.slug,
                  source: 'start_line',
                })
              }}
            >
              {line.title}
              <span className="notes-line__arrow" aria-hidden="true">
                →
              </span>
            </IntentPrefetchLink>
            <span className="notes-line__meta">{labels.readingTime.replace('{minutes}', String(line.minutes))}</span>
          </figcaption>
        </div>
      </figure>
      <button
        type="button"
        className="notes-line__next"
        aria-controls="notes-line-figure"
        onClick={() => {
          void showAnother()
        }}
      >
        <svg
          className="notes-line__turn"
          style={{ transform: `rotate(${turns * -180}deg)` }}
          viewBox="0 0 24 24"
          width="16"
          height="16"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M20 11a8 8 0 1 0-2.34 5.66M20 4v7h-7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span aria-live="polite">{failed ? labels.nextFailed : labels.next}</span>
      </button>
    </section>
  )
}
