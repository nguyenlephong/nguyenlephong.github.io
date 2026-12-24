#!/usr/bin/env node
// Share images (og:image). The site only links them; they live in the dom-pub repository.
//   npm run cards -- <dom-pub checkout>   draw every image out/ links to that the checkout lacks
//   npm run cards:check                   fail when an image out/ links to is not on the media host
//   npm run cards:check -- --scheduled    also check articles with a later publish date
// To draw a scheduled article, build with CONTENT_BUILD_DATE set to its publish date first.
import { existsSync, promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import sharp from 'sharp'

import {
  isContentPublishedAtBuildDate,
  resolveContentBuildDate,
} from '../src/lib/content/publication-contract.mjs'
import { shareCardPath } from '../src/lib/og/share-card-path.ts'
import { attributesFromTag, collectTags } from './lib/artifact-html.mjs'
import { mapWithConcurrency } from './lib/map-with-concurrency.mjs'

const MEDIA_HOST = 'https://nguyenlephong.github.io/dom-pub/icdn'
const COVERS = { blog: 'blogs', notes: 'notes' }
const WIDTH = 1200
const HEIGHT = 630
const PHOTO = { left: 680, width: 520 }
const COVER_HEIGHT = 552 // older covers carry a watermark below this line

/** Every share image and article cover the built pages link to, with what is needed to draw it. */
export async function collectImages(outDir) {
  const files = (await fs.readdir(outDir, { recursive: true })).filter((file) => file.endsWith('.html'))
  const cards = new Map()
  const covers = new Map()
  await mapWithConcurrency(files, 16, async (file) => {
    const html = await fs.readFile(path.join(outDir, file), 'utf8')
    const meta = Object.fromEntries(
      collectTags(html, 'meta')
        .map(attributesFromTag)
        .filter((tag) => tag.get('property')?.startsWith('og:'))
        .map((tag) => [tag.get('property'), tag.get('content')]),
    )
    const [, locale, section, ...rest] = (meta['og:url'] ? new URL(meta['og:url']).pathname : '').split('/')
    const isArticle = meta['og:type'] === 'article'
    const cover = isArticle ? `/og/${COVERS[section]}/${rest.at(-1)}.jpg` : null
    if (cover) {
      const picture = collectTags(html, 'img')
        .map((tag) => attributesFromTag(tag).get('src'))
        .find((src) => src?.startsWith(MEDIA_HOST))
      covers.set(cover, { path: cover, picture: picture?.slice(MEDIA_HOST.length) })
    }
    const card = meta['og:image']?.startsWith(`${MEDIA_HOST}/og/cards/`)
      ? meta['og:image'].slice(MEDIA_HOST.length)
      : null
    if (card) {
      const page = path.basename(card).replace(/-[0-9a-f]{8}\.jpg$/, '')
      cards.set(card, {
        path: card,
        locale: card.split('/')[3] ?? locale,
        headline: meta['og:image:alt'],
        light: page.startsWith('notes'),
        cover: cover ?? `/og/sections/${page}.jpg`,
      })
    }
  })
  return { cards: [...cards.values()], covers: [...covers.values()] }
}

/** Image paths of the articles that wait for their publish date; no built page links them yet. */
export async function scheduledImages(rootDir, buildDate) {
  const paths = []
  for (const [section, directory] of Object.entries(COVERS)) {
    const index = (locale) =>
      fs.readFile(path.join(rootDir, 'content', `${section}-data`, locale, '_index.json'), 'utf8').then(JSON.parse)
    const [english, vietnamese] = await Promise.all([index(''), index('vi')])
    for (const post of english.posts) {
      if (post.status === 'draft' || isContentPublishedAtBuildDate(post, buildDate)) continue
      const page = `/${[section, post.category, post.slug].filter(Boolean).join('/')}`
      const title = vietnamese.posts.find(({ slug }) => slug === post.slug)?.title
      paths.push(`/og/${directory}/${post.slug}.jpg`, shareCardPath('en', page, post.title))
      if (title) paths.push(shareCardPath('vi', page, title))
    }
  }
  return paths
}

const escapeHtml = (text) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)
const dataUrl = (type, buffer) => `data:${type};base64,${buffer.toString('base64')}`

