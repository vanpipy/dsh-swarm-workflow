// The bundle's test runner.
//
//   npm test            -> node test/run.mjs
//   node test/run.mjs
//
// Every suite runs in its own process, so one suite cannot hide another's
// failure, and the runner exits non-zero when any suite fails.
//
// The runner reads what each suite printed, so the run can say how large it
// was. Every suite reports the checks it executed on a line of its own:
//
//   SUITE CHECKS: 165
//
// and an arm that did not run says so:
//
//   SUITE ARM: host runtime = SKIPPED (no host runtime found on this machine)
//
// The final line carries the suite count and the number of checks the suites
// executed. A run that skipped an arm says so in that line, and that line
// does not read "ALL SUITES PASSED": a run that skipped an arm never reads as
// a run that verified it.
//
// The runner takes a subset:
//
//   node test/run.mjs --only swarm-tools,prompt-dedup
//
// The named suites run and nothing else runs; without `--only` every suite
// runs, exactly as before.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { adoptHostRuntime } from './lib/host-interpreter.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const suites = [
  'render-prompt.test.mjs',
  'swarm-tools.test.mjs',
  'experiment-sessions.test.mjs',
  'session-start.test.mjs',
  'swarm-graph.test.mjs',
  'package-model.test.mjs',
  'package-flow.test.mjs',
  'multi-repo.test.mjs',
  'review-queue.test.mjs',
  'review-queue-page.test.mjs',
  'settings-config.test.mjs',
  'gating.test.mjs',
  'encoding.test.mjs',
  'capability-probe.test.mjs',
  'client-registration.test.mjs',
  'craft-inject.test.mjs',
  'craft-truth.test.mjs',
  'craft-examples.test.mjs',
  'task-graph-cli.test.mjs',
  'task-graph-build.test.mjs',
  'module-coverage.test.mjs',
  'task-graph-ops.test.mjs',
  'style-check.test.mjs',
  'style-report.test.mjs',
  'lsp-provider.test.mjs',
  'lsp-seam.test.mjs',
  'lsp-python.test.mjs',
  'lsp-java.test.mjs',
  'lsp-go.test.mjs',
  'lsp-typescript.test.mjs',
  'lane-activity.test.mjs',
  'prompt-dedup.test.mjs',
  'host-runtime.test.mjs',
  'coordinator-teams.test.mjs',
  'specialization.test.mjs',
  'dispatch-binding.test.mjs',
  'tool-contract.test.mjs',
  'agents-directory.test.mjs',
  'workflow-skills.test.mjs',
  'skills.test.mjs',
  'reviewer-tools.test.mjs',
  'eval-runner.test.mjs',
  'host-oracle.test.mjs',
  'prompt-budget.test.mjs',
  'coordinator-queue.test.mjs',
  'preset-alignment.test.mjs',
  'runner-selection.test.mjs',
]

/** The prefix a suite prints the checks it executed behind. */
const CHECKS_PREFIX = 'SUITE CHECKS: '
/** The prefix a suite prints an arm it ran or skipped behind. */
const ARM_PREFIX = 'SUITE ARM: '

/** The usage the runner prints when the arguments are not usable. */
const USAGE = 'USAGE: node test/run.mjs [--only <suite>[,<suite>...]]'

/**
 * The `--only` selection the arguments ask for.
 *
 * @param {string[]} args - the arguments after the script name.
 * @returns {{ only: boolean, names: string[] } | null} null when the arguments
 *   are not usable.
 */
function parseSelection(args) {
  const names = []
  let only = false
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--only') {
      const value = args[index + 1]
      if (value === undefined) {
        console.error('MISSING VALUE: --only needs the name of a suite')
        console.error(USAGE)
        return null
      }
      only = true
      names.push(...splitNames(value))
      index += 1
      continue
    }
    if (arg.startsWith('--only=')) {
      only = true
      names.push(...splitNames(arg.slice('--only='.length)))
      continue
    }
    console.error(`UNKNOWN ARGUMENT: ${arg}`)
    console.error(USAGE)
    return null
  }
  return { only, names }
}

