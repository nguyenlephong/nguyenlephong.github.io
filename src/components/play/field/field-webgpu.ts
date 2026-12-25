/// <reference types="@webgpu/types" />
import { coloursFor, packHills, ROWS, type FieldRenderer } from './field-renderer'

const MAX_POINTS = 44_000
const UNIFORM_FLOATS = 24 + 48

// Every point keeps its own height, speed and heat between frames, so the ground has weight:
// it lags behind the reader's hand and overshoots a little when a hill moves.
const SHARED = /* wgsl */ `
struct Frame {
  size: vec2f, dpr: f32, time: f32,
  delta: f32, still: f32, dark: f32, count: f32,
  pulse: vec4f,
  pointer: vec4f,
  rest: vec4f,
  high: vec4f,
  hills: array<vec4f, 12>,
}
struct Point { height: f32, speed: f32, push: f32, heat: f32 }
@group(0) @binding(0) var<uniform> frame: Frame;

fn noise(n: f32) -> f32 { return fract(sin(n * 12.9898) * 43758.5453); }
/* Where a point lives: across (-1.12 to 1.12 of the window) and depth. Any first part of the points covers it all. */
fn home(index: u32) -> vec2f {
  let row = f32(index % ${ROWS}u);
  let across = fract(f32(index / ${ROWS}u) * 0.61803399 + row * 0.3719);
  let depth = 1.0 / mix(1.06, 0.105, pow(row / ${ROWS - 1}.0, 0.86));
  return vec2f((across * 2.0 - 1.0) * 1.12, depth);
}
fn ground(x: f32, depth: f32) -> f32 {
  let t = frame.time;
  var height = 0.05 * sin(x * 1.7 + t * 0.55) + 0.04 * sin(depth * 2.6 - t * 0.7 + x * 0.6) + 0.025 * sin(x * 4.3 - t * 0.9 + depth);
  for (var i = 0u; i < 12u; i++) {
    let hill = frame.hills[i];
    if (hill.y != 0.0) {
      let across = (x - hill.x) / max(hill.z, 0.01);
      let along = (depth - ${1.75}) / 0.62;
      height += hill.y * exp(-across * across - along * along);
    }
  }
  return height;
}
`

const COMPUTE = /* wgsl */ `${SHARED}
@group(0) @binding(1) var<storage, read_write> points: array<Point>;
@compute @workgroup_size(64) fn settle(@builtin(global_invocation_id) id: vec3u) {
  let index = id.x;
  if (index >= u32(frame.count)) { return; }
  let at = home(index);
  let x = at.x * at.y;
  var point = points[index];
  let goal = ground(x, at.y);
  if (frame.still > 0.5) {
    points[index] = Point(goal, 0.0, 0.0, 0.0);
    return;
  }
  let dt = min(frame.delta, 0.033);
  let stiff = mix(34.0, 120.0, noise(f32(index)));
  point.speed += ((goal - point.height) * stiff - point.speed * sqrt(stiff) * 1.15) * dt;

  let away = vec2f(x - frame.pulse.y, (at.y - ${1.75}) * 1.3);
  let ring = (length(away) - frame.pulse.x * 2.6) / 0.2;
  point.speed += exp(-ring * ring) * frame.pulse.z * exp(-frame.pulse.x * 1.4) * 26.0 * dt;

  /* The pointer parts the points like a hand through grass. */
  let screen = vec2f(at.x, 0.05 - (1.05 - point.height) / at.y);
  let gap = (screen - frame.pointer.xy) * vec2f(frame.size.x / frame.size.y, 1.0);
  let near = exp(-dot(gap, gap) / 0.02);
  point.push += (sign(gap.x) * near * 0.05 - point.push) * min(1.0, dt * 7.0);

  point.height += point.speed * dt;
  point.heat = max(point.heat * exp(-dt * 1.7), min(abs(point.speed) * 0.55 + near * 0.5, 1.0));
  points[index] = point;
}`

