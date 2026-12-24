import { track } from '@/lib/analytics'
import { preloadSearch } from '@/components/search/search-entries'
import type { GlobalSearchConfig } from '@/lib/content/search-index'
import './link-preview.css'

// A card that says what an internal link leads to, from the search index the site already has.
// The link itself stays the control: the card is a visual extra, so it is hidden from screen readers.

const SHOW_AFTER_MS = 220
const HIDE_AFTER_MS = 180
const GAP = 10

let current: HTMLAnchorElement | null = null
let close = () => {}

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

function line(tag: string, className: string, text: string): HTMLElement {
  const element = document.createElement(tag)
  element.className = className
  element.textContent = text
  return element
}

/** Under the link, or above it when the space below is too short. */
function place(card: HTMLElement, link: HTMLElement): void {
  const box = link.getClientRects()[0] ?? link.getBoundingClientRect()
  const { offsetWidth: width, offsetHeight: height } = card
  const left = Math.max(12, Math.min(box.left, window.innerWidth - width - 12))
  const below = link.getBoundingClientRect().bottom + GAP
  const above = box.top - GAP - height
  card.style.left = `${left}px`
  card.style.top = `${below + height > window.innerHeight && above > 0 ? above : below}px`
}

export async function previewLink(link: HTMLAnchorElement, config: GlobalSearchConfig): Promise<void> {
  // The reader may have moved on while this file was loading.
  if (current === link || !link.matches(':hover, :focus-visible')) return
  close()
  current = link

  const events = new AbortController()
  const { signal } = events
  let card: HTMLAnchorElement | null = null
  let timer = 0
  close = () => {
    window.clearTimeout(timer)
    events.abort()
    card?.remove()
    current = null
    close = () => {}
  }
  const shut = close
  const leave = () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(shut, HIDE_AFTER_MS)
  }
  const stay = () => window.clearTimeout(timer)
  link.addEventListener('pointerleave', leave, { signal })
  link.addEventListener('pointerenter', stay, { signal })
  link.addEventListener('blur', leave, { signal })
  link.addEventListener('focus', stay, { signal })
  link.addEventListener('click', shut, { signal })
  // Tabbing to a link can scroll the page, so the card follows its link.
  window.addEventListener('scroll', () => card && place(card, link), { signal, passive: true })
  document.addEventListener('keydown', (event) => event.key === 'Escape' && shut(), { signal })

  await wait(SHOW_AFTER_MS)
  if (signal.aborted) return
  const entries = await preloadSearch(config)
  if (signal.aborted) return
  const path = link.pathname.replace(/^\/[a-z]{2}(?=\/)/, '')
  const entry = entries?.find(({ href }) => href === path)
  if (!entry || !link.isConnected) return shut()

  card = document.createElement('a')
  card.className = 'link-preview'
  card.href = link.href
  card.tabIndex = -1
  card.setAttribute('aria-hidden', 'true')
  const minutes = config.locale === 'vi' ? `${entry.minutes} phút đọc` : `${entry.minutes} min read`
  card.append(
    line('span', 'link-preview__title', entry.title),
    line('span', 'link-preview__summary', entry.summary),
    line('span', 'link-preview__meta', entry.section ? `${entry.section}, ${minutes}` : minutes),
  )
  card.addEventListener('pointerenter', stay, { signal })
  card.addEventListener('pointerleave', leave, { signal })
  card.addEventListener('click', shut, { signal })
  document.body.append(card)
  place(card, link)
  track('link_preview_open', { target_surface: entry.surface, target_slug: entry.slug })
}
