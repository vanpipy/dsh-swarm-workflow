/**
 * Behavioural suite for tools/task-graph/build.mjs — the writer of the graph
 * cache.
 *
 * The suite drives the builder on a fixture workspace and asserts what the
 * cache writer writes and how it labels itself:
 *
 *   1. where the cache goes — `<root>/.agents/graph/corpus-graph.json`, or the
 *      path the caller names — and that the directory is created for it;
 *   2. the shape of the file: the graph the builder returned, pretty-printed,
 *      with a trailing newline;
 *   3. the labels: the schema names the graph and the module that wrote it, and
 *      a board read from the snapshot next to the cache is labelled as the
 *      cache it is, never as a live board;
 *   4. that the builder writes nothing outside the root it was given.
 *
 * The fixture is a throwaway workspace under the system temp directory, written
 * by this suite and removed afterwards. Nothing here reads the repository's own
 * .agents/ corpus, so the suite passes in a checkout that has no .agents/.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/task-graph-build.test.mjs
 * or with any Node: npm test
 */
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'
import {
  buildGraph, loadBoard, printSummary,
  BOARD_CACHE_MARKER, BOARD_REL, CACHE_REL,
} from '../tools/task-graph/build.mjs'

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

/** the fixture's board snapshot: two tasks, one blocked by the other */
const BOARD_TASKS = [
  { id: 'task-1', subject: 'one', text: 'one', status: 'pending', blockedBy: [], writeScopes: ['a.md'] },
  { id: 'task-2', subject: 'two', text: 'two', status: 'pending', blockedBy: ['task-1'], writeScopes: ['b.md'] },
]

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

/**
 * Every file under a directory, as paths relative to it.
 * @param {string} root - the directory to walk.
 * @returns {string[]} the relative paths, sorted.
 */
function listFiles(root) {
  const found = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else found.push(relative(root, full).split(sep).join('/'))
    }
  }
  walk(root)
  return found.sort()
}

