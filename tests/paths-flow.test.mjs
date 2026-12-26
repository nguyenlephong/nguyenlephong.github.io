import assert from "node:assert/strict";
import test from "node:test";
import { easeHave, easeStreams, grainsFor, holdStreams, MAX_LINES, mouldGrid, mouldSteps, ratioFor, spreadFood } from "../src/components/paths/flow/flow-state.ts";
import { readFileSync } from "node:fs";

const run = (frames, row, from = [], seconds = 1) => {
  let streams = from;
  for (let i = 0; i < frames; i++) streams = easeStreams(streams, 3, row, seconds / frames);
  return streams;
};

test("the line in hand warms up and runs ahead, the others cool down and never run back", () => {
  const calm = run(60, -1);
  assert.equal(new Set(calm.map(({ heat }) => heat)).size, 1);
  const picked = run(60, 1, calm);
  assert.ok(picked[1].heat > 0.95 && picked[0].heat < 0.05);
  assert.ok(picked[1].travelled - calm[1].travelled > 2 * (picked[0].travelled - calm[0].travelled));
  assert.ok(picked[0].travelled > calm[0].travelled);
});

test("the streams get as warm at 30 frames a second as at 120, and as far within a pixel", () => {
  const [slow, fast] = [run(30, 1), run(120, 1)];
  slow.forEach((stream, row) => {
    assert.ok(Math.abs(stream.heat - fast[row].heat) < 1e-9);
    assert.ok(Math.abs(stream.travelled - fast[row].travelled) < 1);
  });
  assert.ok(Math.abs(easeHave(1, 0.2, 5) - 0.2) < 1e-9);
});

test("with motion off a pick changes the light and moves no grain", () => {
  const [calm, picked] = [holdStreams(3, -1), holdStreams(3, 1)];
  assert.deepEqual(picked.map(({ travelled }) => travelled), calm.map(({ travelled }) => travelled));
  assert.deepEqual(picked.map(({ heat }) => heat), [0, 1, 0]);
});

test("the shader has room for every line of the map and the reader's own, and a phone draws fewer grains", () => {
  const { paths } = JSON.parse(readFileSync("src/content/reading-paths.json", "utf8"));
  assert.ok(paths.length + 1 <= MAX_LINES);
  assert.ok(grainsFor(375) < grainsFor(1280));
  assert.equal(ratioFor(375, 800, 3), 1.5);
  assert.ok(ratioFor(2560, 1440, 2) ** 2 * 2560 * 1440 <= 3_500_001);
});

test("every article gets a place on the ground, the same one each time and never under words", () => {
  const words = [[100, 100, 400, 60], [900, 300, 80, 20]];
  const food = spreadFood(300, 1500, 1000, words);
  assert.deepEqual(food, spreadFood(300, 1500, 1000, words));
  assert.ok(food.length > 270 && food.length < 300);
  for (const [x, y, line] of food) {
    assert.equal(line, -1);
    assert.ok(x >= 0 && x < 1500 && y >= 0 && y < 1000);
    assert.ok(!words.some(([left, top, w, h]) => x > left && x < left + w && y > top && y < top + h));
  }
  // No quarter of the ground is left empty.
  for (const [left, top] of [[0, 0], [750, 0], [0, 500], [750, 500]]) {
    assert.ok(food.filter(([x, y]) => x >= left && x < left + 750 && y >= top && y < top + 500).length > 50);
  }
});

test("the mould takes the same steps a second at any frame rate, and its grid has a ceiling", () => {
  for (const rate of [30, 60, 120, 144]) {
    let [total, left] = [0, 0];
    for (let frame = 0; frame < rate; frame++) {
      const [steps, rest] = mouldSteps(1 / rate, left);
      total += steps;
      left = rest;
    }
    assert.ok(Math.abs(total - 60) <= 1, `${rate} Hz took ${total}`);
  }
  assert.equal(mouldSteps(5, 0)[0], 3);
  assert.equal(mouldGrid(400, 600), 0.6);
  assert.ok(mouldGrid(3840, 1600) ** 2 * 3840 * 1600 <= 420_001);
});
