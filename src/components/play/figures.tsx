import { cardDebt, failureBound, feeDrag, rateReset, retryLoad } from './models'
import { DebtChart, DotsChart, FeeChart, LoanChart, RetryChart } from './charts'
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
  chart: (width: number) => React.ReactNode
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

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '')
const capital = (sentence: string) => sentence.charAt(0).toUpperCase() + sentence.slice(1)

function formats(locale: PlayLocale) {
  const common = text[locale].common
  const number = (value: number, digits = 0) => value.toLocaleString(locale, { maximumFractionDigits: digits })
  const million = (value: number) => fill(common.million, { n: number(value, value < 100 ? 2 : 0) })
  return {
    number: (value: number) => number(value),
    decimal: (value: number) => number(value, 2),
    million,
    percent: (value: number, digits = 1) => `${number(value, digits)}%`,
    years: (n: number) => fill(common.years, { n: number(n) }),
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

function cardMinimum(locale: PlayLocale): Figure {
  const t = text[locale]['card-minimum']
  const f = formats(locale)
  const vi = locale === 'vi'
  return {
    question: t.question,
    guess: { min: 1, max: 30, step: 1, start: 4, show: (n) => (n === 1 ? f.span(12) : f.years(n)) },
    start: vi ? { balance: 30e6, rate: 30, share: 5 } : { balance: 3000, rate: 24, share: 3 },
    sliders: [
      vi
        ? { key: 'balance', label: t.balance, min: 5e6, max: 100e6, step: 1e6, show: f.money }
        : { key: 'balance', label: t.balance, min: 500, max: 10_000, step: 100, show: f.money },
      { key: 'rate', label: t.rate, min: 10, max: 48, step: 1, show: (n) => f.percent(n) },
      { key: 'share', label: t.share, min: 2, max: 10, step: 0.5, show: (n) => f.percent(n) },
    ],
    run: (v) => {
      const debt = cardDebt(v['balance']!, v['rate']! / 100, v['share']! / 100, vi ? 50_000 : 25)
      const payment = f.money(debt.firstPayment)
      const time = debt.minimum.months && f.span(debt.minimum.months)
      const time2 = debt.fixed.months && f.span(debt.fixed.months)
      const never = text[locale].common.neverLong
      return {
        answer: (debt.minimum.months ?? 1200) / 12,
        lead: time ? capital(fill(t.lead, { time, interest: f.money(debt.minimum.interest) })) : never,
        // At a small balance the floor already makes both plans the same.
        rest: time2 && time2 !== time ? fill(t.rest, { payment, time2, interest2: f.money(debt.fixed.interest) }) : '',
        chart: (width) => (
          <DebtChart
            width={width}
            alt={fill(t.alt, { payment, time: time || never, time2: time2 || never })}
            minimum={debt.minimum.balances}
            fixed={debt.fixed.balances}
            labels={{ minimum: t.lineA, fixed: fill(t.lineB, { payment }), year: f.yearTick }}
          />
        ),
      }
    },
  }
}

function retryStorm(locale: PlayLocale): Figure {
  const t = text[locale]['retry-storm']
  const f = formats(locale)
  const queries = (n: number) => (n === 1 ? t.one : fill(t.unit, { n: f.decimal(n) }))
  return {
    question: t.question,
    guess: { min: 1, max: 60, step: 1, start: 6, show: queries },
    start: { layers: 3, tries: 3, budget: 0 },
    sliders: [
      { key: 'layers', label: t.layers, min: 1, max: 4, step: 1, show: f.number },
      { key: 'tries', label: t.tries, min: 1, max: 5, step: 1, show: f.number },
    ],
    toggle: { key: 'budget', label: t.budget },
    run: (v) => {
      const layers = v['layers']!
      const tries = v['tries']!
      const capped = v['budget'] === 1 && tries > 1
      const load = retryLoad(layers, tries, capped)
      const count = queries(load)
      return {
        answer: load,
        lead: fill(capped ? t.leadBudget : t.lead, { count }),
        rest: fill(capped ? t.restBudget : t.rest, {
          load: f.number(100 * load),
          full: f.number(100 * retryLoad(layers, tries, false)),
        }),
        chart: (width) => (
          <RetryChart
            width={width}
            alt={fill(t.alt, { layers: f.number(layers), count })}
            layers={layers}
            tries={tries}
            budget={capped}
            labels={{ click: t.click, database: t.database }}
          />
        ),
      }
    },
  }
}

function fundFee(locale: PlayLocale): Figure {
  const t = text[locale]['fund-fee']
  const f = formats(locale)
  const monthly = 5
  return {
    question: t.question,
    guess: { min: 0, max: 60, step: 1, start: 5, show: (n) => f.percent(n) },
    start: { fee: 1, years: 20, growth: 6 },
    sliders: [
      { key: 'fee', label: t.fee, min: 0, max: 3, step: 0.25, show: (n) => f.percent(n, 2) },
      { key: 'years', label: t.years, min: 5, max: 40, step: 1, show: f.years },
      { key: 'growth', label: t.return, min: 4, max: 12, step: 1, show: (n) => f.percent(n) },
    ],
    run: (v) => {
      const years = v['years']!
      const drag = feeDrag(monthly, v['growth']! / 100, v['fee']! / 100, years)
      const figures = {
        years: f.number(years),
        share: f.percent(drag.share * 100),
        lost: f.million(drag.lost),
        with: f.million(drag.withFee[years]!),
        without: f.million(drag.without[years]!),
      }
      return {
        answer: drag.share * 100,
        lead: fill(t.lead, figures),
        rest: fill(t.rest, figures),
        chart: (width) => (
          <FeeChart
            width={width}
            alt={fill(t.alt, figures)}
            without={drag.without}
            withFee={drag.withFee}
            paidIn={monthly * 12 * years}
            labels={{ without: t.lineA, withFee: t.lineB, paidIn: t.lineC, year: f.yearTick }}
          />
        ),
      }
    },
  }
}

function cleanRun(locale: PlayLocale): Figure {
  const t = text[locale]['clean-run']
  const f = formats(locale)
  return {
    question: t.question,
    guess: { min: 0, max: 50, step: 0.5, start: 1, show: (n) => f.percent(n) },
    start: { cases: 20, wrong: 0 },
    sliders: [
      { key: 'cases', label: t.cases, min: 10, max: 3000, step: 10, show: f.number },
      { key: 'wrong', label: t.wrong, min: 0, max: 5, step: 1, show: f.number },
    ],
    run: (v) => {
      const bound = failureBound(v['cases']!, v['wrong']!)
      const marked = Math.round(bound * 1000)
      const count = f.number(marked)
      return {
        answer: bound * 100,
        lead: fill(t.lead, { bound: f.percent(bound * 100, bound < 0.1 ? 2 : 1) }),
        rest: fill(t.rest, { count }),
        chart: (width) => <DotsChart width={width} alt={fill(t.alt, { count })} marked={marked} />,
      }
    },
  }
}

function loanReset(locale: PlayLocale): Figure {
  const t = text[locale]['rate-reset']
  const f = formats(locale)
  return {
    question: t.question,
    guess: { min: 0, max: 100, step: 1, start: 10, show: (n) => f.percent(n) },
    start: { loan: 2000, later: 12.5, years: 20 },
    sliders: [
      { key: 'loan', label: t.loan, min: 500, max: 5000, step: 100, show: f.million },
      { key: 'later', label: t.later, min: 7, max: 16, step: 0.5, show: (n) => f.percent(n) },
      { key: 'years', label: t.years, min: 10, max: 30, step: 5, show: f.years },
    ],
    run: (v) => {
      const loan = rateReset(v['loan']!, 0.065, v['later']! / 100, 24, v['years']! * 12)
      const figures = {
        years: f.years(v['years']!),
        jump: f.percent(loan.jump * 100, 0),
        from: f.decimal(loan.before),
        before: f.million(loan.before),
        after: f.million(loan.after),
        income: f.million(Math.round(loan.after / 0.35)),
      }
      return {
        answer: Math.round(loan.jump * 100),
        lead: fill(t.lead, figures),
        rest: fill(t.rest, figures),
        chart: (width) => (
          <LoanChart
            width={width}
            alt={fill(t.alt, figures)}
            before={loan.before}
            after={loan.after}
            firstMonths={24}
            interest={loan.interest}
            labels={{ interest: t.interest, principal: t.principal, year: f.yearTick }}
          />
        ),
      }
    },
  }
}

export const FIGURES: Record<PlayId, (locale: PlayLocale) => Figure> = {
  'card-minimum': cardMinimum,
  'retry-storm': retryStorm,
  'fund-fee': fundFee,
  'clean-run': cleanRun,
  'rate-reset': loanReset,
}