/**
 * The JSON of a value with the timestamps taken out.
 *
 * Two builds of the same workspace differ in the moment they were derived; the
 * rest of the graph is the same, and that is what this compares.
 * @param {unknown} value - the value to render.
 * @returns {string} the JSON, without any timestamp.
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

const workspace = mkdtempSync(join(tmpdir(), 'swarm-graph-build-'))
const boardWorkspace = mkdtempSync(join(tmpdir(), 'swarm-graph-build-board-'))
const altWorkspace = mkdtempSync(join(tmpdir(), 'swarm-graph-build-alt-'))

writeFixture(workspace)
writeFixture(boardWorkspace)
writeFixture(altWorkspace)

// 1 — where the cache goes
const built = buildGraph({ root: workspace })
check('the builder returns the graph, the path it wrote and the root it used',
  typeof built.graph === 'object' && typeof built.out === 'string' && built.root === workspace,
  JSON.stringify({ out: built.out, root: built.root }))
check('the cache goes to .agents/graph/corpus-graph.json under the root',
  built.out === join(workspace, CACHE_REL), built.out)
check('the cache path is the one the module names',
  CACHE_REL.split(sep).join('/') === '.agents/graph/corpus-graph.json', CACHE_REL)
check('the cache file exists after the call', existsSync(built.out), built.out)
check('the builder creates the directory it writes into',
  existsSync(join(workspace, '.agents', 'graph')), join(workspace, '.agents', 'graph'))

// 2 — the shape of the file
const written = readFileSync(built.out, 'utf8')
const parsed = JSON.parse(written)
check('the cache holds the graph the builder returned',
  JSON.stringify(parsed) === JSON.stringify(built.graph),
  'the file and the returned graph differ')
check('the cache is pretty-printed', written.split('\n')[1]?.startsWith('  "') === true, written.split('\n')[1])
check('the cache ends with a newline', written.endsWith('\n'), JSON.stringify(written.slice(-3)))

// 3 — the labels
check('the schema names the graph', built.graph.schema?.name === 'swarm-corpus-task-graph', JSON.stringify(built.graph.schema?.name))
check('the schema names the module that wrote it', built.graph.schema?.generatedBy === 'tools/task-graph/derive.mjs', JSON.stringify(built.graph.schema?.generatedBy))
check('the schema says a live run replaces the snapshot',
  String(built.graph.schema?.boardSnapshot?.note ?? '').includes('live run'),
  JSON.stringify(built.graph.schema?.boardSnapshot?.note))
check('the graph records the root it was derived from', built.graph.meta?.root === workspace, JSON.stringify(built.graph.meta?.root))
check('the graph counts the artefacts it found',
  built.graph.meta?.artefacts?.present === true
    && built.graph.meta?.artefacts?.requirements === 1
    && built.graph.meta?.artefacts?.reports === 1
    && built.graph.meta?.artefacts?.decisions === 0
    && built.graph.meta?.artefacts?.workItems === 1,
  JSON.stringify(built.graph.meta?.artefacts))
check('the graph counts its nodes from the fixture',
  built.graph.counts?.nodes === 3
    && JSON.stringify(built.graph.counts?.nodesByType) === JSON.stringify({ work_item: 1, requirement: 1, report: 1 }),
  JSON.stringify(built.graph.counts))
check('the graph counts its edges from the fixture',
  built.graph.counts?.edges === 2
    && JSON.stringify(built.graph.counts?.edgesByType) === JSON.stringify({ contains: 2 }),
  JSON.stringify(built.graph.counts?.edgesByType))

// 4 — the board, read from the snapshot next to the cache
check('there is no board when there is no snapshot', loadBoard(workspace) === null, JSON.stringify(loadBoard(workspace)))
mkdirSync(join(boardWorkspace, '.agents', 'graph'), { recursive: true })
writeFileSync(
  join(boardWorkspace, '.agents', 'graph', 'board-snapshot.json'),
  `${JSON.stringify({ capturedAt: '2026-12-09T00:00:00.000Z', tasks: BOARD_TASKS }, null, 2)}\n`,
  'utf8',
)
const snapshot = loadBoard(boardWorkspace)
check('the snapshot is read as a board', snapshot !== null && Array.isArray(snapshot.tasks), JSON.stringify(snapshot))
check('the snapshot keeps its tasks', snapshot?.tasks?.length === 2, JSON.stringify(snapshot?.tasks?.length))
check('the snapshot keeps the moment it was captured', snapshot?.capturedAt === '2026-12-09T00:00:00.000Z', JSON.stringify(snapshot?.capturedAt))
check('the snapshot is labelled as the cache it is', String(snapshot?.capturedBy ?? '').includes(BOARD_CACHE_MARKER), JSON.stringify(snapshot?.capturedBy))
check('the label names the snapshot path', String(snapshot?.capturedBy ?? '').includes(BOARD_REL.split(sep).join('/')), JSON.stringify(snapshot?.capturedBy))

const withBoard = buildGraph({ root: boardWorkspace })
check('the graph says the board was available', withBoard.graph.meta?.board?.available === true, JSON.stringify(withBoard.graph.meta?.board))
check('the graph carries the board label', String(withBoard.graph.meta?.board?.capturedBy ?? '').includes(BOARD_CACHE_MARKER), JSON.stringify(withBoard.graph.meta?.board?.capturedBy))
check('the graph counts the board tasks', withBoard.graph.meta?.board?.tasks === 2, JSON.stringify(withBoard.graph.meta?.board?.tasks))
check("the board's tasks entered the graph as task nodes",
  withBoard.graph.counts?.nodesByType?.task === 2,
  JSON.stringify(withBoard.graph.counts?.nodesByType))
check("the board's blocked_by entered the graph as a depends_on edge",
  withBoard.graph.counts?.edgesByType?.depends_on === 1,
  JSON.stringify(withBoard.graph.counts?.edgesByType))
check("the board's write scopes entered the graph as file nodes and writes edges",
  withBoard.graph.counts?.nodesByType?.file === 2 && withBoard.graph.counts?.edgesByType?.writes === 2,
  JSON.stringify(withBoard.graph.counts))

// 5 — where the caller says to write it
const altOut = join(altWorkspace, 'somewhere', 'graph.json')
const alt = buildGraph({ root: altWorkspace, outJson: altOut })
check('the cache goes where the caller said', alt.out === altOut && existsSync(altOut), alt.out)
check('the default cache path is not written when another path is named',
  !existsSync(join(altWorkspace, '.agents', 'graph', 'corpus-graph.json')),
  join(altWorkspace, '.agents', 'graph', 'corpus-graph.json'))

// 6 — the summary
const lines = []
const realLog = console.log
console.log = (...args) => lines.push(args.join(' '))
printSummary(built.graph, { out: built.out, root: built.root })
console.log = realLog
check('the summary prints the counts of the graph',
  lines[0] === `corpus-graph: ${built.graph.counts.nodes} nodes, ${built.graph.counts.edges} edges`,
  JSON.stringify(lines[0]))
check('the summary prints the node breakdown',
  lines[1] === `nodes: ${JSON.stringify(built.graph.counts.nodesByType)}`, JSON.stringify(lines[1]))
check('the summary prints the edge breakdown',
  lines[2] === `edges: ${JSON.stringify(built.graph.counts.edgesByType)}`, JSON.stringify(lines[2]))
check('the summary prints the coverage of the corpus',
  String(lines[3] ?? '').startsWith('coverage: 1 requirement blocks / 1 sets;'),
  JSON.stringify(lines[3]))
check('the summary prints where the cache was written',
  lines.includes('written: .agents/graph/corpus-graph.json'),
  JSON.stringify(lines.filter((line) => line.startsWith('written:'))))

const printed = []
console.log = (...args) => printed.push(args.join(' '))
buildGraph({ root: altWorkspace, outJson: join(altWorkspace, 'other.json'), print: true })
console.log = realLog
check('the builder prints the summary when it is asked to',
  printed.some((line) => line.startsWith('corpus-graph: ')),
  JSON.stringify(printed.slice(0, 2)))

// 7 — the builder stays inside the root it was given
check('the builder wrote nothing outside the root',
  JSON.stringify(listFiles(workspace)) === JSON.stringify([
    '.agents/graph/corpus-graph.json',
    '.agents/reports/alpha-report.md',
    '.agents/requirements/alpha.md',
  ]),
  JSON.stringify(listFiles(workspace)))

// 8 — the derivation is stable
const again = buildGraph({ root: workspace })
check('two builds of the same workspace differ only in their timestamps',
  JSON.stringify(withoutTimestamps(again.graph)) === JSON.stringify(withoutTimestamps(built.graph)),
  'the two graphs differ')

rmSync(workspace, { recursive: true, force: true })
rmSync(boardWorkspace, { recursive: true, force: true })
rmSync(altWorkspace, { recursive: true, force: true })

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
