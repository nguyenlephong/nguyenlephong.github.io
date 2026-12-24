import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export async function readAll(...relativePaths) {
  const sources = await Promise.all(
    relativePaths.map((relativePath) => readFile(relativePath, "utf8"))
  );
  return sources.join("\n");
}

/** Every module the particle backdrops run through, main thread and worker. */
export function readParticleRuntime() {
  return readAll(
    "src/components/webgl/ScrollParticleRenderer.ts",
    "src/components/motion/loadGsap.ts",
    "src/components/webgl/particle-engine.ts",
    "src/components/webgl/particle-gl.ts",
    "src/components/webgl/particle-worker-host.ts"
  );
}

/**
 * The WebGL context must be created off the main thread when the browser
 * supports it: the first context in a page blocks its thread for hundreds of
 * milliseconds, which showed up as Total Blocking Time.
 */
export function assertWorkerRendering(backdrop, renderer, sceneName) {
  assert.match(
    backdrop,
    new RegExp(
      `new Worker\\(\\s*new URL\\("\\.\\./webgl/scenes/${sceneName}\\.worker", import\\.meta\\.url\\)`
    ),
    "worker URL must stay extensionless so Turbopack bundles it as a worker"
  );
  assert.doesNotMatch(backdrop, /type: "module"/, "Turbopack worker bootstrap needs a classic worker");
  assert.match(renderer, /canvas\.transferControlToOffscreen\(\)/);
  assert.match(renderer, /typeof OffscreenCanvas !== "undefined"/);
  assert.match(renderer, /linkInlineEngine\(canvas, options, settings\)/);
  assert.match(renderer, /hostParticleWorker/);
  assert.doesNotMatch(
    backdrop,
    /window\.|document\.|getBoundingClientRect|matchMedia/,
    "scene code runs inside the worker and must not touch the DOM"
  );
}

/** The renderer both backdrops share: frame caps, scroll sync, reduced motion, theme and visibility. */
export function assertParticleRenderer(renderer) {
  assert.match(renderer, /getContext\("webgl"/);
  assert.match(renderer, /gl\.drawArrays\(gl\.POINTS, 0, vertexCount\)/);
  assert.match(renderer, /const TARGET_FRAME_MS = 1000 \/ 24/);
  assert.match(renderer, /const ACTIVE_SCROLL_MS = 180/);
  assert.match(
    renderer,
    /return clamp\(-rect\.top \/ scrollableHeight, 0, 1\)/
  );
  assert.match(
    renderer,
    /performance\.now\(\) < scrollActiveUntil \? 0 : TARGET_FRAME_MS/
  );
  assert.match(
    renderer,
    /scrollActiveUntil = performance\.now\(\) \+ ACTIVE_SCROLL_MS/
  );
  assert.match(renderer, /powerPreference: "low-power"/);
  assert.match(renderer, /requestIdleCallback/);
  assert.match(renderer, /prefers-reduced-motion: reduce/);
  assert.match(renderer, /new IntersectionObserver/);
  assert.match(renderer, /new MutationObserver\(onThemeChange\)/);
  assert.match(renderer, /visibilitychange/);
  assert.match(renderer, /attributeFilter: \["data-theme"\]/);
  assert.match(
    renderer,
    /canvas\.closest<HTMLElement>\(options\.rootSelector\)/
  );
  assert.match(renderer, /window\.addEventListener\("scroll", onScroll/);
  assert.match(renderer, /\(hover: hover\) and \(pointer: fine\)/);
  assert.match(
    renderer,
    /window\.addEventListener\("pointermove", onPointerMove/
  );
  assert.match(
    renderer,
    /gl\.bufferData\(gl\.ARRAY_BUFFER, data, gl\.STATIC_DRAW\)/
  );
  assert.match(renderer, /scheduler\.request\(renderFrame\)/);
  assert.match(renderer, /const readScrollProgress = \(\) =>/);
  assert.match(
    renderer,
    /gl\.uniform1f\(uniforms\.uScroll, frame\.scrollProgress\)/
  );
}
