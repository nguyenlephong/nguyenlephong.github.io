// Runtime boundary gate: Blog and Notes archives load Firebase and search data only when a reader needs them.
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";

import { createArtifactIndex } from "./artifact-index.mjs";
import { OUT_DIR, installExternalRuntimeStubs, localRequestPath } from "./runtime-shared.mjs";

const ARCHIVE_PROVIDER_MARKERS = Object.freeze([
  "firebaseapp.com",
  "appspot.com",
  "getFirestore",
  "initializeFirestore"
]);

function isRscRequestForDestination(request, origin, destination) {
  const localPath = localRequestPath(request.url(), origin);
  if (!localPath || !localPath.endsWith(".txt")) return false;
  const destinationStem = destination.replace(/^\/+/, "");
  const requestedStem = localPath.slice(0, -4);
  return (
    requestedStem === destinationStem ||
    requestedStem.startsWith(`${destinationStem}/`)
  );
}

export async function findEngagementProviderChunks() {
  const index = await createArtifactIndex(OUT_DIR);
  const providerChunks = new Set();
  for (const file of index.files()) {
    if (!file.endsWith(".js")) continue;
    const source = await index.readText(file);
    if (ARCHIVE_PROVIDER_MARKERS.some((marker) => source.includes(marker))) {
      providerChunks.add(file);
    }
  }
  assert.ok(
    providerChunks.size > 0,
    "static artifact exposes no identifiable Firebase engagement provider chunk"
  );
  return providerChunks;
}

function normalizeArchiveSearch(value) {
  return String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");
}

function archiveSearchText(item) {
  return normalizeArchiveSearch(
    [item?.title, item?.summary ?? item?.cardSummary, ...(Array.isArray(item?.tags) ? item.tags : [])]
      .filter((value) => typeof value === "string")
      .join(" ")
  );
}

export function deriveArchiveSearchQuery(searchIndex) {
  const items = Array.isArray(searchIndex?.items) ? searchIndex.items : [];
  const blobs = items.map(archiveSearchText);
  const candidates = [
    ...new Set(
      blobs.flatMap((blob) =>
        blob
          .split(/[^\p{L}\p{N}]+/u)
          .filter((token) => token.length >= 4)
      )
    )
  ].sort((left, right) => left.localeCompare(right, "en"));

  const strictSubsets = candidates
    .map((query) => ({
      matchCount: blobs.filter((blob) => blob.includes(query)).length,
      query,
      totalItems: items.length
    }))
    .filter(({ matchCount, totalItems }) => matchCount > 0 && matchCount < totalItems)
    .sort(
      (left, right) =>
        left.matchCount - right.matchCount || left.query.localeCompare(right.query, "en")
    );

  if (!strictSubsets[0]) {
    throw new Error("Archive search index has no deterministic strict-subset query");
  }
  return strictSubsets[0];
}

