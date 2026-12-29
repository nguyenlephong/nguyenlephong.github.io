// Lịch ôn lặp lại ngắt quãng (Leitner), chỉ lưu trên trình duyệt này. Hàm thuần đứng trước để test nạp thẳng file.
import type { SlangEntry } from '@/content/english'
import type { EnglishTopic } from '@/content/english-notes'

export const SESSION_SIZE = 20
/** Số ngày chờ sau mỗi lần nhớ đúng liên tiếp. */
const INTERVALS = [1, 3, 7, 14, 30, 60]
/** Nhớ đúng bốn lần liên tiếp, trải ra ít nhất 11 ngày, thì coi là nhớ chắc. */
const SOLID_BOX = 3

interface Review {
  /** -1: vừa quên. */
  box: number
  /** Ngày tới hạn, đếm theo `dayNumber`. */
  due: number
}

export type Reviews = Readonly<Record<string, Review>>

export interface Progress {
  reviews: Reviews
  hard: readonly string[]
}

export const EMPTY_PROGRESS: Progress = { reviews: {}, hard: [] }

/** Ngày theo giờ địa phương, để qua nửa đêm là sang ngày ôn mới. */
export const dayNumber = (date: Date): number =>
  Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000)

export const isDue = (review: Review | undefined, today: number): boolean => review !== undefined && review.due <= today
export const isSolid = (review: Review | undefined): boolean => review !== undefined && review.box >= SOLID_BOX

/** Quên thì về đầu. Nhớ thì lên một hộp, nhưng ôn sớm hơn hạn thì giữ nguyên lịch. */
export function gradeCard(reviews: Reviews, id: string, known: boolean, today: number): Reviews {
  if (!known) return { ...reviews, [id]: { box: -1, due: today } }
  const last = reviews[id]
  if (last && !isDue(last, today)) return reviews
  const box = Math.min((last?.box ?? -1) + 1, INTERVALS.length - 1)
  return { ...reviews, [id]: { box, due: today + INTERVALS[box]! } }
}

/** Trả thẻ về đúng trạng thái trước khi chấm. */
export function restoreCard(reviews: Reviews, id: string, before: Review | undefined): Reviews {
  const { [id]: _graded, ...others } = reviews
  return before ? { ...others, [id]: before } : others
}

export function shuffle<T>(items: readonly T[]): T[] {
  const next = [...items]
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[next[i], next[j]] = [next[j]!, next[i]!]
  }
  return next
}

/** Một lượt: thẻ tới hạn trước, còn chỗ thì thêm thẻ chưa ôn lần nào. */
export function pickSession(ids: readonly string[], reviews: Reviews, today: number): string[] {
  const due = ids.filter((id) => isDue(reviews[id], today))
  const unseen = ids.filter((id) => !(id in reviews))
  return [...shuffle(due), ...shuffle(unseen)].slice(0, SESSION_SIZE)
}

/** Ba đáp án nhiễu, không bao giờ cùng nghĩa hay cũng là đáp án đúng. */
export function pickDistractors(entry: SlangEntry, topics: readonly EnglishTopic[]): string[] {
  const home = topics.find(({ entries }) => entries.includes(entry))
  // Từ đồng nghĩa có khi chỉ ghi ở một trong hai thẻ.
  const accepts = (card: SlangEntry, term: string) => card.acceptedAnswers.some((answer) => sameAnswer(answer, term))
  const wrong = (entries: readonly SlangEntry[]) =>
    shuffle(
      entries.filter(
        (other) => other.meaning !== entry.meaning && !accepts(entry, other.term) && !accepts(other, entry.term)
      )
    )
  const near = home && !home.lookalike ? wrong(home.entries) : []
  const far = wrong(topics.filter((topic) => topic !== home).flatMap(({ entries }) => entries))
  return [...new Set([...near, ...far].map(({ term }) => term))].slice(0, 3)
}

export const normalizeAnswer = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/-/g, ' ')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')

