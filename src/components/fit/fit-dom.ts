// Reads proof straight from the rendered homepage, so the fit dialog and the brief quote the page as it
// is in the reader's locale. Client only: every function here touches the document.
import { APP_ROUTE } from '@/app/app.const'
import { social } from '@/content/social'
import { textFragment } from '@/components/blog/text-fragment'
import { buildBrief, firstSentence, joinFragments } from './brief'
import type { FitWords } from './fit-words'

const nth = (root: ParentNode | null, selector: string, index: number): HTMLElement | null =>
  (root?.querySelectorAll<HTMLElement>(selector)[index] as HTMLElement | undefined) ?? null

export function resolveRef(ref: string): HTMLElement | null {
  const [kind, key = '', part = ''] = ref.split(':')
  if (kind === 'xp') {
    const row = document.getElementById(`xp-${key}`)
    if (part === 'scope') return row?.querySelector<HTMLElement>('.xp-scope') ?? null
    if (part === 'tech') return row?.querySelector<HTMLElement>('.xp-tech') ?? null
    return nth(row, '.xp-list > li', Number(part))
  }
  if (kind === 'case') {
    const file = document.getElementById(`case-${key}`)
    if (part === 'ctx') return file?.querySelector<HTMLElement>('.case-row dd') ?? null
    // A story quotes its first paragraph: the problem and the call.
    if (part.startsWith('s')) return nth(file, '.case-story dd > p:first-child', Number(part.slice(1)))
    return nth(file, part.startsWith('d') ? '.case-decisions > li' : '.case-outcome > li', Number(part.slice(1)))
  }
  if (kind === 'stack') return nth(document, '.stack-row', Number(key))
  if (kind === 'pm') return document.querySelector<HTMLElement>(`.pm-item[data-project="${CSS.escape(key)}"] .pm-proof`)
  return null
}

const clean = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim()

/** The proof's own words: a bullet without its coverage link, a stack row as "Label: items". */
export function refQuote(ref: string, el: HTMLElement): string {
  if (ref.startsWith('stack:')) {
    return `${clean(el.querySelector('dt')?.textContent)}: ${clean(el.querySelector('dd')?.textContent)}`
  }
  const copy = el.cloneNode(true) as HTMLElement
  copy.querySelectorAll('.xp-evidence').forEach((link) => link.remove())
  return clean(copy.textContent)
}

const ownText = (el: Element | null | undefined): string => clean(el?.firstChild?.textContent)

/** Where the proof comes from: the company, project or list it sits in. */
export function refSource(ref: string, el: HTMLElement): string {
  if (ref.startsWith('xp:')) return clean(el.closest('.xp-row')?.querySelector('.xp-company')?.textContent)
  if (ref.startsWith('case:')) return ownText(el.closest('.case-file')?.querySelector('.case-name'))
  if (ref.startsWith('stack:')) return clean(document.querySelector('.stack-title')?.textContent)
  return ownText(el.closest('.pm-item')?.querySelector('.pm-name'))
}

/** Opens any closed "show all" around the proof, brings it to the middle of the screen and marks it. */
export function reveal(el: HTMLElement): void {
  for (let node = el.parentElement; node; node = node.parentElement) {
    if (node instanceof HTMLDetailsElement) node.open = true
  }
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' })
  // Removed first and re-added a frame later, so the mark restarts when the same proof is shown twice.
  el.classList.remove('fit-flash')
  requestAnimationFrame(() => {
    el.classList.add('fit-flash')
    window.setTimeout(() => el.classList.remove('fit-flash'), 2600)
  })
}

/** Proof shown first in a brief that follows no fit check: the three largest results on the page. */
export const DEFAULT_BRIEF_REFS = ['xp:zaloLead:0', 'xp:zaloLead:1', 'case:bonbon:o1']

export function composeBrief(words: FitWords, refs: string[], fit?: string): string {
  const body = document.querySelector('main')?.innerText ?? ''
  const proofs = refs
    .map((ref) => {
      const el = resolveRef(ref)
      return el ? firstSentence(refQuote(ref, el)) : ''
    })
    .filter(Boolean)
    .slice(0, 3)
  const fragment = joinFragments(proofs.map((proof) => textFragment(proof, body)))
  const facts = [...document.querySelectorAll('.cta-spec .cta-row')]
    .slice(0, 2)
    .map((row) => `${clean(row.querySelector('dt')?.textContent)}: ${clean(row.querySelector('dd')?.textContent)}`)
  return buildBrief({
    name: clean(document.getElementById('hero-heading')?.textContent),
    roles: [...document.querySelectorAll('.hero-role li')].map((li) => clean(li.textContent)),
    facts,
    fit,
    proofs,
    proofLabel: words.brief.proof,
    proofUrl: `${location.origin}${location.pathname}${fragment}`,
    resumeLabel: words.brief.resume,
    resumeUrl: new URL(APP_ROUTE.CV_PDF, location.origin).href,
    linkedinUrl: social.linkedin,
  })
}

export type ShareResult = 'copied' | 'shared' | 'failed' | 'cancelled'

/** Native share sheet on phones, clipboard elsewhere. */
export async function sendBrief(text: string, preferShare: boolean): Promise<ShareResult> {
  if (preferShare && typeof navigator.share === 'function') {
    try {
      await navigator.share({ text })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    }
  }
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}
