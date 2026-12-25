'use client'

import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Figure, PlayId, PlayLocale } from './figure'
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
  words: { title: string; note: string }
  onPick: (values: Values) => void
}

const shareOf = ({ min, max }: Slider, value: number) => (value - min) / (max - min)

/** The answer for every pair of the first two sliders, darker where it is larger. The sliders say the same to a keyboard. */
export default function ComboMap({ id, locale, across, up, values, words, onPick }: Readonly<ComboMapProps>) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [grid, setGrid] = useState<ComboGrid>()
  // The map only changes with the numbers it does not show.
  const rest = JSON.stringify({ ...values, [across.key]: 0, [up.key]: 0 })

  useEffect(() => {
    const stop = new AbortController()
    // One worker once a drag settles, not one for every step of it.
    const wait = window.setTimeout(() => {
      askLab({ type: 'combos', id, locale, values: JSON.parse(rest) as Values }, stop.signal)
        .then(setGrid)
        .catch(() => undefined) // no worker, no map: the sliders do the same
    }, 120)
    return () => {
      window.clearTimeout(wait)
      stop.abort()
    }
  }, [id, locale, rest])

  useEffect(() => {
    const pen = canvas.current?.getContext('2d')
    if (!pen || !grid) return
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

  const pick = (event: PointerEvent<HTMLDivElement>) => {
    if (event.type === 'pointermove' && !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const box = event.currentTarget.getBoundingClientRect()
    if (event.type === 'pointerdown') event.currentTarget.setPointerCapture(event.pointerId)
    onPick({
      [across.key]: valueAt(across, (event.clientX - box.left) / box.width),
      [up.key]: valueAt(up, 1 - (event.clientY - box.top) / box.height),
    })
  }

  return (
    <div className="play__combos" aria-hidden="true">
      <p>{words.title}</p>
      <span className="play__combos-up">{up.label}</span>
      <div onPointerDown={pick} onPointerMove={pick}>
        <canvas ref={canvas} />
        <i
          style={{
            left: `${shareOf(across, values[across.key]!) * 100}%`,
            bottom: `${shareOf(up, values[up.key]!) * 100}%`,
          }}
        />
      </div>
      <span className="play__combos-across">{across.label}</span>
      <p className="play__combos-note">{words.note}</p>
    </div>
  )
}
