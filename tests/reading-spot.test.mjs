import assert from "node:assert/strict";
import test from "node:test";
import { lineAt, spotAt } from "../src/components/reading/reading-spot.ts";

const english = [100, 300, 700, 900];
const vietnamese = [100, 400, 1000, 1400];

test("the same share of the same section is found in a longer version", () => {
  assert.deepEqual(spotAt(500, english), { at: 1.5, sections: 3 });
  assert.equal(lineAt(spotAt(500, english), vietnamese), 700);
  assert.equal(lineAt(spotAt(300, english), vietnamese), 400);
});

test("both ends hold, also past the end and with an empty section", () => {
  assert.equal(lineAt(spotAt(100, english), vietnamese), 100);
  assert.equal(lineAt(spotAt(5000, english), vietnamese), 1400);
  assert.ok(Number.isFinite(spotAt(100, [100, 100, 300]).at));
});

test("a version divided differently gets the same share of the whole", () => {
  assert.equal(lineAt({ at: 1, sections: 2 }, [0, 100, 200, 300, 400]), 200);
  assert.equal(lineAt({ at: 0.5, sections: 1 }, [0, 100, 200]), 100);
});