const RENDER = /* wgsl */ `${SHARED}
@group(0) @binding(1) var<storage, read> points: array<Point>;
struct Out { @builtin(position) position: vec4f, @location(0) corner: vec2f, @location(1) colour: vec4f }
@vertex fn vertex(@builtin(vertex_index) v: u32, @builtin(instance_index) index: u32) -> Out {
  let at = home(index);
  let point = points[index];
  let corner = vec2f(f32(v & 1u), f32(v >> 1u)) * 2.0 - 1.0;
  let centre = vec2f(at.x + point.push, 0.05 - (1.05 - point.height) / at.y);
  let raised = clamp(abs(point.height) * 1.5 - 0.12, 0.0, 1.0);
  let glow = max(raised, point.heat);
  let size = (0.75 + 1.15 / at.y + glow * 0.9) * frame.dpr;
  let fog = smoothstep(9.5, 2.2, at.y) * smoothstep(0.93, 1.25, at.y + 0.18);
  let twinkle = 0.75 + 0.25 * sin(frame.time * 1.3 + noise(f32(index)) * 40.0);
  let alpha = fog * twinkle * mix(mix(0.34, 0.3, frame.dark), 0.95, glow);
  var out: Out;
  out.position = vec4f(centre + corner * size * 2.0 / (frame.size * frame.dpr), 0.0, 1.0);
  out.corner = corner;
  out.colour = vec4f(mix(frame.rest.rgb, frame.high.rgb, glow), alpha);
  return out;
}
@fragment fn fragment(in: Out) -> @location(0) vec4f {
  let alpha = in.colour.a * smoothstep(1.0, 0.55, length(in.corner));
  /* Light adds up on the dark page and covers on the light one. */
  return vec4f(in.colour.rgb * alpha, alpha * mix(1.0, 0.35, frame.dark));
}`

export async function createWebGpuField(canvas: OffscreenCanvas, onLost: () => void): Promise<FieldRenderer | null> {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'low-power' })
  if (!adapter) return null
  const device = await adapter.requestDevice()
  const format = navigator.gpu.getPreferredCanvasFormat()
  const compute = device.createShaderModule({ code: COMPUTE })
  const render = device.createShaderModule({ code: RENDER })
  const blend: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' }
  // Compiled off this thread too; a shader the driver rejects throws here and WebGL2 takes over.
  const [mover, painter] = await Promise.all([
    device.createComputePipelineAsync({ layout: 'auto', compute: { module: compute } }),
    device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: { module: render },
      fragment: { module: render, targets: [{ format, blend: { color: blend, alpha: blend } }] },
      primitive: { topology: 'triangle-strip' },
    }),
  ])
  // Only now: a canvas that has given out a WebGPU context can no longer give out a WebGL one.
  const context = canvas.getContext('webgpu') as GPUCanvasContext | null
  if (!context) return null
  context.configure({ device, format, alphaMode: 'premultiplied' })
  void device.lost.then(onLost)

  const uniforms = device.createBuffer({ size: UNIFORM_FLOATS * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  const points = device.createBuffer({ size: MAX_POINTS * 16, usage: GPUBufferUsage.STORAGE })
  const bind = (pipeline: GPUComputePipeline | GPURenderPipeline) =>
    device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: uniforms } },
        { binding: 1, resource: { buffer: points } },
      ],
    })
  const [moverGroup, painterGroup] = [bind(mover), bind(painter)]
  const data = new Float32Array(UNIFORM_FLOATS)
  let size: readonly [number, number, number] = [1, 1, 1]

  return {
    resize(width, height, dpr) {
      size = [width, height, dpr]
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    },
    draw({ time, delta, still, dark, count, hills, pulse, pointer }) {
      const { rest, high } = coloursFor(dark)
      data.set([...size, time, delta, still ? 1 : 0, dark ? 1 : 0, count])
      data.set([pulse.age, (pulse.x * 2 - 1) * 1.75, pulse.strength, 0, pointer.x, pointer.y, 0, 0, ...rest, 1, ...high, 1], 8)
      packHills(hills, data, 24)
      device.queue.writeBuffer(uniforms, 0, data)

      const encoder = device.createCommandEncoder()
      const move = encoder.beginComputePass()
      move.setPipeline(mover)
      move.setBindGroup(0, moverGroup)
      move.dispatchWorkgroups(Math.ceil(count / 64))
      move.end()
      const paint = encoder.beginRenderPass({
        colorAttachments: [
          { view: context.getCurrentTexture().createView(), clearValue: [0, 0, 0, 0], loadOp: 'clear', storeOp: 'store' },
        ],
      })
      paint.setPipeline(painter)
      paint.setBindGroup(0, painterGroup)
      paint.draw(4, count)
      paint.end()
      device.queue.submit([encoder.finish()])
    },
  }
}
