import type { ReactNode } from 'react'
import text from './play-text.json'

export type PlayLocale = 'en' | 'vi'
export type PlayId = Exclude<keyof (typeof text)['en'], 'common'>
type Values = Record<string, number>

interface Slider {
  key: string
  label: string
  min: number
  max: number
  step: number
  show: (value: number) => string
}

interface Outcome {
  /** The number the reader guessed at, in the guess slider's unit. */
  answer: number
  lead: string
  rest: string
  chart: (width: number) => ReactNode
}

export interface Figure {
  question: string
  guess: { min: number; max: number; step: number; start: number; show: (value: number) => string }
  /** The article's own numbers. */
  start: Values
  sliders: Slider[]
  toggle?: { key: string; label: string }
  run: (values: Values) => Outcome
}

export const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '')
export const capital = (sentence: string) => sentence.charAt(0).toUpperCase() + sentence.slice(1)

export function formats(locale: PlayLocale) {
  const common = text[locale].common
  const number = (value: number, digits = 0) => value.toLocaleString(locale, { maximumFractionDigits: digits })
  /** An amount and its unit; "1 years" loses its s (no Vietnamese unit ends in one). */
  const count = (unit: string, value: number, digits = 0) => {
    const n = number(value, digits)
    const words = fill(unit, { n })
    return n === '1' ? words.replace(/s$/, '') : words
  }
  const million = (value: number) => fill(common.million, { n: number(value, value < 100 ? 2 : 0) })
  return {
    number: (value: number) => number(value),
    decimal: (value: number) => number(value, 2),
    decimalTenth: (value: number) => number(value, 1),
    million,
    millionTenth: (value: number) => fill(common.million, { n: number(value, value < 1000 ? 1 : 0) }),
    percent: (value: number, digits = 1) => `${number(value, digits)}%`,
    years: (n: number) => count(common.years, n),
    months: (n: number) => count(common.months, n, 1),
    minutes: (n: number) => count(common.minutes, n),
    days: (n: number) => count(common.days, n),
    monthTick: (n: number) => fill(common.monthTick, { n: number(n) }),
    yearTick: (n: number) => fill(common.yearTick, { n: number(n) }),
    /** Vietnamese figures count in đồng, English ones in dollars. */
    money: (value: number) => {
      const rounded = Number(value.toPrecision(3))
      return locale === 'vi' ? million(rounded / 1e6) : `$${number(rounded)}`
    },
    span: (months: number) =>
      months < 60
        ? fill(common.months, { n: number(months) })
        : fill(common.aboutYears, { n: number(months / 12) }),
  }
}
