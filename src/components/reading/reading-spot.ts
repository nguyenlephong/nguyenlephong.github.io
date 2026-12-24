// Where the reader is in an article, in a form that survives switching language: both versions have the
// same sections, but not the same length. Pure functions first, so tests can load this file straight.

export interface ReadingSpot {
  /** Section index plus how far through it: 2.5 is halfway between the second and third heading. */
  at: number
  /** Number of sections, to notice a version that is divided differently. */
  sections: number
}

/** `edges`: top of the body, every heading, end of the body, going down the page. */
export function spotAt(line: number, edges: readonly number[]): ReadingSpot {
  const sections = edges.length - 1
  const inside = Math.min(Math.max(line, edges[0]!), edges[sections]!)
  const next = edges.findIndex((edge, index) => index > 0 && edge >= inside)
  const from = edges[next - 1]!
  return { at: next - 1 + (inside - from) / (edges[next]! - from || 1), sections }
}

export function lineAt({ at, sections }: ReadingSpot, edges: readonly number[]): number {
  const count = edges.length - 1
  // Divided differently: fall back to the same share of the sections.
  const here = count === sections ? at : (at / sections) * count
  const index = Math.min(Math.floor(here), count - 1)
  return edges[index]! + (here - index) * (edges[index + 1]! - edges[index]!)
}

const READ_LINE = 0.3 // the reader's eye sits about a third down the screen

function articleEdges(): number[] | null {
  const body = document.querySelector<HTMLElement>('[data-article-content]')
  if (!body) return null
  const { top, bottom } = body.getBoundingClientRect()
  const headings = [...body.querySelectorAll('h2, h3')].map((heading) => heading.getBoundingClientRect().top)
  return [top, ...headings, bottom]
}

// Out here so it survives the [locale] layout remount after a switch.
let kept: ReadingSpot | null = null

/** Call before switching language. False outside articles, and before the reader has reached the text. */
export function keepSpot(): boolean {
  const edges = articleEdges()
  const line = window.innerHeight * READ_LINE
  kept = edges && line > edges[0]! ? spotAt(line, edges) : null
  return kept !== null
}

/** Call once the other version is on the page. */
export function returnToSpot(): void {
  const spot = kept
  kept = null
  const edges = spot && articleEdges()
  if (!edges) return
  window.scrollBy({ top: lineAt(spot, edges) - window.innerHeight * READ_LINE, behavior: 'instant' })
}