const LONG_FORMS: Array<[RegExp, string]> = [
  [/\bcan(not|'t)\b/g, 'can not'],
  [/n't\b/g, ' not'],
  [/'m\b/g, ' am'],
  [/'re\b/g, ' are'],
  [/'ll\b/g, ' will'],
  [/'ve\b/g, ' have'],
  [/\b(it|that|what|how|who|where|there|here)'s\b/g, '$1 is'],
]
export const spellOut = (value: string): string =>
  normalizeAnswer(
    LONG_FORMS.reduce((text, [short, long]) => text.replace(short, long), value.toLowerCase().replace(/’/g, "'"))
  )

/** "I'm broke", "im broke" và "I am broke" là một câu trả lời. */
export const sameAnswer = (a: string, b: string): boolean =>
  normalizeAnswer(a) === normalizeAnswer(b) || spellOut(a) === spellOut(b)

/** Mỗi từ thiếu là một ô trống, để biết cần điền mấy từ. */
export const blankSentence = (sentence: string, highlight: string): string =>
  sentence.replace(highlight, highlight.replace(/\S+/g, '____'))

/** Lệch đúng một chữ: thừa, thiếu, sai, hoặc đảo hai chữ liền nhau. Từ dưới 5 chữ thì dễ thành từ khác nên không xét. */
export function isNearMiss(answer: string, target: string): boolean {
  if (answer === target || target.length < 5) return false
  let i = 0
  while (answer[i] === target[i]) i += 1
  const swapped = answer[i] === target[i + 1] && answer[i + 1] === target[i]
  return (
    answer.slice(i + 1) === target.slice(i + 1) ||
    answer.slice(i) === target.slice(i + 1) ||
    answer.slice(i + 1) === target.slice(i) ||
    (swapped && answer.slice(i + 2) === target.slice(i + 2))
  )
}

export function parseProgress(raw: string | null): Progress {
  try {
    const saved = JSON.parse(raw ?? '{}') as { reviews?: Record<string, Review | null>; hard?: unknown } | null
    const reviews = Object.entries(saved?.reviews ?? {}).filter(
      (entry): entry is [string, Review] => {
        const review = entry[1]
        return (
          Number.isInteger(review?.due) && Number.isInteger(review?.box) && review!.box >= -1 && review!.box < INTERVALS.length
        )
      }
    )
    const hard = Array.isArray(saved?.hard) ? saved.hard.filter((id): id is string => typeof id === 'string') : []
    return { reviews: Object.fromEntries(reviews), hard }
  } catch {
    return EMPTY_PROGRESS
  }
}

const KEY = 'english-review:v1'

/** null khi trình duyệt chặn storage: lượt ôn vẫn chạy, chỉ là không được lưu. */
export function loadProgress(): Progress | null {
  try {
    return parseProgress(window.localStorage.getItem(KEY))
  } catch {
    return null
  }
}

export function saveProgress(progress: Progress): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(progress))
    return true
  } catch {
    return false
  }
}

export const LAST_KEY = 'english-review:last'

/** Cách ôn và bộ thẻ lần trước. Mất cũng không sao, trang tự về mặc định. */
export function loadLast(): { mode?: unknown; topicId?: unknown } {
  try {
    return JSON.parse(window.localStorage.getItem(LAST_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

export function saveLast(mode: string, topicId: string): void {
  try {
    window.localStorage.setItem(LAST_KEY, JSON.stringify({ mode, topicId }))
  } catch {
    // Trình duyệt chặn lưu: lần sau về mặc định.
  }
}

/** Hộp và hạn cho biết thẻ được ôn lần cuối ngày nào. */
const lastReviewed = ({ box, due }: Review): number => due - (INTERVALS[box] ?? 0)

/** Gộp tiến độ hai máy: mỗi thẻ lấy lần ôn mới hơn. Cùng ngày thì lấy bản ít nhớ hơn. */
export function mergeProgress(here: Progress, other: Progress): Progress {
  const reviews = { ...here.reviews }
  for (const [id, review] of Object.entries(other.reviews)) {
    const mine = reviews[id]
    const newer = mine ? lastReviewed(review) - lastReviewed(mine) : 1
    if (!mine || newer > 0 || (newer === 0 && review.box < mine.box)) reviews[id] = review
  }
  return { reviews, hard: [...new Set([...here.hard, ...other.hard])] }
}

const pipe = (bytes: BlobPart, through: CompressionStream | DecompressionStream): Response =>
  new Response(new Blob([bytes]).stream().pipeThrough(through))

/** Đoạn mã để gửi sang máy khác. Hơn 250 thẻ thì dài khoảng 3.500 ký tự. */
export async function encodeProgress(progress: Progress): Promise<string> {
  const packed = await pipe(JSON.stringify(progress), new CompressionStream('gzip')).arrayBuffer()
  return btoa(String.fromCharCode(...new Uint8Array(packed)))
}

/** null khi đoạn dán vào không phải mã tiến độ, hoặc bị thiếu một phần. */
export async function decodeProgress(code: string): Promise<Progress | null> {
  try {
    const packed = Uint8Array.from(atob(code), (char) => char.charCodeAt(0))
    const progress = parseProgress(await pipe(packed, new DecompressionStream('gzip')).text())
    return Object.keys(progress.reviews).length + progress.hard.length > 0 ? progress : null
  } catch {
    return null
  }
}
