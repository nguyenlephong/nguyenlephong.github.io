import assert from 'node:assert/strict'
import test from 'node:test'

process.env.TZ = 'America/Los_Angeles'
const { formatContentDate } = await import('../src/lib/content/format-date.ts')

test('a publish date is the same day for a reader west of UTC', () => {
  assert.equal(formatContentDate('2026-11-23', 'en'), 'Nov 23, 2026')
  assert.equal(formatContentDate('not a date', 'en'), 'not a date')
})
