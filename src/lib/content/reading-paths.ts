import data from '@/content/reading-paths.json' with { type: 'json' }
import { listPosts } from '@/lib/blog/data'
import { listNotes } from '@/lib/notes/data'
import type { ContentHubLocale } from '@/lib/content/route-contract'

export const READING_PATHS_PATH = '/paths'

export interface PathStop {
  slug: string
  /** Blog category, or `notes`. */
  category: string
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

type Article = Pick<PathStop, 'category' | 'href' | 'title' | 'minutes'>

/** Every published post and note by slug. */
export function articlesBySlug(locale: ContentHubLocale): Map<string, Article> {
  const articles = new Map<string, Article>()
  for (const { slug, category, title, readingMinutes: minutes } of listPosts(locale)) {
    articles.set(slug, { category, href: `/blog/${category}/${slug}`, title, minutes })
  }
  for (const { slug, title, readingMinutes: minutes } of listNotes(locale)) {
    articles.set(slug, { category: 'notes', href: `/notes/${slug}`, title, minutes })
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
