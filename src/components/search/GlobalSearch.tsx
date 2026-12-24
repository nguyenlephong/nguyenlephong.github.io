'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { useTranslations } from 'next-intl'
import { LuSearch } from 'react-icons/lu'
import { missingChunk } from '@/components/missing-chunk'
import { track } from '@/lib/analytics'
import type { GlobalSearchConfig } from '@/lib/content/search-index'

// Invisible field that holds the iOS keyboard while the dialog mounts; 16px stops Safari zooming on focus.
// Inline on purpose: it keeps these bytes out of the shared initial CSS budget.
const KEYBOARD_PROXY_STYLE = {
  position: 'fixed',
  top: 0,
  left: 0,
  width: 1,
  height: 1,
  padding: 0,
  border: 0,
  fontSize: 16,
  opacity: 0,
  pointerEvents: 'none',
} as const

// The dialog, the matcher and both index fetches stay out of the header chunk
// until the first open (MEP-48).
const GlobalSearchDialog = dynamic(() => import('./GlobalSearchDialog').catch(missingChunk), {
  ssr: false,
})

const noSubscription = () => () => {}
const isApplePlatform = () => /Mac|iPhone|iPad/.test(navigator.userAgent)

interface GlobalSearchProps {
  config: GlobalSearchConfig
  /** Leaves the tab order while the mobile menu acts as a modal. */
  muted?: boolean
}

/** Header trigger plus the Cmd K / Ctrl K shortcut for the site-wide search. */
export default function GlobalSearch({ config, muted = false }: GlobalSearchProps) {
  const t = useTranslations('Nav.search')
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const openRef = useRef(false)
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const keyboardProxyRef = useRef<HTMLInputElement>(null)
  // null on the server and during hydration, so the hint never mismatches.
  const apple = useSyncExternalStore(noSubscription, isApplePlatform, () => null)
  // false on the server, true from hydration on: the keyboard proxy must exist before the first tap.
  const hydrated = useSyncExternalStore(noSubscription, () => true, () => false)

  const openSearch = useCallback((trigger: 'button' | 'shortcut') => {
    if (openRef.current) return
    openRef.current = true
    const active = document.activeElement
    returnFocusRef.current = active instanceof HTMLElement ? active : null
    // iOS opens the keyboard only for a focus inside the tap itself, and the
    // dialog mounts later. Holding focus on a proxy input keeps the keyboard
    // up until the dialog moves focus to its own field.
    if (trigger === 'button' && matchMedia('(pointer: coarse)').matches) {
      keyboardProxyRef.current?.focus({ preventScroll: true })
    }
    setMounted(true)
    setOpen(true)
    track('global_search_open', { trigger })
  }, [])

  // Warms the dialog chunk and both indexes on intent. A failure here is not
  // lost: the dialog retries the load on open and shows its error state.
  const preload = useCallback(() => {
    void import('./GlobalSearchDialog').then((m) => m.preloadSearch(config)).catch(() => {})
  }, [config])

  const closeSearch = useCallback(() => {
    if (!openRef.current) return
    openRef.current = false
    setOpen(false)
    returnFocusRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if (event.key.toLowerCase() !== 'k' || event.altKey || event.shiftKey) return
      if (!(event.metaKey || event.ctrlKey)) return
      event.preventDefault()
      openSearch('shortcut')
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [openSearch])

  return (
    <>
      <button
        type="button"
        className="nav-search-btn"
        inert={muted}
        aria-label={t('label')}
        aria-haspopup="dialog"
        aria-keyshortcuts="Meta+K Control+K"
        onClick={() => openSearch('button')}
        onPointerEnter={preload}
        onFocus={preload}
        onTouchStart={preload}
      >
        <LuSearch aria-hidden="true" />
        {apple !== null && (
          <kbd className="nav-search-kbd" aria-hidden="true">
            {apple ? '⌘K' : 'Ctrl K'}
          </kbd>
        )}
      </button>
      {/* Client-only: a tap can only happen after hydration, so the SSR HTML skips it. */}
      {hydrated && (
        <input
          ref={keyboardProxyRef}
          style={KEYBOARD_PROXY_STYLE}
          type="text"
          inputMode="search"
          aria-hidden="true"
          tabIndex={-1}
          autoComplete="off"
        />
      )}
      {mounted &&
        createPortal(
          <GlobalSearchDialog open={open} onClose={closeSearch} config={config} />,
          document.body,
        )}
    </>
  )
}
