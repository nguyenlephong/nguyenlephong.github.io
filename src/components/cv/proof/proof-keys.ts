// Which Experience bullets carry a proof card, keyed "<role>.<bullet index>". Kept apart from the card
// words (proof-cards.json, lazy) so the page bundle only learns where a summary goes.

export interface ProofCardData {
  result: string
  window: string
  measured: string
  source: string
  href?: string
  decision?: { choice: string; notChosen: string; cost: string }
}

export interface ProofBook {
  labels: Record<'result' | 'window' | 'measured' | 'source' | 'choice' | 'notChosen' | 'cost', string>
  cards: Record<string, ProofCardData>
}

export type ProofCards = Record<string, ProofBook>

/** Cards are written natively in these locales only; other locales show no summary. */
export const PROOF_LOCALES = ['en', 'vi']

export const PROOF_BULLETS: Record<string, string> = {
  'zaloLead.0': 'syncV2',
  'zaloLead.1': 'offload',
  'zaloLead.2': 'backup',
  'zaloLead.3': 'banner',
  'zaloLead.4': 'logUpload',
}
