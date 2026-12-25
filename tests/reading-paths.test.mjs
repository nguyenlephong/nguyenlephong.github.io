import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import "./helpers/project-modules.mjs";

const { listReadingPaths, mapLines, readingPathCopy } = await import(new URL("../src/lib/content/reading-paths.ts", import.meta.url));
const { default: sitemap } = await import(new URL("../src/app/sitemap.ts", import.meta.url));

test("every reading path leads to published articles in both languages", () => {
  const [en, vi] = [listReadingPaths("en"), listReadingPaths("vi")];
  assert.deepEqual(en.map(({ id }) => id), vi.map(({ id }) => id));
  assert.equal(new Set(en.map(({ id }) => id)).size, en.length);
  for (const path of [...en, ...vi]) {
    assert.ok(path.situation && path.stops.length >= 3, path.id);
    assert.equal(new Set(path.stops.map(({ slug }) => slug)).size, path.stops.length, path.id);
    for (const { slug, title, reason, minutes } of path.stops) assert.ok(title && reason && minutes > 0, slug);
  }
  assert.deepEqual(Object.keys(readingPathCopy("en")), Object.keys(readingPathCopy("vi")));
});

test("the paths page is in the sitemap for the languages it is written in", () => {
  const urls = sitemap().map(({ url }) => new URL(url).pathname).filter((path) => path.endsWith("/paths"));
  assert.deepEqual(urls.sort(), ["/en/paths", "/vi/paths"]);
});

test("the paths page, the next stop and the link preview report to analytics", () => {
  const read = (file) => readFileSync(file, "utf8");
  const events = read("src/lib/analytics.ts");
  for (const event of ["paths_view", "link_preview_open", "article_play"]) assert.match(events, new RegExp(`'${event}'`));
  assert.match(read("src/app/[locale]/(site)/paths/page.tsx"), /PageTracker page="paths" eventName="paths_view"/);
  assert.match(read("src/components/article/link-preview.ts"), /track\('link_preview_open'/);
  assert.match(read("src/components/content/ArticlePathNav.tsx"), /data-related-link="path_next"/);
});

test("the map puts every stop where the reading before it ends, on one scale", () => {
  const stops = (...minutes) => minutes.map((n) => ({ minutes: n }));
  const [long, short] = mapLines([{ id: "a", stops: stops(10, 30) }, { id: "b", stops: stops(5, 5, 10) }]);
  assert.deepEqual([long.minutes, long.end, long.starts], [40, 1, [0, 0.25]]);
  assert.deepEqual([short.minutes, short.end, short.starts], [20, 0.5, [0, 0.125, 0.25]]);
});
