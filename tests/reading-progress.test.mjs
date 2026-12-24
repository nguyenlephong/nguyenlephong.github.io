import assert from "node:assert/strict";
import test from "node:test";
import {
  parseEntries,
  upsertEntry,
  latestResumable,
  minutesLeft
} from "../src/components/article/reading-progress.ts";

const DAY = 24 * 60 * 60 * 1000;
const entry = (path, progress, at, kind = "notes") => ({ path, title: path, kind, minutes: 10, progress, at });

test("reading progress keeps one recent entry per article and drops finished, stale or broken ones", () => {
  const now = 100 * DAY;

  const stored = JSON.stringify([entry("/vi/notes/a", 0.4, now - DAY), entry("/vi/notes/old", 0.5, now - 60 * DAY), { path: 1 }]);
  assert.deepEqual(parseEntries(stored, now).map((e) => e.path), ["/vi/notes/a"], "stale and malformed entries go");
  assert.deepEqual(parseEntries("not json", now), []);

  let list = upsertEntry([], entry("/vi/notes/a", 0.2, now));
  list = upsertEntry(list, entry("/vi/notes/b", 0.5, now + 1));
  list = upsertEntry(list, entry("/vi/notes/a", 0.6, now + 2));
  assert.deepEqual(list.map((e) => [e.path, e.progress]), [["/vi/notes/a", 0.6], ["/vi/notes/b", 0.5]], "newest first, one per path");
  assert.deepEqual(upsertEntry(list, entry("/vi/notes/a", 0.95, now + 3)).map((e) => e.path), ["/vi/notes/b"], "finished leaves");

  const many = Array.from({ length: 20 }, (_, i) => entry(`/en/blog/x/${i}`, 0.5, now + i)).reduce(upsertEntry, []);
  assert.equal(many.length, 12, "capped");

  const mixed = [entry("/en/notes/z", 0.03, now), entry("/en/blog/y", 0.5, now, "blog"), entry("/vi/notes/w", 0.5, now), entry("/en/notes/v", 0.5, now)];
  assert.equal(latestResumable(mixed, "notes", "en")?.path, "/en/notes/v", "skips barely started, other kind, other locale");
  assert.equal(minutesLeft({ minutes: 10, progress: 0.75 }), 3);
  assert.equal(minutesLeft({ minutes: 3, progress: 0.89 }), 1, "never says 0 min left");
});
