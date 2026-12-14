'use client'

import { useRef, useState } from 'react'
import IntentPrefetchLink from '@/components/navigation/IntentPrefetchLink'
import { track } from '@/lib/analytics'
import {
  fetchVersionedSearchIndex,
  isNotesSearchIndex,
  type NotesSearchIndex,
} from '@/lib/content/search-index'

// "One line to start" on the notes index: one sentence from a note, set like a quote in a book,
// with the note it came from. The page ships only the first line; the other lines and their titles
// load on the first "Another line" click (lines file + the notes search index the explorer already uses),
// so the notes HTML stays inside its budget.

export interface StartLine {
  slug: string
  text: string
  title: string
  minutes: number
  topic: string | null
}

interface NotesStartLineProps {
  initial: StartLine
  archiveLocale: 'en' | 'vi'
  searchIndexUrl: string
  labels: {
    heading: string
    next: string
    /** The notes reading-time message with its {minutes} placeholder left in. */
    readingTime: string
  }
}

const OUT_MS = 170

async function loadDeck(archiveLocale: 'en' | 'vi', searchIndexUrl: string, current: string): Promise<StartLine[]> {
  const [{ default: lines }, index] = await Promise.all([
    import('@/content/notes-start-lines.json'),
    fetchVersionedSearchIndex<NotesSearchIndex>(searchIndexUrl, isNotesSearchIndex),
  ])
  if (!index) return []
  const notes = new Map(index.items.map((item) => [item.slug, item]))
  const deck = lines[archiveLocale].flatMap(({ slug, text }) => {
    const note = notes.get(slug)
    // A line whose note was renamed or unpublished is skipped rather than linking to a 404.
    return note && slug !== current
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
  const [unavailable, setUnavailable] = useState(false)
  const deck = useRef<{ lines: StartLine[]; next: number } | null>(null)
  const busy = useRef(false)

  async function showAnother() {
    if (busy.current) return
    busy.current = true
    setTurns((n) => n + 1)
    try {
      deck.current ??= { lines: await loadDeck(archiveLocale, searchIndexUrl, initial.slug), next: 0 }
      const { lines } = deck.current
      if (lines.length === 0) {
        setUnavailable(true)
        return
      }
      // The initial line goes back in at the end of each round, so every line comes up once per round.
      const round = [...lines, initial]
      const next = round[deck.current.next % round.length]!
      deck.current.next += 1
      track('notes_start_line_shuffle', { content_surface: 'notes', content_slug: next.slug })

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setLine(next)
        return
      }
      setLeaving(true)
      await new Promise((resolve) => window.setTimeout(resolve, OUT_MS))
      setLine(next)
      setLeaving(false)
    } catch {
      setUnavailable(true)
    } finally {
      busy.current = false
    }
  }

  return (
    <section className="notes-line" aria-labelledby="notes-line-heading">
      <h2 id="notes-line-heading" className="notes-line__heading">
        {labels.heading}
      </h2>
      <figure id="notes-line-figure" className="notes-line__figure" data-leaving={leaving || undefined} aria-live="polite">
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
      {unavailable ? null : (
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
          {labels.next}
        </button>
      )}
    </section>
  )
}
