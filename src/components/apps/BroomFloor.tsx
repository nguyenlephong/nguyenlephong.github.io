'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { AppsCopyLocale, AppsPageCopy, BroomDemoItem } from '@/app/[locale]/(site)/apps/apps.data'
import { loadGsap, MOTION_OK } from '@/components/motion/loadGsap'
import { track } from '@/lib/analytics'
import { createDust, type Dust } from './broomDust'

interface BroomFloorProps {
  items: BroomDemoItem[]
  copy: AppsPageCopy['broom']
  locale: AppsCopyLocale
}

// Disc centres as [wide x, wide y, narrow x, narrow y], on a 1000 x 620 and a 340 x 650 board (apps.css).
// The radius is not here: it follows the square root of the size, so the area is the size.
const SPOTS: Record<string, [number, number, number, number]> = {
  simulators: [140, 142, 84, 84],
  swap: [692, 142, 254, 90],
  'go-build': [416, 178, 96, 286],
  pnpm: [905, 72, 264, 260],
  volumes: [908, 258, 304, 374],
  'old-node': [566, 344, 207, 362],
  'derived-data': [264, 340, 62, 446],
  'node-compile': [796, 338, 176, 462],
}

const BRISTLES = Array.from({ length: 23 }, (_, i) => (i - 11) / 11)

const formatSize = (gb: number, locale: AppsCopyLocale): string =>
  `${gb.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 1 })} GB`

/**
 * A disk as gold dust on a lacquer tray, one grain for every 10 MB. Drag the broom through it, or press a disc.
 * The discs are real buttons over the canvas, so the demo reads and works the same from a keyboard.
 */
