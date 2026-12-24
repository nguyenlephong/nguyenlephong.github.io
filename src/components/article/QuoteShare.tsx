'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { missingChunk } from '@/components/missing-chunk'
import { textFragment } from '@/lib/content/text-fragment'
import type { QuoteBarLabels, QuoteSelection } from './QuoteShareBar'

const QuoteShareBar = dynamic(() => import('./QuoteShareBar').catch(missingChunk), { ssr: false })

// When a reader selects a passage in an article, offer a link that opens the article at that passage
// (a URL text fragment the browser highlights itself). This part only watches the selection;
// the bar and its CSS load the first time there is something to share.

interface QuoteShareProps {
  url: string
  title: string
  surface: 'blog' | 'notes'
  slug?: string
  labels: QuoteBarLabels
}

const SETTLE_MS = 220

/** Widen a range to whole words, so the fragment never starts or ends mid-word (fragments match words). */
function wholeWords(source: Range): Range {
  const range = source.cloneRange()
  const isWordChar = (ch: string | undefined) => !!ch && /[\p{L}\p{N}]/u.test(ch)
  const start = range.startContainer
  if (start.nodeType === Node.TEXT_NODE) {
    const text = start.textContent ?? ''
    let i = range.startOffset
    while (i > 0 && isWordChar(text[i - 1])) i -= 1
    range.setStart(start, i)
  }
  const end = range.endContainer
  if (end.nodeType === Node.TEXT_NODE) {
    const text = end.textContent ?? ''
    let i = range.endOffset
    while (i < text.length && isWordChar(text[i])) i += 1
    range.setEnd(end, i)
  }
  return range
}

function readSelection(): QuoteSelection | null {
  const selection = window.getSelection()
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null
  const body = document.querySelector<HTMLElement>('[data-article-content]')
  const range = selection.getRangeAt(0)
  if (!body || !body.contains(range.commonAncestorContainer)) return null
  // A figure's answer is not on the page the recipient opens.
  const figure = body.querySelector('.play')
  if (figure && range.intersectsNode(figure)) return null
  const words = wholeWords(range)
  const text = words.toString()
  const fragment = textFragment(text, body.textContent ?? '')
  if (!fragment) return null
  const rect = range.getBoundingClientRect()
  return { text: text.replace(/\s+/g, ' ').trim(), fragment, rect: { top: rect.top, bottom: rect.bottom, left: rect.left, width: rect.width } }
}

export default function QuoteShare(props: Readonly<QuoteShareProps>) {
  const [quote, setQuote] = useState<QuoteSelection | null>(null)

  useEffect(() => {
    let timer = 0
    let pointerDown = false
    const update = () => {
      window.clearTimeout(timer)
      // Wait until the reader lets go, so the bar does not chase the selection while it is being drawn.
      timer = window.setTimeout(() => {
        if (!pointerDown) setQuote(readSelection())
      }, SETTLE_MS)
    }
    const onDown = (event: PointerEvent) => {
      if ((event.target as Element | null)?.closest('.quote-bar')) return
      pointerDown = true
    }
    const onUp = () => {
      pointerDown = false
      update()
    }
    const onScroll = () => setQuote((current) => (current ? readSelection() : current))
    document.addEventListener('selectionchange', update)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('pointerup', onUp)
    document.addEventListener('pointercancel', onUp) // a touch scroll ends here, not in pointerup
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('selectionchange', update)
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', onUp)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  if (!quote) return null
  // Keyed by passage: a new selection starts with a fresh label, not the last one's "Copied".
  return <QuoteShareBar key={quote.fragment} {...props} quote={quote} onDone={() => setQuote(null)} />
}
