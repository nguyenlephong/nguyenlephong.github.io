'use client'

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { routing } from '@/i18n/routing'

type ProgressPhase = 'idle' | 'loading' | 'finishing'

const FINISH_DELAY_MS = 90
const RESET_DELAY_MS = 660
const PROGRESS_RESET_DELAY_MS = RESET_DELAY_MS + 220
const FAILSAFE_DELAY_MS = 12000
const START_PROGRESS = 0.08
const ROUTE_PROGRESS_STEPS = [
  { delay: 80, value: 0.36 },
  { delay: 420, value: 0.62 },
  { delay: 1100, value: 0.78 },
  { delay: 2200, value: 0.88 },
]

function clearTimer(timer: { current: number | null }) {
  if (timer.current) {
    window.clearTimeout(timer.current)
    timer.current = null
  }
}

function isPlainLeftClick(event: MouseEvent): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.shiftKey
  )
}

function findNavigableLink(target: EventTarget | null): HTMLAnchorElement | null {
  if (!(target instanceof Element)) return null

  const anchor = target.closest('a[href]')
  if (!(anchor instanceof HTMLAnchorElement)) return null
  if (anchor.target && anchor.target !== '_self') return null
  if (anchor.hasAttribute('download')) return null

  const rawHref = anchor.getAttribute('href')
  if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
    return null
  }

  const url = new URL(anchor.href, window.location.href)
  if (url.origin !== window.location.origin) return null

  // Only a new pathname finishes the bar, so nothing else may start it.
  if (url.pathname === window.location.pathname) return null

  return anchor
}

// Pages of this site. Files (/x.pdf, feed.xml), other sites on the host and Studio, which starts from a clean
// document on purpose, keep their normal load.
const SITE_PAGE = new RegExp(`^/(${routing.locales.join('|')})(?!/studio(/|$))(/[^.]*)?$`)

export default function RouteProgressBar() {
  const pathname = usePathname()
  const router = useRouter()
  const [phase, setPhase] = useState<ProgressPhase>('idle')
  const [progress, setProgress] = useState(0)
  const isFirstPath = useRef(true)
  const lastPath = useRef(pathname)
  const finishTimer = useRef<number | null>(null)
  const resetTimer = useRef<number | null>(null)
  const progressResetTimer = useRef<number | null>(null)
  const failsafeTimer = useRef<number | null>(null)
  const advanceTimers = useRef<number[]>([])

  const clearAdvanceTimers = useCallback(() => {
    for (const timer of advanceTimers.current) {
      window.clearTimeout(timer)
    }
    advanceTimers.current = []
  }, [])

  const finish = useCallback(() => {
    clearTimer(failsafeTimer)
    clearTimer(finishTimer)
    clearTimer(resetTimer)
    clearTimer(progressResetTimer)
    clearAdvanceTimers()

    finishTimer.current = window.setTimeout(() => {
      setPhase('finishing')
      setProgress(1)
    }, FINISH_DELAY_MS)

    resetTimer.current = window.setTimeout(() => {
      setPhase('idle')
    }, RESET_DELAY_MS)

    progressResetTimer.current = window.setTimeout(() => {
      setProgress(0)
    }, PROGRESS_RESET_DELAY_MS)
  }, [clearAdvanceTimers])

  const start = useCallback(() => {
    clearTimer(finishTimer)
    clearTimer(resetTimer)
    clearTimer(progressResetTimer)
    clearTimer(failsafeTimer)
    clearAdvanceTimers()
    setPhase('loading')
    setProgress(START_PROGRESS)

    advanceTimers.current = ROUTE_PROGRESS_STEPS.map(({ delay, value }) =>
      window.setTimeout(() => {
        setProgress((current) => Math.max(current, value))
      }, delay),
    )
    failsafeTimer.current = window.setTimeout(finish, FAILSAFE_DELAY_MS)
  }, [clearAdvanceTimers, finish])

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || !isPlainLeftClick(event)) return
      if (findNavigableLink(event.target)) start()
    }

    // Back from an in-page anchor keeps the pathname.
    const handlePopState = () => {
      if (window.location.pathname !== lastPath.current) start()
    }

    // Links written as plain HTML (article text, lists, the site index) move within the app like every other link.
    // On window, so React links and the click trackers on document have had their turn.
    const handlePlainLink = (event: MouseEvent) => {
      if (event.defaultPrevented || !isPlainLeftClick(event)) return
      const link = findNavigableLink(event.target)
      if (!link || !SITE_PAGE.test(link.pathname)) return
      event.preventDefault()
      router.push(link.pathname + link.search + link.hash)
    }

    document.addEventListener('click', handleClick, true)
    window.addEventListener('click', handlePlainLink)
    window.addEventListener('popstate', handlePopState)
    window.addEventListener('pageshow', finish)

    return () => {
      document.removeEventListener('click', handleClick, true)
      window.removeEventListener('click', handlePlainLink)
      window.removeEventListener('popstate', handlePopState)
      window.removeEventListener('pageshow', finish)
      clearTimer(finishTimer)
      clearTimer(resetTimer)
      clearTimer(progressResetTimer)
      clearTimer(failsafeTimer)
      clearAdvanceTimers()
    }
  }, [clearAdvanceTimers, finish, router, start])

  useEffect(() => {
    lastPath.current = pathname
    if (isFirstPath.current) {
      isFirstPath.current = false
      return
    }

    finish()
  }, [finish, pathname])

  const progressStyle = {
    '--route-progress': progress.toFixed(3),
  } as CSSProperties

  return (
    <div
      className={`route-progress route-progress--${phase}`}
      style={progressStyle}
      aria-hidden="true"
    >
      <span className="route-progress__bar" />
    </div>
  )
}