export default function BroomFloor({ items, copy, locale }: Readonly<BroomFloorProps>) {
  const floorRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const broomRef = useRef<HTMLSpanElement>(null)
  const freedRef = useRef<HTMLElement>(null)
  const dust = useRef<Dust | null>(null)
  const pressedAt = useRef<[number, number]>([0, 0])
  // Goes up whenever someone acts, so an automatic sweep knows it was interrupted.
  const run = useRef(0)
  const [live, setLive] = useState(false)
  const [tried, setTried] = useState<string[]>([])
  const [last, setLast] = useState<string | null>(null)
  const [finished, setFinished] = useState(false)

  const size = (gb: number): string => formatSize(gb, locale)

  useEffect(() => {
    const floor = floorRef.current
    const canvas = canvasRef.current
    const broom = broomRef.current
    if (!floor || !canvas || !broom) return
    let cancelled = false
    let observer: IntersectionObserver | null = null
    let opening: ReturnType<typeof setTimeout> | undefined

    const begin = (gsap: Parameters<typeof createDust>[0]['gsap']): void => {
      if (cancelled) return
      dust.current = createDust({
        floor,
        canvas,
        broom,
        items,
        gsap,
        size: (gb) => formatSize(gb, locale),
        onFreed: (gb) => {
          if (freedRef.current) freedRef.current.textContent = formatSize(gb, locale)
        },
        onTry: (item) => {
          setTried((ids) => [...ids, item.id])
          setLast(item.id)
          track('apps_demo_interact', { app_id: 'broom', action: 'sweep', item: item.id, verdict: item.verdict })
        },
      })
      if (!dust.current) return
      setLive(true)
      if (!gsap) return
      observer = new IntersectionObserver(
        ([entry]) => {
          dust.current?.setVisible(entry?.isIntersecting ?? false)
          // Long enough to read the total before it falls apart.
          if ((entry?.intersectionRatio ?? 0) > 0.45) {
            opening ??= setTimeout(() => dust.current?.open(), 1500)
          }
        },
        { threshold: [0, 0.46] }
      )
      observer.observe(floor)
    }

    // The numbers are drawn with the page's own font, so wait for it.
    void document.fonts.ready.then(() => {
      if (cancelled) return
      if (window.matchMedia(MOTION_OK).matches) loadGsap().then(({ gsap }) => begin(gsap), () => begin(null))
      else begin(null)
    })
    return () => {
      cancelled = true
      clearTimeout(opening)
      observer?.disconnect()
      dust.current?.kill()
      dust.current = null
    }
  }, [items, locale])

  const safe = items.filter((item) => item.verdict === 'sweep')
  const left = items.reduce((sum, item) => sum + item.gb, 0) - safe.reduce((sum, item) => sum + item.frees, 0)
  const current = items.find((item) => item.id === last)

  const press = (item: BroomDemoItem): void => {
    run.current += 1
    setFinished(false)
    setLast(item.id)
    dust.current?.sweep(item.id)
  }

  const clear = (): void => {
    run.current += 1
    dust.current?.reset()
    setTried([])
    setLast(null)
    setFinished(false)
  }

  // Starts from a full tray and takes only what the app itself would tick.
  const sweepAll = (): void => {
    clear()
    const mine = run.current
    const next = (i: number): void => {
      if (mine !== run.current) return
      const item = safe[i]
      if (item) dust.current?.sweep(item.id, () => next(i + 1))
      else setFinished(true)
    }
    next(0)
    track('apps_demo_interact', { app_id: 'broom', action: 'auto' })
  }

  const reset = (): void => {
    clear()
    track('apps_demo_interact', { app_id: 'broom', action: 'reset' })
  }

  let message = copy.start
  if (finished) message = copy.done.replace('{left}', size(left))
  else if (current) message = current.reason[locale]

  return (
    <div className="apps-stage-play broom-demo">
      <div
        ref={floorRef}
        className="broom-floor"
        role="group"
        aria-label={copy.floor}
        data-live={live ? '' : undefined}
        onPointerDown={(event) => {
          pressedAt.current = [event.clientX, event.clientY]
          run.current += 1
          setFinished(false)
        }}
      >
        <canvas ref={canvasRef} className="broom-dust" aria-hidden="true" />
        {items.map((item) => {
          const [wx, wy, nx, ny] = SPOTS[item.id] ?? [500, 310, 170, 325]
          const spot = { '--wx': wx, '--wy': wy, '--nx': nx, '--ny': ny, '--root': Math.sqrt(item.gb).toFixed(3) }
          return (
            <button
              key={item.id}
              type="button"
              className="broom-disc"
              data-item={item.id}
              data-state={tried.includes(item.id) ? item.verdict : undefined}
              style={spot as CSSProperties}
              onClick={(event) => {
                // The click that ends a drag is not a second sweep. A key press has detail 0.
                const [x, y] = pressedAt.current
                if (event.detail === 0 || Math.hypot(event.clientX - x, event.clientY - y) < 8) press(item)
              }}
            >
              <span className="broom-disc-label">
                {item.name[locale]} <b>{size(item.gb)}</b>
              </span>
            </button>
          )
        })}
        <span ref={broomRef} className="broom-tool" aria-hidden="true">
          <svg viewBox="0 0 160 260" width="160" height="260">
            <g className="broom-bristles" fill="none" strokeLinecap="round">
              {BRISTLES.map((t, i) => (
                <path
                  key={t}
                  d={`M${80 + t * 13} 138 Q${80 + t * 34} 190 ${80 + t * 62} ${250 - t * t * 20 - (i % 3) * 5}`}
                  stroke={['#8a5a1c', '#d49a3a', '#f3cf7e'][i % 3]}
                  strokeWidth={4.6}
                />
              ))}
            </g>
            <path d="M75 6 Q80 0 85 6 L89 128 H71 Z" fill="#b9782b" />
            <path d="M80 4 L83 126" stroke="#f3cf7e" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
            <path d="M74 40 H86 M73 78 H87" stroke="#6b3f12" strokeWidth="2.5" />
            <path d="M68 118 H92 L98 146 H62 Z" fill="#c4331f" />
            <path d="M66 126 H94 M64 135 H96" stroke="#ffb08a" strokeWidth="2" />
          </svg>
        </span>
      </div>

      <div className="broom-panel">
        <p className="broom-freed">
          {copy.freed} <strong ref={freedRef}>{size(0)}</strong>
        </p>
        {/* Stays mounted so a screen reader hears each verdict. */}
        <p className="broom-says" aria-live="polite">
          {current && !finished && (
            <b data-verdict={current.verdict}>
              {current.name[locale]}: {copy.verdicts[current.verdict]}.{' '}
            </b>
          )}
          {message}
        </p>
        <div className="broom-controls">
          <button type="button" className="apps-btn broom-auto" onClick={sweepAll} disabled={!live}>
            {copy.auto}
          </button>
          {/* Always there, so nothing moves under a finger. */}
          <button type="button" className="apps-btn apps-btn--quiet" onClick={reset} disabled={tried.length === 0}>
            {copy.reset}
          </button>
        </div>
      </div>
      <p className="broom-note">{copy.note}</p>
    </div>
  )
}
