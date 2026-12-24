import { indexSearchFields, postSearchFields, type SearchFieldIndex } from '@/lib/content/search'
import {
  fetchVersionedSearchIndex,
  isBlogSearchIndex,
  isNotesSearchIndex,
  type BlogSearchIndex,
  type GlobalSearchConfig,
  type NotesSearchIndex,
} from '@/lib/content/search-index'

export type Surface = 'blog' | 'notes'

export interface SearchEntry {
  surface: Surface
  slug: string
  href: string
  title: string
  summary: string
  section: string
  minutes: number
  tags: string[]
  index: SearchFieldIndex
  /** Start-here rank, blog only. */
  pick?: number
}

const loads = new Map<string, Promise<SearchEntry[] | null>>()
const loadKey = (config: GlobalSearchConfig) => `${config.blogIndexUrl}|${config.notesIndexUrl}`

async function loadEntries(config: GlobalSearchConfig): Promise<SearchEntry[] | null> {
  const [blog, notes] = await Promise.all([
    fetchVersionedSearchIndex<BlogSearchIndex>(config.blogIndexUrl, isBlogSearchIndex),
    fetchVersionedSearchIndex<NotesSearchIndex>(config.notesIndexUrl, isNotesSearchIndex),
  ])
  // Half an index still answers, but the next open asks for the missing half again.
  if (!blog || !notes) loads.delete(loadKey(config))
  if (!blog && !notes) return null
  const blogEntries = (blog?.items ?? []).map((post): SearchEntry => {
    const section = config.blogSections[post.category] ?? post.category
    return {
      surface: 'blog',
      slug: post.slug,
      href: `/blog/${post.category}/${post.slug}`,
      title: post.title,
      summary: post.summary,
      section,
      minutes: post.readingMinutes,
      tags: post.tags,
      pick: post.pick,
      index: indexSearchFields(postSearchFields(section, post, post.summary, config.locale)),
    }
  })
  const noteEntries = (notes?.items ?? []).map((note): SearchEntry => {
    const section = (note.topic && config.notesSections[note.topic]) || ''
    return {
      surface: 'notes',
      slug: note.slug,
      href: `/notes/${note.slug}`,
      title: note.title,
      summary: note.cardSummary,
      section,
      minutes: note.readingMinutes,
      tags: note.tags,
      index: indexSearchFields(postSearchFields(section, note, note.cardSummary, config.locale)),
    }
  })
  return [...blogEntries, ...noteEntries]
}

/**
 * Loads and indexes both indexes once per revision. The header calls this on
 * hover, focus or touch of the search button, so the dialog usually opens on
 * a ready index; a failed load is forgotten so the next open retries.
 */
export function preloadSearch(config: GlobalSearchConfig): Promise<SearchEntry[] | null> {
  const key = loadKey(config)
  let load = loads.get(key)
  if (!load) {
    load = loadEntries(config).catch(() => {
      loads.delete(key)
      return null
    })
    loads.set(key, load)
  }
  return load
}
