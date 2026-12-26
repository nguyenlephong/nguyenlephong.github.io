import assert from 'node:assert/strict'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'

import { measureOfflineShell } from '../scripts/lib/offline-shell-budget.mjs'
import { generateOfflineArtifacts, installRequiredShell } from '../scripts/postbuild-offline.mjs'

const ORIGIN = 'https://site.test'
/** Slow-network tests run this many times faster than the worker's own clock. */
const CLOCK = 100
const LOCALES = ['en', 'vi', 'zh', 'ja', 'ko', 'fr']

async function buildFixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'sw-runtime-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  const outDir = path.join(root, 'out')
  const files = {
    'index.html': '<main>root</main>',
    '404.html': '<main>not found</main>',
    '_not-found.html': '<main>not found</main>',
    'favicon.ico': 'ico',
    'icon.png': 'png',
    'apple-icon.png': 'png',
    'manifest.webmanifest': '{}',
    '_next/static/chunks/app.js': 'app',
    '_next/static/chunks/offline.js': 'offline',
    '_next/static/chunks/story.css': 'story',
  }
  for (const locale of LOCALES) {
    files[`${locale}.html`] =
      `<a href="/resume.pdf">cv</a><script src="/_next/static/chunks/app.js"></script><main>${locale} home</main>`
    files[`${locale}/offline.html`] = '<script src="/_next/static/chunks/offline.js"></script><main>offline</main>'
    files[`${locale}/about.html`] = `<head></head><main>${locale} about</main>`
  }
  files['resume.pdf'] = 'pdf'
  files['en/gallery.html'] =
    `<img src="${ORIGIN}/dom-pub/icdn/a.webp"><img src="${ORIGIN}/dom-pub/icdn/b.webp?X-Amz-Signature=1">`
  files['en/story.html'] =
    '<head><link rel="stylesheet" href="/_next/static/chunks/story.css"></head><main>story</main>' +
    `<img src="${ORIGIN}/dom-pub/icdn/notes/map.webp" srcset="${ORIGIN}/dom-pub/icdn/notes/map-480w.webp 480w, ${ORIGIN}/dom-pub/icdn/notes/map-800w.webp 800w">`
  for (const [relativePath, body] of Object.entries(files)) {
    await fs.mkdir(path.dirname(path.join(outDir, relativePath)), { recursive: true })
    await fs.writeFile(path.join(outDir, relativePath), body)
  }
  const { manifest } = await generateOfflineArtifacts({ outDir })
  // The pictures live beside the site, not in its build.
  await fs.mkdir(path.join(outDir, 'dom-pub/icdn/notes'), { recursive: true })
  await fs.writeFile(path.join(outDir, 'dom-pub/icdn/notes/map-800w.webp'), 'map 800')
  const source = await fs.readFile(path.join(outDir, 'sw.js'), 'utf8')
  return { manifest, outDir, source }
}

class FakeCache {
  entries = new Map()
  key(request) {
    return new URL(typeof request === 'string' ? request : request.url, ORIGIN).href
  }
  async match(request) {
    return this.entries.get(this.key(request))?.clone()
  }
  async put(request, response) {
    this.entries.set(this.key(request), response.clone())
  }
  async delete(request) {
    return this.entries.delete(this.key(request))
  }
}

function createWorker({ source, outDir, clientUrls = [], store = new Map(), stallNetwork = false, slowMs = 0 }) {
  const handlers = {}
  const fetchLog = []
  const caches = {
    open: async (name) => {
      if (!store.has(name)) store.set(name, new FakeCache())
      return store.get(name)
    },
    has: async (name) => store.has(name),
    delete: async (name) => store.delete(name),
    keys: async () => [...store.keys()],
    match: async (request) => {
      for (const cache of store.values()) {
        const hit = await cache.match(request)
        if (hit) return hit
      }
      return undefined
    },
  }
  const fetch = async (input, options = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url, ORIGIN)
    fetchLog.push({ path: url.pathname + url.search, cache: options.cache ?? null })
    if (stallNetwork) return new Promise(() => {})
    if (slowMs) {
      await new Promise((resolve, reject) => {
        setTimeout(resolve, slowMs / CLOCK)
        options.signal?.addEventListener('abort', () => reject(new Error('aborted')))
      })
    }
    try {
      const body = await fs.readFile(path.join(outDir, decodeURIComponent(url.pathname).slice(1)))
      return new Response(body, { status: 200 })
    } catch {
      return new Response('missing', { status: 404 })
    }
  }
  const self = {
    location: { origin: ORIGIN },
    navigator: { onLine: !stallNetwork },
    addEventListener: (type, handler) => {
      handlers[type] = handler
    },
    skipWaiting: async () => {},
    clients: {
      matchAll: async () => clientUrls.map((url) => ({ url: `${ORIGIN}${url}`, postMessage() {} })),
      claim: async () => {},
    },
  }
  vm.runInNewContext(source, {
    self,
    caches,
    fetch,
    Response,
    URL,
    AbortController,
    setTimeout: (callback, ms) => setTimeout(callback, slowMs ? ms / CLOCK : ms),
    clearTimeout,
    encodeURIComponent,
    decodeURIComponent,
  })

  const dispatch = async (type, event) => {
    let pending = null
    handlers[type]({
      ...event,
      waitUntil: (promise) => {
        pending = promise
      },
      respondWith: (promise) => {
        pending = promise
      },
    })
    return pending
  }
  return { dispatch, fetchLog, store }
}

