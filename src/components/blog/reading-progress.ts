// Where a reader stopped in a long blog post or note, kept only in this browser (localStorage).
// Nothing here leaves the device; analytics only learns that a resume was offered or taken.
// Pure functions over a plain list, so tests can load this file straight.

export const READING_PROGRESS_KEY = 'reading-progress:v1'

export interface ReadingEntry {
  /** location.pathname of the article, locale included. */
  path: string
  title: string
  kind: 'blog' | 'notes'
  minutes: number
  /** 0..1 through the article body. */
  progress: number
  /** Text of the last section heading the reader passed, if any. */
  heading?: string
  /** Epoch ms of the last save. */
  at: number
}

const MAX_ENTRIES = 12
const MAX_AGE_MS = 45 * 24 * 60 * 60 * 1000
/** Below this the reader barely started; above it they are on the closing lines. */
export const RESUME_MIN = 0.08
export const RESUME_MAX = 0.9

function isEntry(value: unknown): value is ReadingEntry {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    typeof v['path'] === 'string' &&
    v['path'].startsWith('/') &&
    typeof v['title'] === 'string' &&
    (v['kind'] === 'blog' || v['kind'] === 'notes') &&
    typeof v['minutes'] === 'number' &&
    typeof v['progress'] === 'number' &&
    typeof v['at'] === 'number' &&
    (v['heading'] === undefined || typeof v['heading'] === 'string')
  )
}

/** Parses what localStorage holds; anything malformed or stale is dropped. */
export function parseEntries(raw: string | null, now: number): ReadingEntry[] {
  if (!raw) return []
  try {
    const list: unknown = JSON.parse(raw)
    return Array.isArray(list) ? list.filter(isEntry).filter((e) => now - e.at < MAX_AGE_MS) : []
  } catch {
    return []
  }
}

export const isResumable = (entry: ReadingEntry): boolean =>
  entry.progress >= RESUME_MIN && entry.progress < RESUME_MAX

/** Newest first, one entry per path; a finished article leaves the list. */
export function upsertEntry(entries: readonly ReadingEntry[], entry: ReadingEntry): ReadingEntry[] {
  const rest = entries.filter((e) => e.path !== entry.path)
  return entry.progress >= RESUME_MAX ? rest : [entry, ...rest].slice(0, MAX_ENTRIES)
}

/** The article a reader is most likely to want back on an index page of `kind` in `locale`. */
export function latestResumable(
  entries: readonly ReadingEntry[],
  kind: ReadingEntry['kind'],
  locale: string,
): ReadingEntry | undefined {
  return entries.find((e) => e.kind === kind && e.path.startsWith(`/${locale}/`) && isResumable(e))
}

export const minutesLeft = (entry: Pick<ReadingEntry, 'minutes' | 'progress'>): number =>
  Math.max(1, Math.round(entry.minutes * (1 - entry.progress)))

export function loadEntries(): ReadingEntry[] {
  try {
    return parseEntries(window.localStorage.getItem(READING_PROGRESS_KEY), Date.now())
  } catch {
    return [] // storage blocked (private mode, policy): the feature just stays off
  }
}

export function saveEntry(entry: ReadingEntry): void {
  try {
    const next = upsertEntry(loadEntries(), entry)
    window.localStorage.setItem(READING_PROGRESS_KEY, JSON.stringify(next))
  } catch {
    // quota or blocked storage: losing a reading position is harmless
  }
}
