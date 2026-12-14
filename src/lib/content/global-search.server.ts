import { listCategories, listPosts, listStartHere } from '@/lib/blog/data'
import { listNotes, listTopics } from '@/lib/notes/data'
import {
  toBlogSearchItem,
  toNoteSearchItem,
  type BlogSearchItem,
  type GlobalSearchConfig,
} from '@/lib/content/search-index'
import {
  createSearchIndex,
  versionedSearchIndexUrl,
} from '@/lib/content/search-index.server'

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

/**
 * URLs of the existing static indexes plus section names. Only strings reach
 * the client; the indexes themselves load on the first open of the dialog.
 */
export function globalSearchConfig(uiLocale: string): GlobalSearchConfig {
  const locale = uiLocale === 'vi' ? 'vi' : 'en'
  const blog = createSearchIndex(blogSearchItems(locale))
  const notes = createSearchIndex(listNotes(locale).map(toNoteSearchItem))
  return {
    locale,
    blogIndexUrl: versionedSearchIndexUrl(locale, 'blog', blog.revision),
    notesIndexUrl: versionedSearchIndexUrl(locale, 'notes', notes.revision),
    blogSections: Object.fromEntries(
      listCategories(locale).map((category) => [category.slug, category.title]),
    ),
    notesSections: Object.fromEntries(
      listTopics(locale).map((topic) => [topic.id, topic.label]),
    ),
  }
}
