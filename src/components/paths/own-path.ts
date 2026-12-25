// A path the reader puts together: articles in order, in this browser or in a link. Pure functions first.

export interface OwnStop {
  slug: string
  /** Without the language: `/notes/<slug>`. */
  href: string
  title: string
  minutes: number
}

export const MAX_STOPS = 12
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const HREF = /^\/(?:blog\/[a-z0-9-]+|notes)\/([a-z0-9-]+)$/

/** Slugs from a link such as `#own=first-article.second-article`. */
export const readOwnHash = (hash: string): string[] =>
  hash.startsWith('#own=')
    ? [...new Set(hash.slice('#own='.length).split('.'))].filter((slug) => SLUG.test(slug)).slice(0, MAX_STOPS)
    : []

export const ownHash = (stops: readonly OwnStop[]): string => `own=${stops.map(({ slug }) => slug).join('.')}`

/** The path with one stop moved a place up (-1) or down (1). */
export function moveStop(stops: readonly OwnStop[], slug: string, by: -1 | 1): OwnStop[] {
  const from = stops.findIndex((stop) => stop.slug === slug)
  const to = from + by
  if (from < 0 || to < 0 || to >= stops.length) return [...stops]
  return stops.map((stop, index) => (index === from ? stops[to]! : index === to ? stops[from]! : stop))
}

/** Both paths in one, each article once. */
export const joinStops = (stops: readonly OwnStop[], more: readonly OwnStop[]): OwnStop[] => [
  ...stops,
  ...more.filter(({ slug }) => !stops.some((stop) => stop.slug === slug)),
]

/** Minutes gone by the end of each stop. */
export function endsOf(stops: readonly { minutes: number }[]): number[] {
  let gone = 0
  return stops.map(({ minutes }) => (gone += minutes))
}

/** What is in storage may be anything: only addresses of articles on this site come out, each once. */
export function parseOwnPath(raw: string | null): OwnStop[] {
  try {
    const saved: unknown = JSON.parse(raw ?? '[]')
    if (!Array.isArray(saved)) return []
    const stops = new Map<string, OwnStop>()
    for (const stop of saved as (Partial<OwnStop> | null)[]) {
      const { href, title, minutes } = stop ?? {}
      if (typeof href !== 'string' || typeof title !== 'string' || !Number.isFinite(minutes)) continue
      const slug = HREF.exec(href)?.[1]
      if (slug) stops.set(slug, { slug, href, title, minutes: minutes! })
    }
    return [...stops.values()].slice(0, MAX_STOPS)
  } catch {
    return []
  }
}
