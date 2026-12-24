// Runtime boundary gate: public pages open Studio as a new document, free of Google scripts.
import assert from "node:assert/strict";

import { installExternalRuntimeStubs } from "./runtime-shared.mjs";

// Same flag as src/lib/public-third-party.ts (MEP-66); off by default.
const GOOGLE_THIRD_PARTY_ENABLED = process.env.GOOGLE_THIRD_PARTY === "on";
const GOOGLE_AD_ANALYTICS_HOSTS = Object.freeze([
  "googletagmanager.com",
  "googlesyndication.com",
  "doubleclick.net",
  "google-analytics.com"
]);

function isGoogleRequest(url) {
  return GOOGLE_AD_ANALYTICS_HOSTS.some((host) => url.includes(host));
}

export async function verifyPublicToStudioBoundary(browser, origin) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const pageErrors = [];
  const googleRequests = [];
  try {
    await installExternalRuntimeStubs(context);
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("request", (request) => {
      if (isGoogleRequest(request.url())) googleRequests.push(request.url());
    });

    const homeResponse = await page.goto(`${origin}/en`, {
      waitUntil: "domcontentloaded"
    });
    assert.equal(homeResponse?.status(), 200);
    await page.waitForLoadState("networkidle");
    if (GOOGLE_THIRD_PARTY_ENABLED) {
      await page.waitForFunction(
        () =>
          typeof window.gtag === "function" &&
          Array.isArray(window.adsbygoogle) &&
          window.__googleTagRuntimeLoaded === true &&
          window.__adsenseRuntimeLoaded === true
      );
      const googleReadiness = await page.evaluate(() => ({
        adsbygoogleIsArray: Array.isArray(window.adsbygoogle),
        adsenseRuntime: window.__adsenseRuntimeLoaded,
        gtagType: typeof window.gtag,
        googleRuntime: window.__googleTagRuntimeLoaded,
        readyState: document.readyState,
        scriptSources: [...document.querySelectorAll("script[src]")]
          .map((script) => script.src)
          .filter(
            (source) =>
              source.includes("googletagmanager.com") ||
              source.includes("googlesyndication.com")
          ),
        dataLayerScript: Boolean(document.querySelector("#GTM_datalayer"))
      }));
      assert.deepEqual(
        {
          adsbygoogleIsArray: googleReadiness.adsbygoogleIsArray,
          adsenseRuntime: googleReadiness.adsenseRuntime,
          gtagType: googleReadiness.gtagType,
          googleRuntime: googleReadiness.googleRuntime
        },
        {
          adsbygoogleIsArray: true,
          adsenseRuntime: true,
          gtagType: "function",
          googleRuntime: true
        },
        `public Google runtime did not mount: ${JSON.stringify(googleReadiness)}`
      );
    }

    const publicState = await page.evaluate(() => ({
      googleNodes: document.querySelectorAll(
        'script[src*="googletagmanager.com"],script[src*="googlesyndication.com"],link[href*="googletagmanager.com"],link[href*="googlesyndication.com"],meta[name="google-adsense-account"],#GTM_datalayer'
      ).length,
      studioHref: document
        .querySelector('[data-document-navigation="studio"]')
        ?.getAttribute("href")
    }));
    assert.equal(publicState.studioHref, "/en/studio");
    if (GOOGLE_THIRD_PARTY_ENABLED) {
      assert.ok(publicState.googleNodes >= 3);
      assert.ok(googleRequests.length >= 2);
    } else {
      // MEP-66: AdSense and GA4 are paused, so the public home loads none of it.
      assert.equal(publicState.googleNodes, 0);
      assert.deepEqual(googleRequests, []);
      const adCookies = (await context.cookies())
        .map((cookie) => cookie.name)
        .filter((name) => /^_ga|^_gcl_/.test(name));
      assert.deepEqual(adCookies, []);
    }

    const documentMarker = `public-${Date.now()}`;
    await page.evaluate((marker) => {
      window.__publicDocumentMarker = marker;
      sessionStorage.setItem("runtime-boundary-document-marker", marker);
      const originalCapture = window.posthog.capture.bind(window.posthog);
      window.posthog.capture = (event, properties, options) => {
        if (event === "cv_nav_click" && properties?.target === "studio_footer") {
          sessionStorage.setItem("runtime-boundary-analytics-event", event);
          sessionStorage.setItem(
            "runtime-boundary-analytics-transport",
            options?.transport ?? ""
          );
        }
        return originalCapture(event, properties, options);
      };
    }, documentMarker);

    const googleRequestCountBeforeNavigation = googleRequests.length;
    const studioDocumentResponse = page.waitForResponse((response) => {
      const request = response.request();
      return (
        request.resourceType() === "document" &&
        new URL(response.url()).pathname === "/en/studio"
      );
    });
    await page.locator('[data-document-navigation="studio"]').click();
    const navigationResponse = await studioDocumentResponse;
    assert.equal(navigationResponse.status(), 200);

    // Studio is a static page inside the site layout: site chrome around it, no shadow host.
    await page
      .locator('main[data-studio-static-overview="true"]')
      .waitFor({ state: "visible" });
    assert.equal(await page.locator("header.app-nav").count(), 1);
    assert.equal(await page.locator("[data-studio-shadow-host]").count(), 0);
    const studioState = await page.evaluate(() => {
      const navigation = performance.getEntriesByType("navigation").at(-1);
      return {
        analyticsEvent: sessionStorage.getItem(
          "runtime-boundary-analytics-event"
        ),
        analyticsTransport: sessionStorage.getItem(
          "runtime-boundary-analytics-transport"
        ),
        documentMarker: window.__publicDocumentMarker,
        persistedMarker: sessionStorage.getItem(
          "runtime-boundary-document-marker"
        ),
        googleNodes: document.querySelectorAll(
          'script[src*="googletagmanager.com"],script[src*="googlesyndication.com"],link[href*="googletagmanager.com"],link[href*="googlesyndication.com"],meta[name="google-adsense-account"],#GTM_datalayer'
        ).length,
        gtagType: typeof window.gtag,
        adsbygoogleType: typeof window.adsbygoogle,
        googleRuntimeType: typeof window.__googleTagRuntimeLoaded,
        adsenseRuntimeType: typeof window.__adsenseRuntimeLoaded,
        navigationName: navigation?.name,
        navigationType: navigation?.type
      };
    });

    assert.equal(studioState.persistedMarker, documentMarker);
    assert.equal(studioState.documentMarker, undefined);
    assert.equal(studioState.analyticsEvent, "cv_nav_click");
    assert.equal(studioState.analyticsTransport, "sendBeacon");
    assert.equal(studioState.googleNodes, 0);
    assert.equal(studioState.gtagType, "undefined");
    assert.equal(studioState.adsbygoogleType, "undefined");
    assert.equal(studioState.googleRuntimeType, "undefined");
    assert.equal(studioState.adsenseRuntimeType, "undefined");
    assert.equal(new URL(studioState.navigationName).pathname, "/en/studio");
    assert.equal(studioState.navigationType, "navigate");
    assert.equal(googleRequests.length, googleRequestCountBeforeNavigation);
    assert.equal(await page.locator("h1").count(), 1);
    assert.deepEqual(pageErrors, []);

    return {
      googleRequestsMounted: googleRequestCountBeforeNavigation,
      studioGoogleNodes: studioState.googleNodes,
      studioNavigationType: studioState.navigationType
    };
  } finally {
    await context.close();
  }
}
