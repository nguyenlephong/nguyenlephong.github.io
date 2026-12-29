// Runtime boundary gate: article reading font, reader tools, page controls and the optional diagram viewer.
import assert from "node:assert/strict";

import { createArtifactIndex } from "./artifact-index.mjs";
import {
  OUT_DIR,
  installExternalRuntimeStubs,
  localRequestPath,
  pageOpener,
  runChecks
} from "./runtime-shared.mjs";

const PUBLIC_ARTICLE = "/en/blog/culture/how-to-be-a-kind-engineer";
const SECOND_ARTICLE = "/en/blog/culture/how-to-review-code-kindly";
const DIAGRAM_VIEWER_MARKER = "Tap a box to see what it does and why it is there.";

export async function findDiagramViewerChunks() {
  const index = await createArtifactIndex(OUT_DIR);
  const diagramChunks = new Set();
  for (const file of index.files()) {
    if (!file.endsWith(".js")) continue;
    const source = await index.readText(file);
    if (source.includes(DIAGRAM_VIEWER_MARKER)) {
      diagramChunks.add(file);
    }
  }
  assert.ok(
    diagramChunks.size > 0,
    "static artifact exposes no identifiable diagram viewer chunk"
  );
  return diagramChunks;
}

export async function verifyPersistedReadingFont(browser, origin) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const persistedFont = "lora";
  const storageKey = "reading_font_preference";

  try {
    await installExternalRuntimeStubs(context);
    await context.addInitScript(
      ({ font, key }) => {
        localStorage.setItem(key, font);
        globalThis.__initialReadingFontFrames = [];
        let remainingFrames = 8;
        const capture = () => {
          const publicRoot = document.querySelector("main, .app-nav");
          const publicRect = publicRoot?.getBoundingClientRect();
          if (document.body && publicRect?.width > 0 && publicRect?.height > 0) {
            globalThis.__initialReadingFontFrames.push({
              attribute: document.documentElement.getAttribute("data-reading-font"),
              fontFamily: getComputedStyle(document.body).fontFamily
            });
            remainingFrames -= 1;
          }
          if (remainingFrames > 0) requestAnimationFrame(capture);
        };
        requestAnimationFrame(capture);
      },
      { font: persistedFont, key: storageKey }
    );

    const snapshot = async (page) => {
      await page.waitForFunction(
        () => globalThis.__initialReadingFontFrames?.length > 0
      );
      return page.evaluate(() => ({
        attribute: document.documentElement.getAttribute("data-reading-font"),
        fontFamily: getComputedStyle(document.body).fontFamily,
        initialFrames: globalThis.__initialReadingFontFrames
      }));
    };
    const assertStableInitialFrames = (label, state, expectedFont) => {
      assert.equal(state.attribute, persistedFont, `${label} lost persisted font`);
      assert.ok(state.initialFrames.length > 0, `${label} captured no pre-paint frame`);
      for (const frame of state.initialFrames) {
        assert.equal(frame.attribute, persistedFont, `${label} flashed the default font attribute`);
        assert.equal(frame.fontFamily, expectedFont, `${label} flashed a different computed font`);
      }
    };

    const directHomePage = await context.newPage();
    const homeResponse = await directHomePage.goto(`${origin}/en`, {
      waitUntil: "networkidle"
    });
    assert.equal(homeResponse?.status(), 200);
    const directHome = await snapshot(directHomePage);

    const articlePage = await context.newPage();
    const articleResponse = await articlePage.goto(`${origin}${PUBLIC_ARTICLE}`, {
      waitUntil: "networkidle"
    });
    assert.equal(articleResponse?.status(), 200);
    const directArticle = await snapshot(articlePage);

    await articlePage.evaluate(() => {
      globalThis.__navigationReadingFontFrames = [];
      let remainingFrames = 24;
      const capture = () => {
        globalThis.__navigationReadingFontFrames.push(
          getComputedStyle(document.body).fontFamily
        );
        remainingFrames -= 1;
        if (remainingFrames > 0) requestAnimationFrame(capture);
      };
      requestAnimationFrame(capture);
    });
    await Promise.all([
      articlePage.waitForURL(`${origin}/en`),
      articlePage.locator("a.brand").click()
    ]);
    await articlePage.waitForLoadState("networkidle");
    await articlePage.waitForFunction(
      () => globalThis.__navigationReadingFontFrames?.length >= 2
    );
    const clientHome = await articlePage.evaluate(() => ({
      attribute: document.documentElement.getAttribute("data-reading-font"),
      fontFamily: getComputedStyle(document.body).fontFamily,
      navigationFrames: globalThis.__navigationReadingFontFrames
    }));

    await articlePage.reload({ waitUntil: "networkidle" });
    const reloadedHome = await snapshot(articlePage);

    assertStableInitialFrames("direct Home", directHome, directHome.fontFamily);
    assertStableInitialFrames("direct article", directArticle, directHome.fontFamily);
    assertStableInitialFrames("reloaded Home", reloadedHome, directHome.fontFamily);
    assert.equal(directArticle.fontFamily, directHome.fontFamily);
    assert.equal(clientHome.attribute, persistedFont);
    assert.equal(clientHome.fontFamily, directHome.fontFamily);
    assert.ok(clientHome.navigationFrames.length > 0);
    assert.ok(
      clientHome.navigationFrames.every((fontFamily) => fontFamily === directHome.fontFamily),
      "Article to Home navigation flashed a different computed font"
    );
    assert.equal(reloadedHome.fontFamily, directHome.fontFamily);

    await directHomePage.close();
    await articlePage.close();
    return {
      font: persistedFont,
      fontFamily: directHome.fontFamily,
      initialFrameSamples:
        directHome.initialFrames.length +
        directArticle.initialFrames.length +
        reloadedHome.initialFrames.length,
      navigationFrameSamples: clientHome.navigationFrames.length
    };
  } finally {
    await context.close();
  }
}

