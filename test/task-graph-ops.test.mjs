/**
 * The standing contract for the five graph answers.
 *
 * What this suite holds: the five answers the graph tool gives — `runOp('coverage' |
 * 'conflicts' | 'critical_path' | 'frontier' | 'expansion')` at
 * `tools/task-graph/ops.mjs:1271`, `OP_NAMES` at `tools/task-graph/ops.mjs:28` — do
 * not move. The comparison is byte for byte, so "the answers did not move" stops
 * being a promise each round makes and becomes a fact the suite holds on every run.
 *
 * The frozen corpus is written here, from the literals below, into a throwaway
 * workspace under the system temp directory: a requirement set, a lane report and a
 * board snapshot. Nothing in this suite reads the repository's own `.agents/` corpus,
 * which moves every time a lane writes a report — so the golden cannot drift with
 * the round, and the suite passes in a checkout that has no `.agents/` at all.
 *
 * The golden file is `test/fixtures/task-graph-answers.golden.json`. The suite never
 * writes it. A missing golden is RED, never green: the suite prints the expected
 * JSON, writes that JSON to a file outside the repository, and prints the exact
 * command that copies it into place — a human decides whether the answers may
 * change.
 *
 * EXACTLY TWO NORMALISATIONS, and nothing else:
 *
 *   1. The volatile timestamps. The keys `generatedAt`, `derivedAt` and `capturedAt`
 *      are removed from the JSON, recursively, wherever they appear. Two runs over
 *      the same corpus differ in the moment they were derived; this is the
 *      normalisation `test/task-graph-build.test.mjs:110-118` already uses.
 *   2. The absolute workspace root. The corpus lives in a temp directory whose name
 *      differs on every run, so every occurrence of that root — in either separator
 *      form — is replaced by `<workspace>`. Without it the comparison would fail on
 *      the path alone and would say nothing about the answers.
 *
 * Everything else compares byte for byte.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/task-graph-ops.test.mjs
 * or with any Node: npm test
 */
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { deriveGraph } from '../tools/task-graph/derive.mjs'
import { loadBoard } from '../tools/task-graph/build.mjs'
import { runOp, OP_NAMES } from '../tools/task-graph/ops.mjs'

/** the golden: the five answers' JSON, produced by the current code from the fixture */
const GOLDEN = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'task-graph-answers.golden.json')

/**
 * Where the suite puts the expected JSON when the golden is missing.
 *
 * Never in the repository, and never at a fixed name: the file carries the digest of
 * the bytes it holds, so a stale file from an earlier run can never be copied into
 * place by mistake.
 * @param {Buffer} bytes - the expected bytes.
 * @returns {string} the path outside the repository.
 */
function expectedPathFor(bytes) {
  return join(tmpdir(), `swarm-task-graph-answers.expected-${digest(bytes).slice(0, 12)}.json`)
}

/**
 * The command that copies the expected JSON into place.
 *
 * The human runs it, not the suite: the suite never writes the golden.
 * @param {string} expected - the path the expected JSON was written to.
 * @returns {string} the command.
 */
function writeCommandFor(expected) {
  return 'node -e "const fs=require(\'node:fs\'),path=require(\'node:path\');'
    + 'const dest=path.resolve(\'test/fixtures/task-graph-answers.golden.json\');'
    + 'fs.mkdirSync(path.dirname(dest),{recursive:true});'
    + `fs.copyFileSync(process.argv[1],dest)" "${expected}"`
}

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

/* ------------------------------------------------------------------------ *
 * The frozen corpus — the literals are the source of truth, and they are
 * reviewable here. Nothing about this corpus moves with the round.
 * ------------------------------------------------------------------------ */

/** the fixture's requirement set: one work item, two requirement blocks with written ids */
const REQUIREMENT_SET = `# Alpha

## R-01 first requirement

The requirement text.

    check: a check
    source: the assignment

## R-02 second requirement

The second requirement text.

    check: another check
    source: the assignment
`

/** the fixture's lane report: it names the work item and cites one requirement */
const REPORT = `# alpha report

Work done.

covers: R-01
`

/** the fixture's board snapshot: two tasks, one blocked by the other, both writing one file */
const BOARD = {
  capturedAt: '2026-01-01T00:00:00.000Z',
  capturedBy: 'the frozen fixture',
  tasks: [
    {
      id: 'task-1',
      subject: 'the first task',
      text: 'covers: R-01',
      status: 'in_progress',
      blockedBy: [],
      writeScopes: ['alpha.md'],
    },
    {
      id: 'task-2',
      subject: 'the second task',
      text: '',
      status: 'pending',
      blockedBy: ['task-1'],
      writeScopes: ['alpha.md'],
    },
  ],
}

