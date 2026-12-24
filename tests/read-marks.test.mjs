import assert from "node:assert/strict";
import test from "node:test";
import { addDone, parseDone, readMarksCss } from "../src/components/article/read-marks.ts";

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
  assert.match(readMarksCss(["/notes/ok"], "Đã đọc"), /\.blog-card__link:is\(\[href\$="\/notes\/ok"\]\).*--read:"Đã đọc"/);
});
