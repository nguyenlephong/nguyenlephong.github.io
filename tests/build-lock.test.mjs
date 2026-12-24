import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { withBuildLock } from '../scripts/lib/build-lock.mjs'

test('one build at a time: a second is refused, a failed or dead one does not block the next', async (t) => {
  const rootDir = mkdtempSync(path.join(os.tmpdir(), 'build-lock-'))
  t.after(() => rmSync(rootDir, { recursive: true, force: true }))
  const outDir = path.join(rootDir, 'out')
  const lock = path.join(rootDir, '.out.build.lock')

  await withBuildLock(outDir, async () => {
    await assert.rejects(withBuildLock(outDir, () => assert.fail('ran twice')), /another build is running/)
    assert.equal(readFileSync(lock, 'utf8'), String(process.pid))
  })
  await assert.rejects(
    withBuildLock(outDir, () => {
      throw new Error('build broke')
    }),
    /build broke/,
  )
  assert.equal(existsSync(lock), false)

  writeFileSync(lock, String(spawnSync(process.execPath, ['--version']).pid))
  assert.equal(await withBuildLock(outDir, () => 'built'), 'built')

  writeFileSync(lock, '')
  await assert.rejects(withBuildLock(outDir, () => 'built'), /another build is running/)
})

test('the build rejects an invalid publication date before it starts Next', () => {
  const result = spawnSync(process.execPath, ['scripts/build.mjs'], {
    encoding: 'utf8',
    env: { ...process.env, CONTENT_BUILD_DATE: '2026-02-30' },
  })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /CONTENT_BUILD_DATE must be a real UTC date/)
  assert.equal(result.stdout, '')
})
