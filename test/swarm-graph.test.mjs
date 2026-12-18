/**
 * Unit test for the derived task graph: the module in tools/task-graph/ and the
 * plugin's own swarm_graph tool.
 *
 * The graph is derived from two things that already exist — the artefacts under
 * .agents/ and the live board — so this suite drives both of them:
 *
 *   1. the module, on a fixture workspace written by this suite, so the check
 *      does not depend on a corpus that moves while the suite runs;
 *   2. the plugin's tool, against a stub host service, so every claim is about
 *      the plugin's own code: what it reads, with which authority, and what it
 *      reports when the workspace or the board is missing.
 *
 * The fixture is a throwaway directory: the suite writes it, drives the module
 * against it, and removes it afterwards. Nothing here reads the repository's
 * own .agents/ corpus, so the suite passes in a checkout that has no .agents/.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/swarm-graph.test.mjs
 * or with any Node: npm test
 */
import fs, { mkdtempSync, mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { buildSwarmTools } from '../index.js'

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

/**
 * Assert that a call throws, and that the message says what it must say.
 * @param {string} name - what the check proves.
 * @param {() => Promise<unknown>} run - the call.
 * @param {string} needle - the text the error must carry.
 * @returns {Promise<void>}
 */
async function checkThrows(name, run, needle) {
  try {
    await run()
    check(name, false, 'the call resolved instead of throwing')
  } catch (error) {
    const message = String(error?.message ?? error)
    check(name, message.includes(needle), `message was: ${message}`)
  }
}

const agent = { id: 'session-lead' }
const rootAgent = { id: 'session-root' }
const signal = new AbortController().signal

/**
 * A tool by name.
 * @param {object} tools - the built tools.
 * @param {string} name - the tool name.
 * @returns {object} the tool definition.
 */
function tool(tools, name) {
  const found = tools.find((entry) => entry.name === name)
  if (found === undefined) throw new Error(`no tool named ${name}`)
  return found
}

/**
 * A stub host.
 *
 * Only the services the graph tool reads are stubbed: the agent registry (so
 * the board authority can be resolved) and the teams service (so the board can
 * be read). The tool registry is always there — every real host has one, and
 * the graph is registered on it alone.
 * @param {object} overrides - the services the host has.
 * @returns {object} the plugin context.
 */
function hostCtx(overrides = {}) {
  const services = { ...overrides }
  return {
    agents: {
      get: (id) => (id === rootAgent.id ? rootAgent : undefined),
      list: () => [rootAgent, agent],
    },
    subagents: { rootOf: (candidate) => (candidate === agent ? rootAgent : candidate) },
    tools: { register: () => () => {} },
    get: (key) => services[key],
  }
}

/**
 * A board snapshot in the shape the module reads.
 *
 * The `text` field is the task description, and it is where the requirement
 * set path and the requirement ids live — the same shape a real board task
 * carries.
 * @param {object[]} tasks - the tasks.
 * @returns {object} the snapshot.
 */
function boardOf(tasks) {
  return {
    capturedAt: '2026-12-06T00:00:00.000Z',
    tasks,
  }
}

const FIXTURE_BOARD = boardOf([
  {
    id: 'task-1',
    subject: 'Cover F1',
    text: 'Full requirement set: .agents/requirements/fixture.md (F1).',
    status: 'in_progress',
    blockedBy: [],
    writeScopes: ['src/'],
  },
  {
    id: 'task-2',
    subject: 'Cover nothing',
    text: 'This task names no requirement.',
    status: 'pending',
    blockedBy: [],
    writeScopes: ['src/'],
  },
])

// ---------------------------------------------------------------------------
// The fixture workspace.
// ---------------------------------------------------------------------------

const workspace = mkdtempSync(join(tmpdir(), 'swarm-graph-'))
const swarmDir = join(workspace, '.agents')
mkdirSync(join(swarmDir, 'requirements'), { recursive: true })
mkdirSync(join(swarmDir, 'reports'), { recursive: true })
mkdirSync(join(swarmDir, 'decisions'), { recursive: true })

writeFileSync(
  join(swarmDir, 'requirements', 'fixture.md'),
  [
    '# Requirement set — fixture',
    '',
    'Work item: `fixture`',
    '',
    '---',
    '',
    '## F1 — The first requirement',
    '',
    'The graph must name the requirement ids it knows.',
    '',
    'check: the coverage answer names F1.',
    'source: fixture.md:12',
    '',
    '## F2 — The second requirement',
    '',
    'The graph must name the requirement ids no task covers.',
    '',
    'check: the coverage answer names F2.',
    'source: fixture.md:20',
    '',
  ].join('\n'),
  'utf8',
)

writeFileSync(
  join(swarmDir, 'reports', 'fixture-lane.md'),
  [
    '# Lane report — fixture lane',
    '',
    'Work item: `fixture`',
    '',
    '## Not covered',
    '',
    '- the second half of F2',
    '',
  ].join('\n'),
  'utf8',
)

writeFileSync(
  join(swarmDir, 'decisions', '2026-12-06-fixture.md'),
  [
    '# Decision — fixture',
    '',
    'Work item: `fixture`',
    '',
    'The fixture carries a decision so the graph has one to read.',
    '',
  ].join('\n'),
  'utf8',
)

/**
 * Every file under the fixture, with its size.
 *
 * The derivation must not write, so the fixture is compared before and after.
 * @returns {string[]} the file names, sorted.
 */
function fixtureFiles() {
  const found = []
  const walk = (dir, prefix) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(join(dir, entry.name), `${prefix}${entry.name}/`)
      else found.push(`${prefix}${entry.name}`)
    }
  }
  walk(swarmDir, '')
  return found.sort()
}

const filesBefore = fixtureFiles()

// ---------------------------------------------------------------------------
// The module.
// ---------------------------------------------------------------------------

let taskGraph = null
try {
  taskGraph = await import('../tools/task-graph/index.mjs')
  check('the graph module is importable', true)
} catch (error) {
  check('the graph module is importable', false, String(error?.message ?? error))
}

