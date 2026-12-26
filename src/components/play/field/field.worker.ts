// Owns the canvas and the frame loop of the quiz's ground. The page only sends it messages.
import { createFramePace } from '@/components/webgl/frame-pace'
import { easeHills, nextCount, pointsFor, type FieldMessage, type FieldMode, type FieldRequest, type Hill } from './field-state'
import type { FieldRenderer } from './field-renderer'
import { createWebGlField } from './field-webgl'
import { createWebGpuField } from './field-webgpu'

const NOWHERE = { x: 9, y: 9 }

let renderer: FieldRenderer | null = null
let hills: Hill[] = []
let target: readonly Hill[] = []
let pulse = { at: -100_000, x: 0.5, strength: 0 }
let pointer = NOWHERE
let dark = false
let still = false
let count = 0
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

// A device that cannot keep up gets fewer points, never a slower page.
const pace = createFramePace(paint, (frameMs) => {
  count = nextCount(count, frameMs)
})

const apply = (message: FieldMessage) => {
  switch (message.type) {
    case 'resize':
      renderer?.resize(message.width, message.height, message.dpr)
      count = pointsFor(message.width)
      pace.set({ ready: message.width > 0 && message.height > 0 })
      break
    case 'theme':
      dark = message.dark
      break
    case 'still':
      still = message.still
      pace.set({ still })
      break
    case 'active':
      pace.set({ active: message.active })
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
  pace.wake()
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
    pace.set({ still })
    void start(data.canvas)
  } else if (renderer) apply(data)
  else waiting.push(data)
})
