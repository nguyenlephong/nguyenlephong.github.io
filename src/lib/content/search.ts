/** Client-side search helpers shared by the blog/notes explorers. */

/** Reads a query-string param on the client; returns null during SSR. */
export function readUrlParam(key: string): string | null {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get(key)
}

/** The parts of a card that search looks at, in falling weight order. */
export interface SearchFields {
  title: string
  /** Topic/category label, tags and the slug. */
  meta: string
  summary: string
}

/** A word split into its unaccented letters and the marks each letter carries. */
interface SearchWord {
  base: string
  marks: string[]
}

export type SearchTerm = SearchWord & {
  /** Letter-bound marks per letter (â ă ơ ư đ). */
  shapes: string[]
  /** Tone marks anywhere in the term; placement varies ("hoà" / "hòa"). */
  tones: string
  /** Vietnamese reader: a typed tone mark closes the syllable. */
  vietnamese: boolean
}

interface FieldIndex {
  words: SearchWord[]
  /** Neighbouring words glued together, so "microfrontend" finds "Micro-Frontends". */
  joined: (SearchWord & { split: number })[]
}

export type SearchFieldIndex = Record<keyof SearchFields, FieldIndex>

const COMBINING_MARK = /[̀-ͯ]/
// Vietnamese tones: grave, acute, tilde, hook above, dot below.
const TONE_MARK = /[̣̀́̃̉]/g
const WORD_SEPARATOR = /[^\p{L}\p{M}\p{N}]+/u
const FIELD_WEIGHTS: [keyof SearchFields, number][] = [
  ['title', 3],
  ['meta', 2],
  ['summary', 1],
]
const EXACT = 1
const PREFIX = 0.8
const FUZZY = 0.5
// Ranking: how many terms matched decides first, relevance only orders within that.
const PER_MATCHED_TERM = 100
const ALL_IN_TITLE_BONUS = 2
const TITLE_PHRASE_BONUS = 1.5
const TITLE_START_BONUS = 0.5
const MIN_JOINED_TERM = 5
const MIN_FUZZY_TERM = 5

function analyzeWord(word: string): SearchWord {
  let base = ''
  const marks: string[] = []
  for (const ch of word.normalize('NFD')) {
    if (COMBINING_MARK.test(ch)) {
      if (marks.length) marks[marks.length - 1] += ch
    } else if (ch === 'đ') {
      base += 'd'
      marks.push('đ')
    } else {
      base += ch
      marks.push('')
    }
  }
  return { base, marks }
}

const tonesOf = (marks: string[]) => marks.join('').match(TONE_MARK)?.join('') ?? ''

function splitRaw(value: string): string[] {
  return value.normalize('NFC').toLowerCase().split(WORD_SEPARATOR).filter(Boolean)
}

