// What the map's streams are made of. No DOM and no GPU here, so tests can load this file straight.

/** The map as laid out by the browser, in CSS pixels from the corner of the canvas. */
export interface FlowMap {
  /** Where every line leaves the subject. */
  start: readonly [x: number, y: number]
  /** On a phone the lines leave a trunk that runs down; on a wide screen they fan out. */
  tall: boolean
  /** Where the branch meets the rail. */
  rail: number
  /** Where minute zero is, and how many pixels the longest path takes from there. */
  zero: number
  scale: number
  /** Height of each line of the map. */
  rows: readonly number[]
}

/** The currents behind the reading lists: one per section, quiet between the edges of the text. */
export interface River {
  left: number
  right: number
  lines: number
}

export type FlowMessage =
  | { type: 'resize'; width: number; height: number; dpr: number; map: FlowMap | River }
  | { type: 'theme'; dark: boolean }
  | { type: 'still'; still: boolean }
  | { type: 'active'; active: boolean }
  /** `ends`: how far each path runs, 0 to 1. `have`: the reader's minutes on the same scale. `row`: the line in hand or being read, or -1. */
  | { type: 'reader'; ends: readonly number[]; have: number; row: number }

export type FlowScene = 'map' | 'river'
export type FlowRequest = { type: 'init'; scene: FlowScene; canvas: OffscreenCanvas; dark: boolean; still: boolean } | FlowMessage

export const MAX_LINES = 12

/** One line as it moves: how far its grains have travelled, and how much it stands out. */
export interface Stream {
  travelled: number
  heat: number
}

const IDLE_HEAT = 0.35
/** Pixels a second, at rest and in hand. */
const [SLOW, FAST] = [26, 95]

const towards = (from: number, to: number, seconds: number, rate: number) => to + (from - to) * Math.exp(-seconds * rate)

/** The line in hand warms up and runs faster, the others cool down. Distance is added up, so a new pace never makes grains jump. */
export function easeStreams(now: readonly Stream[], count: number, row: number, seconds: number): Stream[] {
  return Array.from({ length: count }, (_, index) => {
    const { travelled, heat } = now[index] ?? { travelled: 0, heat: IDLE_HEAT }
    const next = towards(heat, row < 0 ? IDLE_HEAT : Number(index === row), seconds, 6)
    return { travelled: travelled + (SLOW + (FAST - SLOW) * Math.max(0, next - IDLE_HEAT)) * seconds, heat: next }
  })
}

/** With motion off a pick changes the light at once and moves no grain. */
export const holdStreams = (count: number, row: number): Stream[] =>
  Array.from({ length: count }, (_, index) => ({ travelled: 0, heat: row < 0 ? IDLE_HEAT : Number(index === row) }))

export const easeHave = (now: number, to: number, seconds: number): number => towards(now, to, seconds, 12)

/** Sharp enough for a grain, and never more pixels than a screen-sized canvas may hold in memory. */
export const ratioFor = (width: number, height: number, screen: number): number =>
  Math.min(screen, 1.5, Math.sqrt(3_500_000 / Math.max(1, width * height)))

export const grainsFor = (width: number): number => (width < 720 ? 10_000 : 32_000)
