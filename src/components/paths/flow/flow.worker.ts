// Owns one canvas of the reading paths: the grains on the map, or the currents behind the lists. The page only sends it messages.
import { createFramePace } from '@/components/webgl/frame-pace'
import { nextCount } from '@/components/play/field/field-state'
import { easeHave, easeStreams, grainsFor, holdStreams, type FlowMessage, type FlowRequest, type Stream } from './flow-state'
import { createFlowRenderer, type FlowRenderer } from './flow-webgl'

const REVEAL_SECONDS = 1.6
/** A still picture shows the streams on their way, with nothing left to appear. */
const STILL = { time: 4, reveal: 1 }

let renderer: FlowRenderer | null = null
let reader: Extract<FlowMessage, { type: 'reader' }> = { type: 'reader', ends: [], have: 1, row: -1 }
let lines = 0
let pointer: readonly [number, number] = [-999, -999]
let streams: Stream[] = []
let have = 1
let shown = 0
let dark = false
let still = false
let count = 0

const pace = createFramePace(
  (now, delta) => {
    streams = still ? holdStreams(lines, reader.row) : easeStreams(streams, lines, reader.row, delta)
    have = still ? reader.have : easeHave(have, reader.have, delta)
    shown = Math.min(1, shown + delta / REVEAL_SECONDS)
    renderer?.draw({
      delta: still ? 0 : Math.max(delta, 1e-3),
      dark,
      count,
      ends: reader.ends,
      have,
      pointer,
      streams,
      ...(still ? STILL : { time: now / 1000, reveal: 1 - (1 - shown) ** 3 }),
    })
  },
  // A device that cannot keep up gets fewer grains, never a slower page.
  (frameMs) => {
    count = nextCount(count, frameMs)
  },
)

function apply(message: FlowMessage) {
  switch (message.type) {
    case 'resize':
      lines = 'rows' in message.map ? message.map.rows.length : message.map.lines
      count = grainsFor(message.width)
      renderer?.resize(message.width, message.height, message.dpr, message.map)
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
    case 'pointer':
      pointer = [message.x, message.y]
      break
    case 'reader':
      reader = message
      break
  }
  pace.wake()
}

addEventListener('message', ({ data }: MessageEvent<FlowRequest>) => {
  if (data.type !== 'init') {
    apply(data)
    return
  }
  dark = data.dark
  still = data.still
  pace.set({ still })
  renderer = createFlowRenderer(data.canvas, data.scene)
  postMessage(Boolean(renderer))
  // Nothing left to do without one: later messages go nowhere.
  if (!renderer) close()
  // The page keeps its last picture out of the way of a lost GPU: it simply ends here.
  data.canvas.addEventListener('contextlost', () => {
    postMessage(false)
    close()
  })
})
