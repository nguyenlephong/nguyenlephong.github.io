import { ratioFor, spreadFood, type FlowMap, type FlowMessage, type FlowRequest, type FlowScene, type Quiet, type River } from './flow-state'

const numberIn = (element: HTMLElement, name: string) => Number(element.style.getPropertyValue(name))

/** Reads the drawn map. Only called while the browser reports a new size, when these reads cost no extra layout. */
function readMap(canvas: HTMLElement, list: HTMLElement): FlowMap | undefined {
  const lines = [...list.children] as HTMLElement[]
  const first = lines[0]
  const branch = first?.querySelector<SVGElement>('.paths__branch--wide')
  const stops = first?.querySelectorAll<HTMLElement>('.paths__rail i')
  const [zero, last] = [stops?.[0], stops?.[stops.length - 1]]
  if (!first || !branch || !zero || !last || zero === last) return undefined
  const tall = getComputedStyle(branch).display === 'none'
  const [left, top] = [canvas.offsetLeft, canvas.offsetTop]
  const rail = first.offsetLeft - left
  // The list is as far in as a branch is wide, and the branches start at its edge.
  const width = first.offsetLeft - list.offsetLeft
  const height = first.offsetHeight
  const origin = first.offsetTop - top
  const rows = lines.map((line) => line.offsetTop - top + line.offsetHeight * 0.8)
  const start = tall ? ([rail - width * 0.9, origin - height * 0.1] as const) : ([rail - width, origin + (height * lines.length) / 2] as const)
  const corner = canvas.getBoundingClientRect()
  const words = canvas.closest('header')?.querySelectorAll('h1, p, label, li > a, .paths__length, .paths__subject') ?? []
  const quiet = Array.from(words, (word): Quiet => {
    const box = word.getBoundingClientRect()
    return [box.left - corner.left, box.top - corner.top, box.width, box.height]
  })
  const meals = lines.flatMap((line, row) =>
    Array.from(line.querySelectorAll<HTMLElement>('.paths__rail i'), (stop) =>
      [rail + stop.offsetLeft + stop.offsetWidth / 2, rows[row]!, row] as const),
  )
  return {
    start,
    tall,
    rail,
    zero: rail + zero.offsetLeft + zero.offsetWidth / 2,
    scale: (last.offsetLeft - zero.offsetLeft) / numberIn(last, '--at'),
    rows,
    food: [...meals, ...spreadFood(Number(canvas.dataset['articles']) - meals.length, canvas.offsetWidth, canvas.offsetHeight, quiet)],
    quiet,
  }
}

/** Hands the canvas to its worker, then only reports what the page alone can see. No frame of it runs here. */
function connect(canvas: HTMLCanvasElement, scene: FlowScene) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const night = window.matchMedia('(prefers-color-scheme: dark)')
  const root = document.documentElement
  const isDark = () => (root.dataset['theme'] ? root.dataset['theme'] === 'dark' : night.matches)

  const worker = new Worker(new URL('./flow.worker', import.meta.url), { name: `paths-${scene}` })
  worker.addEventListener('message', ({ data }: MessageEvent<boolean>) => canvas.toggleAttribute('data-on', data))
  const offscreen = canvas.transferControlToOffscreen()
  const init: FlowRequest = { type: 'init', scene, canvas: offscreen, dark: isDark(), still: motion.matches }
  worker.postMessage(init, [offscreen])
  const post = (message: FlowMessage) => worker.postMessage(message)

  const stop = new AbortController()
  const { signal } = stop
  const postTheme = () => post({ type: 'theme', dark: isDark() })
  const theme = new MutationObserver(postTheme)
  theme.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
  let near = true
  const postActive = () => post({ type: 'active', active: near && !document.hidden })
  const view = new IntersectionObserver((entries) => {
    near = entries.at(-1)?.isIntersecting ?? true
    postActive()
  })
  view.observe(canvas)
  night.addEventListener('change', postTheme, { signal })
  motion.addEventListener('change', () => post({ type: 'still', still: motion.matches }), { signal })
  document.addEventListener('visibilitychange', postActive, { signal })

  return {
    post,
    signal,
    resize(map: FlowMap | River | undefined) {
      const { offsetWidth: width, offsetHeight: height } = canvas
      if (map) post({ type: 'resize', width, height, dpr: ratioFor(width, height, window.devicePixelRatio || 1), map })
    },
    close(...observers: { disconnect: () => void }[]) {
      stop.abort()
      for (const observer of [theme, view, ...observers]) observer.disconnect()
      worker.terminate() // and the GPU context with it
    },
  }
}

