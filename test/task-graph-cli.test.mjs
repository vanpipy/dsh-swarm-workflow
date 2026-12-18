/**
 * Behavioural suite for tools/task-graph/cli.mjs — the command line the plugin
 * ships for the task graph.
 *
 * The suite drives the CLI as a child process, the way a user runs it, and
 * checks the three things a command line has to get right:
 *
 *   1. a value-taking flag takes its value in either spelling — `--board=<file>`
 *      and `--board <file>` mean the same thing, and the value must never drift
 *      into the operation slot;
 *   2. a value-taking flag with no value fails loudly: a message naming the
 *      flag, the usage, and a non-zero exit;
 *   3. the exit contract — 0 for a run that answered, non-zero for every way a
 *      run can fail, one JSON document on stdout when it did answer, and the
 *      usage on stderr.
 *
 * The fixture is a throwaway workspace under the system temp directory, written
 * by this suite and removed afterwards. Nothing here reads the repository's own
 * .agents/ corpus, so the suite passes in a checkout that has no .agents/.
 *
 * SWARM_GRAPH_CLI points the suite at another copy of the CLI. That is how the
 * fault-injection run proves these checks discriminate: the same suite and the
 * same fixture, against the parser that mis-reads a space-separated value.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/task-graph-cli.test.mjs
 * or with any Node: npm test
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildGraph } from '../tools/task-graph/build.mjs'

const checks = []
let failures = 0

/**
 * Record one check.
 * @param {string} name - what the check proves.
 * @param {boolean} ok - whether it held.
 * @param {string} [detail] - the evidence when it did not hold.
 * @returns {void}
 */
function check(name, ok, detail = '') {
  checks.push({ name, ok, detail })
  if (!ok) failures += 1
}

/** the CLI under test */
const CLI_PATH = fileURLToPath(new URL('../tools/task-graph/cli.mjs', import.meta.url))

/** the operations the CLI answers */
const OPS = ['coverage', 'conflicts', 'critical_path', 'frontier', 'expansion']

/** the keys an answer carries */
const ENVELOPE_KEYS = [
  'op', 'degraded', 'degradedReason', 'degradationChecks',
  'vocabulary', 'inputs', 'denominator', 'result', 'resultKeys',
]

/**
 * Run the CLI as a child process, the way a user runs it.
 * @param {string[]} args - the arguments after the script name.
 * @returns {{ status: number, stdout: string, stderr: string, answer: object|null }}
 *   the exit status, both streams, and the answer when stdout held one JSON
 *   document.
 */
function run(args) {
  const env = { ...process.env }
  // Under Electron-as-node the child is the host binary; without this it would
  // open the app instead of running the script.
  if (process.versions.electron !== undefined) env.ELECTRON_RUN_AS_NODE = '1'
  const result = spawnSync(process.execPath, [CLI_PATH, ...args], { encoding: 'utf8', env })
  const stdout = result.stdout ?? ''
  let answer = null
  try {
    answer = JSON.parse(stdout)
  } catch {
    answer = null
  }
  return {
    status: result.status === null ? 1 : result.status,
    stdout,
    stderr: result.stderr ?? '',
    answer,
  }
}

/** the fixture's requirement set: one work item, one requirement block */
const REQUIREMENT_SET = `# Alpha

## R-01 first requirement

The requirement text.

    check: a check
    source: the assignment
`

/** the fixture's lane report */
const REPORT = `# alpha report

Work done.
`

/** the fixture's board: two tasks, one of them blocked by the other */
const BOARD_TASKS = [
  { id: 'task-1', subject: 'one', text: 'one', status: 'pending', blockedBy: [], writeScopes: ['a.md'] },
  { id: 'task-2', subject: 'two', text: 'two', status: 'pending', blockedBy: ['task-1'], writeScopes: ['b.md'] },
]

const workspace = mkdtempSync(join(tmpdir(), 'swarm-graph-cli-'))
const boardDir = mkdtempSync(join(tmpdir(), 'swarm-graph-cli-board-'))
const boardFile = join(boardDir, 'board.json')
const cachedWorkspace = mkdtempSync(join(tmpdir(), 'swarm-graph-cli-cache-'))

