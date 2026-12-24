import { fill, formats, type Figure, type PlayLocale } from './figure'
import { chainDowntime, failureBound, lambdaPerMillion, quarterLeft, retryLoad, SERVER_MONTH } from './models'
import { DotsChart, RetryChart } from './charts'
import { ColumnsChart, LinesChart, RowsChart } from './plain-charts'
import text from './play-text.json'

export function retryStorm(locale: PlayLocale): Figure {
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

export function cleanRun(locale: PlayLocale): Figure {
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

export function callChain(locale: PlayLocale): Figure {
  const t = text[locale]['call-chain']
  const f = formats(locale)
  return {
    question: t.question,
    guess: { min: 0, max: 600, step: 10, start: 40, show: f.minutes },
    start: { services: 10, uptime: 99.9 },
    sliders: [
      { key: 'services', label: t.services, min: 1, max: 20, step: 1, show: f.number },
      { key: 'uptime', label: t.uptime, min: 99, max: 99.99, step: 0.01, show: (n) => f.percent(n, 2) },
    ],
    run: (v) => {
      const services = v['services']!
      const uptime = v['uptime']! / 100
      const down = chainDowntime(services, uptime)
      const figures = {
        n: f.number(services),
        down: f.minutes(down),
        hours: f.decimalTenth(down / 60),
        uptime: f.percent(uptime ** services * 100, 2),
        one: f.minutes(chainDowntime(1, uptime)),
      }
      return {
        answer: Math.round(down),
        lead: fill(t.lead, figures),
        rest: fill(t.rest, figures),
        chart: (width) => (
          <ColumnsChart
            width={width}
            alt={fill(t.alt, figures)}
            columns={Array.from({ length: services }, (_, index) => [chainDowntime(index + 1, uptime), 0] as const)}
            main={t.column}
            first={t.first}
            last={fill(t.last, figures)}
          />
        ),
      }
    },
  }
}

export function lambdaEven(locale: PlayLocale): Figure {
  const t = text[locale]['lambda-even']
  const f = formats(locale)
  const dollars = (n: number) => (locale === 'vi' ? `${f.decimal(n)} USD` : `$${n.toFixed(2)}`)
  const million = (n: number) => fill(t.unit, { n: n < 10 ? f.decimalTenth(n) : f.number(n) })
  return {
    question: t.question,
    guess: { min: 1, max: 100, step: 1, start: 5, show: million },
    start: { memory: 128, ms: 50, gateway: 0 },
    sliders: [
      { key: 'memory', label: t.memory, min: 128, max: 2048, step: 128, show: (n) => `${f.number(n)} MB` },
      { key: 'ms', label: t.ms, min: 10, max: 2000, step: 10, show: (n) => `${f.number(n)} ms` },
    ],
    toggle: { key: 'gateway', label: t.gateway },
    run: (v) => {
      const per = lambdaPerMillion(v['memory']!, v['ms']!, v['gateway'] === 1)
      const even = SERVER_MONTH / per
      const figures = { even: million(even), server: dollars(SERVER_MONTH), per: dollars(per) }
      return {
        answer: even,
        lead: fill(t.lead, figures),
        rest: fill(t.rest, figures),
        chart: (width) => (
          <LinesChart
            width={width}
            alt={fill(t.alt, figures)}
            span={even * 1.6}
            main={{ values: Array.from({ length: 17 }, (_, tenth) => (tenth / 10) * SERVER_MONTH), label: t.lineB }}
            quiet={{ values: [SERVER_MONTH, SERVER_MONTH], label: t.lineA }}
            tick={(n) => fill(t.tick, { n: f.decimalTenth(n) })}
            fine
            mark={even}
          />
        ),
      }
    },
  }
}

export function meetingHour(locale: PlayLocale): Figure {
  const t = text[locale]['meeting-hour']
  const f = formats(locale)
  const hours = (n: number) => fill(t.hours, { n: f.decimal(n) })
  return {
    question: t.question,
    guess: { min: 100, max: 260, step: 1, start: 151, show: f.days },
    start: { meetings: 0.5, review: 0.5, bugs: 30 },
    sliders: [
      { key: 'meetings', label: t.meetings, min: 0, max: 2.5, step: 0.25, show: hours },
      { key: 'review', label: t.review, min: 0, max: 2, step: 0.25, show: hours },
      { key: 'bugs', label: t.bugs, min: 0, max: 60, step: 5, show: f.days },
    ],
    run: (v) => {
      const bugs = v['bugs']!
      const { meetings, review, left } = quarterLeft(v['meetings']!, v['review']!, bugs)
      const figures = {
        left: f.days(left),
        gap: f.number(Math.abs(200 - left)),
        meetings: f.days(meetings),
        review: f.days(review),
        bugs: f.days(bugs),
      }
      return {
        answer: left,
        lead: fill(t.lead, figures),
        rest: fill(left < 200 ? t.short : t.spare, figures),
        chart: (width) => (
          <RowsChart
            width={width}
            alt={fill(t.alt, figures)}
            rows={[
              { label: t.rowMeetings, value: meetings, shown: figures.meetings },
              { label: t.rowReview, value: review, shown: figures.review },
              { label: t.rowBugs, value: bugs, shown: figures.bugs },
              { label: t.support, value: 29, shown: f.days(29) },
              { label: t.new, value: 39, shown: f.days(39) },
              { label: t.rowLeft, value: left, shown: figures.left, main: true },
            ]}
          />
        ),
      }
    },
  }
}
