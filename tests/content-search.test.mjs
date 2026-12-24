import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  highlightParts,
  highlightTerms,
  indexSearchFields,
  postSearchFields,
  parseSearchQuery,
  scoreSearch,
} from '../src/lib/content/search.ts'

const notes = [
  { slug: 'nhan-tin', title: 'Nhắn tin công việc cho nhanh và rõ', meta: 'Sự nghiệp', summary: 'Nhất là khi cả nhóm cần hiểu nhau.' },
  { slug: 'lai-xe', title: 'Lại chuyện hai chiếc xe', meta: 'Mua xe', summary: 'Khai báo, đăng ký và bảo hiểm.' },
  { slug: 'mua-nha-vay', title: 'Vay ngân hàng mua nhà', meta: 'Mua nhà', summary: 'Dùng đòn bẩy tỉnh táo.' },
  { slug: 'phong-thuy', title: 'Phong thủy và ánh sáng', meta: 'Mua nhà', summary: 'Đọc ngôi nhà bằng gió và thói quen.' },
  { slug: 'ky-luat', title: 'Kỷ luật bắt đầu từ lời hứa', meta: 'Sự nghiệp', summary: 'Giữ nhịp nhỏ mỗi ngày.' },
  { slug: 'ai-agents', title: 'AI agents explained', meta: 'AI', summary: 'How an agent loop works.' },
  { slug: 'hoa-binh', title: 'Sống hòa nhã ở công sở', meta: 'Sự nghiệp', summary: 'Ít tranh cãi hơn.' },
]
const indexed = notes.map((note) => ({ slug: note.slug, index: indexSearchFields(note) }))

function search(query) {
  const terms = parseSearchQuery(query, 'vi')
  return indexed
    .map(({ slug, index }) => ({ slug, score: scoreSearch(index, terms) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ slug }) => slug)
}

test('an accented term matches its own word, not every word that shares the letters', () => {
  // "nhà" used to match nhắn, nhanh, nhất, nhau after accent stripping.
  assert.deepEqual(search('nhà'), ['mua-nha-vay', 'phong-thuy'])
})

test('title hits rank above topic and summary hits', () => {
  assert.equal(search('nhà')[0], 'mua-nha-vay')
  assert.deepEqual(search('mua nha'), ['mua-nha-vay', 'phong-thuy'])
})

test('a term matches the start of a word, never a letter run inside it', () => {
  // "ai" used to match lại, hai, khai.
  assert.deepEqual(search('ai'), ['ai-agents'])
  assert.deepEqual(search('agen'), ['ai-agents'])
})

test('unaccented and accented queries return the same set when the text agrees', () => {
  assert.deepEqual(search('ky luat'), ['ky-luat'])
  assert.deepEqual(search('kỷ luật'), search('ky luat'))
  assert.deepEqual(search('KỶ LUẬT'), search('ky luat'))
})

test('tone mark placement does not matter (hòa / hoà)', () => {
  assert.deepEqual(search('hoà'), ['hoa-binh'])
  assert.deepEqual(search('hòa'), ['hoa-binh'])
})

test('every term must match and an empty query matches nothing', () => {
  assert.deepEqual(search('nhà ai'), [])
  assert.deepEqual(parseSearchQuery('  '), [])
  assert.equal(scoreSearch(indexed[0].index, []), 0)
})

function matches(query, text, locale = 'vi') {
  return scoreSearch(indexSearchFields({ title: text, meta: '', summary: '' }), parseSearchQuery(query, locale)) > 0
}

test('typed marks must be present, extra marks in the word are allowed', () => {
  assert.equal(matches('đa', 'Đà Nẵng'), true)
  assert.equal(matches('da', 'Đà Nẵng'), true)
  assert.equal(matches('tâm', 'tấm lòng'), true)
  assert.equal(matches('tấm', 'tâm sự'), false)
  assert.equal(matches('nhà', 'nhắn tin'), false)
  assert.equal(matches('nhà', 'nhanh'), false)
  // A typed tone ends the syllable: no prefix match into a longer one.
  assert.equal(matches('nhà', 'nhàm chán'), false)
  assert.equal(matches('nhà', 'Nhà lãnh đạo'), true)
  assert.equal(matches('nha', 'nhàm chán'), true)
  assert.equal(matches('hoà', 'hòa nhã'), true)
  assert.equal(matches('hòa', 'hoà nhã'), true)
  assert.equal(matches('ơ', 'ô tô'), false)
})

test('the whole-syllable tone rule is Vietnamese only; French accents stay prefixes', () => {
  for (const locale of ['fr', 'en']) {
    assert.equal(matches('dévelop', 'Développement durable', locale), true)
    assert.equal(matches('développ', 'Développement durable', locale), true)
    assert.equal(matches('résil', 'Résilience des systèmes', locale), true)
    assert.equal(matches('dévelop', 'Developer notes', locale), false)
  }
  assert.equal(matches('nhà', 'nhàm chán', 'vi'), false)
  assert.equal(matches('nhà', 'Nhà lãnh đạo', 'vi'), true)
  assert.equal(matches('nha', 'nhàm chán', 'vi'), true)
})

