'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { missingChunk } from '@/components/missing-chunk'
import { track } from '@/lib/analytics'
import { loadEntries, minutesLeft, saveEntry, isResumable, type ReadingEntry } from './reading-progress'
import { markDone } from './read-marks'
import { subscribeWindowScroll } from './windowScroll'

const ResumePill = dynamic(() => import('./ResumePill').catch(missingChunk), { ssr: false })

// On a blog post or note: remembers how far the reader got (this browser only) and, when they come
// back to an article they left halfway, offers to jump back to that spot. A link from an index page
// with ?resume=1 jumps straight there.

interface ResumeReadingProps {
  kind: ReadingEntry['kind']
  title: string
  minutes: number
}

const READ_LINE = 0.3 // the reader's eye sits about a third down the screen
const SAVE_AFTER_MS = 800
const DONE_AT = 0.95
const DONE_AFTER = 0.2 // of the estimated minutes; a faster trip to the end was scrolling, not reading
const DISMISS_AFTER_PX = 400 // scrolling this far on their own means they chose to read from the top

function measure(): { progress: number; heading?: string } | null {
  const body = document.querySelector<HTMLElement>('[data-article-content]')
  if (!body) return null
  const line = window.innerHeight * READ_LINE
  const rect = body.getBoundingClientRect()
  const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4
  const progress = atEnd ? 1 : Math.min(1, Math.max(0, (line - rect.top) / rect.height))
  let heading: string | undefined
  for (const h of body.querySelectorAll<HTMLElement>('h2, h3')) {
    if (h.getBoundingClientRect().top > line) break
    heading = h.textContent?.trim().slice(0, 90) || heading
  }
  return { progress, heading }
}

function jumpTo(progress: number): void {
  const body = document.querySelector<HTMLElement>('[data-article-content]')
  if (!body) return
  const rect = body.getBoundingClientRect()
  const top = window.scrollY + rect.top + progress * rect.height - window.innerHeight * READ_LINE
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' })
}

export default function ResumeReading({ kind, title, minutes }: Readonly<ResumeReadingProps>) {
  const [offer, setOffer] = useState<ReadingEntry | null>(null)

  useEffect(() => {
    const path = window.location.pathname
    const openedAt = Date.now()
    let offerTimer = 0
    const saved = loadEntries().find((e) => e.path === path)
    const url = new URL(window.location.href)
    const fromIndex = url.searchParams.has('resume')
    if (fromIndex) {
      url.searchParams.delete('resume')
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    }
    if (saved && isResumable(saved) && !url.hash && window.scrollY < 200) {
      if (fromIndex) {
        // Wait a frame so the article has its final layout before measuring.
        requestAnimationFrame(() => jumpTo(saved.progress))
      } else {
        // A beat after load, so the card arrives once the article has settled instead of with it.
        offerTimer = window.setTimeout(() => {
          setOffer(saved)
          track('reading_resume_offer', { content_surface: kind })
        }, 600)
      }
    }

    let timer = 0
    const startY = window.scrollY
    // On a slow phone the reader is already down the page before this runs; a #heading link puts them there itself.
    let scrolled = startY > 0 && !url.hash
    const save = () => {
      window.clearTimeout(timer)
      // After an in-site link the DOM already holds the next article; measuring it would overwrite this one.
      // A busy phone may not have reported the scroll yet, so the position counts too.
      if ((!scrolled && window.scrollY === startY) || window.location.pathname !== path) return
      const now = measure()
      if (!now) return
      saveEntry({ path, title, kind, minutes, progress: Math.round(now.progress * 1000) / 1000, heading: now.heading, at: Date.now() })
      if (now.progress >= DONE_AT && Date.now() - openedAt > minutes * 60_000 * DONE_AFTER) markDone(path)
    }
    const onScroll = () => {
      scrolled = true
      window.clearTimeout(timer)
      timer = window.setTimeout(save, SAVE_AFTER_MS)
      if (Math.abs(window.scrollY - startY) > DISMISS_AFTER_PX) setOffer(null)
    }
    const onHide = () => {
      if (document.visibilityState === 'hidden') save()
    }
    const unsubscribe = subscribeWindowScroll(onScroll)
    document.addEventListener('visibilitychange', onHide)
    // A link tapped right after a scroll leaves before the timer; by cleanup it is too late to measure.
    document.addEventListener('click', save, true)
    window.addEventListener('pagehide', save)
    return () => {
      window.clearTimeout(offerTimer)
      save()
      unsubscribe()
      document.removeEventListener('visibilitychange', onHide)
      document.removeEventListener('click', save, true)
      window.removeEventListener('pagehide', save)
    }
  }, [kind, title, minutes])

  if (!offer) return null
  return (
    <ResumePill
      variant="article"
      path={offer.path}
      title={offer.heading ?? offer.title}
      minutesLeft={minutesLeft(offer)}
      progress={offer.progress}
      onAction={() => {
        track('reading_resume_click', { content_surface: kind, source: 'article' })
        setOffer(null)
        jumpTo(offer.progress)
      }}
      onDismiss={() => {
        track('reading_resume_dismiss', { content_surface: kind })
        setOffer(null)
      }}
    />
  )
}
