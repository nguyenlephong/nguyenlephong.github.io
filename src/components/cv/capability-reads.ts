import { listPosts } from '@/lib/blog/data'
import { isBlogLocaleHidden } from '@/lib/blog/locale-visibility'
import { listNotes } from '@/lib/notes/data'
import type { CapabilityKey } from './CapabilityMapDiagram'

export type CapabilityReads = Partial<Record<CapabilityKey, { href: string; title: string }>>

// Only articles that tell the same piece of work the map claims (each one names that project itself).
// crossDevice has none yet: a general post on sync would not back the claim.
const POSTS: Partial<Record<CapabilityKey, string>> = {
  multiTenant: 'evaluating-llm-performance',
  rollouts: 'feature-flags-for-safer-deployments',
  leadership: 'the-tech-transition',
  fintech: 'designing-idempotent-apis',
}
const NOTES: Partial<Record<CapabilityKey, string>> = {
  zeroToPilot: 'the-quiet-engineering-behind-bonbons-500k-round',
}

export function capabilityReads(locale: string): CapabilityReads {
  if (isBlogLocaleHidden(locale)) return {}
  const posts = new Map(listPosts(locale).map((post) => [post.slug, post]))
  const notes = new Map(listNotes(locale).map((note) => [note.slug, note]))
  const reads: CapabilityReads = {}
  for (const [key, slug] of Object.entries(POSTS) as [CapabilityKey, string][]) {
    const post = posts.get(slug)
    if (post) reads[key] = { href: `/${locale}/blog/${post.category}/${slug}`, title: post.title }
  }
  for (const [key, slug] of Object.entries(NOTES) as [CapabilityKey, string][]) {
    const note = notes.get(slug)
    if (note) reads[key] = { href: `/${locale}/notes/${slug}`, title: note.title }
  }
  return reads
}