/**
 * The suite names a comma separated list names.
 *
 * @param {string} value - the comma separated list.
 * @returns {string[]} the names.
 */
function splitNames(value) {
  return value.split(',').map((part) => part.trim()).filter((part) => part.length > 0)
}

/**
 * The suite file a name answers.
 *
 * A name answers a suite when it is the suite's file name, or the file name
 * without its `.test.mjs` suffix.
 *
 * @param {string} name - the requested name.
 * @returns {string | null} the suite file.
 */
function suiteFor(name) {
  const wanted = name.endsWith('.test.mjs') ? name : `${name}.test.mjs`
  return suites.includes(wanted) ? wanted : null
}

let failed = 0
let checks = 0
const perSuite = []
const skippedArms = []

const selection = parseSelection(process.argv.slice(2))
if (selection === null) process.exit(2)

const selected = new Set()
for (const name of selection.names) {
  const suite = suiteFor(name)
  if (suite === null) {
    console.log(`NO SUITE MATCHES: ${name}`)
    continue
  }
  selected.add(suite)
}
// Without `--only` every suite runs, exactly as before.
const selectedSuites = selection.only ? suites.filter((suite) => selected.has(suite)) : suites

// The arms that measure a compiler need an interpreter. The host ships one
// beside its own tools, and the suite adopts that payload before it spawns a
// suite, so the arms measure instead of refusing on a machine whose PATH
// carries no interpreter. The adoption is reported: a run that measured
// something has to say what it measured.
const hostRuntime = adoptHostRuntime()
if (hostRuntime !== null) {
  console.log(`HOST RUNTIME: the installed host's payload = ${hostRuntime}`)
}

for (const suite of selectedSuites) {
  console.log(`\n=== ${suite} ===`)
  const result = spawnSync(process.execPath, [join(here, suite)], { stdio: ['inherit', 'pipe', 'inherit'] })
  const output = result.stdout === null ? '' : result.stdout.toString('utf8')
  if (result.stdout !== null) process.stdout.write(result.stdout)
  const status = result.status === null ? 1 : result.status
  for (const line of output.split('\n')) {
    if (line.startsWith(CHECKS_PREFIX)) {
      const count = Number(line.slice(CHECKS_PREFIX.length).trim())
      if (Number.isFinite(count)) {
        checks += count
        perSuite.push({ suite, count })
      }
    }
    if (line.startsWith(ARM_PREFIX)) {
      const arm = line.slice(ARM_PREFIX.length).trim()
      if (arm.includes('= SKIPPED')) skippedArms.push({ suite, arm })
    }
  }
  if (status !== 0) {
    failed += 1
    console.log(`SUITE FAILED: ${suite} (exit ${status})`)
  }
}

console.log('\n=== the size of this run ===')
for (const entry of perSuite) console.log(`  ${entry.suite.padEnd(24)} ${entry.count} checks`)
console.log(`  ${perSuite.length} test suites, ${checks} checks executed`)

const total = selectedSuites.length
if (failed > 0) {
  console.log(`\n${failed} of ${total} SUITE(S) FAILED (${checks} checks executed)`)
} else if (total === 0) {
  console.log(`\nNO SUITE SELECTED (${total} suites, ${checks} checks)`)
} else if (skippedArms.length > 0) {
  const names = skippedArms.map((entry) => `${entry.suite}: ${entry.arm}`).join('; ')
  console.log(`\nARM SKIPPED, NOT VERIFIED - ${names} - SUITES PASSED (${total} suites, ${checks} checks)`)
} else {
  console.log(`\nALL SUITES PASSED (${total} suites, ${checks} checks)`)
}
process.exit(failed === 0 ? 0 : 1)
