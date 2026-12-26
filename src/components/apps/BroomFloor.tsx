'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { AppsCopyLocale, AppsPageCopy, BroomDemoItem } from '@/app/[locale]/(site)/apps/apps.data'
import { track } from '@/lib/analytics'

interface BroomFloorProps {
  items: BroomDemoItem[]
  copy: AppsPageCopy['broom']
  locale: AppsCopyLocale
}

// One stroke of the broom, a little longer than the box animation in apps.css.
const STROKE_MS = 700

/**
 * A disk laid out as a floor. Tap a box to try deleting it: caches fly off, shared files leave a remainder,
 * and the things Broom would never touch stay put and say why. The broom only moves when someone acts.
 */
export default function BroomFloor({ items, copy, locale }: Readonly<BroomFloorProps>) {
  const [tried, setTried] = useState<string[]>([])
  const [last, setLast] = useState<string | null>(null)
  const [strokes, setStrokes] = useState(0)
  const [finished, setFinished] = useState(false)
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null)
  const boxes = useRef<Record<string, HTMLButtonElement | null>>({})
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  const stop = (): void => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }
  useEffect(() => stop, [])

  const size = (gb: number): string =>
    `${gb.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 1 })} GB`

  const freed = items.reduce((sum, item) => (tried.includes(item.id) ? sum + item.frees : sum), 0)
  const total = items.reduce((sum, item) => sum + item.gb, 0)
  const current = items.find((item) => item.id === last)

  const stroke = (id: string): void => {
    const box = boxes.current[id]
    if (box) setSpot({ x: box.offsetLeft + box.offsetWidth / 2, y: box.offsetTop + box.offsetHeight / 2 })
    setTried((ids) => (ids.includes(id) ? ids : [...ids, id]))
    setLast(id)
    setStrokes((n) => n + 1)
  }

  const tap = (item: BroomDemoItem): void => {
    stop()
    setFinished(false)
    stroke(item.id)
    track('apps_demo_interact', { app_id: 'broom', action: 'sweep', item: item.id, verdict: item.verdict })
  }

  // Starts from a full floor and takes only what the app itself would tick.
  const sweepAll = (): void => {
    stop()
    setTried([])
    setFinished(false)
    const safe = items.filter((item) => item.verdict === 'sweep')
    const gap = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : STROKE_MS
    safe.forEach((item, i) => timers.current.push(setTimeout(() => stroke(item.id), gap * i)))
    timers.current.push(setTimeout(() => setFinished(true), gap * safe.length))
    track('apps_demo_interact', { app_id: 'broom', action: 'auto' })
  }

  const reset = (): void => {
    stop()
    setTried([])
    setLast(null)
    setFinished(false)
    setSpot(null)
    track('apps_demo_interact', { app_id: 'broom', action: 'reset' })
  }

  let message = copy.start
  if (finished) message = copy.done.replace('{left}', size(total - freed))
  else if (current) message = current.reason[locale]

  return (
    <div className="apps-stage-play broom-demo">
      <div className="broom-floor" role="group" aria-label={copy.floor}>
        {items.map((item) => {
          const done = tried.includes(item.id)
          return (
            <button
              key={item.id}
              ref={(el) => {
                boxes.current[item.id] = el
              }}
              type="button"
              className="broom-box"
              data-state={done ? item.verdict : undefined}
              onClick={() => tap(item)}
            >
              <span className="broom-box-face">
                <span className="broom-box-name">{item.name[locale]}</span>{' '}
                <span className="broom-box-size">
                  {size(done && item.verdict === 'partial' ? item.gb - item.frees : item.gb)}
                </span>
              </span>
              {done && (
                <span className="broom-box-tag">
                  {item.frees > 0 ? `+${size(item.frees)}` : copy.verdicts[item.verdict]}
                </span>
              )}
            </button>
          )
        })}
        {spot && (
          <span
            className="broom-sprite"
            style={{ '--bx': `${spot.x}px`, '--by': `${spot.y}px` } as CSSProperties}
            aria-hidden="true"
          >
            <svg key={strokes} viewBox="0 0 64 64" width="64" height="64">
              <path d="M44 4 L50 8 L36 32 L29 28 Z" fill="#35e0c8" />
              <path d="M25 27 L40 36 L37 42 L21 33 Z" fill="#8f7bff" />
              <path d="M20 34 L37 43 C36 52 30 59 21 61 L18 55 L14 58 L12 51 L6 52 C5 44 11 37 20 34 Z" fill="#5fd0ff" />
              <path d="M22 39 L14 56 M28 42 L21 59" stroke="#2b1a6b" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
        )}
      </div>

      <div className="broom-panel">
        <p className="broom-freed">
          {copy.freed} <strong>{size(freed)}</strong>
        </p>
        {/* Stays mounted so a screen reader hears each verdict. */}
        <p className="broom-says" aria-live="polite">
          {current && !finished && (
            <b>
              {current.name[locale]}: {copy.verdicts[current.verdict]}.{' '}
            </b>
          )}
          {message}
        </p>
      </div>

      <div className="broom-controls">
        <button type="button" className="apps-btn broom-auto" onClick={sweepAll}>
          {copy.auto}
        </button>
        {/* Always there, so nothing moves under a finger. */}
        <button type="button" className="apps-btn apps-btn--quiet" onClick={reset} disabled={tried.length === 0}>
          {copy.reset}
        </button>
      </div>
      <p className="broom-note">{copy.note}</p>
    </div>
  )
}
