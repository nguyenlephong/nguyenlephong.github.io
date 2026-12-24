// Drawings for the play figures. Each gets its real pixel width, so text keeps its size on a phone.

const HEIGHT = 230
const TOP = 26
export const BASE = HEIGHT - 26
export const PLOT = BASE - TOP

export const line = (points: ReadonlyArray<readonly [number, number]>) =>
  points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')

interface FrameProps {
  width: number
  alt: string
  /** Extra room above the plot, for a legend that would sit on a line. */
  drop?: number
  children: React.ReactNode
}

export function Frame({ width, alt, drop = 0, children }: Readonly<FrameProps>) {
  return (
    <svg className="play__chart" width={width} height={HEIGHT + drop} viewBox={`0 ${-drop} ${width} ${HEIGHT + drop}`} role="img" aria-label={alt}>
      {children}
    </svg>
  )
}

interface KeyProps {
  x: number
  row: number
  end?: boolean
  mark: 'line' | 'line--quiet' | 'line--dashed' | 'area' | 'area--quiet' | 'bar' | 'bar--quiet'
  children: string
}

/** One legend entry: a sample of the mark, then its name. */
export function Key({ x, row, end = false, mark, children }: Readonly<KeyProps>) {
  const y = 14 + row * 21
  const name = `play__${mark.split('--')[0]} play__${mark}`
  const sample = end ? x - 20 : x
  return (
    <g>
      {!mark.startsWith('line') ? (
        <rect className={`${name} play__swatch`} data-main={mark === 'bar' || undefined} x={sample} y={y - 11} width={20} height={13} rx={2} />
      ) : (
        <path className={name} d={`M${sample} ${y - 4.5}h20`} />
      )}
      <text className="play__label" x={end ? x - 28 : x + 28} y={y} textAnchor={end ? 'end' : 'start'}>
        {children}
      </text>
    </g>
  )
}

interface AxisProps {
  /** Value at the right edge. */
  span: number
  width: number
  label: (value: number) => string
  /** Allow marks at fractions of one. */
  fine?: boolean
}

/** Marks along the bottom, far enough apart that the last one never touches its neighbour. */
export function Axis({ span, width, label, fine = false }: Readonly<AxisProps>) {
  const step = [...(fine ? [0.1, 0.2, 0.5] : []), 1, 2, 5, 10, 20, 50, 100].find((size) => (width / span) * size >= 84) ?? 100
  const marks = Array.from({ length: Math.floor(span / step) }, (_, index) => (index + 1) * step)
  return (
    <g className="play__axis">
      <line x1={0} x2={width} y1={BASE + 0.5} y2={BASE + 0.5} />
      {marks.map((mark) => {
        const x = (mark / span) * width
        return (
          <text key={mark} x={x} y={HEIGHT - 6} textAnchor={x > width - 24 ? 'end' : 'middle'}>
            {label(mark)}
          </text>
        )
      })}
    </g>
  )
}

interface DebtChartProps {
  width: number
  alt: string
  minimum: readonly number[]
  fixed: readonly number[]
  labels: { minimum: string; fixed: string; year: (year: number) => string }
}

export function DebtChart({ width, alt, minimum, fixed, labels }: Readonly<DebtChartProps>) {
  // A debt that never ends is cut at 30 years: the curve is already pointing up.
  const months = Math.min(360, Math.max(minimum.length, fixed.length) - 1)
  const top = Math.max(...minimum.slice(0, months + 1), ...fixed.slice(0, months + 1))
  const points = (balances: readonly number[]) =>
    balances.slice(0, months + 1).map((left, month) => [(month / months) * width, BASE - (left / top) * PLOT] as const)
  const slow = points(minimum)
  const fast = points(fixed)
  // A shrinking debt leaves the right corner empty, a growing one the left.
  const end = minimum[months]! < minimum[0]!
  const side = end ? width : 0
  return (
    <Frame width={width} alt={alt}>
      <path className="play__area" d={`${line(slow)}L${slow.at(-1)![0]} ${BASE}L0 ${BASE}Z`} />
      <path className="play__line play__line--quiet" pathLength={1} d={line(fast)} />
      <path className="play__line" pathLength={1} d={line(slow)} />
      <Key x={side} row={0} end={end} mark="line">
        {labels.minimum}
      </Key>
      <Key x={side} row={1} end={end} mark="line--quiet">
        {labels.fixed}
      </Key>
      <Axis span={months / 12} width={width} label={labels.year} />
    </Frame>
  )
}

interface RetryChartProps {
  width: number
  alt: string
  layers: number
  tries: number
  budget: boolean
  labels: { click: string; database: string }
}

