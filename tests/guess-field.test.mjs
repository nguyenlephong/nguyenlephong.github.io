import assert from "node:assert/strict";
import test from "node:test";
import { easeHills, nextCount, pointsFor } from "../src/components/play/field/field-state.ts";

const hill = (x, height, width = 0.1) => ({ x, height, width });

test("a hill walks to its new place at the same pace whatever the frame rate", () => {
  const run = (frames) => {
    let hills = [hill(0, 1)];
    for (let i = 0; i < frames; i++) hills = easeHills(hills, [hill(1, 1)], 0.6 / frames);
    return hills[0].x;
  };
  assert.ok(run(18) > 0.9 && run(18) < 1);
  assert.ok(Math.abs(run(18) - run(72)) < 1e-9);
});

test("a new hill grows in place and a removed one sinks in place, then leaves", () => {
  const [grown] = easeHills([], [hill(0.3, 1)], 0.1);
  assert.equal(grown.x, 0.3);
  assert.ok(grown.height > 0 && grown.height < 1);

  const sinking = easeHills([hill(0.3, 1), hill(0.7, 1)], [hill(0.3, 1)], 0.1);
  assert.equal(sinking[1].x, 0.7);
  assert.ok(sinking[1].height < 1);
  assert.equal(easeHills([hill(0.7, 1)], [], 5).length, 0);
});

test("a slow device gets fewer points, down to a floor", () => {
  assert.equal(nextCount(pointsFor(1280), 16), pointsFor(1280));
  assert.equal(nextCount(pointsFor(1280), 40), pointsFor(1280) / 2);
  assert.equal(nextCount(5_500, 200), 5_500);
});

test("the blind crowd lands where the sum says, and is the same crowd every time", async () => {
  const { playBlind } = await import("../src/components/play/lab/blind.ts");
  // An answer in the middle is missed by a quarter of the slider on average, one at the end by half.
  const crowd = playBlind([0.5, 1], 0.375, 50_000);
  assert.ok(Math.abs(crowd.average - 0.375) < 0.005);
  assert.ok(Math.abs(crowd.beaten - 0.5) < 0.02);
  assert.equal(crowd.bins.reduce((sum, size) => sum + size, 0), 50_000);
  assert.deepEqual(playBlind([0.5, 1], 0.375, 50_000), crowd);
});

test("the map of answers runs from the smallest to the largest, one cell per step", async () => {
  const { mapCombos } = await import("../src/components/play/lab/combos.ts");
  const span = (min, max, step) => ({ min, max, step });
  const { columns, rows, tones } = mapCombos(span(1, 3, 1), span(0, 1, 1), (x, y) => x * 10 ** (y * 6));
  assert.deepEqual([columns, rows], [3, 2]);
  assert.deepEqual(tones, [0, 0.2, 0.4, 0.6, 0.8, 1]);
  assert.equal(mapCombos(span(0, 1000, 1), span(0, 1000, 1), () => 5).tones.length, 40 * 22);
});

test("the map only asks for numbers the sliders can stand on", async () => {
  const { mapCombos } = await import("../src/components/play/lab/combos.ts");
  const months = { min: 1, max: 120, step: 1 };
  const rate = { min: 0.5, max: 9.75, step: 0.05 };
  mapCombos(months, rate, (x, y) => {
    assert.ok(Number.isInteger(x), `${x} months`);
    assert.equal(y, Number((Math.round(y / 0.05) * 0.05).toFixed(6)));
    return x * y;
  });
});

test("the slider covers two octaves, and a place past its end stays on it", async () => {
  const { pitchOf } = await import("../src/components/play/sound.ts");
  assert.deepEqual([0, 0.5, 1, 3].map(pitchOf), [220, 440, 880, 880]);
});
