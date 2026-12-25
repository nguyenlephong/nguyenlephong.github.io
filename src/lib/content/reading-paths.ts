import data from '@/content/reading-paths.json' with { type: 'json' }
import { listPosts } from '@/lib/blog/data'
import { listNotes } from '@/lib/notes/data'
import type { ContentHubLocale } from '@/lib/content/route-contract'

export const READING_PATHS_PATH = '/paths'

export interface PathStop {
  slug: string
  /** Locale-less path of the article. */
  href: string
  title: string
  minutes: number
  reason: string
}

export interface ReadingPath {
  id: string
  /** Finishes the sentence "I …". */
  situation: string
  stops: PathStop[]
}

export const readingPathCopy = (locale: ContentHubLocale) => data.copy[locale]

export const fillCopy = (template: string, values: Record<string, number | string>): string =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key]))

type Article = Pick<PathStop, 'href' | 'title' | 'minutes'>

/** Every published post and note by slug. */
export function articlesBySlug(locale: ContentHubLocale): Map<string, Article> {
  const articles = new Map<string, Article>()
  for (const { slug, category, title, readingMinutes: minutes } of listPosts(locale)) {
    articles.set(slug, { href: `/blog/${category}/${slug}`, title, minutes })
  }
  for (const { slug, title, readingMinutes: minutes } of listNotes(locale)) {
    articles.set(slug, { href: `/notes/${slug}`, title, minutes })
  }
  return articles
}

export function listReadingPaths(locale: ContentHubLocale): ReadingPath[] {
  const articles = articlesBySlug(locale)
  return data.paths.map((path) => ({
    id: path.id,
    situation: path[locale],
    stops: path.stops.map((stop) => {
      const article = articles.get(stop.slug)
      if (!article) throw new Error(`Reading path ${path.id} points to an unpublished article: ${stop.slug}`)
      return { slug: stop.slug, reason: stop[locale], ...article }
    }),
  }))
}

export interface MapLine {
  id: string
  situation: string
  minutes: number
  /** Where the line ends and where each stop sits on it, as shares of the longest path; `until` is in minutes. */
  end: number
  stops: { slug: string; href: string; start: number; until: number }[]
}

/** The paths as lines on one scale: a stop starts where the reading time before it ends. */
export function mapLines(paths: readonly ReadingPath[]): MapLine[] {
  const total = ({ stops }: ReadingPath) => stops.reduce((sum, { minutes }) => sum + minutes, 0)
  const longest = Math.max(...paths.map(total))
  return paths.map((path) => {
    let read = 0
    const stops = path.stops.map(({ slug, href, minutes }) => {
      const start = read / longest
      read += minutes
      return { slug, href, start, until: read }
    })
    return { id: path.id, situation: path.situation, minutes: read, end: read / longest, stops }
  })
}

/** Articles that sit on two paths or more, with the row and place of each: the interchanges of the map. */
export function interchanges(lines: readonly MapLine[]): { slug: string; at: { id: string; row: number; start: number }[] }[] {
  const places = new Map<string, { id: string; row: number; start: number }[]>()
  lines.forEach(({ id, stops }, row) => {
    for (const { slug, start } of stops) places.set(slug, [...(places.get(slug) ?? []), { id, row, start }])
  })
  return [...places].filter(([, at]) => at.length > 1).map(([slug, at]) => ({ slug, at }))
}
