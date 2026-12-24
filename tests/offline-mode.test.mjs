import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// What the worker does is covered by service-worker-*.test.mjs and, in Chrome, by verify:offline.
// These are the connections neither of them would notice.
const read = (path) => readFileSync(path, "utf8");

test("the site layout mounts the offline runtime and the document links the web manifest", () => {
  const siteLayout = read("src/app/[locale]/(site)/layout.tsx");
  assert.match(siteLayout, /<OfflineNavigationCapture \/>/);
  assert.match(siteLayout, /<OfflineStatusBanner \/>/);
  assert.match(read("src/app/[locale]/layout.tsx"), /manifest: webManifestPath\(locale\)/);
  assert.match(read("src/lib/web-manifest.ts"), /display: 'standalone'/);
});

test("engagement counters stay quiet while offline", () => {
  assert.match(read("src/lib/engagement/firebase-repository.ts"), /navigator\.onLine === false/);
});

test("the update notice reports both answers", () => {
  const banner = read("src/components/offline/OfflineStatusBanner.tsx");
  assert.match(banner, /track\('app_update_reload'/);
  assert.match(banner, /track\('app_update_dismiss'/);
});

test("the full local gate runs every artifact and browser check", () => {
  assert.equal(
    JSON.parse(read("package.json")).scripts.quality,
    "npm run check && npm run build && npm run verify:artifact && npm run verify:performance-artifact && npm run verify:studio-artifact && npm run verify:pagination && npm run verify:runtime-boundaries && npm run verify:not-found && npm run verify:offline"
  );
});
