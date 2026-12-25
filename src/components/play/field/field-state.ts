// What the field shows, eased over time. No DOM and no GPU here, so tests can load this file straight.

/** One rise in the ground: `x` runs 0 to 1 across the window, `height` below zero is a hollow. */
export interface Hill {
  x: number
  height: number
  width: number
}

export const MAX_HILLS = 12

export type FieldMessage =
  | { type: 'resize'; width: number; height: number; dpr: number }
  | { type: 'theme'; dark: boolean }
  | { type: 'still'; still: boolean }
  | { type: 'active'; active: boolean }
  | { type: 'hills'; hills: readonly Hill[] }
  /** A ring running out from one point of the ground. */
  | { type: 'pulse'; x: number; strength: number }
  | { type: 'pointer'; x: number; y: number }

export type FieldRequest = { type: 'init'; canvas: OffscreenCanvas; dark: boolean; still: boolean } | FieldMessage
export type FieldMode = 'webgpu' | 'webgl2' | 'unavailable'

/** Share of the way left after `seconds`: the same curve at 30 or 120 frames a second. */
const left = (seconds: number, rate: number) => Math.exp(-seconds * rate)

/** Moves every hill towards its target. A new hill grows in place, a removed one sinks in place. */
export function easeHills(now: readonly Hill[], target: readonly Hill[], seconds: number): Hill[] {
  const keep = left(seconds, 5)
  const eased = Array.from({ length: Math.max(now.length, target.length) }, (_, index) => {
    const to = target[index] ?? { ...now[index]!, height: 0 }
    const from = now[index] ?? { ...to, height: 0 }
    return {
      x: to.x + (from.x - to.x) * keep,
      height: to.height + (from.height - to.height) * keep,
      width: to.width + (from.width - to.width) * keep,
    }
  })
  return eased.filter((hill, index) => index < target.length || Math.abs(hill.height) > 0.004)
}

/** Points to draw: fewer on small screens, then halved while the device cannot keep up. */
export const pointsFor = (width: number): number => (width < 720 ? 14_000 : 44_000)

/** Above the 33 ms of a phone that saves battery at 30 frames a second: that one is not struggling. */
export const SLOW_FRAME_MS = 36
export const nextCount = (count: number, averageFrameMs: number): number =>
  averageFrameMs > SLOW_FRAME_MS && count > 6_000 ? Math.round(count / 2) : count
