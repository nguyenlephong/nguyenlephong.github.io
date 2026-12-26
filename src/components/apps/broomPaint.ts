// Paints the Broom demo's grains: one WebGL draw call for all of them, or plain canvas rectangles without a GPU.

// Lacquer pigments, dark to bright: gold leaf, then cinnabar for "hands off" and eggshell for "your call".
const PIGMENTS = [
  '#7a5118', '#b07a28', '#e3ad45', '#ffe9b0',
  '#6e1d14', '#a92c1b', '#e04a2c', '#ff9d78',
  '#6f675a', '#a89d88', '#d9ceb7', '#fffaf0',
]
export const SHADES = 4
export const GOLD = 0
export const CINNABAR = 4
export const EGGSHELL = 8

/** Grains this close to the broom shine one shade brighter. */
const GLOW = 130

export interface Grains {
  x: Float32Array
  y: Float32Array
  /** Index into the pigments: a base colour plus a shade. */
  look: Uint8Array
}

export interface Painter {
  resize: (width: number, height: number, grain: number) => void
  draw: (light: { x: number; y: number; on: boolean }) => void
  dispose: () => void
}

const VERTEX = `
attribute float x, y, look;
uniform vec2 board;
uniform vec3 light;
uniform float grain, ratio;
uniform vec3 pigments[12];
varying vec3 ink;
varying float side, size;
void main() {
  float base = 4.0 * floor((look + 0.5) / 4.0);
  float shade = look - base;
  if (shade < 2.5 && distance(vec2(x, y), light.xy) < light.z) shade += 1.0;
  ink = pigments[int(base + shade + 0.5)];
  side = grain * (0.62 + shade * 0.24) * ratio;
  size = ceil(side) + 2.0;
  gl_PointSize = size;
  gl_Position = vec4(x / board.x * 2.0 - 1.0, 1.0 - y / board.y * 2.0, 0.0, 1.0);
}`

// Each square fades over one pixel at its edge, so slow grains glide instead of jumping from pixel to pixel.
const FRAGMENT = `
precision mediump float;
varying vec3 ink;
varying float side, size;
void main() {
  vec2 cover = clamp(side * 0.5 + 0.5 - abs(gl_PointCoord - 0.5) * size, 0.0, 1.0);
  float alpha = cover.x * cover.y;
  gl_FragColor = vec4(ink * alpha, alpha);
}`

function gpuPainter(canvas: HTMLCanvasElement, grains: Grains, repaint: () => void): Painter | null {
  const gl = canvas.getContext('webgl', { antialias: false, failIfMajorPerformanceCaveat: true })
  if (!gl) return null
  const at: Record<string, WebGLUniformLocation | null> = {}
  const fields = [grains.x, grains.y, grains.look]
  let buffers: (WebGLBuffer | null)[] = []
  let board: [number, number, number] = [1, 1, 1]

  function setup(): boolean {
    if (!gl) return false
    const program = gl.createProgram()
    if (!program) return false
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)
      if (!shader) return false
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false
    gl.useProgram(program)
    for (const name of ['board', 'light', 'grain', 'ratio', 'pigments']) at[name] = gl.getUniformLocation(program, name)
    buffers = ['x', 'y', 'look'].map((name, f) => {
      const buffer = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, fields[f] as Float32Array, gl.DYNAMIC_DRAW)
      const slot = gl.getAttribLocation(program, name)
      gl.enableVertexAttribArray(slot)
      gl.vertexAttribPointer(slot, 1, name === 'look' ? gl.UNSIGNED_BYTE : gl.FLOAT, false, 0, 0)
      return buffer
    })
    const rgb = PIGMENTS.flatMap((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255))
    gl.uniform3fv(at['pigments'] ?? null, rgb)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    return true
  }

  function resize(width: number, height: number, grain: number): void {
    if (!gl) return
    board = [width, height, grain]
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(at['board'] ?? null, width, height)
    gl.uniform1f(at['grain'] ?? null, grain)
    gl.uniform1f(at['ratio'] ?? null, canvas.width / width)
  }

  if (!setup()) return null
  // A phone may take the GPU away while the tab is in the background.
  const onLost = (event: Event) => event.preventDefault()
  const onRestored = () => {
    setup()
    resize(...board)
    repaint()
  }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)

  return {
    resize,
    draw: (light) => {
      fields.forEach((field, f) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[f] ?? null)
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, field)
      })
      gl.uniform3f(at['light'] ?? null, light.x, light.y, light.on ? GLOW : 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.POINTS, 0, grains.x.length)
    },
    dispose: () => {
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
    },
  }
}

function flatPainter(canvas: HTMLCanvasElement, { x, y, look }: Grains): Painter | null {
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  let grain = 1
  return {
    resize: (width, _height, side) => {
      grain = side
      const ratio = canvas.width / width
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    },
    draw: (light) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      PIGMENTS.forEach((pigment, p) => {
        ctx.fillStyle = pigment
        const shade = p % SHADES
        const side = grain * (0.62 + shade * 0.24)
        for (let i = 0; i < look.length; i += 1) {
          const own = look[i] as number
          if (own !== p && own !== p - 1) continue
          const gx = x[i] as number
          const gy = y[i] as number
          const lit = light.on && own % SHADES < 3 && (gx - light.x) ** 2 + (gy - light.y) ** 2 < GLOW * GLOW
          if (own + (lit ? 1 : 0) === p) ctx.fillRect(gx - side / 2, gy - side / 2, side, side)
        }
      })
    },
    dispose: () => undefined,
  }
}

/** `repaint` is called when a lost GPU comes back. */
export const createPainter = (canvas: HTMLCanvasElement, grains: Grains, repaint: () => void): Painter | null =>
  gpuPainter(canvas, grains, repaint) ?? flatPainter(canvas, grains)
