import { coloursFor } from '@/components/play/field/field-renderer'
import { MAX_LINES, mouldGrid, mouldSteps, type FlowMap } from './flow-state'

export interface MouldFrame {
  time: number
  /** Seconds since the last frame; zero for a still picture. */
  delta: number
  dark: boolean
  count: number
  /** How much each line of the map stands out, and where the reader's minutes end, in pixels. */
  heat: Float32Array
  reach: number
  /** The reader's pointer is food too. */
  pointer: readonly [x: number, y: number]
}

export interface Mould {
  resize: (width: number, height: number, map: FlowMap) => void
  draw: (frame: MouldFrame) => void
}

// A slime mould finds its way between crumbs of food and keeps only the ways that pay (Tero et al., Science 2010, laid
// the crumbs out like the towns around Tokyo and got something close to its railway). Here every article is a crumb.
// The walkers follow Jeff Jones's rule (2010): smell ahead, left and right, turn to the strongest, leave a trail.
// It avoids light, and the words are the light.
const WALK = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D trail;
uniform sampler2D words;
uniform vec2 grid;
uniform float tick;
in vec3 walker; /* place, heading */
out vec3 next;

float noise(uint x) {
  x = (x ^ (x >> 16)) * 0x45d9f3bu;
  x = (x ^ (x >> 16)) * 0x45d9f3bu;
  return float((x ^ (x >> 16)) >> 8) / 16777216.0;
}
float smell(vec2 at, float heading) {
  vec2 p = (at + 6.5 * vec2(cos(heading), sin(heading))) / grid;
  if (p != clamp(p, 0.0, 1.0)) return -1.0;
  float found = textureLod(trail, p, 0.0).r;
  /* A crowded way smells less, so there are many thin veins and no thick one. */
  return min(found, 1.8 - found) - 3.0 * textureLod(words, p, 0.0).r;
}

void main() {
  uint id = uint(gl_VertexID);
  float luck = noise(id * 7919u + uint(tick) * 104729u);
  float heading = walker.z;
  float ahead = smell(walker.xy, heading);
  float left = smell(walker.xy, heading - 0.42);
  float right = smell(walker.xy, heading + 0.42);
  if (ahead < left && ahead < right) heading += luck < 0.5 ? -0.55 : 0.55;
  else if (left > right && left > ahead) heading -= 0.55;
  else if (right > left && right > ahead) heading += 0.55;
  heading += (luck - 0.5) * 0.12;

  vec2 at = walker.xy + vec2(cos(heading), sin(heading));
  if (at != clamp(at, vec2(1.0), grid - 1.0)) {
    at = clamp(at, vec2(1.0), grid - 1.0);
    heading = luck * 6.2832;
  }
  /* A few start over somewhere else, so new ways keep being tried. */
  if (luck > 0.9992) at = grid * vec2(noise(id + uint(tick)), noise(id * 31u + uint(tick)));
  next = vec3(at, heading);
  gl_PointSize = 1.0;
  gl_Position = vec4(at / grid * 2.0 - 1.0, 0.0, 1.0);
}`

const LEAVE = /* glsl */ `#version 300 es
precision mediump float;
out vec4 pixel;
void main() { pixel = vec4(0.13); }`

const FEED = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 size;
uniform float reach;
uniform float heat[${MAX_LINES}];
in vec3 meal; /* place, line of the map, -1 for the rest and -2 for the pointer */
out float strength;
void main() {
  int line = int(meal.z);
  strength = line < -1 ? 0.1 : line < 0 ? 0.3 : meal.x > reach ? 0.0 : 0.3 + 0.7 * heat[line];
  gl_Position = strength > 0.0 ? vec4(meal.xy / size * 2.0 - 1.0, 0.0, 1.0) : vec4(2.0, 2.0, 0.0, 1.0);
  gl_PointSize = line < -1 ? 64.0 : line < 0 ? 3.0 : 6.0;
}`

const CRUMB = /* glsl */ `#version 300 es
precision mediump float;
in float strength;
out vec4 pixel;
void main() { pixel = vec4(strength * smoothstep(1.0, 0.0, length(gl_PointCoord * 2.0 - 1.0))); }`

const SCREEN = /* glsl */ `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`