// "What is a pull request" and "pull request là gì" ask for the thing itself; the asking words only matched other titles.
// They stay while the thing itself is still an article or a single letter, or a half-typed query would list everything.
const ASKING = /^what(?:'s|’s| is| are) (?:an? |the )?(?!(?:an?|the)(?: \S?)?$)(?=\S{2})|\s(?:là gì|la gi)[\s?]*$/giu

/** `locale` is the reader's UI locale; only 'vi' treats a typed tone as a whole syllable. */
export function parseSearchQuery(query: string, locale?: string): SearchTerm[] {
  return splitRaw(query.normalize('NFC').trim().replace(ASKING, '')).map((raw) => {
    const word = analyzeWord(raw)
    return {
      ...word,
      shapes: word.marks.map((mark) => mark.replace(TONE_MARK, '')),
      tones: tonesOf(word.marks),
      vietnamese: locale === 'vi',
    }
  })
}

function indexField(value: string, withJoined: boolean): FieldIndex {
  const raw = splitRaw(value)
  const words = raw.map(analyzeWord)
  const joined = withJoined
    ? words.slice(1).map((word, i) => ({
        base: words[i].base + word.base,
        marks: [...words[i].marks, ...word.marks],
        split: words[i].base.length,
      }))
    : []
  return { words, joined }
}

/** Vietnamese posts keep many English tags and title words; this is what their readers type instead. */
const VIETNAMESE_FOR: ReadonlyMap<string, string> = new Map([
  ['architecture', 'kiến trúc'],
  ['burnout', 'kiệt sức'],
  ['career', 'nghề nghiệp, sự nghiệp'],
  ['communication', 'giao tiếp'],
  ['culture', 'văn hoá'],
  ['database', 'cơ sở dữ liệu'],
  ['debt', 'nợ kỹ thuật'],
  ['decision', 'quyết định'],
  ['deployment', 'triển khai'],
  ['documentation', 'tài liệu'],
  ['estimate', 'ước lượng'],
  ['estimation', 'ước lượng'],
  ['feedback', 'phản hồi, góp ý'],
  ['hiring', 'tuyển dụng'],
  ['incident', 'sự cố'],
  ['interview', 'phỏng vấn'],
  ['leadership', 'lãnh đạo'],
  ['management', 'quản lý'],
  ['privacy', 'quyền riêng tư'],
  ['productivity', 'năng suất'],
  ['remote', 'làm việc từ xa'],
  ['rollout', 'triển khai'],
  ['security', 'bảo mật'],
  ['startup', 'khởi nghiệp'],
  ['testing', 'kiểm thử'],
])

/** Other ways readers in any language type a word from a title or a tag. */
const ALSO_TYPED: ReadonlyMap<string, string> = new Map([
  ['burnout', 'burn out'],
  ['tdd', 'unit test'],
])

/** What the archive explorers and the header dialog search in a post, so their counts agree. */
export function postSearchFields(
  section: string,
  post: { title: string; tags: string[]; slug: string },
  summary: string,
  locale: string,
): SearchFields {
  const meta = [section, ...post.tags, post.slug]
  for (const word of new Set(splitRaw([post.title, ...post.tags].join(' ')))) {
    meta.push(ALSO_TYPED.get(word) ?? '', (locale === 'vi' && VIETNAMESE_FOR.get(word)) || '')
  }
  return { title: post.title, meta: meta.join(' '), summary }
}

export function indexSearchFields(fields: SearchFields): SearchFieldIndex {
  return {
    title: indexField(fields.title, true),
    meta: indexField(fields.meta, true),
    summary: indexField(fields.summary, false),
  }
}

/**
 * A term matches a word it starts (prefix), never a letter run inside it, so
 * "ai" no longer matches "lại". Every mark the reader typed must be in the
 * word, extra marks are fine: "đa" finds "Đà", "tâm" finds "tấm", but "nhà" is
 * not "nhắn". Shape marks stay on their letter; tones may sit on either vowel.
 */
function matchWord(word: SearchWord, term: SearchTerm): number {
  if (!word.base.startsWith(term.base)) return 0
  // A typed tone mark ends a Vietnamese syllable, so "nhà" must not match "nhàm".
  // French and other Latin accents share these marks and stay prefixes ("dévelop").
  if (term.vietnamese && term.tones.length && word.base.length !== term.base.length) return 0
  const prefix = word.marks.slice(0, term.base.length)
  if (!term.shapes.every((shape, i) => [...shape].every((mark) => prefix[i].includes(mark)))) return 0
  const wordTones = tonesOf(prefix)
  if (![...term.tones].every((tone) => wordTones.includes(tone))) return 0
  return word.base.length === term.base.length ? EXACT : PREFIX
}

/** Optimal string alignment distance, or `max + 1` once it cannot stay within `max`. */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prevPrev: number[] = []
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let value = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, prevPrev[j - 2] + 1)
      }
      row.push(value)
      rowMin = Math.min(rowMin, value)
    }
    if (rowMin > max) return max + 1
    prevPrev = prev
    prev = row
  }
  return prev[b.length]
}

/**
 * Typo tolerance for unaccented terms of 5+ letters: one edit, two from 8
 * letters. Compares the whole word and the word cut to the term's length, so a
 * half-typed misspelling ("dependanc") still finds "dependency".
 */
function fuzzyWord(word: SearchWord, term: SearchTerm): boolean {
  // shortcut: the first letter must be right, which keeps typo search cheap;
  // drop this check if readers report first-letter typos.
  if (word.base[0] !== term.base[0]) return false
  const max = term.base.length >= 8 ? 2 : 1
  return (
    editDistance(term.base, word.base, max) <= max ||
    (word.base.length > term.base.length &&
      editDistance(term.base, word.base.slice(0, term.base.length), max) <= max)
  )
}

