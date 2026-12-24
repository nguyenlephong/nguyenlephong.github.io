import { z } from 'zod'
import {
  bookSchema,
  contentDateSchema,
  contentModeSchema,
  contentPublicationStatusSchema,
  contentSlugSchema,
  faqSchema,
  readingMinutesSchema,
  reportDuplicateValues,
  seoDescriptionSchema,
  seoTitleSchema,
} from '@/lib/content/schema'
import {
  NOTES_RESERVED_ARTICLE_SEGMENTS,
  NOTES_RESERVED_HUB_SEGMENTS,
} from '@/lib/content/route-contract'

/**
 * Zod schemas for the canonical notes content files (`_index.json`,
 * `posts/<slug>.json`). Locale overrides use strict partial schemas so omitted
 * translated fields can inherit canonical values without accepting malformed
 * or unknown data.
 */

export const topicSchema = z.object({
  id: contentSlugSchema,
  label: z.string(),
  description: z.string(),
  color: z.string(),
}).strict()

export const hubSchema = z.object({
  /** Topic selected for an indexable static hub. */
  topic: contentSlugSchema,
  title: z.string().trim().min(1),
  intro: z.string().trim().min(1),
  /** Explicit editorial order; hub membership never depends on note count. */
  order: z.number().int().positive(),
}).strict()

const contentLocale = z.enum(['en', 'vi'])

export const noteMetaSchema = z.object({
  slug: contentSlugSchema,
  title: z.string(),
  summary: z.string(),
  /** One-sentence hook shown on cards in place of `summary`. */
  cardSummary: z.string().optional(),
  date: contentDateSchema,
  updated: contentDateSchema.optional(),
  /** Optional embargo date; defaults to `date`. */
  publishAt: contentDateSchema.optional(),
  /** Missing means published; drafts never enter a public build. */
  status: contentPublicationStatusSchema.optional(),
  readingMinutes: readingMinutesSchema,
  tags: z.array(z.string()),
  topic: contentSlugSchema.optional(),
  author: z.string().optional(),
  contentMode: contentModeSchema.optional(),
  /** Search-specific title and description. The page shows `title` and `summary`. */
  seoTitle: seoTitleSchema.optional(),
  seoDescription: seoDescriptionSchema.optional(),
  /** Date the content was reviewed for accuracy; never an edit timestamp. */
  reviewedAt: contentDateSchema.optional(),
  featured: z.boolean().optional(),
  /** Language the canonical note body is authored in. */
  baseLocale: contentLocale.optional(),
  /** Content locales served for this shared slug. */
  locales: z.array(contentLocale).optional(),
}).strict()

const indexedNoteMeta = noteMetaSchema.extend({
  /** Every note names its author; the body must repeat the same one. */
  author: z.string().trim().min(1),
  baseLocale: contentLocale,
  locales: z
    .array(contentLocale)
    .min(1)
    .refine((locales) => new Set(locales).size === locales.length, {
      message: 'Content locales must be unique',
    }),
})

export const notesIndexSchema = z
  .object({
    hubs: z.array(hubSchema).default([]),
    topics: z.array(topicSchema),
    posts: z.array(indexedNoteMeta),
  })
  .superRefine((index, ctx) => {
    reportDuplicateValues(index.hubs, (entry) => entry.topic, ctx, 'hubs')
    reportDuplicateValues(
      index.hubs,
      (entry) => String(entry.order),
      ctx,
      'hubs',
    )
    reportDuplicateValues(index.topics, (entry) => entry.id, ctx, 'topics')
    reportDuplicateValues(index.posts, (entry) => entry.slug, ctx, 'posts')
    const topics = new Set(index.topics.map((entry) => entry.id))
    const hubOrders = index.hubs
      .map((entry) => entry.order)
      .sort((a, b) => a - b)
    if (hubOrders.some((order, hubIndex) => order !== hubIndex + 1)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['hubs'],
        message: 'Notes hub order must be contiguous from 1',
      })
    }
    index.hubs.forEach((entry, hubIndex) => {
      if (!topics.has(entry.topic)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['hubs', hubIndex, 'topic'],
          message: `Unknown hub topic "${entry.topic}"`,
        })
      }
      if (NOTES_RESERVED_HUB_SEGMENTS.has(entry.topic)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['hubs', hubIndex, 'topic'],
          message: `Hub topic "${entry.topic}" collides with a static Notes route`,
        })
      }
    })
    index.posts.forEach((post, postIndex) => {
      if (NOTES_RESERVED_ARTICLE_SEGMENTS.has(post.slug)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['posts', postIndex, 'slug'],
          message: `Note slug "${post.slug}" collides with a static Notes route`,
        })
      }
      if (post.topic && !topics.has(post.topic)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['posts', postIndex, 'topic'],
          message: `Unknown topic "${post.topic}"`,
        })
      }
    })
  })

export const noteSchema = noteMetaSchema.extend({
  html: z.string(),
  book: bookSchema.optional(),
  faqs: z.array(faqSchema).optional(),
}).strict()

const topicOverride = topicSchema
  .partial()
  .extend({ id: contentSlugSchema })
  .strict()
const hubOverride = hubSchema
  .partial()
  .extend({ topic: contentSlugSchema })
  .strict()
const noteMetaOverride = noteMetaSchema
  .omit({ baseLocale: true, locales: true })
  .partial()
  .extend({ slug: contentSlugSchema })
  .strict()

export const notesIndexOverrideSchema = z
  .object({
    hubs: z.array(hubOverride).optional(),
    topics: z.array(topicOverride).optional(),
    posts: z.array(noteMetaOverride).optional(),
  })
  .strict()

export const noteOverrideSchema = noteSchema
  .partial()
  .strict()
