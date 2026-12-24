#!/usr/bin/env node
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { contentTypeFor, resolveFile } from "./verify-offline.mjs";
import { LOCALES } from "./lib/site-routes.mjs";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "out");
const HOST = "127.0.0.1";
const REQUESTED_PORT = Number(process.env.NOT_FOUND_VERIFY_PORT ?? "0");
const SENSITIVE_PATH_SENTINEL = "nf-private-token-7d8c3a";
const SENSITIVE_EMAIL_SENTINEL = "nf-private-owner@example.test";
// No automatic capture, recordings, surveys, flags, cookies, storage or person profiles.
const POSTHOG_PRIVACY_OPTIONS = [
  "autocapture: false",
  "disable_session_recording: true",
  "respect_dnt: true",
  "disable_surveys: true",
  "advanced_disable_flags: true",
  "cookieless_mode: 'always'",
  "person_profiles: 'never'",
  "persistence: 'memory'"
];

async function startStaticServer() {
  const notFoundBody = await fs.readFile(path.join(OUT_DIR, "404.html"));
  const server = createServer(async (request, response) => {
    const method = request.method ?? "GET";
    if (method !== "GET" && method !== "HEAD") {
      response.writeHead(405);
      response.end();
      return;
    }

    const filePath = await resolveFile(request.url ?? "/", OUT_DIR);
    const status = filePath ? 200 : 404;
    const body = filePath ? await fs.readFile(filePath) : notFoundBody;
    const contentType = filePath
      ? contentTypeFor(filePath)
      : "text/html; charset=utf-8";

    response.writeHead(status, {
      "Cache-Control": "no-store",
      "Content-Length": String(body.byteLength),
      "Content-Type": contentType
    });
    response.end(method === "HEAD" ? undefined : body);
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(REQUESTED_PORT, HOST, resolve);
  });

  const address = server.address();
  assert.ok(address && typeof address === "object");
  return { server, origin: `http://${HOST}:${address.port}` };
}

async function assertRawArtifact() {
  const entries = await fs.readdir(OUT_DIR, { recursive: true });
  const notFoundArtifacts = entries.filter(
    (entry) => entry === "404.html" || entry.endsWith(`${path.sep}404.html`)
  );
  assert.deepEqual(
    notFoundArtifacts,
    ["404.html"],
    "static export should contain exactly one shared 404.html"
  );

  const [html, localeHtml] = await Promise.all([
    fs.readFile(path.join(OUT_DIR, "404.html"), "utf8"),
    fs.readFile(path.join(OUT_DIR, "en.html"), "utf8")
  ]);
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.match(html, /This page doesn’t exist/);
  assert.match(html, /data-not-found-locale="en"/);
  assert.match(html, /href="\/en"/);
  assert.match(html, /href="\/NguyenLePhong_Lead_Software_Engineer\.pdf"/);
  assert.match(html, /href="\/en#contact"/);
  for (const locale of LOCALES) {
    assert.match(html, new RegExp(`href="/${locale}"`));
  }
  assert.match(html, /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i);
  assert.doesNotMatch(html, /<link[^>]+rel="canonical"/i);
  assert.doesNotMatch(html, /<link[^>]+hreflang=/i);
  assert.match(html, /capture_pageview: false/);
  assert.match(html, /capture_pageleave: false/);
  assert.match(html, /before_send:/);
  assert.match(
    html,
    /captureResult, true/,
    "shared 404 must use the strict location-removal privacy policy"
  );
  assert.match(localeHtml, /capture_pageview: true/);
  assert.match(localeHtml, /capture_pageleave: true/);
  assert.match(
    localeHtml,
    /before_send:/,
    "normal pages must sanitize PostHog URL properties before sending"
  );
  assert.match(
    localeHtml,
    /captureResult, false/,
    "normal pages must preserve route identity while stripping URL secrets"
  );
  for (const [file, source] of [["404.html", html], ["en.html", localeHtml]]) {
    for (const option of POSTHOG_PRIVACY_OPTIONS) {
      assert.ok(source.includes(option), `${file} must start PostHog with ${option}`);
    }
  }
}

