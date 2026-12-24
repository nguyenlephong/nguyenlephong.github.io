import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { resolveWebVitalSurface } from "../src/components/analytics/web-vitals-context.ts";

test("one root RUM reporter covers site and Studio without losing metric precision", async () => {
  const [reporter, rootLayout, siteLayout, analytics] = await Promise.all([
    readFile("src/components/analytics/WebVitalsReporter.tsx", "utf8"),
    readFile("src/app/[locale]/layout.tsx", "utf8"),
    readFile("src/app/[locale]/(site)/layout.tsx", "utf8"),
    readFile("src/lib/analytics.ts", "utf8")
  ]);

  assert.equal(resolveWebVitalSurface("/en/studio"), "studio");
  assert.equal(resolveWebVitalSurface("/vi/studio?route=ai-skills"), "studio");
  assert.equal(resolveWebVitalSurface("/en/blog"), "site");
  assert.equal(resolveWebVitalSurface("/fr"), "site");

  assert.match(rootLayout, /<WebVitalsReporter locale=\{locale\} \/>/);
  assert.equal(rootLayout.match(/<WebVitalsReporter\b/g)?.length, 1);
  assert.doesNotMatch(siteLayout, /\bWebVitalsReporter\b/);

  assert.match(reporter, /useCallback<ReportWebVitalsCallback>/);
  assert.match(reporter, /useReportWebVitals\(reportWebVitals\)/);
  assert.match(reporter, /value:\s*metric\.value/);
  assert.match(reporter, /delta:\s*metric\.delta/);
  assert.match(reporter, /rating:\s*metric\.rating/);
  assert.match(reporter, /navigation_type:\s*metric\.navigationType/);
  assert.match(reporter, /path,/);
  assert.match(reporter, /const path = getAnalyticsPathname\(\)/);
  assert.doesNotMatch(reporter, /location\.search/);
  assert.match(reporter, /surface:\s*resolveWebVitalSurface/);
  assert.match(reporter, /locale:\s*context\.locale/);
  assert.doesNotMatch(reporter, /Math\.round/);

  assert.match(analytics, /\| 'web_vital'/);
  assert.match(analytics, /export type WebVitalAnalyticsPayload/);
  assert.match(analytics, /if \(isDoNotTrack\(\)\) return/);
});
