import { shapeId } from './GardenShapes'
import { SHAPES, TINTS } from './gardenLayout'

// A small plant for a topic card on /notes. It is the same plant family and tint as that topic's patch
// in the garden bed above, so the cards read as the bed's legend. Notes carry no maturity field, so the only
// real signal is how many notes the topic holds: the fullest topic gets the tallest plant. Static, no motion.

interface NotesPlantProps {
  /** Position of the topic in the topic order, the same number the bed uses for its patch. */
  patch: number
  /** Notes in this topic. */
  count: number
  /** Notes in the biggest topic on the page. */
  max: number
}

export default function NotesPlant({ patch, count, max }: Readonly<NotesPlantProps>) {
  const scale = 0.5 + 0.35 * Math.sqrt(Math.min(1, count / Math.max(1, max)))
  return (
    <svg
      className="notes-plant"
      viewBox="-30 -94 60 104"
      aria-hidden="true"
      focusable="false"
      data-patch={patch % TINTS}
      data-notes={count}
    >
      <ellipse className="notes-plant__soil" cx="0" cy="3" rx="22" ry="4.5" />
      <use href={`#${shapeId(patch % SHAPES)}`} transform={`scale(${Math.round(scale * 100) / 100})`} />
    </svg>
  )
}
