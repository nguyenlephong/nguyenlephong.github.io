// Runtime boundary gate: public pages render with their own CSS, and Gallery loads its first photo once.
import assert from "node:assert/strict";

import { installExternalRuntimeStubs } from "./runtime-shared.mjs";
import { SAMPLE_BLOG_ARTICLE, SAMPLE_NOTES_ARTICLE } from "./site-routes.mjs";

const PUBLIC_CSS_RUNTIME_CASES = [
  { name: "home", path: "/en", selector: ".hero", property: "position", value: "relative", stylesheets: 3 },
  { name: "about", path: "/en/about", selector: ".about-intro", property: "paddingTop", notValue: "0px", stylesheets: 3 },
  { name: "gallery", path: "/en/gallery", selector: ".gallery-showcase", property: "overflowX", value: "clip", stylesheets: 3 },
  // 4: the client-only dock (AppsDock.css) loads after hydration; initial CSS stays 3 files, budgeted in verify-performance-artifact.
  { name: "apps", path: "/en/apps", selector: ".apps-page", property: "position", value: "relative", stylesheets: 4 },
  { name: "english", path: "/en/apps/english", selector: ".english-page", property: "position", value: "relative", stylesheets: 3 },
  { name: "offline", path: "/en/offline", selector: ".offline-page-shell", property: "display", value: "grid", stylesheets: 3 },
  { name: "blogArchive", path: "/en/blog", selector: ".blog-home", property: "paddingBottom", notValue: "0px", stylesheets: 4 },
  { name: "notesArchive", path: "/en/notes", selector: ".notes-archive", property: "paddingBottom", notValue: "0px", stylesheets: 5 },
  // +1 on articles with pictures: the enlarge button (figure-zoom.css) also loads after hydration.
  { name: "blogArticle", path: `/${SAMPLE_BLOG_ARTICLE}`, selector: ".blog-article", property: "position", value: "relative", stylesheets: 6 },
  { name: "notesArticle", path: `/${SAMPLE_NOTES_ARTICLE}`, selector: ".notes-reading", property: "position", value: "relative", stylesheets: 7 }
];

async function installGalleryLcpObserver(context) {
  await context.addInitScript(() => {
    window.__galleryLcpEntries = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const element = entry.element;
        const className =
          typeof element?.className === "string"
            ? element.className
            : (element?.getAttribute?.("class") ?? "");
        window.__galleryLcpEntries.push({
          className,
          isText: Boolean(
            element &&
              element.tagName !== "IMG" &&
              element.textContent?.trim()
          ),
          size: entry.size,
          startTime: entry.startTime,
          tagName: element?.tagName ?? "",
          text: element?.textContent?.trim().slice(0, 120) ?? "",
          url: entry.url ?? ""
        });
      }
    }).observe({ buffered: true, type: "largest-contentful-paint" });
  });
}

