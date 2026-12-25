import { useMemo, useSyncExternalStore } from 'react'
import { parseOwnPath, type OwnStop } from './own-path'

// By language: some articles exist in one only.
const keyFor = (locale: string) => `own-path:v1:${locale}`
const CHANGED = 'own-path-change'

/** What storage refused to keep; it still counts until the page is closed. */
let unsaved: string | null = null

function read(locale: string): string | null {
  try {
    return unsaved ?? window.localStorage.getItem(keyFor(locale))
  } catch {
    return unsaved
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGED, onChange)
  window.addEventListener('storage', onChange) // another tab
  return () => {
    window.removeEventListener(CHANGED, onChange)
    window.removeEventListener('storage', onChange)
  }
}

/** The path this reader has put together. Every part of the page that shows it follows a change. */
export function useOwnPath(locale: string): OwnStop[] {
  const raw = useSyncExternalStore(subscribe, () => read(locale), () => null)
  return useMemo(() => parseOwnPath(raw), [raw])
}

export function saveOwnPath(locale: string, stops: readonly OwnStop[]): void {
  const raw = JSON.stringify(stops)
  try {
    window.localStorage.setItem(keyFor(locale), raw)
    unsaved = null
  } catch {
    unsaved = raw
  }
  window.dispatchEvent(new Event(CHANGED))
}
