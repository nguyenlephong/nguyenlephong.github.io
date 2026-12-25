import assert from "node:assert/strict";
import test from "node:test";
import { addDone, newMarksCss, parseDone, parseVisits, readMarksCss, visitOn } from "../src/components/article/read-marks.ts";

test("a finished article is kept once, newest first, without its locale", () => {
  const one = addDone([], "/vi/notes/thoat-no-thong-minh");
  const two = addDone(one, "/en/blog/ai/ai-agents-next-frontier/");
  assert.deepEqual(two, ["/blog/ai/ai-agents-next-frontier", "/notes/thoat-no-thong-minh"]);
  assert.deepEqual(addDone(two, "/en/notes/thoat-no-thong-minh"), ["/notes/thoat-no-thong-minh", "/blog/ai/ai-agents-next-frontier"]);
  assert.deepEqual(addDone(two, "/vi/paths"), two);
});

test("only article paths reach the style sheet", () => {
  assert.deepEqual(parseDone('["/notes/a\\"]{}*{display:none}", 3, "/notes/ok"]'), ["/notes/ok"]);
  assert.deepEqual(parseDone("not json"), []);
  assert.deepEqual(parseDone(null), []);
  assert.equal(readMarksCss([], "Read"), "");
  const css = readMarksCss(["/notes/ok"], "Đã đọc");
  assert.match(css, /\.blog-card__link:is\(\[href\$="\/notes\/ok"\]\).*--read:"Đã đọc"/);
  assert.match(css, /\.paths__map i:is\(\[data-stop="\/notes\/ok"\]\)\{--read-fill/);
});

test("cards dated after the previous visit are new, for the whole day of this one", () => {
  const first = visitOn("2026-12-29", null);
  assert.equal(newMarksCss(first, "New"), "");
  const back = visitOn("2027-01-01", first);
  assert.deepEqual(back, { latest: "2027-01-01", previous: "2026-12-29" });
  assert.equal(visitOn("2027-01-01", back), back);
  const css = newMarksCss(back, "New");
  assert.deepEqual(css.match(/\d{4}-\d\d-\d\d/g), ["2027-01-01", "2026-12-31", "2026-12-30"]);
  assert.equal(newMarksCss(visitOn("2027-06-01", back), "New"), "");
  assert.equal(newMarksCss({ latest: "2026-12-01", previous: "2026-12-09" }, "New"), "");
});

test("a stored visit that is not a day is dropped", () => {
  assert.equal(parseVisits('{"latest":"\\"]{}"}'), null);
  assert.equal(parseVisits("not json"), null);
  assert.deepEqual(parseVisits('{"latest":"2026-12-24","previous":"x"}'), { latest: "2026-12-24" });
});
