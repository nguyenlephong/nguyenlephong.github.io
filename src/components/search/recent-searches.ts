/**
 * Recent queries stay in this browser only; analytics never sees the text.
 * Storage can throw (Safari private mode, blocked cookies): search then works
 * without the list instead of failing.
 */
const KEY = 'gsearch:recent:v1'
const LIMIT = 5

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

export function readRecentSearches(): string[] {
  try {
    const value: unknown = JSON.parse(storage()?.getItem(KEY) ?? '[]')
    return Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string').slice(0, LIMIT)
      : []
  } catch {
    return []
  }
}

/** Puts `query` first, drops a case-insensitive duplicate, keeps five. */
export function saveRecentSearch(query: string): string[] {
  const trimmed = query.trim().replace(/\s+/g, ' ')
  if (trimmed.length < 2) return readRecentSearches()
  const next = [
    trimmed,
    ...readRecentSearches().filter((item) => item.toLowerCase() !== trimmed.toLowerCase()),
  ].slice(0, LIMIT)
  try {
    storage()?.setItem(KEY, JSON.stringify(next))
  } catch {
    // Quota or privacy mode: the list just is not remembered.
  }
  return next
}

export function clearRecentSearches(): void {
  try {
    storage()?.removeItem(KEY)
  } catch {
    // Same as above: nothing stored, nothing to clear.
  }
}
