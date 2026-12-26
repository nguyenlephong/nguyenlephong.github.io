// The dust of the Broom demo: one grain on the canvas is 10 MB of a real disk.
// Grains rest as eight bronze-drum discs whose area follows their size. A pressed broom releases the ones the app
// would delete, and released grains gather into the freed number. Everything else springs back to its disc.
import type { BroomDemoItem } from '@/app/[locale]/(site)/apps/apps.data'
import { CINNABAR, createPainter, EGGSHELL, GOLD } from './broomPaint'

type Gsap = typeof import('gsap').gsap

export const GRAINS_PER_GB = 100

interface DustOptions {
  floor: HTMLElement
  canvas: HTMLCanvasElement
  broom: HTMLElement
  items: BroomDemoItem[]
  /** Null draws every state at once, for reduced motion or when GSAP did not load. */
  gsap: Gsap | null
  size: (gb: number) => string
  onFreed: (gb: number) => void
  onTry: (item: BroomDemoItem) => void
}

export interface Dust {
  /** The opening: the whole disk as one number, which then falls into its discs. */
  open: () => void
  sweep: (id: string, onDone?: () => void) => void
  reset: () => void
  setVisible: (visible: boolean) => void
  kill: () => void
}

const HOME = 0
const FLYING = 1
const FREED = 2

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

const STRANDS = Array.from({ length: 23 }, (_, i) => (i - 11) / 11)

/**
 * The bristles as three paths, one per straw colour. `bend` moves the tips sideways while the roots stay inside the
 * binding, so the head cannot come off the handle however fast the broom swings.
 */
export const bristles = (bend: number): string[] =>
  [0, 1, 2].map((tone) =>
    STRANDS.map((t, i) => {
      if (i % 3 !== tone) return ''
      const tipX = 80 + t * 62 + bend
      const tipY = 250 - t * t * 20 - tone * 5 - Math.abs(bend) * 0.12
      return `M${80 + t * 13} 138Q${(80 + t * 34 + bend * 0.25).toFixed(1)} 190 ${tipX.toFixed(1)} ${tipY.toFixed(1)}`
    }).join('')
  )

/** Shade of a grain on a Dong Son drum face: a rayed star in the middle, then plain and sawtooth rings. */
function drumShade(rho: number, theta: number): number {
  if (rho < 0.36) return rho < 0.13 + 0.23 * Math.abs(Math.cos(theta * 7)) ** 3 ? 3 : 0
  if (rho < 0.42) return 2
  if (rho < 0.6) return ((theta * 24) / Math.PI + (rho - 0.42) * 11) % 2 < 1 ? 2 : 0
  if (rho < 0.66) return 3
  if (rho < 0.84) return Math.cos(theta * 36) * Math.sin(((rho - 0.66) / 0.18) * Math.PI) > 0.25 ? 3 : 1
  return rho < 0.9 ? 0 : 2
}

