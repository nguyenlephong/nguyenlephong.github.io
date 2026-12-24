'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { LuType, LuCheck } from 'react-icons/lu'
import { FONT_STORAGE_KEY, READING_FONTS, type ReadingFont } from './FontScript'
import { track } from '@/lib/analytics'
import { useDismissibleMenu } from '@/components/reading/useDismissibleMenu'

interface FontMeta {
  id: ReadingFont
  label: string
  sampleStyle: React.CSSProperties
  kind: 'sans' | 'serif'
}

const FONTS: FontMeta[] = [
  {
    id: 'inter',
    label: 'Inter',
    kind: 'sans',
    sampleStyle: { fontFamily: "'Inter', system-ui, sans-serif" },
  },
  {
    id: 'source',
    label: 'Source Sans 3',
    kind: 'sans',
    sampleStyle: {
      fontFamily: 'var(--font-reading-source), system-ui, sans-serif',
    },
  },
  {
    id: 'plex',
    label: 'IBM Plex Sans',
    kind: 'sans',
    sampleStyle: {
      fontFamily: 'var(--font-reading-plex), system-ui, sans-serif',
    },
  },
  {
    id: 'atkinson',
    label: 'Atkinson Hyperlegible',
    kind: 'sans',
    sampleStyle: {
      fontFamily: 'var(--font-reading-atkinson), system-ui, sans-serif',
    },
  },
  {
    id: 'lora',
    label: 'Lora',
    kind: 'serif',
    sampleStyle: { fontFamily: 'var(--font-reading-lora), Georgia, serif' },
  },
  {
    id: 'be-vietnam',
    label: 'Be Vietnam Pro + Fraunces',
    kind: 'sans',
    sampleStyle: {
      fontFamily: 'var(--font-reading-be-vietnam), system-ui, sans-serif',
    },
  },
]

function applyFont(font: ReadingFont) {
  document.documentElement.setAttribute('data-reading-font', font)
  try {
    localStorage.setItem(FONT_STORAGE_KEY, font)
  } catch {
    // ignore
  }
}

interface FontSwitcherProps {
  /** Direction the menu opens. Use 'up' in the footer. */
  placement?: 'down' | 'up'
}

export default function FontSwitcher({ placement = 'down' }: FontSwitcherProps) {
  const t = useTranslations('Nav.font')
  const [mounted, setMounted] = useState(false)
  const [current, setCurrent] = useState<ReadingFont>('inter')
  const triggerRef = useRef<HTMLButtonElement>(null)
  const focusTrigger = useCallback(() => triggerRef.current?.focus(), [])
  const { ref, open, setOpen } = useDismissibleMenu(focusTrigger)

  useEffect(() => {
    let cancelled = false
    const frame = window.requestAnimationFrame(() => {
      if (cancelled) return
      setMounted(true)
      try {
        const stored = localStorage.getItem(FONT_STORAGE_KEY) as ReadingFont | null
        if (stored && READING_FONTS.includes(stored)) setCurrent(stored)
      } catch {
        // ignore
      }
    })
    return () => {
      cancelled = true
      window.cancelAnimationFrame(frame)
    }
  }, [])

  const handlePick = (font: ReadingFont) => {
    setCurrent(font)
    applyFont(font)
    setOpen(false)
    focusTrigger()
    track('reading_font_change', { font })
  }

  const currentMeta = FONTS.find((f) => f.id === current) ?? FONTS[0]
  const ariaLabel = `${t('label')}: ${currentMeta.label}`

  return (
    <div
      className={`font-switcher font-switcher--${placement}`}
      ref={ref}
    >
      <button
        ref={triggerRef}
        type="button"
        className="font-switcher__trigger"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <LuType size={16} aria-hidden="true" />
        <span className="font-switcher__current" aria-hidden="true">
          {mounted ? currentMeta.label : 'Aa'}
        </span>
      </button>

      {open && (
        <div role="menu" className="font-switcher__menu">
          <p className="font-switcher__title">{t('label')}</p>
          <ul className="font-switcher__list">
            {FONTS.map((f) => {
              const active = f.id === current
              return (
                <li key={f.id}>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    className={`font-switcher__option${active ? ' is-active' : ''}`}
                    onClick={() => handlePick(f.id)}
                  >
                    <span className="font-switcher__option-meta">
                      <span className="font-switcher__option-name">{f.label}</span>
                      <span className="font-switcher__option-kind">
                        {f.kind === 'serif' ? t('serif') : t('sans')}
                      </span>
                    </span>
                    <span
                      className="font-switcher__option-sample"
                      style={f.sampleStyle}
                    >
                      Aa Bg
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
