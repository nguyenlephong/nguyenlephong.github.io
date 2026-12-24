// Runtime boundary gate: a link to a CV section must stop at that section, after GSAP has measured the page too,
// and a link written as plain HTML moves within the app instead of loading the whole page again.
import assert from "node:assert/strict";

import { installExternalRuntimeStubs } from "./runtime-shared.mjs";

const SECTIONS = ["experience", "projects"];

export async function verifySectionLinks(browser, origin) {
  const context = await browser.newContext({
    serviceWorkers: "block",
    viewport: { width: 1280, height: 800 }
  });
  const landed = {};
  try {
    await installExternalRuntimeStubs(context);
    for (const id of SECTIONS) {
      for (const from of ["open", "header"]) {
        const page = await context.newPage();
        if (from === "open") await page.goto(`${origin}/en#${id}`);
        else {
          await page.goto(`${origin}/en/blog`);
          await page.locator(`.nav-link[href="/en#${id}"]`).click();
          await page.waitForURL(`**/en#${id}`);
        }
        // GSAP loads when the page goes idle; a split title is the sign that it ran. Its measuring follows shortly after.
        await page.locator(".cv-line").first().waitFor({ state: "attached" });
        await page.waitForTimeout(1500);
        const { top, padding } = await page.evaluate((target) => ({
          top: document.getElementById(target).getBoundingClientRect().top,
          padding: Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
        }), id);
        assert.ok(
          Math.abs(top - padding) <= 24,
          `#${id} (${from}) stopped ${Math.round(top)}px from the top, expected ${padding}px`
        );
        landed[`${id}:${from}`] = Math.round(top);
        await page.close();
      }
    }
    const page = await context.newPage();
    await page.goto(`${origin}/en/blog`);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => { window.sameDocument = true; });
    await page.locator('a[data-source="blog_paths"]').click();
    await page.waitForURL("**/en/paths");
    assert.equal(await page.evaluate(() => window.sameDocument), true, "a plain link reloaded the page");
    return landed;
  } finally {
    await context.close();
  }
}
