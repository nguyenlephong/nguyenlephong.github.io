// Which "one line to start" a returning reader sees: a line they have not met yet, so each visit opens
// on a different sentence. Seen slugs live in localStorage per archive locale. Pure, so tests load it.

export const START_LINE_SEEN_KEY = 'notes-start-line:v1'

type SeenByLocale = Record<string, string[]>

export function parseSeen(raw: string | null): SeenByLocale {
  try {
    const value: unknown = raw ? JSON.parse(raw) : {}
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([locale, slugs]) => [
        locale,
        Array.isArray(slugs) ? slugs.filter((slug): slug is string => typeof slug === 'string') : [],
      ]),
    )
  } catch {
    return {}
  }
}

/** Adds a slug to the end of the seen list (most recent last), without duplicates. */
export const markSeen = (seen: string[], slug: string): string[] => [...seen.filter((s) => s !== slug), slug]

/**
 * The line for this visit. A first-time reader keeps the page's own line (no swap). Later visits get a
 * random unseen line; once every line is seen the round starts over, never repeating the last one shown.
 */
export function pickVisitLine(
  slugs: string[],
  seen: string[],
  initial: string,
  random: () => number = Math.random,
): { slug: string; seen: string[] } {
  if (!seen.includes(initial)) return { slug: initial, seen: markSeen(seen, initial) }
  let pool = slugs.filter((slug) => !seen.includes(slug))
  let base = seen
  if (pool.length === 0) {
    const last = seen.at(-1)
    pool = slugs.filter((slug) => slug !== last)
    base = []
  }
  if (pool.length === 0) return { slug: initial, seen }
  const slug = pool[Math.floor(random() * pool.length)]!
  return { slug, seen: markSeen(base, slug) }
}
