'use client'

import { useCallback, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { LuCheck, LuPalette } from 'react-icons/lu'
import { track } from '@/lib/analytics'
import { useDismissibleMenu } from '@/components/reading/useDismissibleMenu'
import {
  READING_BACKGROUNDS,
  READING_BACKGROUND_STORAGE_KEY,
  type ReadingBackground,
} from './ReadingBackgroundScript'

function applyBackground(background: ReadingBackground) {
  document.documentElement.setAttribute('data-reading-background', background)
  try {
    localStorage.setItem(READING_BACKGROUND_STORAGE_KEY, background)
  } catch {
    // ignore
  }
}

/** Safe as an initial state: the reader sheet mounts this only after a tap, never on the server. */
function storedBackground(): ReadingBackground {
  try {
    const stored = localStorage.getItem(READING_BACKGROUND_STORAGE_KEY)
    return READING_BACKGROUNDS.find((background) => background === stored) ?? 'plain'
  } catch {
    return 'plain'
  }
}

export default function ReadingBackgroundSwitcher() {
  const t = useTranslations('Nav.background')
  const [current, setCurrent] = useState(storedBackground)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const focusTrigger = useCallback(() => triggerRef.current?.focus(), [])
  const { ref, open, setOpen } = useDismissibleMenu(focusTrigger)

  const handlePick = (background: ReadingBackground) => {
    setCurrent(background)
    applyBackground(background)
    setOpen(false)
    focusTrigger()
    track('reading_background_change', { background })
  }

  const ariaLabel = `${t('label')}: ${t(current)}`

  return (
    <div
      className="reading-background-switcher"
      ref={ref}
    >
      <button
        ref={triggerRef}
        type="button"
        className="reading-background-switcher__trigger"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <LuPalette size={16} aria-hidden="true" />
      </button>

      {open && (
        <div role="menu" className="reading-background-switcher__menu">
          <p className="reading-background-switcher__title">{t('label')}</p>
          <ul className="reading-background-switcher__list">
            {READING_BACKGROUNDS.map((id) => {
              const active = id === current
              return (
                <li key={id}>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    className={`reading-background-switcher__option${
                      active ? ' is-active' : ''
                    }`}
                    onClick={() => handlePick(id)}
                  >
                    <span
                      className={`reading-background-switcher__swatch reading-background-switcher__swatch--${id}`}
                      aria-hidden="true"
                    />
                    <span className="reading-background-switcher__name">
                      {t(id)}
                    </span>
                    {active && <LuCheck size={14} aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
