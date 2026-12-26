'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { track } from '@/lib/analytics'
import { endsOf } from './own-path'
import { fillWords, fitsIn } from './paths-math'
import { useOwnPath } from './use-own-path'

interface TimeBudgetProps {
  locale: string
  /** For each line of the map, the minutes gone by the end of each of its stops. */
  ends: readonly (readonly number[])[]
  /** The scale of the map, in minutes. */
  longest: number
  words: { ask: string; have: string; fits: string; whole: string }
}

/** "You have 20 minutes": a handle on the map's own scale, and how far each line gets in that time. */
export default function TimeBudget({ locale, ends: given, longest, words }: Readonly<TimeBudgetProps>) {
  const own = useOwnPath(locale)
  // The reader's own line is the last one of the map.
  const ends = useMemo(() => (own.length > 0 ? [...given, endsOf(own)] : given), [given, own])
  const box = useRef<HTMLDivElement>(null)
  const used = useRef(false)
  const [minutes, setMinutes] = useState(longest)
  const whole = ends.filter((stops) => fitsIn(stops, minutes) === stops.length).length
  const free = minutes === longest

  // The map is written by the server and has no code of its own, so it reads the budget from these.
  useEffect(() => {
    const map = box.current?.closest('nav')
    if (!map) return
    map.toggleAttribute('data-have', !free)
    map.style.setProperty('--have', String(minutes / longest))
    map.querySelectorAll<HTMLElement>('li').forEach((line, row) => {
      const stops = ends[row]
      if (stops) line.style.setProperty('--fits', `"${fillWords(words.fits, { fits: fitsIn(stops, minutes), count: stops.length })}"`)
    })
  }, [ends, free, longest, minutes, words])

  return (
    <div className="paths__time" ref={box}>
      <label>
        <span>{free ? words.ask : fillWords(words.have, { minutes })}</span>
        <input
          type="range"
          min={0}
          max={longest}
          value={minutes}
          aria-valuetext={fillWords(`${words.have}. ${words.whole}`, { minutes, whole, count: ends.length })}
          style={{ '--p': minutes / longest } as CSSProperties}
          onChange={({ target }) => {
            setMinutes(target.valueAsNumber)
            if (!used.current) track('paths_time')
            used.current = true
          }}
        />
      </label>
    </div>
  )
}
