import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import './helpers/project-modules.mjs'
import { collectImages, findMissing, scheduledImages } from '../scripts/share-cards.mjs'

const { shareCardPath } = await import('../src/lib/og/share-card-path.ts')
const { shareCard } = await import('../src/lib/og/share-card.ts')

const HOST = 'https://nguyenlephong.github.io/dom-pub/icdn'

function tempDir(t) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'share-cards-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  return directory
}

test('a card gets a new address when its headline changes, so nobody is served the old picture', () => {
  const card = shareCardPath('en', '/blog/career/a-post', 'Old title')
  assert.match(card, /^\/og\/cards\/en\/blog-career-a-post-[0-9a-f]{8}\.jpg$/)
  assert.equal(card, shareCardPath('en', '/blog/career/a-post', 'Old title'))
  assert.notEqual(card, shareCardPath('en', '/blog/career/a-post', 'New title'))
  assert.match(shareCardPath('vi', '/', 'Trang chủ'), /^\/og\/cards\/vi\/home-/)
  assert.equal(shareCardPath('en', '/blog/page/2', 'Blog'), shareCardPath('en', '/blog', 'Blog'))
})

test('the headline is the page title without the name, which the card already shows', () => {
  for (const [locale, title, headline] of [
    ['en', 'Nguyen Le Phong | Lead Engineer', 'Lead Engineer'],
    ['vi', 'Ghi chép | Nguyễn Lê Phong', 'Ghi chép'],
    ['en', 'A title: with a colon', 'A title: with a colon'],
  ]) {
    const card = shareCard(locale, '/x', title)
    assert.equal(card.alt, headline)
    assert.equal(card.url, HOST + shareCardPath(locale, '/x', headline))
  }
})

test('built pages say which cards and covers to draw', async (t) => {
  const outDir = tempDir(t)
  const page = (file, url, type, headline, body = '') => {
    mkdirSync(path.dirname(path.join(outDir, file)), { recursive: true })
    const locale = file.slice(0, 2)
    const card = shareCardPath(locale, new URL(url).pathname.slice(3) || '/', headline)
    writeFileSync(
      path.join(outDir, file),
      `<head><meta property="og:url" content="${url}"><meta property="og:type" content="${type}">` +
        `<meta property="og:image" content="${HOST}${card}"><meta property="og:image:alt" content="${headline.replace('&', '&amp;')}">` +
        `</head>${body}`,
    )
    return card
  }
  const home = page('en.html', 'https://nguyenlephong.github.io/en', 'profile', 'Lead Engineer')
  const note = page(
    'vi/notes/mot-ghi-chep.html',
    'https://nguyenlephong.github.io/vi/notes/mot-ghi-chep',
    'article',
    'Đọc & ghi',
    `<img src="/local.svg"><img src="${HOST}/notes/x/first.webp"><img src="${HOST}/notes/x/second.webp">`,
  )
  writeFileSync(path.join(outDir, 'admin.html'), '<head><title>Admin</title></head>')

  const { cards, covers } = await collectImages(outDir)
  assert.deepEqual(
    cards.sort((a, b) => a.path.localeCompare(b.path)),
    [
      { path: home, locale: 'en', headline: 'Lead Engineer', light: false, cover: '/og/sections/home.jpg' },
      { path: note, locale: 'vi', headline: 'Đọc & ghi', light: true, cover: '/og/notes/mot-ghi-chep.jpg' },
    ],
  )
  assert.deepEqual(covers, [{ path: '/og/notes/mot-ghi-chep.jpg', picture: '/notes/x/first.webp' }])
})

test('scheduled articles need their images before they go live; drafts and released ones do not', async (t) => {
  const rootDir = tempDir(t)
  const index = (file, posts) => {
    const target = path.join(rootDir, 'content', file)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, JSON.stringify({ posts }))
  }
  index('blog-data/_index.json', [
    { slug: 'released', category: 'career', title: 'Released', date: '2026-01-01' },
    { slug: 'later', category: 'career', title: 'Later', date: '2026-03-01' },
    { slug: 'draft', category: 'career', title: 'Draft', date: '2026-03-01', status: 'draft' },
  ])
  index('blog-data/vi/_index.json', [{ slug: 'later', title: 'Bài sau' }])
  index('notes-data/_index.json', [])
  index('notes-data/vi/_index.json', [])

  assert.deepEqual(await scheduledImages(rootDir, '2026-02-01'), [
    '/og/blogs/later.jpg',
    shareCardPath('en', '/blog/career/later', 'Later'),
    shareCardPath('vi', '/blog/career/later', 'Bài sau'),
  ])
})

test('the check reports images that are gone or are not JPEG', async () => {
  const served = { '/ok.jpg': 'image/jpeg', '/page.jpg': 'text/html' }
  const missing = await findMissing(['/ok.jpg', '/page.jpg', '/gone.jpg'], async (url) => {
    const type = served[url.slice(HOST.length)]
    if (!type) throw new Error(`404 ${url}`)
    return { headers: new Headers({ 'content-type': type }) }
  })
  assert.deepEqual(missing, ['text/html /page.jpg', `404 ${HOST}/gone.jpg`])
})
