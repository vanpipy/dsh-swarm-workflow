/**
 * Unit test for the derived task graph: the module in tools/task-graph/ and the
 * plugin's own swarm_graph tool.
 *
 * The graph is derived from two things that already exist — the artefacts under
 * .swarm/ and the live board — so this suite drives both of them:
 *
 *   1. the module, on a fixture workspace written by this suite, so the check
 *      does not depend on a corpus that moves while the suite runs;
 *   2. the plugin's tool, against a stub host service, so every claim is about
 *      the plugin's own code: what it reads, with which authority, and what it
 *      reports when the workspace or the board is missing.
 *
 * The fixture is a throwaway directory: the suite writes it, drives the module
 * against it, and removes it afterwards. Nothing here reads the repository's
 * own .swarm/ corpus, so the suite passes in a checkout that has no .swarm/.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/swarm-graph.test.mjs
 * or with any Node: npm test
 */
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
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
      roots: () => [rootAgent],
      get: (id) => (id === rootAgent.id ? rootAgent : undefined),
      list: () => [rootAgent, agent],
      isOwnedBy: (childId, owner) => childId === agent.id && owner?.id === rootAgent.id,
    },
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
    text: 'Full requirement set: .swarm/requirements/fixture.md (F1).',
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
const swarmDir = join(workspace, '.swarm')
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

  const resolved = taskGraph.resolveRoot(undefined)
  check('the root resolution reports where it looked', Array.isArray(resolved?.tried) && resolved.tried.length > 0)
  const here = resolve(fileURLToPath(new URL('..', import.meta.url)))
  check('the root resolution finds the workspace it runs in', typeof resolved?.root === 'string' && resolve(resolved.root) === here, `${resolved?.root} vs ${here}`)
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
    tryMembership: (candidate) => (candidate === agent ? { role: 'lead' } : undefined),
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
  // reads the board under: a lane outside the team reads it through an
  // ancestor the team service recognises, and the answer says which one.
  const worker = { id: 'session-worker' }
  const relayAnswer = await graphTool.execute({ op: 'coverage', root: workspace }, { agent: worker, parent: agent, signal })
  check('the graph says the board was read through an ancestor', relayAnswer.relayed === true && relayAnswer.authority === agent.id, `${relayAnswer.relayed} / ${relayAnswer.authority}`)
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
