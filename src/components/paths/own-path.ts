// A path the reader puts together: article slugs in order, in this browser or in a link. Pure functions first.

// By language: some articles exist in one only.
const keyFor = (locale: string) => `own-path:v1:${locale}`
export const MAX_STOPS = 12
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const clean = (slugs: readonly unknown[]): string[] =>
  [...new Set(slugs.filter((slug): slug is string => typeof slug === 'string' && SLUG.test(slug)))].slice(0, MAX_STOPS)

/** Slugs from a link such as `#own=first-article.second-article`. */
export const readOwnHash = (hash: string): string[] =>
  hash.startsWith('#own=') ? clean(hash.slice('#own='.length).split('.')) : []

export const ownHash = (slugs: readonly string[]): string => `own=${slugs.join('.')}`

/** The list with one stop moved a place up (-1) or down (1). */
export function moveStop(slugs: readonly string[], slug: string, by: -1 | 1): string[] {
  const from = slugs.indexOf(slug)
  const to = from + by
  if (from < 0 || to < 0 || to >= slugs.length) return [...slugs]
  return slugs.map((other, index) => (index === from ? slugs[to]! : index === to ? slug : other))
}

/** Adds without repeating; a full path stays as it is. */
export const addStops = (slugs: readonly string[], more: readonly string[]): string[] => clean([...slugs, ...more])

export function parseOwnPath(raw: string | null): string[] {
  try {
    const saved: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(saved) ? clean(saved) : []
  } catch {
    return []
  }
}

export function loadOwnPath(locale: string): string[] {
  try {
    return parseOwnPath(window.localStorage.getItem(keyFor(locale)))
  } catch {
    return [] // storage blocked: the path starts empty
  }
}

export function saveOwnPath(locale: string, slugs: readonly string[]): void {
  try {
    window.localStorage.setItem(keyFor(locale), JSON.stringify(slugs))
  } catch {
    // quota or blocked storage: it still shows on this page
  }
}
