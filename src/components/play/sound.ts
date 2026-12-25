// The slider as a pitch: low at its left end, two octaves up at the right. The browser's audio thread plays it.

/** Same length as the number's roll and the dot's trip, so all three arrive together. */
const SLIDE_S = 1.1
const LOUD = 0.12

export const pitchOf = (share: number): number => 220 * 4 ** Math.min(1, Math.max(0, share))

let voice: { context: AudioContext; tone: OscillatorNode; level: GainNode } | undefined

/** Must be called from a click: a browser keeps a page silent until then. */
export function startSound(): boolean {
  if (typeof AudioContext === 'undefined') return false
  const context = new AudioContext()
  const tone = new OscillatorNode(context, { type: 'triangle', frequency: pitchOf(0.5) })
  const level = new GainNode(context, { gain: 0 })
  tone.connect(level).connect(context.destination)
  tone.start()
  voice = { context, tone, level }
  hum(0.5)
  return true
}

export function stopSound(): void {
  void voice?.context.close()
  voice = undefined
}

/** A short note while the slider moves; it fades by itself when the hand stops. */
export function hum(share: number): void {
  if (!voice) return
  const { context, tone, level } = voice
  const now = context.currentTime
  tone.frequency.cancelScheduledValues(now).setTargetAtTime(pitchOf(share), now, 0.015)
  level.gain.cancelScheduledValues(now).setTargetAtTime(LOUD, now, 0.01).setTargetAtTime(0, now + 0.09, 0.06)
}

/** From the guess to the answer. The longer the slide, the further off; a close guess ends on a bright octave. */
export function slide(from: number, to: number, near: boolean): void {
  if (!voice) return
  const { context, tone, level } = voice
  const now = context.currentTime
  const there = now + SLIDE_S
  tone.frequency
    .cancelScheduledValues(now)
    .setValueAtTime(pitchOf(from), now)
    .exponentialRampToValueAtTime(pitchOf(to), there)
  if (near) tone.frequency.setValueAtTime(pitchOf(to) * 2, there + 0.12)
  level.gain
    .cancelScheduledValues(now)
    .setTargetAtTime(LOUD, now, 0.02)
    .setTargetAtTime(0, there + (near ? 0.3 : 0.1), 0.12)
}
