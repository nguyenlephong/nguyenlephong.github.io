#!/usr/bin/env node
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { promises as fs, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { measureOfflineShell } from './lib/offline-shell-budget.mjs'
import { LOCALES } from './lib/site-routes.mjs'

const ROOT = process.cwd()
const OUT_DIR = path.join(ROOT, 'out')
const HOST = '127.0.0.1'
const PORT = Number(process.env.OFFLINE_VERIFY_PORT ?? '4173')
const LOCALE = process.env.OFFLINE_VERIFY_LOCALE ?? 'en'
const SIBLING_ASSET_PATH = '/dom-pub/offline-probe.js'
const SIBLING_ASSET_BODY = 'sibling-project-network-response'

const CONTENT_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
}

function hasExtension(value) {
  return path.posix.extname(value) !== ''
}

function isPathInside(parentPath, candidatePath) {
  const relative = path.relative(parentPath, candidatePath)
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
}

export function routeCandidates(requestPath) {
  let clean
  try {
    clean = decodeURIComponent(requestPath.split('?')[0] || '/')
  } catch {
    return []
  }
  if (clean.includes('\0')) return []

  if (clean === '/') return ['/index.html']
  if (hasExtension(clean)) return [clean]

  const normalized = clean.replace(/\/+$/, '')
  return [`${normalized}.html`, `${normalized}/index.html`]
}

export async function resolveFile(requestPath, outDir = OUT_DIR) {
  const outRealPath = await fs.realpath(outDir)
  for (const candidate of routeCandidates(requestPath)) {
    const relative = candidate.replace(/^\/+/, '')
    const fullPath = path.resolve(outRealPath, relative)
    if (!isPathInside(outRealPath, fullPath)) continue
    try {
      const realPath = await fs.realpath(fullPath)
      if (!isPathInside(outRealPath, realPath)) continue
      const stats = await fs.stat(realPath)
      if (stats.isFile()) return realPath
    } catch {
      // Try the next candidate.
    }
  }
  return null
}

export function contentTypeFor(filePath) {
  return CONTENT_TYPES[path.extname(filePath)] ?? 'application/octet-stream'
}

async function startStaticServer() {
  let originOffline = false
  const requestLog = []
  const server = createServer(async (req, res) => {
    if (originOffline) {
      req.socket.destroy()
      return
    }

    const method = req.method ?? 'GET'
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405)
      res.end()
      return
    }

    if ((req.url ?? '').split('?')[0] === SIBLING_ASSET_PATH) {
      res.writeHead(200, {
        'Content-Type': 'text/javascript; charset=utf-8',
        'Content-Length': String(Buffer.byteLength(SIBLING_ASSET_BODY)),
        'Cache-Control': 'no-store',
      })
      res.end(method === 'HEAD' ? undefined : SIBLING_ASSET_BODY)
      return
    }

    const filePath = await resolveFile(req.url ?? '/')
    if (!filePath) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Not Found')
      return
    }

    const body = await fs.readFile(filePath)
    requestLog.push(req.url ?? '/')
    res.writeHead(200, {
      'Content-Type': contentTypeFor(filePath),
      'Content-Length': String(body.byteLength),
      // Documents and data stay uncached so the HTTP cache cannot mask
      // service-worker behavior. Static files get GitHub Pages' max-age, which
      // is what lets the worker's install reuse what the page downloaded.
      'Cache-Control': /\.(?:html|json|txt)$/.test(filePath) ? 'no-store' : 'max-age=600',
    })

    if (method === 'HEAD') {
      res.end()
      return
    }

    res.end(body)
  })

  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(PORT, HOST, () => resolve(undefined))
  })

  return {
    server,
    requestLog,
    setOriginOffline(value) {
      originOffline = value
    },
  }
}

