import assert from "node:assert/strict";
import test from "node:test";
import { fitsReadingTime, READING_TIMES, toReadingTime } from "../src/components/explorer/reading-time.ts";

test("every reading time belongs to exactly one choice", () => {
  for (let minutes = 1; minutes <= 30; minutes += 1) {
    assert.equal(READING_TIMES.filter((time) => fitsReadingTime(minutes, time)).length, 1, String(minutes));
  }
  assert.ok(fitsReadingTime(5, "5") && fitsReadingTime(6, "10") && fitsReadingTime(10, "10") && fitsReadingTime(11, "more"));
});

test("an unknown value in the address is no filter", () => {
  assert.equal(toReadingTime("7"), null);
  assert.equal(toReadingTime(null), null);
  assert.equal(toReadingTime("10"), "10");
});
