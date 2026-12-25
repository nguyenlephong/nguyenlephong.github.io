import type { Hill } from './field-state'

export interface FieldFrame {
  time: number
  /** Seconds since the last frame; zero for a still picture. */
  delta: number
  still: boolean
  dark: boolean
  count: number
  hills: readonly Hill[]
  /** Seconds since the last pulse, its place and strength. */
  pulse: { age: number; x: number; strength: number }
  /** Clip space, far outside when there is no pointer. */
  pointer: { x: number; y: number }
}

export interface FieldRenderer {
  resize: (width: number, height: number, dpr: number) => void
  draw: (frame: FieldFrame) => void
}

export const ROWS = 120
/** Depth of the row the hills stand on. */
export const HILL_DEPTH = 1.75

type Colour = readonly [number, number, number]
/** Resting points and raised ones: the ink and accent of document.css in sRGB. */
export const coloursFor = (dark: boolean): { rest: Colour; high: Colour } =>
  dark
    ? { rest: [0.34, 0.45, 0.55], high: [0.52, 0.86, 0.87] }
    : { rest: [0.36, 0.45, 0.53], high: [0.04, 0.41, 0.46] }

/** Hills as the shaders read them: place on the hill row, height, width, unused. */
export function packHills(hills: readonly Hill[], into: Float32Array, offset = 0): void {
  into.fill(0, offset, offset + 48)
  hills.slice(0, 12).forEach(({ x, height, width }, index) => {
    into.set([(x * 2 - 1) * HILL_DEPTH, height, width * 2 * HILL_DEPTH, 0], offset + index * 4)
  })
}
