// The frame loop of a worker that owns a canvas: it draws when there is something to see and sleeps otherwise.

/** Full frame rate this long after anything happens, half of it later, and none once the reader has left it alone. */
const LIVELY_MS = 2_500
const RESTING_MS = 40_000
const SAMPLE = 45

export interface FramePace {
  /** Something changed: draw it, and keep moving for a while. */
  wake: () => void
  set: (change: { still?: boolean; active?: boolean; ready?: boolean }) => void
}

/** `paint` gets the seconds since the last frame, zero for a still picture. `onAverage` gets the frame time of a busy second. */
export function createFramePace(
  paint: (now: number, delta: number) => void,
  onAverage: (frameMs: number) => void,
): FramePace {
  const now = { still: false, active: true, ready: false }
  let frame = 0
  let drawn = 0
  let touched = 0
  let busy = { total: 0, frames: 0 }

  const loop = (time: number) => {
    frame = 0
    if (!now.ready || !now.active || now.still) return
    const quiet = time - touched
    if (quiet > RESTING_MS) return
    frame = requestAnimationFrame(loop)
    const since = time - drawn
    if (quiet > LIVELY_MS && since < 30) return
    drawn = time
    paint(time, Math.min(since, 100) / 1000)
    if (quiet > LIVELY_MS || since >= 200) return
    busy = { total: busy.total + since, frames: busy.frames + 1 }
    if (busy.frames < SAMPLE) return
    onAverage(busy.total / busy.frames)
    busy = { total: 0, frames: 0 }
  }

  return {
    wake() {
      touched = performance.now()
      if (!now.ready || !now.active) return
      if (now.still) paint(touched, 0)
      else if (!frame) {
        drawn = touched
        frame = requestAnimationFrame(loop)
      }
    },
    set: (change) => void Object.assign(now, change),
  }
}
