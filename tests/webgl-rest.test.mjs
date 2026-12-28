import assert from "node:assert/strict";
import test from "node:test";
import "./helpers/project-modules.mjs";

const { createFramePace, RESTING_MS, tempo } = await import("../src/components/webgl/frame-pace.ts");
const { createParticleEngine } = await import("../src/components/webgl/particle-engine.ts");

/** A screen at 60 Hz whose time only moves when a test says so. */
function fakeScreen(t) {
  let now = 1_000;
  let frames = [];
  let timers = [];
  t.mock.method(performance, "now", () => now);
  t.mock.method(globalThis, "setTimeout", (run, wait) => timers.push({ run, due: now + wait }));
  const before = [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame];
  globalThis.requestAnimationFrame = (run) => frames.push(run);
  globalThis.cancelAnimationFrame = () => {
    frames = [];
  };
  t.after(() => {
    [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame] = before;
  });
  return {
    pass(ms) {
      for (const end = now + ms; now < end; ) {
        now += 1000 / 60;
        const due = timers.filter((timer) => timer.due <= now);
        timers = timers.filter((timer) => timer.due > now);
        due.forEach(({ run }) => run());
        frames.splice(0).forEach((run) => run(now));
      }
    },
    /** Nothing is asked of the browser any more: no frame, no timer. */
    asleep: () => frames.length === 0 && timers.length === 0
  };
}

function startEngine(t, settings = {}) {
  const screen = fakeScreen(t);
  const drawn = [];
  const canvas = { getContext: () => ({}), addEventListener() {}, removeEventListener() {} };
  const scene = () => ({ resize() {}, draw: (frame) => drawn.push(frame), pointerMove() {}, pointerLeave() {}, destroy() {} });
  const engine = createParticleEngine(canvas, scene, { reducedTime: 12.5, dark: false, reducedMotion: false, active: true, ...settings });
  engine.apply({ type: "resize", width: 1280, height: 800, dpr: 1 });
  return { screen, drawn, apply: engine.apply };
}

const WAKERS = {
  scroll: { type: "scroll", progress: 0.5, userScroll: true },
  pointer: { type: "pointer", sample: {} },
  "a new size": { type: "resize", width: 800, height: 600, dpr: 1 },
  "coming back to the tab": { type: "activity", active: true }
};

test("the tempo is full while the reader is near, then eases to a stop without a jerk", () => {
  assert.equal(tempo(0), 1);
  assert.equal(tempo(RESTING_MS - 3_000), 1);
  assert.equal(tempo(RESTING_MS), 0);
  assert.equal(tempo(RESTING_MS * 9), 0);
  for (let quiet = RESTING_MS - 3_000; quiet < RESTING_MS; quiet += 16) {
    const drop = tempo(quiet) - tempo(quiet + 16);
    assert.ok(drop >= 0 && drop < 0.02, `drops ${drop} at ${quiet} ms`);
  }
});

test("a particle backdrop left alone comes to a stop and asks for no more frames", (t) => {
  const { screen, drawn } = startEngine(t);
  screen.pass(RESTING_MS - 5_000);
  const before = drawn.length;
  screen.pass(1_000);
  assert.ok(drawn.length - before > 10, "still moving before its rest");
  screen.pass(5_000);
  assert.ok(screen.asleep());
  assert.ok(drawn.at(-1).elapsed - drawn.at(-2).elapsed < 0.001, "it slowed down, it was not cut off");
});

for (const [name, message] of Object.entries(WAKERS)) {
  test(`${name} wakes a backdrop, and it goes on from the picture it stopped at`, (t) => {
    const { screen, drawn, apply } = startEngine(t);
    screen.pass(RESTING_MS + 1_000);
    const stopped = drawn.at(-1).elapsed;
    const count = drawn.length;
    screen.pass(600_000);
    assert.equal(drawn.length, count, "nothing drawn for ten minutes");

    apply(message);
    screen.pass(100);
    assert.ok(drawn.length > count, "it moves again");
    const jump = drawn[count].elapsed - stopped;
    assert.ok(jump < 0.06, `jumped ${jump} s`);
    screen.pass(1_000);
    assert.ok(drawn.at(-1).elapsed - stopped > 0.8, "at full speed");
    screen.pass(RESTING_MS);
    assert.ok(screen.asleep(), "and rests again");
  });
}

test("time spent in another tab does not count", (t) => {
  const { screen, drawn, apply } = startEngine(t);
  screen.pass(2_000);
  apply({ type: "activity", active: false });
  const left = drawn.at(-1).elapsed;
  screen.pass(120_000);
  apply({ type: "activity", active: true });
  assert.ok(drawn.at(-1).elapsed - left < 0.06);
});

test("with motion off nothing wakes it: every picture is the still one", (t) => {
  const { screen, drawn, apply } = startEngine(t, { reducedMotion: true });
  apply(WAKERS.pointer);
  apply(WAKERS.scroll);
  screen.pass(1_000);
  assert.ok(screen.asleep());
  assert.ok(drawn.length > 0 && drawn.every(({ elapsed }) => elapsed === 12.5));
});

test("the grounds of /paths and /guess rest and go on the same way", (t) => {
  const screen = fakeScreen(t);
  const clocks = [];
  const pace = createFramePace((clock) => clocks.push(clock), () => {});
  pace.set({ ready: true });
  pace.wake();
  screen.pass(RESTING_MS + 1_000);
  assert.ok(screen.asleep());
  assert.ok(clocks.at(-1) - clocks.at(-2) < 0.001);
  const [stopped, count] = [clocks.at(-1), clocks.length];
  screen.pass(600_000);
  pace.wake();
  screen.pass(100);
  assert.ok(clocks.length > count);
  assert.ok(clocks[count] - stopped < 0.06);
});