/**
 * Write the frozen corpus into a workspace.
 * @param {string} root - the workspace root.
 * @returns {void}
 */
function writeFixture(root) {
  mkdirSync(join(root, '.agents', 'requirements'), { recursive: true })
  mkdirSync(join(root, '.agents', 'reports'), { recursive: true })
  mkdirSync(join(root, '.agents', 'graph'), { recursive: true })
  writeFileSync(join(root, '.agents', 'requirements', 'alpha.md'), REQUIREMENT_SET, 'utf8')
  writeFileSync(join(root, '.agents', 'reports', 'alpha-report.md'), REPORT, 'utf8')
  writeFileSync(join(root, '.agents', 'graph', 'board-snapshot.json'), `${JSON.stringify(BOARD, null, 2)}\n`, 'utf8')
}

/* ------------------------------------------------------------------------ *
 * The two normalisations
 * ------------------------------------------------------------------------ */

/**
 * Normalisation 1 — the volatile timestamps.
 *
 * The keys `generatedAt`, `derivedAt` and `capturedAt` are removed wherever they
 * appear: two runs over the same corpus differ in the moment they were derived,
 * and nothing else about them differs.
 * @param {unknown} value - the value to render.
 * @returns {unknown} the value, without any timestamp key.
 */
function withoutTimestamps(value) {
  if (Array.isArray(value)) return value.map(withoutTimestamps)
  if (value === null || typeof value !== 'object') return value
  const out = {}
  for (const [key, inner] of Object.entries(value)) {
    if (key === 'generatedAt' || key === 'derivedAt' || key === 'capturedAt') continue
    out[key] = withoutTimestamps(inner)
  }
  return out
}

/**
 * Normalisation 2 — the absolute workspace root.
 *
 * Every occurrence of the workspace root is replaced by `<workspace>`, in either
 * separator form, because the workspace is a temp directory whose name differs on
 * every run.
 * @param {unknown} value - the value to render.
 * @param {string} root - the absolute workspace root.
 * @returns {unknown} the value, with the root replaced.
 */
function withoutRoot(value, root) {
  const forms = [root, root.split(sep).join('/'), root.split('/').join(sep)]
  if (typeof value === 'string') {
    return forms.reduce((text, form) => text.split(form).join('<workspace>'), value)
  }
  if (Array.isArray(value)) return value.map((inner) => withoutRoot(inner, root))
  if (value === null || typeof value !== 'object') return value
  const out = {}
  for (const [key, inner] of Object.entries(value)) {
    out[withoutRoot(key, root)] = withoutRoot(inner, root)
  }
  return out
}

/**
 * The five answers, normalised and rendered.
 * @param {string} root - the workspace root the corpus was written into.
 * @returns {{ graph: object, answers: object, bytes: Buffer }} the graph, the answers and their bytes.
 */
function answerBytes(root) {
  const board = loadBoard(root)
  const graph = deriveGraph({ root, board })
  const answers = {}
  for (const op of OP_NAMES) {
    answers[op] = withoutRoot(withoutTimestamps(runOp(op, graph, { root })), root)
  }
  const bytes = Buffer.from(`${JSON.stringify(answers, null, 2)}\n`, 'utf8')
  return { graph, answers, bytes }
}

/**
 * The byte offset of the first difference between two byte strings.
 * @param {Buffer} a - the first bytes.
 * @param {Buffer} b - the second bytes.
 * @returns {number} the offset, or -1 when the bytes are equal.
 */
function firstDifference(a, b) {
  const length = Math.min(a.length, b.length)
  for (let index = 0; index < length; index += 1) {
    if (a[index] !== b[index]) return index
  }
  return a.length === b.length ? -1 : length
}

/**
 * The digest of some bytes.
 * @param {Buffer} bytes - the bytes to digest.
 * @returns {string} the hex digest.
 */
function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

/* ------------------------------------------------------------------------ *
 * The run
 * ------------------------------------------------------------------------ */

const goldenBefore = existsSync(GOLDEN) ? readFileSync(GOLDEN) : null

const workspace = mkdtempSync(join(tmpdir(), 'swarm-task-graph-ops-'))
const otherWorkspace = mkdtempSync(join(tmpdir(), 'swarm-task-graph-ops-other-'))
writeFixture(workspace)
writeFixture(otherWorkspace)

const { graph, answers, bytes } = answerBytes(workspace)
const other = answerBytes(otherWorkspace)

