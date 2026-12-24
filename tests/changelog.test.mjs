import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { CHANGELOG } from '../src/content/changelog.ts'

test('the changelog runs newest first, without gaps in a day', () => {
  const dates = CHANGELOG.map(({ date }) => date)
  assert.deepEqual(dates, [...new Set(dates)].sort().reverse())
  for (const { date, title, pulls, changes } of CHANGELOG) {
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/)
    assert.ok(title && pulls[0] <= pulls[1], date)
    const lines = Object.values(changes).flat()
    assert.ok(lines.length > 0, date)
    assert.doesNotMatch([title, ...lines].join('\n'), /—/, date)
  }
})

test('only the unlocked dashboard loads the changelog', () => {
  for (const file of ['src/app/admin/page.tsx', 'src/components/admin/AdminGate.tsx']) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /changelog/i, file)
  }
})