export async function verifyPublicCssRuntime(browser, origin) {
  const viewports = [
    { name: "desktop", width: 1440, height: 900 },
    { name: "mobile", width: 390, height: 844 }
  ];
  const results = [];

  for (const viewport of viewports) {
    const context = await browser.newContext({
      serviceWorkers: "block",
      viewport: { width: viewport.width, height: viewport.height }
    });
    try {
      await installExternalRuntimeStubs(context);
      for (const scenario of PUBLIC_CSS_RUNTIME_CASES) {
        const page = await context.newPage();
        const pageErrors = [];
        const fatalConsole = [];
        const failedStylesheets = [];
        page.on("pageerror", (error) => pageErrors.push(error.message));
        page.on("console", (message) => {
          if (
            message.type() === "error" &&
            /(?:uncaught|typeerror|referenceerror|syntaxerror)/i.test(message.text())
          ) {
            fatalConsole.push(message.text());
          }
        });
        page.on("requestfailed", (request) => {
          if (request.resourceType() === "stylesheet") {
            failedStylesheets.push(request.url());
          }
        });
        page.on("response", (response) => {
          if (
            response.request().resourceType() === "stylesheet" &&
            !response.ok()
          ) {
            failedStylesheets.push(`${response.status()} ${response.url()}`);
          }
        });

        const response = await page.goto(`${origin}${scenario.path}`, {
          waitUntil: "networkidle"
        });
        assert.equal(response?.status(), 200, `${scenario.path} did not load`);
        const snapshot = await page.evaluate((contract) => {
          const root = document.querySelector(contract.selector);
          const heading = document.querySelector("h1");
          const style = root ? getComputedStyle(root) : null;
          const rect = root?.getBoundingClientRect();
          const headingRect = heading?.getBoundingClientRect();
          return {
            canonical: document.querySelector('link[rel="canonical"]')?.href ?? "",
            description:
              document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
            headingCount: document.querySelectorAll("h1").length,
            headingVisible: Boolean(
              headingRect && headingRect.width > 0 && headingRect.height > 0
            ),
            rootHeight: rect?.height ?? 0,
            rootWidth: rect?.width ?? 0,
            styleValue: style?.[contract.property] ?? "",
            stylesheetCount: [...document.styleSheets].filter((sheet) => {
              if (!sheet.href) return false;
              return new URL(sheet.href).origin === window.location.origin;
            }).length,
            title: document.title
          };
        }, scenario);

        assert.ok(snapshot.title, `${scenario.path} has no title`);
        assert.ok(snapshot.description, `${scenario.path} has no description`);
        assert.ok(snapshot.canonical, `${scenario.path} has no canonical`);
        assert.equal(snapshot.headingCount, 1, `${scenario.path} must keep one h1`);
        assert.equal(snapshot.headingVisible, true, `${scenario.path} h1 is hidden`);
        assert.ok(snapshot.rootWidth > 100 && snapshot.rootHeight > 40);
        assert.equal(snapshot.stylesheetCount, scenario.stylesheets);
        if (scenario.value) assert.equal(snapshot.styleValue, scenario.value);
        if (scenario.notValue) assert.notEqual(snapshot.styleValue, scenario.notValue);
        assert.deepEqual(pageErrors, []);
        assert.deepEqual(fatalConsole, []);
        assert.deepEqual(failedStylesheets, []);
        results.push({
          name: scenario.name,
          viewport: viewport.name,
          root: [Math.round(snapshot.rootWidth), Math.round(snapshot.rootHeight)],
          stylesheets: snapshot.stylesheetCount
        });
        await page.close();
      }

      const navigationPage = await context.newPage();
      await navigationPage.goto(`${origin}/en`, { waitUntil: "networkidle" });
      const destination = "/en/gallery";
      await Promise.all([
        navigationPage.waitForURL(`${origin}${destination}`),
        navigationPage
          .locator(`a[href="${destination}"]`)
          .first()
          .evaluate((anchor) => anchor.click())
      ]);
      await navigationPage.locator(".gallery-showcase").waitFor({ state: "visible" });
      assert.equal(
        await navigationPage.locator(".gallery-showcase").evaluate(
          (element) => getComputedStyle(element).overflowX === "clip"
        ),
        true
      );
      await navigationPage.close();
    } finally {
      await context.close();
    }
  }

  return { directRoutes: results, clientNavigations: viewports.length };
}

