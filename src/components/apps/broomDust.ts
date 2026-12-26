// The dust of the Broom demo: one grain on the canvas is 10 MB of a real disk.
// Grains rest as eight bronze-drum discs whose area follows their size. A pressed broom releases the ones the app
// would delete, and released grains gather into the freed number. Everything else springs back to its disc.
import type { BroomDemoItem } from '@/app/[locale]/(site)/apps/apps.data'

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

// Lacquer pigments, dark to bright: gold leaf, then cinnabar for "hands off" and eggshell for "your call".
const PIGMENTS = [
  '#7a5118', '#b07a28', '#e3ad45', '#ffe9b0',
  '#6e1d14', '#a92c1b', '#e04a2c', '#ff9d78',
  '#6f675a', '#a89d88', '#d9ceb7', '#fffaf0',
]
const SHADES = 4
const GOLD = 0
const CINNABAR = 4
const EGGSHELL = 8

const HOME = 0
const FLYING = 1
const FREED = 2

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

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
  const context = canvas.getContext('2d')
  if (!context) return null
  const ctx = context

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
  const state = new Uint8Array(n)
  const touched = new Uint8Array(n)
  const owner = new Uint8Array(n)
  discs.forEach((disc, d) => owner.fill(d, disc.from, disc.from + disc.count))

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

  /** Points that fill `text`, centred on (cx, cy). The type grows with the grain count, so its area stays honest too. */
  function spell(text: string, count: number, cx: number, cy: number, maxWidth: number, maxSize: number): number[] {
    const page = document.createElement('canvas')
    const pen = page.getContext('2d', { willReadFrequently: true })
    if (!pen) return []
    const family = getComputedStyle(floor).fontFamily
    const font = (px: number) => `800 ${px}px ${family}`
    pen.font = font(100)
    const widest = (maxWidth / pen.measureText(text).width) * 100
    const px = Math.max(26, Math.min(widest, maxSize, Math.sqrt(count) * grain * 1.75))
    pen.font = font(px)
    page.width = Math.ceil(pen.measureText(text).width) + 4
    page.height = Math.ceil(px * 1.1)
    pen.font = font(px)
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
        cx - page.width / 2 + (at % page.width) + Math.random(),
        cy - page.height / 2 + Math.floor(at / page.width) + Math.random()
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
    ctx.clearRect(0, 0, width, height)
    const lit = head.on ? 130 * 130 : 0
    for (let p = 0; p < PIGMENTS.length; p += 1) {
      ctx.fillStyle = PIGMENTS[p] as string
      for (let i = 0; i < n; i += 1) {
        let s = state[i] === HOME ? (shade[i] as number) : 2 + (i & 1)
        const base = pigment[i] as number
        // Skip most of the work: a grain only ever wears its own four shades.
        if (p < base || p >= base + SHADES) continue
        const gx = x[i] as number
        const gy = y[i] as number
        if (lit && s < 3 && (gx - head.x) ** 2 + (gy - head.y) ** 2 < lit) s += 1
        if (base + s !== p) continue
        const side = grain * (0.62 + s * 0.24)
        ctx.fillRect(gx - side / 2, gy - side / 2, side, side)
      }
    }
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
    const speed = Math.min(Math.hypot(sx, sy), 60)
    if (!head.on || speed < 0.4) return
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
      const push = (1 - Math.sqrt(d2) / reach) * (head.pressed ? 0.62 : 0.2) * ratio
      vx[i] = (vx[i] as number) + (sx * push + dx * 0.05) * (0.6 + Math.random() * 0.8)
      vy[i] = (vy[i] as number) + (sy * push + dy * 0.05) * (0.6 + Math.random() * 0.8)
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
    if (energy < n * 0.004 && !head.on) stop()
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

  function measure(): void {
    width = floor.clientWidth
    height = floor.clientHeight
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    grain = Math.max(1.25, Math.min(2.1, width / 560))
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
  const move = gsap && {
    x: gsap.quickTo(broom, 'x', { duration: 0.16, ease: 'power3.out' }),
    y: gsap.quickTo(broom, 'y', { duration: 0.16, ease: 'power3.out' }),
    lean: gsap.quickTo(broom.querySelector('svg'), 'rotation', { duration: 0.45, ease: 'power3.out' }),
    bend: gsap.quickTo(broom.querySelector('.broom-bristles'), 'skewX', { duration: 0.35, ease: 'power2.out' }),
  }
  // A quickTo resumes from its own last value, so after another tween has moved the broom it needs the real one.
  let carried = true
  let parking: gsap.core.Tween | null = null
  function hold(toX: number, toY: number): void {
    if (!gsap || !move) return
    const speed = Math.max(-40, Math.min(40, toX - head.x))
    if (!head.on) {
      head.px = toX
      head.py = toY
    }
    head.x = toX
    head.y = toY
    head.on = true
    if (carried) {
      move.x(toX, Number(gsap.getProperty(broom, 'x')))
      move.y(toY, Number(gsap.getProperty(broom, 'y')))
      carried = false
    } else {
      move.x(toX)
      move.y(toY)
    }
    move.lean(speed * 0.7)
    move.bend(speed * 0.9)
    start()
  }
  function rest(): void {
    head.on = false
    head.pressed = false
    head.only = -1
    if (!move) return
    move.lean(0)
    move.bend(0)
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
    carried = true
    parking = gsap.to(broom, {
      x: width * 0.93,
      y: height * (narrow() ? 1.05 : 0.94),
      autoAlpha: narrow() ? 0 : 1,
      delay: 0.35,
      duration: 0.7,
      ease: 'power3.inOut',
    })
  }

  let dragging = false
  const at = (event: PointerEvent): [number, number] => {
    const box = floor.getBoundingClientRect()
    return [event.clientX - box.left, event.clientY - box.top]
  }
  const onDown = (event: PointerEvent) => {
    if (event.button !== 0 || !opened) return
    stopStroke()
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
      gsap.set(broom, { x: width * 0.9, y: height * 0.92 })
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
      carried = true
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
        .to(broom, { x: disc.x - reach, y: disc.y - disc.r * 0.6, duration: 0.32, ease: 'power2.inOut' })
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
      floor.removeEventListener('pointerdown', onDown)
      floor.removeEventListener('pointermove', onMove)
      floor.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      gsap?.killTweensOf([broom, broom.querySelector('svg'), broom.querySelector('.broom-bristles')])
    },
  }
}
