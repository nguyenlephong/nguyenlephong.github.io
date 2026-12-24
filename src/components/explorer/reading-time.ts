/** How long a reader has: up to 5 minutes, up to 10, or more. */
export const READING_TIMES = ['5', '10', 'more'] as const
export type ReadingTime = (typeof READING_TIMES)[number]

export const toReadingTime = (value: string | null): ReadingTime | null =>
  READING_TIMES.find((time) => time === value) ?? null

export function fitsReadingTime(minutes: number, time: ReadingTime): boolean {
  if (time === '5') return minutes <= 5
  return time === '10' ? minutes > 5 && minutes <= 10 : minutes > 10
}
