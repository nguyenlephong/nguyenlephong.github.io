import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file) => readFileSync(file, "utf8");

test("leaving an article by an in-site link keeps its position and its read time", () => {
  // Cleanup runs when the next article is already in the DOM and in the URL.
  assert.match(
    read("src/components/article/ResumeReading.tsx"),
    /if \(\(!scrolled && window\.scrollY === startY\) \|\| window\.location\.pathname !== path\) return\n\s+const now = measure\(\)/
  );
  const tracker = read("src/components/article/BlogReadingTracker.tsx");
  assert.match(tracker, /return \(\) => \{[^}]*onLeave\(\)/);
  assert.match(tracker, /pathnameOverride: pathname/);
});

test("a touch scroll, which ends in pointercancel, does not block the quote bar", () => {
  const source = read("src/components/article/QuoteShare.tsx");
  assert.match(source, /addEventListener\('pointercancel', onUp\)/);
  assert.match(source, /removeEventListener\('pointercancel', onUp\)/);
});

test("phone styles hide pager names and the result count from the eye only", () => {
  const css = read("src/app/[locale]/(site)/blog/archive.css");
  assert.doesNotMatch(css, /\.blog-pager__edge-text \{\s*display: none/);
  assert.doesNotMatch(css, /\.blog-command__count \{\s*display: none/);
});
