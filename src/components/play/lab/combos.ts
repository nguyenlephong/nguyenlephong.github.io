// Every answer a figure can give over two of its sliders. Pure, so tests can run it on a sum of their own.

export interface ComboGrid {
  columns: number
  rows: number
  /** Row by row from the bottom left, 0 for the smallest answer to 1 for the largest. */
  tones: number[]
}

export interface Span {
  min: number
  max: number
  step: number
}

/** The slider's own step nearest to a share of it. */
export const valueAt = ({ min, max, step }: Span, share: number): number => {
  const steps = Math.round((Math.min(1, Math.max(0, share)) * (max - min)) / step)
  return Math.min(max, Number((min + steps * step).toFixed(6)))
}

const [MAX_COLUMNS, MAX_ROWS] = [40, 22]
const stops = ({ min, max, step }: Span, most: number) => Math.min(most, Math.round((max - min) / step) + 1)

/** Tones go by rank, not by size: a few huge answers would leave the rest of the map one flat colour. */
export function mapCombos(across: Span, up: Span, answer: (x: number, y: number) => number): ComboGrid {
  const [columns, rows] = [stops(across, MAX_COLUMNS), stops(up, MAX_ROWS)]
  const answers = Array.from({ length: columns * rows }, (_, index) =>
    answer(valueAt(across, (index % columns) / (columns - 1)), valueAt(up, Math.floor(index / columns) / (rows - 1))),
  )
  const sizes = [...new Set(answers)].sort((a, b) => a - b)
  const rank = new Map(sizes.map((size, index) => [size, index / Math.max(1, sizes.length - 1)]))
  return { columns, rows, tones: answers.map((size) => rank.get(size)!) }
}
