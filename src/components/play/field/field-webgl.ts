import { coloursFor, HILL_DEPTH, packHills, ROWS, type FieldRenderer } from './field-renderer'

// The same ground without memory between frames: each point goes straight to its height.
const VERTEX = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec4 clock; /* time, dpr, dark, pulse age */
uniform vec2 pulse;
uniform vec2 pointer;
uniform vec3 rest;
uniform vec3 high;
uniform vec4 hills[12];
out vec4 colour;
float noise(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float index = float(gl_VertexID);
  float row = float(gl_VertexID % ${ROWS});
  float across = fract(float(gl_VertexID / ${ROWS}) * 0.61803399 + row * 0.3719) * 2.24 - 1.12;
  float depth = 1.0 / mix(1.06, 0.105, pow(row / ${ROWS - 1}.0, 0.86));
  float x = across * depth;
  float t = clock.x;
  float height = 0.05 * sin(x * 1.7 + t * 0.55) + 0.04 * sin(depth * 2.6 - t * 0.7 + x * 0.6) + 0.025 * sin(x * 4.3 - t * 0.9 + depth);
  for (int i = 0; i < 12; i++) {
    vec4 hill = hills[i];
    float a = (x - hill.x) / max(hill.z, 0.01);
    float b = (depth - ${HILL_DEPTH}) / 0.62;
    height += hill.y * exp(-a * a - b * b);
  }
  float ring = (length(vec2(x - pulse.x, (depth - ${HILL_DEPTH}) * 1.3)) - clock.w * 2.6) / 0.2;
  float wave = exp(-ring * ring) * pulse.y * exp(-clock.w * 1.4);
  height += wave * 0.3;
  vec2 centre = vec2(across, 0.05 - (1.05 - height) / depth);
  vec2 gap = (centre - pointer) * vec2(size.x / size.y, 1.0);
  float near = exp(-dot(gap, gap) / 0.02);
  centre.x += sign(gap.x) * near * 0.05;
  float glow = max(clamp(abs(height) * 1.5 - 0.12, 0.0, 1.0), max(wave, near * 0.5));
  float fog = smoothstep(9.5, 2.2, depth) * smoothstep(0.93, 1.25, depth + 0.18);
  float twinkle = 0.75 + 0.25 * sin(t * 1.3 + noise(index) * 40.0);
  colour = vec4(mix(rest, high, glow), fog * twinkle * mix(mix(0.34, 0.3, clock.z), 0.95, glow));
  gl_Position = vec4(centre, 0.0, 1.0);
  gl_PointSize = (0.75 + 1.15 / depth + glow * 0.9) * clock.y * 2.0;
}`

const FRAGMENT = /* glsl */ `#version 300 es
precision mediump float;
uniform mediump float darkness;
in vec4 colour;
out vec4 pixel;
void main() {
  float alpha = colour.a * smoothstep(1.0, 0.55, length(gl_PointCoord * 2.0 - 1.0));
  pixel = vec4(colour.rgb * alpha, alpha * mix(1.0, 0.35, darkness));
}`

export function createWebGlField(canvas: OffscreenCanvas): FieldRenderer | null {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' })
  const program = gl?.createProgram()
  if (!gl || !program) return null
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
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
    size: at('size'), clock: at('clock'), pulse: at('pulse'), pointer: at('pointer'),
    rest: at('rest'), high: at('high'), hills: at('hills'), darkness: at('darkness'),
  }
  const packed = new Float32Array(48)
  let size: readonly [number, number, number] = [1, 1, 1]

  return {
    resize(width, height, dpr) {
      size = [width, height, dpr]
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      gl.viewport(0, 0, canvas.width, canvas.height)
    },
    draw({ time, dark, count, hills, pulse, pointer }) {
      const { rest, high } = coloursFor(dark)
      packHills(hills, packed)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(place.size, size[0], size[1])
      gl.uniform4f(place.clock, time, size[2], dark ? 1 : 0, pulse.age)
      gl.uniform2f(place.pulse, (pulse.x * 2 - 1) * HILL_DEPTH, pulse.strength)
      gl.uniform2f(place.pointer, pointer.x, pointer.y)
      gl.uniform3fv(place.rest, rest)
      gl.uniform3fv(place.high, high)
      gl.uniform4fv(place.hills, packed)
      gl.uniform1f(place.darkness, dark ? 1 : 0)
      gl.drawArrays(gl.POINTS, 0, count)
    },
  }
}