export function createDust({ floor, canvas, broom, items, gsap, size, onFreed, onTry }: DustOptions): Dust | null {
  const discs = items.map((item) => ({ item, x: 0, y: 0, r: 0, from: 0, count: Math.round(item.gb * GRAINS_PER_GB) }))
  let n = 0
  for (const disc of discs) {
    disc.from = n
    n += disc.count
  }
  const x = new Float32Array(n)
  const y = new Float32Array(n)
  const vx = new Float32Array(n)
  const vy = new Float32Array(n)
  const tx = new Float32Array(n)
  const ty = new Float32Array(n)
  const wait = new Float32Array(n)
  const shade = new Uint8Array(n)
  const pigment = new Uint8Array(n)
  const look = new Uint8Array(n)
  const state = new Uint8Array(n)
  const touched = new Uint8Array(n)
  const owner = new Uint8Array(n)
  discs.forEach((disc, d) => owner.fill(d, disc.from, disc.from + disc.count))

  const painter = createPainter(canvas, { x, y, look }, () => draw())
  if (!painter) return null

  let width = 0
  let height = 0
  let grain = 1.8
  let freed = 0
  let opened = false
  let visible = true
  let running = false
  const tried = new Set<string>()
  // The broom head: where it is, how fast it moves, and whether it is sweeping or only stirring the air.
  // `only` is the one disc a scripted stroke may take from; a hand-held broom (-1) takes from any.
  const head = { x: -999, y: -999, px: -999, py: -999, on: false, pressed: false, only: -1 }

  const page = document.createElement('canvas')
  const pen = page.getContext('2d', { willReadFrequently: true })
  const family = getComputedStyle(floor).fontFamily
  /** Points that fill `text`, centred on (cx, cy). The type grows with the grain count, so its area stays honest too. */
  function spell(text: string, count: number, cx: number, cy: number, maxWidth: number, maxSize: number): number[] {
    if (!pen) return []
    // Always read at 100px and scaled after, so a big screen costs no more than a small one.
    const font = `800 100px ${family}`
    pen.font = font
    const wide = pen.measureText(text).width
    const scale = Math.max(26, Math.min((maxWidth / wide) * 100, maxSize, Math.sqrt(count) * grain * 1.75)) / 100
    page.width = Math.ceil(wide) + 4
    page.height = 110
    pen.font = font
    pen.textBaseline = 'middle'
    pen.fillText(text, 2, page.height / 2)
    const ink = pen.getImageData(0, 0, page.width, page.height).data
    const inside: number[] = []
    for (let i = 3; i < ink.length; i += 4) if ((ink[i] as number) > 128) inside.push((i - 3) / 4)
    const points: number[] = []
    if (inside.length === 0) return points
    for (let i = 0; i < count; i += 1) {
      const at = inside[Math.floor(((i + Math.random()) / count) * inside.length)] ?? 0
      points.push(
        cx + ((at % page.width) + Math.random() - page.width / 2) * scale,
        cy + (Math.floor(at / page.width) + Math.random() - page.height / 2) * scale
      )
    }
    return points
  }

  const narrow = (): boolean => height > width

  function aimHome(): void {
    for (const disc of discs) {
      for (let k = 0; k < disc.count; k += 1) {
        const i = disc.from + k
        const rho = Math.sqrt((k + 0.5) / disc.count)
        const theta = k * GOLDEN_ANGLE
        shade[i] = drumShade(rho, theta % (Math.PI * 2))
        if (state[i] !== HOME) continue
        tx[i] = disc.x + Math.cos(theta) * rho * disc.r
        ty[i] = disc.y + Math.sin(theta) * rho * disc.r
      }
    }
  }

  function aimFreed(): void {
    if (freed === 0) return
    const zone = height * (narrow() ? 0.2 : 0.29)
    const points = spell(size(freed / GRAINS_PER_GB), freed, width / 2, height - zone / 2, width * 0.94, zone * 0.95)
    // Spread the owners over the word, or each disc would fill its own letters.
    const step = 7919
    let k = 0
    for (let i = 0; i < n; i += 1) {
      if (state[i] === HOME) continue
      const at = ((k * step) % freed) * 2
      tx[i] = points[at] ?? width / 2
      ty[i] = points[at + 1] ?? height
      k += 1
    }
  }

  function settle(): void {
    x.set(tx)
    y.set(ty)
    vx.fill(0)
    vy.fill(0)
    wait.fill(0)
    for (let i = 0; i < n; i += 1) if (state[i] === FLYING) state[i] = FREED
  }

  function draw(): void {
    for (let i = 0; i < n; i += 1) {
      look[i] = (pigment[i] as number) + (state[i] === HOME ? (shade[i] as number) : 2 + (i & 1))
    }
    painter?.draw(head)
  }

  function report(item: BroomDemoItem): void {
    if (tried.has(item.id)) return
    tried.add(item.id)
    onTry(item)
  }

  function release(i: number, kickX: number, kickY: number): void {
    if (state[i] !== HOME) return
    state[i] = FLYING
    freed += 1
    vx[i] = kickX
    vy[i] = kickY
    wait[i] = 22 + Math.random() * 38
  }

  /** How many grains of a disc deleting it really gives back. The outer rings go first. */
  const loose = (d: number): number => Math.round((discs[d] as (typeof discs)[number]).item.frees * GRAINS_PER_GB)
  const isLoose = (i: number): boolean => {
    const d = owner[i] as number
    const disc = discs[d] as (typeof discs)[number]
    return i - disc.from >= disc.count - loose(d)
  }

  function flush(d: number): void {
    const disc = discs[d] as (typeof discs)[number]
    const colour = disc.item.verdict === 'refuse' ? CINNABAR : disc.item.verdict === 'ask' ? EGGSHELL : GOLD
    pigment.fill(colour, disc.from, disc.from + disc.count)
  }

  /** Everything the broom missed on a disc it has clearly swept. */
  function finish(d: number): void {
    const disc = discs[d] as (typeof discs)[number]
    flush(d)
    for (let i = disc.from + disc.count - loose(d); i < disc.from + disc.count; i += 1) {
      release(i, (Math.random() - 0.3) * 9, -Math.random() * 9)
    }
    report(disc.item)
  }

  function brush(ratio: number): void {
    const reach = Math.max(30, width * 0.052)
    const sx = head.x - head.px
    const sy = head.y - head.py
    if (!head.on || Math.hypot(sx, sy) < 0.4) return
    const hits = new Uint16Array(discs.length)
    const length2 = sx * sx + sy * sy
    for (let i = 0; i < n; i += 1) {
      if (state[i] === FREED && !head.pressed) continue
      // Distance to the whole stroke since the last frame, so a fast flick leaves no gaps.
      const gx = (x[i] as number) - head.px
      const gy = (y[i] as number) - head.py
      const along = Math.max(0, Math.min(1, (gx * sx + gy * sy) / length2))
      const dx = gx - sx * along
      const dy = gy - sy * along
      const d2 = dx * dx + dy * dy
      if (d2 > reach * reach) continue
      const push = (1 - Math.sqrt(d2) / reach) * (head.pressed ? 0.62 : 0.2)
      vx[i] = (vx[i] as number) + (sx * push + dx * 0.05 * ratio) * (0.6 + Math.random() * 0.8)
      vy[i] = (vy[i] as number) + (sy * push + dy * 0.05 * ratio) * (0.6 + Math.random() * 0.8)
      if (!head.pressed || state[i] !== HOME) continue
      const d = owner[i] as number
      if (head.only >= 0 && d !== head.only) continue
      touched[i] = 1
      hits[d] = (hits[d] as number) + 1
      if (isLoose(i)) release(i, vx[i] as number, (vy[i] as number) - Math.random() * 3)
    }
    if (!head.pressed) return
    discs.forEach((disc, d) => {
      if (!hits[d]) return
      let seen = 0
      for (let i = disc.from; i < disc.from + disc.count; i += 1) seen += touched[i] as number
      if (seen < disc.count * 0.4) return
      if (loose(d) > 0) finish(d)
      else {
        flush(d)
        report(disc.item)
      }
    })
  }

  let counted = -1
  let aimedAt = 0
  let spelled = 0
  function frame(_time: number, delta: number): void {
    const ratio = Math.min(delta / 16.7, 2)
    brush(ratio)
    const swaying = sway(ratio)
    head.px = head.x
    head.py = head.y
    if (freed !== counted) {
      counted = freed
      onFreed(freed / GRAINS_PER_GB)
    }
    // Rewrite the number a few times a second at most: it grows while the broom is still moving.
    spelled -= ratio
    if (freed > 0 && spelled <= 0 && aimedAt !== freed) {
      aimFreed()
      aimedAt = freed
      spelled = 14
    }
    let energy = 0
    const drag = 0.86 ** ratio
    const drift = 0.965 ** ratio
    for (let i = 0; i < n; i += 1) {
      const waiting = (wait[i] as number) > 0
      if (waiting) wait[i] = (wait[i] as number) - ratio
      if (state[i] === FLYING) {
        if (waiting) {
          // A slow curl, so the cloud rolls like dust in a sunbeam.
          const gx = x[i] as number
          const gy = y[i] as number
          vx[i] = ((vx[i] as number) + Math.sin(gy * 0.021 + i) * 0.16 * ratio) * drift
          vy[i] = ((vy[i] as number) + (Math.cos(gx * 0.019 + i) * 0.16 - 0.05) * ratio) * drift
        } else state[i] = FREED
      }
      if (state[i] !== FLYING && !waiting) {
        const pull = (state[i] === FREED ? 0.016 : 0.03) * ratio
        vx[i] = ((vx[i] as number) + ((tx[i] as number) - (x[i] as number)) * pull) * drag
        vy[i] = ((vy[i] as number) + ((ty[i] as number) - (y[i] as number)) * pull) * drag
      }
      x[i] = (x[i] as number) + (vx[i] as number) * ratio
      y[i] = (y[i] as number) + (vy[i] as number) * ratio
      energy += waiting ? 1 : Math.abs(vx[i] as number) + Math.abs(vy[i] as number)
    }
    draw()
    if (energy < n * 0.004 && !swaying) stop()
  }
  function start(): void {
    // Until the opening, the grains hold the total still.
    if (!gsap || running || !visible || !opened) return
    running = true
    gsap.ticker.add(frame)
  }
  function stop(): void {
    if (!gsap || !running) return
    running = false
    gsap.ticker.remove(frame)
  }

  // Where the tray is on the page. Asking on every pointer move would make the browser lay out again.
  let corner: [number, number] = [0, 0]
  function locate(): void {
    const box = floor.getBoundingClientRect()
    corner = [box.left + window.scrollX, box.top + window.scrollY]
  }

  function measure(): void {
    locate()
    width = floor.clientWidth
    height = floor.clientHeight
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    grain = Math.max(1.25, Math.min(2.1, width / 560))
    painter?.resize(width, height, grain)
    for (const disc of discs) {
      const box = floor.querySelector<HTMLElement>(`[data-item="${disc.item.id}"]`)
      if (!box) continue
      disc.r = box.offsetWidth / 2
      disc.x = box.offsetLeft + disc.r
      disc.y = box.offsetTop + disc.r
    }
    aimHome()
    aimFreed()
  }

  /** The disk before anyone looks inside it: every grain in one number. */
  function showTotal(): void {
    const points = spell(size(n / GRAINS_PER_GB), n, width / 2, height * 0.45, width * 0.96, height * 0.6)
    for (let i = 0; i < n; i += 1) {
      const at = ((i * 7919) % n) * 2
      x[i] = points[at] ?? 0
      y[i] = points[at + 1] ?? 0
    }
  }

  // --- the broom itself ---
  const handle = broom.querySelector('svg')
  const straws = broom.querySelectorAll('.broom-bristles path')
  const tool = { x: 0, y: 0, lean: 0, bend: 0, whip: 0 }
  // 0 when the hand reaches for the broom, 1 a moment later. From then on it sits exactly under the pointer.
  let grip = 1
  let parking: gsap.core.Timeline | null = null

  function place(): void {
    broom.style.transform = `translate3d(${tool.x}px, ${tool.y}px, 0)`
  }

  /** One frame of the broom: follow the hand, lean into the stroke, let the straw trail. True while it still moves. */
  function sway(ratio: number): boolean {
    if (head.on) {
      grip = Math.min(1, grip + 0.1 * ratio)
      tool.x += (head.x - tool.x) * grip
      tool.y += (head.y - tool.y) * grip
      place()
    }
    const speed = head.on ? Math.max(-40, Math.min(40, (head.x - head.px) / ratio)) : 0
    tool.lean += (speed * 0.6 - tool.lean) * Math.min(1, 0.14 * ratio)
    tool.whip = (tool.whip + (-speed * 1.1 - tool.bend) * 0.12 * ratio) * 0.78 ** ratio
    tool.bend += tool.whip * ratio
    if (handle) handle.style.transform = `rotate(${tool.lean.toFixed(2)}deg)`
    bristles(tool.bend).forEach((d, tone) => straws[tone]?.setAttribute('d', d))
    const still = Math.abs(tool.lean) + Math.abs(tool.bend) + Math.abs(tool.whip) < 0.1
    return !still || speed !== 0 || (head.on && grip < 1)
  }

  function hold(toX: number, toY: number): void {
    if (!head.on) {
      head.px = toX
      head.py = toY
      grip = 0
      parking?.kill()
      gsap?.set(broom, { autoAlpha: 1 })
    }
    head.x = toX
    head.y = toY
    head.on = true
    start()
  }
  function rest(): void {
    head.on = false
    head.pressed = false
    head.only = -1
    // Let the light go out and the straw come to rest.
    start()
  }

  let stroke: gsap.core.Timeline | null = null
  function stopStroke(): void {
    stroke?.kill()
    stroke = null
    parking?.kill()
    parking = null
    gsap?.set(broom, { autoAlpha: 1 })
    rest()
  }

  // Back to its corner. A phone has no free corner once the number is there, so the broom leaves the tray.
  function park(): void {
    if (!gsap) return
    parking = gsap
      .timeline({ delay: 0.35, defaults: { duration: 0.7, ease: 'power3.inOut' } })
      .to(tool, { x: width * 0.93, y: height * (narrow() ? 1.05 : 0.94), onUpdate: place })
      .to(broom, { autoAlpha: narrow() ? 0 : 1 }, 0)
  }

  let dragging = false
  const at = (event: PointerEvent): [number, number] => [event.pageX - corner[0], event.pageY - corner[1]]
  const onDown = (event: PointerEvent) => {
    if (event.button !== 0 || !opened) return
    stopStroke()
    locate()
    dragging = true
    hold(...at(event))
    head.pressed = true
  }
  const onMove = (event: PointerEvent) => {
    if (!opened || stroke || (event.pointerType !== 'mouse' && !dragging)) return
    hold(...at(event))
    head.pressed = dragging
  }
  const onUp = () => {
    dragging = false
    head.pressed = false
  }
  const onLeave = () => {
    dragging = false
    if (!stroke) rest()
  }

  const resize = new ResizeObserver(() => {
    if (floor.clientWidth === width && floor.clientHeight === height) return
    measure()
    if (gsap && !opened) showTotal()
    else settle()
    draw()
  })

  // CSS shows the labels and the broom from here on.
  const markOpen = () => {
    opened = true
    floor.dataset['open'] = gsap ? 'dust' : 'still'
  }

  const begin = () => {
    measure()
    if (gsap) {
      showTotal()
      tool.x = width * 0.93
      tool.y = height * 0.94
      place()
      floor.addEventListener('pointerenter', locate)
      floor.addEventListener('pointerdown', onDown)
      floor.addEventListener('pointermove', onMove)
      floor.addEventListener('pointerleave', onLeave)
      window.addEventListener('pointerup', onUp)
      window.addEventListener('pointercancel', onUp)
    } else {
      markOpen()
      settle()
    }
    draw()
    resize.observe(floor)
  }
  begin()

  const fall = () => {
    markOpen()
    // Disc by disc, the biggest first, and each from its rim inwards.
    discs.forEach((disc, d) => {
      for (let i = disc.from; i < disc.from + disc.count; i += 1) wait[i] = d * 5 + Math.random() * 26
    })
    start()
  }

  return {
    open: () => {
      if (!opened) fall()
    },
    sweep: (id, onDone) => {
      const d = discs.findIndex((disc) => disc.item.id === id)
      const disc = discs[d]
      if (!disc) return
      markOpen()
      if (!gsap) {
        finish(d)
        aimFreed()
        settle()
        draw()
        onFreed(freed / GRAINS_PER_GB)
        onDone?.()
        return
      }
      stopStroke()
      const reach = disc.r + 26
      const path = { t: 0 }
      stroke = gsap.timeline({
        onComplete: () => {
          finish(d)
          stopStroke()
          park()
          start()
          onDone?.()
        },
      })
      // Lift the broom over, then three strokes down the disc.
      stroke
        .to(tool, { x: disc.x - reach, y: disc.y - disc.r * 0.7, duration: 0.32, ease: 'power2.inOut', onUpdate: place })
        .to(path, {
          t: 1,
          duration: 0.5 + disc.r / 260,
          ease: 'sine.inOut',
          onStart: () => {
            head.on = false
          },
          onUpdate: () => {
            hold(
              disc.x - Math.cos(path.t * Math.PI * 3) * reach,
              disc.y + (path.t * 2 - 1) * disc.r * 0.7
            )
            grip = 1
            head.pressed = true
            head.only = d
          },
        })
    },
    reset: () => {
      stopStroke()
      tried.clear()
      freed = 0
      aimedAt = 0
      state.fill(HOME)
      touched.fill(0)
      pigment.fill(GOLD)
      aimHome()
      if (gsap) {
        for (let i = 0; i < n; i += 1) wait[i] = Math.random() * 12
        start()
      } else {
        settle()
        draw()
      }
      onFreed(0)
    },
    setVisible: (next) => {
      visible = next
      if (next) start()
      else stop()
    },
    kill: () => {
      stopStroke()
      stop()
      resize.disconnect()
      painter.dispose()
      floor.removeEventListener('pointerenter', locate)
      floor.removeEventListener('pointerdown', onDown)
      floor.removeEventListener('pointermove', onMove)
      floor.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      gsap?.killTweensOf([broom, tool])
    },
  }
}
