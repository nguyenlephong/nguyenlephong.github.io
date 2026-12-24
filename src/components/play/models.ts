// The sums behind the "guess, then change the numbers" figures. Pure functions, so
// tests/play-models.test.mjs can hold them to the figures each article prints.

/** Months after which a debt counts as never paid. */
const NEVER = 100 * 12

export interface DebtRun {
  /** Balance at the end of each month, starting with today's. */
  balances: number[]
  interest: number
  /** null when the payment never catches up with the interest. */
  months: number | null
}

function payDown(balance: number, monthlyRate: number, payment: (owed: number) => number): DebtRun {
  const balances = [balance]
  let left = balance
  let interest = 0
  while (left > 0 && balances.length <= NEVER) {
    const charge = left * monthlyRate
    interest += charge
    left = Math.max(0, left + charge - payment(left + charge))
    if (left < 0.005) left = 0
    balances.push(left)
  }
  return { balances, interest, months: left > 0 ? null : balances.length - 1 }
}

/** A card paid at the minimum, next to the same card paid at the first month's amount throughout. */
export function cardDebt(balance: number, yearlyRate: number, minimumShare: number, floor: number) {
  const monthlyRate = yearlyRate / 12
  const minimum = (owed: number) => Math.min(owed, Math.max(floor, owed * minimumShare))
  // Three digits, the way a person would type it into a standing transfer.
  const firstPayment = Number(minimum(balance * (1 + monthlyRate)).toPrecision(3))
  return {
    firstPayment,
    minimum: payDown(balance, monthlyRate, minimum),
    fixed: payDown(balance, monthlyRate, (owed) => Math.min(owed, firstPayment)),
  }
}

/** Queries one request sends to a dependency that fails every time. */
export const retryLoad = (layers: number, tries: number, budget: boolean): number =>
  budget && tries > 1 ? 1.1 ** layers : tries ** layers

/** Yearly balances of a monthly deposit, with and without a yearly fee. */
export function feeDrag(monthly: number, yearlyReturn: number, yearlyFee: number, years: number) {
  const grow = (rate: number) => {
    const monthlyRate = (1 + rate) ** (1 / 12) - 1
    const balances = [0]
    let balance = 0
    for (let month = 1; month <= years * 12; month++) {
      balance += balance * monthlyRate + monthly
      if (month % 12 === 0) balances.push(balance)
    }
    return balances
  }
  const without = grow(yearlyReturn)
  const withFee = grow(yearlyReturn - yearlyFee)
  const lost = without[years]! - withFee[years]!
  return { without, withFee, lost, share: lost / (without[years]! - monthly * years * 12) }
}

/** Highest failure rate still consistent with `wrong` mistakes in `graded` cases (one-sided, exact, 95%). */
export function failureBound(graded: number, wrong: number): number {
  if (wrong >= graded) return 1
  const chanceOfThisFew = (rate: number) => {
    let term = (1 - rate) ** graded
    let sum = term
    for (let i = 1; i <= wrong; i++) {
      term *= ((graded - i + 1) / i) * (rate / (1 - rate))
      sum += term
    }
    return sum
  }
  let low = 0
  let high = 1
  for (let i = 0; i < 50; i++) {
    const middle = (low + high) / 2
    if (chanceOfThisFew(middle) > 0.05) low = middle
    else high = middle
  }
  return high
}

const instalment = (loan: number, monthlyRate: number, months: number) =>
  (loan * monthlyRate) / (1 - (1 + monthlyRate) ** -months)

/** Equal instalments, worked out again when the first rate ends. */
export function rateReset(loan: number, firstRate: number, laterRate: number, firstMonths: number, months: number) {
  const before = instalment(loan, firstRate / 12, months)
  let left = loan
  let after = before
  const interest = Array.from({ length: months }, (_, month) => {
    const rate = (month < firstMonths ? firstRate : laterRate) / 12
    if (month === firstMonths) after = instalment(left, rate, months - firstMonths)
    const charge = left * rate
    left -= (month < firstMonths ? before : after) - charge
    return charge
  })
  return { before, after, jump: after / before - 1, interest }
}

/** What an amount still buys after some years, counted in today's prices; one value per year. */
export function idleMoney(amount: number, yearlyRate: number, inflation: number, years: number) {
  const over = (growth: number) => Array.from({ length: years + 1 }, (_, year) => amount * growth ** year)
  return { balance: over(1 + yearlyRate), buys: over((1 + yearlyRate) / (1 + inflation)) }
}

/**
 * Savings needed to live through some months without pay, next to Vietnam's unemployment insurance:
 * 60% of the contribution salary up to a cap, three months for the first 12 to 36 paid in, one more for each
 * further year up to 12, and nothing in the first month. Amounts in million VND.
 */
export function safetyFund(salary: number, yearsPaid: number, spend: number, months: number, cap: number) {
  const benefit = yearsPaid < 1 ? 0 : Math.min(salary * 0.6, cap)
  const entitled = yearsPaid < 1 ? 0 : Math.min(12, Math.max(3, yearsPaid))
  const paidMonths = benefit > 0 ? Math.min(entitled, months - 1) : 0
  const paid = Array.from({ length: months }, (_, month) => (month >= 1 && month <= paidMonths ? benefit : 0))
  // The largest gap at any point: a benefit that comes later cannot pay the first month.
  let owed = 0
  const fund = Math.max(...paid.map((income) => (owed += spend - income)))
  return { benefit, paidMonths, paid, fund }
}

/** Monthly cost of a car registered in Hanoi and kept five years, in million VND. */
export function carMonth(price: number, parking: number, km: number, resaleShare: number) {
  // Registration tax 12%, plates 14, a year of road use 1.56, liability insurance and inspection papers.
  const outTheDoor = price * 1.12 + 14 + 1.56 + 0.58
  const parts = {
    drop: (outTheDoor - price * resaleShare) / 60,
    parking,
    fuel: (km * 0.07 * 18_044) / 1e6,
    insurance: (price * 0.015 + 0.48) / 12,
    upkeep: 0.6 + 0.13 + 0.2, // maintenance, road-use fee, tolls
  }
  return { parts, total: Object.values(parts).reduce((sum, part) => sum + part, 0) }
}

/** Minutes a chain of services is down in 30 days when every one of them has to answer. */
export const chainDowntime = (services: number, uptime: number): number => (1 - uptime ** services) * 30 * 24 * 60

/** AWS Singapore list prices read in December 2026: a t4g.small with its disk and address, against Lambda on arm64. */
export const SERVER_MONTH = 0.0212 * 730 + 20 * 0.096 + 0.005 * 730
export const lambdaPerMillion = (memoryMb: number, ms: number, gateway: boolean): number =>
  0.2 + (memoryMb / 1024) * (ms / 1000) * 13.3333334 + (gateway ? 1.25 : 0)

/** Person-days left for the roadmap in the quarter the capacity article counts down. */
export function quarterLeft(meetingHours: number, reviewHours: number, bugs: number) {
  const present = 331 // 384 weekdays, minus 36 of public holidays and 17 of leave
  const meetings = Math.round((present * meetingHours) / 8)
  const review = Math.round((present * reviewHours) / 8)
  return { meetings, review, left: present - 29 - meetings - review - bugs - 14 - 25 }
}
