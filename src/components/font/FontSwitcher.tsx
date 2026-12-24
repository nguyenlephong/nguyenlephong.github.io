'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { LuType } from 'react-icons/lu'
import { FONT_STORAGE_KEY, READING_FONTS, type ReadingFont } from './FontScript'
import { track } from '@/lib/analytics'
import ReaderMenu from '@/components/reading/ReaderMenu'
import { saveChoice, storedChoice } from '@/components/reading/reader-choice'

interface FontMeta {
  label: string
  kind: 'sans' | 'serif'
  family: string
}

const FONTS: Record<ReadingFont, FontMeta> = {
  inter: { label: 'Inter', kind: 'sans', family: "'Inter', system-ui, sans-serif" },
  source: { label: 'Source Sans 3', kind: 'sans', family: 'var(--font-reading-source), system-ui, sans-serif' },
  plex: { label: 'IBM Plex Sans', kind: 'sans', family: 'var(--font-reading-plex), system-ui, sans-serif' },
  atkinson: {
    label: 'Atkinson Hyperlegible',
    kind: 'sans',
    family: 'var(--font-reading-atkinson), system-ui, sans-serif',
  },
  lora: { label: 'Lora', kind: 'serif', family: 'var(--font-reading-lora), Georgia, serif' },
  'be-vietnam': {
    label: 'Be Vietnam Pro + Fraunces',
    kind: 'sans',
    family: 'var(--font-reading-be-vietnam), system-ui, sans-serif',
  },
}

export default function FontSwitcher() {
  const t = useTranslations('Nav.font')
  // Safe as an initial state: the reader sheet mounts this only after a tap, never on the server.
  const [current, setCurrent] = useState(() => storedChoice(FONT_STORAGE_KEY, READING_FONTS) ?? 'inter')

  const handlePick = (font: ReadingFont) => {
    setCurrent(font)
    saveChoice('data-reading-font', FONT_STORAGE_KEY, font)
    track('reading_font_change', { font })
  }

  return (
    <ReaderMenu
      icon={<LuType size={16} aria-hidden="true" />}
      title={t('label')}
      options={READING_FONTS}
      current={current}
      currentName={FONTS[current].label}
      onPick={handlePick}
    >
      {(id) => (
        <>
          <span className="reader-menu__name">
            {FONTS[id].label}
            <span className="reader-menu__kind">{FONTS[id].kind === 'serif' ? t('serif') : t('sans')}</span>
          </span>
          <span className="reader-menu__sample" style={{ fontFamily: FONTS[id].family }}>
            Aa Bg
          </span>
        </>
      )}
    </ReaderMenu>
  )
}
