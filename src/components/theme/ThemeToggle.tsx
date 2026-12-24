'use client'
import { useEffect, useSyncExternalStore } from 'react'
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

/** The choice of this page while storage is blocked or full. */
let unsaved: ThemeSetting | null = null

function showTheme(setting: ThemeSetting): boolean {
  const prefersDark = window.matchMedia(THEME_MEDIA_QUERY).matches
  document.documentElement.setAttribute('data-theme', resolveTheme(setting, prefersDark))
  return prefersDark
}

function applyTheme(setting: ThemeSetting): void {
  const prefersDark = showTheme(setting)
  try {
    localStorage.setItem(
      THEME_STORAGE_KEY,
      serializeThemePreference(setting, prefersDark),
    )
    unsaved = null
  } catch {
    unsaved = setting
  }
}

function currentSetting(): ThemeSetting {
  if (unsaved) return unsaved
  try {
    return parseThemeSetting(localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return 'system'
  }
}

// The header mounts two toggles, desktop and phone menu: a choice in one redraws the other.
const toggles = new Set<() => void>()
const settingBeforeHydration = () => null

function subscribe(onChange: () => void): () => void {
  // A choice made in another tab. /admin has no ThemeSync, so the page itself is updated here too.
  const onStorage = (): void => {
    showTheme(currentSetting())
    onChange()
  }
  toggles.add(onChange)
  window.addEventListener('storage', onStorage)
  return () => {
    toggles.delete(onChange)
    window.removeEventListener('storage', onStorage)
  }
}

function choose(next: ThemeSetting): void {
  applyTheme(next)
  toggles.forEach((onChange) => onChange())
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
  const setting = useSyncExternalStore(subscribe, currentSetting, settingBeforeHydration)

  useEffect(() => {
    if (setting !== 'system') return
    const mq = window.matchMedia(THEME_MEDIA_QUERY)
    // Another tab may have stored a choice since: then this page and its toggles take that one.
    const handler = () => choose(currentSetting())
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [setting])

  const handleChange = (next: ThemeSetting): void => {
    choose(next)
    track('cv_theme_toggle', { from: setting, to: next })
  }

  if (!setting) {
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
