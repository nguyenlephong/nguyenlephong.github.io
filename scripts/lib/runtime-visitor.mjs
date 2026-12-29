// Runtime boundary gate: the buttons a visitor presses must do what they say. Unit tests read the source of these
// components; only a click shows that the result reaches the clipboard, the list or the next visit.
import assert from "node:assert/strict";

import { pageOpener, runChecks } from "./runtime-shared.mjs";

const ARTICLE = "/en/blog/culture/how-to-be-a-kind-engineer";
const CLIPBOARD = { permissions: ["clipboard-read", "clipboard-write"] };
const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText());

export async function verifyVisitorActions(browser, origin) {
  const inPage = pageOpener(browser, origin);

  // One at a time: the clipboard belongs to the machine, not to the page.
  const copies = async () => {
    await inPage("/en/about", CLIPBOARD, async (page) => {
      await page.locator(".about-copy").click();
      await page.locator('.about-copy[data-state="copied"]').waitFor();
      // A second press starts the message over: the first timer must not cut it short.
      await page.waitForTimeout(1200);
      await page.locator(".about-copy").click();
      await page.waitForTimeout(1200);
      assert.equal(await page.locator(".about-copy").getAttribute("data-state"), "copied");
      const email = await clipboard(page);
      assert.match(email, /^[^@\s]+@[^@\s]+$/, "the email button copied something else");
      await page.locator('.about-copy[data-state="idle"]').waitFor();
      // No clipboard (http, an old in-app browser): the address is selected so it can be copied by hand.
      await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("denied")); });
      await page.locator(".about-copy").click();
      await page.locator('.about-copy[data-state="failed"]').waitFor();
      const failedAt = Date.now();
      assert.equal(await page.evaluate(() => getSelection().toString().trim()), email);
      const results = await page.evaluate(() => window.__events.filter(({ event }) => event === "cv_email_copy").map(({ properties }) => properties.result));
      assert.deepEqual(results, ["copied", "copied", "failed"]);
      await page.locator('.about-copy[data-state="idle"]').waitFor();
      assert.ok(Date.now() - failedAt >= 3000, "the hint to copy by hand went away too soon to read");
    });
    await inPage("/en", CLIPBOARD, async (page) => {
      await page.getByRole("button", { name: "Copy a brief to forward" }).click();
      await page.waitForFunction(() => window.__events.some(({ event }) => event === "cv_brief_copy"));
      const brief = await clipboard(page);
      assert.equal(brief.match(/^- /gm)?.length, 3, `the brief carries three proofs:\n${brief}`);
      assert.match(brief, /linkedin\.com/);
    });
  };

  return runChecks({
    "copy buttons fill the clipboard": copies,

    async "a reader who comes back is offered the place they left"() {
      const leaveByLink = async (page) => {
        // The article is unmounted when the next page is already in the address bar.
        await page.locator('.nav-links a[href="/en/blog"]').first().click();
        await page.waitForURL("**/en/blog");
        await page.waitForTimeout(300);
      };
      const leaveTheSite = (page) => page.goto("about:blank");
      const scrollDown = (page) => page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight * 0.45);
        return window.scrollY;
      });
      const scrollAndWait = async (page) => {
        const y = await scrollDown(page);
        await page.waitForTimeout(100);
        return y;
      };
      // A busy phone: the reader leaves before the browser has reported the scroll.
      const scrollUnreported = async (page) => {
        await page.evaluate(() => window.addEventListener("scroll", (event) => event.stopImmediatePropagation(), { capture: true }));
        return scrollAndWait(page);
      };
      // A slow phone: the reader is down the page before any script has run, and does not scroll again.
      const scrollBeforeScripts = async (page) => {
        const scripts = "**/_next/static/**/*.js";
        let release;
        const held = new Promise((resolve) => { release = resolve; });
        await page.route(scripts, async (route) => { await held; await route.fallback(); });
        await page.goto(`${origin}${ARTICLE}`, { waitUntil: "commit" });
        await page.locator("footer").last().waitFor({ state: "attached" });
        const y = await scrollDown(page);
        release();
        await page.locator(".nav-search-kbd").first().waitFor({ state: "attached" });
        await page.waitForLoadState("networkidle");
        await page.unroute(scripts);
        return y;
      };
      const comeBack = (leave, scroll = scrollAndWait) => inPage(ARTICLE, {}, async (page) => {
        const left = await scroll(page);
        await leave(page);
        await page.goto(`${origin}${ARTICLE}`);
        await page.locator(".resume-pill__action").click();
        await page.waitForFunction((y) => Math.abs(window.scrollY - y) < window.innerHeight, left);
      });
      await Promise.all([
        comeBack(leaveByLink),
        comeBack(leaveTheSite),
        comeBack(leaveTheSite, scrollUnreported),
        comeBack(leaveTheSite, scrollBeforeScripts)
      ]);
    },

    async "a reaction shows as chosen, and a second press takes it back"() {
      await inPage(ARTICLE, {}, async (page) => {
        const reaction = page.locator(".blog-react").first();
        await reaction.scrollIntoViewIfNeeded();
        // The counters load on the way down; a press before that is ignored.
        await page.waitForFunction(() => {
          const button = document.querySelector(".blog-react");
          if (button.getAttribute("aria-pressed") === "false") button.click();
          return button.getAttribute("aria-pressed") === "true";
        }, null, { polling: 300 });
        await reaction.click();
        // At once: the gate blocks the counter's server, so a later look would only see the failed write rolled back.
        assert.equal(await reaction.getAttribute("aria-pressed"), "false", "the second press kept the reaction");
      });
    },

    async "a topic, then a reading time, narrow the list"() {
      await inPage("/en/blog", {}, async (page) => {
        const count = page.locator(".blog-explorer [role=status]").first();
        const changed = async (before) => {
          await page.waitForFunction((old) => document.querySelector(".blog-explorer [role=status]").textContent !== old, before);
          return count.textContent();
        };
        const all = await count.textContent();
        await page.locator(".blog-command__toggle").click();
        await page.locator(".blog-command__option").nth(1).click();
        const topic = await changed(all);
        await page.keyboard.press("Escape");
        await page.locator(".blog-times button").first().click();
        await changed(topic);
      });
    },

    async "switching language keeps the reader near the same paragraph"() {
      await inPage(ARTICLE, { viewport: { width: 1280, height: 900 } }, async (page) => {
        const section = () => page.evaluate(() => {
          const passed = [...document.querySelectorAll("[data-article-content] h2")].filter((h) => h.getBoundingClientRect().top < 200);
          return passed.length;
        });
        await page.evaluate(() => {
          const heads = document.querySelectorAll("[data-article-content] h2");
          window.scrollTo(0, heads[2].getBoundingClientRect().top + window.scrollY - 100);
        });
        const before = await section();
        const menu = page.locator(".nav-desktop-controls .locale-menu");
        await menu.locator(".locale-menu-trigger").click();
        await menu.locator('.locale-menu-item[lang="vi"]').click();
        await page.waitForURL("**/vi/blog/**");
        await page.waitForFunction(() => document.documentElement.lang === "vi" && window.scrollY > 300);
        await page.waitForTimeout(500);
        assert.equal(await section(), before, "the Vietnamese page opened at another section");
      });
    },

    async "Tab reaches the reader tools at the end of an article"() {
      await inPage(ARTICLE, {}, async (page) => {
        await page.locator(".app-footer a").first().focus();
        await page.locator(".blog-reader-tools--at-footer").waitFor({ state: "attached" });
        await page.waitForTimeout(400);
        await page.keyboard.press("Shift+Tab");
        const trigger = page.locator(".blog-reader-tools__trigger:focus");
        await trigger.waitFor({ timeout: 2000 });
        await page.waitForFunction(() => getComputedStyle(document.querySelector(".blog-reader-tools")).opacity === "1");
        await page.keyboard.press("Enter");
        await page.locator("#blog-reader-tools-panel").waitFor();
      });
    },

    async "Tab reaches the reader tools before their fade in has run"() {
      await inPage(ARTICLE, {}, async (page, context) => {
        // A stopped animation clock stands in for a machine too busy to draw the fade.
        const devtools = await context.newCDPSession(page);
        await devtools.send("Animation.enable");
        await devtools.send("Animation.setPlaybackRate", { playbackRate: 0 });
        await page.reload({ waitUntil: "load" });
        await page.locator(".app-footer a").first().focus();
        await page.locator(".blog-reader-tools--visible.blog-reader-tools--at-footer").waitFor({ state: "attached" });
        await page.keyboard.press("Shift+Tab");
        assert.equal(await page.evaluate(() => document.activeElement?.className), "blog-reader-tools__trigger");
      });
    },

    async "Next in the gallery shows the next picture"() {
      await inPage("/en/gallery", { viewport: { width: 1280, height: 900 } }, async (page) => {
        // Certificates link out to their issuer; only pictures open here.
        const pictures = page.locator('.gallery-card[aria-haspopup="dialog"]');
        const second = await pictures.nth(1).evaluate((link) => link.href);
        await pictures.first().click();
        const opened = page.locator(".gallery-lb-original");
        await opened.waitFor();
        await page.locator(".gallery-lb-nav").last().click();
        await page.waitForFunction((href) => document.querySelector(".gallery-lb-original")?.href === href, second);
      });
    },

    async "the quiz on a phone opens with the guess button in sight"() {
      await inPage("/en/guess", { viewport: { width: 375, height: 812 } }, async (page) => {
        const button = page.locator(".guess__stage .play__show");
        await button.waitFor();
        const seen = await button.evaluate((el) => {
          const { x, bottom } = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(x + 20, bottom - 4));
        });
        assert.ok(seen, "the guess button is covered or below the first screen");
        await button.click();
        await page.locator(".guess__line button[data-side]").waitFor();
      });
    },

    async "the ground behind the quiz is drawn in a worker, not on the page's thread"() {
      await inPage("/en/guess", {}, async (page) => {
        await page.locator(".guess__field[data-renderer]").waitFor({ state: "attached" });
        assert.equal(page.workers().filter((worker) => worker.url().startsWith("http")).length, 1);
      });
    },

    async "a guess in the quiz is scored and remembered"() {
      await inPage("/en/guess", {}, async (page) => {
        await page.locator(".guess__stage .play__range input").press("Enter");
        const scored = page.locator(".guess__line button[data-side]");
        await scored.first().waitFor();
        const side = await scored.first().getAttribute("data-side");
        await page.reload();
        await page.locator(`.guess__line button[data-side="${side}"]`).first().waitFor();
      });
    }
  });
}
