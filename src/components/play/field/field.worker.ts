// Owns the canvas and the frame loop of the quiz's ground. The page only sends it messages.
import { easeHills, nextCount, pointsFor, type FieldMessage, type FieldMode, type FieldRequest, type Hill } from './field-state'
import type { FieldRenderer } from './field-renderer'
import { createWebGlField } from './field-webgl'
import { createWebGpuField } from './field-webgpu'

/** Full frame rate this long after anything happens, half of it later, and none once the reader has left it alone. */
const LIVELY_MS = 2_500
const RESTING_MS = 40_000
const NOWHERE = { x: 9, y: 9 }

let renderer: FieldRenderer | null = null
let hills: Hill[] = []
let target: readonly Hill[] = []
let pulse = { at: -100_000, x: 0.5, strength: 0 }
let pointer = NOWHERE
let dark = false
let still = false
let active = true
let sized = false
let count = 0
let frame = 0
let drawn = 0
let touched = 0
let slow = { total: 0, frames: 0 }
const waiting: FieldMessage[] = []

const paint = (now: number, delta: number) => {
  hills = still ? [...target] : easeHills(hills, target, delta)
  renderer?.draw({
    time: still ? 4 : now / 1000,
    delta,
    still,
    dark,
    count,
    hills,
    pulse: { age: still ? 100 : (now - pulse.at) / 1000, x: pulse.x, strength: pulse.strength },
    pointer: still ? NOWHERE : pointer,
  })
}

const loop = (now: number) => {
  frame = 0
  if (!renderer || !active || still || !sized) return
  const quiet = now - touched
  if (quiet > RESTING_MS) return
  frame = requestAnimationFrame(loop)
  const since = now - drawn
  if (quiet > LIVELY_MS && since < 30) return
  drawn = now
  paint(now, Math.min(since, 100) / 1000)
  // A device that cannot keep up gets fewer points, never a slower page.
  if (quiet <= LIVELY_MS && since < 200) {
    slow = { total: slow.total + since, frames: slow.frames + 1 }
    if (slow.frames === 45) {
      count = nextCount(count, slow.total / slow.frames)
      slow = { total: 0, frames: 0 }
    }
  }
}

const wake = () => {
  touched = performance.now()
  if (!renderer || !sized || !active) return
  if (still) paint(touched, 0)
  else if (!frame) {
    drawn = touched
    frame = requestAnimationFrame(loop)
  }
}

const apply = (message: FieldMessage) => {
  switch (message.type) {
    case 'resize':
      renderer?.resize(message.width, message.height, message.dpr)
      count = pointsFor(message.width)
      sized = message.width > 0 && message.height > 0
      break
    case 'theme':
      dark = message.dark
      break
    case 'still':
      still = message.still
      break
    case 'active':
      active = message.active
      break
    case 'hills':
      target = message.hills
      break
    case 'pulse':
      pulse = { at: performance.now(), x: message.x, strength: message.strength }
      break
    case 'pointer':
      pointer = { x: message.x, y: message.y }
      if (still) return // a still ground does not answer the pointer
      break
  }
  wake()
}

/** Without a renderer there is nothing left to do, so the worker ends itself and later messages go nowhere. */
const report = (mode: FieldMode) => {
  postMessage({ mode })
  if (mode === 'unavailable') close()
}

async function start(canvas: OffscreenCanvas) {
  const lost = () => {
    renderer = null
    report('unavailable')
  }
  renderer = await createWebGpuField(canvas, lost).catch(() => null)
  let mode: FieldMode = 'webgpu'
  if (!renderer) {
    renderer = createWebGlField(canvas)
    mode = renderer ? 'webgl2' : 'unavailable'
  }
  report(mode)
  waiting.splice(0).forEach(apply)
}

addEventListener('message', ({ data }: MessageEvent<FieldRequest>) => {
  if (data.type === 'init') {
    dark = data.dark
    still = data.still
    void start(data.canvas)
  } else if (renderer) apply(data)
  else waiting.push(data)
})
