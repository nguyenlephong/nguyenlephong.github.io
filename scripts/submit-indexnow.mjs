#!/usr/bin/env node
// Pushes recently changed sitemap URLs to IndexNow (Bing, Yandex, Naver, Seznam, Yep) after a deploy.
// Stateless: a URL is "changed" when its <lastmod> falls inside the last --since-days days, so the
// daily scheduled build re-sends each change at most a couple of times. --all sends every URL once.
// Usage: node scripts/submit-indexnow.mjs [--since-days 2] [--all] [--dry-run]
import { fileURLToPath } from 'node:url'

export const SITE_ORIGIN = 'https://nguyenlephong.github.io'
export const INDEXNOW_KEY = 'e6257e8cf57828fec3e9edccb6843802'
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow'
export const MAX_URLS_PER_REQUEST = 10_000

/** Reads <loc>/<lastmod> pairs from a urlset sitemap. */
export function parseSitemap(xml) {
  const entries = []
  for (const block of xml.match(/<url>[\s\S]*?<\/url>/g) ?? []) {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1]?.trim()
    if (!loc) continue
    const lastmod = block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1]?.trim()
    entries.push({ loc, lastmod: lastmod ? new Date(lastmod) : null })
  }
  return entries
}

/** URLs on this host whose lastmod is within the window, or all of them. */
export function selectUrls(entries, { all = false, sinceDays = 2, now = new Date() } = {}) {
  const cutoff = now.getTime() - sinceDays * 86_400_000
  const urls = entries
    .filter(({ loc }) => loc.startsWith(`${SITE_ORIGIN}/`))
    .filter(({ lastmod }) => all || (lastmod && !Number.isNaN(lastmod.getTime()) && lastmod.getTime() >= cutoff))
    .map(({ loc }) => loc)
  return [...new Set(urls)]
}

export function buildPayloads(urls) {
  const payloads = []
  for (let i = 0; i < urls.length; i += MAX_URLS_PER_REQUEST) {
    payloads.push({
      host: new URL(SITE_ORIGIN).host,
      key: INDEXNOW_KEY,
      keyLocation: `${SITE_ORIGIN}/${INDEXNOW_KEY}.txt`,
      urlList: urls.slice(i, i + MAX_URLS_PER_REQUEST),
    })
  }
  return payloads
}

function readArgs(argv) {
  const sinceIndex = argv.indexOf('--since-days')
  const sinceDays = sinceIndex === -1 ? 2 : Number(argv[sinceIndex + 1])
  if (!Number.isFinite(sinceDays) || sinceDays <= 0) throw new Error('--since-days needs a positive number')
  return { all: argv.includes('--all'), dryRun: argv.includes('--dry-run'), sinceDays }
}

async function main() {
  const { all, dryRun, sinceDays } = readArgs(process.argv.slice(2))
  const sitemap = await fetch(`${SITE_ORIGIN}/sitemap.xml`, { cache: 'no-store' })
  if (!sitemap.ok) throw new Error(`sitemap.xml returned ${sitemap.status}`)
  const entries = parseSitemap(await sitemap.text())
  // No recent URL is normal; no URL at all means the sitemap format or the domain changed.
  if (!selectUrls(entries, { all: true }).length) throw new Error('sitemap.xml has no URL for this site')
  const urls = selectUrls(entries, { all, sinceDays })
  console.log(`[indexnow] ${urls.length} URL(s) selected (${all ? 'all' : `lastmod within ${sinceDays} day(s)`})`)
  if (!urls.length || dryRun) {
    if (dryRun) urls.forEach((url) => console.log(url))
    return
  }

  const keyFile = await fetch(`${SITE_ORIGIN}/${INDEXNOW_KEY}.txt`, { cache: 'no-store' })
  const keyText = keyFile.ok ? (await keyFile.text()).trim() : ''
  if (keyText !== INDEXNOW_KEY) throw new Error(`key file is not live yet (status ${keyFile.status})`)

  for (const payload of buildPayloads(urls)) {
    const response = await fetch(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
    })
    // 200 received, 202 received with key check pending; anything else is a real failure.
    if (response.status !== 200 && response.status !== 202) {
      throw new Error(`IndexNow answered ${response.status}: ${(await response.text()).slice(0, 300)}`)
    }
    console.log(`[indexnow] sent ${payload.urlList.length} URL(s), status ${response.status}`)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`[indexnow] ${error.message}`)
    process.exit(1)
  })
}
