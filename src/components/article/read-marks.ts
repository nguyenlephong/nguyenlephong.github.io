// Which articles this browser has read to the end (localStorage only, nothing leaves the device),
// and the style sheet that says so on every card and path stop that links to one.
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
  return `.blog-card__link:is(${links}),.paths__stop:has(.paths__link:is(${links})){--read:"${word}";--read-tick:"✓"}`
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