export async function verifyReaderPathnameRemount(browser, origin) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const pageErrors = [];
  try {
    await installExternalRuntimeStubs(context);
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    const response = await page.goto(`${origin}${PUBLIC_ARTICLE}`, {
      waitUntil: "domcontentloaded"
    });
    assert.equal(response?.status(), 200);
    await page.evaluate(() => {
      window.__readerDocumentMarker = "reader-document";
      window.scrollTo(0, 900);
    });

    const trigger = page.locator(".blog-reader-tools__trigger");
    await trigger.waitFor({ state: "visible" });
    await trigger.click();
    assert.equal(await trigger.getAttribute("aria-expanded"), "true");
    assert.equal(await page.locator("#blog-reader-tools-panel").count(), 1);

    await page.evaluate((pathname) => {
      window.history.pushState(null, "", pathname);
    }, SECOND_ARTICLE);
    await page.waitForURL(`**${SECOND_ARTICLE}`);
    const markerAfterArticleB = await page.evaluate(
      () => window.__readerDocumentMarker
    );
    assert.equal(
      markerAfterArticleB,
      "reader-document",
      "article A to B should stay inside the same document"
    );
    // The URL changes at once; React closes the panel a render later.
    await page
      .locator('.blog-reader-tools__trigger[aria-expanded="false"]')
      .waitFor({ timeout: 5000 });

    await page.evaluate((pathname) => {
      window.history.pushState(null, "", pathname);
    }, PUBLIC_ARTICLE);
    await page.waitForURL(`**${PUBLIC_ARTICLE}`);
    assert.equal(
      await page.evaluate(() => window.__readerDocumentMarker),
      "reader-document",
      "article B to A should stay inside the same document"
    );
    assert.equal(
      await page
        .locator(".blog-reader-tools__trigger")
        .getAttribute("aria-expanded"),
      "false"
    );
    assert.equal(await page.locator("#blog-reader-tools-panel").count(), 0);
    assert.deepEqual(pageErrors, []);

    return { articleA: PUBLIC_ARTICLE, articleB: SECOND_ARTICLE };
  } finally {
    await context.close();
  }
}

