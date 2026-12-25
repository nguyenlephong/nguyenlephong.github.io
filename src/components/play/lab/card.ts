// The result as a picture, drawn in the worker: the page never waits for it.

export interface CardWords {
  title: string
  score: string
  outOf: string
  lead: string
  site: string
  high: string
  low: string
}

export interface CardTask {
  type: 'card'
  words: CardWords
  /** Each miss as a height from -1 to 1, in question order, and whether it counts as close. */
  shots: { height: number; near: boolean }[]
  dark: boolean
}

type Pen = OffscreenCanvasRenderingContext2D

const [WIDTH, HEIGHT, PAD] = [1080, 1350, 84]
const INSIDE = WIDTH - PAD * 2
/** The tokens of document.css in sRGB. */
const INK = {
  light: { page: '#f7f9fb', text: '#11151d', quiet: '#525a66', accent: '#136f78', splash: '#85d0d2', point: '#5c7387' },
  dark: { page: '#07090e', text: '#ebeff3', quiet: '#9aa3b0', accent: '#85d0d2', splash: '#85d0d2', point: '#608098' },
} as const
type Ink = (typeof INK)[keyof typeof INK]

const INTER = new URL('../../../fonts/InterVariable-latin-vi.woff2', import.meta.url).href

async function loadInter() {
  const face = new FontFace('Inter', `url(${INTER})`, { weight: '100 900' })
  const scope = self as unknown as { fonts: FontFaceSet }
  scope.fonts.add(await face.load())
}

const setFont = (pen: Pen, weight: number, size: number) => {
  pen.font = `${weight} ${size}px Inter, system-ui, sans-serif`
}

/** Writes a line at the largest size, up to `size`, that fits the width. */
function write(pen: Pen, line: string, x: number, y: number, weight: number, size: number, width = INSIDE) {
  setFont(pen, weight, size)
  const wide = pen.measureText(line).width
  if (wide > width) setFont(pen, weight, Math.floor((size * width) / wide))
  pen.fillText(line, x, y)
}

const columnOf = (index: number, count: number) => PAD + ((index + 0.5) / count) * INSIDE

/** The same ground as behind the quiz, held still: rows to a horizon, one rise or hollow per question. */
function drawGround(pen: Pen, ink: Ink, shots: CardTask['shots']) {
  const [rows, across] = [92, 210]
  for (let row = rows - 1; row >= 0; row--) {
    const depth = 1 / (1.06 - 0.955 * (row / (rows - 1)) ** 0.86)
    for (let column = 0; column < across; column++) {
      const place = ((column + (row % 2) / 2) / across) * 2.24 - 1.12
      const x = place * depth
      let height = 0.05 * Math.sin(x * 1.7 + 2) + 0.04 * Math.sin(depth * 2.6 + x * 0.6)
      shots.forEach((shot, index) => {
        const over = (x - ((columnOf(index, shots.length) / WIDTH) * 2 - 1) * 1.75) / 0.12
        const along = (depth - 1.75) / 0.62
        height += shot.height * 0.7 * Math.exp(-over * over - along * along)
      })
      const glow = Math.max(0, Math.min(1, Math.abs(height) * 1.5 - 0.12))
      const size = 1.1 + 2 / depth + glow
      const y = HEIGHT * (0.44 + (0.95 - height) / depth / 2)
      pen.globalAlpha = Math.max(0, Math.min(1, (9 - depth) / 6)) * (0.32 + glow * 0.6)
      pen.fillStyle = glow > 0.3 ? ink.accent : ink.point
      pen.fillRect(((place + 1) / 2) * WIDTH - size / 2, y - size / 2, size, size)
    }
  }
  pen.globalAlpha = 1
}

/** The line of misses, as on the page. */
function drawLine(pen: Pen, ink: Ink, { shots, words }: CardTask) {
  const [middle, reach] = [880, 190]
  pen.fillStyle = ink.quiet
  write(pen, words.high, PAD, middle - reach - 34, 500, 28)
  write(pen, words.low, PAD, middle + reach + 56, 500, 28)
  pen.lineWidth = 4
  pen.lineJoin = 'round'
  pen.strokeStyle = ink.accent
  pen.beginPath()
  pen.moveTo(PAD, middle)
  pen.lineTo(WIDTH - PAD, middle)
  pen.stroke()

  const at = shots.map(({ height }, index) => [columnOf(index, shots.length), middle - height * reach] as const)
  pen.strokeStyle = ink.quiet
  pen.beginPath()
  at.forEach(([x, y]) => pen.lineTo(x, y))
  pen.stroke()
  shots.forEach(({ near }, index) => {
    pen.beginPath()
    pen.arc(...at[index]!, 17, 0, Math.PI * 2)
    pen.fillStyle = near ? ink.splash : ink.quiet
    pen.strokeStyle = near ? ink.accent : ink.quiet
    pen.fill()
    pen.stroke()
  })
}

export async function drawCard(task: CardTask): Promise<Blob> {
  await loadInter().catch(() => undefined) // the system font is a fair second
  const canvas = new OffscreenCanvas(WIDTH, HEIGHT)
  const pen = canvas.getContext('2d')
  if (!pen) throw new Error('No 2D canvas in this worker')
  const { words, shots, dark } = task
  const ink = INK[dark ? 'dark' : 'light']
  pen.fillStyle = ink.page
  pen.fillRect(0, 0, WIDTH, HEIGHT)
  drawGround(pen, ink, shots)

  pen.fillStyle = ink.text
  write(pen, words.title, PAD, PAD + 60, 650, 64)
  setFont(pen, 700, 300)
  const wide = pen.measureText(words.score).width
  pen.fillText(words.score, PAD - 14, 470)
  write(pen, words.outOf, PAD + wide - 12, 470, 620, 72, INSIDE - wide)
  pen.fillStyle = ink.quiet
  write(pen, words.lead, PAD, 556, 500, 38)
  drawLine(pen, ink, task)
  pen.fillStyle = ink.text
  write(pen, words.site, PAD, HEIGHT - PAD, 600, 38)
  return canvas.convertToBlob({ type: 'image/png' })
}