/** Without a photo the headline takes the whole width; no line starts with a separator. Colours and type follow DESIGN.md. */
function cardHtml({ locale, headline, light }, { font, avatar, photo }) {
  const [ground, ink, muted, edge] = light
    ? ['oklch(98% .003 250)', 'oklch(20% .02 260)', 'oklch(45% .015 260)', '#157079']
    : ['oklch(14% .012 260)', 'oklch(95% .005 250)', 'oklch(72% .015 260)', '#85ced1']
  return `<!doctype html><html lang="${locale}"><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${font});font-weight:100 900}
*{margin:0;box-sizing:border-box}
body{width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;font-family:Inter,sans-serif;background:${ground};color:${ink}}
main{width:${photo ? PHOTO.left : WIDTH}px;height:100%;padding:56px 48px 52px 56px;display:flex;flex-direction:column;justify-content:space-between}
h1{font-size:${photo ? 84 : 108}px;font-weight:800;letter-spacing:-.035em;line-height:1.06;text-wrap:balance}
:lang(vi) h1{letter-spacing:-.03em;line-height:1.14}
:lang(zh) h1,:lang(ja) h1,:lang(ko) h1{letter-spacing:0;line-height:1.2;word-break:auto-phrase}
footer{display:flex;align-items:center;gap:18px;font-size:23px;line-height:1.3}
footer img{width:64px;height:64px;border-radius:50%}
b{display:block;letter-spacing:-.01em}
span{color:${muted}}
.photo{position:absolute;left:${PHOTO.left}px;top:0;width:${PHOTO.width}px;height:100%;object-fit:cover}
svg{position:absolute;inset:0}
</style><main><h1>${escapeHtml(headline.replace(/ (?=[·:?!;])/g, '\u00a0'))}</h1><footer><img src="${avatar}"><div><b>${
    locale === 'vi' ? 'Nguyễn Lê Phong' : 'Nguyen Le Phong'
  }</b><span>nguyenlephong.github.io</span></div></footer></main>${photo ? `<img class="photo" src="${photo}">` : ''}
<svg width="${WIDTH}" height="${HEIGHT}" fill="none" stroke="${edge}" stroke-width="4"><path stroke-dasharray="14 11" d="${
    photo ? `M${PHOTO.left} 0V${HEIGHT}` : `M560 546H${WIDTH}`
  }"/><circle cx="${photo ? PHOTO.left : 560}" cy="546" r="13" fill="#85ced1" stroke="${light ? edge : ground}" stroke-width="5"/></svg>`
}

/** Runs in the page: shows as many whole faces as fit, or the middle of the photo. */
async function placePhoto() {
  await Promise.all([...document.images].map((image) => image.decode()))
  const photo = document.querySelector('.photo')
  if (!photo || !('FaceDetector' in window)) return
  const faces = (await new FaceDetector().detect(photo))
    .map(({ boundingBox: { left, right } }) => ({ left, right }))
    .sort((a, b) => a.left - b.left)
  const visible = (photo.naturalHeight * photo.width) / photo.height
  let best = null
  for (const [start, first] of faces.entries()) {
    const group = faces.slice(start).filter((face) => face.right - first.left < visible * 0.85)
    const size = group.reduce((sum, face) => sum + face.right - face.left, 0)
    if (group.length && size > (best?.size ?? 0)) {
      best = { size, middle: (first.left + Math.max(...group.map((face) => face.right))) / 2 }
    }
  }
  if (!best) return
  const position = (best.middle - visible / 2) / (photo.naturalWidth - visible)
  photo.style.objectPosition = `${Math.min(1, Math.max(0, position)) * 100}%`
}

/** Runs in the page: the largest headline that leaves room for the footer. */
async function fitHeadline() {
  await document.fonts.ready
  const headline = document.querySelector('h1')
  let size = Number.parseFloat(getComputedStyle(headline).fontSize)
  while (size > 36 && (headline.offsetHeight > 400 || headline.scrollWidth > headline.clientWidth)) {
    size -= 2
    headline.style.fontSize = `${size}px`
  }
}

