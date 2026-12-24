import { listCategories, listPosts, listStartHere } from '@/lib/blog/data'
import { listNotes, listTopics } from '@/lib/notes/data'
import {
  toBlogSearchItem,
  toNoteSearchItem,
  type BlogSearchItem,
  type GlobalSearchConfig,
} from '@/lib/content/search-index'
import { createSearchIndex } from '@/lib/content/search-index.server'

/**
 * Blog index items. The curated start-here posts carry their rank inside the
 * lazily loaded index, so no per-page list ships with every HTML response.
 */
export function blogSearchItems(locale: string): BlogSearchItem[] {
  const rank = new Map(listStartHere(locale).map(({ post }, i) => [post.slug, i + 1]))
  return listPosts(locale).map((post) => {
    const pick = rank.get(post.slug)
    return pick ? { ...toBlogSearchItem(post), pick } : toBlogSearchItem(post)
  })
}

export const notesSearchItems = (locale: string) => listNotes(locale).map(toNoteSearchItem)

/** The revision hashes the items the search route serves, so page and index always match. */
export function searchIndexUrl(surface: 'blog' | 'notes', locale: string): string {
  const { revision } = createSearchIndex<unknown>(
    surface === 'blog' ? blogSearchItems(locale) : notesSearchItems(locale),
  )
  return `/${locale}/search/${surface}.json?v=${revision}`
}

/**
 * URLs of the existing static indexes plus section names. Only strings reach
 * the client; the indexes themselves load on the first open of the dialog.
 */
export function globalSearchConfig(uiLocale: string): GlobalSearchConfig {
  const locale = uiLocale === 'vi' ? 'vi' : 'en'
  return {
    locale,
    blogIndexUrl: searchIndexUrl('blog', locale),
    notesIndexUrl: searchIndexUrl('notes', locale),
    blogSections: Object.fromEntries(
      listCategories(locale).map((category) => [category.slug, category.title]),
    ),
    notesSections: Object.fromEntries(
      listTopics(locale).map((topic) => [topic.id, topic.label]),
    ),
  }
}
