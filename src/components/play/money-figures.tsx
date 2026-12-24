import { capital, fill, formats, type Figure, type PlayLocale } from './figure'
import { cardDebt, carMonth, feeDrag, idleMoney, rateReset, safetyFund } from './models'
import { DebtChart, FeeChart, LoanChart } from './charts'
import { ColumnsChart, LinesChart, RowsChart } from './plain-charts'
import text from './play-text.json'

export function cardMinimum(locale: PlayLocale): Figure {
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

export function fundFee(locale: PlayLocale): Figure {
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

export function loanReset(locale: PlayLocale): Figure {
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

export function idleCash(locale: PlayLocale): Figure {
  const t = text[locale]['idle-money']
  const f = formats(locale)
  return {
    question: t.question,
    guess: { min: 50, max: 120, step: 1, start: 98, show: f.million },
    start: { rate: 0.1, cpi: 3.14, years: 5 },
    sliders: [
      { key: 'rate', label: t.rate, min: 0, max: 10, step: 0.1, show: (n) => f.percent(n) },
      // Starts off the round number so both rates the article uses, 3.14 and 4.44, can be picked.
      { key: 'cpi', label: t.cpi, min: 0.04, max: 10.04, step: 0.1, show: (n) => f.percent(n, 2) },
      { key: 'years', label: t.years, min: 1, max: 30, step: 1, show: f.years },
    ],
    run: (v) => {
      const years = v['years']!
      const { balance, buys } = idleMoney(100, v['rate']! / 100, v['cpi']! / 100, years)
      const figures = {
        years: f.years(years),
        balance: f.millionTenth(balance[years]!),
        buys: f.millionTenth(buys[years]!),
        bowls: f.number(buys[years]! * 20),
      }
      return {
        answer: buys[years]!,
        lead: fill(t.lead, figures),
        rest: fill(t.rest, figures),
        chart: (width) => (
          <LinesChart
            width={width}
            alt={fill(t.alt, figures)}
            span={years}
            main={{ values: buys, label: t.lineB }}
            quiet={{ values: balance, label: t.lineA }}
            tick={f.yearTick}
          />
        ),
      }
    },
  }
}

export function safetyMonths(locale: PlayLocale): Figure {
  const t = text[locale]['safety-fund']
  const f = formats(locale)
  return {
    question: t.question,
    guess: { min: 0, max: 150, step: 1, start: 100, show: f.million },
    start: { salary: 30, years: 4, spend: 20, months: 6, next: 0 },
    sliders: [
      { key: 'salary', label: t.salary, min: 5, max: 100, step: 1, show: f.million },
      { key: 'years', label: t.years, min: 0, max: 15, step: 1, show: f.years },
      { key: 'spend', label: t.spend, min: 5, max: 60, step: 1, show: f.million },
      { key: 'months', label: t.months, min: 3, max: 12, step: 1, show: (n) => f.span(n) },
    ],
    toggle: { key: 'next', label: t.next },
    run: (v) => {
      const spend = v['spend']!
      const { benefit, paidMonths, paid, fund } = safetyFund(v['salary']!, v['years']!, spend, v['months']!, v['next'] ? 28.5 : 26.55)
      const figures = {
        fund: f.millionTenth(fund),
        share: f.months(fund / spend),
        benefit: f.million(benefit),
        paid: f.number(paidMonths),
        months: f.number(v['months']!),
      }
      return {
        answer: fund,
        lead: fill(t.lead, figures),
        rest: fill(paidMonths ? t.rest : t.restNone, figures),
        chart: (width) => (
          <ColumnsChart
            width={width}
            alt={fill(t.alt, figures)}
            columns={paid.map((income) => [Math.max(0, spend - income), Math.min(spend, income)] as const)}
            main={t.own}
            quiet={paidMonths ? t.insured : undefined}
            first={t.first}
            last={fill(t.last, { n: figures.months })}
          />
        ),
      }
    },
  }
}

export function carIncome(locale: PlayLocale): Figure {
  const t = text[locale]['car-income']
  const f = formats(locale)
  return {
    question: t.question,
    guess: { min: 10, max: 100, step: 1, start: 30, show: f.million },
    start: { price: 600, parking: 3.5, km: 800 },
    sliders: [
      { key: 'price', label: t.price, min: 200, max: 2000, step: 50, show: f.million },
      { key: 'parking', label: t.parking, min: 0, max: 10, step: 0.5, show: f.million },
      { key: 'km', label: t.km, min: 200, max: 3000, step: 100, show: (n) => fill(t.unit, { n: f.number(n) }) },
    ],
    run: (v) => {
      const { parts, total } = carMonth(v['price']!, v['parking']!, v['km']!, 0.55)
      const figures = {
        income: f.million(Math.round(total / 0.2)),
        total: f.millionTenth(total),
        drop: f.millionTenth(parts.drop),
        parking: f.millionTenth(parts.parking),
        fuel: f.millionTenth(parts.fuel),
      }
      const names = { drop: t.drop, parking: t.rowParking, fuel: t.fuel, insurance: t.insurance, upkeep: t.upkeep }
      return {
        answer: Math.round(total / 0.2),
        lead: fill(t.lead, figures),
        rest: fill(t.rest, figures),
        chart: (width) => (
          <RowsChart
            width={width}
            alt={fill(t.alt, figures)}
            rows={(Object.keys(names) as Array<keyof typeof names>).map((key) => ({
              label: names[key],
              value: parts[key],
              shown: f.millionTenth(parts[key]),
              main: key === 'drop',
            }))}
          />
        ),
      }
    },
  }
}

export function dailyPromise(locale: PlayLocale): Figure {
  const t = text[locale]['daily-one']
  const f = formats(locale)
  const put = 2
  return {
    question: t.question,
    guess: { min: 2, max: 100, step: 1, start: 9, show: f.million },
    start: { rate: 1, days: 365 },
    sliders: [
      { key: 'rate', label: t.rate, min: 0.1, max: 1.5, step: 0.1, show: (n) => f.percent(n) },
      { key: 'days', label: t.days, min: 30, max: 365, step: 5, show: f.days },
    ],
    run: (v) => {
      const days = v['days']!
      const grow = (daily: number) => Array.from({ length: days + 1 }, (_, day) => put * daily ** day)
      const promised = grow(1 + v['rate']! / 100)
      const bank = grow(1.0638 ** (1 / 365))
      const figures = {
        days: f.number(days),
        end: f.millionTenth(promised[days]!),
        times: f.decimalTenth(promised[days]! / put),
        bank: f.million(bank[days]!),
      }
      return {
        answer: promised[days]!,
        lead: fill(t.lead, figures),
        rest: fill(t.rest, figures),
        chart: (width) => (
          <LinesChart
            width={width}
            alt={fill(t.alt, figures)}
            span={days / (365 / 12)}
            main={{ values: promised, label: t.lineB }}
            quiet={{ values: bank, label: t.lineA }}
            tick={f.monthTick}
          />
        ),
      }
    },
  }
}