async function drawMissing(mediaDir, { cards, covers }) {
  const file = (mediaPath) => path.join(mediaDir, mediaPath)
  const write = async (mediaPath, image) => {
    await fs.mkdir(path.dirname(file(mediaPath)), { recursive: true })
    await image.jpeg({ quality: 84, mozjpeg: true }).toFile(file(mediaPath))
  }

  const newCovers = covers.filter((cover) => !existsSync(file(cover.path)))
  const uncovered = []
  await mapWithConcurrency(newCovers, 4, async (cover) => {
    if (!cover.picture) return uncovered.push(cover.path)
    const local = file(cover.picture)
    const source = existsSync(local)
      ? local
      : Buffer.from(await (await fetchOk(`${MEDIA_HOST}${cover.picture}`)).arrayBuffer())
    await write(cover.path, sharp(source).resize(WIDTH, HEIGHT, { position: sharp.strategy.attention }))
  })
  if (uncovered.length) throw new Error(`Add a ${WIDTH}x${HEIGHT} photo without text for:\n${uncovered.join('\n')}`)

  const newCards = cards.filter((card) => !existsSync(file(card.path)))
  if (newCards.length === 0) return { cards: 0, covers: newCovers.length }

  const { chromium } = await import('playwright')
  const [font, avatar] = await Promise.all([
    fs.readFile('src/fonts/InterVariable-latin-vi.woff2').then((buffer) => dataUrl('font/woff2', buffer)),
    fs.readFile('public/favicon/android-icon-192x192.png').then((buffer) => dataUrl('image/png', buffer)),
  ])
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-blink-features=FaceDetector'],
  })
  try {
    await mapWithConcurrency(newCards, 4, async (card) => {
      const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } })
      const photo = existsSync(file(card.cover))
        ? await sharp(file(card.cover))
            .extract({ left: 0, top: 0, width: WIDTH, height: COVER_HEIGHT })
            .toBuffer()
            .then((buffer) => dataUrl('image/jpeg', buffer))
        : null
      // FaceDetector needs a secure origin, so the page gets an address.
      await page.route('**', (route) =>
        route.fulfill({ contentType: 'text/html', body: cardHtml(card, { font, avatar, photo }) }),
      )
      await page.goto('http://localhost/')
      await page.evaluate(placePhoto)
      await page.evaluate(fitHeadline)
      await write(card.path, sharp(await page.screenshot()))
      await page.close()
    })
  } finally {
    await browser.close()
  }
  return { cards: newCards.length, covers: newCovers.length }
}

async function fetchOk(url, options) {
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(url, { ...options, signal: AbortSignal.timeout(20_000) }).catch((error) => ({
      ok: false,
      status: error.message,
    }))
    if (response.ok) return response
    if (response.status === 404 || attempt === 3) throw new Error(`${response.status} ${url}`)
    await new Promise((resolve) => setTimeout(resolve, attempt * 1_000))
  }
}

/** Returns one line per image that the media host does not serve as a JPEG. */
export async function findMissing(paths, fetchImage = fetchOk) {
  const results = await mapWithConcurrency(paths, 24, async (mediaPath) => {
    try {
      const response = await fetchImage(`${MEDIA_HOST}${mediaPath}`, { method: 'HEAD' })
      const type = response.headers.get('content-type')
      return type === 'image/jpeg' ? null : `${type} ${mediaPath}`
    } catch (error) {
      return error.message
    }
  })
  return results.filter(Boolean)
}

async function main([target, ...flags]) {
  const images = await collectImages(path.resolve('out'))
  if (images.cards.length === 0) throw new Error('out/ links no share images; run npm run build first')

  if (target !== '--check') {
    const mediaDir = path.resolve(target ?? '', 'icdn')
    if (!target || !existsSync(mediaDir)) throw new Error('Usage: npm run cards -- <dom-pub checkout>')
    const drawn = await drawMissing(mediaDir, images)
    console.log(`[share-cards] drew ${drawn.cards} cards and ${drawn.covers} covers in ${mediaDir}`)
    return
  }

  const paths = [...images.cards, ...images.covers].map((image) => image.path)
  if (flags.includes('--scheduled')) {
    paths.push(...(await scheduledImages(process.cwd(), resolveContentBuildDate(process.env.CONTENT_BUILD_DATE))))
  }
  const missing = await findMissing(paths)
  if (missing.length) {
    throw new Error(`${missing.length} share images are not published; run npm run cards:\n${missing.join('\n')}`)
  }
  console.log(`[share-cards] ${paths.length} images are live`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv.slice(2))