export function RetryChart({ width, alt, layers, tries, budget, labels }: Readonly<RetryChartProps>) {
  const left = 8
  const column = (width - 2 * left) / layers
  const y = (index: number, count: number) => TOP + ((index + 0.5) / count) * (HEIGHT - TOP - 10)
  const levels = Array.from({ length: layers }, (_, layer) => {
    const count = tries ** (layer + 1)
    const from = left + layer * column
    const to = from + column
    return Array.from({ length: count }, (_unused, index) => {
      const start = y(Math.floor(index / tries), tries ** layer)
      const stop = y(index, count)
      return `M${from.toFixed(1)} ${start.toFixed(1)}C${(from + column / 2).toFixed(1)} ${start.toFixed(1)} ${(from + column / 2).toFixed(1)} ${stop.toFixed(1)} ${to.toFixed(1)} ${stop.toFixed(1)}`
    }).join('')
  })
  const leaves = tries ** layers
  return (
    <Frame width={width} alt={alt}>
      {levels.map((d, layer) => (
        <path
          key={`${layer}-${layers}-${tries}`}
          className="play__branch"
          data-idle={budget || undefined}
          style={{ animationDelay: `${layer * 260}ms`, strokeWidth: Math.max(0.6, 2.4 - layer * 0.5) }}
          d={d}
        />
      ))}
      {budget ? <path className="play__line" pathLength={1} d={`M${left} ${y(0, 1)}H${width - left}`} /> : null}
      <circle className="play__dot" cx={left} cy={y(0, 1)} r={5} />
      <rect className="play__wall" x={width - left} y={y(0, leaves) - 4} width={4} height={y(leaves - 1, leaves) - y(0, leaves) + 8} rx={2} />
      <text className="play__label" x={0} y={14}>
        {labels.click}
      </text>
      <text className="play__label" x={width} y={14} textAnchor="end">
        {labels.database}
      </text>
    </Frame>
  )
}

interface FeeChartProps {
  width: number
  alt: string
  without: readonly number[]
  withFee: readonly number[]
  paidIn: number
  labels: { without: string; withFee: string; paidIn: string; year: (year: number) => string }
}

export function FeeChart({ width, alt, without, withFee, paidIn, labels }: Readonly<FeeChartProps>) {
  const years = without.length - 1
  const top = without[years]!
  const y = (value: number) => BASE - (value / top) * PLOT
  const points = (values: readonly number[]) => values.map((value, year) => [(year / years) * width, y(value)] as const)
  const upper = points(without)
  const lower = points(withFee)
  return (
    <Frame width={width} alt={alt}>
      <path className="play__area" d={`${line(upper)}${line([...lower].reverse()).replace('M', 'L')}Z`} />
      <path className="play__line play__line--dashed" d={line([[0, BASE], [width, y(paidIn)]])} />
      <path className="play__line play__line--quiet" pathLength={1} d={line(upper)} />
      <path className="play__line" pathLength={1} d={line(lower)} />
      <Key x={0} row={0} mark="line--quiet">
        {labels.without}
      </Key>
      <Key x={0} row={1} mark="line">
        {labels.withFee}
      </Key>
      <Key x={0} row={2} mark="line--dashed">
        {labels.paidIn}
      </Key>
      <Axis span={years} width={width} label={labels.year} />
    </Frame>
  )
}

/** 1,000 cases as dots; the marked ones are the failures still possible. */
export function DotsChart({ width, alt, marked }: Readonly<{ width: number; alt: string; marked: number }>) {
  const columns = width > 560 ? 50 : 40
  const pitch = width / columns
  const radius = pitch * 0.32
  const height = Math.ceil((1000 / columns) * pitch)
  const dots = (from: number, to: number) => {
    let d = ''
    for (let index = from; index < to; index++) {
      const x = ((index % columns) + 0.5) * pitch - radius
      const y = (Math.floor(index / columns) + 0.5) * pitch
      d += `M${x.toFixed(1)} ${y.toFixed(1)}a${radius.toFixed(2)} ${radius.toFixed(2)} 0 1 0 ${(2 * radius).toFixed(2)} 0a${radius.toFixed(2)} ${radius.toFixed(2)} 0 1 0 ${(-2 * radius).toFixed(2)} 0`
    }
    return d
  }
  return (
    <svg className="play__chart" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={alt}>
      <path className="play__dots" d={dots(marked, 1000)} />
      <path className="play__dots play__dots--marked" d={dots(0, marked)} />
    </svg>
  )
}

interface LoanChartProps {
  width: number
  alt: string
  before: number
  after: number
  firstMonths: number
  interest: readonly number[]
  labels: { interest: string; principal: string; year: (year: number) => string }
}

export function LoanChart({ width, alt, before, after, firstMonths, interest, labels }: Readonly<LoanChartProps>) {
  const months = interest.length
  const top = Math.max(before, after)
  const x = (month: number) => (month / months) * width
  const y = (value: number) => BASE - (value / top) * PLOT
  const step = line([[0, y(before)], [x(firstMonths), y(before)], [x(firstMonths), y(after)], [width, y(after)]])
  const owed = interest.map((charge, month) => [x(month + 0.5), y(charge)] as const)
  return (
    <Frame width={width} alt={alt}>
      <path className="play__area play__area--quiet" d={`${step}L${width} ${BASE}L0 ${BASE}Z`} />
      <path className="play__area" d={`${line([[0, owed[0]![1]], ...owed, [width, owed[months - 1]![1]]])}L${width} ${BASE}L0 ${BASE}Z`} />
      <path className="play__line" pathLength={1} d={step} />
      <Key x={0} row={0} mark="area">
        {labels.interest}
      </Key>
      <Key x={width} row={0} end mark="area--quiet">
        {labels.principal}
      </Key>
      <Axis span={months / 12} width={width} label={labels.year} />
    </Frame>
  )
}
