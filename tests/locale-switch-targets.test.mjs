import assert from "node:assert/strict";
import test from "node:test";
import "./helpers/project-modules.mjs";

// The header language switcher must never send a reader to a route that the
// target locale does not export (MEP review: fr/ja/ko/zh have no hub pages).
// verify-static-artifact.mjs checks the same rule on every built page.
process.env.CONTENT_BUILD_DATE ??= "2026-07-19";

const [blogData, notesData, { localeSwitchPath }, { routing }, { collectionPagePath }] =
  await Promise.all([
    import(new URL("../src/lib/blog/data.ts", import.meta.url)),
    import(new URL("../src/lib/notes/data.ts", import.meta.url)),
    import(new URL("../src/lib/content/locale-navigation.ts", import.meta.url)),
    import(new URL("../src/i18n/routing.ts", import.meta.url)),
    import(new URL("../src/lib/content/pagination.ts", import.meta.url))
  ]);

const LOCALES = routing.locales;

/**
 * Every hub-family route with the marker its page renders. The locale lists
 * come from the same functions the pages and generateStaticParams use.
 */
function hubFamilyRoutes() {
  const routes = [];
  for (let page = 2; blogData.listBlogArchiveLocales(page).length > 0; page++) {
    routes.push({
      family: "blog-archive",
      path: collectionPagePath("/blog", page),
      marker: { availableLocales: blogData.listBlogArchiveLocales(page), fallbackPath: "/blog" }
    });
  }
  for (let page = 2; notesData.listNotesArchiveLocales(page).length > 0; page++) {
    routes.push({
      family: "notes-archive",
      path: collectionPagePath("/notes", page),
      marker: { availableLocales: notesData.listNotesArchiveLocales(page), fallbackPath: "/notes" }
    });
  }
  for (const { series, page } of blogData.listBlogSeriesHubPages()) {
    routes.push({
      family: "blog-series",
      path: collectionPagePath(`/blog/series/${series}`, page),
      marker: { availableLocales: blogData.listBlogSeriesPageLocales(series, page), fallbackPath: "/blog" }
    });
  }
  for (const { topic, page } of notesData.listNoteHubPages()) {
    routes.push({
      family: "notes-topic",
      path: collectionPagePath(`/notes/topics/${topic}`, page),
      marker: { availableLocales: notesData.listNoteHubPageLocales(topic, page), fallbackPath: "/notes" }
    });
  }
  return routes;
}

test("hub-family switch targets exist for every source and target locale", () => {
  const routes = hubFamilyRoutes();
  const families = new Set(routes.map((route) => route.family));
  assert.deepEqual([...families].sort(), ["blog-archive", "blog-series", "notes-archive", "notes-topic"]);

  // /blog and /notes (page 1) are exported for every locale by the [locale] layout.
  const exported = new Set(LOCALES.flatMap((l) => [`${l}/blog`, `${l}/notes`]));
  for (const { path: routePath, marker } of routes) {
    for (const locale of marker.availableLocales) exported.add(`${locale}${routePath}`);
  }

  let checked = 0;
  for (const { family, path: routePath, marker } of routes) {
    for (const source of marker.availableLocales) {
      for (const target of LOCALES) {
        const next = localeSwitchPath(routePath, target, marker);
        assert.ok(
          exported.has(`${target}${next}`),
          `${family} /${source}${routePath} -> /${target}${next} is not exported`
        );
        checked++;
      }
    }
  }
  assert.ok(checked > 0);
});

test("hub families fall back to their index for locales without curated hubs", () => {
  const fr = (pathname, marker) => localeSwitchPath(pathname, "fr", marker);
  for (const { path: routePath, marker } of hubFamilyRoutes()) {
    if (marker.availableLocales.includes("fr")) continue;
    assert.equal(fr(routePath, marker), marker.fallbackPath, routePath);
  }
});
