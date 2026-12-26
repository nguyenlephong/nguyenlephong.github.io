import { coloursFor } from '@/components/play/field/field-renderer'
import { createMould } from './mould-webgl'
import { MAX_LINES, type FlowMap, type FlowScene, type River, type Stream } from './flow-state'

export interface FlowFrame {
  time: number
  /** Seconds since the last frame; zero for a still picture. */
  delta: number
  dark: boolean
  count: number
  ends: readonly number[]
  have: number
  pointer: readonly [x: number, y: number]
  streams: readonly Stream[]
  /** 0 to 1: how far the streams have run out of the subject. */
  reveal: number
}

export interface FlowRenderer {
  resize: (width: number, height: number, dpr: number, map: FlowMap | River) => void
  draw: (frame: FlowFrame) => void
}

// A grain has no memory and no buffer: its number and the clock say where it is. A frame costs one draw call and the
// uniforms below, a few hundred bytes.
const HEAD = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec4 clock;    /* time, dpr, dark, reveal */
uniform vec4 branch;   /* map: start x, start y, rail x, tall. river: edges of the text */
uniform vec4 ruler;    /* minute zero, scale, reader's minutes, rows */
uniform vec3 rest;
uniform vec3 high;
uniform vec4 lines[${MAX_LINES}]; /* y, end, travelled, heat */
out vec4 colour;