/**
 * Write the fixture into a workspace.
 * @param {string} root - the workspace root.
 * @returns {void}
 */
function writeFixture(root) {
  mkdirSync(join(root, '.agents', 'requirements'), { recursive: true })
  mkdirSync(join(root, '.agents', 'reports'), { recursive: true })
  writeFileSync(join(root, '.agents', 'requirements', 'alpha.md'), REQUIREMENT_SET, 'utf8')
  writeFileSync(join(root, '.agents', 'reports', 'alpha-report.md'), REPORT, 'utf8')
}

writeFixture(workspace)
writeFixture(cachedWorkspace)
writeFileSync(
  boardFile,
  `${JSON.stringify({ capturedAt: '2026-12-08T00:00:00.000Z', tasks: BOARD_TASKS }, null, 2)}\n`,
  'utf8',
)

// 1 — a value-taking flag takes its value in either spelling
const spaceBoard = run(['coverage', `--root=${workspace}`, '--board', boardFile])
const equalBoard = run(['coverage', `--root=${workspace}`, `--board=${boardFile}`])

check('the space spelling of a value flag answers the operation', spaceBoard.status === 0, `exit ${spaceBoard.status}: ${spaceBoard.stderr}`)
check('the space spelling names the operation it answered', spaceBoard.answer?.op === 'coverage', JSON.stringify(spaceBoard.answer?.op))
check('the space spelling does not read the value as an operation', !spaceBoard.stderr.includes('unknown op'), spaceBoard.stderr)
check('the space spelling and the = spelling answer the same', spaceBoard.stdout === equalBoard.stdout, 'the two answers differ')
check('the space spelling reads the board file it was given', spaceBoard.answer?.inputs?.board?.present === true, JSON.stringify(spaceBoard.answer?.inputs?.board))
check('the board the space spelling read counts its tasks', spaceBoard.answer?.inputs?.board?.tasks === 2, JSON.stringify(spaceBoard.answer?.inputs?.board))
check('the board the space spelling read counts in the denominator', spaceBoard.answer?.denominator?.boardTasks === 2, JSON.stringify(spaceBoard.answer?.denominator))

// 2 — the same for the other value flag
const spaceRoot = run(['coverage', '--root', workspace])
const equalRoot = run(['coverage', `--root=${workspace}`])

check('the space spelling of --root answers the operation', spaceRoot.status === 0 && spaceRoot.answer?.op === 'coverage', `exit ${spaceRoot.status}: ${spaceRoot.stderr}`)
check('the two spellings of --root answer the same', spaceRoot.stdout === equalRoot.stdout, 'the two answers differ')

// 3 — the value never takes the operation's place
const opLast = run(['--board', boardFile, '--root', workspace, 'coverage'])
check('the operation may come after the flags', opLast.status === 0 && opLast.answer?.op === 'coverage', `exit ${opLast.status}: ${opLast.stderr}`)
check('the value of a flag does not take the operation slot', opLast.stdout === spaceBoard.stdout, 'the two answers differ')

// 4 — a value-taking flag with no value fails loudly
const noBoardValue = run(['coverage', `--root=${workspace}`, '--board'])
check('a value flag with no value exits non-zero', noBoardValue.status !== 0, `exit ${noBoardValue.status}`)
check('a value flag with no value names the flag', noBoardValue.stderr.includes('--board'), noBoardValue.stderr)
check('a value flag with no value prints the usage', noBoardValue.stderr.includes('usage:'), noBoardValue.stderr)
check('a value flag with no value prints no answer', noBoardValue.stdout.trim() === '', noBoardValue.stdout)
check('a value flag with no value is not read as an operation', !noBoardValue.stderr.includes('unknown op'), noBoardValue.stderr)
check('a value flag with no value says how to give the value', noBoardValue.stderr.includes('--board=<file>') && noBoardValue.stderr.includes('--board <file>'), noBoardValue.stderr)

const noRootValue = run(['coverage', '--root'])
check('a missing --root value exits non-zero and names the flag', noRootValue.status !== 0 && noRootValue.stderr.includes('--root'), noRootValue.stderr)

