import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import "./helpers/project-modules.mjs";

const { listReadingPaths, readingPathCopy } = await import(new URL("../src/lib/content/reading-paths.ts", import.meta.url));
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
