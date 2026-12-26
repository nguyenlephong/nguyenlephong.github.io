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
  /** Every article: the stops of the map, and the rest spread over the ground. */
  food: readonly Meal[]
  /** Boxes of words the ground stays out of. */
  quiet: readonly Quiet[]
}

/** An article on the ground: its place, and its line of the map or -1. */
export type Meal = readonly [x: number, y: number, line: number]
export type Quiet = readonly [x: number, y: number, width: number, height: number]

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
  /** In pixels of the canvas, or far outside it. */
  | { type: 'pointer'; x: number; y: number }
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

/** The articles that are on no line, spread evenly over the ground and never under words. The same places every time. */
export function spreadFood(count: number, width: number, height: number, quiet: readonly Quiet[]): Meal[] {
  return Array.from({ length: count }, (_, index): Meal => [
    ((0.5 + index * 0.7548776662) % 1) * width,
    ((0.5 + index * 0.5698402910) % 1) * height,
    -1,
  ]).filter(([x, y]) => !quiet.some(([left, top, w, h]) => x > left - 16 && x < left + w + 16 && y > top - 16 && y < top + h + 16))
}

/** Cells of the mould per pixel: fine enough for thin veins, and never more than a small GPU can redraw every frame. */
export const mouldGrid = (width: number, height: number): number => Math.min(0.6, Math.sqrt(420_000 / Math.max(1, width * height)))

/** Sixty steps a second whatever the frame rate, without a burst after a pause: the steps due now, and the part of one left over. */
export function mouldSteps(delta: number, left: number): readonly [steps: number, left: number] {
  const due = Math.min(3, left + delta * 60)
  return [Math.floor(due), due % 1]
}

export const grainsFor = (width: number): number => (width < 720 ? 10_000 : 32_000)
