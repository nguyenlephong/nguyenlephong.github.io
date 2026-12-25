'use client'

import type { CSSProperties } from 'react'
import { LuArrowDown, LuArrowRight, LuX } from 'react-icons/lu'
import { resumeWords } from './resume-labels'
import './resume-pill.css'

// The "continue reading" card at the bottom of the screen. Loaded with next/dynamic only when a reader
// has a place to go back to, so neither its code nor its CSS ride on the first load of any page.

interface ResumePillProps {
  /** The article page offers its own spot; the indexes offer an article. */
  variant: 'article' | 'index'
  /** In place of the usual "continue reading". */
  eyebrow?: string
  /** Path of the article; its first segment picks the card's language. */
  path: string
  title: string
  minutesLeft: number
  /** 0..1, drawn as a hairline along the bottom edge. */
  progress: number
  /** Index pages link to the article; the article page scrolls instead. */
  href?: string
  onAction: () => void
  onDismiss: () => void
}

export default function ResumePill({
  variant,
  eyebrow: said,
  path,
  title,
  minutesLeft,
  progress,
  href,
  onAction,
  onDismiss,
}: Readonly<ResumePillProps>) {
  const Arrow = href ? LuArrowRight : LuArrowDown
  const words = resumeWords(path)
  const eyebrow = said ?? (variant === 'article' ? words.eyebrow : words.continueEyebrow)
  const actionLabel = words.action
  const dismissLabel = words.dismiss
  const meta = words.minutesLeft.replace('{minutes}', String(minutesLeft))
  return (
    <section className="resume-pill" aria-label={eyebrow}>
      <div className="resume-pill__text">
        <span className="resume-pill__eyebrow">{eyebrow}</span>
        <span className="resume-pill__title">{title}</span>
        <span className="resume-pill__meta">{meta}</span>
      </div>
      {href ? (
        <a className="resume-pill__action" href={href} onClick={onAction}>
          {actionLabel}
          <Arrow aria-hidden="true" />
        </a>
      ) : (
        <button type="button" className="resume-pill__action" onClick={onAction}>
          {actionLabel}
          <Arrow aria-hidden="true" />
        </button>
      )}
      <span className="resume-pill__bar" style={{ '--p': progress } as CSSProperties} aria-hidden="true" />
      <button type="button" className="resume-pill__close" onClick={onDismiss} aria-label={dismissLabel} title={dismissLabel}>
        <LuX aria-hidden="true" />
      </button>
    </section>
  )
}
