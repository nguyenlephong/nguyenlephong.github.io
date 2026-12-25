// Machines that drag every slider blindly, to put the reader's score in proportion. Pure, so tests can load it.

export interface BlindResult {
  /** Share of the machines whose average miss is wider than the reader's. */
  beaten: number
  /** The machines' own average miss, as a share of the slider. */
  average: number
  /** How many machines land in each slice of average miss, from 0 to `BLIND_END`. */
  bins: number[]
}

export const BLIND_PLAYERS = 200_000
export const BLIND_BINS = 48
/** Nobody averages a wider miss than this: a machine would have to sit at the wrong end twelve times. */
export const BLIND_END = 0.7

/** Same numbers on every visit, so the result does not change on reload. */
function random(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

/** `answers` are the places of the answers on their sliders, 0 to 1. */
export function playBlind(answers: readonly number[], mine: number, players = BLIND_PLAYERS): BlindResult {
  const next = random(20261225)
  const bins = Array.from({ length: BLIND_BINS }, () => 0)
  let [worse, sum] = [0, 0]
  for (let player = 0; player < players; player++) {
    let miss = 0
    for (const answer of answers) miss += Math.abs(next() - answer)
    miss /= answers.length
    sum += miss
    if (miss > mine) worse++
    bins[Math.min(BLIND_BINS - 1, Math.floor((miss / BLIND_END) * BLIND_BINS))]!++
  }
  return { beaten: worse / players, average: sum / players, bins }
}
