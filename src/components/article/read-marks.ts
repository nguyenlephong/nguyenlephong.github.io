// Which articles this browser has read to the end (localStorage only, nothing leaves the device),
// what came out since its last visit, and the style sheet that says so on every card and path stop.
// Pure functions first, so tests can load this file straight.

const DONE_KEY = 'reading-done:v1'
const MAX_DONE = 400
/** Locale-less, so an article finished in English is also marked on the Vietnamese pages. */
const ARTICLE = /^(?:\/[a-z]{2})?(\/(?:blog\/[a-z0-9-]+|notes)\/[a-z0-9-]+)\/?$/

export function parseDone(raw: string | null): string[] {
  try {
    const list: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(list) ? list.filter((path) => typeof path === 'string' && ARTICLE.test(path)) : []
  } catch {
    return []
  }
}

/** Newest first, each article once. */
export function addDone(done: readonly string[], path: string): string[] {
  const article = ARTICLE.exec(path)?.[1]
  return article ? [article, ...done.filter((other) => other !== article)].slice(0, MAX_DONE) : [...done]
}

/** A rule, not DOM edits: it also covers cards that a filter or the next page renders later. */
export function readMarksCss(done: readonly string[], word: string): string {
  if (done.length === 0) return ''
  const links = done.map((path) => `[href$="${path}"]`).join(',')
  const dots = done.map((path) => `[data-stop="${path}"]`).join(',')
  return (
    `.blog-card__link:is(${links}),.paths__stop:has(.paths__link:is(${links})){--read:"${word}";--read-tick:"✓"}` +
    `.paths__stop:has(.paths__link:is(${links})),.paths__map i:is(${dots}){--read-fill:var(--accent-splash);--read-ink:var(--fg-on-splash)}`
  )
}

export function loadDone(): string[] {
  try {
    return parseDone(window.localStorage.getItem(DONE_KEY))
  } catch {
    return [] // storage blocked: no marks
  }
}

export function markDone(path: string): void {
  try {
    window.localStorage.setItem(DONE_KEY, JSON.stringify(addDone(loadDone(), path)))
  } catch {
    // quota or blocked storage: a missing mark is harmless
  }
}

const VISITS_KEY = 'visits:v1'
const DAY_MS = 86_400_000
/** Longer away than this and nearly every card would be new, which says nothing. */
const MAX_AWAY_DAYS = 45
const DAY = /^\d{4}-\d\d-\d\d$/

/** Days as yyyy-mm-dd. The previous visit is the last one on another day, so a mark stays all day. */
export interface Visits {
  latest: string
  previous?: string
}

export function parseVisits(raw: string | null): Visits | null {
  try {
    const { latest, previous } = JSON.parse(raw ?? '{}') as Partial<Visits>
    if (typeof latest !== 'string' || !DAY.test(latest)) return null
    return typeof previous === 'string' && DAY.test(previous) ? { latest, previous } : { latest }
  } catch {
    return null
  }
}

export const visitOn = (today: string, visits: Visits | null): Visits =>
  visits?.latest === today ? visits : { latest: today, previous: visits?.latest }

/** Cards dated after the previous visit. `:where` keeps this weaker than the mark of a finished article. */
export function newMarksCss({ latest, previous }: Visits, word: string): string {
  if (!previous) return ''
  const days = Math.round((Date.parse(latest) - Date.parse(previous)) / DAY_MS)
  if (!(days > 0 && days <= MAX_AWAY_DAYS)) return ''
  const times = Array.from({ length: days }, (_, back) => {
    const date = new Date(Date.parse(latest) - back * DAY_MS).toISOString().slice(0, 10)
    return `[datetime="${date}"]`
  })
  return `.blog-card__link:where(:has(${times.join(',')})){--read:"${word}"}`
}

/** Notes today's visit and returns it with the one before. */
export function recordVisit(): Visits {
  const today = new Date().toISOString().slice(0, 10)
  try {
    const visits = visitOn(today, parseVisits(window.localStorage.getItem(VISITS_KEY)))
    window.localStorage.setItem(VISITS_KEY, JSON.stringify(visits))
    return visits
  } catch {
    return { latest: today } // storage blocked: no marks
  }
}
