import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import {
  INDEXNOW_KEY,
  MAX_URLS_PER_REQUEST,
  SITE_ORIGIN,
  buildPayloads,
  parseSitemap,
  selectUrls,
} from '../scripts/submit-indexnow.mjs'

const xml = `<?xml version="1.0"?><urlset>
<url><loc>${SITE_ORIGIN}/en/blog/a</loc><lastmod>2026-12-09T00:00:00.000Z</lastmod></url>
<url><loc>${SITE_ORIGIN}/en/blog/b</loc><lastmod>2026-08-04T00:00:00.000Z</lastmod></url>
<url><loc>${SITE_ORIGIN}/en</loc></url>
<url><loc>https://elsewhere.example/x</loc><lastmod>2026-12-09T00:00:00.000Z</lastmod></url>
</urlset>`

test('key file in public/ holds the IndexNow key', () => {
  assert.match(INDEXNOW_KEY, /^[a-f0-9]{32}$/)
  assert.equal(readFileSync(new URL(`../public/${INDEXNOW_KEY}.txt`, import.meta.url), 'utf8').trim(), INDEXNOW_KEY)
})

test('selects only recent same-host URLs, or every same-host URL with all', () => {
  const entries = parseSitemap(xml)
  assert.equal(entries.length, 4)
  const now = new Date('2026-12-10T12:00:00Z')
  assert.deepEqual(selectUrls(entries, { now, sinceDays: 2 }), [`${SITE_ORIGIN}/en/blog/a`])
  assert.deepEqual(selectUrls(entries, { now, all: true }), [
    `${SITE_ORIGIN}/en/blog/a`,
    `${SITE_ORIGIN}/en/blog/b`,
    `${SITE_ORIGIN}/en`,
  ])
})

test('splits payloads at the protocol limit', () => {
  const urls = Array.from({ length: MAX_URLS_PER_REQUEST + 1 }, (_, i) => `${SITE_ORIGIN}/p/${i}`)
  const payloads = buildPayloads(urls)
  assert.equal(payloads.length, 2)
  assert.equal(payloads[0].host, 'nguyenlephong.github.io')
  assert.equal(payloads[0].keyLocation, `${SITE_ORIGIN}/${INDEXNOW_KEY}.txt`)
  assert.equal(payloads[1].urlList.length, 1)
})