async function verifyCommonPrivacyCase(page, origin) {
  const response = await page.goto(
    `${origin}/en?q=${encodeURIComponent(SENSITIVE_EMAIL_SENTINEL)}#${SENSITIVE_PATH_SENTINEL}`,
    { waitUntil: "domcontentloaded" }
  );
  assert.equal(response?.status(), 200);
  await page.waitForFunction(() => window.__posthogAudit?.inits.length > 0);

  const audit = await page.evaluate(
    ({ pathSecret, emailSecret }) => {
      const options = window.__posthogAudit.inits.at(-1)?.options;
      if (!options || typeof options.before_send !== "function") return null;

      const captureResult = options.before_send({
        event: "$pageview",
        properties: {
          $current_url: window.location.href,
          $pathname: `${window.location.pathname}?q=${emailSecret}#${pathSecret}`,
          $session_entry_url: window.location.href,
          $initial_current_url: window.location.href,
          $referrer: `https://search.example/results?q=${emailSecret}#${pathSecret}`,
          path: `${window.location.pathname}?q=${emailSecret}#${pathSecret}`,
          q: emailSecret,
          query: emailSecret,
          search: emailSecret,
          search_query: emailSecret,
          search_term: emailSecret,
          page: 2,
          nested: {
            session_entry_url: window.location.href,
            pathname: `${window.location.pathname}?q=${emailSecret}#${pathSecret}`,
            q: emailSecret,
            query_length: emailSecret.length
          }
        }
      });

      return {
        capturePageview: options.capture_pageview,
        capturePageleave: options.capture_pageleave,
        event: captureResult?.event,
        properties: captureResult?.properties
      };
    },
    {
      pathSecret: SENSITIVE_PATH_SENTINEL,
      emailSecret: SENSITIVE_EMAIL_SENTINEL
    }
  );

  assert.ok(audit, "normal pages must install a PostHog before_send callback");
  assert.equal(audit.capturePageview, true);
  assert.equal(audit.capturePageleave, true);
  assert.equal(audit.event, "$pageview");
  assert.equal(audit.properties.$current_url, `${origin}/en`);
  assert.equal(audit.properties.$pathname, "/en");
  assert.equal(audit.properties.$session_entry_url, `${origin}/en`);
  assert.equal(audit.properties.$initial_current_url, `${origin}/en`);
  assert.equal(audit.properties.$referrer, "https://search.example/results");
  assert.equal(audit.properties.path, "/en");
  assert.equal(audit.properties.page, 2);
  assert.deepEqual(audit.properties.nested, {
    session_entry_url: `${origin}/en`,
    pathname: "/en",
    query_length: SENSITIVE_EMAIL_SENTINEL.length
  });
  const serializedAudit = JSON.stringify(audit);
  assert.equal(serializedAudit.includes(SENSITIVE_PATH_SENTINEL), false);
  assert.equal(serializedAudit.includes(SENSITIVE_EMAIL_SENTINEL), false);
}

