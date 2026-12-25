'use client'

import { useEffect, useState } from 'react'
import type { GuessCopy } from '@/lib/content/guess-quiz'
import { fill, type PlayLocale } from './figure'
import { askLab } from './lab/ask-lab'
import { BLIND_BINS, BLIND_END, type BlindResult } from './lab/blind'

interface BlindCrowdProps {
  locale: PlayLocale
  copy: GuessCopy
  /** Places of the answers on their sliders, and the reader's average miss, all as shares of a slider. */
  answers: number[]
  mine: number
}

/** The reader's average miss inside a crowd of machines that guess at random. */
export default function BlindCrowd({ locale, copy, answers, mine }: Readonly<BlindCrowdProps>) {
  const [crowd, setCrowd] = useState<BlindResult | 'failed'>()
  const asked = answers.join()

  useEffect(() => {
    const stop = new AbortController()
    askLab({ type: 'blind', answers: asked.split(',').map(Number), mine }, stop.signal)
      .then(setCrowd)
      .catch(() => setCrowd('failed'))
    return () => stop.abort()
  }, [asked, mine])

  if (crowd === 'failed') return null // the rest of the result stands without it

  const percent = (share: number, digits: number) =>
    share.toLocaleString(locale, { style: 'percent', maximumFractionDigits: digits })
  // "100%" would claim more than 200,000 draws can show.
  const beaten = crowd && percent(Math.min(0.999, Math.floor(crowd.beaten * 1000) / 1000), 1)
  const tallest = Math.max(...(crowd?.bins ?? [1]))
  const place = Math.min(1, mine / BLIND_END) * BLIND_BINS

  return (
    <section className="guess__crowd" aria-labelledby="guess-crowd">
      <h2 id="guess-crowd">{copy.crowdTitle}</h2>
      {/* The chart keeps its height while the worker counts, so nothing below it moves. */}
      <svg viewBox={`0 0 ${BLIND_BINS} 16`} preserveAspectRatio="none" aria-hidden="true">
        {crowd?.bins.map((size, index) => (
          <rect
            key={index}
            x={index + 0.12}
            width={0.76}
            y={16 - (size / tallest) * 16}
            height={(size / tallest) * 16}
            data-beaten={index + 0.5 > place || undefined}
            style={{ '--bin': index } as React.CSSProperties}
          />
        ))}
        <line x1={place} x2={place} y1={0} y2={16} />
      </svg>
      <p className="guess__crowd-scale" aria-hidden="true">
        <span>{copy.crowdNear}</span>
        <span>{copy.crowdFar}</span>
      </p>
      <p className="guess__crowd-lead" role="status">
        {beaten && fill(copy.crowdLead, { beaten })}
      </p>
      {crowd && (
        <p className="play__rest">
          {fill(copy.crowdRest, { count: String(answers.length), mine: percent(mine, 0), average: percent(crowd.average, 0) })}
        </p>
      )}
    </section>
  )
}