/** Best exact/prefix/joined quality of a term in one field; records title positions. */
function fieldMatch(field: FieldIndex, term: SearchTerm, positions?: number[]): number {
  let best = 0
  field.words.forEach((word, i) => {
    const hit = matchWord(word, term)
    if (hit) positions?.push(i)
    best = Math.max(best, hit)
  })
  if (best || term.base.length < MIN_JOINED_TERM) return best
  for (const word of field.joined) {
    // The term must run past the first word, or "rag" would hit "ra gì".
    if (term.base.length > word.split) best = Math.max(best, matchWord(word, term))
  }
  return best && PREFIX
}

const canFuzz = (term: SearchTerm) =>
  term.base.length >= MIN_FUZZY_TERM && term.marks.every((mark) => !mark)

/** Phrase pairs: query neighbours that also sit side by side in the title. */
function titlePhrases(hits: number[][]): number {
  let pairs = 0
  for (let i = 1; i < hits.length; i++) {
    if (hits[i - 1].some((position) => hits[i].includes(position + 1))) pairs++
  }
  return pairs
}

/**
 * Relevance of one card; 0 filters it out. Queries of up to two words need
 * every word, longer ones may miss one word in three ("why take notes" still
 * finds "Why Taking Notes?"). Cards that match more words always rank higher;
 * within that, title beats topic/tags/slug beats summary, whole words beat
 * prefixes beat typos, and title phrases and title openings get a lift.
 */
export function scoreSearch(index: SearchFieldIndex, terms: SearchTerm[]): number {
  if (!terms.length) return 0
  let matched = 0
  let relevance = 0
  const titleHits: number[][] = []
  for (const term of terms) {
    const positions: number[] = []
    let best = 0
    for (const [field, weight] of FIELD_WEIGHTS) {
      best = Math.max(best, weight * fieldMatch(index[field], term, field === 'title' ? positions : undefined))
    }
    if (!best && canFuzz(term)) {
      for (const [field, weight] of FIELD_WEIGHTS) {
        if (index[field].words.some((word) => fuzzyWord(word, term))) {
          best = weight * FUZZY
          break
        }
      }
    }
    titleHits.push(positions)
    if (best) {
      matched++
      relevance += best
    }
  }
  if (matched < terms.length - Math.floor(terms.length / 3)) return 0
  if (titleHits.every((positions) => positions.length)) relevance += ALL_IN_TITLE_BONUS
  if (titleHits[0].includes(0)) relevance += TITLE_START_BONUS
  return matched * PER_MATCHED_TERM + relevance + titlePhrases(titleHits) * TITLE_PHRASE_BONUS
}

/**
 * Splits `text` into plain and matched runs for highlighting. A word is lit
 * up to the length the reader typed ("tiết" in "tiết kiệm"); NFC keeps one
 * character per base letter, so the cut lands on the right letter.
 */
export function highlightParts(text: string, terms: SearchTerm[]): [string, boolean][] {
  const parts: [string, boolean][] = []
  const push = (run: string, hit: boolean) => {
    if (!run) return
    const last = parts[parts.length - 1]
    if (last && last[1] === hit) last[0] += run
    else parts.push([run, hit])
  }
  for (const piece of text.normalize('NFC').split(/([^\p{L}\p{M}\p{N}]+)/u)) {
    const word = analyzeWord(piece.toLowerCase())
    const length = Math.max(0, ...terms.map((term) => (matchWord(word, term) ? term.base.length : 0)))
    push(piece.slice(0, length), true)
    push(piece.slice(length), false)
  }
  return parts
}

/**
 * The terms to light up: a Vietnamese query also lights the English word it found ("bảo mật api" lights "Security").
 * A longer query must hold the whole meaning: "làm việc nhóm" is not "remote" ("làm việc từ xa").
 */
export function highlightTerms(terms: SearchTerm[], locale: string): SearchTerm[] {
  if (locale !== 'vi' || !terms.length) return terms
  const words = [...VIETNAMESE_FOR].filter(([, meaning]) => {
    const field = indexField(meaning, false)
    return (
      terms.every((term) => fieldMatch(field, term)) ||
      meaning.split(', ').some((phrase) =>
        indexField(phrase, false).words.every((word) => terms.some((term) => matchWord(word, term))),
      )
    )
  })
  return [...terms, ...words.flatMap(([word]) => parseSearchQuery(word))]
}

/** The `limit` best entries for the terms, best first; ties keep input order. */
export function topMatches<T extends { index: SearchFieldIndex }>(
  entries: readonly T[],
  terms: SearchTerm[],
  limit: number,
): T[] {
  return entries
    .map((entry) => ({ entry, score: scoreSearch(entry.index, terms) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => entry)
}
