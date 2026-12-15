import words from './fit-words.json'

// Words of the fit dialog and the forwarded brief. They ship with the dialog's lazy chunk, so the homepage
// HTML and its first JS carry none of them. Term labels that are product names (React, AWS) stay as is.

export interface FitWords {
  title: string
  intro: string
  placeholder: string
  orPick: string
  presets: Record<'techLead' | 'staff' | 'fullstack' | 'manager', string>
  /** {matched} and {total} are replaced. */
  summaryJob: string
  summaryRole: string
  empty: string
  none: string
  show: string
  listed: string
  gapsTitle: string
  gapsNote: string
  emailMe: string
  copyBrief: string
  copied: string
  share: string
  copyFailed: string
  close: string
  brief: {
    /** {matched} and {total} are replaced. */
    fit: string
    proof: string
    resume: string
  }
  terms: Record<string, string>
}

const WORDS = words as Record<string, FitWords>

export function fitWords(locale: string): FitWords {
  return WORDS[locale] ?? WORDS['en']!
}

export const fill = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''))