export function mountFlow(canvas: HTMLCanvasElement): () => void {
  const nav = canvas.closest('nav')
  const list = nav?.querySelector('ul')
  if (!nav || !list) return () => undefined
  const { post, signal, resize, close } = connect(canvas, 'map')

  let row = -1
  const postReader = () =>
    post({
      type: 'reader',
      ends: Array.from(list.children, (line) => numberIn(line as HTMLElement, '--end')),
      have: nav.hasAttribute('data-have') ? numberIn(nav, '--have') : 1,
      row,
    })
  const pick = (target: EventTarget | null) => {
    const line = target instanceof Element ? target.closest('li') : null
    const next = line ? [...list.children].indexOf(line) : -1
    if (next === row) return
    row = next
    postReader()
  }

  // Where the canvas lies on the page, so following the pointer reads no layout.
  let corner = { x: 0, y: 0 }
  const measure = () => {
    const { left, top } = canvas.getBoundingClientRect()
    corner = { x: left + window.scrollX, y: top + window.scrollY }
    resize(readMap(canvas, list))
  }
  const sizes = new ResizeObserver(measure)
  sizes.observe(canvas)
  sizes.observe(list)
  // The slider and the reader's own path write what they know into style attributes.
  const words = new MutationObserver(postReader)
  words.observe(nav, { attributes: true, attributeFilter: ['data-have', 'style'], subtree: true })
  // The last line is the reader's own: its stops and its words come and go without a new size.
  const own = new MutationObserver(measure)
  if (list.lastElementChild) own.observe(list.lastElementChild, { childList: true, subtree: true })
  list.addEventListener('pointerover', ({ target }) => pick(target), { signal, passive: true })
  list.addEventListener('pointerleave', () => pick(null), { signal, passive: true })
  list.addEventListener('focusin', ({ target }) => pick(target), { signal })
  list.addEventListener('focusout', ({ relatedTarget }) => pick(relatedTarget), { signal })
  const ground = canvas.closest('header') ?? nav
  ground.addEventListener(
    'pointermove',
    ({ pageX, pageY, pointerType }) => {
      if (pointerType === 'mouse') post({ type: 'pointer', x: pageX - corner.x, y: pageY - corner.y })
    },
    { signal, passive: true },
  )
  ground.addEventListener('pointerleave', () => post({ type: 'pointer', x: -999, y: -999 }), { signal, passive: true })
  postReader()
  return () => close(sizes, words, own)
}

/** The currents behind the lists: the one of the section being read is lit. */
export function mountRiver(canvas: HTMLCanvasElement): () => void {
  const lists = canvas.closest<HTMLElement>('.paths__lines')
  if (!lists) return () => undefined
  const sections = [...lists.querySelectorAll('.paths__path')]
  const { post, resize, close } = connect(canvas, 'river')

  const sizes = new ResizeObserver(() => {
    const left = -canvas.offsetLeft
    resize({ left, right: left + lists.offsetWidth, lines: sections.length })
  })
  sizes.observe(canvas)
  // A line across the upper third of the screen: the section on it is the one being read.
  const reading = new IntersectionObserver(
    (entries) => {
      const now = entries.find(({ isIntersecting }) => isIntersecting)
      if (now) post({ type: 'reader', ends: [], have: 1, row: sections.indexOf(now.target) })
    },
    { rootMargin: '-30% 0px -69% 0px' },
  )
  for (const section of sections) reading.observe(section)
  return () => close(sizes, reading)
}
