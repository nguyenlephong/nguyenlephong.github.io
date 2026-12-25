'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { track } from '@/lib/analytics'

interface Stop {
  href: string
  title: string
  reason: string
  minutes: string
}

const LEAVE_MS = 200
const GAP = 14

/** What the list further down says about the stop behind a dot. */
function readStop(dot: HTMLElement): Stop | undefined {
  const path = document.getElementById(dot.dataset['path'] ?? '')
  const link = path?.querySelector<HTMLAnchorElement>(`.paths__link[href$="${dot.dataset['stop']}"]`)
  const stop = link?.closest('.paths__stop')
  if (!link || !stop) return undefined
  const text = (part: string) => stop.querySelector(`.paths__${part}`)?.textContent ?? ''
  return { href: link.href, title: link.textContent ?? '', reason: text('reason'), minutes: text('minutes') }
}

/** Under the dot, or above it when there is no room, and never past the edge of the screen. */
function place(card: HTMLElement, dot: HTMLElement) {
  const box = dot.getBoundingClientRect()
  const { offsetWidth: width, offsetHeight: height } = card
  const left = Math.max(12, Math.min(box.left + box.width / 2 - width / 2, window.innerWidth - width - 12))
  const below = box.bottom + GAP
  card.style.left = `${left}px`
  card.style.top = `${below + height > window.innerHeight ? box.top - GAP - height : below}px`
}

/**
 * Says which article a dot of the map is, on hover or on a tap. The dots are hidden from screen readers and the
 * keyboard, and so is this card: both get the same words from the list, which every line of the map links to.
 */
export default function StopCard() {
  const card = useRef<HTMLAnchorElement>(null)
  const dotShown = useRef<HTMLElement>(null)
  const [stop, setStop] = useState<Stop>()

  // Once the words are in the card, and before anything is painted: only then can it be measured.
  useLayoutEffect(() => {
    if (!stop || !card.current || !dotShown.current) return
    card.current.showPopover()
    place(card.current, dotShown.current)
  }, [stop])

  useEffect(() => {
    const box = card.current
    const map = box?.closest('nav')
    if (!box || !map || typeof box.showPopover !== 'function') return
    const events = new AbortController()
    const { signal } = events
    let timer = 0

    const hide = () => {
      if (box.matches(':popover-open')) box.hidePopover()
      dotShown.current?.removeAttribute('data-shown')
      dotShown.current = null
    }
    const show = (dot: HTMLElement) => {
      window.clearTimeout(timer)
      if (dot === dotShown.current) return
      const found = readStop(dot)
      if (!found) return
      hide()
      dotShown.current = dot
      dot.setAttribute('data-shown', '')
      setStop(found)
      track('paths_stop', { path: dot.dataset['path'], article: dot.dataset['stop'] })
    }
    const dotOf = ({ target }: Event) => (target instanceof Element ? target.closest<HTMLElement>('[data-stop]') : null)

    // Not pointerover: that also fires, with the mouse still, for a dot the closing card uncovers.
    map.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return
      const dot = dotOf(event)
      if (dot) show(dot)
      else if (box.contains(event.target as Node)) window.clearTimeout(timer)
    }, { signal })
    map.addEventListener('pointerout', (event) => {
      if (event.pointerType !== 'mouse') return
      window.clearTimeout(timer)
      timer = window.setTimeout(hide, LEAVE_MS)
    }, { signal })
    map.addEventListener('click', (event) => {
      const dot = dotOf(event)
      if (dot) show(dot)
    }, { signal })
    document.addEventListener('pointerdown', (event) => {
      if (!dotOf(event) && !box.contains(event.target as Node)) hide()
    }, { signal })
    document.addEventListener('keydown', ({ key }) => key === 'Escape' && hide(), { signal })
    window.addEventListener('scroll', hide, { signal, passive: true })
    return () => {
      window.clearTimeout(timer)
      events.abort()
      hide()
    }
  }, [])

  return (
    <a
      ref={card}
      popover="manual"
      className="paths__card"
      href={stop?.href}
      tabIndex={-1}
      aria-hidden="true"
      data-cross-link
      data-source="paths_dot"
    >
      <b>{stop?.title}</b>
      <span>{stop?.reason}</span>
      <small>{stop?.minutes}</small>
    </a>
  )
}
