// Runtime boundary gate: the Gallery and Apps back link loads Home only on click, without a new document.
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";

import { OUT_DIR, installExternalRuntimeStubs, localRequestPath } from "./runtime-shared.mjs";

const PAGE_BACK_NAVIGATION_CASES = [
  { name: "gallery-focus", surface: "gallery", path: "/en/gallery", homePath: "/en", intent: "focus" },
  { name: "gallery-hover", surface: "gallery", path: "/en/gallery", homePath: "/en", intent: "hover" },
  { name: "apps-focus", surface: "apps", path: "/vi/apps", homePath: "/vi", intent: "focus" },
  { name: "apps-hover", surface: "apps", path: "/vi/apps", homePath: "/vi", intent: "hover" }
];
const PAGE_BACK_REQUEST_QUIET_MS = 500;
const PAGE_BACK_REQUEST_TIMEOUT_MS = 10_000;

export function rscDestinationFromPath(localPath) {
  if (!localPath.endsWith(".txt")) return null;
  const stem = localPath.slice(0, -4);
  const segmentMarker = stem.indexOf("/__next.");
  const destinationStem = segmentMarker === -1 ? stem : stem.slice(0, segmentMarker);
  return destinationStem ? `/${destinationStem}` : "/";
}

async function waitForRequestQuietPeriod(
  page,
  origin,
  label,
  trigger,
  {
    quietMs = PAGE_BACK_REQUEST_QUIET_MS,
    timeoutMs = PAGE_BACK_REQUEST_TIMEOUT_MS
  } = {}
) {
  const activeRequests = new Set();
  let lastActivityAt = Date.now();

  const onRequest = (request) => {
    if (localRequestPath(request.url(), origin) === null) return;
    activeRequests.add(request);
    lastActivityAt = Date.now();
  };
  const onRequestSettled = (request) => {
    if (!activeRequests.delete(request)) return;
    lastActivityAt = Date.now();
  };

  page.on("request", onRequest);
  page.on("requestfinished", onRequestSettled);
  page.on("requestfailed", onRequestSettled);

  try {
    await trigger();
    lastActivityAt = Date.now();
    const deadline = lastActivityAt + timeoutMs;
    while (Date.now() < deadline) {
      if (
        activeRequests.size === 0 &&
        Date.now() - lastActivityAt >= quietMs
      ) {
        return;
      }
      await page.waitForTimeout(Math.min(quietMs, 50));
    }
    throw new Error(
      `${label} did not reach a ${quietMs}ms local-request quiet window within ${timeoutMs}ms`
    );
  } finally {
    page.off("request", onRequest);
    page.off("requestfinished", onRequestSettled);
    page.off("requestfailed", onRequestSettled);
  }
}

function isRscPathForExactDestination(localPath, destination) {
  if (!localPath.endsWith(".txt")) return false;
  const destinationStem = destination.replace(/^\/+|\/+$/g, "");
  return (
    localPath === `${destinationStem}.txt` ||
    localPath.startsWith(`${destinationStem}/__next.`)
  );
}

function htmlAttribute(tag, name) {
  const match = tag.match(
    new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i")
  );
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? null;
}

async function routeStylesheetPaths(routePath, origin) {
  const routeStem = routePath.replace(/^\/+|\/+$/g, "");
  const html = await fs.readFile(path.join(OUT_DIR, `${routeStem}.html`), "utf8");
  const stylesheetPaths = new Set();

  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    const rel = htmlAttribute(tag, "rel")
      ?.toLowerCase()
      .split(/[\t\n\f\r ]+/);
    if (!rel?.includes("stylesheet")) continue;
    const href = htmlAttribute(tag, "href");
    if (!href) continue;
    const localPath = localRequestPath(new URL(href, origin).href, origin);
    if (localPath) stylesheetPaths.add(localPath);
  }

  return stylesheetPaths;
}

