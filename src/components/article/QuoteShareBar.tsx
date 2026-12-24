'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { LuCheck, LuLink, LuShare2 } from 'react-icons/lu'
import { track } from '@/lib/analytics'
import './quote-bar.css'

// The small bar over (mouse) or under (touch, clear of the system's own selection menu) a selected passage.

export interface QuoteSelection {
  text: string
  fragment: string
  rect: { top: number; bottom: number; left: number; width: number }
}

export interface QuoteBarLabels {
  copy: string
  copied: string
  share: string
  failed: string
}

interface QuoteShareBarProps {
  url: string
  title: string
  surface: 'blog' | 'notes'
  slug?: string
  labels: QuoteBarLabels
  quote: QuoteSelection
  onDone: () => void
}

const BAR_GAP = 10

export default function QuoteShareBar({ url, title, surface, slug, labels, quote, onDone }: Readonly<QuoteShareBarProps>) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const link = `${url}${quote.fragment}`
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
  const words = quote.text.split(' ').length
  const props = { content_surface: surface, content_slug: slug ?? null, words: words > 40 ? '40+' : words > 12 ? '13-40' : '1-12' }

  const center = Math.min(Math.max(quote.rect.left + quote.rect.width / 2, 120), window.innerWidth - 120)
  const style = {
    left: `${center}px`,
    top: touch ? `${quote.rect.bottom + BAR_GAP}px` : `${quote.rect.top - BAR_GAP}px`,
  } as CSSProperties

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setState('copied')
      track('quote_link_copy', props)
      timer.current = window.setTimeout(onDone, 1400)
    } catch {
      setState('failed')
    }
  }

  const share = async () => {
    track('quote_share', props)
    try {
      await navigator.share({ title, text: `“${quote.text}”`, url: link })
      onDone()
    } catch {
      // the reader closed the share sheet; keep the bar
    }
  }

  return (
    <div
      className={touch ? 'quote-bar quote-bar--below' : 'quote-bar'}
      style={style}
      role="toolbar"
      aria-label={labels.copy}
      // Keep the reader's selection: a mousedown here would otherwise clear it before the click lands.
      onMouseDown={(event) => event.preventDefault()}
    >
      <button type="button" className="quote-bar__btn" onClick={() => void copy()}>
        {state === 'copied' ? <LuCheck aria-hidden="true" /> : <LuLink aria-hidden="true" />}
        <span aria-live="polite">{state === 'copied' ? labels.copied : state === 'failed' ? labels.failed : labels.copy}</span>
      </button>
      {canShare && (
        <button type="button" className="quote-bar__btn quote-bar__btn--icon" onClick={() => void share()} aria-label={labels.share} title={labels.share}>
          <LuShare2 aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
