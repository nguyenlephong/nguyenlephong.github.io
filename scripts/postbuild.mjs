// What happens to out/ after next build; scripts/build.mjs runs it.
import { promises as fs } from 'node:fs'
import path from 'node:path'

import nextEnv from '@next/env'

import { createArtifactIndex } from './lib/artifact-index.mjs'
import { applyContentSecurityPolicy } from './lib/content-security-policy.mjs'
import { generateOfflineArtifacts } from './postbuild-offline.mjs'

export async function runPostbuildTransforms(outDir) {
  await gateAdsTxt(outDir)
  const artifactIndex = await createArtifactIndex(outDir)
  // Before offline, which fingerprints the final HTML.
  const csp = await applyContentSecurityPolicy(artifactIndex, cspBuildOptions())
  const offline = await generateOfflineArtifacts({ outDir, artifactIndex })
  return { csp, offline, inventory: artifactIndex.metrics() }
}

// MEP-66: public/ads.txt is kept in the repo but ships only while AdSense is on,
// using the same GOOGLE_THIRD_PARTY flag as src/lib/public-third-party.ts.
export async function gateAdsTxt(
  outDir,
  enabled = process.env.GOOGLE_THIRD_PARTY === 'on',
) {
  if (!enabled) await fs.rm(path.join(outDir, 'ads.txt'), { force: true })
}

// MEP-75: the policy allows only what this build ships. Next loads .env* inside its own
// process; load them the same way so Firebase and App Check match the client bundle.
export function cspBuildOptions(env = loadBuildEnv()) {
  const firestore = Boolean(
    env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      env.NEXT_PUBLIC_FIREBASE_APP_ID,
  )
  return {
    firestore,
    appCheck: firestore && Boolean(env.NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY?.trim()),
    googleThirdParty: env.GOOGLE_THIRD_PARTY === 'on',
  }
}

function loadBuildEnv() {
  const quiet = { info() {}, error: console.error }
  return { ...nextEnv.loadEnvConfig(process.cwd(), false, quiet).combinedEnv, ...process.env }
}

export function reportPostbuildResult(result) {
  console.log(
    `[postbuild] CSP meta on ${result.csp.pages} page(s), at most ${result.csp.maxHashes} script hash(es) per page`,
  )
  console.log(
    `[postbuild] offline shell ${result.offline.manifest.shared.shell.length} file(s), ` +
      `${result.offline.manifest.shared.runtimeAssets.length} runtime asset(s) cached on demand`,
  )
  console.log(
    `[postbuild] artifact inventory walks=${result.inventory.walks} files=${result.inventory.files} ` +
    `diskReads=${result.inventory.diskReads} cacheHits=${result.inventory.cacheHits}`,
  )
}