export async function verifyPageBackNavigationBoundaries(browser, origin) {
  const results = [];

  for (const scenario of PAGE_BACK_NAVIGATION_CASES) {
    const homeStylesheets = await routeStylesheetPaths(
      scenario.homePath,
      origin
    );
    const routeStylesheets = await routeStylesheetPaths(scenario.path, origin);
    const homeOnlyStylesheets = new Set(
      [...homeStylesheets].filter((stylesheet) => !routeStylesheets.has(stylesheet))
    );
    assert.ok(
      homeOnlyStylesheets.size > 0,
      `${scenario.name} has no distinguishable Home stylesheet boundary`
    );

    const context = await browser.newContext({ serviceWorkers: "block" });
    const pageErrors = [];
    const requests = [];
    let phase = "initial";

    try {
      await installExternalRuntimeStubs(context, {
        stubGalleryImages: scenario.surface === "gallery"
      });
      const page = await context.newPage();
      page.on("pageerror", (error) => pageErrors.push(error.message));
      page.on("request", (request) => {
        const localPath = localRequestPath(request.url(), origin);
        if (!localPath) return;
        requests.push({
          localPath,
          method: request.method(),
          phase,
          resourceType: request.resourceType()
        });
      });

      const response = await page.goto(`${origin}${scenario.path}`, {
        waitUntil: "domcontentloaded"
      });
      assert.equal(response?.status(), 200);
      const pageBack = page.locator("a.page-back", { hasText: /.+/ }).first();
      await pageBack.waitFor({ state: "visible" });
      const accessibleName = (await pageBack.innerText()).trim();
      assert.ok(accessibleName, `${scenario.name} page-back has no accessible name`);
      assert.match(
        await pageBack.ariaSnapshot(),
        /link "[^"]+"/,
        `${scenario.name} page-back is missing link semantics`
      );
      assert.equal(await pageBack.getAttribute("href"), scenario.homePath);
      await page.waitForLoadState("networkidle");

      const documentIdentity = `${scenario.name}-page-back-document`;
      await page.evaluate((identity) => {
        window.__pageBackDocumentIdentity = identity;
      }, documentIdentity);

      const initialHomeRsc = requests.filter(
        (request) =>
          request.phase === "initial" &&
          isRscPathForExactDestination(request.localPath, scenario.homePath)
      );
      const initialHomeCss = requests.filter(
        (request) =>
          request.phase === "initial" &&
          homeOnlyStylesheets.has(request.localPath)
      );
      const initialHomeProbes = requests.filter(
        (request) =>
          request.phase === "initial" &&
          request.method === "HEAD" &&
          request.localPath === scenario.homePath.replace(/^\/+/, "")
      );
      assert.deepEqual(
        initialHomeRsc,
        [],
        `${scenario.name} prefetched Home RSC before page-back intent`
      );
      assert.deepEqual(
        initialHomeCss,
        [],
        `${scenario.name} prefetched Home CSS before page-back intent`
      );
      assert.deepEqual(
        initialHomeProbes,
        [],
        `${scenario.name} probed Home before page-back intent`
      );

      phase = "page-back-intent";
      await waitForRequestQuietPeriod(
        page,
        origin,
        `${scenario.name} page-back intent`,
        async () => {
          if (scenario.intent === "focus") {
            await pageBack.focus();
          } else {
            await pageBack.hover();
          }
        }
      );

      const intentLocalRequests = requests.filter(
        (request) => request.phase === "page-back-intent"
      );
      const intentHomeRsc = intentLocalRequests.filter(
        (request) =>
          isRscPathForExactDestination(request.localPath, scenario.homePath)
      );
      const intentHomeCss = intentLocalRequests.filter(
        (request) =>
          request.resourceType === "stylesheet" &&
          homeOnlyStylesheets.has(request.localPath)
      );
      const intentHomeProbes = intentLocalRequests.filter(
        (request) =>
          request.method === "HEAD" &&
          request.localPath === scenario.homePath.replace(/^\/+/, "")
      );
      assert.deepEqual(intentHomeRsc, []);
      assert.deepEqual(intentHomeCss, []);
      assert.deepEqual(intentHomeProbes, []);
      assert.deepEqual(pageErrors, []);

      phase = "navigation";
      await waitForRequestQuietPeriod(
        page,
        origin,
        `${scenario.name} page-back navigation`,
        () =>
          Promise.all([
            page.waitForURL(`${origin}${scenario.homePath}`),
            pageBack.click()
          ])
      );
      const navigationDocuments = requests.filter(
        (request) =>
          request.phase === "navigation" &&
          request.resourceType === "document"
      );
      const navigationRsc = requests.filter(
        (request) =>
          request.phase === "navigation" &&
          request.localPath.endsWith(".txt")
      );
      const navigationRscDestinations = [
        ...new Set(
          navigationRsc.map((request) =>
            rscDestinationFromPath(request.localPath)
          )
        )
      ];
      const navigationCss = requests.filter(
        (request) =>
          request.phase === "navigation" &&
          request.resourceType === "stylesheet"
      );
      const navigationHomeCss = navigationCss.filter((request) =>
        homeOnlyStylesheets.has(request.localPath)
      );
      const navigationSegmentedRsc = navigationRsc.filter((request) =>
        request.localPath.includes("/__next.")
      );
      const navigationHomeProbes = requests.filter(
        (request) =>
          request.phase === "navigation" &&
          request.method === "HEAD" &&
          request.localPath === scenario.homePath.replace(/^\/+/, "")
      );
      assert.deepEqual(
        navigationDocuments,
        [],
        `${scenario.name} page-back used a full document navigation`
      );
      assert.deepEqual(
        navigationRscDestinations,
        [scenario.homePath],
        `${scenario.name} page-back requested another RSC destination`
      );
      assert.equal(
        navigationRsc.length,
        1,
        `${scenario.name} page-back navigation must request one full Home RSC payload`
      );
      assert.equal(
        navigationRsc[0].localPath,
        `${scenario.homePath.replace(/^\/+/, "")}.txt`
      );
      assert.equal(navigationRsc[0].method, "GET");
      assert.deepEqual(
        navigationSegmentedRsc,
        [],
        `${scenario.name} page-back navigation fetched segmented Home RSC payloads`
      );
      assert.equal(
        navigationCss.length,
        1,
        `${scenario.name} page-back navigation must load one stylesheet`
      );
      assert.equal(
        navigationHomeCss.length,
        navigationCss.length,
        `${scenario.name} page-back navigation loaded CSS outside Home ownership`
      );
      assert.deepEqual(
        navigationHomeProbes,
        [],
        `${scenario.name} page-back navigation made a speculative Home probe`
      );
      assert.equal(
        await page.evaluate(() => window.__pageBackDocumentIdentity),
        documentIdentity,
        `${scenario.name} page-back replaced the active document`
      );
      assert.equal(new URL(page.url()).pathname, scenario.homePath);
      assert.deepEqual(pageErrors, []);

      results.push({
        accessibleName,
        homePath: scenario.homePath,
        intent: scenario.intent,
        path: scenario.path,
        initialHomeCss: initialHomeCss.length,
        initialHomeProbes: initialHomeProbes.length,
        initialHomeRsc: initialHomeRsc.length,
        intentHomeCss: intentHomeCss.length,
        intentHomeProbes: intentHomeProbes.length,
        intentHomeRsc: intentHomeRsc.length,
        intentLocalRequests: intentLocalRequests.length,
        navigationHomeCss: navigationHomeCss.length,
        navigationHomeProbes: navigationHomeProbes.length,
        navigationRscDestinations,
        navigationRscRequests: navigationRsc.length,
        navigationSegmentedRsc: navigationSegmentedRsc.length,
        navigationStylesheets: navigationCss.length,
        navigationDocuments: navigationDocuments.length
      });
    } finally {
      await context.close();
    }
  }

  return results;
}
