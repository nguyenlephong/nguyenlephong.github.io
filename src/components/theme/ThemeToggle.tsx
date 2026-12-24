'use client'
import { useEffect, useState } from 'react'
import { LuSun, LuMoon, LuMonitor } from 'react-icons/lu'
import { useTranslations } from 'next-intl'
import { track } from '@/lib/analytics'
import {
  parseThemeSetting,
  resolveTheme,
  serializeThemePreference,
  THEME_MEDIA_QUERY,
  THEME_STORAGE_KEY,
  type ThemeSetting,
} from './theme-preference'

function applyTheme(setting: ThemeSetting): void {
  const prefersDark = window.matchMedia(THEME_MEDIA_QUERY).matches
  const resolved = resolveTheme(setting, prefersDark)
  document.documentElement.setAttribute('data-theme', resolved)
  try {
    localStorage.setItem(
      THEME_STORAGE_KEY,
      serializeThemePreference(setting, prefersDark),
    )
  } catch {
    // storage is blocked or full: the choice lasts for this page
  }
}

function readStoredSetting(): ThemeSetting {
  try {
    return parseThemeSetting(localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return 'system'
  }
}

const ARROW_STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

interface ThemeToggleLabels {
  label: string
  light: string
  system: string
  dark: string
}

/** The site header's theme control. /admin (outside next-intl) passes its own labels. */
export default function ThemeToggle() {
  const t = useTranslations('Nav.theme')
  return <ThemeToggleControl labels={{ label: t('label'), light: t('light'), system: t('system'), dark: t('dark') }} />
}

export function ThemeToggleControl({ labels }: { labels: ThemeToggleLabels }) {
  const [mounted, setMounted] = useState(false)
  const [setting, setSetting] = useState<ThemeSetting>('system')

  useEffect(() => {
    let cancelled = false
    const frame = window.requestAnimationFrame(() => {
      if (cancelled) return
      setMounted(true)
      setSetting(readStoredSetting())
    })
    return () => {
      cancelled = true
      window.cancelAnimationFrame(frame)
    }
  }, [])

  useEffect(() => {
    if (setting !== 'system') return
    const mq = window.matchMedia(THEME_MEDIA_QUERY)
    const handler = () => {
      // The header mounts two toggles; the other one may have stored a choice since.
      const stored = readStoredSetting()
      if (stored === 'system') applyTheme('system')
      else setSetting(stored)
    }
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [setting])

  const handleChange = (next: ThemeSetting): void => {
    setSetting(next)
    applyTheme(next)
    track('cv_theme_toggle', { from: setting, to: next })
  }

  if (!mounted) {
    return <div className="theme-toggle" aria-hidden="true" />
  }

  const options: { value: ThemeSetting; label: string; icon: React.ReactNode }[] = [
    { value: 'light', label: labels.light, icon: <LuSun size={16} /> },
    { value: 'system', label: labels.system, icon: <LuMonitor size={16} /> },
    { value: 'dark', label: labels.dark, icon: <LuMoon size={16} /> },
  ]

  // Radio pattern: one tab stop (the checked option), arrows move and select.
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    // Leave Alt/Cmd/Ctrl+Arrow to the browser (history navigation).
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const step = ARROW_STEP[event.key]
    if (!step) return
    event.preventDefault()
    const current = options.findIndex((opt) => opt.value === setting)
    const next = (current + step + options.length) % options.length
    handleChange(options[next].value)
    event.currentTarget.querySelectorAll('button')[next]?.focus()
  }

  return (
    <div className="theme-toggle" role="radiogroup" aria-label={labels.label} onKeyDown={onKeyDown}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={setting === opt.value}
          tabIndex={setting === opt.value ? 0 : -1}
          aria-label={opt.label}
          className={`theme-toggle-btn${setting === opt.value ? ' is-active' : ''}`}
          onClick={() => handleChange(opt.value)}
        >
          {opt.icon}
        </button>
      ))}
    </div>
  )
}
