import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import test from 'node:test'

// The CSS build adds this prefix itself. Written by hand after the standard line, it made the build drop
// the standard one, and Chrome lost the blur behind the header.
test('no stylesheet writes the backdrop-filter prefix by hand', () => {
  const files = globSync('src/**/*.css')
  assert.ok(files.length > 10)
  assert.deepEqual(files.filter((file) => readFileSync(file, 'utf8').includes('-webkit-backdrop-filter')), [])
})
