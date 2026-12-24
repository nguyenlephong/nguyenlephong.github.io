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
    return Array.from({ length: years + 1 }, (_, year) =>
      monthlyRate === 0 ? monthly * year * 12 : (monthly * ((1 + monthlyRate) ** (year * 12) - 1)) / monthlyRate,
    )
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
