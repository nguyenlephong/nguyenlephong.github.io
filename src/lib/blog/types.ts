import type { z } from 'zod'
import type {
  accentSchema,
  blogIndexSchema,
  blogPostSchema,
  categorySchema,
  indexedPostMetaSchema,
  seriesSchema,
} from './schema'

// Field notes live on the schemas, which are the only place a field is declared.
export type BlogAccent = z.infer<typeof accentSchema>
export type BlogCategoryMeta = z.infer<typeof categorySchema>
export type BlogSeriesMeta = z.infer<typeof seriesSchema>
export type BlogPostMeta = z.infer<typeof indexedPostMetaSchema>
export type BlogIndexFile = z.infer<typeof blogIndexSchema>
/** A post file plus the locales from its index entry. */
export type BlogPost = z.infer<typeof blogPostSchema> & Pick<BlogPostMeta, 'locales'>
