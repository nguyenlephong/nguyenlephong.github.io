import { SHAPES } from './gardenLayout'

// Five plant families, drawn once, base at (0, 0), about 100 units tall, pointing up.
// The bed and the topic cards place them with <use>, so 135 plants stay a few hundred bytes each.
// Stems and leaves take `color`, blooms take --pick (both set per topic in notes.css).

/** Id of the symbol for a shape; any number maps onto the five families. */
export const shapeId = (shape: number): string => `nb-s${shape % SHAPES}`

const stroke = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round' } as const
const bloom = { style: { fill: 'var(--pick)' } }

export function GardenSprite() {
  return (
    <svg className="notes-bed__sprite" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        {/* 0: grass, three blades */}
        <g id={shapeId(0)} fill="currentColor">
          <path d="M-1 0C-6 -30 -9 -62 -12 -92C-4 -66 -1 -34 1.5 0Z" />
          <path d="M1 0C3 -34 7 -66 14 -100C13 -68 8 -34 5 0Z" />
          <path d="M-2 0C-2 -26 0 -50 3 -72C5 -48 3 -24 2 0Z" />
        </g>
        {/* 1: sprout with two leaves */}
        <g id={shapeId(1)} fill="currentColor">
          <path d="M0 0V-62" {...stroke} strokeWidth="3" />
          <path d="M0 -50C-10 -52 -20 -62 -22 -76C-10 -74 -2 -66 0 -50Z" />
          <path d="M0 -62C10 -64 20 -74 22 -90C10 -88 2 -78 0 -62Z" />
        </g>
        {/* 2: small flower with a round head */}
        <g id={shapeId(2)} fill="currentColor">
          <path d="M0 0C3 -26 -3 -50 0 -74" {...stroke} strokeWidth="2.8" />
          <path d="M0 -26C10 -28 18 -36 20 -46C10 -46 2 -40 0 -26Z" />
          <circle cy="-82" r="12" {...bloom} />
          <circle cy="-82" r="4.2" />
        </g>
        {/* 3: reed with a seed head */}
        <g id={shapeId(3)} fill="currentColor">
          <path d="M0 0C-1 -34 2 -66 1 -88" {...stroke} strokeWidth="2.2" />
          <path d="M0 -8C-14 -22 -18 -44 -16 -62C-8 -46 -2 -28 0 -8Z" />
          <ellipse cx="1" cy="-92" rx="4.2" ry="11" {...bloom} />
        </g>
        {/* 4: fern, leaflets as strokes */}
        <g id={shapeId(4)} fill="none">
          <path d="M0 0C-3 -34 4 -66 9 -98" {...stroke} strokeWidth="2.4" />
          <path
            d="M-1 -18L-15 -25M-1 -18L12 -26M0 -34L-14 -42M1 -34L14 -43M3 -50L-9 -58M4 -50L16 -59M6 -66L-4 -73M7 -66L16 -74M9 -80L3 -86M9 -80L16 -86"
            {...stroke}
            strokeWidth="2.6"
          />
        </g>
      </defs>
    </svg>
  )
}