async function verifyHydratedCase(page, origin, testCase) {
  const errors = [];
  const onPageError = (error) => errors.push(String(error));
  const onConsole = (message) => {
    if (message.type() === "error") errors.push(message.text());
  };
  page.on("pageerror", onPageError);
  page.on("console", onConsole);

  const response = await page.goto(`${origin}${testCase.path}`, {
    waitUntil: "domcontentloaded"
  });
  assert.equal(response?.status(), 404);
  await page.locator('[data-not-found-ready="true"]').waitFor();
  await page.waitForFunction(() =>
    window.__notFoundEvents?.some((entry) => entry.event === "not_found_view")
  );
  await page.waitForFunction(() => window.__posthogAudit?.inits.length > 0);

  assert.equal(
    await page.locator("main").getAttribute("data-not-found-locale"),
    testCase.locale
  );
  assert.equal(
    await page.locator("main").getAttribute("data-not-found-surface"),
    testCase.surface
  );
  assert.equal(
    await page.locator("html").getAttribute("lang"),
    testCase.locale
  );
  assert.equal(await page.locator("h1").count(), 1);
  assert.equal(await page.locator("h1").innerText(), testCase.heading);
  assert.equal(
    await page.locator("[data-not-found-target]").first().getAttribute("href"),
    testCase.primaryHref
  );
  assert.ok(
    (await page.locator("nav").getAttribute("aria-label"))?.trim().length > 0
  );
  assert.equal(await page.locator('link[rel="canonical"]').count(), 0);
  const robots = await page.locator('meta[name="robots"]').allTextContents();
  const robotContents = await page
    .locator('meta[name="robots"]')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("content")));
  assert.ok(robotContents.some((content) => content?.includes("noindex")));
  assert.equal(robots.length, robotContents.length);

  const viewEvent = await page.evaluate(() =>
    window.__notFoundEvents.find((entry) => entry.event === "not_found_view")
  );
  assert.equal(viewEvent.props.page_type, "not_found");
  assert.equal(viewEvent.props.detected_locale, testCase.locale);
  assert.equal(viewEvent.props.requested_surface, testCase.surface);
  assert.equal("path" in viewEvent.props, false);
  assert.equal("pathname" in viewEvent.props, false);
  assert.equal("referrer" in viewEvent.props, false);

  await page
    .locator("[data-not-found-target]")
    .first()
    .evaluate((element) => {
      element.addEventListener("click", (event) => event.preventDefault(), {
        once: true
      });
    });
  await page.locator("[data-not-found-target]").first().click();
  await page.waitForFunction(() =>
    window.__notFoundEvents?.some(
      (entry) => entry.event === "not_found_recovery_click"
    )
  );
  const clickEvent = await page.evaluate(() =>
    window.__notFoundEvents.find(
      (entry) => entry.event === "not_found_recovery_click"
    )
  );
  assert.equal(
    clickEvent.props.target,
    testCase.surface === "other" ? "home" : testCase.surface
  );
  assert.equal(clickEvent.props.detected_locale, testCase.locale);
  assert.equal("path" in clickEvent.props, false);
  assert.equal("pathname" in clickEvent.props, false);
  assert.equal("referrer" in clickEvent.props, false);

  const posthogAudit = await page.evaluate(() => window.__posthogAudit);
  assert.ok(posthogAudit.inits.length > 0);
  for (const init of posthogAudit.inits) {
    assert.equal(init.options.capture_pageview, false);
    assert.equal(init.options.capture_pageleave, false);
  }
  assert.equal(
    posthogAudit.events.some(
      (entry) => entry.event === "$pageview" || entry.event === "$pageleave"
    ),
    false
  );
  for (const event of posthogAudit.events) {
    assert.equal("path" in event.props, false);
    assert.equal("pathname" in event.props, false);
    assert.equal("referrer" in event.props, false);
    const serializedProperties = JSON.stringify(event.props);
    for (const sdkLocationKey of [
      "$current_url",
      "$pathname",
      "$session_entry_url",
      "$session_entry_pathname",
      "$initial_current_url",
      "$referrer"
    ]) {
      assert.equal(serializedProperties.includes(sdkLocationKey), false);
    }
  }
  const serializedAudit = JSON.stringify(posthogAudit);
  for (const sensitiveValue of testCase.sensitiveValues ?? []) {
    assert.ok(page.url().includes(sensitiveValue.urlFragment));
    assert.equal(serializedAudit.includes(sensitiveValue.secret), false);
  }

  const hydrationErrors = errors.filter((message) =>
    /hydration|hydrated|uncaught|not valid|failed to execute/i.test(message)
  );
  assert.deepEqual(hydrationErrors, []);
  page.off("pageerror", onPageError);
  page.off("console", onConsole);
}

