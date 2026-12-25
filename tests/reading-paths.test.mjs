import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import "./helpers/project-modules.mjs";

const { interchanges, listReadingPaths, mapLines, readingPathCopy } = await import(new URL("../src/lib/content/reading-paths.ts", import.meta.url));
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
  const stops = (minutes) => Object.entries(minutes).map(([slug, n]) => ({ slug, minutes: n }));
  const lines = mapLines([{ id: "a", stops: stops({ x: 10, y: 30 }) }, { id: "b", stops: stops({ z: 5, y: 5, w: 10 }) }]);
  const [long, short] = lines.map(({ minutes, end, stops }) => [minutes, end, stops.map(({ start }) => start)]);
  assert.deepEqual(long, [40, 1, [0, 0.25]]);
  assert.deepEqual(short, [20, 0.5, [0, 0.125, 0.25]]);
  assert.deepEqual(interchanges(lines), [
    { slug: "y", at: [{ id: "a", row: 0, start: 0.25 }, { id: "b", row: 1, start: 0.125 }] },
  ]);
});

test("a stop only fits the time there is when all of it does", async () => {
  const { fitsIn } = await import(new URL("../src/components/paths/paths-math.ts", import.meta.url));
  assert.deepEqual([0, 9, 10, 39, 40, 99].map((minutes) => fitsIn([10, 40], minutes)), [0, 0, 1, 1, 2, 2]);
});

test("the next stop is the first unread one on the path read last, and none on a finished path", async () => {
  const { nextStop } = await import(new URL("../src/components/paths/paths-math.ts", import.meta.url));
  const path = (id, hrefs) => ({ id, stops: hrefs.map((href) => ({ href, title: href, minutes: 5 })) });
  const paths = [path("a", ["/a1", "/both"]), path("b", ["/b1", "/both", "/b3"])];
  const next = (done) => {
    const found = nextStop(paths, done);
    return found && [found.path.id, found.stop.href, found.part];
  };
  assert.equal(next([]), undefined);
  assert.equal(next(["/elsewhere"]), undefined);
  assert.deepEqual(next(["/b1", "/a1"]), ["b", "/both", 2]);
  assert.deepEqual(next(["/both", "/a1"]), ["b", "/b1", 1]);
  assert.equal(next(["/b3", "/both", "/b1", "/a1"]), undefined);
});

test("a path becomes one reading a day, in lines a calendar accepts", async () => {
  const { readingCalendar } = await import(new URL("../src/components/paths/calendar.ts", import.meta.url));
  const stops = listReadingPaths("vi").find(({ id }) => id === "home").stops;
  const readings = stops.map(({ title, reason, minutes, href }) => ({ title, note: reason, minutes, url: `https://example.com${href}` }));
  const file = readingCalendar("Tôi, đang tính mua nhà; thật", readings, new Date(2026, 11, 30, 23, 30));
  const lines = file.split("\r\n");
  assert.ok(lines.every((line) => Buffer.byteLength(line) <= 75 && !line.includes("\n")));
  const whole = file.replaceAll("\r\n ", "").split("\r\n");
  assert.deepEqual(whole.filter((line) => line.startsWith("DTSTART")).slice(0, 3), ["DTSTART:20261231T200000", "DTSTART:20270101T200000", "DTSTART:20270102T200000"]);
  assert.equal(whole.filter((line) => line === "BEGIN:VEVENT").length, stops.length);
  assert.equal(new Set(whole.filter((line) => line.startsWith("UID:"))).size, stops.length);
  assert.ok(whole.includes("X-WR-CALNAME:Tôi\\, đang tính mua nhà\\; thật"));
  assert.ok(whole.some((line) => line === `URL:https://example.com${stops[0].href}`));
});

test("a path of the reader's own survives a link, and a broken link adds nothing odd", async () => {
  const { endsOf, joinStops, moveStop, ownHash, parseOwnPath, readOwnHash } = await import(new URL("../src/components/paths/own-path.ts", import.meta.url));
  const stops = ["mua-nha", "ai-agents-next-frontier", "tdd"].map((slug) => ({ slug, href: `/notes/${slug}`, title: slug, minutes: 5 }));
  const slugs = (list) => list.map(({ slug }) => slug);
  assert.deepEqual(readOwnHash(`#${ownHash(stops)}`), slugs(stops));
  assert.deepEqual(readOwnHash("#own=a.<b>.a..B.-x.c-d"), ["a", "c-d"]);
  for (const hash of ["", "#own", "#home", "#own="]) assert.deepEqual(readOwnHash(hash), []);
  assert.deepEqual(slugs(moveStop(stops, "tdd", -1)), ["mua-nha", "tdd", "ai-agents-next-frontier"]);
  assert.deepEqual(moveStop(stops, "tdd", 1), stops);
  assert.deepEqual(joinStops(stops, stops), stops);
  assert.deepEqual(endsOf(stops), [5, 10, 15]);
  assert.deepEqual(parseOwnPath(JSON.stringify([...stops, stops[0]])), stops);
  const odd = [null, 4, "tdd", {}, { ...stops[0], href: "javascript:alert(1)" }, { ...stops[0], href: "//evil.example/notes/a" }, { ...stops[0], title: 5 }, { ...stops[0], minutes: "5" }];
  assert.deepEqual(parseOwnPath(JSON.stringify(odd)), []);
  for (const raw of ["{oops", "{}", null]) assert.deepEqual(parseOwnPath(raw), []);
});
