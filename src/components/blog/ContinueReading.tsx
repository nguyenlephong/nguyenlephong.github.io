'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { track } from '@/lib/analytics'
import { latestResumable, loadEntries, minutesLeft, type ReadingEntry } from './reading-progress'
import type { ResumeLabels } from './ResumeReading'

const ResumePill = dynamic(() => import('./ResumePill'), { ssr: false })

// On /blog and /notes: if the reader left an article of this kind halfway, offer it back once per visit.
// The link carries ?resume=1, so the article opens at the spot they stopped.

const DISMISSED_KEY = 'reading-progress:dismissed'

interface ContinueReadingProps {
  kind: ReadingEntry['kind']
  locale: string
  labels: ResumeLabels
}

export default function ContinueReading({ kind, locale, labels }: Readonly<ContinueReadingProps>) {
  const [entry, setEntry] = useState<ReadingEntry | null>(null)

  useEffect(() => {
    let dismissed = false
    try {
      dismissed = window.sessionStorage.getItem(DISMISSED_KEY) === '1'
    } catch {
      // blocked storage: treat as not dismissed
    }
    const found = dismissed ? undefined : latestResumable(loadEntries(), kind, locale)
    if (!found) return
    // Shown after first paint and idle, so it never competes with the page's own content for attention.
    const timer = window.setTimeout(() => {
      setEntry(found)
      track('reading_resume_offer', { content_surface: kind, source: 'index' })
    }, 900)
    return () => window.clearTimeout(timer)
  }, [kind, locale])

  if (!entry) return null
  return (
    <ResumePill
      eyebrow={labels.eyebrow}
      title={entry.title}
      meta={labels.minutesLeft.replace('{minutes}', String(minutesLeft(entry)))}
      progress={entry.progress}
      actionLabel={labels.action}
      dismissLabel={labels.dismiss}
      href={`${entry.path}?resume=1`}
      onAction={() => track('reading_resume_click', { content_surface: kind, source: 'index_link' })}
      onDismiss={() => {
        track('reading_resume_dismiss', { content_surface: kind, source: 'index' })
        try {
          window.sessionStorage.setItem(DISMISSED_KEY, '1')
        } catch {
          // nothing to remember it in; it just shows again next visit
        }
        setEntry(null)
      }}
    />
  )
}