async function verifyBrowserBehavior(origin) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  await context.addInitScript(() => {
    window.__posthogAudit = {
      inits: [],
      events: [],
      registrations: [],
      unregistrations: [],
      pending: []
    };
    window.__notFoundEvents = window.__posthogAudit.events;

    const emit = (event, props = {}) => {
      const options = window.__posthogAudit.inits.at(-1)?.options;
      if (!options) {
        window.__posthogAudit.pending.push({ event, props });
        return;
      }

      let captureResult = {
        event,
        properties: {
          ...props,
          $current_url: window.location.href,
          $pathname: window.location.pathname,
          $session_entry_url: window.location.href,
          $session_entry_pathname: window.location.pathname,
          $referrer: document.referrer,
          $initial_current_url: window.location.href,
          $set: {
            $initial_current_url: window.location.href,
            $initial_referrer: document.referrer
          },
          $set_once: {
            $session_entry_url: window.location.href,
            $session_entry_pathname: window.location.pathname
          }
        }
      };
      if (typeof options.before_send === "function") {
        captureResult = options.before_send(captureResult);
      }
      if (captureResult) {
        window.__posthogAudit.events.push({
          event: captureResult.event,
          props: captureResult.properties
        });
      }
    };

    window.posthog = {
      __SV: 1,
      init(projectKey, options) {
        window.__posthogAudit.inits.push({ projectKey, options });
        for (const pending of window.__posthogAudit.pending.splice(0)) {
          emit(pending.event, pending.props);
        }
      },
      capture(event, props = {}) {
        emit(event, props);
      },
      register(props) {
        window.__posthogAudit.registrations.push(props);
      },
      unregister(key) {
        window.__posthogAudit.unregistrations.push(key);
      }
    };
  });
  const page = await context.newPage();

  try {
    await verifyCommonPrivacyCase(page, origin);

    for (const testCase of [
      {
        path: `/zh/blog/${SENSITIVE_PATH_SENTINEL}?email=${encodeURIComponent(SENSITIVE_EMAIL_SENTINEL)}&token=${SENSITIVE_PATH_SENTINEL}`,
        locale: "zh",
        surface: "blog",
        heading: "你要找的页面不存在",
        primaryHref: "/zh/blog",
        sensitiveValues: [
          {
            secret: SENSITIVE_PATH_SENTINEL,
            urlFragment: SENSITIVE_PATH_SENTINEL
          },
          {
            secret: SENSITIVE_EMAIL_SENTINEL,
            urlFragment: encodeURIComponent(SENSITIVE_EMAIL_SENTINEL)
          }
        ]
      },
      {
        path: "/fr/notes/ancienne-note",
        locale: "fr",
        surface: "notes",
        heading: "Cette page n’existe pas",
        primaryHref: "/fr/notes"
      },
      {
        path: "/missing-without-locale",
        locale: "en",
        surface: "other",
        heading: "This page doesn’t exist",
        primaryHref: "/en"
      }
    ]) {
      await verifyHydratedCase(page, origin, testCase);
      await page.evaluate(() => {
        window.__notFoundEvents.length = 0;
      });
    }

    // Doubled slashes would crash the app's history call; the page must land on the plain address instead.
    await page.goto(`${origin}//ja//blog/old-link?x=1`);
    await page.waitForURL(`${origin}/ja/blog/old-link?x=1`);
    await page.locator('[data-not-found-ready="true"]').waitFor();
    assert.equal(await page.locator("main").getAttribute("data-not-found-locale"), "ja");

    // A section typed without a language opens in English, or in the language chosen here before.
    await page.goto(`${origin}/about?x=1`);
    await page.waitForURL(`${origin}/en/about?x=1`);
    await page.evaluate(() => { document.cookie = "NEXT_LOCALE=vi; path=/"; });
    await page.goto(`${origin}/blog`);
    await page.waitForURL(`${origin}/vi/blog`);
    await page.context().clearCookies();

    const noScriptContext = await browser.newContext({
      javaScriptEnabled: false
    });
    const noScriptPage = await noScriptContext.newPage();
    try {
      const response = await noScriptPage.goto(`${origin}/ja/old-link`, {
        waitUntil: "domcontentloaded"
      });
      assert.equal(response?.status(), 404);
      assert.equal(await noScriptPage.locator("h1").count(), 1);
      assert.equal(
        await noScriptPage.locator("h1").innerText(),
        "This page doesn’t exist"
      );
      assert.equal(
        await noScriptPage.locator("html").getAttribute("lang"),
        "en"
      );
      for (const href of [
        "/en",
        "/NguyenLePhong_Lead_Software_Engineer.pdf",
        "/en#contact",
        "/vi",
        "/zh",
        "/ja",
        "/ko",
        "/fr"
      ]) {
        assert.ok(await noScriptPage.locator(`a[href="${href}"]`).count());
      }
    } finally {
      await noScriptContext.close();
    }
  } finally {
    await context.close();
    await browser.close();
  }
}

async function main() {
  await assertRawArtifact();
  const { server, origin } = await startStaticServer();
  try {
    await verifyBrowserBehavior(origin);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve(undefined)));
    });
  }
  console.log("Static not-found verification passed.");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
