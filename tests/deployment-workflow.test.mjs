import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const workflow = readFileSync(new URL('../.github/workflows/nextjs.yml', import.meta.url), 'utf8')
const ciWorkflow = readFileSync(new URL('../.github/workflows/ci-frontend.yml', import.meta.url), 'utf8')
const autoAssignWorkflow = readFileSync(
  new URL('../.github/workflows/auto-assign-pr.yml', import.meta.url),
  'utf8',
)
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'))
const nodeVersion = readFileSync(new URL('../.nvmrc', import.meta.url), 'utf8').trim()

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor

function extractGithubScript(source) {
  const lines = source.split('\n')
  const scriptMarkerIndex = lines.findIndex((line) => /^\s+script: \|\s*$/.test(line))
  assert.notEqual(scriptMarkerIndex, -1, 'workflow must contain an inline github-script')

  const markerIndent = lines[scriptMarkerIndex].match(/^\s*/)[0].length
  const scriptLines = []
  for (const line of lines.slice(scriptMarkerIndex + 1)) {
    const indent = line.match(/^\s*/)[0].length
    if (line.trim() && indent <= markerIndent) break
    scriptLines.push(line.slice(markerIndent + 2))
  }

  return scriptLines.join('\n').trimEnd()
}

const autoAssignScript = extractGithubScript(autoAssignWorkflow)

async function runAutoAssignScript({ liveAssigneeResponses, postError } = {}) {
  const getCalls = []
  const postCalls = []
  const responses = [...(liveAssigneeResponses ?? [[]])]
  const github = {
    rest: {
      pulls: {
        get: async (parameters) => {
          getCalls.push(parameters)
          const assignees = responses.shift()
          assert.notEqual(assignees, undefined, 'test must provide one live response per GET')
          if (assignees instanceof Error) throw assignees
          return { data: { assignees: assignees.map((login) => ({ login })) } }
        },
      },
      issues: {
        addAssignees: async (parameters) => {
          postCalls.push(parameters)
          if (postError) throw postError
        },
      },
    },
  }
  const context = {
    repo: { owner: 'site-owner', repo: 'portfolio' },
    payload: {
      pull_request: {
        number: 42,
        assignees: [],
        head: { ref: 'untrusted-${{ github.token }}' },
      },
    },
  }

  const execute = new AsyncFunction('github', 'context', autoAssignScript)
  await execute(github, context)
  return { getCalls, postCalls }
}