async function assertArtifacts() {
  const [manifestRaw, swSource, manifestRouteRaw] = await Promise.all([
    fs.readFile(path.join(OUT_DIR, 'offline-manifest.json'), 'utf8'),
    fs.readFile(path.join(OUT_DIR, 'sw.js'), 'utf8'),
    fs.readFile(path.join(OUT_DIR, 'manifest.webmanifest'), 'utf8'),
  ])
  const homeHtml = await fs.readFile(path.join(OUT_DIR, `${LOCALE}.html`), 'utf8')

  const manifest = JSON.parse(manifestRaw)
  const webManifest = JSON.parse(manifestRouteRaw)
  const shell = manifest.shared?.shell ?? []
  const runtimeAssets = manifest.shared?.runtimeAssets ?? []

  assert.equal(typeof manifest.version, 'string')
  assert.ok(Array.isArray(manifest.locales?.[LOCALE]), `missing locale pack for ${LOCALE}`)
  assert.ok(
    manifest.locales[LOCALE].includes(`/${LOCALE}.html`),
    `locale pack for ${LOCALE} should include the locale home html`,
  )
  assert.ok(
    shell.includes('/offline-manifest.json'),
    'shell cache should include offline-manifest.json',
  )
  assert.ok(runtimeAssets.length > 0, 'runtime asset ownership must be explicit')
  assert.ok(
    runtimeAssets.some((asset) => !shell.includes(asset)),
    'route runtime assets must be cached on demand instead of all being install-preloaded',
  )

  const runtimeAssetsReferencedBy = async (documents) => {
    const referenced = new Set()
    for (const relativePath of documents) {
      const html = await fs.readFile(path.join(OUT_DIR, relativePath), 'utf8')
      for (const match of html.matchAll(/\b(?:src|href)=["']([^"'<>]+)["']/gi)) {
        const raw = match[1].replaceAll('&amp;', '&')
        if (!raw.startsWith('/_next/')) continue
        referenced.add(new URL(raw, 'https://artifact.invalid').pathname)
      }
    }
    return [...referenced].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  }
  assert.deepEqual(
    shell.filter((asset) => asset.startsWith('/_next/')).sort(),
    await runtimeAssetsReferencedBy(['index.html', '404.html']),
    'shared install shell must contain exactly the runtime assets referenced by the root fallback documents',
  )
  for (const locale of LOCALES) {
    const localeShell = manifest.localeShells?.[locale] ?? []
    assert.ok(localeShell.includes(`/${locale}.html`), `locale shell for ${locale} must include its home`)
    assert.ok(localeShell.includes(`/${locale}/offline.html`), `locale shell for ${locale} must include its offline page`)
    assert.equal(shell.includes(`/${locale}.html`), false, `${locale} home must install only for visitors of that locale`)
    assert.deepEqual(
      localeShell.filter((asset) => asset.startsWith('/_next/')).sort(),
      await runtimeAssetsReferencedBy([`${locale}.html`, `${locale}/offline.html`]),
      `locale shell for ${locale} must contain exactly the runtime assets its home and offline page reference`,
    )
  }

  // The Studio canvas was React Flow's only consumer; its runtime must not return to the
  // export at all, let alone to the install precache.
  const reactFlowChunks = []
  for (const asset of runtimeAssets.filter((value) => value.endsWith('.js'))) {
    const source = await fs.readFile(path.join(OUT_DIR, asset.slice(1)), 'utf8')
    if (source.includes('ReactFlowProvider')) reactFlowChunks.push(asset)
  }
  assert.deepEqual(reactFlowChunks, [], 'the export must not ship a ReactFlow runtime chunk')
  assert.equal(typeof manifest.shared?.pageVersions?.[`/${LOCALE}.html`], 'string')
  assert.match(swSource, /offline-shell-/)
  assert.match(swSource, /OFFLINE_CACHE_READY/)
  assert.match(swSource, /offline-content/)
  assert.match(swSource, /offline-remote/)
  assert.match(swSource, /pageVersions/)
  assert.match(swSource, /__offlineVersion/)
  assert.ok(swSource.includes(`const OFFLINE_VERSION = ${JSON.stringify(manifest.version)};`))
  assert.ok(
    swSource.includes('const CONTENT_CACHE = `${CONTENT_CACHE_PREFIX}${OFFLINE_VERSION}`;'),
    'content cache should be isolated by manifest version',
  )
  assert.match(swSource, /keepVersions\.has\(key\.slice\(prefix\.length\)\)/)
  assert.match(swSource, /installLocales\(manifest\)/)
  assert.match(swSource, /const REMOTE_CACHE = `\$\{REMOTE_CACHE_PREFIX\}\$\{OFFLINE_VERSION\}`/)
  assert.match(swSource, /isExplicitlyVersionedRemoteUrl/)
  assert.match(swSource, /networkFirst\(request, REMOTE_CACHE, url\.href\)/)
  const remoteAllowlistIndex = swSource.indexOf('if (OWNED_REMOTE_URLS.has(url.href))')
  const genericSameOriginIndex = swSource.indexOf('if (url.origin === self.location.origin)')
  assert.ok(remoteAllowlistIndex >= 0, 'service worker should handle exact remote allowlist entries')
  assert.ok(
    remoteAllowlistIndex < genericSameOriginIndex,
    'exact dom-pub allowlisting must run before the generic same-origin sibling guard',
  )
  assert.ok(manifest.shared.remoteAssets.length > 0, 'offline manifest should include remote asset allowlist entries')
  assert.match(swSource, /assertManifestVersion\(manifest, OFFLINE_VERSION\)/)
  assert.match(swSource, /const cached = await shellCache\.match\('\/offline-manifest\.json'\)/)
  assert.match(swSource, /fetchWithTimeout\('\/offline-manifest\.json'/)
  assert.doesNotMatch(swSource, /OFFLINE_WARM_LOCALE/)
  const ownedPathsMatch = swSource.match(/const OWNED_SAME_ORIGIN_PATHS = new Set\((\[[^;]+\])\);/)
  assert.ok(ownedPathsMatch, 'service worker should embed its exact same-origin ownership list')
  const ownedPaths = JSON.parse(ownedPathsMatch[1])
  assert.equal(
    ownedPaths.some((ownedPath) => ownedPath.startsWith('/dom-pub/')),
    false,
    'sibling-project paths must not be owned by the root-scoped worker',
  )
  assert.match(homeHtml, new RegExp(`<meta\\s+name="offline-manifest-version"\\s+content="${manifest.version}"`))
  assert.equal(webManifest.start_url, '/en')
  // An app installed from a Vietnamese page opens in Vietnamese.
  const viManifest = JSON.parse(await fs.readFile(path.join(OUT_DIR, 'vi/manifest.webmanifest'), 'utf8'))
  assert.equal(viManifest.start_url, '/vi')
  assert.match(await fs.readFile(path.join(OUT_DIR, 'vi.html'), 'utf8'), /rel="manifest" href="\/vi\/manifest\.webmanifest"/)

  const shellRawBytes = shell.reduce((total, asset) => {
    if (asset === '/offline-manifest.json') return total + Buffer.byteLength(manifestRaw)
    return total + statSync(path.join(OUT_DIR, asset.slice(1))).size
  }, 0)
  console.log(
    `[verify-offline] install shell ${shell.length} files / ${(shellRawBytes / 1048576).toFixed(2)} MiB; ` +
      `${runtimeAssets.length} runtime assets owned on demand`,
  )

  const budgets = JSON.parse(await fs.readFile(path.join(ROOT, 'config/static-artifact-budgets.json'), 'utf8'))
  const offlineShellBudget = budgets.performance?.offlineShell
  assert.ok(
    Number.isInteger(offlineShellBudget?.maxGzipBytes) && typeof offlineShellBudget?.locale === 'string',
    'config/static-artifact-budgets.json must define performance.offlineShell { locale, maxGzipBytes }',
  )
  const offlineShell = await measureOfflineShell(OUT_DIR, offlineShellBudget.locale)
  console.log(
    `[verify-offline] first-visit worker download for /${offlineShellBudget.locale}: ` +
      `${(offlineShell.gzipBytes / 1024).toFixed(1)} KiB gzip (budget ${(offlineShellBudget.maxGzipBytes / 1024).toFixed(0)} KiB)`,
  )
  assert.ok(
    offlineShell.gzipBytes <= offlineShellBudget.maxGzipBytes,
    `offline shell ${offlineShell.gzipBytes} B gzip exceeds ${offlineShellBudget.maxGzipBytes} B: ` +
      JSON.stringify(offlineShell.files.slice(0, 8)),
  )
}

async function verifyBrowserFlow(setOriginOffline, requestLog = []) {
  const { chromium } = await import('playwright')
  // Keep the production PostHog loader stub as the observable provider seam.
  // Blocking the external SDK host prevents it from draining the stub queue.
  // Block it by DNS, not context.route(): Playwright routing disables the HTTP
  // cache, which would make the worker install refetch everything the page loaded.
  const browser = await chromium.launch({
    headless: true,
    args: ['--host-resolver-rules=MAP us-assets.i.posthog.com ~NOTFOUND'],
  })
  const context = await browser.newContext()
  const page = await context.newPage()
  const browserErrors = []
  const baseUrl = `http://${HOST}:${PORT}`
  const startPath = `/${LOCALE}/blog`
  const warmPath = `/${LOCALE}/notes`
  const fallbackPath = `/${LOCALE}/apps/english`
  const siblingPath = '/dom-pub/offline-probe'

  page.on('pageerror', (error) => {
    browserErrors.push(`pageerror: ${error.message}`)
  })
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    if (/hydration|hydrated|react(?:\.dev\/errors\/| error #)418/i.test(text)) {
      browserErrors.push(`console: ${text}`)
    }
  })

  const assertNoBrowserErrors = () => {
    assert.deepEqual(browserErrors, [], 'offline navigation must not emit page or hydration errors')
  }

  const waitForBrowserFrames = () =>
    page.evaluate(
      () =>
        new Promise((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        }),
    )

  const readOfflineStatusAnalytics = () =>
    page.evaluate(() => window.__offlineStatusAnalytics ?? [])

  const waitForProductionAnalyticsProvider = () =>
    page.waitForFunction(
      () =>
        Array.isArray(window.posthog) &&
        window.posthog.__SV === 1 &&
        typeof window.posthog.capture === 'function',
      null,
      { timeout: 10000 },
    )

  const readQueuedOfflineStatusAnalytics = () =>
    page.evaluate(() => {
      const provider = window.posthog
      if (!Array.isArray(provider)) return null

      return provider
        .filter(
          (entry) =>
            Array.isArray(entry) &&
            entry[0] === 'capture' &&
            entry[1] === 'offline_status_change',
        )
        .map((entry) => ({
          event: entry[1],
          locale: entry[2]?.locale ?? null,
          status: entry[2]?.status ?? null,
        }))
    })

  const assertNoMountOfflineStatusAnalytics = async () => {
    await waitForProductionAnalyticsProvider()
    assert.deepEqual(
      await readQueuedOfflineStatusAnalytics(),
      [],
      'hydrated document mount must seed offline status without capturing a transition',
    )
  }

  const assertOfflineStatusAnalyticsTransitions = async () => {
    await waitForProductionAnalyticsProvider()
    assert.deepEqual(
      await readQueuedOfflineStatusAnalytics(),
      [],
      'initial mount must seed network status without capturing a transition',
    )

    await page.evaluate(() => {
      const provider = window.posthog
      if (!Array.isArray(provider) || typeof provider.capture !== 'function') {
        throw new Error('production PostHog provider is unavailable')
      }

      window.__offlineStatusAnalytics = []
      const originalCapture = provider.capture.bind(provider)
      provider.capture = (event, properties, options) => {
        if (event === 'offline_status_change') {
          window.__offlineStatusAnalytics.push({
            event,
            locale: properties?.locale ?? null,
            status: properties?.status ?? null,
          })
        }
        return originalCapture(event, properties, options)
      }
    })

    const waitForCaptureCount = (expected) =>
      page.waitForFunction(
        (count) => window.__offlineStatusAnalytics?.length === count,
        expected,
        { timeout: 5000 },
      )
    const dispatchRepeatedStatus = async (status) => {
      await page.evaluate((eventName) => {
        window.dispatchEvent(new Event(eventName))
        window.dispatchEvent(new Event(eventName))
      }, status)
      await waitForBrowserFrames()
    }

    await context.setOffline(true)
    await page.waitForFunction(() => navigator.onLine === false)
    await waitForCaptureCount(1)
    await dispatchRepeatedStatus('offline')
    assert.deepEqual(await readOfflineStatusAnalytics(), [
      { event: 'offline_status_change', locale: LOCALE, status: 'offline' },
    ])

    await context.setOffline(false)
    await page.waitForFunction(() => navigator.onLine === true)
    await waitForCaptureCount(2)
    await dispatchRepeatedStatus('online')
    assert.deepEqual(await readOfflineStatusAnalytics(), [
      { event: 'offline_status_change', locale: LOCALE, status: 'offline' },
      { event: 'offline_status_change', locale: LOCALE, status: 'online' },
    ])
  }

  const readRuntimeVersionState = () =>
    page.evaluate(async () => {
      const cachedManifest = await caches
        .match('/offline-manifest.json')
        .then((response) => response?.json())
      const registration = await navigator.serviceWorker.getRegistration('/')
      const controllerUrl = navigator.serviceWorker.controller?.scriptURL ?? null
      const workerUrls = [
        registration?.active?.scriptURL,
        registration?.waiting?.scriptURL,
        registration?.installing?.scriptURL,
      ].filter((value) => typeof value === 'string')
      const queryVersion = (value) =>
        value ? new URL(value, window.location.origin).searchParams.get('v') : null

      return {
        cachedManifestVersion: cachedManifest?.version ?? null,
        domMetaVersion:
          document
            .querySelector('meta[name="offline-manifest-version"]')
            ?.getAttribute('content')
            ?.trim() || null,
        controllerUrl,
        controllerVersion: queryVersion(controllerUrl),
        workerUrls,
        workerVersions: workerUrls.map(queryVersion),
      }
    })

  const assertRuntimeVersionContract = async () => {
    const state = await readRuntimeVersionState()
    assert.equal(typeof state.cachedManifestVersion, 'string')
    assert.equal(
      state.domMetaVersion,
      state.cachedManifestVersion,
      `hydration must preserve the offline manifest version meta; received ${JSON.stringify(state)}`,
    )
    assert.equal(
      state.controllerVersion,
      state.cachedManifestVersion,
      `the controlling worker must use the cached manifest version; received ${JSON.stringify(state)}`,
    )
    assert.ok(
      state.workerVersions.length > 0 &&
        state.workerVersions.every((version) => version === state.cachedManifestVersion),
      `every registered worker must use the cached manifest version; received ${JSON.stringify(state)}`,
    )
  }

  const assertHydratedOfflineRuntime = async () => {
    await page.locator('.offline-banner').waitFor({ state: 'visible', timeout: 10000 })
    await waitForBrowserFrames()
    assertNoBrowserErrors()
    await assertRuntimeVersionContract()
    await assertNoMountOfflineStatusAnalytics()
  }

  const waitForCachedNavigation = (pathname) =>
    page.waitForFunction(
      async (pathToMatch) => {
        const manifest = await fetch('/offline-manifest.json', {
          cache: 'no-store',
        }).then((response) => response.json())
        const clean = pathToMatch.replace(/\/+$/, '')
        const candidates = [`${clean}.html`, `${clean}/index.html`]

        for (const candidate of candidates) {
          const version = manifest.shared?.pageVersions?.[candidate]
          const cacheKey = version ? `${candidate}?__offlineVersion=${encodeURIComponent(version)}` : candidate
          if (await caches.match(cacheKey)) return true
        }
        return false
      },
      pathname,
      { timeout: 30000 },
    )

  try {
    await page.goto(`${baseUrl}${startPath}`, {
      waitUntil: 'domcontentloaded',
    })
    const onlineTitle = await page.title()
    assert.ok(onlineTitle.length > 0, 'expected the online page to render a title')

    await page.waitForFunction(
      async () => {
        if (!('serviceWorker' in navigator)) return false
        await navigator.serviceWorker.ready
        return true
      },
      { timeout: 30000 },
    )

    // Wait for the warm of the current page, then check the first visit
    // (page plus worker install) never downloaded the same URL twice.
    await waitForCachedNavigation(startPath)
    // The manifest is polled by this verifier; RSC prefetches belong to the router.
    const firstVisitRequests = requestLog.filter((url) => url !== '/offline-manifest.json' && !url.includes('_rsc='))
    const duplicateRequests = firstVisitRequests.filter((url, index) => firstVisitRequests.indexOf(url) !== index)
    assert.deepEqual(duplicateRequests, [], 'first visit with the service worker must not fetch a same-origin URL twice')

    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), {
      timeout: 30000,
    })
    await waitForCachedNavigation(startPath)
    await assertOfflineStatusAnalyticsTransitions()
    assertNoBrowserErrors()

    const allowlistedRemoteUrl = await page.evaluate(async () => {
      const manifest = await fetch('/offline-manifest.json', { cache: 'no-store' }).then((response) => response.json())
      return manifest.shared?.remoteAssets?.[0] ?? null
    })
    assert.equal(typeof allowlistedRemoteUrl, 'string')
    // In production dom-pub is same-origin, so the page CSP (connect-src 'self')
    // allows this fetch; on 127.0.0.1 it is cross-origin and the CSP blocks it.
    // Probe from a worker-controlled same-origin document that has no page CSP.
    const remoteProbePage = await context.newPage()
    await remoteProbePage.goto(`${baseUrl}${SIBLING_ASSET_PATH}`, { waitUntil: 'domcontentloaded' })
    await remoteProbePage.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, {
      timeout: 10000,
    })
    const allowlistedRemoteOnline = await remoteProbePage.evaluate(async (assetUrl) => {
      const response = await fetch(assetUrl, { cache: 'no-store' })
      const body = await response.arrayBuffer()
      return {
        ok: response.ok,
        bytes: body.byteLength,
        cached: Boolean(await caches.match(assetUrl)),
      }
    }, allowlistedRemoteUrl)
    assert.equal(allowlistedRemoteOnline.ok, true)
    assert.ok(allowlistedRemoteOnline.bytes > 0)
    assert.equal(allowlistedRemoteOnline.cached, true, 'exactly allowlisted dom-pub asset should enter remote cache')

    const siblingAssetResult = await page.evaluate(
      async ({ siblingAssetPath, expectedBody }) => {
        const response = await fetch(siblingAssetPath, { cache: 'no-store' })
        const body = await response.text()
        return {
          body,
          cached: Boolean(await caches.match(siblingAssetPath)),
          expectedBody,
        }
      },
      { siblingAssetPath: SIBLING_ASSET_PATH, expectedBody: SIBLING_ASSET_BODY },
    )
    assert.equal(siblingAssetResult.body, siblingAssetResult.expectedBody)
    assert.equal(
      siblingAssetResult.cached,
      false,
      'same-origin sibling assets must pass through without entering offline caches',
    )

    const queryVariantResult = await page.evaluate(async () => {
      const pathWithQuery = '/offline-manifest.json?untrusted-cache-variant=1'
      const response = await fetch(pathWithQuery, { cache: 'no-store' })
      return {
        ok: response.ok,
        cached: Boolean(await caches.match(pathWithQuery)),
      }
    })
    assert.equal(queryVariantResult.ok, true)
    assert.equal(
      queryVariantResult.cached,
      false,
      'arbitrary query variants of owned assets must pass through without multiplying cache keys',
    )

    // Only explicitly visited routes are warmed by default. This keeps the
    // offline footprint bounded instead of downloading an entire locale.
    await page.goto(`${baseUrl}${warmPath}`, { waitUntil: 'domcontentloaded' })
    await waitForCachedNavigation(warmPath)
    await page.goto(`${baseUrl}${startPath}?utm_source=offline-verifier`, {
      waitUntil: 'domcontentloaded',
    })

    const runtimeCacheProbe = await page.evaluate(async () => {
      const manifest = await caches.match('/offline-manifest.json').then((response) => response?.json())
      const shell = new Set(manifest?.shared?.shell ?? [])
      const runtimeOnly = (manifest?.shared?.runtimeAssets ?? []).filter((asset) => !shell.has(asset))
      const cached = []
      for (const asset of runtimeOnly) {
        if (await caches.match(asset)) cached.push(asset)
      }
      return { runtimeOnly: runtimeOnly.length, cached }
    })
    assert.ok(runtimeCacheProbe.runtimeOnly > 0, 'expected runtime-only assets outside install shell')
    assert.ok(
      runtimeCacheProbe.cached.length > 0,
      'visited route chunks must enter the on-demand content cache',
    )

    setOriginOffline(true)
    await context.setOffline(true)

    const gotoOfflineDocument = async (pathname) => {
      await page.goto(`${baseUrl}${pathname}`, {
        waitUntil: 'commit',
        timeout: 15000,
      })
      await page.waitForFunction(() => document.title.length > 0, null, { timeout: 10000 })
    }

    await page.reload({ waitUntil: 'commit', timeout: 15000 })
    await page.waitForFunction(() => document.title.length > 0, null, { timeout: 10000 })
    await assertHydratedOfflineRuntime()
    assert.equal(await page.title(), onlineTitle, 'offline hard reload should retain the cached page')

    const siblingAssetAvailableOffline = await page.evaluate(async (siblingAssetPath) => {
      try {
        await fetch(siblingAssetPath, { cache: 'no-store' })
        return true
      } catch {
        return false
      }
    }, SIBLING_ASSET_PATH)
    assert.equal(
      siblingAssetAvailableOffline,
      false,
      'same-origin sibling assets must not be served from this site offline cache',
    )

    const allowlistedRemoteOffline = await remoteProbePage.evaluate(async (assetUrl) => {
      const response = await fetch(assetUrl, { cache: 'no-store' })
      const body = await response.arrayBuffer()
      return { ok: response.ok, bytes: body.byteLength }
    }, allowlistedRemoteUrl)
    await remoteProbePage.close()
    assert.equal(allowlistedRemoteOffline.ok, true)
    assert.equal(
      allowlistedRemoteOffline.bytes,
      allowlistedRemoteOnline.bytes,
      'exactly allowlisted dom-pub asset should remain available from remote cache offline',
    )

    await gotoOfflineDocument(`/${LOCALE}`)
    assert.ok(
      !/offline|ngoại tuyến|hors ligne/i.test(await page.title()),
      'locale home must remain available from the install shell',
    )

    await gotoOfflineDocument(startPath)
    assert.equal(await page.title(), onlineTitle, 'expected a previously opened page to render from offline cache')

    // Use a document navigation so this assertion isolates service-worker
    // behavior from Next.js client-router prefetch and transition timing.
    await gotoOfflineDocument(warmPath)
    const warmedTitle = await page.title()
    assert.ok(
      !/offline|ngoại tuyến|hors ligne/i.test(warmedTitle),
      'expected an offline internal link to fall back to the warmed HTML route',
    )

    const fallbackCacheProbe = await page.evaluate(async (locale) => {
      const manifest = await caches.match('/offline-manifest.json').then((response) => response?.json())
      const fallbackUrl = `/${locale}/offline.html`
      const version = manifest?.shared?.pageVersions?.[fallbackUrl]
      const cacheKey = version ? `${fallbackUrl}?__offlineVersion=${encodeURIComponent(version)}` : fallbackUrl
      return {
        cacheKey,
        cached: Boolean(await caches.match(cacheKey)),
        controller: navigator.serviceWorker.controller?.scriptURL ?? null,
      }
    }, LOCALE)
    assert.equal(
      fallbackCacheProbe.cached,
      true,
      `offline fallback must be present in the shell cache; received ${JSON.stringify(fallbackCacheProbe)}`,
    )

    const uncachedRouteProbe = await page.evaluate(async (pathname) => {
      const manifest = await caches.match('/offline-manifest.json').then((response) => response?.json())
      const clean = pathname.replace(/\/+$/, '')
      const candidates = [`${clean}.html`, `${clean}/index.html`]
      const keys = await caches.keys()
      for (const candidate of candidates) {
        const version = manifest?.shared?.pageVersions?.[candidate]
        const versioned = version ? `${candidate}?__offlineVersion=${encodeURIComponent(version)}` : candidate
        for (const cacheName of keys) {
          const cache = await caches.open(cacheName)
          await cache.delete(candidate)
          await cache.delete(versioned)
        }
      }
      return Promise.all(
        candidates.map(async (candidate) => {
          const version = manifest?.shared?.pageVersions?.[candidate]
          const versioned = version ? `${candidate}?__offlineVersion=${encodeURIComponent(version)}` : candidate
          return Boolean((await caches.match(candidate)) || (await caches.match(versioned)))
        }),
      )
    }, fallbackPath)
    assert.deepEqual(uncachedRouteProbe, [false, false], 'fallback probe route must be explicitly uncached')

    await gotoOfflineDocument(`${fallbackPath}?offline-probe=${Date.now()}`)
    const fallbackVisible = await page
      .locator('.offline-page-shell')
      .waitFor({ state: 'visible', timeout: 10000 })
      .then(() => true)
      .catch(() => false)
    const fallbackState = {
      visible: fallbackVisible,
      url: page.url(),
      title: await page.title(),
      fallbackCacheProbe,
    }
    assert.equal(
      fallbackState.visible,
      true,
      `expected an owned but uncached page to fall back to the offline route; received ${JSON.stringify(fallbackState)}`,
    )
    assert.match(await page.title(), /offline|ngoại tuyến|hors ligne/i)
    await assertHydratedOfflineRuntime()

    const siblingPage = await context.newPage()
    let siblingNavigationFailed = false
    try {
      await siblingPage.goto(`${baseUrl}${siblingPath}`, {
        waitUntil: 'domcontentloaded',
        timeout: 10000,
      })
    } catch {
      siblingNavigationFailed = true
    } finally {
      await siblingPage.close()
    }
    assert.equal(
      siblingNavigationFailed,
      true,
      'the root service worker must not return this site fallback for sibling project routes',
    )
  } finally {
    setOriginOffline(false)
    await context.close()
    await browser.close()
  }
}

async function main() {
  await fs.access(OUT_DIR)
  await assertArtifacts()

  const { server, setOriginOffline, requestLog } = await startStaticServer()
  try {
    await verifyBrowserFlow(setOriginOffline, requestLog)
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error)
          return
        }
        resolve(undefined)
      })
    })
  }

  console.log('[verify-offline] artifacts and browser offline flow look good')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error('[verify-offline] failed:', error)
    process.exit(1)
  })
}
