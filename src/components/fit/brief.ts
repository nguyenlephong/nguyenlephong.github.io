// The plain-text brief a recruiter forwards to a hiring manager. Pure, with no imports, so tests load it.

export interface BriefInput {
  name: string
  /** "Lead Software Engineer @ Zalo PC", one per current role. */
  roles: string[]
  /** "Open to: …", "Where: …", read from the contact section. */
  facts: string[]
  /** The fit line, only when the brief follows a fit check. */
  fit?: string
  proofs: string[]
  proofLabel: string
  proofUrl: string
  resumeLabel: string
  resumeUrl: string
  linkedinUrl: string
}

/** The first sentence, so a bullet reads as one claim; decimals like 73.1% do not end it. */
export function firstSentence(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  const end = clean.search(/[.!?](?=\s+\p{Lu})/u)
  return end === -1 ? clean : clean.slice(0, end + 1)
}

/** Merges single text fragments (#:~:text=…) into one directive that highlights them all. */
export function joinFragments(fragments: Array<string | null>): string {
  const terms = fragments
    .filter((f): f is string => Boolean(f))
    .map((f) => f.replace(/^#:~:/, ''))
  return terms.length ? `#:~:${terms.join('&')}` : ''
}

export function buildBrief(input: BriefInput): string {
  const lines = [input.name, input.roles.join(' · '), ...input.facts, '']
  if (input.fit) lines.push(input.fit)
  for (const proof of input.proofs) lines.push(`- ${proof}`)
  lines.push('', `${input.proofLabel}: ${input.proofUrl}`, `${input.resumeLabel}: ${input.resumeUrl}`, `LinkedIn: ${input.linkedinUrl}`)
  return lines.join('\n')
}