const navigate = (pathname) => ({ request: { method: 'GET', mode: 'navigate', url: `${ORIGIN}${pathname}` } })

test('installRequiredShell adds only the requested locale shells to the required set', async () => {
  const manifest = {
    shared: { shell: ['/offline-manifest.json', '/404.html'], pageVersions: {} },
    localeShells: { en: ['/en.html', '/en/offline.html'], vi: ['/vi.html', '/vi/offline.html'] },
  }
  let requested = []
  await installRequiredShell({
    manifest,
    locales: ['vi'],
    shellCacheName: 'shell',
    shellCachePreexisted: false,
    openCache: async () => ({}),
    deleteCache: async () => {},
    cacheFiles: async (_cache, urls) => {
      requested = urls
      return { requested: urls.length, fulfilled: urls.length, failed: 0 }
    },
    skipWaiting: async () => {},
  })
  assert.deepEqual(requested, ['/offline-manifest.json', '/404.html', '/vi.html', '/vi/offline.html'])
})

test('a kept worker script starts under the address the page asked for', async (t) => {
  const { outDir, source } = await buildFixture(t)
  // Every worker of a build shares one script; what tells them apart is after the "#", and a cached response
  // that still knows its own address hands the next worker the first one's part.
  const kept = new Response('boot')
  Object.defineProperty(kept, 'url', { value: `${ORIGIN}/_next/static/chunks/app.js#params=home` })
  const cache = { match: async () => kept, put: async () => {} }
  const store = { has: () => true, get: () => cache, values: () => [cache], keys: () => [] }
  const { dispatch } = createWorker({ source, outDir, store })
  for (const name of ['app', 'from-an-older-build']) {
    const url = `${ORIGIN}/_next/static/chunks/${name}.js#params=paths`
    const script = await dispatch('fetch', { request: { method: 'GET', mode: 'same-origin', destination: 'worker', url } })
    assert.equal(script.url, '', name)
  }
})

test('first install caches only the open locale and reuses the HTTP cache', async (t) => {
  const { manifest, outDir, source } = await buildFixture(t)
  assert.equal(manifest.shared.shell.includes('/resume.pdf'), false, '<a href> targets are not shell assets')
  const worker = createWorker({ source, outDir, clientUrls: ['/vi/about'] })
  await worker.dispatch('install', {})

  const fetched = worker.fetchLog.map((entry) => entry.path.split('?')[0])
  assert.ok(fetched.includes('/vi.html'))
  assert.ok(fetched.includes('/vi/offline.html'))
  for (const locale of LOCALES.filter((value) => value !== 'vi')) {
    assert.equal(fetched.includes(`/${locale}.html`), false, `${locale} home must not be precached`)
  }
  assert.equal(new Set(fetched).size, fetched.length, 'no same-origin path is fetched twice')
  for (const entry of worker.fetchLog) {
    // Only the manifest bypasses the HTTP cache; shell files reuse what the page loaded.
    assert.equal(entry.cache, entry.path === '/offline-manifest.json' ? 'no-store' : null, entry.path)
  }

  // Warming the page the visitor is on reuses the install shell copy.
  await worker.dispatch('message', { data: { type: 'OFFLINE_WARM_PATH', pathname: '/vi' } })
  const afterWarm = worker.fetchLog.map((entry) => entry.path.split('?')[0])
  assert.equal(afterWarm.filter((value) => value === '/vi.html').length, 1)

  // A later visit to another locale warms that locale's shell lazily.
  await worker.dispatch('message', { data: { type: 'OFFLINE_WARM_PATH', pathname: '/ja/about' } })
  assert.ok(worker.fetchLog.some((entry) => entry.path.startsWith('/ja/offline.html')))
})