// Gallery has no explicit preload: the first photo is eager + fetchpriority=high, every other photo is lazy.
export async function verifyGalleryLcpCandidate(browser, origin) {
  const scenarios = [
    { name: "desktop", width: 1440, height: 900 },
    { name: "mobile", width: 390, height: 844 }
  ];
  const results = [];

  for (const scenario of scenarios) {
    const context = await browser.newContext({
      deviceScaleFactor: 1,
      serviceWorkers: "block",
      viewport: { width: scenario.width, height: scenario.height }
    });
    try {
      await installGalleryLcpObserver(context);
      await installExternalRuntimeStubs(context, { stubGalleryImages: true });
      const page = await context.newPage();
      const galleryImageRequests = [];
      const pageErrors = [];
      const preloadWarnings = [];

      page.on("request", (request) => {
        const url = new URL(request.url());
        if (url.pathname.startsWith("/dom-pub/icdn/")) {
          galleryImageRequests.push(request.url());
        }
      });
      page.on("pageerror", (error) => pageErrors.push(error.message));
      page.on("console", (message) => {
        if (/preload/i.test(message.text()) && /not used|unused/i.test(message.text())) {
          preloadWarnings.push(message.text());
        }
      });

      const response = await page.goto(`${origin}/en/gallery`, {
        waitUntil: "networkidle"
      });
      assert.equal(response?.status(), 200, "Gallery did not load");
      await page.waitForFunction(
        () => {
          const image = document.querySelector(".gallery-card img");
          return window.__galleryLcpEntries?.length > 0 && image?.complete && image.naturalWidth > 0;
        },
        undefined,
        { timeout: 5_000 }
      );
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve))
          )
      );

      const snapshot = await page.evaluate(() => {
        const images = [...document.querySelectorAll(".gallery-card img")];
        const first = images[0];
        return {
          imagePreloads: [...document.querySelectorAll('link[rel="preload"][as="image"]')].map((link) => ({
            href: link.getAttribute("href") ?? "",
            imageSrcset: link.getAttribute("imagesrcset") ?? "",
            imageSizes: link.getAttribute("imagesizes") ?? "",
            fetchPriority: link.getAttribute("fetchpriority") ?? ""
          })),
          firstImageAttributes: {
            // With a srcset React leaves href out, so an old browser does not fetch the full picture too.
            href: first?.hasAttribute("srcset") ? "" : first?.getAttribute("src") ?? "",
            imageSrcset: first?.getAttribute("srcset") ?? "",
            imageSizes: first?.getAttribute("sizes") ?? "",
            fetchPriority: "high"
          },
          firstImageFetchPriority: first?.getAttribute("fetchpriority") ?? "",
          firstImageLoading: first?.getAttribute("loading") ?? "",
          firstImageSrc: first?.currentSrc || first?.src || "",
          laterImageLoading: [...new Set(images.slice(1).map((image) => image.getAttribute("loading")))],
          laterImageHighPriority: images.slice(1).filter(
            (image) => image.getAttribute("fetchpriority") === "high"
          ).length,
          lcpEntries: window.__galleryLcpEntries ?? []
        };
      });

      // React DOM's SSR emits one preload for an eager fetchpriority=high <img> (the MEP-29
      // first-photo hint); it is the same request, so allow exactly that one and no other.
      assert.deepEqual(
        snapshot.imagePreloads,
        [snapshot.firstImageAttributes],
        `${scenario.name} Gallery may preload only the first photo, as React's hint for its eager high-priority <img>`
      );
      assert.equal(snapshot.firstImageLoading, "eager");
      assert.equal(snapshot.firstImageFetchPriority, "high");
      assert.deepEqual(snapshot.laterImageLoading, ["lazy"]);
      assert.equal(snapshot.laterImageHighPriority, 0);

      const firstImageRequests = galleryImageRequests.filter(
        (url) => url === snapshot.firstImageSrc
      );
      assert.equal(
        firstImageRequests.length,
        1,
        `${scenario.name} must fetch the first Gallery photo exactly once`
      );
      const finalLcp = snapshot.lcpEntries.at(-1);
      assert.ok(finalLcp, `${scenario.name} emitted no LCP entry`);
      if (finalLcp.tagName === "IMG") {
        assert.equal(finalLcp.url, snapshot.firstImageSrc, `${scenario.name} LCP image is not the eager photo`);
      } else {
        assert.equal(finalLcp.isText, true);
      }

      assert.deepEqual(pageErrors, []);
      assert.deepEqual(preloadWarnings, []);
      results.push({
        finalLcp,
        firstImageRequests: firstImageRequests.length,
        name: scenario.name
      });
    } finally {
      await context.close();
    }
  }

  return { path: "/en/gallery", scenarios: results };
}
