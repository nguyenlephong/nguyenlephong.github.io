// The reader's guesses, in this browser only. Pure functions first, so tests can load this file straight.

export type Guesses = Readonly<Record<string, number>>

/** Within a tenth of the slider counts as close. */
const CLOSE = 0.1

interface Scale {
  min: number
  max: number
}

/** How far off, as a share of the slider: below zero is too low. */
export const missOf = (guess: number, answer: number, { min, max }: Scale): number => (guess - answer) / (max - min)

export const sideOf = (miss: number): 'near' | 'low' | 'high' => {
  if (Math.abs(miss) <= CLOSE) return 'near'
  return miss < 0 ? 'low' : 'high'
}

/** Height on the line of dots, from -1 to 1. Most misses are under half a slider, so they are spread out. */
export const heightOf = (miss: number): number => Math.max(-1, Math.min(1, miss * 1.5))

export function parseGuesses(raw: string | null): Guesses {
  try {
    const saved: unknown = JSON.parse(raw ?? '{}')
    if (typeof saved !== 'object' || saved === null) return {}
    return Object.fromEntries(Object.entries(saved).filter(([, value]) => Number.isFinite(value)))
  } catch {
    return {}
  }
}

/** The first guess counts: after that the reader has seen the answer. */
export const withGuess = (guesses: Guesses, id: string, guess: number): Guesses =>
  id in guesses ? guesses : { ...guesses, [id]: guess }

// Per language, because some questions use dong in one and dollars in the other.
const keyFor = (locale: string) => `guesses:v1:${locale}`

export function loadGuesses(locale: string): Guesses {
  try {
    return parseGuesses(window.localStorage.getItem(keyFor(locale)))
  } catch {
    return {} // storage blocked: the quiz starts empty
  }
}

export function saveGuess(locale: string, id: string, guess: number): void {
  try {
    window.localStorage.setItem(keyFor(locale), JSON.stringify(withGuess(loadGuesses(locale), id, guess)))
  } catch {
    // quota or blocked storage: the guess still shows on this page
  }
}

export function clearGuesses(locale: string): void {
  try {
    window.localStorage.removeItem(keyFor(locale))
  } catch {
    // nothing was saved either
  }
}