if (taskGraph !== null) {
  check('the module exports the derivation', typeof taskGraph.deriveGraph === 'function')
  check('the module exports the operations', typeof taskGraph.runOp === 'function')
  check('the module exports the root resolution', typeof taskGraph.resolveRoot === 'function')
  check(
    'the module names the five operations',
    JSON.stringify(taskGraph.OP_NAMES) === JSON.stringify(['coverage', 'conflicts', 'critical_path', 'frontier', 'expansion']),
    JSON.stringify(taskGraph.OP_NAMES),
  )

  const graph = taskGraph.deriveGraph({ root: workspace, board: FIXTURE_BOARD })
  check('the derivation returns nodes and edges', Array.isArray(graph?.nodes) && Array.isArray(graph?.edges))
  check('the derivation returns its meta', typeof graph?.meta === 'object' && graph.meta !== null)
  check('the derivation wrote nothing into the workspace', JSON.stringify(fixtureFiles()) === JSON.stringify(filesBefore), fixtureFiles().join(','))

  const again = taskGraph.deriveGraph({ root: workspace, board: FIXTURE_BOARD })
  check(
    'the same workspace and board give the same graph',
    JSON.stringify(graph.nodes) === JSON.stringify(again.nodes) && JSON.stringify(graph.edges) === JSON.stringify(again.edges),
  )

  const missing = taskGraph.deriveGraph({ root: join(workspace, 'no-such-place'), board: null })
  check('a missing workspace gives an empty graph', Array.isArray(missing?.nodes) && missing.nodes.length === 0 && missing.edges.length === 0)
  check(
    'a missing workspace says why it is empty',
    missing?.meta?.degraded === 'no workspace artefacts' && typeof missing?.meta?.degradedReason === 'string',
    JSON.stringify(missing?.meta),
  )
  check('a missing workspace still lists its degradation checks', Array.isArray(missing?.meta?.degradationChecks))

  const envelopeKeys = ['op', 'degraded', 'degradedReason', 'degradationChecks', 'vocabulary', 'inputs', 'denominator', 'result']
  for (const op of taskGraph.OP_NAMES) {
    const answer = taskGraph.runOp(op, graph, { board: FIXTURE_BOARD, root: workspace })
    const missingKeys = envelopeKeys.filter((key) => !(key in (answer ?? {})))
    check(`the ${op} answer carries the whole envelope`, missingKeys.length === 0, `missing: ${missingKeys.join(',')}`)
    check(`the ${op} answer names its op`, answer?.op === op, String(answer?.op))
    check(`the ${op} answer carries a denominator`, typeof answer?.denominator === 'object' && answer.denominator !== null)
  }

  // The five questions are answered by VALUES, not by the presence of a string
  // somewhere in the answer: every check below names the field it reads and
  // compares the value in that field. A substring search over the whole
  // answer passes when the answer merely MENTIONS the id in some other place
  // (finding F3, from the graph-lab notes that were removed with the docs tree).
  const idList = (entries) => (Array.isArray(entries) ? entries.map((entry) => entry?.id) : null)
  const taskIdList = (entries) => (Array.isArray(entries) ? entries.map((entry) => entry?.task) : null)

  const coverage = taskGraph.runOp('coverage', graph, { board: FIXTURE_BOARD, root: workspace })
  const covered = coverage?.result?.coveredByTask
  const uncovered = coverage?.result?.uncovered
  check(
    'the coverage answer names the requirement ids it found covered and left uncovered',
    JSON.stringify(idList(covered)) === JSON.stringify(['F1'])
      && JSON.stringify(covered?.[0]?.tasks) === JSON.stringify(['task-1'])
      && JSON.stringify(idList(uncovered)) === JSON.stringify(['F2']),
    `expected covered ['F1'] (by task-1) and uncovered ['F2'], got covered=${JSON.stringify(covered)} uncovered=${JSON.stringify(uncovered)}`,
  )
  check(
    'the coverage answer carries the denominator it divided by',
    coverage?.result?.coverageCounts?.denominator === 2
      && coverage?.result?.coverageCounts?.coveredByTask === 1
      && coverage?.result?.coverageCounts?.uncoveredByTask === 1
      && coverage?.result?.coverageCounts?.uncoveredByTaskAndReport === 1
      && coverage?.denominator?.requirementBlocks === 2,
    `expected coverageCounts {denominator 2, coveredByTask 1, uncoveredByTask 1, uncoveredByTaskAndReport 1}, got ${JSON.stringify(coverage?.result?.coverageCounts)}`,
  )

  const frontier = taskGraph.runOp('frontier', graph, { board: FIXTURE_BOARD, root: workspace })
  check(
    'the frontier answer names the task that is ready',
    JSON.stringify(taskIdList(frontier?.result?.readyTasks)) === JSON.stringify(['task-1', 'task-2'])
      && frontier?.result?.denominator?.readyTasks === 2,
    `expected ready tasks ['task-1','task-2'], got ${JSON.stringify(frontier?.result?.readyTasks)}`,
  )
  check(
    'the frontier answer names the requirement with no task',
    JSON.stringify(idList(frontier?.result?.requirementsWithNoTask)) === JSON.stringify(['F2'])
      && JSON.stringify(idList(frontier?.result?.requirementsWithATask)) === JSON.stringify(['F1']),
    `expected F2 with no task and F1 with one, got noTask=${JSON.stringify(frontier?.result?.requirementsWithNoTask)} withTask=${JSON.stringify(frontier?.result?.requirementsWithATask)}`,
  )
  check(
    'the frontier states the rule the board applies and counts what it found',
    /completed/i.test(String(frontier?.result?.readyMeaning ?? ''))
      && !/or absent/i.test(String(frontier?.result?.readyMeaning ?? ''))
      && frontier?.result?.denominator?.readyTasks === frontier?.result?.readyTasks?.length
      && frontier?.result?.denominator?.blockedTasks === frontier?.result?.blockedTasks?.length
      && frontier?.result?.denominator?.completedTasks === frontier?.result?.completedTasks?.length
      && frontier?.result?.denominator?.requirementsWithNoTask === frontier?.result?.requirementsWithNoTask?.length,
    `expected the denominator to match the lists it counted, got ${JSON.stringify(frontier?.result?.denominator)}`,
  )

  const conflicts = taskGraph.runOp('conflicts', graph, { board: FIXTURE_BOARD, root: workspace })
  check(
    'the conflicts answer names the shared scope and the tasks that share it',
    conflicts?.result?.scopeIntersectionCount === 1
      && JSON.stringify(conflicts?.result?.scopeIntersections?.[0]?.sharedScopes) === JSON.stringify(['src/'])
      && JSON.stringify(conflicts?.result?.scopeIntersections?.[0]?.tasks) === JSON.stringify(['task-1', 'task-2']),
    `expected one intersection over ['src/'] between task-1 and task-2, got count=${conflicts?.result?.scopeIntersectionCount} intersections=${JSON.stringify(conflicts?.result?.scopeIntersections)}`,
  )

  const critical = taskGraph.runOp('critical_path', graph, { board: FIXTURE_BOARD, root: workspace })
  check(
    'the critical path reports its source, its chain and its gate',
    typeof critical?.result?.source === 'string'
      && critical.result.source.length > 0
      && critical?.result?.cycleDetected === false
      && critical?.result?.longestChain?.lengthInNodes === 0
      && critical?.result?.longestChain?.lengthInEdges === 0
      && critical?.result?.gatingItem === null
      && critical?.result?.denominator?.boardDependencyEdges === 0,
    `expected a named source, no cycle, an empty chain (0 nodes / 0 edges) and no gate, got ${JSON.stringify(critical?.result)}`,
  )

  const expansion = taskGraph.runOp('expansion', graph, { board: FIXTURE_BOARD, root: workspace })
  check(
    'the expansion answer counts the discoveries and names them',
    expansion?.result?.denominator?.discoveredWorkNodes === 1
      && expansion?.result?.denominator?.unpromoted === 1
      && expansion?.result?.denominator?.promoted === 0
      && expansion?.result?.unpromotedDiscoveredWork?.[0]?.node === 'discovered:fixture-lane.md:5'
      && JSON.stringify(expansion?.result?.promotedDiscoveredWork) === JSON.stringify([])
      && expansion?.result?.discoveryShape?.counts?.heading === 1,
    `expected 1 discovered work node, unpromoted and named, got ${JSON.stringify(expansion?.result?.denominator)} / ${JSON.stringify(expansion?.result?.unpromotedDiscoveredWork)}`,
  )

  await checkThrows('an unknown operation is refused', async () => taskGraph.runOp('nonsense', graph, {}), 'nonsense')

  const printed = []
  const originalLog = console.log
  console.log = (...args) => { printed.push(args.map((arg) => String(arg)).join(' ')) }
  try {
    taskGraph.runOp('coverage', graph, { board: FIXTURE_BOARD, root: workspace })
  } finally {
    console.log = originalLog
  }
  check('an operation prints nothing', printed.length === 0, printed.join(' | '))

  // The resolution finds the WORKSPACE it runs in: the nearest directory that
  // holds a `.agents/`. The suite proves that against a workspace it owns, not
  // against the checkout it happens to run in — the installed copy ships no
  // `.agents/`, and a package directory is not a workspace.
  const previousCwd = process.cwd()
  let resolved
  try {
    process.chdir(join(swarmDir, 'reports'))
    resolved = taskGraph.resolveRoot(undefined)
  } finally {
    process.chdir(previousCwd)
  }
  check('the root resolution reports where it looked', Array.isArray(resolved?.tried) && resolved.tried.length > 0)
  check(
    'the root resolution finds the workspace it runs in',
    typeof resolved?.root === 'string' && resolve(resolved.root) === resolve(workspace),
    `${resolved?.root} vs ${resolve(workspace)}`,
  )
}