const emptyBoardValue = run(['coverage', `--root=${workspace}`, '--board='])
check('an empty value exits non-zero and names the flag', emptyBoardValue.status !== 0 && emptyBoardValue.stderr.includes('--board'), emptyBoardValue.stderr)

const flagInsteadOfValue = run(['coverage', `--root=${workspace}`, '--board', '--from-json'])
check('a flag is not taken as the value of the flag before it', flagInsteadOfValue.status !== 0 && flagInsteadOfValue.stderr.includes('--board'), flagInsteadOfValue.stderr)

// 5 — the five operations answer
for (const op of OPS) {
  const withoutBoard = run([op, `--root=${workspace}`])
  check(`the ${op} operation answers`, withoutBoard.status === 0 && withoutBoard.answer?.op === op, `exit ${withoutBoard.status}: ${withoutBoard.stderr}`)
  const withBoard = run([op, `--root=${workspace}`, '--board', boardFile])
  check(`the ${op} operation answers with a board`, withBoard.status === 0 && withBoard.answer?.op === op, `exit ${withBoard.status}: ${withBoard.stderr}`)
}

// 6 — the answer is one JSON document, and it says what it is
const plain = run(['coverage', `--root=${workspace}`])
check('the answer is one JSON document on stdout', plain.stdout.trim().startsWith('{') && plain.stdout.trim().endsWith('}'), plain.stdout.slice(0, 80))
check('the answer carries the documented envelope', ENVELOPE_KEYS.every((key) => Object.hasOwn(plain.answer ?? {}, key)), JSON.stringify(Object.keys(plain.answer ?? {})))
check('a run with no board says the board is unavailable', plain.answer?.degraded === true && String(plain.answer?.degradedReason).includes('board unavailable'), String(plain.answer?.degradedReason))
check('a run with a board is not degraded', spaceBoard.answer?.degraded === false, JSON.stringify(spaceBoard.answer?.degradedReason))

// 7 — the usage
const help = run(['--help'])
check('the usage names the five operations', OPS.every((op) => help.stderr.includes(op)), help.stderr)
check('the usage names the value flags', help.stderr.includes('--root') && help.stderr.includes('--board'), help.stderr)
check('the usage says how to give a value', help.stderr.includes('--board <file>'), help.stderr)
check('--help with an operation exits 0', run(['--help', 'coverage']).status === 0, `exit ${run(['--help', 'coverage']).status}`)
check('--help without an operation exits non-zero', help.status !== 0, `exit ${help.status}`)
const noArgs = run([])
check('no arguments exits non-zero and prints the usage', noArgs.status !== 0 && noArgs.stderr.includes('usage:'), `exit ${noArgs.status}: ${noArgs.stderr}`)

// 8 — the other failure paths
const unknownOp = run(['nonsense', `--root=${workspace}`])
check('an unknown operation exits non-zero and names it', unknownOp.status !== 0 && unknownOp.stderr.includes('unknown op: nonsense'), unknownOp.stderr)
const noCache = run(['coverage', `--root=${workspace}`, '--from-json'])
check('a missing cache exits non-zero and says where it looked', noCache.status !== 0 && noCache.stderr.includes('no cache at'), noCache.stderr)

buildGraph({ root: cachedWorkspace })
const fromCache = run(['coverage', `--root=${cachedWorkspace}`, '--from-json'])
check('a cached graph answers', fromCache.status === 0 && fromCache.answer?.op === 'coverage', `exit ${fromCache.status}: ${fromCache.stderr}`)

// 9 — what the change must leave alone
const unknownFlag = run(['coverage', `--root=${workspace}`, '--nonsense'])
check('an unknown flag is ignored and the run still answers', unknownFlag.status === 0 && unknownFlag.answer?.op === 'coverage', `exit ${unknownFlag.status}: ${unknownFlag.stderr}`)

rmSync(workspace, { recursive: true, force: true })
rmSync(boardDir, { recursive: true, force: true })
rmSync(cachedWorkspace, { recursive: true, force: true })

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
