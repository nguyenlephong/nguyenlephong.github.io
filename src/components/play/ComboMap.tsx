'use client'

import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { fill, type Figure, type PlayId, type PlayLocale } from './figure'
import { askLab } from './lab/ask-lab'
import { valueAt, type ComboGrid } from './lab/combos'

type Slider = Figure['sliders'][number]
type Values = Figure['start']

interface ComboMapProps {
  id: PlayId
  locale: PlayLocale
  /** The two sliders the map runs over, across and up. */
  across: Slider
  up: Slider
  values: Values
  words: { title: string; note: string; alt: string }
  onPick: (values: Values) => void
}

const shareOf = ({ min, max }: Slider, value: number) => (value - min) / (max - min)

/** The answer for every pair of the first two sliders, darker where it is larger. The sliders do the same from a keyboard. */
export default function ComboMap({ id, locale, across, up, values, words, onPick }: Readonly<ComboMapProps>) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const pressed = useRef({ x: 0, y: 0 })
  const [grid, setGrid] = useState<ComboGrid | 'failed'>()
  // The map only changes with the numbers it does not show.
  const rest = JSON.stringify({ ...values, [across.key]: 0, [up.key]: 0 })

  useEffect(() => {
    const stop = new AbortController()
    // One worker once a drag settles, not one for every step of it.
    const wait = window.setTimeout(() => {
      askLab({ type: 'combos', id, locale, values: JSON.parse(rest) as Values }, stop.signal)
        .then(setGrid)
        .catch(() => setGrid('failed'))
    }, 120)
    return () => {
      window.clearTimeout(wait)
      stop.abort()
    }
  }, [id, locale, rest])

  useEffect(() => {
    const pen = canvas.current?.getContext('2d')
    if (!pen || !grid || grid === 'failed') return
    const { columns, rows, tones } = grid
    const paint = () => {
      pen.canvas.width = columns
      pen.canvas.height = rows
      pen.fillStyle = getComputedStyle(pen.canvas).color
      tones.forEach((tone, index) => {
        pen.globalAlpha = 0.06 + tone * 0.86
        pen.fillRect(index % columns, rows - 1 - Math.floor(index / columns), 1, 1)
      })
    }
    paint()
    const theme = new MutationObserver(paint)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => theme.disconnect()
  }, [grid])

  if (grid === 'failed') return null // the sliders alone still do the sum

  // For a pointer only: with a keyboard, the two sliders under the map do the same.
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    onPick({
      [across.key]: valueAt(across, (event.clientX - box.left) / box.width),
      [up.key]: valueAt(up, 1 - (event.clientY - box.top) / box.height),
    })
  }

  // Picking on press would move the sliders under a finger that only wants to scroll, so a press waits for its release.
  // A press that turns into a scroll is cancelled and never gets there.
  const press = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    pressed.current = { x: event.clientX, y: event.clientY }
  }
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.buttons !== 1 || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const { x, y } = pressed.current
    const scrolls = event.pointerType === 'touch' && Math.abs(event.clientX - x) <= Math.abs(event.clientY - y)
    if (!scrolls) pick(event)
  }

  const release = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button === 0 && event.currentTarget.hasPointerCapture(event.pointerId)) pick(event)
  }

  const corner = (tone: number) => {
    const index = grid?.tones.indexOf(tone) ?? 0
    const [column, row] = grid ? [index % grid.columns, Math.floor(index / grid.columns)] : [0, 0]
    return [
      across.show(valueAt(across, column / ((grid?.columns ?? 2) - 1))),
      up.show(valueAt(up, row / ((grid?.rows ?? 2) - 1))),
    ] as const
  }
  const [[mostAcross, mostUp], [leastAcross, leastUp]] = [corner(1), corner(0)]
  const alt = fill(words.alt, { across: across.label, up: up.label, mostAcross, mostUp, leastAcross, leastUp })

  return (
    <div className="play__combos">
      <p>{words.title}</p>
      <span className="play__combos-up" aria-hidden="true">
        {up.label}
      </span>
      <div role="img" aria-label={grid ? alt : words.title} onPointerDown={press} onPointerMove={drag} onPointerUp={release}>
        <canvas ref={canvas} />
        <i
          style={{
            left: `${shareOf(across, values[across.key]!) * 100}%`,
            bottom: `${shareOf(up, values[up.key]!) * 100}%`,
          }}
        />
      </div>
      <span className="play__combos-across" aria-hidden="true">
        {across.label}
      </span>
      <p className="play__combos-note" aria-hidden="true">{words.note}</p>
    </div>
  )
}
