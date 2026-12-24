import type { Figure, PlayId, PlayLocale } from './figure'
import { cardMinimum, carIncome, dailyPromise, fundFee, idleCash, loanReset, safetyMonths } from './money-figures'
import { callChain, cleanRun, lambdaEven, meetingHour, retryStorm } from './work-figures'

export const FIGURES: Record<PlayId, (locale: PlayLocale) => Figure> = {
  'card-minimum': cardMinimum,
  'rate-reset': loanReset,
  'fund-fee': fundFee,
  'idle-money': idleCash,
  'safety-fund': safetyMonths,
  'car-income': carIncome,
  'daily-one': dailyPromise,
  'retry-storm': retryStorm,
  'clean-run': cleanRun,
  'call-chain': callChain,
  'lambda-even': lambdaEven,
  'meeting-hour': meetingHour,
}

/** The answer to the article's own question, to one decimal. */
export function answerOf(id: PlayId, locale: PlayLocale): number {
  const { run, start } = FIGURES[id](locale)
  return Math.round(run(start).answer * 10) / 10
}
