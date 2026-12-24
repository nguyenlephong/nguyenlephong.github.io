import type { z } from 'zod'
import type { contentModeSchema, faqSchema } from './schema'

// Content types come from the schemas that validate the files, so a field is declared once.
export type Faq = z.infer<typeof faqSchema>

/** Optional editorial controls shared by Blog and Notes. */
export interface EditorialMetadata {
  contentMode?: z.infer<typeof contentModeSchema>
  seoTitle?: string
  seoDescription?: string
  reviewedAt?: string
}
