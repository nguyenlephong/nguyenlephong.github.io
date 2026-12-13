import { GardenSprite, shapeId } from './GardenShapes'
import NotesGardenMotion from './NotesGardenMotion'
import {
  hashSlug,
  layoutGarden,
  NARROW,
  soilTop,
  WIDE,
  type Garden,
  type GardenNote,
  type Plant,
} from './gardenLayout'

// The /notes garden bed: one plant per published note, planted by topic. Server rendered, finished and
// readable without JavaScript; NotesGardenMotion adds the growth, the wind, the tooltip and click tracking.
// The links repeat the note list below, so the whole bed is aria-hidden and its links are out of the tab order.

export interface BedNote extends GardenNote {
  title: string
}

interface GardenBedProps {
  notes: readonly BedNote[]
  /** Topic ids in the order of the topic cards. */
  topicOrder: readonly string[]
  topicLabels: Readonly<Record<string, string>>
  /** Locale of the notes archive, the same one the note cards link with. */
  locale: string
}

function Soil({ garden }: Readonly<{ garden: Garden }>) {
  const top = soilTop(garden.view)
  const inset = Math.round(garden.view.w * 0.005)
  return (
    <>
      {garden.patches.map((patch) => (
        <rect
          key={patch.topic}
          className="notes-bed__soil"
          data-patch={patch.tint}
          x={patch.x0 - inset}
          y={top}
          width={patch.x1 - patch.x0 + 2 * inset}
          height={garden.view.h - top}
          rx={10}
        />
      ))}
    </>
  )
}

function Stem({ plant }: Readonly<{ plant: Plant }>) {
  return (
    <use
      href={`#${shapeId(plant.shape)}`}
      transform={`translate(${plant.x} ${plant.y}) scale(${plant.s})`}
    />
  )
}

// The bed grows and bends the <g class="nb-g"> of each plant around its base (x, y).
const grown = (plant: Plant) => ({ 'data-x': plant.x, 'data-y': plant.y, 'data-h': plant.h })

export default function GardenBed({ notes, topicOrder, topicLabels, locale }: Readonly<GardenBedProps>) {
  if (notes.length === 0) return null
  const wide = layoutGarden(notes, topicOrder, WIDE)
  // Phones get a second, denser drawing with half the plants, so the bed thins out instead of smearing.
  const narrow = layoutGarden(
    notes.filter((note) => hashSlug(note.slug) % 2 === 0),
    topicOrder,
    NARROW,
  )
  const titles = new Map(notes.map((note) => [note.slug, note.title]))

  return (
    <section className="notes-bed" aria-hidden="true" data-notes-bed>
      <GardenSprite />
      <div className="notes-bed__stage">
        <svg
          className="notes-bed__svg notes-bed__svg--wide"
          viewBox={`0 0 ${WIDE.w} ${WIDE.h}`}
          focusable="false"
          data-bed="wide"
        >
          <Soil garden={wide} />
          {wide.plants.map((plant) => (
            <a
              key={plant.slug}
              className="nb-plant"
              href={`/${locale}/notes/${plant.slug}`}
              tabIndex={-1}
              data-patch={plant.tint}
              data-note={plant.slug}
              data-topic={plant.topic}
              data-title={titles.get(plant.slug) ?? plant.slug}
              data-label={topicLabels[plant.topic] ?? ''}
            >
              <g className="nb-g" {...grown(plant)}>
                <rect
                  className="nb-hit"
                  x={plant.x - Math.max(7, Math.round(plant.s * 14))}
                  y={plant.y - plant.h}
                  width={Math.max(14, Math.round(plant.s * 28))}
                  height={plant.h + 6}
                />
                <Stem plant={plant} />
              </g>
            </a>
          ))}
        </svg>
        <svg
          className="notes-bed__svg notes-bed__svg--narrow"
          viewBox={`0 0 ${NARROW.w} ${NARROW.h}`}
          focusable="false"
          data-bed="narrow"
        >
          <Soil garden={narrow} />
          {narrow.plants.map((plant) => (
            <g key={plant.slug} className="nb-plant nb-g" data-patch={plant.tint} {...grown(plant)}>
              <Stem plant={plant} />
            </g>
          ))}
        </svg>
        <div className="notes-bed__tip" hidden>
          <span className="notes-bed__tip-title" />
          <span className="notes-bed__tip-topic" />
        </div>
      </div>
      <NotesGardenMotion />
    </section>
  )
}
