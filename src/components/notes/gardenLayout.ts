// Pure layout for the /notes garden bed: where every published note is planted, in viewBox units.
// No DOM and no Math.random: the same notes give the same bed on the server and the client,
// so nothing moves when the page hydrates. Imports nothing, so tests can load it straight.

export interface GardenNote {
  slug: string
  /** Topic id; '' when the note has none. */
  topic: string
  /** Reading time, drives how tall the plant grows. */
  minutes: number
}

export interface GardenView {
  w: number
  h: number
  /** Depth rows from back to front; the front row is the biggest. */
  rows: number
  rowGap: number
  /** Height of the tallest plant in the front row. */
  maxH: number
}

export interface Plant {
  slug: string
  topic: string
  /** Position of the plant's topic in the topic order (cards use the same number). */
  patch: number
  /** patch % TINTS: which warm tint the CSS gives it. */
  tint: number
  /** Which of the SHAPES symbols to draw. */
  shape: number
  x: number
  y: number
  h: number
  /** Scale to apply to a 100-unit-tall symbol. */
  s: number
}

export interface Patch {
  topic: string
  index: number
  tint: number
  x0: number
  x1: number
  count: number
}

export interface Garden {
  view: GardenView
  patches: Patch[]
  /** Painted back to front, so DOM order is the stacking order. */
  plants: Plant[]
}

export const WIDE: GardenView = { w: 1000, h: 230, rows: 3, rowGap: 26, maxH: 190 }
// Heights leave just enough headroom over the tallest front plant for the wind to bend it.
export const NARROW: GardenView = { w: 400, h: 220, rows: 4, rowGap: 28, maxH: 150 }
export const SHAPES = 5
export const TINTS = 7

const BASE_MARGIN = 10 // soil under the front row
const WEIGHT_PAD = 5 // a patch of one note still gets room to breathe
const MIN_MINUTES = 2
const MAX_MINUTES = 23
const SHORTEST = 0.22 // a 2 minute note is this fraction of the tallest plant

const round = (n: number): number => Math.round(n * 10) / 10
const gapOf = (view: GardenView): number => Math.round(view.w * 0.014)

/** FNV-1a: a stable 32 bit number per slug. */
export function hashSlug(slug: string): number {
  let h = 2166136261
  for (let i = 0; i < slug.length; i += 1) {
    h ^= slug.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** A repeatable number in [0, 1) for a hash and a salt. */
const unit = (h: number, salt: number): number => (Math.imul(h ^ salt, 2246822519) >>> 0) / 4294967296

/** Top edge of the soil, a little above the back row. */
export const soilTop = (view: GardenView): number => view.h - BASE_MARGIN - (view.rows - 1) * view.rowGap - 10

export function layoutGarden(notes: readonly GardenNote[], topicOrder: readonly string[], view: GardenView): Garden {
  const groups = new Map<string, GardenNote[]>(topicOrder.map((topic): [string, GardenNote[]] => [topic, []]))
  // Topics the caller did not list come last, in a fixed order.
  for (const topic of [...new Set(notes.map((note) => note.topic))].filter((id) => !groups.has(id)).sort((a, b) => a.localeCompare(b))) {
    groups.set(topic, [])
  }
  for (const note of notes) groups.get(note.topic)?.push(note)

  const used = [...groups].map(([topic, list], index) => ({ topic, list, index })).filter((g) => g.list.length > 0)
  const gap = gapOf(view)
  const room = view.w - 2 * gap - gap * (used.length - 1)
  const total = used.reduce((sum, g) => sum + g.list.length + WEIGHT_PAD, 0)
  const patches: Patch[] = []
  const plants: Plant[] = []
  let cursor = gap

  for (const { topic, list, index } of used) {
    const width = (room * (list.length + WEIGHT_PAD)) / total
    const x0 = cursor
    cursor += width + gap
    patches.push({ topic, index, tint: index % TINTS, x0: round(x0), x1: round(x0 + width), count: list.length })

    const ordered = list
      .map((note) => ({ note, h: hashSlug(note.slug) }))
      .sort((a, b) => a.h - b.h || (a.note.slug < b.note.slug ? -1 : 1))
    const cell = width / Math.ceil(ordered.length / view.rows)
    ordered.forEach(({ note, h }, i) => {
      const row = i % view.rows
      const col = Math.floor(i / view.rows)
      // Stays inside its own cell, so a patch never spills into the next one.
      const x = x0 + cell * (col + 0.1 + 0.8 * ((row * 0.37 + unit(h, 1) * 0.6) % 1))
      const y = view.h - BASE_MARGIN - (view.rows - 1 - row) * view.rowGap + (unit(h, 2) - 0.5) * 6
      const t = Math.min(1, Math.max(0, (note.minutes - MIN_MINUTES) / (MAX_MINUTES - MIN_MINUTES)))
      const depth = 0.6 + (0.4 * row) / (view.rows - 1)
      const height =
        view.maxH * (SHORTEST + (1 - SHORTEST) * Math.sqrt(t)) * depth * (0.92 + 0.16 * unit(h, 3))
      plants.push({
        slug: note.slug,
        topic,
        patch: index,
        tint: index % TINTS,
        // Every topic has its own family; one plant in four borrows the next one for variety.
        shape: (index + (unit(h, 4) < 0.28 ? 1 : 0)) % SHAPES,
        x: round(x),
        y: round(y),
        h: round(height),
        s: Math.round(height * 10) / 1000,
      })
    })
  }

  plants.sort((a, b) => a.y - b.y || a.x - b.x)
  return { view, patches, plants }
}
