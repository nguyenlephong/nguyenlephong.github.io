// Sums for the map of reading paths. Pure, so tests can load this file straight.

/** How many stops of a line can be read in full in the time there is. */
export const fitsIn = (ends: readonly number[], minutes: number): number => ends.filter((end) => end <= minutes).length

export interface MapPath {
  id: string
  situation: string
  stops: readonly { href: string; title: string; minutes: number }[]
}

export interface NextStopFound {
  path: MapPath
  stop: MapPath['stops'][number]
  /** 1 for the first stop of the path. */
  part: number
}

/** The path the reader last moved along and its first unread stop. `done` is newest first. */
export function nextStop(paths: readonly MapPath[], done: readonly string[]): NextStopFound | undefined {
  for (const read of done) {
    for (const path of paths) {
      if (!path.stops.some(({ href }) => href === read)) continue
      const at = path.stops.findIndex(({ href }) => !done.includes(href))
      if (at >= 0) return { path, stop: path.stops[at]!, part: at + 1 }
    }
  }
  return undefined
}

/** Puts values into copy such as "{part} of {total}". */
export const fillWords = (template: string, values: Readonly<Record<string, number | string>>): string =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key]))