/* Whole numbers, so a phone scatters the grains as evenly as a desktop. */
float noise(float n) {
  uint x = floatBitsToUint(n);
  x = (x ^ (x >> 16)) * 0x45d9f3bu;
  x = (x ^ (x >> 16)) * 0x45d9f3bu;
  return float((x ^ (x >> 16)) >> 8) / 16777216.0;
}
float bell(float x) { return exp(-x * x); }
void place(vec2 at, float alpha, float glow, float point) {
  colour = vec4(mix(rest, high, 0.35 + 0.65 * glow), alpha);
  gl_Position = alpha < 0.01 ? vec4(2.0, 2.0, 0.0, 1.0) : vec4(at / size * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
  gl_PointSize = point * clock.y * 1.5;
}
`

const MAP = /* glsl */ `${HEAD}
vec2 bezier(vec2 a, vec2 b, vec2 c, vec2 d, float t) {
  float u = 1.0 - t;
  return u * u * u * a + 3.0 * u * u * t * b + 3.0 * u * t * t * c + t * t * t * d;
}

void main() {
  float id = float(gl_VertexID);
  int rows = int(ruler.w);
  vec4 line = lines[gl_VertexID % rows];
  float a = noise(id + 1.0), b = noise(id * 1.7 + 3.0), c = noise(id * 2.3 + 7.0);

  /* The way a grain goes: along the branch, along the rail, and a touch past its end, where it comes apart. */
  vec2 start = branch.xy;
  vec2 join = vec2(branch.z, line.x);
  float bend = distance(start, join) * 1.08;
  float stop = ruler.x + ruler.y * line.y;
  float past = 8.0; /* the minutes are written right after */
  float way = bend + stop - join.x + past;
  float longest = bend + ruler.x + ruler.y - join.x + past;
  float gone = fract(a + line.z * (0.6 + 0.8 * b) / longest) * longest;

  vec2 at;
  vec2 along = vec2(1.0, 0.0);
  if (gone < bend) {
    float t = gone / bend;
    vec2 c1 = mix(vec2(mix(start.x, join.x, 0.55), start.y), vec2(start.x, join.y), branch.w);
    vec2 c2 = mix(vec2(mix(start.x, join.x, 0.45), join.y), vec2(start.x, join.y), branch.w);
    at = bezier(start, c1, c2, join, t);
    along = normalize(bezier(start, c1, c2, join, t + 0.01) - at + vec2(1e-4, 0.0));
  } else {
    at = vec2(join.x + gone - bend, join.y);
  }

  /* Grains wind around the line like threads of a rope, so a flat map gets a front and a back. */
  float thread = floor(b * 3.0) * 2.0944 + (c - 0.5) * 1.5;
  float turn = thread + gone * 0.017 - clock.x * 0.35 + line.x * 0.05;
  float loose = smoothstep(stop - 80.0, stop + past, at.x);
  float mist = step(0.55, c);
  float far = sqrt(noise(id * 3.1 + 11.0));
  float reach = mix(4.0, 10.0, smoothstep(0.0, bend, gone)) * (1.0 + mist * 1.6) + loose * 14.0;
  float side = sin(turn) * reach * far + sin(gone * 0.011 + clock.x * 0.4 + a * 6.0) * 2.0;
  /* The words stand on the line, so on that stretch the rope hangs under it. On a phone that is the whole rail. */
  float words = smoothstep(join.x - 24.0, join.x, at.x) * (1.0 - smoothstep(ruler.x - 30.0, ruler.x, at.x));
  words = mix(words, step(bend, gone), branch.w);
  /* The trunk of a phone stands at the edge of the screen: its grains keep to the inner side. */
  side = mix(side, -abs(side), branch.w);
  side = mix(side, 2.5 + 14.0 * pow(far * abs(sin(turn)), 1.8), words);
  at += vec2(-along.y, along.x) * side;

  float front = 0.5 + 0.5 * cos(turn);
  /* A brighter stretch runs down every line now and then. */
  float train = fract((gone - line.z * 2.2) / 520.0 + line.x * 0.37);
  float light = bell((train - 0.5) * 9.0);
  float reached = 1.0 - smoothstep(-8.0, 26.0, at.x - (ruler.x + ruler.y * ruler.z));
  float edge = ruler.z < 0.999 ? bell((at.x - ruler.x - ruler.y * ruler.z) / 9.0) : 0.0;

  float glow = clamp(line.w * (0.45 + 0.55 * front) + light * 0.5 * front + edge * 0.8, 0.0, 1.0);
  float seen = step(gone, way) * step(gone, clock.w * longest * 1.05) * (1.0 - loose);
  float alpha = seen * mix(0.22, 1.0, reached) * mix(0.16, 0.85, glow) * mix(1.0, 0.55, mist);
  alpha *= smoothstep(0.0, 26.0, gone);

  place(at, alpha, glow, 0.7 + front * 0.75 + glow * 0.75);
}`

// Every current is a ribbon of strands that turns as it falls: seen flat it is wide and dim, on edge narrow and bright.
const RIVER = /* glsl */ `${HEAD}
void main() {
  float id = float(gl_VertexID);
  int row = gl_VertexID % int(ruler.w);
  vec4 line = lines[row];
  float k = float(row), lane = size.x / ruler.w;
  /* With room beside the text the currents keep to it, left and right in turn. Without, they share the whole width. */
  float room = smoothstep(80.0, 150.0, branch.x);
  float slot = (floor(k * 0.5) + 0.5) / ceil(ruler.w * 0.5);
  float side = mod(k, 2.0) < 0.5 ? branch.x * slot : size.x - (size.x - branch.y) * slot;
  float swing = mix(lane, clamp(branch.x * 0.6, 90.0, 260.0), room);
  float a = noise(id + 1.0), b = noise(id * 1.7 + 3.0), c = noise(id * 2.3 + 7.0);

  float fall = size.y * 1.1;
  float y = fract(a + line.z * (0.7 + 0.6 * b) / fall) * fall - 0.05 * size.y;
  float x = mix((k + 0.5) * lane, side, room)
    + swing * 0.8 * sin(y * 0.0031 + k * 1.7 + clock.x * 0.05)
    + swing * 0.35 * sin(y * 0.0067 - clock.x * 0.07 + k * 2.9);
  float strand = (floor(c * 15.0) + 0.5) / 7.5 - 1.0 + (b - 0.5) * 0.07;
  float turn = y * 0.0052 + k * 2.1 + clock.x * 0.11 + strand * 0.7;
  x += strand * max(swing, 60.0) * 0.55 * cos(turn);
  float front = 0.5 + 0.5 * sin(turn);

  /* The words come first: behind them the water is only a hint. */
  float words = smoothstep(branch.x - 70.0, branch.x + 10.0, x) * (1.0 - smoothstep(branch.y - 10.0, branch.y + 70.0, x));
  float ends = smoothstep(0.0, 0.16, y / size.y) * (1.0 - smoothstep(0.84, 1.0, y / size.y));
  ends *= smoothstep(0.0, 48.0, x) * (1.0 - smoothstep(size.x - 48.0, size.x, x));
  float glow = clamp(line.w * (0.35 + 0.65 * front) + 0.2 * front, 0.0, 1.0);
  float alpha = mix(0.17, 0.8, glow) * mix(0.45, 1.0, front) * mix(1.0, 0.15, words) * ends * clock.w;
  place(vec2(x, y), alpha, glow, 0.7 + front * 0.6 + glow * 0.6);
}`

const FRAGMENT = /* glsl */ `#version 300 es
precision mediump float;
uniform mediump float darkness;
in vec4 colour;
out vec4 pixel;
void main() {
  float alpha = colour.a * smoothstep(1.0, 0.5, length(gl_PointCoord * 2.0 - 1.0));
  /* Light adds up on the dark page and covers on the light one. */
  pixel = vec4(colour.rgb * alpha, alpha * mix(1.0, 0.35, darkness));
}`

export function createFlowRenderer(canvas: OffscreenCanvas, scene: FlowScene): FlowRenderer | null {
  // Drawing thirty thousand grains without a GPU would take the processor from the page, so then there are none.
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true,
  })
  const program = gl?.createProgram()
  if (!gl || !program) return null
  for (const [type, source] of [[gl.VERTEX_SHADER, scene === 'map' ? MAP : RIVER], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  const at = (name: string) => gl.getUniformLocation(program, name)
  const place = {
    size: at('size'), clock: at('clock'), branch: at('branch'), ruler: at('ruler'),
    rest: at('rest'), high: at('high'), lines: at('lines'), darkness: at('darkness'),
  }
  const mould = scene === 'map' ? createMould(gl) : null
  const heats = new Float32Array(MAX_LINES)
  const packed = new Float32Array(MAX_LINES * 4)
  let map: FlowMap | River | undefined
  let ratio = 1

  return {
    resize(width, height, dpr, next) {
      map = next
      ratio = dpr
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      // On a phone the words fill the map and leave the mould no room.
      if ('rows' in next && !next.tall) mould?.resize(width, height, next)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.useProgram(program)
      gl.uniform2f(place.size, width, height)
      if ('rows' in next) gl.uniform4f(place.branch, next.start[0], next.start[1], next.rail, next.tall ? 1 : 0)
      else gl.uniform4f(place.branch, next.left, next.right, 0, 0)
    },
    draw({ time, delta, dark, count, ends, have, pointer, streams, reveal }) {
      gl.clear(gl.COLOR_BUFFER_BIT)
      const rows = Math.min(streams.length, MAX_LINES)
      if (!map || !rows) return
      const { rows: heights = [], zero = 0, scale = 0 } = 'rows' in map ? map : {}
      for (let row = 0; row < rows; row += 1) {
        const { travelled, heat } = streams[row]!
        heats[row] = heat
        packed.set([heights[row] ?? 0, ends[row] ?? 0, travelled, heat], row * 4)
      }
      if (!('tall' in map && map.tall)) mould?.draw({ time, delta, dark, count, heat: heats, reach: zero + scale * have + 1, pointer })
      gl.useProgram(program)
      const { rest, high } = coloursFor(dark)
      gl.uniform4f(place.clock, time, ratio, dark ? 1 : 0, reveal)
      gl.uniform4f(place.ruler, zero, scale, have, rows)
      gl.uniform3fv(place.rest, rest)
      gl.uniform3fv(place.high, high)
      gl.uniform4fv(place.lines, packed)
      gl.uniform1f(place.darkness, dark ? 1 : 0)
      gl.drawArrays(gl.POINTS, 0, count)
    },
  }
}