test('pages a reader keeps open without a network, with their files, and the reader hears how many', async (t) => {
  const { outDir, source } = await buildFixture(t)
  const online = createWorker({ source, outDir, clientUrls: ['/en'] })
  await online.dispatch('install', {})
  const heard = []
  await online.dispatch('message', {
    data: { type: 'OFFLINE_SAVE_PAGES', pathnames: ['/en/story', '/en/not-a-page', '/en/about', 7] },
    ports: [{ postMessage: (report) => heard.push({ ...report }) }],
  })
  assert.deepEqual(heard.map(({ saved }) => saved), [1, 1, 2, 2])
  assert.deepEqual(heard.map(({ finished }) => finished), [false, false, false, true])

  // A deploy landed in between: the page names files this worker does not have.
  const late = createWorker({ source, outDir, clientUrls: ['/en'] })
  await late.dispatch('install', {})
  const story = path.join(outDir, 'en/story.html')
  const html = await fs.readFile(story, 'utf8')
  await fs.writeFile(story, html.replace(/(offline-manifest-version" content=")[^"]+/, '$1next-build'))
  const refused = []
  await late.dispatch('message', {
    data: { type: 'OFFLINE_SAVE_PAGES', pathnames: ['/en/story'] },
    ports: [{ postMessage: ({ saved }) => refused.push(saved) }],
  })
  assert.deepEqual(refused, [0, 0])

  const offline = createWorker({ source, outDir, store: online.store, stallNetwork: true })
  assert.match(await (await offline.dispatch('fetch', navigate('/en/story'))).text(), /story/)
  const style = { request: { method: 'GET', mode: 'no-cors', url: `${ORIGIN}/_next/static/chunks/story.css` } }
  assert.equal(await (await offline.dispatch('fetch', style)).text(), 'story')
  const picture = (size) => ({
    request: { method: 'GET', mode: 'no-cors', destination: 'image', url: `${ORIGIN}/dom-pub/icdn/notes/map${size}.webp` },
  })
  assert.equal(await (await offline.dispatch('fetch', picture('-480w'))).text(), 'map 800', 'any size gets the one that was kept')
  assert.equal(await online.dispatch('fetch', picture('-480w')), null, 'with a network the browser loads pictures itself')
  assert.equal(offline.fetchLog.length, 0)
})

test('cached navigations return without waiting for a stalled network', async (t) => {
  const { outDir, source } = await buildFixture(t)
  const online = createWorker({ source, outDir, clientUrls: ['/en'] })
  await online.dispatch('install', {})
  await online.dispatch('activate', {})

  const stalled = createWorker({ source, outDir, store: online.store, stallNetwork: true })
  const started = performance.now()
  const response = await stalled.dispatch('fetch', navigate('/en'))
  const elapsed = performance.now() - started
  assert.match(await response.text(), /en home/)
  assert.ok(elapsed < 100, `cached navigation took ${elapsed.toFixed(1)} ms`)
  assert.equal(stalled.fetchLog.length, 0, 'a cache hit must not touch the network')
})

test('a page that is slow to answer opens; one that never answers falls back to the offline page', async (t) => {
  const { outDir, source } = await buildFixture(t)
  const online = createWorker({ source, outDir, clientUrls: ['/en'] })
  await online.dispatch('install', {})
  await online.dispatch('activate', {})
  const open = async (slowMs) => {
    const worker = createWorker({ source, outDir, store: new Map(online.store), slowMs })
    return (await worker.dispatch('fetch', navigate('/en/about.html'))).text()
  }
  assert.match(await open(8_000), /en about/)
  assert.match(await open(60_000), /offline/)
})

test('activation keeps exactly one previous generation for open tabs on the old build', async (t) => {
  const { outDir, source } = await buildFixture(t)
  const store = new Map()
  const oldChunk = new FakeCache()
  await oldChunk.put('/_next/static/chunks/old-lazy.js', new Response('old lazy chunk'))
  store.set('offline-content-gen1', oldChunk)
  store.set('offline-shell-gen0', new FakeCache())
  const generation = new FakeCache()
  await generation.put(
    '/__offline-generation',
    new Response(JSON.stringify({ current: 'gen1', previous: 'gen0' })),
  )
  store.set('offline-generation', generation)
  store.set('offline-content', new FakeCache())

  const worker = createWorker({ source, outDir, store, clientUrls: ['/en'] })
  await worker.dispatch('install', {})
  await worker.dispatch('activate', {})

  const names = [...store.keys()]
  assert.ok(names.includes('offline-content-gen1'), 'previous generation is kept')
  assert.equal(names.includes('offline-shell-gen0'), false, 'older generations are removed')
  assert.equal(names.includes('offline-content'), false, 'legacy caches are removed')

  const response = await worker.dispatch('fetch', {
    request: { method: 'GET', mode: 'no-cors', url: `${ORIGIN}/_next/static/chunks/old-lazy.js` },
  })
  assert.equal(await response.text(), 'old lazy chunk')
})

test('offline shell budget counts what the worker downloads beyond the home page', async (t) => {
  const { outDir } = await buildFixture(t)
  const measured = await measureOfflineShell(outDir, 'en')
  const urls = measured.files.map((file) => file.url)
  assert.ok(urls.includes('/sw.js'))
  assert.ok(urls.includes('/offline-manifest.json'))
  assert.ok(urls.includes('/en/offline.html'))
  assert.ok(urls.includes('/_next/static/chunks/offline.js'), 'chunks only the offline page uses are downloaded')
  assert.equal(urls.includes('/_next/static/chunks/app.js'), false, 'chunks the home page loaded come from the HTTP cache')
  assert.equal(urls.includes('/vi.html'), false)
  assert.equal(measured.gzipBytes, measured.files.reduce((total, file) => total + file.gzipBytes, 0))
  await assert.rejects(measureOfflineShell(outDir, 'xx'), /no locale shell for xx/)
})

test('a navigation is cached only when the page carries this build manifest version', async (t) => {
  const { manifest, outDir, source } = await buildFixture(t)
  const cachedAboutKeys = (store) =>
    [...store.values()].flatMap((cache) => [...cache.entries.keys()]).filter((key) => key.includes('/about'))
  const page = (version) => `<head><meta name="offline-manifest-version" content="${version}"></head><main>about</main>`

  await fs.writeFile(path.join(outDir, 'en/about.html'), page('an-older-deploy'))
  const stale = createWorker({ source, outDir, clientUrls: ['/en'] })
  await stale.dispatch('install', {})
  await stale.dispatch('activate', {})
  const staleResponse = await stale.dispatch('fetch', navigate('/en/about.html'))
  assert.match(await staleResponse.text(), /about/, 'the fresh page is still served')
  assert.deepEqual(cachedAboutKeys(stale.store), [], 'a page from another deploy is not cached')

  await fs.writeFile(path.join(outDir, 'en/about.html'), page(manifest.version))
  const current = createWorker({ source, outDir, clientUrls: ['/en'] })
  await current.dispatch('install', {})
  await current.dispatch('activate', {})
  await current.dispatch('fetch', navigate('/en/about.html'))
  assert.ok(cachedAboutKeys(current.store).length > 0, 'a page from this build is cached')
})

test('the worker answers only for files of this build and public gallery pictures', async (t) => {
  const { outDir, source } = await buildFixture(t)
  // Even a broken manifest that lists a signed address must not get it stored.
  const signed = '/dom-pub/icdn/b.webp?X-Amz-Signature=1'
  const list = 'const OWNED_REMOTE_URLS = new Set(['
  assert.ok(source.includes(list) && !source.includes('X-Amz-Signature'))
  const { dispatch } = createWorker({
    source: source.replace(list, `${list}${JSON.stringify(ORIGIN + signed)},`),
    outDir,
  })
  // dispatch returns null when the worker leaves the request to the browser.
  const claims = async (pathname, mode = 'no-cors', method = 'GET') => {
    const answer = dispatch('fetch', { request: { method, mode, url: `${ORIGIN}${pathname}` } })
    return (await answer) !== null
  }

  assert.equal(await claims('/icon.png'), true)
  assert.equal(await claims('/dom-pub/icdn/a.webp'), true, 'a gallery picture works offline')
  assert.equal(await claims('/en/about', 'navigate'), true)

  assert.equal(await claims('/dom-pub/icdn/other.webp'), false, 'a sibling project keeps its own files')
  assert.equal(await claims('/dom-pub/', 'navigate'), false, 'a sibling project keeps its own pages')
  assert.equal(await claims(signed), false, 'a signed address is never stored')
  assert.equal(await claims('/icon.png?random=1'), false, 'query variants do not fill the cache')
  assert.equal(await claims('/icon.png', 'no-cors', 'POST'), false)
})
