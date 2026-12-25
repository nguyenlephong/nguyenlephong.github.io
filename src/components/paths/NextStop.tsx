'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { loadDone } from '@/components/article/read-marks'
import { missingChunk } from '@/components/missing-chunk'
import { track } from '@/lib/analytics'
import { fillWords, nextStop, type MapPath, type NextStopFound } from './paths-math'

const ResumePill = dynamic(() => import('@/components/article/ResumePill').catch(missingChunk), { ssr: false })

const DISMISSED_KEY = 'paths-next:dismissed'

interface NextStopProps {
  locale: string
  paths: readonly MapPath[]
  /** "Stop {part} of {total}" and the subject of every situation. */
  words: { position: string; subject: string }
}

/** Offers the next stop to a reader who has already finished part of a path. */
export default function NextStop({ locale, paths, words }: Readonly<NextStopProps>) {
  const [next, setNext] = useState<NextStopFound>()

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(DISMISSED_KEY)) return
    } catch {
      // blocked storage: treat as not dismissed
    }
    const found = nextStop(paths, loadDone())
    if (!found) return
    // After the map has drawn itself, so the two do not move at once.
    const timer = window.setTimeout(() => {
      setNext(found)
      track('paths_next', { action: 'offer', path: found.path.id })
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [paths])

  if (!next) return null
  const { path, stop, part } = next
  const total = path.stops.length
  const href = `/${locale}${stop.href}`
  return (
    <ResumePill
      variant="index"
      eyebrow={`${fillWords(words.position, { part, total })}: ${words.subject} ${path.situation}`}
      path={href}
      title={stop.title}
      minutesLeft={stop.minutes}
      progress={(part - 1) / total}
      href={href}
      onAction={() => track('paths_next', { action: 'click', path: path.id })}
      onDismiss={() => {
        track('paths_next', { action: 'dismiss', path: path.id })
        try {
          window.sessionStorage.setItem(DISMISSED_KEY, '1')
        } catch {
          // nothing to remember it in; it just shows again next visit
        }
        setNext(undefined)
      }}
    />
  )
}