test('auto-assign workflow keeps pull_request_target privileged execution constrained', () => {
  assert.match(
    autoAssignWorkflow,
    /^on:\n  pull_request_target:\n    types: \[opened, reopened, ready_for_review\]$/m,
  )
  assert.match(autoAssignWorkflow, /^permissions:\n  pull-requests: write\n$/m)
  assert.equal(autoAssignWorkflow.match(/^  [a-z-]+: (?:read|write)$/gm)?.length, 1)
  assert.match(autoAssignWorkflow, /if: \$\{\{ github\.event\.pull_request\.draft == false \}\}/)
  assert.equal(autoAssignWorkflow.match(/uses: actions\/github-script@v7/g)?.length, 1)
  assert.doesNotMatch(autoAssignWorkflow, /actions\/checkout|^\s*run:/m)
  assert.doesNotMatch(autoAssignScript, /\$\{\{|\.pull_request\.(?:head|base)/)
  assert.doesNotMatch(autoAssignScript, /context\.payload\.pull_request\.assignees/)
})

test('auto-assign skips the POST when the live pull request already has the owner', async () => {
  const calls = await runAutoAssignScript({ liveAssigneeResponses: [['nguyenlephong']] })

  assert.deepEqual(calls.getCalls, [{ owner: 'site-owner', repo: 'portfolio', pull_number: 42 }])
  assert.equal(calls.postCalls.length, 0)
})

test('auto-assign adds the owner once when the live pull request is missing it', async () => {
  const calls = await runAutoAssignScript({ liveAssigneeResponses: [[], ['nguyenlephong']] })

  assert.equal(calls.getCalls.length, 2)
  assert.deepEqual(calls.postCalls, [
    {
      owner: 'site-owner',
      repo: 'portfolio',
      issue_number: 42,
      assignees: ['nguyenlephong'],
    },
  ])
})

test('auto-assign fails explicitly when a resolved POST leaves the owner unassigned', async () => {
  await assert.rejects(
    runAutoAssignScript({ liveAssigneeResponses: [[], []] }),
    {
      name: 'Error',
      message: 'Assignment request completed but the repository owner is still unassigned',
    },
  )
})

test('auto-assign accepts a concurrent successful assignment after its POST fails', async () => {
  const calls = await runAutoAssignScript({
    liveAssigneeResponses: [[], ['nguyenlephong']],
    postError: new Error('assignment raced'),
  })

  assert.equal(calls.getCalls.length, 2)
  assert.equal(calls.postCalls.length, 1)
})

test('auto-assign rethrows a POST failure when the owner remains unassigned', async () => {
  const postError = new Error('assignment rejected')

  await assert.rejects(
    runAutoAssignScript({ liveAssigneeResponses: [[], []], postError }),
    (error) => error === postError,
  )
})

test('auto-assign preserves POST and verification failures when reconciliation is unavailable', async () => {
  const postError = new Error('assignment rejected')
  const verificationError = new Error('live pull request unavailable')

  await assert.rejects(
    runAutoAssignScript({
      liveAssigneeResponses: [[], verificationError],
      postError,
    }),
    (error) => {
      assert.ok(error instanceof AggregateError)
      assert.equal(error.message, 'Assignment failed and live pull request verification also failed')
      assert.deepEqual(error.errors, [postError, verificationError])
      return true
    },
  )
})

test('workflows, package metadata, lockfile, and Node types share the Node 22 runtime contract', () => {
  assert.equal(nodeVersion, '22')

  for (const currentWorkflow of [workflow, ciWorkflow]) {
    const setupNodeCount = currentWorkflow.match(/uses: actions\/setup-node@v5/g)?.length ?? 0
    const versionFileCount = currentWorkflow.match(/node-version-file: \.nvmrc/g)?.length ?? 0
    assert.ok(setupNodeCount > 0)
    assert.equal(versionFileCount, setupNodeCount)
    assert.doesNotMatch(currentWorkflow, /node-version:\s*/)
  }

  assert.equal(pkg.engines.node, '>=22.18.0')
  assert.equal(pkg.devDependencies['@types/node'], '22')
  assert.equal(lock.packages[''].engines.node, pkg.engines.node)
  assert.equal(lock.packages[''].devDependencies['@types/node'], pkg.devDependencies['@types/node'])
  assert.match(lock.packages['node_modules/@types/node'].version, /^22\./)
})

test('Pages workflow grants deployment credentials only to the deploy job', () => {
  assert.match(workflow, /^permissions: \{\}$/m)

  const buildJob = workflow.slice(workflow.indexOf('  build:'), workflow.indexOf('  deploy:'))
  assert.match(buildJob, /permissions:\n\s+contents: read/)
  assert.doesNotMatch(buildJob, /pages: write|id-token: write/)

  const deployJob = workflow.slice(workflow.indexOf('  deploy:'))
  assert.match(deployJob, /permissions:\n\s+pages: write\n\s+id-token: write/)
  assert.doesNotMatch(deployJob, /contents: write/)
})

test('Pages rebuilds scheduled content daily against one deterministic UTC date', () => {
  assert.match(workflow, /schedule:\n\s+- cron: '12 0 \* \* \*'/)
  assert.equal(
    workflow.match(/CONTENT_BUILD_DATE=\$\(date -u \+%F\)/g)?.length,
    1,
  )
  const resolveDateIndex = workflow.indexOf('CONTENT_BUILD_DATE=$(date -u +%F)')
  const qualityIndex = workflow.indexOf('run: npm run check')
  const buildIndex = workflow.indexOf('run: npm run build')
  assert.ok(resolveDateIndex >= 0 && resolveDateIndex < qualityIndex)
  assert.ok(resolveDateIndex < buildIndex)
})

test('Pages build job has a bounded timeout for build and network verification', () => {
  const buildJob = workflow.slice(workflow.indexOf('  build:'), workflow.indexOf('  deploy:'))
  assert.match(buildJob, /timeout-minutes: 30/)
})

test('Pages deploy job has a bounded deployment timeout', () => {
  const deployJob = workflow.slice(workflow.indexOf('  deploy:'))
  assert.match(deployJob, /timeout-minutes: 10/)
})

test('Pages workflow configures Pages without rewriting the composed Next config', () => {
  assert.match(workflow, /uses: actions\/configure-pages@v6/)
  assert.doesNotMatch(workflow, /static_site_generator:/)
})

test('Pages workflow verifies the built out tree before uploading it', () => {
  const buildIndex = workflow.indexOf('run: npm run build')
  const publicationReadinessIndex = workflow.indexOf(
    'run: npm run verify:og-publication:live -- --include-scheduled',
  )
  const verifyIndex = workflow.indexOf('run: npm run verify:artifact')
  const performanceIndex = workflow.indexOf('run: npm run verify:performance-artifact')
  const studioIndex = workflow.indexOf('run: npm run verify:studio-artifact')
  const runtimeBoundaryIndex = workflow.indexOf('run: npm run verify:runtime-boundaries')
  const publicationLiveIndex = workflow.lastIndexOf('run: npm run verify:og-publication:live')
  const offlineIndex = workflow.indexOf('run: npm run verify:offline')
  const uploadIndex = workflow.indexOf('uses: actions/upload-pages-artifact@')

  assert.ok(
    publicationReadinessIndex >= 0 &&
      publicationReadinessIndex < buildIndex &&
      buildIndex < verifyIndex &&
      verifyIndex < performanceIndex &&
      performanceIndex < studioIndex &&
      studioIndex < publicationLiveIndex &&
      publicationLiveIndex < runtimeBoundaryIndex &&
      runtimeBoundaryIndex < offlineIndex &&
      offlineIndex < uploadIndex,
  )
  assert.equal(workflow.match(/run: npm run build\s*$/gm)?.length, 1)
  assert.equal(workflow.match(/run: npm run verify:performance-artifact\s*$/gm)?.length, 1)
  assert.equal(workflow.match(/run: npm run verify:studio-artifact\s*$/gm)?.length, 1)
  assert.equal(workflow.match(/run: npm run verify:runtime-boundaries\s*$/gm)?.length, 1)
  assert.match(workflow, /group: pages-\$\{\{ github\.repository \}\}/)
  assert.match(workflow, /cancel-in-progress: false/)
})

test('PR and Pages use live scheduled readiness before build and released-only live defense after', () => {
  assert.equal(pkg.scripts['verify:og-publication'], 'node scripts/verify-og-publication.mjs')
  assert.equal(
    pkg.scripts['verify:og-publication:live'],
    'node scripts/verify-og-publication.mjs --live',
  )
  const readinessCommand = 'run: npm run verify:og-publication:live -- --include-scheduled'
  assert.match(workflow, new RegExp(readinessCommand))
  assert.match(ciWorkflow, new RegExp(readinessCommand))
  assert.match(workflow, /run: npm run verify:og-publication:live\s*$/m)
  assert.equal(
    workflow.match(/run: npm run verify:og-publication:live -- --include-scheduled\s*$/gm)?.length,
    1,
  )
  assert.equal(
    workflow.match(/run: npm run verify:og-publication:live\s*$/gm)?.length,
    1,
  )
  assert.equal(
    ciWorkflow.match(/run: npm run verify:og-publication:live -- --include-scheduled\s*$/gm)?.length,
    1,
  )
  assert.doesNotMatch(workflow, /--remote-tree[^\n]*--include-scheduled/)
  assert.doesNotMatch(ciWorkflow, /--remote-tree[^\n]*--include-scheduled/)
  assert.doesNotMatch(workflow, /OG_PUBLICATION_GITHUB_TOKEN|github\.token/)
  assert.doesNotMatch(ciWorkflow, /OG_PUBLICATION_GITHUB_TOKEN|github\.token/)
  assert.doesNotMatch(ciWorkflow, /publish-og-assets|og:publish/)
  assert.doesNotMatch(workflow, /publish-og-assets|og:publish/)
})

test('Pages workflow refuses manual or deploy jobs outside refs/heads/main', () => {
  const buildJob = workflow.slice(workflow.indexOf('  build:'), workflow.indexOf('  deploy:'))
  const deployJob = workflow.slice(workflow.indexOf('  deploy:'))

  assert.match(buildJob, /if: github\.ref == 'refs\/heads\/main'/)
  assert.match(deployJob, /if: github\.ref == 'refs\/heads\/main' && needs\.build\.result == 'success'/)
})

test('CI runs once per commit, on the pull request', () => {
  assert.doesNotMatch(ciWorkflow, /^  push:/m)
})

test('CI is read-only, never persists checkout credentials, and scopes SONAR_TOKEN to the scan step', () => {
  assert.match(ciWorkflow, /^permissions:\n  contents: read$/m)
  const checkoutCount = ciWorkflow.match(/uses: actions\/checkout@v5/g)?.length ?? 0
  const credentialCount = ciWorkflow.match(/persist-credentials: false/g)?.length ?? 0
  assert.equal(credentialCount, checkoutCount)
  assert.equal(ciWorkflow.match(/SONAR_TOKEN:/g)?.length, 1)

  const sonarScan = ciWorkflow.slice(
    ciWorkflow.indexOf('      - name: SonarQube scan'),
    ciWorkflow.indexOf('      - name: SonarQube skipped'),
  )
  assert.match(sonarScan, /SONAR_TOKEN: \$\{\{ secrets\.SONAR_TOKEN \}\}/)
})

test('CI verifies Studio and offline behavior after its single complete artifact build', () => {
  const buildIndex = ciWorkflow.indexOf('run: npm run build')
  const publicationReadinessIndex = ciWorkflow.indexOf(
    'run: npm run verify:og-publication:live -- --include-scheduled',
  )
  const artifactIndex = ciWorkflow.indexOf('run: npm run verify:artifact')
  const performanceIndex = ciWorkflow.indexOf('run: npm run verify:performance-artifact')
  const studioIndex = ciWorkflow.indexOf('run: npm run verify:studio-artifact')
  const runtimeBoundaryIndex = ciWorkflow.indexOf('run: npm run verify:runtime-boundaries')
  const offlineIndex = ciWorkflow.indexOf('run: npm run verify:offline')
  assert.ok(
    publicationReadinessIndex >= 0 &&
      publicationReadinessIndex < buildIndex &&
      buildIndex < artifactIndex &&
      artifactIndex < performanceIndex &&
      performanceIndex < studioIndex &&
      studioIndex < runtimeBoundaryIndex &&
      runtimeBoundaryIndex < offlineIndex,
  )
  assert.equal(ciWorkflow.match(/run: npm run build\s*$/gm)?.length, 1)
  assert.doesNotMatch(ciWorkflow, /run: npm run build:fast\s*$/m)
  assert.equal(ciWorkflow.match(/run: npm run verify:performance-artifact\s*$/gm)?.length, 1)
  assert.equal(ciWorkflow.match(/run: npm run verify:studio-artifact\s*$/gm)?.length, 1)
  assert.equal(ciWorkflow.match(/run: npm run verify:runtime-boundaries\s*$/gm)?.length, 1)
  assert.equal(pkg.scripts['verify:performance-artifact'], 'node scripts/verify-performance-artifact.mjs')
  assert.equal(pkg.scripts['verify:studio-artifact'], 'node scripts/verify-studio-artifact.mjs')
  assert.equal(pkg.scripts['verify:runtime-boundaries'], 'node scripts/verify-runtime-boundaries.mjs')
  assert.equal(pkg.scripts.build, 'node scripts/build-og.mjs --full')
  assert.equal(pkg.scripts['build:fast'], 'node scripts/build-og.mjs --skip')
  assert.doesNotMatch(pkg.scripts.quality, /npm run build:fast/)
  assert.match(ciWorkflow, /npx playwright install --with-deps chromium/)
})

test('CI and deploy workflows gate concurrent clean-cache development startup', () => {
  assert.equal(pkg.scripts['verify:dev-concurrency'], 'node scripts/verify-dev-concurrency.mjs')
  for (const currentWorkflow of [workflow, ciWorkflow]) {
    assert.match(currentWorkflow, /run: npm run verify:dev-concurrency/)
  }
})

test('workflows use Node 24 action majors instead of deprecated Node 20 runtimes', () => {
  for (const currentWorkflow of [workflow, ciWorkflow]) {
    assert.doesNotMatch(currentWorkflow, /uses: actions\/(?:checkout|setup-node)@v4/)
  }

  assert.match(workflow, /uses: actions\/cache@v5/)
  assert.doesNotMatch(workflow, /uses: actions\/cache@v4/)
  assert.match(ciWorkflow, /uses: actions\/setup-java@v5/)
  assert.doesNotMatch(ciWorkflow, /uses: actions\/setup-java@v4/)
})

test('Firebase hosting verifies the fixed out artifact immediately before publish', () => {
  assert.equal(
    pkg.scripts['fb-deploy'],
    'npm run verify:artifact && npm run verify:performance-artifact && firebase deploy --only hosting',
  )
  assert.equal(Object.hasOwn(pkg.dependencies, 'gh-pages'), false)
})