const FADE = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D trail;
in vec2 uv;
out vec4 pixel;
void main() {
  vec2 px = 1.0 / vec2(textureSize(trail, 0));
  float sum = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) sum += texture(trail, uv + vec2(x, y) * px).r;
  pixel = vec4(min(mix(texture(trail, uv).r, sum / 9.0, 0.35) * 0.92, 6.0));
}`

const WORDS = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 size;
in vec4 box;
out vec2 at;
flat out vec2 half_size;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  half_size = box.zw * 0.5;
  at = corner * (half_size + 22.0);
  gl_Position = vec4((box.xy + half_size + at) / size * 2.0 - 1.0, 0.0, 1.0);
}`

const LIGHT = /* glsl */ `#version 300 es
precision highp float;
in vec2 at;
flat in vec2 half_size;
out vec4 pixel;
void main() { pixel = vec4(smoothstep(22.0, 2.0, length(max(abs(at) - half_size, 0.0)))); }`

const LOOK = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D trail;
uniform sampler2D words;
uniform vec2 size;
uniform vec3 rest;
uniform vec3 high;
uniform float darkness;
uniform vec3 front; /* the subject, and how far the mould has come from it */
in vec2 uv;
out vec4 pixel;
void main() {
  vec2 p = vec2(uv.x, 1.0 - uv.y);
  float way = 1.0 - exp(-texture(trail, p).r * 0.55);
  float quiet = texture(words, p).r;
  float edge = smoothstep(0.0, 110.0, p.y * size.y) * smoothstep(0.0, 90.0, (1.0 - p.y) * size.y);
  float away = distance(p * size, front.xy) + 50.0 * way;
  float come = smoothstep(front.z, front.z - 160.0, away);
  way = min(1.0, way * (1.0 + 1.2 * come * (1.0 - smoothstep(front.z - 160.0, front.z - 420.0, away))));
  float alpha = come * smoothstep(0.08, 0.9, way) * mix(0.55, 0.6, darkness) * (1.0 - 0.94 * quiet) * edge;
  pixel = vec4(mix(rest, high, way * way) * alpha, alpha * mix(1.0, 0.35, darkness));
}`

/** Steps a still picture has behind it. */
const GROWN = 420

export function createMould(gl: WebGL2RenderingContext): Mould | null {
  // Trails need more than eight bits. A GPU that cannot draw into them shows the map with its grains alone.
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null

  const link = (vertex: string, fragment: string, attribute?: string, feedback?: string) => {
    const program = gl.createProgram()
    if (!program) return null
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)
      if (!shader) return null
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    if (attribute) gl.bindAttribLocation(program, 0, attribute)
    if (feedback) gl.transformFeedbackVaryings(program, [feedback], gl.SEPARATE_ATTRIBS)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
    const places = new Map<string, WebGLUniformLocation | null>()
    return {
      program,
      at(name: string) {
        if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name))
        return places.get(name) ?? null
      },
    }
  }
  const [walk, feed, fade, words, look] = [
    link(WALK, LEAVE, 'walker', 'next'), link(FEED, CRUMB, 'meal'), link(SCREEN, FADE), link(WORDS, LIGHT, 'box'), link(SCREEN, LOOK),
  ]
  if (!walk || !feed || !fade || !words || !look) return null

  const array = (size: number, divisor = 0) => {
    const [vertices, buffer] = [gl.createVertexArray(), gl.createBuffer()]
    gl.bindVertexArray(vertices)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0)
    gl.vertexAttribDivisor(0, divisor)
    gl.bindVertexArray(null)
    return { vertices, buffer }
  }
  const fill = (buffer: WebGLBuffer | null, data: Float32Array) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_COPY)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
  }
  const surface = () => ({ texture: gl.createTexture(), frame: gl.createFramebuffer() })
  const shape = ({ texture, frame }: ReturnType<typeof surface>, deep: boolean) => {
    gl.bindTexture(gl.TEXTURE_2D, texture)
    if (deep) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, gridWidth, gridHeight, 0, gl.RED, gl.HALF_FLOAT, null)
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gridWidth, gridHeight, 0, gl.RED, gl.UNSIGNED_BYTE, null)
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ] as const) gl.texParameteri(gl.TEXTURE_2D, name, value)
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  let trails = [surface(), surface()] as const
  let walkers = [array(3), array(3)] as const
  const light = surface()
  const meals = array(3)
  const boxes = array(4, 1)
  const feedback = gl.createTransformFeedback()
  let [width, height, gridWidth, gridHeight] = [0, 0, 0, 0]
  let start: readonly [number, number] = [0, 0]
  let [mealCount, walkerCount, tick, left] = [0, 0, 0, 0]

  const read = (unit: number, texture: WebGLTexture | null) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, texture)
  }

  function settle(count: number) {
    walkerCount = count
    tick = 0
    const data = new Float32Array(count * 3)
    for (let index = 0; index < count; index += 1) {
      data.set([Math.random() * gridWidth, Math.random() * gridHeight, index * 2.399963], index * 3)
    }
    for (const { buffer } of walkers) fill(buffer, data)
    for (const trail of trails) shape(trail, true)
  }

  function step({ count, heat, reach, pointer }: MouldFrame) {
    const [from, to] = trails
    const [now, next] = walkers
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame)
    read(0, from.texture)
    gl.disable(gl.BLEND)
    gl.useProgram(fade!.program)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.useProgram(feed!.program)
    gl.uniform2f(feed!.at('size'), width, height)
    gl.uniform1f(feed!.at('reach'), reach)
    gl.uniform1fv(feed!.at('heat'), heat)
    gl.bindVertexArray(meals.vertices)
    gl.drawArrays(gl.POINTS, 0, mealCount)
    gl.bindVertexArray(null)
    gl.vertexAttrib3f(0, ...pointer, -2)
    gl.drawArrays(gl.POINTS, 0, 1)

    gl.useProgram(walk!.program)
    read(1, light.texture)
    gl.uniform1i(walk!.at('words'), 1)
    gl.uniform2f(walk!.at('grid'), gridWidth, gridHeight)
    gl.uniform1f(walk!.at('tick'), tick)
    gl.bindVertexArray(now.vertices)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, next.buffer)
    gl.beginTransformFeedback(gl.POINTS)
    gl.drawArrays(gl.POINTS, 0, Math.min(count, walkerCount))
    gl.endTransformFeedback()
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null)
    gl.bindVertexArray(null)
    trails = [to, from]
    walkers = [next, now]
    tick += 1
  }

  return {
    resize(nextWidth, nextHeight, { start: from, food, quiet }) {
      const sameSize = nextWidth === width && nextHeight === height
      ;[width, height] = [nextWidth, nextHeight]
      const scale = mouldGrid(width, height)
      ;[gridWidth, gridHeight] = [Math.round(width * scale), Math.round(height * scale)]
      start = from
      // A new line on the map changes the food. Only a new size starts the mould over.
      if (!sameSize) walkerCount = 0
      mealCount = food.length
      fill(meals.buffer, new Float32Array(food.flat()))
      fill(boxes.buffer, new Float32Array(quiet.flat()))
      shape(light, false)
      gl.viewport(0, 0, gridWidth, gridHeight)
      gl.enable(gl.BLEND)
      gl.blendEquation(gl.MAX)
      gl.useProgram(words.program)
      gl.uniform2f(words.at('size'), width, height)
      gl.bindVertexArray(boxes.vertices)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, quiet.length)
      gl.blendEquation(gl.FUNC_ADD)
      gl.bindVertexArray(null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    },
    draw(frame) {
      if (!walkerCount) settle(frame.count)
      gl.viewport(0, 0, gridWidth, gridHeight)
      let steps = Math.max(0, GROWN - tick)
      if (frame.delta) [steps, left] = mouldSteps(frame.delta, left)
      for (let index = 0; index < steps; index += 1) step(frame)

      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.useProgram(look.program)
      read(1, light.texture)
      read(0, trails[0].texture)
      const { rest, high } = coloursFor(frame.dark)
      gl.uniform1i(look.at('words'), 1)
      gl.uniform2f(look.at('size'), width, height)
      gl.uniform3fv(look.at('rest'), rest)
      gl.uniform3fv(look.at('high'), high)
      gl.uniform1f(look.at('darkness'), frame.dark ? 1 : 0)
      gl.uniform3f(look.at('front'), ...start, frame.delta ? Math.max(0, tick - 40) * 5 : 9_999)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}