// ---------------------------------------------------------------------------
// Regression fixture — the audited defects (graph-defect-fixes F1, F2, F4..F8).
// A SECOND workspace, so the fixture above and every count it pins stay
// untouched. Each check below names the defect it fails on when the fix is
// reverted (the mutation proofs are recorded in the lane report).
// ---------------------------------------------------------------------------

if (taskGraph !== null) {
  const regWorkspace = mkdtempSync(join(tmpdir(), 'swarm-graph-regressions-'))
  const regSwarm = join(regWorkspace, '.agents')
  mkdirSync(join(regSwarm, 'requirements'), { recursive: true })
  mkdirSync(join(regSwarm, 'reports'), { recursive: true })
  mkdirSync(join(regSwarm, 'decisions'), { recursive: true })
  mkdirSync(join(regWorkspace, 'src'), { recursive: true })
  writeFileSync(join(regWorkspace, 'src', 'owned.mjs'), 'export const owned = true\n', 'utf8')

  writeFileSync(
    join(regSwarm, 'requirements', 'regression.md'),
    [
      '# Requirement set — regression',
      '',
      '## F1 — Dangling evidence is not evidence',
      '',
      'A dangling source pointer must not count as report evidence.',
      '',
      'check: F1 is absent from evidencedByReportIds.',
      'source: .agents/reports/regression-missing.md:1',
      '',
      '## F2 — Real evidence still counts',
      '',
      'An existing report pointer still counts as report evidence.',
      '',
      'check: F2 is present in evidencedByReportIds.',
      'source: .agents/reports/regression-lane.md:1',
      '',
    ].join('\n'),
    'utf8',
  )
  // no headed id line: the chunked fallback gives this block a positional id
  writeFileSync(
    join(regSwarm, 'requirements', 'positional.md'),
    [
      'A requirement with no written id.',
      '',
      'check: the block gets a positional id.',
      'source: regression-lane.md:1',
      '',
    ].join('\n'),
    'utf8',
  )
  writeFileSync(
    join(regSwarm, 'reports', 'regression-lane.md'),
    [
      '# Lane report — regression lane',
      '',
      'Work item: `regression`',
      '',
      'Files I own: src/owned.mjs',
      '',
      '## Not covered',
      '',
      '- follow-up: the positional block still needs a written id',
      '',
    ].join('\n'),
    'utf8',
  )
  // a SELF_REPORTS name: the graph must not ingest it, and a decision that
  // names it must not grow an informs edge into the void
  writeFileSync(
    join(regSwarm, 'reports', 'corpus-graph-findings.md'),
    '# Findings\n\nThis report is excluded from ingestion.\n',
    'utf8',
  )
  writeFileSync(
    join(regSwarm, 'decisions', '2026-12-07-regression.md'),
    [
      '# Decision — regression',
      '',
      'This decision names regression-lane.md and the regression set.',
      'It also names corpus-graph-findings.md, which the graph does not ingest.',
      '',
    ].join('\n'),
    'utf8',
  )

  const regBoard = {
    capturedAt: '2026-12-07T00:00:00.000Z',
    capturedBy: 'board snapshot cache (not a live board): .agents/graph/board-snapshot.json — captured 2026-12-07T00:00:00.000Z',
    tasks: [
      {
        id: 'task-1',
        subject: 'Own the regression lane',
        text: 'Write scope: docs/banner.md (the banner target).\nLater I edited lib/real.mjs without declaring it.',
        status: 'in_progress',
        blockedBy: [],
        writeScopes: ['src/', '.agents/reports/regression-lane.md'],
      },
      {
        id: 'task-2',
        subject: 'Share the scope',
        text: 'This task names no requirement.',
        status: 'pending',
        blockedBy: [],
        writeScopes: ['src/'],
      },
    ],
  }

  const regGraph = taskGraph.deriveGraph({ root: regWorkspace, board: regBoard })
  const regNodeIds = new Set(regGraph.nodes.map((node) => node.id))
  const regContext = { board: regBoard, root: regWorkspace }

  // F1 — a dangling evidence pointer must not count as report evidence
  const regCoverage = taskGraph.runOp('coverage', regGraph, regContext)
  const regWi = regCoverage?.result?.perWorkItem?.find((entry) => entry.workItem === 'wi:regression')
  check(
    'F1: a dangling evidence pointer is not report evidence',
    JSON.stringify(regWi?.evidencedByReportIds) === JSON.stringify(['F2'])
      && JSON.stringify(regWi?.uncoveredByTaskAndReportIds) === JSON.stringify(['F1']),
    `expected evidencedByReportIds ['F2'] and uncoveredByTaskAndReportIds ['F1'], got ${JSON.stringify(regWi)}`,
  )
  const f1Uncovered = regCoverage?.result?.uncovered?.find((entry) => entry.corpusId === 'req:regression:F1')
  check(
    'F1: the uncovered entry carries no phantom evidence',
    f1Uncovered?.evidencedByReport === false && JSON.stringify(f1Uncovered?.evidence) === JSON.stringify([]),
    JSON.stringify(f1Uncovered),
  )
  check(
    'F1: the derivation coverage agrees — the dangling pointer leaves F1 uncovered',
    regGraph.findings?.coverage?.evidencedByAReport === 2
      && (regGraph.findings?.coverage?.uncovered ?? []).some((entry) => entry.requirement === 'req:regression:F1'),
    JSON.stringify(regGraph.findings?.coverage?.perWorkItem),
  )

  // F2 — every board write scope edge targets an existing file node
  const regWrites = regGraph.edges.filter((edge) => edge.type === 'writes')
  const regMissingTargets = regWrites.filter((edge) => !regNodeIds.has(edge.to))
  check(
    'F2: every board write scope edge targets an existing file node',
    regWrites.length >= 3 && regMissingTargets.length === 0,
    `missing targets: ${regMissingTargets.map((edge) => edge.id).join(', ') || 'none'}`,
  )
  check(
    'F2: the scope file nodes exist (directory scope and report scope alike)',
    regNodeIds.has('file:src/') && regNodeIds.has('file:.agents/reports/regression-lane.md'),
    [...regNodeIds].filter((id) => id.startsWith('file:')).join(', '),
  )

  // F4 — the scope-declaration label line is not an undeclared write
  const regConflicts = taskGraph.runOp('conflicts', regGraph, regContext)
  const regUndeclaredPaths = (regConflicts?.result?.undeclaredScopeWrites ?? []).map((entry) => entry.path)
  check(
    'F4: the scope-declaration label is not an undeclared write, a real one still is',
    !regUndeclaredPaths.includes('docs/banner.md') && regUndeclaredPaths.includes('lib/real.mjs'),
    `undeclared paths: ${regUndeclaredPaths.join(', ') || 'none'}`,
  )

  // F5 — every rule the graph uses is declared in the schema
  const regDeclaredRules = new Set(regGraph.schema.rules.map((rule) => rule.id))
  const regUsedRules = new Set(
    [...regGraph.nodes.map((node) => node.derived?.rule), ...regGraph.edges.map((edge) => edge.derived?.rule)].filter(Boolean),
  )
  const regUndeclaredRules = [...regUsedRules].filter((rule) => !regDeclaredRules.has(rule))
  check(
    'F5: every rule the graph uses is declared (R-REPORT-OWNS included)',
    regUsedRules.has('R-REPORT-OWNS') && regUndeclaredRules.length === 0,
    `used but not declared: ${regUndeclaredRules.join(', ') || 'none'}; R-REPORT-OWNS used: ${regUsedRules.has('R-REPORT-OWNS')}`,
  )

  // F6 — a positional-id block carries the same named provenance, no dead ternary
  const regPositional = regGraph.nodes.find((node) => node.id === 'req:positional:#1')
  check(
    'F6: a positional-id block carries the R-REQ-BLOCK provenance',
    regPositional?.derived?.rule === 'R-REQ-BLOCK',
    JSON.stringify(regPositional?.derived),
  )

  // F7 — the decision pass uses the filtered report set and reads the directory once
  check(
    'F7: no informs edge targets a report the graph does not ingest',
    !regGraph.edges.some((edge) => edge.type === 'informs' && edge.to === 'report:corpus-graph-findings'),
    regGraph.edges.filter((edge) => edge.type === 'informs').map((edge) => edge.id).join(', '),
  )
  const regReportsDir = resolve(join(regSwarm, 'reports'))
  let regReportDirReads = 0
  const originalReaddirSync = fs.readdirSync
  fs.readdirSync = (...args) => {
    if (resolve(String(args[0])) === regReportsDir) regReportDirReads += 1
    return originalReaddirSync(...args)
  }
  try {
    taskGraph.deriveGraph({ root: regWorkspace, board: regBoard })
  } finally {
    fs.readdirSync = originalReaddirSync
  }
  check('F7: the derivation reads the report directory once', regReportDirReads === 1, `reads: ${regReportDirReads}`)

  // F8 — a cache-backed board is never called a live board in an answer string
  check(
    'F8: conflicts names the cache, not a live board',
    (regConflicts?.result?.scopeIntersections ?? []).length > 0
      && regConflicts.result.scopeIntersections.every((entry) => /cache/.test(entry.source) && !/live board/.test(entry.source))
      && (regConflicts?.result?.undeclaredScopeWrites ?? []).every((entry) => /cache/.test(entry.source) && !/live board/.test(entry.source)),
    JSON.stringify((regConflicts?.result?.scopeIntersections ?? []).map((entry) => entry.source)),
  )
  const regFrontier = taskGraph.runOp('frontier', regGraph, regContext)
  const regFrontierEntries = [
    ...(regFrontier?.result?.readyTasks ?? []),
    ...(regFrontier?.result?.blockedTasks ?? []),
    ...(regFrontier?.result?.completedTasks ?? []),
  ]
  check(
    'F8: frontier names the cache, not a live board',
    regFrontierEntries.length > 0
      && regFrontierEntries.every((entry) => /cache/.test(entry.source) && !/live board/.test(entry.source)),
    JSON.stringify(regFrontierEntries.map((entry) => entry.source)),
  )

  rmSync(regWorkspace, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// Utility regressions — graph-utility-fixes U1, U2, U3, and the U4 wording gap.
// A THIRD workspace, so the fixtures above and every count they pin stay
// untouched. Each check names the behaviour it fails on when the fix is absent
// (the red run is recorded in the lane report).
// ---------------------------------------------------------------------------

if (taskGraph !== null) {
  const utilWorkspace = mkdtempSync(join(tmpdir(), 'swarm-graph-utility-'))
  const utilSwarm = join(utilWorkspace, '.agents')
  mkdirSync(join(utilSwarm, 'requirements'), { recursive: true })
  mkdirSync(join(utilSwarm, 'reports'), { recursive: true })
  mkdirSync(join(utilSwarm, 'decisions'), { recursive: true })

  writeFileSync(
    join(utilSwarm, 'requirements', 'utility.md'),
    [
      '# Requirement set — utility',
      '',
      '## C1 — Covered by a board task',
      '',
      'A board task names this id.',
      '',
      'check: C1 is task-covered.',
      'source: the assignment',
      '',
      '## C2 — Evidenced by an existing report only',
      '',
      'No task names this id; an existing report is its evidence.',
      '',
      'check: C2 is report-evidenced.',
      'source: .agents/reports/utility-lane.md:1',
      '',
      '## C3 — Covered by neither',
      '',
      'No task and no report evidence.',
      '',
      'check: C3 is genuinely uncovered.',
      'source: the assignment',
      '',
      '## C4 — Named paths that no longer exist',
      '',
      'The source field names deleted paths.',
      '',
      'check: the deleted paths are flagged dangling.',
      'source: docs/host-adaptation.md:1, runtime-note.md:2 and .agents/reports/utility-missing.md:1',
      '',
    ].join('\n'),
    'utf8',
  )
  writeFileSync(
    join(utilSwarm, 'reports', 'utility-lane.md'),
    [
      '# Lane report — utility lane',
      '',
      'Work item: `utility`',
      '',
      'Produced by task-99, which the board does not contain.',
      '',
      '- follow-up: the utility bed still needs a written id',
      '',
    ].join('\n'),
    'utf8',
  )
  writeFileSync(
    join(utilSwarm, 'decisions', '2026-12-08-utility.md'),
    [
      '# Decision — utility',
      '',
      'Work item: `utility`',
      '',
      'This decision names utility-lane.md.',
      '',
      '- The branch `004-graph-task-capability` stays unpushed until the user says otherwise.',
      "- Fixing the pinned defects (KD-01…KD-06) remains the user's call on timing.",
      '- The running host serves the old code, and it needs a restart to load the new one.',
      '- The graph-lab proof bed went with `docs/`.',
      '',
    ].join('\n'),
    'utf8',
  )

  const utilBoard = {
    capturedAt: '2026-12-08T00:00:00.000Z',
    capturedBy: 'board snapshot cache (not a live board): .agents/graph/board-snapshot.json — captured 2026-12-08T00:00:00.000Z',
    tasks: [
      {
        id: 'task-1',
        subject: 'Cover C1',
        text: 'Full requirement set: .agents/requirements/utility.md (C1).',
        status: 'in_progress',
        blockedBy: [],
        writeScopes: ['src/'],
      },
    ],
  }

  const utilGraph = taskGraph.deriveGraph({ root: utilWorkspace, board: utilBoard })
  const utilContext = { board: utilBoard, root: utilWorkspace }
  const utilCoverage = taskGraph.runOp('coverage', utilGraph, utilContext)
  const utilWi = utilCoverage?.result?.perWorkItem?.find((entry) => entry.workItem === 'wi:utility')

  // U1 — three labelled numbers that reconcile with the denominator
  const headline = utilCoverage?.result?.coverageHeadline
  check(
    'U1: the coverage answer surfaces three labelled numbers reconciling with the denominator',
    headline?.taskCovered === 1
      && headline?.reportEvidenced === 1
      && headline?.genuinelyUncovered === 2
      && headline?.denominator === 4
      && headline.taskCovered + headline.reportEvidenced + headline.genuinelyUncovered === headline.denominator
      && typeof headline?.notions?.taskCovered === 'string' && headline.notions.taskCovered.length > 0
      && typeof headline?.notions?.reportEvidenced === 'string' && headline.notions.reportEvidenced.length > 0
      && typeof headline?.notions?.genuinelyUncovered === 'string' && headline.notions.genuinelyUncovered.length > 0,
    `expected {taskCovered 1, reportEvidenced 1, genuinelyUncovered 2, denominator 4} with three notion labels, got ${JSON.stringify(headline)}`,
  )
  // U1 — the covered array's notion is the board's own tasks, never historical credit
  check(
    'U1: the per-work-item covered array states its notion — board tasks only, never historical',
    JSON.stringify(utilWi?.coveredByTaskIds) === JSON.stringify(['C1'])
      && typeof utilWi?.coveredByTaskIdsNotion === 'string'
      && /historical/i.test(utilWi.coveredByTaskIdsNotion)
      && !/live board/i.test(utilWi.coveredByTaskIdsNotion)
      && utilGraph.nodes.some((node) => node.type === 'historical_task' && node.props.boardId === 'task-99')
      && utilGraph.edges.filter((edge) => edge.type === 'satisfies')
        .every((edge) => utilGraph.nodes.find((node) => node.id === edge.to)?.type === 'task'),
    `expected coveredByTaskIds ['C1'] with a notion label excluding historical credit, got ${JSON.stringify(utilWi)}`,
  )

  // U2 — every named source path is resolved against the repo root
  const namedPaths = utilGraph.findings?.danglingPointers?.namedPaths ?? []
  const namedPathStrings = namedPaths.map((entry) => entry.path)
  check(
    'U2: deleted docs/ and runtime-note.md paths named in a source: field are flagged dangling',
    namedPathStrings.includes('docs/host-adaptation.md')
      && namedPathStrings.includes('runtime-note.md')
      && namedPaths.every((entry) => entry.requirement && entry.source && entry.line),
    `expected docs/host-adaptation.md and runtime-note.md among namedPaths, got ${JSON.stringify(namedPaths)}`,
  )
  check(
    'U2: an existing named path is not flagged',
    !namedPathStrings.includes('.agents/reports/utility-lane.md'),
    namedPathStrings.join(', '),
  )
  check(
    'U2 x F1: a dangling report pointer is flagged AND excluded from report evidence',
    (utilGraph.findings?.danglingPointers?.reportPointers ?? []).some((entry) => entry.pointer === 'report:utility-missing')
      && JSON.stringify(utilWi?.uncoveredByTaskAndReportIds) === JSON.stringify(['C3', 'C4']),
    `expected utility-missing flagged and uncoveredByTaskAndReportIds ['C3','C4'], got ${JSON.stringify(utilWi?.uncoveredByTaskAndReportIds)}`,
  )

  // U3 — the standing decision and its open lines are published in an answer
  const utilExpansion = taskGraph.runOp('expansion', utilGraph, utilContext)
  const standing = utilExpansion?.result?.standingDecisions ?? []
  const utilDecision = standing.find((entry) => entry.path === '.agents/decisions/2026-12-08-utility.md')
  const openTexts = (utilDecision?.openDecisionLines ?? []).map((entry) => entry.text).join('\n')
  check(
    'U3: the expansion answer publishes the standing decision and its open-decision lines',
    standing.length === 1
      && /stays unpushed/.test(openTexts)
      && /user's call/.test(openTexts)
      && /needs a restart/.test(openTexts)
      && /proof bed went with/.test(openTexts),
    `expected one standing decision with the four open phrasings, got ${JSON.stringify(standing)}`,
  )
  const utilSerialized = JSON.stringify(utilExpansion)
  check(
    'U3: the four standing facts are reachable in the serialized answer',
    /004-graph-task-capability/.test(utilSerialized)
      && /unpushed/.test(utilSerialized)
      && /KD-01/.test(utilSerialized)
      && /KD-06/.test(utilSerialized)
      && /needs a restart/.test(utilSerialized)
      && /graph-lab proof bed went with/.test(utilSerialized),
    'a standing fact is missing from the serialized expansion answer',
  )
  check(
    'U3: decision markers do not inflate the report-only discovery bucket',
    utilExpansion?.result?.denominator?.discoveredWorkNodes === 1,
    `expected 1 discovered work node (the report follow-up only), got ${utilExpansion?.result?.denominator?.discoveredWorkNodes}`,
  )

  // U4 — no answer string calls the cache-backed board a live board (the F8 gap)
  const utilAnswers = taskGraph.OP_NAMES.map((op) => JSON.stringify(taskGraph.runOp(op, utilGraph, utilContext)))
  const liveBoardHits = utilAnswers.flatMap((text) => [...text.replaceAll('not a live board', '').matchAll(/live board/g)])
  check(
    'U4: no answer string calls the cache-backed board a live board, ghost wording included',
    liveBoardHits.length === 0
      && (utilExpansion?.result?.ghostTasks ?? []).length > 0
      && /cache/.test(utilExpansion.result.ghostTasks[0].derived),
    `expected zero 'live board' hits outside the negated cache marker and a cache-named ghost wording, got ${liveBoardHits.length} hits, ghost derived: ${JSON.stringify(utilExpansion?.result?.ghostTasks?.[0]?.derived)}`,
  )

  rmSync(utilWorkspace, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// Redesign regressions — graph-redesign-impl I1–I4 (the adopted U5 A+C / U6 B+A
// packages). FOURTH and FIFTH workspaces, so every fixture above and every count
// it pins stays untouched. Each check names the behaviour it fails on when the
// implementation is absent (the red run is recorded in the lane report).
// ---------------------------------------------------------------------------

if (taskGraph !== null) {
  // -- I1/I2/I3 discovery fixture: one node per partition class --------------
  const rdWorkspace = mkdtempSync(join(tmpdir(), 'swarm-graph-redesign-'))
  const rdSwarm = join(rdWorkspace, '.agents')
  mkdirSync(join(rdSwarm, 'requirements'), { recursive: true })
  mkdirSync(join(rdSwarm, 'reports'), { recursive: true })
  writeFileSync(
    join(rdSwarm, 'requirements', 'redesign.md'),
    [
      '# Requirement set — redesign',
      '',
      '## R1 — A requirement with no evidence',
      '',
      'The block exists so the work item has one requirement.',
      '',
      'check: the block is counted.',
      'source: the assignment',
      '',
    ].join('\n'),
    'utf8',
  )
  // line numbers matter: the actionable list item is line 17, and the I2
  // round-trip token must name exactly that line.
  writeFileSync(
    join(rdSwarm, 'reports', 'redesign-lane.md'),
    [
      '# Lane report — redesign lane',
      '',
      'Work item: `redesign`',
      '',
      '## Not covered',
      '',
      '**follow-up**',
      '',
      '| R-C3 — craft cross-references resolve | met | recommend a re-check |',
      '',
      '**Named sub-items NOT covered (each with its reason):**',
      '',
      'Lane: skill-lane — Round: E2 follow-up on finding',
      '',
      'The behaviours the plugin ships still hold; no follow-up is needed here.',
      '',
      '- follow-up: the redesign bed still needs a written id',
      '',
    ].join('\n'),
    'utf8',
  )
  const rdBoard0 = boardOf([])
  const rdGraph = taskGraph.deriveGraph({ root: rdWorkspace, board: rdBoard0 })
  const rdContext0 = { board: rdBoard0, root: rdWorkspace }
  const rdExpansion = taskGraph.runOp('expansion', rdGraph, rdContext0)
  const rdPartition = rdExpansion?.result?.discoveryPartition
  const rdClasses = ['heading', 'bare-marker', 'table-row', 'meta-label', 'report-header', 'prose-mention', 'actionable']
  check(
    'I1: the discovery partition reconciles with the raw denominator on a mixed fixture',
    rdClasses.every((cls) => rdPartition?.counts?.[cls] === 1)
      && rdExpansion?.result?.denominator?.discoveredWorkNodes === 7
      && rdExpansion?.result?.denominator?.actionableDiscoveredWork === 1
      && rdExpansion?.result?.denominator?.boilerplateDiscoveredWork === 6
      && rdClasses.reduce((sum, cls) => sum + (rdPartition?.counts?.[cls] ?? 0), 0) === 7
      && rdPartition?.reconciliation === 'actionable + excluded = discoveredWorkNodes'
      && typeof rdPartition?.notion === 'string' && /structural/i.test(rdPartition.notion)
      && rdClasses.filter((cls) => cls !== 'actionable')
        .every((cls) => Array.isArray(rdPartition?.examples?.[cls]) && rdPartition.examples[cls].length === 1)
      && (rdExpansion?.result?.unpromotedDiscoveredWork ?? []).length === 7
      && rdExpansion.result.unpromotedDiscoveredWork.every((entry) => rdClasses.includes(entry.partitionClass)),
    `expected one node per class reconciling to 7, got ${JSON.stringify(rdPartition?.counts)} / ${JSON.stringify(rdExpansion?.result?.denominator)}`,
  )
  check(
    'I1: the headline counts the actionable line, not the raw markers',
    rdExpansion?.result?.actionableDiscoveredWork?.length === 1
      && rdExpansion.result.actionableDiscoveredWork[0]?.node === 'discovered:redesign-lane.md:17'
      && /1 content-bearing follow-up lines of 7 markers/.test(String(rdExpansion?.result?.headline ?? ''))
      && /structural class only/.test(String(rdExpansion?.result?.headline ?? '')),
    `expected the headline to count the line-17 list item, got headline=${JSON.stringify(rdExpansion?.result?.headline)} actionable=${JSON.stringify(rdExpansion?.result?.actionableDiscoveredWork)}`,
  )

  // -- I2: the emitted token round-trips through a board task ----------------
  const rdToken = rdExpansion?.result?.actionableDiscoveredWork?.[0]?.promotionToken
  const rdPromoBoard = boardOf([
    {
      id: 'task-9',
      subject: 'Promote the discovery',
      text: `Promotes the follow-up. discovers: ${rdToken}`,
      status: 'pending',
      blockedBy: [],
      writeScopes: [],
    },
  ])
  const rdPromoGraph = taskGraph.deriveGraph({ root: rdWorkspace, board: rdPromoBoard })
  const rdPromoExpansion = taskGraph.runOp('expansion', rdPromoGraph, { board: rdPromoBoard, root: rdWorkspace })
  check(
    'I2: the emitted promotionToken round-trips through a board task to a promoted_to edge',
    rdToken === 'discovered:redesign-lane.md:17'
      && rdPromoExpansion?.result?.denominator?.promoted === 1
      && rdPromoExpansion?.result?.denominator?.promotionsByToken === 1
      && rdPromoExpansion?.result?.promotedDiscoveredWork?.[0]?.promotionRoute === 'discovers-token'
      && rdPromoExpansion?.result?.promotedDiscoveredWork?.[0]?.node === 'discovered:redesign-lane.md:17'
      && rdPromoGraph.edges.some((edge) => edge.type === 'promoted_to'
        && edge.from === 'discovered:redesign-lane.md:17' && edge.to === 'task:task-9'),
    `expected token discovered:redesign-lane.md:17 to promote via discovers-token, got token=${JSON.stringify(rdToken)} denominator=${JSON.stringify(rdPromoExpansion?.result?.denominator)}`,
  )

  // -- I3: the board-dependency absence finding in BOTH answers --------------
  const rdCritical0 = taskGraph.runOp('critical_path', rdGraph, rdContext0)
  const rdFrontier0 = taskGraph.runOp('frontier', rdGraph, rdContext0)
  const rdFindingCp = rdCritical0?.result?.boardDependencyFinding
  const rdFindingFr = rdFrontier0?.result?.boardDependencyFinding
  const rdRemedyOk = (finding) => /set_dependencies/.test(String(finding?.remedy ?? ''))
    && /blocked_by/.test(String(finding?.remedy ?? ''))
    && /expected_revision/.test(String(finding?.remedy ?? ''))
    && /self-blocks/.test(String(finding?.remedy ?? ''))
    && /nonexistent blockers/.test(String(finding?.remedy ?? ''))
    && /cycles/.test(String(finding?.remedy ?? ''))
  check(
    'I3: a 0-edge board publishes the absence finding in both answers with the remedy named',
    rdFindingCp?.present === false && rdFindingFr?.present === false
      && rdFindingCp?.blockedByEdges === 0 && rdFindingFr?.blockedByEdges === 0
      && rdFindingCp?.boardTasks === 0 && rdFindingFr?.boardTasks === 0
      && typeof rdFindingCp?.boardSource === 'string' && !/live board/.test(rdFindingCp.boardSource)
      && typeof rdFindingFr?.boardSource === 'string' && !/live board/.test(rdFindingFr.boardSource)
      && typeof rdFindingCp?.consequence === 'string' && rdFindingCp.consequence.length > 0
      && rdRemedyOk(rdFindingCp) && rdRemedyOk(rdFindingFr),
    `expected present:false with the set_dependencies remedy in both answers, got cp=${JSON.stringify(rdFindingCp)} frontier=${JSON.stringify(rdFindingFr)}`,
  )
  const rdEdgeBoard = boardOf([
    { id: 'task-1', subject: 'The blocker', text: 'This task names no requirement.', status: 'completed', blockedBy: [], writeScopes: [] },
    { id: 'task-2', subject: 'The blocked', text: 'This task names no requirement.', status: 'pending', blockedBy: ['task-1'], writeScopes: [] },
  ])
  const rdEdgeGraph = taskGraph.deriveGraph({ root: rdWorkspace, board: rdEdgeBoard })
  const rdEdgeContext = { board: rdEdgeBoard, root: rdWorkspace }
  const rdEdgeCp = taskGraph.runOp('critical_path', rdEdgeGraph, rdEdgeContext)
  const rdEdgeFr = taskGraph.runOp('frontier', rdEdgeGraph, rdEdgeContext)
  check(
    'I3: a board with one blocked_by edge publishes present:true in both answers',
    rdEdgeCp?.result?.boardDependencyFinding?.present === true
      && rdEdgeCp?.result?.boardDependencyFinding?.blockedByEdges === 1
      && rdEdgeFr?.result?.boardDependencyFinding?.present === true
      && rdEdgeFr?.result?.boardDependencyFinding?.blockedByEdges === 1
      && rdEdgeCp?.result?.source === 'board blocked_by',
    `expected present:true with 1 edge in both answers, got cp=${JSON.stringify(rdEdgeCp?.result?.boardDependencyFinding)} frontier=${JSON.stringify(rdEdgeFr?.result?.boardDependencyFinding)}`,
  )

  // -- I4 boundary: an empty wi DAG keeps the pins and adds honest fields ----
  check(
    'I4: an empty wi DAG publishes empty states, a null firstActionable and the finding',
    Array.isArray(rdCritical0?.result?.nodeStates) && rdCritical0.result.nodeStates.length === 0
      && Array.isArray(rdCritical0?.result?.actionableOrder) && rdCritical0.result.actionableOrder.length === 0
      && rdCritical0?.result?.firstActionable === null
      && typeof rdCritical0?.result?.firstActionableNote === 'string'
      && rdCritical0?.result?.openChain === null
      && rdCritical0?.result?.corpusDependencyFinding !== null
      && typeof rdCritical0?.result?.dependencySemantics === 'string'
      && /dependent/.test(rdCritical0.result.dependencySemantics)
      && /reverse/.test(rdCritical0.result.dependencySemantics),
    `expected honest empty-DAG fields, got ${JSON.stringify({ nodeStates: rdCritical0?.result?.nodeStates, firstActionable: rdCritical0?.result?.firstActionable, openChain: rdCritical0?.result?.openChain })}`,
  )
  rmSync(rdWorkspace, { recursive: true, force: true })

  // -- I4 gate semantics: a wi DAG fixture with a closed gate ----------------
  const pathWorkspace = mkdtempSync(join(tmpdir(), 'swarm-graph-redesign-path-'))
  const pathSwarm = join(pathWorkspace, '.agents')
  mkdirSync(join(pathSwarm, 'requirements'), { recursive: true })
  mkdirSync(join(pathSwarm, 'reports'), { recursive: true })
  const pathReq = (name, blocks) => writeFileSync(
    join(pathSwarm, 'requirements', name),
    [`# Requirement set — ${name.replace(/\.md$/, '')}`, '', ...blocks, ''].join('\n'),
    'utf8',
  )
  const pathBlock = (id, source) => [
    `## ${id} — a block`,
    '',
    'The block body.',
    '',
    `check: ${id} is counted.`,
    `source: ${source}`,
    '',
  ]
  pathReq('gate.md', [...pathBlock('G1', '.agents/reports/gate-lane.md:1'), ...pathBlock('G2', '.agents/reports/gate-lane.md:1')])
  pathReq('dependent.md', pathBlock('D1', '.agents/requirements/gate.md:1'))
  pathReq('unknown-a.md', pathBlock('U1', 'the assignment'))
  pathReq('unknown-b.md', pathBlock('U2', '.agents/requirements/unknown-a.md:1'))
  pathReq('disconnected.md', pathBlock('K1', 'the assignment'))
  writeFileSync(
    join(pathSwarm, 'reports', 'gate-lane.md'),
    '# Lane report — gate lane\n\nWork item: `gate`\n\nEvidence for the gate blocks.\n',
    'utf8',
  )
  const pathTask = (id, set, reqId) => ({
    id,
    subject: `Cover ${reqId}`,
    text: `Full requirement set: .agents/requirements/${set} (${reqId}).`,
    status: 'pending',
    blockedBy: [],
    writeScopes: [],
  })
  const pathBoardDep = boardOf([pathTask('task-dep', 'dependent.md', 'D1'), pathTask('task-disc', 'disconnected.md', 'K1')])
  const pathBoardGate = boardOf([pathTask('task-gate', 'gate.md', 'G1'), pathTask('task-dep', 'dependent.md', 'D1'), pathTask('task-disc', 'disconnected.md', 'K1')])
  const pathBoardNone = boardOf([pathTask('task-disc', 'disconnected.md', 'K1')])
  const pathCritical = (board) => {
    const graph = taskGraph.deriveGraph({ root: pathWorkspace, board })
    return taskGraph.runOp('critical_path', graph, { board, root: pathWorkspace })
  }
  const cpDep = pathCritical(pathBoardDep)
  const gateState = (cpDep?.result?.nodeStates ?? []).find((entry) => entry.node === 'wi:gate')
  const depState = (cpDep?.result?.nodeStates ?? []).find((entry) => entry.node === 'wi:dependent')
  check(
    'I4: a closed gate with an open dependent makes the dependent firstActionable, not the gate',
    cpDep?.result?.gatingItem?.node === 'wi:gate'
      && cpDep?.result?.gatingItem?.openness === 'closed'
      && gateState?.requirementBlocks === 2 && gateState?.evidencedBlocks === 2
      && JSON.stringify(gateState?.liveTaskLinks) === JSON.stringify([])
      && gateState?.openness === 'closed' && typeof gateState?.notion === 'string'
      && depState?.openness === 'open'
      && JSON.stringify(depState?.liveTaskLinks) === JSON.stringify([{ task: 'task-dep', status: 'pending' }])
      && cpDep?.result?.firstActionable?.node === 'wi:dependent'
      && cpDep.result.firstActionable.node !== cpDep.result.gatingItem.node
      && JSON.stringify((cpDep?.result?.actionableOrder ?? []).map((entry) => entry.node)) === JSON.stringify(['wi:gate', 'wi:unknown-a', 'wi:dependent', 'wi:unknown-b']),
    `expected closed gate wi:gate and firstActionable wi:dependent, got gate=${JSON.stringify(gateState)} first=${JSON.stringify(cpDep?.result?.firstActionable)} order=${JSON.stringify(cpDep?.result?.actionableOrder)}`,
  )
  const cpGate = pathCritical(pathBoardGate)
  check(
    'I4: an open gate is itself the firstActionable',
    cpGate?.result?.gatingItem?.node === 'wi:gate'
      && cpGate?.result?.gatingItem?.openness === 'open'
      && cpGate?.result?.firstActionable?.node === 'wi:gate'
      && cpGate?.result?.firstActionable?.node === cpGate?.result?.gatingItem?.node,
    `expected firstActionable === gatingItem === wi:gate, got gate=${JSON.stringify(cpGate?.result?.gatingItem)} first=${JSON.stringify(cpGate?.result?.firstActionable)}`,
  )
  const cpNone = pathCritical(pathBoardNone)
  const cpNoneStates = cpNone?.result?.nodeStates ?? []
  const cpNoneFinding = cpNone?.result?.corpusDependencyFinding
  const disconnectedEntry = (cpNoneFinding?.disconnectedOpenWorkItems ?? []).find((entry) => entry.node === 'wi:disconnected')
  check(
    'I4: an all-closed/unknown DAG gives null firstActionable and names the disconnected open item',
    cpNone?.result?.firstActionable === null
      && /conservative|unknown is NOT actionable/i.test(String(cpNone?.result?.firstActionableNote ?? ''))
      && cpNoneStates.find((entry) => entry.node === 'wi:gate')?.openness === 'closed'
      && cpNoneStates.find((entry) => entry.node === 'wi:dependent')?.openness === 'unknown'
      && cpNoneStates.find((entry) => entry.node === 'wi:unknown-a')?.openness === 'unknown'
      && cpNoneStates.find((entry) => entry.node === 'wi:unknown-b')?.openness === 'unknown'
      && cpNoneFinding != null
      && disconnectedEntry?.openness === 'open'
      && JSON.stringify(disconnectedEntry?.liveTaskLinks) === JSON.stringify([{ task: 'task-disc', status: 'pending' }])
      && cpNone?.result?.openChain != null
      && !(cpNone.result.openChain.path ?? []).includes('wi:gate'),
    `expected null firstActionable with the finding naming wi:disconnected and an openChain without the closed gate, got first=${JSON.stringify(cpNone?.result?.firstActionable)} finding=${JSON.stringify(cpNoneFinding)} openChain=${JSON.stringify(cpNone?.result?.openChain)}`,
  )
  rmSync(pathWorkspace, { recursive: true, force: true })

  // -- I4 cycle: a cyclic DAG degrades to the rejection note, never an order -
  const cycleWorkspace = mkdtempSync(join(tmpdir(), 'swarm-graph-redesign-cycle-'))
  const cycleSwarm = join(cycleWorkspace, '.agents')
  mkdirSync(join(cycleSwarm, 'requirements'), { recursive: true })
  writeFileSync(
    join(cycleSwarm, 'requirements', 'cycle-a.md'),
    ['# Requirement set — cycle-a', '', ...pathBlock('A1', '.agents/requirements/cycle-b.md:1'), ''].join('\n'),
    'utf8',
  )
  writeFileSync(
    join(cycleSwarm, 'requirements', 'cycle-b.md'),
    ['# Requirement set — cycle-b', '', ...pathBlock('B1', '.agents/requirements/cycle-a.md:1'), ''].join('\n'),
    'utf8',
  )
  const cycleBoard = boardOf([])
  const cycleGraph = taskGraph.deriveGraph({ root: cycleWorkspace, board: cycleBoard })
  const cpCycle = taskGraph.runOp('critical_path', cycleGraph, { board: cycleBoard, root: cycleWorkspace })
  check(
    'I4: a cyclic wi DAG keeps the rejection note and publishes no fake actionable order',
    cpCycle?.result?.cycleDetected === true
      && cpCycle?.result?.actionableOrder === null
      && cpCycle?.result?.firstActionable === null
      && /rejected rather than sorted/.test(String(cpCycle?.result?.note ?? ''))
      && /cycle|rejected/i.test(String(cpCycle?.result?.firstActionableNote ?? '')),
    `expected cycleDetected with a null order and the rejection note, got ${JSON.stringify({ cycleDetected: cpCycle?.result?.cycleDetected, actionableOrder: cpCycle?.result?.actionableOrder, note: cpCycle?.result?.note })}`,
  )
  rmSync(cycleWorkspace, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// The tool.
// ---------------------------------------------------------------------------

{
  const reads = []
  const writes = []
  // A real board task carries its description in `description`; the module
  // reads the description, so the stub hands the board's own shape over. With
  // the module's own shape (`text`) the tool would read a board whose tasks
  // describe nothing, and the answers would look empty for the wrong reason.
  const BOARD_TASKS = FIXTURE_BOARD.tasks.map((entry) => ({
    id: entry.id,
    subject: entry.subject,
    description: entry.text,
    status: entry.status,
    blockedBy: entry.blockedBy,
    writeScopes: entry.writeScopes,
  }))
  const teams = {
    isEnabled: () => true,
    listTasks: (caller) => {
      reads.push(caller)
      return BOARD_TASKS
    },
    getTask: (caller, id) => BOARD_TASKS.find((entry) => entry.id === id),
    updateTask: async (caller, request) => {
      writes.push({ caller, request })
      throw new Error('the graph tool never writes')
    },
  }
  const tools = buildSwarmTools(hostCtx({ agentTeams: teams }))
  const graphTool = tool(tools, 'swarm_graph')

  check('the graph tool is built when the host has the board', tools.some((entry) => entry.name === 'swarm_graph'))
  check(
    'the graph tool asks for one of the five operations',
    JSON.stringify(graphTool.parameters.properties.op.enum) === JSON.stringify(['coverage', 'conflicts', 'critical_path', 'frontier', 'expansion']),
    JSON.stringify(graphTool.parameters.properties.op.enum),
  )
  check('the graph tool needs no argument but the operation', JSON.stringify(graphTool.parameters.required) === JSON.stringify(['op']))

  const answer = await graphTool.execute({ op: 'coverage', root: workspace }, { agent, signal })
  check('the graph tool answers the coverage question', answer.op === 'coverage' && typeof answer.result === 'object')
  check('the graph tool reports no degradation on a complete answer', answer.degraded === false, answer.degradedReason)
  check(
    'the graph tool names the ids it found',
    Array.isArray(answer?.result?.coveredByTask)
      && answer.result.coveredByTask.length === 1
      && answer.result.coveredByTask[0]?.id === 'F1'
      && JSON.stringify(answer?.result?.coveredByTask?.[0]?.tasks) === JSON.stringify(['task-1']),
    `expected one covered requirement 'F1' covered by 'task-1', got ${JSON.stringify(answer?.result?.coveredByTask)}`,
  )
  check('the graph tool read the board as the calling member', reads[0] === agent)
  check('the graph tool did not write to the board', writes.length === 0, `writes: ${writes.length}`)
  check('the graph tool says who the board was read under', answer.relayed === false && answer.authority === agent.id, `${answer.relayed} / ${answer.authority}`)
  // The authority model the board tool publishes is the same one the graph
  // reads the board under. On a host that keeps a membership per agent, a
  // lane outside the team reads it through an ancestor the team service
  // recognises, and the answer says which one.
  const worker = { id: 'session-worker' }
  const memberTeams = {
    ...teams,
    tryMembership: (candidate) => (candidate === agent ? { role: 'lead' } : undefined),
  }
  const memberTools = buildSwarmTools(hostCtx({ agentTeams: memberTeams }))
  const relayAnswer = await tool(memberTools, 'swarm_graph').execute({ op: 'coverage', root: workspace }, { agent: worker, parent: agent, signal })
  check('the graph says the board was read through an ancestor', relayAnswer.relayed === true && relayAnswer.authority === agent.id, `${relayAnswer.relayed} / ${relayAnswer.authority}`)
  // On a host that carries Team as a selection on the tree root, every member
  // of that tree is a member of the team, and each reads the board as itself.
  const treeAnswer = await graphTool.execute({ op: 'coverage', root: workspace }, { agent: worker, parent: agent, signal })
  check('the graph reads the tree board as the calling member', treeAnswer.relayed === false && treeAnswer.authority === worker.id, `${treeAnswer.relayed} / ${treeAnswer.authority}`)
  check('the graph tool names the keys its result carries', Array.isArray(answer.resultKeys) && answer.resultKeys.length > 0, JSON.stringify(answer.resultKeys))
  check(
    'the graph tool declares every key it answers with',
    JSON.stringify(Object.keys(graphTool.output.schema.properties).sort()) === JSON.stringify(Object.keys(answer).sort()),
    `${Object.keys(graphTool.output.schema.properties).sort().join(',')} vs ${Object.keys(answer).sort().join(',')}`,
  )
  check(
    'the graph tool declares its degradation checks as a check list',
    graphTool.output.schema.properties.degradationChecks.items.required.includes('check')
    && graphTool.output.schema.properties.degradationChecks.items.required.includes('ok')
    && graphTool.output.schema.properties.degradationChecks.items.required.includes('detail'),
    JSON.stringify(graphTool.output.schema.properties.degradationChecks.items.required),
  )

  const rendered = graphTool.output.render({}, answer)
  check('the graph tool renders its answer as text', rendered[0]?.type === 'text' && rendered[0].text.includes('swarm_graph coverage'), rendered[0]?.text)

  const readsBeforeSecond = reads.length
  const second = await graphTool.execute({ op: 'coverage', root: workspace }, { agent, signal })
  check('the graph tool reads the board on every call', reads.length === readsBeforeSecond + 1, `reads: ${reads.length}`)
  check('the graph tool answers the same question the same way', JSON.stringify(answer.result) === JSON.stringify(second.result))

  const missingRoot = await graphTool.execute({ op: 'coverage', root: join(workspace, 'no-such-place') }, { agent, signal })
  check('the graph tool degrades when the workspace is missing', missingRoot.degraded === true && missingRoot.degradedReason.includes('no workspace artefacts'), missingRoot.degradedReason)
  check('the graph tool still answers when the workspace is missing', typeof missingRoot.result === 'object')
  check('the graph tool lists what it could not check', Array.isArray(missingRoot.degradationChecks) && missingRoot.degradationChecks.length > 0)
  // F3 — the plugin merges its degradation checks by name instead of appending
  // duplicates of the checks the envelope already carries (audit N1).
  const missingRootNames = missingRoot.degradationChecks.map((entry) => entry.check)
  check(
    'F3: a missing workspace lists each degradation check once',
    new Set(missingRootNames).size === missingRootNames.length,
    missingRootNames.join(','),
  )

  // The graph derives itself from the workspace's own artefacts, so it is
  // registered on the tool registry alone. A host without the teams service
  // still gets it: the board's absence is something the answer reports, not
  // something the tool can be prevented from.
  const noTeams = buildSwarmTools(hostCtx())
  const noTeamsHasGraph = noTeams.some((entry) => entry.name === 'swarm_graph')
  check('a host without the board service still builds the graph tool', noTeamsHasGraph === true, noTeams.map((entry) => entry.name).join(','))

  const noBoardAnswer = noTeamsHasGraph
    ? await tool(noTeams, 'swarm_graph').execute({ op: 'coverage', root: workspace }, { agent, signal })
    : null
  check('the graph answers on a host without the board service', typeof noBoardAnswer?.result === 'object')
  check('the graph says the board is unavailable on such a host', noBoardAnswer?.degraded === true && String(noBoardAnswer?.degradedReason).includes('board unavailable'), noBoardAnswer?.degradedReason)
  check('the graph names no authority when there is no board to read under', noBoardAnswer?.authority === '', noBoardAnswer?.authority)

  // F3 — both facts failing at once: each check name once, each fact stated once
  const bothMissing = noTeamsHasGraph
    ? await tool(noTeams, 'swarm_graph').execute({ op: 'coverage', root: join(workspace, 'no-such-place') }, { agent, signal })
    : null
  const bothNames = (bothMissing?.degradationChecks ?? []).map((entry) => entry.check)
  check(
    'F3: with no workspace and no board each check name appears once',
    bothMissing?.degraded === true && bothNames.length === 2 && new Set(bothNames).size === bothNames.length,
    bothNames.join(','),
  )
  const bothReason = String(bothMissing?.degradedReason ?? '')
  const bothClauses = bothReason.split('; ')
  check(
    'F3: the degraded reason states each fact once',
    new Set(bothClauses).size === bothClauses.length
      && (bothReason.match(/no workspace artefacts/g) ?? []).length === 1
      && (bothReason.match(/board unavailable/g) ?? []).length === 1,
    bothReason,
  )

  const withoutBoard = buildSwarmTools(hostCtx({ agentTeams: { ...teams, listTasks: () => { throw new Error('the board is unavailable') } } }))
  const boardDown = await tool(withoutBoard, 'swarm_graph').execute({ op: 'coverage', root: workspace }, { agent, signal })
  check('the graph tool degrades when the board cannot be read', boardDown.degraded === true && boardDown.degradedReason.includes('board unavailable'), boardDown.degradedReason)
  check('the graph tool still answers when the board cannot be read', typeof boardDown.result === 'object')

  await checkThrows('the graph tool refuses an unknown operation',
    () => graphTool.execute({ op: 'nonsense', root: workspace }, { agent, signal }), 'nonsense')
}

rmSync(workspace, { recursive: true, force: true })

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
