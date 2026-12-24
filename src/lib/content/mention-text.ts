import { decodeHTML } from 'entities'

/** The sentence an article uses to link to another one, split around the link. */
export interface MentionText {
  before: string
  link: string
  after: string
}

const BLOCK = /<\/?(?:p|li|ul|ol|t[dhr]|table|h[1-6]|div|figure|figcaption|blockquote|details|summary|pre|dl|d[td])\b[^>]*>/i
const ARTICLE_LINK = /<a\b[^>]*\bhref="(?:\/[a-z]{2})?\/(?:blog\/[a-z0-9-]+|notes)\/([a-z0-9-]+)[/#?"][^>]*>(.*?)<\/a>/gs
/** A stop, then something that opens a sentence; "e.g. a" does not. */
const SENTENCE_BREAK = /[.!?…:]["”’)]*\s+(?=["“‘(]?[\p{Lu}\p{N}])/gu
const SENTENCE_END = /[.!?…]["”’)]*(?=\s+["“‘(]?[\p{Lu}\p{N}]|\s*$)/u
const MAX_SIDE = 110
/** Less than this around the link is a bare list of links, which says nothing about the article. */
const MIN_WORDS_AROUND = 4

const plain = (html: string) => decodeHTML(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ')

function clipStart(text: string): string {
  if (text.length <= MAX_SIDE) return text
  const cut = text.slice(-MAX_SIDE)
  return `… ${cut.slice(cut.indexOf(' ') + 1)}`
}

function clipEnd(text: string): string {
  if (text.length <= MAX_SIDE) return text
  const cut = text.slice(0, MAX_SIDE)
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '')} …`
}

/** Slug of every article the body links to, bare lists of links included. */
export const linkedSlugs = (html: string) => Array.from(html.matchAll(ARTICLE_LINK), ([, slug]) => slug)

/** Slug of each article the body links to, with the first sentence that does. */
export function findMentions(html: string): Map<string, MentionText> {
  const found = new Map<string, MentionText>()
  for (const block of html.split(BLOCK)) {
    for (const match of block.matchAll(ARTICLE_LINK)) {
      const [tag, slug, label] = match
      if (!slug || !label || found.has(slug)) continue
      const lead = plain(block.slice(0, match.index!)).trimStart()
      const rest = plain(block.slice(match.index! + tag.length)).trimEnd()
      const start = [...lead.matchAll(SENTENCE_BREAK)].at(-1)
      const end = SENTENCE_END.exec(rest)
      const before = start ? lead.slice(start.index! + start[0].length) : lead
      const after = end ? rest.slice(0, end.index + end[0].length) : rest
      if (`${before} ${after}`.split(/\s+/).filter((word) => /\p{L}/u.test(word)).length < MIN_WORDS_AROUND) continue
      found.set(slug, { before: clipStart(before), link: plain(label), after: clipEnd(after) })
    }
  }
  return found
}
