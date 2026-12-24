// Three plain drawings the newer play figures share: lines over time, rows of amounts, columns.
import { Axis, BASE, Frame, Key, line, PLOT } from './charts'

interface LinesChartProps {
  width: number
  alt: string
  /** Largest x value; both lines run from 0 to it in equal steps. */
  span: number
  main: { values: readonly number[]; label: string }
  quiet: { values: readonly number[]; label: string }
  tick: (value: number) => string
  /** Allow marks at fractions of one. */
  fine?: boolean
  /** A dot on the main line, at this x. */
  mark?: number
}

/** The line in question next to the one to compare it with, on a scale that starts at zero. */
export function LinesChart({ width, alt, span, main, quiet, tick, fine, mark }: Readonly<LinesChartProps>) {
  const top = Math.max(...main.values, ...quiet.values)
  const y = (value: number) => BASE - (value / top) * PLOT
  const points = (values: readonly number[]) =>
    values.map((value, index) => [(index / (values.length - 1)) * width, y(value)] as const)
  const drawn = points(main.values)
  const last = main.values.length - 1
  const at = mark === undefined ? undefined : (mark / span) * last
  return (
    <Frame width={width} alt={alt} drop={20}>
      <path className="play__area" d={`${line(drawn)}L${width} ${BASE}L0 ${BASE}Z`} />
      <path className="play__line play__line--quiet" pathLength={1} d={line(points(quiet.values))} />
      <path className="play__line" pathLength={1} d={line(drawn)} />
      {at !== undefined && <circle className="play__dot" cx={(at / last) * width} cy={y(main.values[Math.round(at)]!)} r={6} />}
      <Key x={0} row={-1} mark="line--quiet">
        {quiet.label}
      </Key>
      <Key x={0} row={0} mark="line">
        {main.label}
      </Key>
      <Axis span={span} width={width} label={tick} fine={fine} />
    </Frame>
  )
}

export interface Row {
  label: string
  value: number
  shown: string
  /** The row the answer is about. */
  main?: boolean
}

const ROW = 42

/** One amount per row, all on the same scale, name above its bar. */
export function RowsChart({ width, alt, rows }: Readonly<{ width: number; alt: string; rows: readonly Row[] }>) {
  const top = Math.max(1, ...rows.map((row) => row.value))
  const height = rows.length * ROW
  return (
    <svg className="play__chart" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={alt}>
      {rows.map(({ label, value, shown, main }, index) => (
        <g key={label}>
          <text className="play__label" x={0} y={index * ROW + 14}>
            {label}
          </text>
          <text className="play__label play__label--amount" x={width} y={index * ROW + 14} textAnchor="end">
            {shown}
          </text>
          <rect className="play__bar" data-main={main || undefined} x={0} y={index * ROW + 21} width={Math.max(2, (value / top) * width)} height={10} rx={2} />
        </g>
      ))}
    </svg>
  )
}

interface ColumnsChartProps {
  width: number
  alt: string
  /** Bottom part, then the part stacked on it. */
  columns: ReadonlyArray<readonly [main: number, quiet: number]>
  main: string
  quiet?: string
  first: string
  last: string
}

/** Equal columns side by side, for things counted one by one. */
export function ColumnsChart({ width, alt, columns, main, quiet, first, last }: Readonly<ColumnsChartProps>) {
  const top = Math.max(...columns.map(([a, b]) => a + b), 1e-9)
  const slot = width / columns.length
  const bar = Math.min(slot * 0.72, 72)
  const scale = (value: number) => (value / top) * PLOT
  return (
    <Frame width={width} alt={alt}>
      {columns.map(([a, b], index) => {
        const x = index * slot + (slot - bar) / 2
        return (
          <g key={index}>
            {b > 0 && <rect className="play__bar" x={x} y={BASE - scale(a + b)} width={bar} height={scale(b)} />}
            <rect className="play__bar" data-main x={x} y={BASE - scale(a)} width={bar} height={scale(a)} />
          </g>
        )
      })}
      <Key x={0} row={0} mark="bar">
        {main}
      </Key>
      {quiet && (
        <Key x={width} row={0} end mark="bar--quiet">
          {quiet}
        </Key>
      )}
      <g className="play__axis">
        <line x1={0} x2={width} y1={BASE + 0.5} y2={BASE + 0.5} />
        <text x={slot / 2 - bar / 2} y={BASE + 20}>
          {first}
        </text>
        {columns.length > 1 && (
          <text x={width - (slot - bar) / 2} y={BASE + 20} textAnchor="end">
            {last}
          </text>
        )}
      </g>
    </Frame>
  )
}
