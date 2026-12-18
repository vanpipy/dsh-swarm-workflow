/**
 * The workspace record directory is `.agents/`.
 *
 * Both shipped readers resolve it directly. A workspace that still has only
 * the former directory must not be discovered: this migration deliberately
 * has no dual-read fallback to maintain or exercise.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { resolveRoot, SWARM_DIR } from '../tools/task-graph/index.mjs'
import { resolveReviewRoot, REVIEWS_DIR } from '../tools/review/store.mjs'

const bundleDir = fileURLToPath(new URL('..', import.meta.url))
const legacyName = '.' + 'swarm'
const checks = []
let failures = 0

function check(name, ok, detail = '') {
  checks.push({ name, ok, detail })
  if (!ok) failures += 1
}

function failureMessage(run) {
  try {
    run()
    return ''
  } catch (error) {
    return String(error?.message ?? error)
  }
}

const fixture = mkdtempSync(join(tmpdir(), 'dsh-agents-directory-'))
const legacy = join(fixture, 'legacy')
const current = join(fixture, 'current')
const originalCwd = process.cwd()

try {
  mkdirSync(join(legacy, legacyName, 'reviews'), { recursive: true })
  mkdirSync(join(current, '.agents', 'reviews'), { recursive: true })

  process.chdir(legacy)
  check('the task graph walks past a workspace with only the former directory',
    resolveRoot().root !== legacy, String(resolveRoot().root))

  const legacyReviewError = failureMessage(() => resolveReviewRoot(legacy))
  check('the review store refuses a root with only the former directory',
    legacyReviewError.includes('holds no .agents/ directory'), legacyReviewError)

  process.chdir(current)
  check('the task graph discovers .agents',
    resolveRoot().root === current, String(resolveRoot().root))
  check('the review store discovers .agents',
    resolveReviewRoot().root === current, String(resolveReviewRoot().root))
  check('both readers declare the new directory', SWARM_DIR === '.agents' && REVIEWS_DIR === '.agents/reviews',
    JSON.stringify({ SWARM_DIR, REVIEWS_DIR }))

  const shipped = [
    'index.js', 'client.js', 'README.md', 'craft/craft-map.json',
    'tools/task-graph/index.mjs', 'tools/task-graph/derive.mjs', 'tools/task-graph/build.mjs',
    'tools/task-graph/cli.mjs', 'tools/task-graph/ops.mjs',
    'tools/review/index.mjs', 'tools/review/store.mjs', 'tools/review/scan.mjs',
  ]
  const stale = shipped.filter((name) => readFileSync(join(bundleDir, name), 'utf8').includes(legacyName))
  check('shipped readers and their documentation carry no former-directory path',
    stale.length === 0, stale.join(', '))
} finally {
  process.chdir(originalCwd)
  rmSync(fixture, { recursive: true, force: true })
}

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
