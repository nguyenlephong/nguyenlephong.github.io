// Builds a URL text fragment (#:~:text=...) for a passage a reader selected, so a shared link opens the
// article scrolled to that passage with the browser's own highlight. Pure, so tests load it directly.
// Spec: https://wicg.github.io/scroll-to-text-fragment/

const SHORT_WORDS = 8 // up to this many words, quote the passage whole
const EDGE_WORDS = 4 // otherwise quote its first and last words as textStart,textEnd
const MAX_EDGE_WORDS = 10

/** encodeURIComponent plus the three characters the fragment syntax reserves. */
const encodeTerm = (term: string): string => encodeURIComponent(term).replace(/-/g, '%2D')

const normalize = (text: string): string => text.replace(/\s+/g, ' ').trim()

function occurrences(haystack: string, needle: string): number {
  let count = 0
  for (let i = haystack.indexOf(needle); i !== -1; i = haystack.indexOf(needle, i + 1)) count += 1
  return count
}

/**
 * Returns the fragment for `selected`, or null when the passage is too short to be worth a link.
 * `bodyText` is the article's text, used to lengthen the start until it is unique (matching is case-insensitive).
 */
export function textFragment(selected: string, bodyText: string): string | null {
  const words = normalize(selected).split(' ').filter(Boolean)
  if (words.join(' ').length < 12) return null
  if (words.length <= SHORT_WORDS) return `#:~:text=${encodeTerm(words.join(' '))}`

  const body = normalize(bodyText).toLowerCase()
  let take = EDGE_WORDS
  const room = Math.floor(words.length / 2)
  while (take < Math.min(MAX_EDGE_WORDS, room) && occurrences(body, words.slice(0, take).join(' ').toLowerCase()) > 1) {
    take += 1
  }
  const start = words.slice(0, take).join(' ')
  const end = words.slice(-Math.min(EDGE_WORDS, words.length - take)).join(' ')
  return `#:~:text=${encodeTerm(start)},${encodeTerm(end)}`
}
