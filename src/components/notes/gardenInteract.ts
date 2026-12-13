// What the /notes garden bed does without GSAP: a tooltip on hover and click tracking.
// Both work with reduced motion, so the bed stays useful when nothing moves.
import { track } from '@/lib/analytics'

const PLANT = 'a[data-note]'
// The tooltip is centred on the plant; keep its middle where a 56% wide tip still fits inside the bed.
const TIP_MIN = 28
const TIP_MAX = 72

const plantOf = (target: EventTarget | null): SVGAElement | null =>
  target instanceof Element ? target.closest<SVGAElement>(PLANT) : null

export function bindBedInteractions(bed: HTMLElement, hover: boolean): () => void {
  const stage = bed.querySelector<HTMLElement>('.notes-bed__stage')
  const svg = bed.querySelector<SVGSVGElement>('svg[data-bed="wide"]')
  const tip = bed.querySelector<HTMLElement>('.notes-bed__tip')
  if (!stage || !svg) return () => {}
  const box = svg.viewBox.baseVal
  const title = tip?.querySelector<HTMLElement>('.notes-bed__tip-title')
  const topic = tip?.querySelector<HTMLElement>('.notes-bed__tip-topic')

  // Same event and payload as a note card, plus where the click came from.
  const onClick = (event: MouseEvent) => {
    const link = plantOf(event.target)
    if (!link) return
    track('notes_card_click', {
      content_surface: 'notes',
      content_category: link.dataset['topic'] || null,
      content_slug: link.dataset['note'],
      source: 'garden',
    })
  }

  const hide = () => {
    if (tip) tip.hidden = true
  }
  const onOver = (event: PointerEvent) => {
    const link = plantOf(event.target)
    const g = link?.querySelector<SVGGElement>('.nb-g')
    if (!tip || !title || !topic || !link || !g || event.pointerType === 'touch') {
      hide()
      return
    }
    // Positioned from the plant's own numbers in percent of the bed, so nothing is measured.
    const x = Number(g.dataset['x'])
    const top = Number(g.dataset['y']) - Number(g.dataset['h'])
    title.textContent = link.dataset['title'] ?? ''
    topic.textContent = link.dataset['label'] ?? ''
    tip.style.left = `${Math.min(TIP_MAX, Math.max(TIP_MIN, (x / box.width) * 100))}%`
    tip.style.top = `${(top / box.height) * 100}%`
    tip.hidden = false
  }

  stage.addEventListener('click', onClick)
  if (hover) {
    stage.addEventListener('pointerover', onOver)
    stage.addEventListener('pointerleave', hide)
  }
  return () => {
    stage.removeEventListener('click', onClick)
    stage.removeEventListener('pointerover', onOver)
    stage.removeEventListener('pointerleave', hide)
    hide()
  }
}