export async function verifyArchiveLoadingBoundaries(
  browser,
  origin,
  providerChunks
) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const pageErrors = [];
  const requests = [];
  let phase = "initial";

  try {
    await installExternalRuntimeStubs(context);
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("request", (request) => {
      const localPath = localRequestPath(request.url(), origin);
      if (!localPath) return;
      requests.push({
        localPath,
        phase,
        provider: providerChunks.has(localPath),
        resourceType: request.resourceType()
      });
    });

    const response = await page.goto(`${origin}/en/blog`, {
      waitUntil: "domcontentloaded"
    });
    assert.equal(response?.status(), 200);
    const explorer = page.locator("[data-deferred-post-stats]");
    await explorer.waitFor({ state: "visible" });
    await page.waitForFunction(
      () =>
        document.querySelector("[data-deferred-post-stats]")?.getAttribute(
          "data-deferred-post-stats"
        ) === "waiting"
    );
    await page.waitForLoadState("networkidle");

    const eagerRsc = requests.filter(
      (request) => request.phase === "initial" && request.localPath.endsWith(".txt")
    );
    const eagerProvider = requests.filter(
      (request) => request.phase === "initial" && request.provider
    );
    assert.deepEqual(eagerRsc, [], "archive requested RSC before browsing intent");
    assert.deepEqual(
      eagerProvider,
      [],
      "archive requested a Firebase provider chunk before browsing intent"
    );

    const category = page.locator("a.blog-cat-card").first();
    const categoryHref = await category.getAttribute("href");
    assert.ok(categoryHref, "blog category card has no crawlable href");
    const categoryPath = new URL(categoryHref, origin).pathname;
    // The category cards sit below the fold, and hover() would scroll to them; the
    // first scroll is deliberate browsing intent that enables stats by design. Grow
    // the viewport to reach the card so this phase measures hover prefetch alone.
    const categoryBox = await category.boundingBox();
    assert.ok(categoryBox, "blog category card is not rendered");
    const viewport = page.viewportSize();
    await page.setViewportSize({
      width: viewport.width,
      height: Math.max(viewport.height, Math.ceil(categoryBox.y + categoryBox.height) + 1)
    });
    await page.waitForLoadState("networkidle");
    phase = "category-hover";
    const categoryPrefetch = page.waitForRequest((request) =>
      isRscRequestForDestination(request, origin, categoryPath)
    );
    await category.hover();
    await categoryPrefetch;
    assert.equal(
      await page.evaluate(() => window.scrollY),
      0,
      "category hover must not scroll, or it measures scroll intent instead of hover"
    );
    await page.waitForLoadState("networkidle");

    const hoverRsc = requests.filter(
      (request) =>
        request.phase === "category-hover" && request.localPath.endsWith(".txt")
    );
    assert.ok(hoverRsc.length > 0, "category hover did not prefetch its RSC target");
    assert.ok(
      hoverRsc.every((request) => {
        const stem = request.localPath.slice(0, -4);
        const expected = categoryPath.replace(/^\/+/, "");
        return stem === expected || stem.startsWith(`${expected}/`);
      }),
      `category hover prefetched another destination: ${JSON.stringify(hoverRsc)}`
    );
    assert.deepEqual(
      requests.filter(
        (request) => request.phase === "category-hover" && request.provider
      ),
      [],
      "category hover loaded Firebase instead of only its navigation target"
    );

    phase = "scroll";
    const providerRequest = page.waitForRequest((request) => {
      const localPath = localRequestPath(request.url(), origin);
      return Boolean(localPath && providerChunks.has(localPath));
    });
    await page.mouse.wheel(0, 600);
    await providerRequest;
    await page.waitForFunction(
      () =>
        document.querySelector("[data-deferred-post-stats]")?.getAttribute(
          "data-deferred-post-stats"
        ) === "ready"
    );
    assert.ok(
      requests.some((request) => request.phase === "scroll" && request.provider),
      "first scroll did not enable deferred Firebase stats"
    );
    assert.deepEqual(pageErrors, []);

    return {
      category: categoryPath,
      eagerProviderChunks: eagerProvider.length,
      eagerRscRequests: eagerRsc.length,
      hoverRscRequests: hoverRsc.length,
      scrollProviderChunks: requests.filter(
        (request) => request.phase === "scroll" && request.provider
      ).length
    };
  } finally {
    await context.close();
  }
}