export async function verifyOptionalDiagramBoundary(
  browser,
  origin,
  diagramChunks
) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const pageErrors = [];
  const requestedDiagramChunks = [];
  try {
    await installExternalRuntimeStubs(context);
    const page = await context.newPage();
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("request", (request) => {
      const localPath = localRequestPath(request.url(), origin);
      if (localPath && diagramChunks.has(localPath)) {
        requestedDiagramChunks.push(localPath);
      }
    });

    const response = await page.goto(`${origin}${PUBLIC_ARTICLE}`, {
      waitUntil: "networkidle"
    });
    assert.equal(response?.status(), 200);
    assert.equal(await page.locator("figure[data-blog-diagram]").count(), 0);
    assert.deepEqual(
      requestedDiagramChunks,
      [],
      "ordinary article downloaded the optional diagram viewer"
    );
    assert.deepEqual(pageErrors, []);

    return {
      article: PUBLIC_ARTICLE,
      emittedRuntimeChunks: diagramChunks.size,
      requestedRuntimeChunks: requestedDiagramChunks.length
    };
  } finally {
    await context.close();
  }
}

export async function verifyReaderControls(browser, origin) {
  const inPage = pageOpener(browser, origin);

  const checks = {
    async "publish dates match west of UTC"() {
      await inPage("/en/blog", { timezoneId: "America/Los_Angeles" }, async (page) => {
        const dates = await page.$$eval("time[datetime]", (times) =>
          times.map((time) => ({ iso: time.dateTime, shown: time.textContent }))
        );
        assert.ok(dates.length > 0);
        const wrong = dates.filter(
          ({ iso, shown }) => !new RegExp(`\\b${Number(iso.slice(8, 10))}, `).test(shown)
        );
        assert.deepEqual(wrong, []);
      });
    },
    async "Back from an in-page anchor leaves the progress bar idle"() {
      await inPage(PUBLIC_ARTICLE, {}, async (page) => {
        await page.evaluate(() => {
          window.location.hash = document.querySelector("h2[id]").id;
        });
        await page.goBack();
        await page.waitForTimeout(500);
        assert.equal(await page.locator(".route-progress--loading").count(), 0);
      });
    },
    async "a chosen theme survives a system theme change"() {
      await inPage("/en", { colorScheme: "light" }, async (page) => {
        await page.locator('button[aria-label="Dark theme"]:visible').first().click();
        await page.emulateMedia({ colorScheme: "dark" });
        await page.waitForTimeout(300);
        await page.emulateMedia({ colorScheme: "light" });
        await page.waitForTimeout(300);
        assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
      });
    },
    async "search loads again after a failed first open"() {
      await inPage("/en", {}, async (page, context) => {
        const isIndex = (url) => url.origin === origin && url.pathname.endsWith(".json");
        const block = (route) => route.abort();
        await context.route(isIndex, block);
        const input = page.locator("dialog[open] input");
        await page.keyboard.press("Control+k");
        await input.fill("caching");
        await page.getByText("Search could not load").first().waitFor({ timeout: 8000 });
        await page.keyboard.press("Escape");
        await input.waitFor({ state: "hidden" });
        // The close event reaches React just after the dialog hides; a shortcut before that is ignored.
        await page.waitForTimeout(300);
        await context.unroute(isIndex, block);
        await page.keyboard.press("Control+k");
        await page.locator('dialog[open] [role="option"]').first().waitFor({ timeout: 8000 });
      });
    },
    async "Space presses the focused button in the English app"() {
      await inPage("/en/apps/english", {}, async (page) => {
        const button = await page.locator('button[aria-pressed="false"]').first().elementHandle();
        await button.focus();
        await page.keyboard.press("Space");
        await page.waitForTimeout(200);
        assert.equal(await button.getAttribute("aria-pressed"), "true");
      });
    },
    async "the English app covers a quiz card, saves the grade and brings the card back the next day"() {
      await inPage("/vi/apps/english", {}, async (page) => {
        const card = page.locator(".english-study-card");
        const lap = page.locator(".english-session-panel strong").first();
        await page.locator(".english-topic", { hasText: "chờ chút" }).click();
        assert.equal(await lap.innerText(), "1/5");
        assert.equal(await card.locator("h2").evaluate((term) => term.closest("[lang]").lang), "en");

        await card.getByRole("button", { name: "Mở đáp án" }).click();
        await card.getByRole("button", { name: "Nhớ rồi" }).click();
        const focused = () => page.evaluate(() => document.activeElement?.className ?? "");
        assert.equal(await focused(), "english-study-card", "grading must not drop the keyboard focus");
        await page.locator(".english-mode-grid").getByRole("button", { name: "Điền từ" }).click();
        assert.equal(await page.locator(".english-term-row").count(), 0, "the card gave the answer away");
        const input = page.locator(".english-answer-input input");
        await input.fill("something else");
        await input.press("Enter");
        await page.locator(".english-result--wrong").waitFor({ timeout: 3000 });
        assert.equal(await lap.innerText(), "2/6", "a forgotten card must come back in the same session");

        // The answer is on screen now, so another mode must not ask for the same card again.
        await page.locator(".english-mode-grid").getByRole("button", { name: "Quiz" }).click();
        assert.equal(await lap.innerText(), "3/6");
        await page.locator(".english-choice-grid button").first().click();
        await page
          .locator(".english-practice-card [role=status]", { hasText: /^(Đúng rồi|Chưa đúng)/ })
          .waitFor({ timeout: 3000 });
        await page.keyboard.press("Enter");
        assert.equal(await lap.innerText().then((text) => text.split("/")[0]), "4", "Enter must open the next card");

        await page.clock.setFixedTime(Date.now() + 86_400_000);
        await page.reload({ waitUntil: "networkidle" });
        await page
          .locator(".english-topic", { hasText: "chờ chút" })
          .getByText("3 thẻ tới hạn")
          .waitFor({ timeout: 3000 });
      });
    },
    async "changing the English mode never asks for the word that was just on screen"() {
      await inPage("/vi/apps/english", {}, async (page) => {
        const lap = page.locator(".english-session-panel strong").first();
        const term = page.locator(".english-term-row h2");
        const tab = (name) => page.locator(".english-mode-grid").getByRole("button", { name });
        await page.locator(".english-topic", { hasText: "chờ chút" }).click();
        const seen = await term.innerText();
        await tab("Điền từ").click();
        await page.getByRole("button", { name: "Chưa nhớ, mở thẻ" }).click();
        assert.notEqual(await term.innerText(), seen, "the quiz asked for the word on the open card");
        await tab("Điền từ").click();
        assert.equal(await lap.innerText(), "1/6", "pressing the active mode must do nothing");

        await tab("Lật thẻ").click();
        while (!/^(\d+)\/\1$/.test(await lap.innerText())) {
          await page.getByRole("button", { name: "Bỏ qua" }).click();
        }
        await page.getByRole("button", { name: "Mở đáp án" }).click();
        await tab("Quiz").click();
        await term.getByText("Xong lượt này").waitFor({ timeout: 3000 });
      });
    },
    async "an English tab left open overnight shows what is due in the morning"() {
      await inPage("/vi/apps/english", {}, async (page) => {
        const topic = page.locator(".english-topic", { hasText: "chờ chút" });
        await topic.click();
        for (let card = 0; card < 5; card += 1) {
          await page.getByRole("button", { name: "Mở đáp án" }).click();
          await page.getByRole("button", { name: "Nhớ rồi" }).click();
        }
        await topic.getByText("Hôm nay xong rồi").waitFor({ timeout: 3000 });
        await topic.click();
        await page.getByRole("heading", { name: "Hôm nay xong rồi" }).waitFor({ timeout: 3000 });
        await page.clock.setFixedTime(Date.now() + 86_400_000);
        await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
        await topic.getByText("5 thẻ tới hạn").waitFor({ timeout: 3000 });
        await page.getByRole("button", { name: "Ôn lượt tiếp" }).waitFor({ timeout: 3000 });
        assert.equal(await page.getByRole("heading", { name: "Hôm nay xong rồi" }).count(), 0);
      });
    },
    async "English progress can be carried to another browser"() {
      await inPage("/vi/apps/english", { permissions: ["clipboard-read", "clipboard-write"] }, async (page) => {
        const topic = page.locator(".english-topic", { hasText: "chờ chút" });
        await topic.click();
        await page.getByRole("button", { name: "Mở đáp án" }).click();
        await page.getByRole("button", { name: "Chưa nhớ" }).click();
        await page.getByRole("button", { name: "Chép tiến độ" }).click();
        await page.getByText("Đã chép.").waitFor({ timeout: 3000 });
        await page.evaluate(() => localStorage.clear());
        await page.reload({ waitUntil: "networkidle" });
        await topic.getByText("5 thẻ chưa ôn").waitFor({ timeout: 3000 });
        await page.getByRole("button", { name: "Mở đáp án" }).click();
        await page.getByRole("button", { name: "Nhớ rồi" }).click();
        await page.evaluate(() => localStorage.clear());
        await page.getByRole("button", { name: "Dán tiến độ" }).click();
        await page.getByText("Đã gộp 1 thẻ").waitFor({ timeout: 3000 });
        assert.equal(await page.getByRole("button", { name: "Chấm lại" }).count(), 0);
        await topic.getByText("1 thẻ tới hạn").waitFor({ timeout: 3000 });
      });
    },
    async "the English page never shows a card that is not in the session"() {
      const html = await (await fetch(`${origin}/vi/apps/english`)).text();
      const card = /<article[^]*?<\/article>/.exec(html)?.[0] ?? "";
      assert.match(card, /Đang lấy thẻ/);
      assert.doesNotMatch(card, /<h2/);
    },
    async "the English page comes back to the last mode and deck"() {
      await inPage("/vi/apps/english", { viewport: { width: 390, height: 844 } }, async (page) => {
        const mode = page.locator('.english-mode-grid [aria-pressed="true"]');
        const deck = page.locator(".english-topic.is-active");
        await page.locator(".english-topic", { hasText: "TOEIC" }).click();
        await page.locator(".english-mode-grid").getByRole("button", { name: "Quiz" }).click();
        await page.reload();
        await page.locator(".english-choice-grid button").first().waitFor({ timeout: 3000 });
        assert.equal(await mode.innerText(), "Quiz");
        assert.match(await deck.innerText(), /TOEIC/);
        const { x, width } = await deck.boundingBox();
        assert.ok(x >= 0 && x + width <= 390, `the deck is at ${x}`);
        await page.evaluate(() => localStorage.setItem("english-review:last", '{"mode":"gone","topicId":"gone"}'));
        await page.reload();
        await page.getByRole("button", { name: "Mở đáp án" }).waitFor({ timeout: 3000 });
        assert.match(await deck.innerText(), /Tất cả/);
      });
    },
    async "an English answer brings its result and next step into view"() {
      await inPage("/vi/apps/english", { viewport: { width: 390, height: 664 } }, async (page) => {
        const inView = (name) =>
          page.waitForFunction(
            (label) => {
              const button = [...document.querySelectorAll(".english-workbench button")].find((item) => item.textContent.includes(label));
              const box = button?.getBoundingClientRect();
              return box && box.top > 72 && box.bottom <= innerHeight;
            },
            name,
            { timeout: 3000 },
          );
        await page.locator("summary").click();
        await page.locator(".english-slang-item", { hasText: "Stamina" }).click();
        await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
        await page.getByRole("button", { name: "Mở đáp án" }).evaluate((button) => button.click());
        await inView("Nhớ rồi");
        await page.locator(".english-mode-grid").getByRole("button", { name: "Quiz" }).click();
        await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
        await page.locator(".english-choice-grid button").first().evaluate((button) => button.click());
        await inView("Tiếp theo");
      });
    },
    async "a double tap on a closed English card never grades it"() {
      await inPage("/vi/apps/english", { viewport: { width: 390, height: 664 } }, async (page) => {
        const reveal = page.getByRole("button", { name: "Mở đáp án" });
        const term = page.locator("#english-active-term");
        await reveal.waitFor({ timeout: 3000 });
        // The clock stands still between the two taps, so a slow machine cannot turn them into two separate ones.
        await page.clock.install();
        for (const spot of [0.1, 0.5, 0.9, 0.98]) {
          await reveal.waitFor({ timeout: 3000 });
          await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
          const box = await reveal.boundingBox();
          const top = Math.max(box.y, 80);
          const y = top + (Math.min(box.y + box.height, 660) - top) * spot;
          for (const x of [100, 290]) {
            await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
            const opened = await term.innerText();
            await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1000)));
            await page.mouse.click(x, y);
            await page.waitForTimeout(120);
            await page.mouse.click(x, y);
            await page.waitForTimeout(100);
            await page.clock.resume();
            assert.equal(await term.innerText(), opened, `skipped at ${x}, ${Math.round(y)}`);
            assert.equal(await page.evaluate(() => localStorage.getItem("english-review:v1")), null, `graded at ${x}, ${Math.round(y)}`);
            await page.getByRole("button", { name: "Lượt mới" }).evaluate((button) => button.click());
            await reveal.waitFor({ timeout: 3000 });
          }
        }
      });
    },
    async "a closed English card does not hint at the meaning"() {
      await inPage("/vi/apps/english", {}, async (page) => {
        const card = page.locator(".english-study-card");
        await page.locator("summary").click();
        await page.locator(".english-slang-item", { hasText: "GHOST" }).click();
        assert.equal(await card.getByText("then suddenly they are gone").count(), 0);
        await page.getByRole("button", { name: "Mở đáp án" }).click();
        await card.getByText("then suddenly they are gone").waitFor({ timeout: 3000 });
        await page.locator(".english-slang-item", { hasText: "Stamina" }).click();
        await card.getByText("/ˈstæmənə/").waitFor({ timeout: 3000 });
      });
    },
    async "the first English card can be opened without scrolling"() {
      for (const viewport of [{ width: 390, height: 664 }, { width: 1280, height: 720 }]) {
        await inPage("/vi/apps/english", { viewport }, async (page) => {
          const reveal = page.getByRole("button", { name: "Mở đáp án" });
          await reveal.waitFor({ timeout: 3000 });
          const label = await reveal.getByText("Mở đáp án").boundingBox();
          assert.ok(label.y + label.height < viewport.height, `label ends at ${label.y + label.height}`);
          await reveal.click({ position: { x: 20, y: 20 } });
          await page.getByRole("button", { name: "Nhớ rồi" }).waitFor({ timeout: 3000 });
        });
      }
    },
    async "an emptied deck of hard English words says how to fill it"() {
      await inPage("/vi/apps/english", {}, async (page) => {
        const card = page.locator(".english-study-card");
        const mark = card.getByRole("button", { name: "Từ khó" });
        await mark.click();
        await page.locator(".english-topic", { hasText: "Từ khó" }).click();
        await mark.click();
        await page.getByRole("button", { name: "Lượt mới" }).click();
        await card.getByText("Chưa có từ khó nào").waitFor({ timeout: 3000 });
        await card.getByRole("button", { name: "Ôn tất cả" }).click();
        await card.getByRole("button", { name: "Mở đáp án" }).waitFor({ timeout: 3000 });
        await page.locator(".english-warmup button").first().click();
        const sent = await page.evaluate(() => window.__events);
        const last = (name) => sent.filter(({ event }) => event === name).map(({ properties }) => properties);
        assert.deepEqual(last("english_practice_mark_hard").map(({ hard }) => hard), [true, false]);
        assert.deepEqual(last("english_practice_shuffle").map(({ source }) => source), ["panel", "finished"]);
        assert.deepEqual(last("english_practice_tts").map(({ slang_id }) => slang_id ?? "warmup"), ["warmup"]);
      });
    },
    async "one wrong letter in an English blank gets a second try"() {
      await inPage("/vi/apps/english", { viewport: { width: 390, height: 700 } }, async (page) => {
        const result = page.locator(".english-practice-card [role=status]");
        const input = page.locator(".english-answer-input input");
        await page.locator(".english-mode-grid").getByRole("button", { name: "Điền từ" }).click();
        await page.locator(".english-deck summary").click();
        await page.locator(".english-slang-item", { hasText: "Accommodation" }).click();
        await page.waitForFunction(() => {
          const { top, bottom } = document.querySelector(".english-answer-input").getBoundingClientRect();
          return top > 72 && bottom < innerHeight;
        }, undefined, { timeout: 3000 });
        assert.equal(await input.getAttribute("autocorrect"), "off", "the phone must not fix the answer");
        await input.fill("acommodation");
        await input.press("Enter");
        await input.press("Enter");
        assert.match(await result.innerText(), /^Gần đúng/, "a second Enter must not grade the same typo");
        await input.fill("accommodation");
        await input.press("Enter");
        assert.match(await result.innerText(), /^Đúng rồi/);
      });
    },
    async "a wrong tap on an English card can be taken back"() {
      await inPage("/vi/apps/english", {}, async (page) => {
        const card = page.locator(".english-study-card");
        const press = (name) => card.getByRole("button", { name }).click();
        const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("english-review:v1") ?? "{}").reviews ?? {});
        await page.locator(".english-topic", { hasText: "chờ chút" }).click();
        const first = await card.locator("h2").innerText();
        assert.equal(await card.getByRole("button", { name: "Chấm lại" }).count(), 0);
        await press("Mở đáp án");
        await press("Chưa nhớ");
        await page.keyboard.press("z");
        assert.equal(await card.locator("h2").innerText(), first);
        await press("Chưa nhớ");
        await press("Chấm lại");
        assert.equal(await card.locator("h2").innerText(), first);
        assert.deepEqual(await saved(), {});
        assert.equal(await page.locator(".english-session-panel strong").first().innerText(), "1/5");
        await press("Nhớ rồi");
        assert.deepEqual(Object.values(await saved()).map(({ box }) => box), [0]);

        await press("Mở đáp án");
        const forgotten = await card.locator("h2").innerText();
        await press("Chưa nhớ");
        for (let left = 0; left < 4; left += 1) {
          await press("Mở đáp án");
          await press("Nhớ rồi");
        }
        await card.getByText("Bạn vừa quên 1 từ").waitFor({ timeout: 3000 });
        assert.deepEqual(await card.locator(".english-slang-item strong").allInnerTexts(), [forgotten]);
      });
    },
    async "a grade from another tab is safe from the undo button of an English tab left behind"() {
      await inPage("/vi/apps/english", {}, async (page) => {
        await page.locator(".english-topic", { hasText: "chờ chút" }).click();
        await page.getByRole("button", { name: "Mở đáp án" }).click();
        await page.getByRole("button", { name: "Nhớ rồi" }).click();
        await page.getByRole("button", { name: "Chấm lại" }).waitFor({ timeout: 3000 });
        await page.evaluate(() => Object.defineProperty(document, "hidden", { configurable: true, value: true }));
        const other = await page.context().newPage();
        await other.goto(page.url(), { waitUntil: "networkidle" });
        await other.evaluate(() => localStorage.setItem("english-review:v1", localStorage.getItem("english-review:v1").replace('"box":0', '"box":1')));
        await other.close();
        await page.getByRole("button", { name: "Chấm lại" }).waitFor({ state: "detached", timeout: 3000 });
      });
    },
    async "the English app can be reviewed with the keyboard alone"() {
      await inPage("/vi/apps/english", {}, async (page) => {
        const lap = page.locator(".english-session-panel strong").first();
        const answers = () =>
          page.evaluate(() =>
            window.__events
              .filter(({ event }) => event === "english_practice_answer")
              .map(({ properties }) => properties.correct)
          );
        await page.locator(".english-topic", { hasText: "chờ chút" }).click();
        await page.keyboard.press("2");
        assert.deepEqual(await answers(), [], "a closed card cannot be graded");
        await page.keyboard.press("Space");
        await page.keyboard.press("2");
        await page.keyboard.press("Space");
        await page.keyboard.press("1");
        assert.deepEqual(await answers(), [true, false]);
        await page.keyboard.press("s");
        assert.equal(await lap.innerText(), "3/6", "no key may throw the session away");
        await page.keyboard.down("n");
        await page.keyboard.down("n");
        await page.keyboard.up("n");
        assert.equal(await lap.innerText(), "4/6", "a held key must skip one card only");
        await page.locator(".english-mode-grid").getByRole("button", { name: "Quiz" }).click();
        await page.keyboard.press("3");
        assert.equal((await answers()).length, 3);
        const clipped = await page.locator(".english-study-card").evaluate((card) => {
          card.querySelector("h2").textContent = "Complimentary";
          const edge = card.getBoundingClientRect().right;
          return [...card.querySelectorAll("h2, button")].filter((node) => {
            const range = document.createRange();
            range.selectNodeContents(node);
            return range.getBoundingClientRect().right > edge;
          }).length;
        });
        assert.equal(clipped, 0, "a long word must fit the side card");
        while (await page.getByRole("button", { name: "Bỏ qua" }).or(page.getByRole("button", { name: "Tiếp theo" })).count()) {
          await page.getByRole("button", { name: "Bỏ qua" }).or(page.getByRole("button", { name: "Tiếp theo" })).click();
        }
        const card = await page.locator(".english-study-card").boundingBox();
        const panel = await page.locator(".english-practice").boundingBox();
        assert.ok(card.width > panel.width, "the finished screen belongs in the main column");
      });
    },
    async "the English speaker stops with its card and only reports real failures"() {
      await inPage("/vi/apps/english", {}, async (page) => {
        await page.evaluate(() => {
          let current = null;
          const spoken = (window.__spoken = []);
          const cancel = () => {
            const stopped = current;
            current = null;
            stopped?.onerror?.({ error: "interrupted" });
          };
          const speak = (utterance) => {
            current = utterance;
            spoken.push(utterance);
            utterance.onstart?.();
          };
          Object.defineProperty(window, "speechSynthesis", { value: { cancel, speak } });
          window.__speaking = () => current !== null;
        });
        const card = page.locator(".english-study-card");
        const failure = card.getByText("Không phát được");
        await card.locator(".english-icon-button").first().click();
        await card.locator(".english-icon-button").first().click();
        assert.equal(await failure.count(), 0, "replaying a word is not a failure");
        await card.getByRole("button", { name: "Bỏ qua" }).click();
        assert.equal(await page.evaluate(() => window.__speaking()), false, "the old word kept playing");
        assert.equal(await failure.count(), 0);
        await card.locator(".english-icon-button").first().click();
        await page.evaluate(() => window.__spoken.at(-1).onerror({ error: "synthesis-failed" }));
        await failure.waitFor({ timeout: 3000 });

        const spoken = () => page.evaluate(() => window.__spoken.length);
        await page.locator(".english-mode-grid").getByRole("button", { name: "Nghe" }).click();
        const before = await spoken();
        await page.getByRole("button", { name: "Phát câu" }).click();
        await page.locator(".english-choice-grid button").first().click();
        assert.equal(await spoken(), before + 1);
        await page.getByRole("button", { name: "Tiếp theo" }).click();
        assert.equal(await spoken(), before + 2, "the next sentence must play by itself");
        await page.keyboard.press("Space");
        assert.equal(await spoken(), before + 3, "Space must play the sentence again");
      });
    },
    async "a full storage keeps the English session going and says so"() {
      await inPage("/vi/apps/english", {}, async (page) => {
        await page.evaluate(() => {
          Storage.prototype.setItem = () => {
            throw new DOMException("full", "QuotaExceededError");
          };
        });
        await page.locator(".english-topic", { hasText: "chờ chút" }).click();
        for (let card = 0; card < 5; card += 1) {
          await page.getByRole("button", { name: "Mở đáp án" }).click();
          await page.getByRole("button", { name: "Nhớ rồi" }).click();
        }
        await page.locator(".english-topic", { hasText: "chờ chút" }).getByText("Hôm nay xong rồi").waitFor({ timeout: 3000 });
        await page.locator(".english-topic", { hasText: "Slang" }).click();
        await page.locator(".english-review-strip", { hasText: "chặn lưu trữ" }).waitFor({ timeout: 3000 });
      });
    },
    async "read time keeps what was read before a tab switch"() {
      await inPage(PUBLIC_ARTICLE, {}, async (page) => {
        await page.waitForTimeout(1000);
        const visibleMs = await page.evaluate(() => {
          Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
          document.dispatchEvent(new Event("visibilitychange"));
          return window.__events.find(({ event }) => event === "blog_read_time")?.properties.visible_ms;
        });
        assert.ok(visibleMs >= 1000, `visible_ms was ${visibleMs}`);
      });
    }
  };

  return runChecks(checks);
}
