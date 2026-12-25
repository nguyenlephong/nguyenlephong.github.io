'use client'

import type { CSSProperties, ReactNode } from 'react'
import { endsOf } from './own-path'
import { fillWords } from './paths-math'
import { useOwnPath } from './use-own-path'

interface OwnLineProps {
  locale: string
  row: number
  /** The scale of the map, in minutes. */
  longest: number
  /** "{minutes} min" */
  short: string
  /** The branch and the link of the line. */
  children: ReactNode
}

/** The reader's own path as a line of the map: dashed until it has a stop, then to scale like the others. */
export default function OwnLine({ locale, row, longest, short, children }: Readonly<OwnLineProps>) {
  const stops = useOwnPath(locale)
  const ends = endsOf(stops)
  const minutes = ends.at(-1) ?? 0
  return (
    <li
      className={minutes ? undefined : 'paths__blank'}
      style={{ '--row': row, '--end': minutes ? Math.min(1, minutes / longest) : 0.3 } as CSSProperties}
    >
      {children}
      <span className="paths__rail" aria-hidden="true">
        {stops.map(({ slug, href }, index) => {
          const start = (ends[index - 1] ?? 0) / longest
          // Longer than the map: the line stops at its edge, and its length says the rest.
          return start < 1 ? (
            <i
              key={slug}
              data-path="own"
              data-stop={href}
              style={{ '--at': start, '--to': ends[index]! / longest } as CSSProperties}
            />
          ) : null
        })}
      </span>
      {minutes > 0 && <span className="paths__length">{fillWords(short, { minutes })}</span>}
    </li>
  )
}