export async function verifyRestoredArchiveSearch(browser, origin, providerChunks) {
  const scenarios = [
    {
      path: "/en/blog",
      searchPath: "en/search/blog.json"
    },
    {
      path: "/en/notes",
      searchPath: "en/search/notes.json"
    },
    {
      path: "/fr/notes",
      searchPath: "en/search/notes.json"
    }
  ];
  const results = [];

  for (const scenario of scenarios) {
    const context = await browser.newContext({ serviceWorkers: "block" });
    const requests = [];
    const pageErrors = [];
    try {
      await installExternalRuntimeStubs(context);
      const page = await context.newPage();
      page.on("pageerror", (error) => pageErrors.push(error.message));
      page.on("request", (request) => {
        const localPath = localRequestPath(request.url(), origin);
        if (localPath) requests.push(localPath);
      });

      const searchIndex = JSON.parse(
        await fs.readFile(path.join(OUT_DIR, scenario.searchPath), "utf8")
      );
      const { query, totalItems } = deriveArchiveSearchQuery(searchIndex);
      const pathWithQuery = `${scenario.path}?q=${encodeURIComponent(query)}`;
      const response = await page.goto(`${origin}${pathWithQuery}`, {
        waitUntil: "domcontentloaded"
      });
      assert.equal(response?.status(), 200);
      await page.waitForFunction(
        ({ query, totalItems }) => {
          const explorer = document.querySelector("[data-search-status]");
          const input = document.querySelector(".blog-search__input");
          const count = Number(
            explorer?.getAttribute("data-explorer-result-count")
          );
          return (
            input?.value === query &&
            new URL(window.location.href).searchParams.get("q") === query &&
            explorer?.getAttribute("data-search-status") === "ready" &&
            explorer?.getAttribute("data-deferred-post-stats") === "ready" &&
            count > 0 &&
            count < totalItems
          );
        },
        { query, totalItems }
      );
      await page.waitForLoadState("networkidle");

      const resultCount = Number(
        await page.locator("[data-explorer-result-count]").getAttribute(
          "data-explorer-result-count"
        )
      );
      assert.ok(
        requests.includes(scenario.searchPath),
        `${pathWithQuery} did not request its search index`
      );
      assert.ok(
        requests.some((requestPath) => providerChunks.has(requestPath)),
        `${pathWithQuery} did not request the deferred Firebase provider`
      );
      assert.deepEqual(pageErrors, []);
      results.push({
        path: pathWithQuery,
        providerChunks: requests.filter((requestPath) =>
          providerChunks.has(requestPath)
        ).length,
        resultCount,
        query,
        searchRequests: requests.filter(
          (requestPath) => requestPath === scenario.searchPath
        ).length,
        totalItems
      });
    } finally {
      await context.close();
    }
  }

  return results;
}

export async function verifySaveDataArchiveBoundary(browser, origin, providerChunks) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const providerRequests = [];
  const localRequests = [];
  try {
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "connection", {
        configurable: true,
        value: { saveData: true }
      });
    });
    await installExternalRuntimeStubs(context);
    const page = await context.newPage();
    page.on("request", (request) => {
      const localPath = localRequestPath(request.url(), origin);
      if (localPath) localRequests.push(localPath);
      if (localPath && providerChunks.has(localPath)) {
        providerRequests.push(localPath);
      }
    });

    const searchIndex = JSON.parse(
      await fs.readFile(path.join(OUT_DIR, "en/search/notes.json"), "utf8")
    );
    const { query, totalItems } = deriveArchiveSearchQuery(searchIndex);
    const response = await page.goto(
      `${origin}/en/notes?q=${encodeURIComponent(query)}`,
      {
      waitUntil: "domcontentloaded"
      }
    );
    assert.equal(response?.status(), 200);
    await page.waitForFunction(
      ({ query, totalItems }) => {
        const explorer = document.querySelector("[data-search-status]");
        const count = Number(
          explorer?.getAttribute("data-explorer-result-count")
        );
        return (
          document.querySelector(".blog-search__input")?.value === query &&
          new URL(window.location.href).searchParams.get("q") === query &&
          explorer?.getAttribute("data-search-status") === "ready" &&
          explorer?.getAttribute("data-deferred-post-stats") === "skipped" &&
          count > 0 &&
          count < totalItems
        );
      },
      { query, totalItems }
    );
    await page.waitForLoadState("networkidle");
    await page.mouse.wheel(0, 600);
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        )
    );
    assert.deepEqual(
      providerRequests,
      [],
      "Save-Data archive loaded the Firebase engagement provider"
    );
    assert.ok(
      localRequests.includes("en/search/notes.json"),
      "Save-Data restored search did not request its search index"
    );
    return {
      providerChunks: providerRequests.length,
      query,
      searchRequests: localRequests.filter(
        (requestPath) => requestPath === "en/search/notes.json"
      ).length,
      status: "skipped"
    };
  } finally {
    await context.close();
  }
}
