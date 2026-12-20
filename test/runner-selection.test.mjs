// The runner takes a subset: `node test/run.mjs --only <suite>[,<suite>...]`.
//
// The suite drives the runner itself, on a COPY of the runner that lives
// outside the repository and carries stand-in suites. The copy is what makes
// the questions answerable without slowing the run down and without touching
// the repository: a failing suite has to exist somewhere for the runner's
// refusal to be observable, and the repository's own suites must all stay
// green.
//
// What the copy proves:
//   - `--only` runs the suite it names and nothing else; an unselected suite
//     does not run and does not appear in the summary;
//   - a failing suite is still a failed run when it is selected: the runner
//     exits non-zero;
//   - `--only` with a name no suite answers runs nothing, says so, and exits
//     zero;
//   - without `--only` the runner runs every suite it holds, exactly as
//     before.
//
// The last check drives the repository's OWN runner, so the copy cannot hide
// a difference between the copy and the runner that ships.
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')

const checks = []
let failures = 0

/**
 * Record one check.
 *
 * @param {string} name - what the check is about.
 * @param {boolean} ok - whether the check holds.
 * @param {string} [detail] - what the check saw.
 * @returns {void}
 */
function check(name, ok, detail = '') {
  checks.push({ name, ok, detail })
  if (!ok) failures += 1
}

/**
 * Run a runner and read what it said.
 *
 * @param {string} runner - the runner to run.
 * @param {string[]} args - the arguments.
 * @returns {{ status: number, stdout: string, stderr: string }} what the run said.
 */
function run(runner, args) {
  const result = spawnSync(process.execPath, [runner, ...args], { encoding: 'utf8' })
  return {
    status: result.status === null ? 1 : result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  }
}

/**
 * A copy of the repository's runner that carries stand-in suites.
 *
 * The copy lives outside the repository. Its suite list holds two suites that
 * pass and one that fails, so every answer the runner can give is observable.
 *
 * @returns {{ runner: string, scratch: string }} the copy.
 */
function copyRunner() {
  const scratch = mkdtempSync(join(tmpdir(), 'runner-selection-'))
  const runner = join(scratch, 'run.mjs')
  cpSync(join(root, 'test', 'run.mjs'), runner)
  cpSync(join(root, 'test', 'lib'), join(scratch, 'lib'), { recursive: true })
  const source = readFileSync(runner, 'utf8')
  const list = ["  'fake-a.test.mjs',", "  'fake-b.test.mjs',", "  'failing.test.mjs',"].join('\n')
  const patched = source.replace(/const suites = \[[\s\S]*?\n\]/, `const suites = [\n${list}\n]`)
  if (patched === source) throw new Error('the copy of the runner holds no suite list to replace')
  writeFileSync(runner, patched, 'utf8')
  writeFileSync(join(scratch, 'fake-a.test.mjs'), 'console.log(\'SUITE CHECKS: 1\')\n', 'utf8')
  writeFileSync(join(scratch, 'fake-b.test.mjs'), 'console.log(\'SUITE CHECKS: 1\')\n', 'utf8')
  writeFileSync(join(scratch, 'failing.test.mjs'), 'console.log(\'SUITE CHECKS: 1\')\nprocess.exit(1)\n', 'utf8')
  return { runner, scratch }
}

const { runner, scratch } = copyRunner()
try {
  const selected = run(runner, ['--only', 'fake-a'])
  check('the runner runs the suite --only names',
    selected.status === 0 && selected.stdout.includes('=== fake-a.test.mjs ==='),
    `exit ${selected.status}`)
  check('an unselected suite does not run and does not appear in the summary',
    !selected.stdout.includes('fake-b.test.mjs') && !selected.stdout.includes('failing.test.mjs'),
    selected.stdout.slice(-400))
  check('the summary of a selected run carries the selected suite only',
    selected.stdout.includes('1 test suites, 1 checks executed')
    && selected.stdout.includes('ALL SUITES PASSED (1 suites, 1 checks)'),
    selected.stdout.slice(-200))

  const failing = run(runner, ['--only', 'failing'])
  check('a failing suite is still a failed run when it is selected',
    failing.status !== 0 && failing.stdout.includes('SUITE FAILED: failing.test.mjs (exit 1)'),
    `exit ${failing.status}`)
  check('a failed selected run does not read as a passing run',
    failing.stdout.includes('1 of 1 SUITE(S) FAILED') && !failing.stdout.includes('ALL SUITES PASSED'),
    failing.stdout.slice(-200))

  const unknown = run(runner, ['--only', 'no-such-suite'])
  check('--only with a name no suite answers runs nothing',
    unknown.status === 0 && !/=== \S+\.test\.mjs ===/.test(unknown.stdout)
    && unknown.stdout.includes('NO SUITE MATCHES: no-such-suite'),
    `exit ${unknown.status}`)
  check('--only with a name no suite answers says so and exits zero',
    unknown.stdout.includes('NO SUITE SELECTED (0 suites, 0 checks)'),
    unknown.stdout.slice(-200))

  const every = run(runner, [])
  check('without --only the runner runs every suite it holds',
    every.stdout.includes('=== fake-a.test.mjs ===')
    && every.stdout.includes('=== fake-b.test.mjs ===')
    && every.stdout.includes('=== failing.test.mjs ===')
    && every.stdout.includes('3 test suites, 3 checks executed'),
    every.stdout.slice(-400))

  const unusable = run(runner, ['--only'])
  check('the runner refuses an argument it cannot use',
    unusable.status === 2 && unusable.stderr.includes('USAGE:'),
    `exit ${unusable.status}`)
} finally {
  rmSync(scratch, { recursive: true, force: true })
}

// The repository's own runner, so the copy cannot stand in for it.
const real = run(join(root, 'test', 'run.mjs'), ['--only', 'swarm-tools'])
check('the repository\'s own runner takes a subset',
  real.status === 0 && real.stdout.includes('=== swarm-tools.test.mjs ===')
  && !real.stdout.includes('=== render-prompt.test.mjs ===')
  && real.stdout.includes('1 test suites, '),
  `exit ${real.status}: ${real.stdout.slice(-200)}`)

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
