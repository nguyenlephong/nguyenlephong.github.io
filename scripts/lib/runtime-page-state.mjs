// Runtime boundary gate: what the header, the archive and the theme control show must follow the reader's last move.
import assert from "node:assert/strict";

import { installExternalRuntimeStubs } from "./runtime-shared.mjs";

export async function verifyPageState(browser, origin) {
  const context = await browser.newContext({
    serviceWorkers: "block",
    viewport: { width: 800, height: 900 }
  });
  try {
    await installExternalRuntimeStubs(context);
    const page = await context.newPage();
    const toggle = page.locator(".nav-mobile-toggle");

    // Leaving a page with its menu open must not bring the menu back on the next visit.
    await page.goto(`${origin}/en`);
    await toggle.click();
    await page.locator('#mobile-nav a[href="/en/blog"]').click();
    await page.waitForURL("**/en/blog");
    await toggle.click();
    await page.goBack();
    await page.waitForURL("**/en");
    await page.goForward();
    await page.waitForURL("**/en/blog");
    assert.equal(await toggle.getAttribute("aria-expanded"), "false", "the menu came back open");

    // The header mounts two theme controls; a choice in one shows in the other.
    await toggle.click();
    await page.locator("#mobile-nav [role=radio]").last().click();
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.locator(".nav-desktop-controls [role=radio][aria-checked=true]").waitFor();
    const last = page.locator(".nav-desktop-controls [role=radio]").last();
    assert.equal(await last.getAttribute("aria-checked"), "true", "the two theme controls disagree");

    // Blog in the header leaves the search; Back returns to it.
    const search = page.locator(".blog-search__input");
    await search.fill("kafka");
    // Polled: waitForURL can hang on an address that only history.replaceState changed.
    for (let i = 0; i < 100 && !page.url().endsWith("?q=kafka"); i += 1) await page.waitForTimeout(50);
    assert.ok(page.url().endsWith("?q=kafka"), "the search never reached the address");
    await page.locator('.nav-link[href="/en/blog"]').click();
    await page.locator(".blog-explorer:not([data-filtered])").waitFor();
    assert.equal(await search.inputValue(), "", "Blog in the header kept the old search");
    await page.goBack();
    await page.locator(".blog-explorer[data-filtered]").waitFor();
    assert.equal(await search.inputValue(), "kafka", "Back lost the search");

    // The pressed control disappears with its filter; the keyboard reader must not be sent back to the top.
    const focused = (selector) => page.locator(`${selector}:focus`).waitFor();
    await page.locator(".blog-search__clear").press("Enter");
    await focused(".blog-search__input");
    await page.locator(".blog-command__toggle").press("Enter");
    await page.locator(".blog-command__option").nth(1).press("Enter");
    await focused(".blog-command__toggle");
    await page.locator(".blog-command__reset").press("Enter");
    await focused(".blog-command__toggle");

    // On the homepage a section link moves the keyboard to that section, not only the view.
    await page.goto(`${origin}/en`);
    await page.locator('.nav-link[href="/en#experience"]').press("Enter");
    await focused("#experience-title");
    return "ok";
  } finally {
    await context.close();
  }
}