test('the explorer shell never opens the filter palette from the search field', () => {
  const shell = readFileSync(new URL('../src/components/explorer/ExplorerShell.tsx', import.meta.url), 'utf8')
  const input = shell.slice(shell.indexOf('<input'), shell.indexOf('/>', shell.indexOf('<input')))
  assert.doesNotMatch(input, /openPalette|togglePalette/)
  assert.match(input, /onChange=\{\(e\) => \{[^}]*closePalette\(\)/)
  assert.doesNotMatch(input, /aria-controls/)
  assert.equal(shell.match(/'explorer_palette_toggle'/g)?.length, 1)
  // While the index loads, the count must not claim the static total matches the query.
  assert.match(shell, /hasFilters && isStaticBrowsing && searchStatus !== 'error'\s*\?\s*labels\.searching/)
})

const posts = [
  { slug: 'rag-compare', title: 'Prompting, RAG or Fine-Tuning?', meta: 'AI', summary: '' },
  { slug: 'rag-basics', title: 'RAG Basics: Search First, Answer Second', meta: 'AI', summary: '' },
  { slug: 'micro-frontends', title: 'When Micro-Frontends Are Worth It', meta: 'Architecture', summary: '' },
  { slug: 'resilience', title: 'Timeouts, Retries and Circuit Breakers', meta: 'Architecture', summary: '' },
  { slug: 'why-taking-notes', title: 'Why Taking Notes?', meta: 'Learning', summary: '' },
  { slug: 'lam-chu', title: 'Làm chủ sự nghiệp, phát triển bền', meta: 'Sự nghiệp', summary: '' },
  { slug: 'lam-phat-va-suc-mua', title: 'Lạm phát và sức mua', meta: 'Tài chính', summary: '' },
].map((post) => ({ slug: post.slug, index: indexSearchFields(post) }))

function rank(query, locale = 'en') {
  const terms = parseSearchQuery(query, locale)
  return posts
    .map(({ slug, index }) => ({ slug, score: scoreSearch(index, terms) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ slug }) => slug)
}

test('typos in longer unaccented words still find the post, below exact hits', () => {
  assert.deepEqual(rank('circut breaker'), ['resilience'])
  assert.deepEqual(rank('brekers'), ['resilience'])
  // Short words stay exact: "rag" must not fuzz into "rap" or "bag".
  assert.deepEqual(rank('rug'), [])
})

test('a glued compound finds the hyphenated title, short terms do not glue', () => {
  assert.deepEqual(rank('microfrontend'), ['micro-frontends'])
  assert.deepEqual(rank('mic'), ['micro-frontends'])
})

test('long queries may miss one word in three, and full matches rank first', () => {
  assert.deepEqual(rank('why take notes'), ['why-taking-notes'])
  assert.deepEqual(rank('circuit breaker zzz'), ['resilience'])
  assert.deepEqual(rank('zzz breaker'), [])
})

test('asking words do not outrank the thing asked about', () => {
  const words = (query) => parseSearchQuery(query, 'vi').map(({ base }) => base).join(' ')
  assert.equal(words('What is a pull request?'), 'pull request')
  assert.equal(words("what's the saga pattern"), 'saga pattern')
  assert.equal(words('Pull request là gì?'), 'pull request')
  assert.equal(words('senior la gi'), 'senior')
  assert.equal(words('là gì'), 'la gi')
  assert.equal(words('what is'), 'what is')
  assert.equal(words('what changes'), 'what changes')
  assert.equal(words('what is ai'), 'ai')
  for (const half of ['what is a', 'what is the', 'what is t', 'what is the d']) assert.equal(words(half), half)
})

test('title openings and title phrases decide close ties', () => {
  assert.deepEqual(rank('rag'), ['rag-basics', 'rag-compare'])
  assert.deepEqual(rank('lam phat', 'vi').slice(0, 2), ['lam-phat-va-suc-mua', 'lam-chu'])
})

test('a Vietnamese reader finds posts filed under English words, an English reader is untouched', () => {
  const post = { title: 'Shift-left là gì?', tags: ['Security', 'Career Growth'], slug: 'shift-left' }
  const find = (query, locale) =>
    scoreSearch(indexSearchFields(postSearchFields('Delivery', post, '', locale)), parseSearchQuery(query, locale)) > 0
  assert.equal(find('bảo mật', 'vi'), true)
  assert.equal(find('nghe nghiep', 'vi'), true)
  assert.equal(find('kiệt sức', 'vi'), false)
  assert.equal(find('bao mat', 'en'), false)
})

test('"burn out" and "unit test" find the posts that say burnout and TDD', () => {
  const find = (query, title) =>
    scoreSearch(indexSearchFields(postSearchFields('', { title, tags: ['Testing'], slug: 'x' }, '', 'en')), parseSearchQuery(query, 'en')) > 0
  assert.equal(find('burn out', 'Catch Burnout Early'), true)
  assert.equal(find('unit testing', 'Is TDD Worth It?'), true)
  assert.equal(find('unit testing', 'Testing in Production'), false)
})

test('a Vietnamese query lights the English word it found', () => {
  const lit = (query, text, locale = 'vi') =>
    highlightParts(text, highlightTerms(parseSearchQuery(query, locale), locale)).filter(([, hit]) => hit).map(([run]) => run)
  assert.deepEqual(lit('bảo mật', 'Security và bảo mật'), ['Security', 'bảo', 'mật'])
  assert.deepEqual(lit('bảo mật api', 'Security'), ['Security'])
  assert.deepEqual(lit('góp ý cho sếp', 'Feedback'), ['Feedback'])
  assert.deepEqual(lit('sự cố', 'Incident, Career'), ['Incident'])
  assert.deepEqual(lit('làm việc nhóm', 'Remote work'), [])
  assert.deepEqual(lit('kỹ thuật phần mềm', 'Technical debt'), [])
  assert.deepEqual(lit('bảo hiểm', 'Security'), [])
  assert.deepEqual(lit('bảo mật', 'Security', 'en'), [])
})
