#!/usr/bin/env node
// next build, then the postbuild steps. One lock covers both, so two builds never share out/.
import { spawnSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import path from 'node:path'

import { resolveContentBuildDate } from '../src/lib/content/publication-contract.mjs'
import { validateAuthoredArticleSlugUniqueness } from './lib/article-slug-contract.mjs'
import { withBuildLock } from './lib/build-lock.mjs'
import { reportPostbuildResult, runPostbuildTransforms } from './postbuild.mjs'

const NEXT_BIN = path.resolve('node_modules/next/dist/bin/next')
const TIMEOUT_MS = 20 * 60_000
const outDir = path.resolve('out')

const env = {
  ...process.env,
  CONTENT_BUILD_DATE: resolveContentBuildDate(process.env.CONTENT_BUILD_DATE),
}
await validateAuthoredArticleSlugUniqueness()

await withBuildLock(outDir, async () => {
  rmSync(outDir, { recursive: true, force: true })
  const next = spawnSync(process.execPath, [NEXT_BIN, 'build', '--turbopack'], {
    env,
    stdio: 'inherit',
    timeout: TIMEOUT_MS,
  })
  if (next.status !== 0) {
    throw new Error(`next build failed: ${next.error?.message ?? next.signal ?? `exit code ${next.status}`}`)
  }
  reportPostbuildResult(await runPostbuildTransforms(outDir))
})
