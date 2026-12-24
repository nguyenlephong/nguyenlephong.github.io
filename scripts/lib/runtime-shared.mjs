// Runtime boundary gate: what every browser check shares.
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";

export const OUT_DIR = path.join(process.cwd(), "out");

export async function installExternalRuntimeStubs(
  context,
  { stubGalleryImages = false } = {}
) {
  const galleryImageBody = stubGalleryImages
    ? await fs.readFile(path.join(OUT_DIR, "icon.png"))
    : null;
  await context.route(/^https:\/\//, async (route) => {
    const url = new URL(route.request().url());
    if (
      galleryImageBody &&
      url.pathname.startsWith("/dom-pub/icdn/")
    ) {
      await route.fulfill({
        body: galleryImageBody,
        contentType: "image/png",
        status: 200
      });
      return;
    }
    if (url.hostname === "www.googletagmanager.com") {
      await route.fulfill({
        body: "window.__googleTagRuntimeLoaded=true;",
        contentType: "text/javascript; charset=utf-8",
        status: 200
      });
      return;
    }
    if (url.hostname === "pagead2.googlesyndication.com") {
      await route.fulfill({
        body: "window.adsbygoogle=[];window.__adsenseRuntimeLoaded=true;",
        contentType: "text/javascript; charset=utf-8",
        status: 200
      });
      return;
    }
    await route.abort();
  });
}

export function localRequestPath(url, origin) {
  const parsed = new URL(url);
  if (parsed.origin !== origin) return null;
  return decodeURIComponent(parsed.pathname).replace(/^\/+/, "");
}

/** Opens a page in its own context with analytics recorded in `window.__events`, and fails on a page error. */
export function pageOpener(browser, origin) {
  return async (route, options, run) => {
    const context = await browser.newContext({ serviceWorkers: "block", ...options });
    try {
      await installExternalRuntimeStubs(context);
      await context.addInitScript(() => {
        window.__events = [];
        window.posthog = {
          __SV: 1,
          init() {},
          capture: (event, properties) => window.__events.push({ event, properties }),
          identify() {},
          register() {},
          unregister() {},
          register_once() {},
          set_config() {}
        };
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      const response = await page.goto(`${origin}${route}`, { waitUntil: "networkidle" });
      assert.equal(response?.status(), 200);
      // On a slow machine "networkidle" can fire before the HTML is parsed; the shortcut hint renders after hydration.
      await page.waitForLoadState("load");
      await page.locator(".nav-search-kbd").first().waitFor({ state: "attached" });
      await run(page, context);
      assert.deepEqual(errors, [], `${route} raised page errors`);
    } finally {
      await context.close();
    }
  };
}

/** Runs named checks side by side and reports every failure, not only the first. */
export async function runChecks(checks) {
  const failed = [];
  await Promise.all(
    Object.entries(checks).map(([name, check]) =>
      check().catch((error) => failed.push(`${name}: ${error.message}`))
    )
  );
  assert.equal(failed.length, 0, failed.join("\n"));
  return Object.keys(checks);
}
