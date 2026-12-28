import playwright from "playwright";

const { chromium } = playwright;
const targetUrl = process.env.HERO_URL ?? "http://localhost:10505/vi";
const sampleMs = Number(process.env.HERO_SAMPLE_MS ?? 2400);
const cpuRate = Number(process.env.HERO_CPU_RATE ?? 4);
const deviceScaleFactor = Number(process.env.HERO_DPR ?? 2);

function percentile(values, ratio) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))];
}

async function measure(browser, reducedMotion) {
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor,
    colorScheme: "dark",
    reducedMotion: reducedMotion ? "reduce" : "no-preference"
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuRate });
  await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await page.bringToFront();

  await page.addInitScript(() => {
    const originalRequestAnimationFrame =
      window.requestAnimationFrame.bind(window);
    const state = {
      enabled: false,
      callbackDurations: [],
      longTasks: []
    };
    window.__heroAnimationPerf = state;

    window.requestAnimationFrame = (callback) =>
      originalRequestAnimationFrame((timestamp) => {
        if (!state.enabled) return callback(timestamp);
        const startedAt = performance.now();
        try {
          return callback(timestamp);
        } finally {
          state.callbackDurations.push(performance.now() - startedAt);
        }
      });

    if ("PerformanceObserver" in window) {
      const observer = new PerformanceObserver((list) => {
        if (!state.enabled) return;
        for (const entry of list.getEntries())
          state.longTasks.push(entry.duration);
      });
      try {
        observer.observe({ type: "longtask", buffered: false });
      } catch {
        // RAF callback timing remains available where Long Task API is absent.
      }
    }
  });

  await page.goto(targetUrl, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(4200);
  await page.evaluate(() => {
    window.__heroAnimationPerf.callbackDurations.length = 0;
    window.__heroAnimationPerf.longTasks.length = 0;
    window.__heroAnimationPerf.enabled = true;
  });
  await page.waitForTimeout(sampleMs);
  const raw = await page.evaluate(() => {
    window.__heroAnimationPerf.enabled = false;
    const canvas = document.querySelector("canvas.ai-particle-field");
    const rect = canvas?.getBoundingClientRect();
    return {
      callbackDurations: window.__heroAnimationPerf.callbackDurations,
      longTasks: window.__heroAnimationPerf.longTasks,
      canvas: canvas
        ? {
            cssWidth: Math.round(rect.width),
            cssHeight: Math.round(rect.height),
            bitmapWidth: canvas.width,
            bitmapHeight: canvas.height,
            // The context lives in a worker, so read the mode the page reports.
            renderer: canvas.dataset.particleRenderer ?? "unavailable"
          }
        : null
    };
  });
  await context.close();

  const callbackBusyMs = raw.callbackDurations.reduce(
    (sum, value) => sum + value,
    0
  );
  return {
    reducedMotion,
    sampleMs,
    cpuRate,
    deviceScaleFactor,
    canvas: raw.canvas,
    raf: {
      callbacks: raw.callbackDurations.length,
      p50Ms: Number(percentile(raw.callbackDurations, 0.5).toFixed(2)),
      p95Ms: Number(percentile(raw.callbackDurations, 0.95).toFixed(2)),
      maxMs: Number(Math.max(0, ...raw.callbackDurations).toFixed(2)),
      busyPercent: Number(((callbackBusyMs / sampleMs) * 100).toFixed(1))
    },
    longTasks: {
      count: raw.longTasks.length,
      maxMs: Number(Math.max(0, ...raw.longTasks).toFixed(2))
    }
  };
}

const launch = () =>
  chromium.launch({
    headless: true,
    args: [
      "--disable-background-timer-throttling",
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding"
    ]
  });

/**
 * CPU time of a whole page, in ms per second. Frames drawn in a worker cost the main thread nothing, so the numbers
 * above cannot see them; the renderer and GPU processes can. Each page gets its own browser, and with it its own GPU process.
 */
async function measureRest(path) {
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor });
    const cdp = await browser.newBrowserCDPSession();
    const cpuSeconds = async () => {
      const { processInfo } = await cdp.send("SystemInfo.getProcessInfo");
      return processInfo
        .filter(({ type }) => type === "renderer" || type === "GPU")
        .reduce((sum, { cpuTime }) => sum + cpuTime, 0);
    };
    const sample = async () => {
      const [from, startedAt] = [await cpuSeconds(), performance.now()];
      await page.waitForTimeout(5_000);
      return Math.round(((await cpuSeconds()) - from) / ((performance.now() - startedAt) / 1e6));
    };
    await page.goto(new URL(path, targetUrl).href, { waitUntil: "load" });
    await page.waitForTimeout(8_000);
    const moving = await sample();
    // The backdrop rests 40 s after the last thing that happened to it.
    await page.waitForTimeout(32_000);
    const resting = await sample();
    const renderer = await page
      .locator("canvas[data-particle-renderer]")
      .getAttribute("data-particle-renderer");
    return { path, renderer, movingCpuMsPerSecond: moving, restingCpuMsPerSecond: resting };
  } finally {
    await browser.close();
  }
}

const browser = await launch();

try {
  const active = await measure(browser, false);
  const reduced = await measure(browser, true);
  const rest = await Promise.all(["/vi", "/vi/gallery"].map(measureRest));
  const extraBusyPercent = Number(
    Math.max(0, active.raf.busyPercent - reduced.raf.busyPercent).toFixed(1)
  );
  const budgets = {
    extraBusyPercentMax: 12,
    rafP95MsMax: 16,
    longTaskMsMaxExclusive: 50,
    activeCallbacksMin: 30,
    // GSAP's ScrollTrigger keeps an empty frame loop of its own, about 16 on an M-series Mac.
    restingCpuMsPerSecondMax: 30
  };
  // With OffscreenCanvas support the frame loop runs in a worker, so the main
  // thread should see no particle rAF work at all.
  const animatesOnMainThread = active.canvas?.renderer === "webgl-main";
  const result = {
    pass:
      active.canvas?.renderer?.startsWith("webgl-") &&
      (!animatesOnMainThread ||
        active.raf.callbacks >= budgets.activeCallbacksMin) &&
      reduced.raf.callbacks === 0 &&
      extraBusyPercent <= budgets.extraBusyPercentMax &&
      active.raf.p95Ms <= budgets.rafP95MsMax &&
      active.longTasks.maxMs < budgets.longTaskMsMaxExclusive &&
      rest.every(
        ({ renderer, movingCpuMsPerSecond, restingCpuMsPerSecond }) =>
          renderer?.startsWith("webgl-") &&
          restingCpuMsPerSecond <= budgets.restingCpuMsPerSecondMax &&
          restingCpuMsPerSecond < movingCpuMsPerSecond
      ),
    budgets,
    extraBusyPercent,
    active,
    reduced,
    rest
  };

  console.log(JSON.stringify(result, null, 2));
  if (!result.pass) process.exitCode = 1;
} finally {
  await browser.close();
}
