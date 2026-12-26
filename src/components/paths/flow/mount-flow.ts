import type { FlowMap, FlowMessage, FlowRequest } from './flow-state'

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
  return {
    start: tall ? [rail - width * 0.9, origin - height * 0.1] : [rail - width, origin + (height * lines.length) / 2],
    tall,
    rail,
    zero: rail + zero.offsetLeft + zero.offsetWidth / 2,
    scale: (last.offsetLeft - zero.offsetLeft) / numberIn(last, '--at'),
    rows: lines.map((line) => line.offsetTop - top + line.offsetHeight * 0.8),
  }
}

/** Hands the canvas to its worker, then only reports what the page alone can see. No frame of it runs here. */
export function mountFlow(canvas: HTMLCanvasElement): () => void {
  const nav = canvas.closest('nav')
  const list = nav?.querySelector('ul')
  if (!nav || !list) return () => undefined
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const night = window.matchMedia('(prefers-color-scheme: dark)')
  const root = document.documentElement
  const isDark = () => (root.dataset['theme'] ? root.dataset['theme'] === 'dark' : night.matches)

  const worker = new Worker(new URL('./flow.worker', import.meta.url), { name: 'paths-flow' })
  worker.addEventListener('message', ({ data }: MessageEvent<boolean>) => canvas.toggleAttribute('data-on', data))
  const offscreen = canvas.transferControlToOffscreen()
  const init: FlowRequest = { type: 'init', canvas: offscreen, dark: isDark(), still: motion.matches }
  worker.postMessage(init, [offscreen])
  const post = (message: FlowMessage) => worker.postMessage(message)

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

  const stop = new AbortController()
  const { signal } = stop
  const sizes = new ResizeObserver(() => {
    const map = readMap(canvas, list)
    const { offsetWidth: width, offsetHeight: height } = canvas
    if (map) post({ type: 'resize', width, height, dpr: Math.min(window.devicePixelRatio || 1, 1.5), map })
  })
  sizes.observe(canvas)
  sizes.observe(list)
  // The slider and the reader's own path write what they know into style attributes.
  const words = new MutationObserver(postReader)
  words.observe(nav, { attributes: true, attributeFilter: ['data-have', 'style'], subtree: true })
  const theme = new MutationObserver(() => post({ type: 'theme', dark: isDark() }))
  theme.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
  let near = true
  const postActive = () => post({ type: 'active', active: near && !document.hidden })
  const view = new IntersectionObserver(([entry]) => {
    near = entry?.isIntersecting ?? true
    postActive()
  })
  view.observe(canvas)

  night.addEventListener('change', () => post({ type: 'theme', dark: isDark() }), { signal })
  motion.addEventListener('change', () => post({ type: 'still', still: motion.matches }), { signal })
  document.addEventListener('visibilitychange', postActive, { signal })
  list.addEventListener('pointerover', ({ target }) => pick(target), { signal, passive: true })
  list.addEventListener('pointerleave', () => pick(null), { signal, passive: true })
  list.addEventListener('focusin', ({ target }) => pick(target), { signal })
  list.addEventListener('focusout', ({ relatedTarget }) => pick(relatedTarget), { signal })
  postReader()

  return () => {
    stop.abort()
    for (const observer of [sizes, words, theme, view]) observer.disconnect()
    worker.terminate() // and the GPU context with it
  }
}