// 1 — the fixture is the corpus the contract is written against
check('the fixture workspace holds the frozen corpus',
  existsSync(join(workspace, '.agents', 'requirements', 'alpha.md'))
  && existsSync(join(workspace, '.agents', 'reports', 'alpha-report.md'))
  && existsSync(join(workspace, '.agents', 'graph', 'board-snapshot.json')),
  workspace)

// 2 — the graph derives from that corpus
check('the graph derives from the frozen corpus',
  (graph.counts?.nodes ?? 0) >= 4
  && (graph.counts?.edges ?? 0) >= 2
  && graph.counts?.nodesByType?.work_item === 1
  && graph.counts?.nodesByType?.requirement === 2
  && graph.counts?.nodesByType?.report === 1,
  JSON.stringify(graph.counts))

// 3 — the board is read from the fixture's snapshot, not from nowhere
check('the board is read from the fixture snapshot',
  graph.board?.present === true && (graph.board?.tasks?.length ?? 0) === 2,
  JSON.stringify({ present: graph.board?.present, tasks: graph.board?.tasks?.length }))

// 4 — the five answers run and name themselves
check('the five answers run and name themselves',
  OP_NAMES.length === 5
  && OP_NAMES.every((op) => answers[op]?.op === op),
  JSON.stringify(OP_NAMES.map((op) => answers[op]?.op ?? null)))

// 5 — no answer is degraded
check('no answer is degraded',
  OP_NAMES.every((op) => answers[op]?.degraded === false),
  OP_NAMES.filter((op) => answers[op]?.degraded !== false).join(', '))

// 6 — the answers do not depend on where the workspace was written
check('two workspaces produce byte-identical answers',
  Buffer.compare(bytes, other.bytes) === 0,
  `first difference at byte ${firstDifference(bytes, other.bytes)}`)

// 7 — the answers name no path outside the workspace placeholder
const producedText = bytes.toString('utf8')
check('the answers name no path outside the workspace placeholder',
  !producedText.includes(tmpdir()) && !producedText.includes(workspace),
  producedText.includes(tmpdir())
    ? `the answers name ${tmpdir()}`
    : (producedText.includes(workspace) ? `the answers name ${workspace}` : ''))

// 8 — the golden is there
const goldenExists = goldenBefore !== null && goldenBefore.length > 0
check('the golden file is present and non-empty',
  goldenExists,
  goldenExists ? '' : `missing: ${GOLDEN}`)

// 9 — the golden is the five answers' JSON
let goldenAnswers = null
if (goldenExists) {
  try {
    goldenAnswers = JSON.parse(goldenBefore.toString('utf8'))
  } catch (error) {
    goldenAnswers = null
  }
}
check('the golden file holds the five answers\' JSON',
  goldenAnswers !== null && OP_NAMES.every((op) => goldenAnswers[op]?.op === op),
  goldenExists ? JSON.stringify(Object.keys(goldenAnswers ?? {})) : 'the golden was not there to read')

// 10 — byte for byte
check('the five answers\' JSON matches the golden byte for byte',
  goldenExists && goldenBefore !== null && Buffer.compare(bytes, goldenBefore) === 0,
  goldenExists
    ? `first difference at byte ${firstDifference(bytes, goldenBefore)}; produced ${bytes.length} bytes, golden ${goldenBefore.length} bytes`
    : 'the golden was not there to compare with')

// 11 — the suite did not rewrite the golden
const goldenAfter = existsSync(GOLDEN) ? readFileSync(GOLDEN) : null
check('the suite did not rewrite the golden',
  (goldenBefore === null && goldenAfter === null)
  || (goldenBefore !== null && goldenAfter !== null && Buffer.compare(goldenBefore, goldenAfter) === 0),
  goldenAfter === null ? 'the golden is gone' : `${goldenAfter.length} bytes`)

// A missing golden is red, and the human gets everything needed to decide.
if (!goldenExists) {
  const expected = expectedPathFor(bytes)
  writeFileSync(expected, bytes)
  console.log('--- the expected JSON (the golden is missing) ---')
  console.log(producedText)
  console.log('--- the expected JSON is also at ---')
  console.log(expected)
  console.log('--- the exact command that writes the golden (the suite never runs it) ---')
  console.log(writeCommandFor(expected))
}

rmSync(workspace, { recursive: true, force: true })
rmSync(otherWorkspace, { recursive: true, force: true })

console.log(`produced bytes: ${bytes.length}`)
console.log(`produced sha256: ${digest(bytes)}`)
console.log(goldenExists ? `golden sha256: ${digest(goldenBefore)}` : 'golden sha256: none (the golden is missing)')
console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
