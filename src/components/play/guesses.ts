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

/** A set of guesses in a link: two base-36 digits each for the place on its slider, in question order. */
const STEPS = 36 * 36 - 1

export const packGuesses = (shares: readonly number[]): string =>
  shares.map((share) => Math.round(Math.max(0, Math.min(1, share)) * STEPS).toString(36).padStart(2, '0')).join('')

/** The shares back from a link's hash, or nothing if it is not a full set. */
export function unpackGuesses(hash: string, count: number): number[] | undefined {
  const packed = /^#vs=([0-9a-z]+)$/.exec(hash)?.[1]
  if (packed?.length !== count * 2) return undefined
  return Array.from({ length: count }, (_, index) => parseInt(packed.slice(index * 2, index * 2 + 2), 36) / STEPS)
}

export type Sure = 0 | 1 | 2

/** How often each level of sureness came close, the surest first; levels never used are left out. */
export function calibrate(bets: readonly { sure: number | undefined; near: boolean }[]) {
  const rows = ([2, 1, 0] as const)
    .map((sure) => {
      const mine = bets.filter((bet) => bet.sure === sure)
      return { sure, total: mine.length, near: mine.filter(({ near }) => near).length }
    })
    .filter(({ total }) => total > 0)
  // One question proves nothing, so a verdict needs two.
  const rate = (level: Sure) => {
    const row = rows.find(({ sure, total }) => sure === level && total > 1)
    return row && row.near / row.total
  }
  const [surest, hunch] = [rate(2), rate(0)]
  let verdict: 'sureOver' | 'sureUnder' | undefined
  if (surest !== undefined && surest < 0.5) verdict = 'sureOver'
  else if (hunch !== undefined && hunch >= 0.5) verdict = 'sureUnder'
  return { rows, verdict }
}

/** A map of numbers by question id. Per language, because some questions use dong in one and dollars in the other. */
function store(kind: string) {
  const keyFor = (locale: string) => `${kind}:v1:${locale}`
  const load = (locale: string): Guesses => {
    try {
      return parseGuesses(window.localStorage.getItem(keyFor(locale)))
    } catch {
      return {} // storage blocked: the quiz starts empty
    }
  }
  return {
    load,
    save(locale: string, id: string, value: number): void {
      try {
        window.localStorage.setItem(keyFor(locale), JSON.stringify(withGuess(load(locale), id, value)))
      } catch {
        // quota or blocked storage: it still shows on this page
      }
    },
    clear(locale: string): void {
      try {
        window.localStorage.removeItem(keyFor(locale))
      } catch {
        // nothing was saved either
      }
    },
  }
}

const guesses = store('guesses')
export const loadGuesses = guesses.load
export const saveGuess = guesses.save

const sureness = store('guess-sure')
export const loadSureness = sureness.load
export const saveSureness = sureness.save

export function clearGuesses(locale: string): void {
  guesses.clear(locale)
  sureness.clear(locale)
}
