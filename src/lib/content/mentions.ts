import { listPosts, loadPost } from '@/lib/blog/data'
import { articlesBySlug } from '@/lib/content/reading-paths'
import { findMentions, type MentionText } from '@/lib/content/mention-text'
import type { ContentHubLocale } from '@/lib/content/route-contract'
import { listNotes, loadNote } from '@/lib/notes/data'

export interface Mention extends MentionText {
  slug: string
  category: string
  /** Locale-less path of the article that mentions this one. */
  href: string
  title: string
}

const LIMIT = 3
const cache = new Map<ContentHubLocale, Map<string, Mention[]>>()

/** Reads every body once per language and build process; in development on every request, so edits show. */
function mentionsByTarget(locale: ContentHubLocale): Map<string, Mention[]> {
  const cached = cache.get(locale)
  if (cached && process.env.NODE_ENV === 'production') return cached

  const articles = articlesBySlug(locale)
  const sources = [
    ...listPosts(locale).map(({ slug, date }) => ({ slug, date, html: loadPost(slug, locale)?.html })),
    ...listNotes(locale).map(({ slug, date }) => ({ slug, date, html: loadNote(slug, locale)?.html })),
  ].sort((a, b) => b.date.localeCompare(a.date))
  const targets = new Map<string, Mention[]>()
  for (const { slug, html } of sources) {
    const article = articles.get(slug)
    if (!article || !html) continue
    for (const [target, text] of findMentions(html)) {
      if (target === slug) continue
      const { category, href, title } = article
      targets.set(target, [...(targets.get(target) ?? []), { slug, category, href, title, ...text }])
    }
  }
  cache.set(locale, targets)
  return targets
}

/** The newest articles that link to this one, each with the sentence that does. */
export const listMentions = (slug: string, locale: ContentHubLocale, exclude: ReadonlySet<string>): Mention[] =>
  (mentionsByTarget(locale).get(slug) ?? []).filter((mention) => !exclude.has(mention.slug)).slice(0, LIMIT)
