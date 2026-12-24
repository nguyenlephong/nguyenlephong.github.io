import assert from "node:assert/strict";
import test from "node:test";
import { pickVisitLine, parseSeen } from "../src/components/notes/start-line-rotation.ts";

const slugs = ["a", "b", "c"];

test("a first visit keeps the page's own line and remembers it", () => {
  assert.deepEqual(pickVisitLine(slugs, [], "a"), { slug: "a", seen: ["a"] });
});

test("a returning reader gets a line they have not seen", () => {
  assert.deepEqual(pickVisitLine(slugs, ["a"], "a", () => 0), { slug: "b", seen: ["a", "b"] });
  assert.deepEqual(pickVisitLine(slugs, ["a", "b"], "a", () => 0.99), { slug: "c", seen: ["a", "b", "c"] });
});

test("after a full round the deck starts over without repeating the last line", () => {
  for (const r of [0, 0.5, 0.99]) {
    const pick = pickVisitLine(slugs, ["a", "b", "c"], "a", () => r);
    assert.notEqual(pick.slug, "c");
    assert.deepEqual(pick.seen, [pick.slug]);
  }
});

test("stored data that is not a map of slug lists reads as empty", () => {
  assert.deepEqual(parseSeen(null), {});
  assert.deepEqual(parseSeen("not json"), {});
  assert.deepEqual(parseSeen("[1,2]"), {});
  assert.deepEqual(parseSeen('{"vi":["a",3],"en":"x"}'), { vi: ["a"], en: [] });
});
