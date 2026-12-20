/**
 * Unit test for the host-backed swarm tools of the @sages/swarm-workflow bundle.
 *
 * It drives the three tools against stub host services, so every claim in this
 * file is about the plugin's own code: what it calls, with which authority,
 * and what it reports when a host lacks a service or a session lacks a right.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/swarm-tools.test.mjs
 * or with any Node: npm test
 */
import {
  buildSwarmToolDefinitions,
  buildSwarmTools,
  SWARM_TOOL_NAMES,
  SWARM_TOOL_SERVICES,
} from '../index.js'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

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

// The host records the creator of a Session in that Session's header, so the
// lineage the host exposes is the header: session-worker was created by
// session-lead, and session-lead by session-root.
const agent = { id: 'session-lead', session: { header: { parentSession: 'session-root' } } }
const worker = { id: 'session-worker', session: { header: { parentSession: 'session-lead', origin: 'subagent' } } }
const root = { id: 'session-root', session: { header: {} } }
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
 * The agent registry answers with the live agents and the agent of one id, the
 * way the host's own registry does.
 * @param {object} overrides - the services the host has.
 * @returns {object} the plugin context.
 */
function hostCtx(overrides = {}) {
  return {
    agents: {
      list: () => [root, agent, worker],
      get: (id) => [root, agent, worker].find((entry) => entry.id === id),
    },
    // Every real host has a tool registry; the graph is registered on it
    // alone, so it does not need any of the three services below.
    tools: { register: () => () => {} },
    ...overrides,
  }
}

// --- the shape of the tools -------------------------------------------------

const worktreesService = {
  create: async () => ({ path: 'D:/worktrees/lane', branch: 'swarm/lane', baseCommit: 'abc123', repositoryRoot: 'D:/repo' }),
}
const teamsService = {
  tryMembership: (candidate) => (candidate === agent ? { role: 'lead' } : undefined),
  listTasks: () => [],
  getTask: () => { throw new Error('no task') },
  updateTask: async () => { throw new Error('no update') },
}
const subagentsService = {
  listChildren: async () => [],
  sendMessage: async () => 'message-1',
  interrupt: () => {},
}
// The host's LSP seam. The plugin registers its compiler provider on it, and
// the host's own `lsp` tool asks it. No tool of this plugin depends on the
// seam, so the counts below do not move when the seam is there or not.
const lspService = {
  registerProvider: () => () => {},
  query: async () => ({ kind: 'locations', locations: [], resolvedWorkspaceUri: '' }),
}

const fullTools = buildSwarmTools(hostCtx({
  worktrees: worktreesService,
  agentTeams: teamsService,
  subagents: subagentsService,
  lsp: lspService,
}))
check('six tools are built', fullTools.length === 6, `got ${fullTools.length}`)
check('the tool names are the declared ones',
  JSON.stringify(fullTools.map((entry) => entry.name)) === JSON.stringify(SWARM_TOOL_NAMES),
  JSON.stringify(fullTools.map((entry) => entry.name)))
for (const definition of fullTools) {
  check(`${definition.name} carries a description`, typeof definition.description === 'string' && definition.description.length > 0)
  check(`${definition.name} carries a parameter schema`, definition.parameters?.type === 'object')
  check(`${definition.name} carries an output schema`, definition.output?.schema?.type === 'object')
  check(`${definition.name} can render its result`, typeof definition.output?.render === 'function')
  check(`${definition.name} can execute`, typeof definition.execute === 'function')
}

// A tool is registered only when the host has the service behind it, so the
// prompt never advertises a primitive this host can only fail at. The graph is
// the exception: it derives itself from the workspace's own artefacts and reads
// the board only as a bonus, so it waits for the tool registry alone and a host
// without the teams service still gets it. The review queue is the second
// exception: it reads the workspace's own artefacts too, so it waits for the
// tool registry alone as well. The skill catalog reads the workspace's own
// files for the same reason.
check('a host without the worktrees service builds five tools',
  buildSwarmTools(hostCtx({ agentTeams: teamsService, subagents: subagentsService, lsp: lspService })).length === 5)
check('a host without the teams service still builds the graph tool',
  buildSwarmTools(hostCtx({ worktrees: worktreesService, subagents: subagentsService, lsp: lspService })).length === 5)
check('a host without the subagents service builds five tools',
  buildSwarmTools(hostCtx({ worktrees: worktreesService, agentTeams: teamsService, lsp: lspService })).length === 5)
check('a host without any of the three services still builds the graph tool',
  buildSwarmTools(hostCtx()).length === 3)
check('the graph tool, the review queue and the skill catalog are the ones that survive a host with no service at all',
  buildSwarmTools(hostCtx()).map((entry) => entry.name).join(',') === 'swarm_graph,swarm_review,swarm_skills',
  buildSwarmTools(hostCtx()).map((entry) => entry.name).join(','))
check('the plugin builds no LSP tool of its own, on a host that has the seam or not',
  buildSwarmTools(hostCtx({ worktrees: worktreesService, agentTeams: teamsService, subagents: subagentsService, lsp: lspService }))
    .every((entry) => !entry.name.toLowerCase().includes('lsp'))
  && buildSwarmTools(hostCtx({ worktrees: worktreesService, agentTeams: teamsService, subagents: subagentsService }))
    .every((entry) => !entry.name.toLowerCase().includes('lsp')),
  buildSwarmTools(hostCtx({ worktrees: worktreesService, agentTeams: teamsService, subagents: subagentsService, lsp: lspService }))
    .map((entry) => entry.name).join(','))

// --- swarm_worktree ---------------------------------------------------------

{
  const calls = []
  const ctx = hostCtx({
    worktrees: {
      create: async (calling, request, cancel) => {
        calls.push({ calling, request, cancel })
        return { path: 'D:/worktrees/lane', branch: 'swarm/lane', baseCommit: 'abc123', repositoryRoot: 'D:/repo' }
      },
    },
    agentTeams: teamsService,
    subagents: subagentsService,
  })
  const tools = buildSwarmTools(ctx)
  const result = await tool(tools, 'swarm_worktree').execute({ name: 'swarm/lane', from: 'HEAD~2' }, { agent, signal })
  check('swarm_worktree returns the host worktree', result.path === 'D:/worktrees/lane' && result.branch === 'swarm/lane' && result.baseCommit === 'abc123' && result.repositoryRoot === 'D:/repo', JSON.stringify(result))
  check('swarm_worktree attributes the worktree to the calling agent', calls[0]?.calling === agent)
  check('swarm_worktree passes the name and the revision', calls[0]?.request?.name === 'swarm/lane' && calls[0]?.request?.from === 'HEAD~2', JSON.stringify(calls[0]?.request))
  check('swarm_worktree forwards the cancellation signal', calls[0]?.cancel === signal)

  await tool(tools, 'swarm_worktree').execute({}, { agent, signal })
  check('swarm_worktree omits an absent name and revision', Object.keys(calls[1].request).length === 0, JSON.stringify(calls[1].request))

  const rendered = tool(tools, 'swarm_worktree').output.render({}, result)
  check('swarm_worktree renders its result as text', rendered[0]?.type === 'text' && rendered[0].text.includes('D:/worktrees/lane'))
  check('swarm_worktree states the working-directory side effect', rendered[0].text.includes('your working directory is now D:/worktrees/lane'))

  await checkThrows('swarm_worktree refuses a call without an agent',
    () => tool(tools, 'swarm_worktree').execute({}, { signal }), 'no agent')

  const failing = buildSwarmTools(hostCtx({
    worktrees: { create: async () => { throw new Error('branch exists') } },
    agentTeams: teamsService,
    subagents: subagentsService,
  }))
  await checkThrows('swarm_worktree reports the host reason',
    () => tool(failing, 'swarm_worktree').execute({}, { agent, signal }), 'swarm_worktree could not create the worktree: branch exists')
}

// --- swarm_task -------------------------------------------------------------

{
  const task = {
    id: 'task-1',
    revision: 3,
    subject: 'R3 review',
    description: 'Review the change.',
    status: 'pending',
    blockedBy: [],
    writeScopes: ['src/'],
    ownerName: undefined,
    ready: true,
    writeScopeWarnings: ['src/ overlaps task-2'],
  }
  const updates = []
  const reads = []
  const memberTeams = {
    tryMembership: (candidate) => (candidate === agent ? { role: 'lead' } : undefined),
    listTasks: (caller) => {
      reads.push(caller)
      return [task]
    },
    getTask: (caller, id) => {
      reads.push(caller)
      if (id !== task.id) throw new Error(`no task ${id}`)
      return task
    },
    updateTask: async (caller, request) => {
      updates.push({ caller, request })
      return { ...task, ...request, revision: task.revision + 1, status: request.action === 'complete' ? 'completed' : 'in_progress', ownerName: 'lead' }
    },
  }
  const tools = buildSwarmTools(hostCtx({ agentTeams: memberTeams }))

  const listed = await tool(tools, 'swarm_task').execute({ action: 'list' }, { agent, signal })
  check('swarm_task lists the board', listed.tasks.length === 1 && listed.tasks[0].id === 'task-1')
  check('swarm_task reads the board as the calling member', reads[0] === agent)
  check('swarm_task reports a direct read as not relayed', listed.relayed === false)
  check('swarm_task discloses the acting session', listed.actor === agent.id, String(listed.actor))
  check('swarm_task discloses the acting authority', listed.authority === agent.id && listed.authorityRole === 'lead', `${listed.authority} ${listed.authorityRole}`)

  const got = await tool(tools, 'swarm_task').execute({ action: 'get', task_id: 'task-1' }, { agent, signal })
  check('swarm_task gets one task', got.task.id === 'task-1' && got.task.subject === 'R3 review')
  const renderedTask = tool(tools, 'swarm_task').output.render({}, got)
  check('swarm_task renders the write scope warnings', renderedTask[0].text.includes('write scope warnings: src/ overlaps task-2'))

  const claimed = await tool(tools, 'swarm_task').execute({ action: 'claim', task_id: 'task-1', expected_revision: 3 }, { agent, signal })
  check('swarm_task claims a task with the compare-and-set', updates[0]?.request?.action === 'claim' && updates[0]?.request?.expectedRevision === 3 && updates[0]?.request?.taskId === 'task-1', JSON.stringify(updates[0]?.request))
  check('swarm_task authorizes a move with the calling member', updates[0]?.caller === agent)
  check('swarm_task returns the new revision', claimed.task.revision === 4)

  await checkThrows('swarm_task refuses a move without a revision',
    () => tool(tools, 'swarm_task').execute({ action: 'claim', task_id: 'task-1' }, { agent, signal }), 'expected_revision')
  await checkThrows('swarm_task refuses a move without a task id',
    () => tool(tools, 'swarm_task').execute({ action: 'complete', expected_revision: 3 }, { agent, signal }), 'task_id')
  await checkThrows('swarm_task refuses to delete a task',
    () => tool(tools, 'swarm_task').execute({ action: 'delete', task_id: 'task-1', expected_revision: 3 }, { agent, signal }), 'refuses to delete')

  // The list filters and pages exactly as the host's own board tool does, so
  // the two surfaces read the same board the same way.
  const board = [
    { id: 'task-a', revision: 1, subject: 'A pending task', description: '', status: 'pending', blockedBy: [], writeScopes: [], ownerName: 'lead', ready: true, writeScopeWarnings: [] },
    { id: 'task-b', revision: 1, subject: 'A blocked task', description: '', status: 'in_progress', blockedBy: ['task-a'], writeScopes: [], ownerName: 'worker', ready: false, writeScopeWarnings: [] },
    { id: 'task-c', revision: 1, subject: 'A done task', description: '', status: 'completed', blockedBy: [], writeScopes: [], ownerName: undefined, ready: true, writeScopeWarnings: [] },
  ]
  const filterTools = buildSwarmTools(hostCtx({
    agentTeams: {
      tryMembership: (candidate) => (candidate === agent ? { role: 'lead' } : undefined),
      listTasks: () => board,
      getTask: (caller, id) => board.find((entry) => entry.id === id),
      updateTask: async () => { throw new Error('the list never writes') },
    },
  }))
  const boardTool = tool(filterTools, 'swarm_task')
  const pending = await boardTool.execute({ action: 'list', status: 'pending' }, { agent, signal })
  check('swarm_task filters the board by status', pending.tasks.length === 1 && pending.tasks[0].id === 'task-a', JSON.stringify(pending.tasks.map((entry) => entry.id)))
  const owned = await boardTool.execute({ action: 'list', owner: 'worker' }, { agent, signal })
  check('swarm_task filters the board by owner', owned.tasks.length === 1 && owned.tasks[0].id === 'task-b', JSON.stringify(owned.tasks.map((entry) => entry.id)))
  const unowned = await boardTool.execute({ action: 'list', owner: 'unowned' }, { agent, signal })
  check('swarm_task filters the board for the tasks nobody owns', unowned.tasks.length === 1 && unowned.tasks[0].id === 'task-c', JSON.stringify(unowned.tasks.map((entry) => entry.id)))
  const notReady = await boardTool.execute({ action: 'list', ready: false }, { agent, signal })
  check('swarm_task filters the board by readiness', notReady.tasks.length === 1 && notReady.tasks[0].id === 'task-b', JSON.stringify(notReady.tasks.map((entry) => entry.id)))
  const page = await boardTool.execute({ action: 'list', limit: 2 }, { agent, signal })
  check('swarm_task pages the board', page.tasks.length === 2 && page.tasks[0].id === 'task-a' && page.tasks[1].id === 'task-b', JSON.stringify(page.tasks.map((entry) => entry.id)))
  check('swarm_task says where the next page starts', page.nextCursor === 2, String(page.nextCursor))
  const lastPage = await boardTool.execute({ action: 'list', limit: 2, cursor: 2 }, { agent, signal })
  check('swarm_task reads the page it is asked for', lastPage.tasks.length === 1 && lastPage.tasks[0].id === 'task-c', JSON.stringify(lastPage.tasks.map((entry) => entry.id)))
  check('swarm_task stops paging when the board is exhausted', lastPage.nextCursor === undefined, String(lastPage.nextCursor))
  const renderedPage = boardTool.output.render({}, page)
  check('swarm_task renders where the next page starts', renderedPage[0].text.includes('nextCursor=2'), renderedPage[0].text)
  const ownerNames = await boardTool.execute({ action: 'list' }, { agent, signal })
  check('swarm_task publishes the owner under the host name too', ownerNames.tasks.find((entry) => entry.id === 'task-b')?.ownerName === 'worker' && ownerNames.tasks.find((entry) => entry.id === 'task-b')?.owner === 'worker', JSON.stringify(ownerNames.tasks.find((entry) => entry.id === 'task-b')))
  await checkThrows('swarm_task refuses a limit out of range',
    () => boardTool.execute({ action: 'list', limit: 0 }, { agent, signal }), 'limit')
  await checkThrows('swarm_task refuses a negative cursor',
    () => boardTool.execute({ action: 'list', cursor: -1 }, { agent, signal }), 'cursor')

  // The relay is only allowed through an ancestor of the CALLER that the TEAM
  // SERVICE recognises as a member: an arbitrary root would act with a
  // credential the service never granted it, which is the privilege-
  // escalation path an audit must not open.
  const outsiderTeams = {
    ...memberTeams,
    tryMembership: (candidate) => (candidate === agent ? { role: 'lead' } : undefined),
    listTasks: (caller) => {
      reads.push(caller)
      return [task]
    },
    getTask: (caller, id) => {
      reads.push(caller)
      return task
    },
  }
  const outsiderTools = buildSwarmTools(hostCtx({ agentTeams: outsiderTeams }))
  const relayed = await tool(outsiderTools, 'swarm_task').execute({ action: 'list' }, { agent: worker, parent: agent, signal })
  check('a session outside the team reads the board through its own ancestor', relayed.relayed === true && reads[reads.length - 1] === agent, `reads: ${reads.length}`)
  check('a relayed read discloses the acting session', relayed.actor === worker.id, String(relayed.actor))
  check('a relayed read discloses the authority it acted through', relayed.authority === agent.id && relayed.authorityRole === 'lead', `${relayed.authority} ${relayed.authorityRole}`)
  const renderedRelay = tool(outsiderTools, 'swarm_task').output.render({}, relayed)
  check('a relayed read says who acted', renderedRelay[0].text.includes(`acted as ${agent.id}`) && renderedRelay[0].text.includes(worker.id))
  // The host does not always fill `parent` in for a delegated worker, so the
  // lineage walk starts at the CALLER: a worker whose tool context carries no
  // parent is still entitled to the read its own owner allows, and must not be
  // refused for a field the host left empty.
  const noParentRelay = await tool(outsiderTools, 'swarm_task').execute({ action: 'list' }, { agent: worker, signal })
  check('a delegated worker with no parent in its context still reads through its own owner',
    noParentRelay.relayed === true && reads[reads.length - 1] === agent && noParentRelay.authority === agent.id,
    `reads: ${reads.length} authority: ${noParentRelay.authority}`)
  await checkThrows('a session outside the team cannot move the board',
    () => tool(outsiderTools, 'swarm_task').execute({ action: 'claim', task_id: 'task-1', expected_revision: 3 }, { agent: worker, parent: agent, signal }), 'not a team member')

  const noMemberTeams = {
    ...outsiderTeams,
    tryMembership: () => undefined,
  }
  const noMemberTools = buildSwarmTools(hostCtx({ agentTeams: noMemberTeams }))
  await checkThrows('a read is refused when no ancestor is a recognised team member',
    () => tool(noMemberTools, 'swarm_task').execute({ action: 'list' }, { agent: worker, parent: agent, signal }), 'recognised as one')

  // The dependency edge has a native home on the board: the host's
  // set_dependencies. The plugin forwards the blocker list under the field the
  // SERVICE reads, so the edge lands on the board instead of in prose, and the
  // move keeps the same compare-and-set and the same authority rule as every
  // other move.
  const dependencyUpdates = []
  const dependencyTeams = {
    ...memberTeams,
    updateTask: async (caller, request) => {
      dependencyUpdates.push({ caller, request })
      const moved = { ...task, revision: task.revision + 1, ownerName: 'lead' }
      if (request.action === 'set_dependencies') moved.blockedBy = request.blockedBy
      return moved
    },
  }
  const dependencyTools = buildSwarmTools(hostCtx({ agentTeams: dependencyTeams }))
  const dependencySchema = tool(dependencyTools, 'swarm_task').parameters
  check('the board tool offers the dependency action', dependencySchema.properties.action.enum.includes('set_dependencies'), JSON.stringify(dependencySchema.properties.action.enum))
  check('the board tool takes the blocker list', dependencySchema.properties.blocked_by?.type === 'array', JSON.stringify(Object.keys(dependencySchema.properties)))
  const depended = await tool(dependencyTools, 'swarm_task').execute({ action: 'set_dependencies', task_id: 'task-1', expected_revision: 3, blocked_by: ['task-2', 'task-3'] }, { agent, signal })
  check('swarm_task writes the dependency edge under the field the service reads',
    dependencyUpdates[0]?.request?.blockedBy?.join(',') === 'task-2,task-3' && dependencyUpdates[0]?.request?.action === 'set_dependencies', JSON.stringify(dependencyUpdates[0]?.request))
  check('swarm_task keeps the compare-and-set on a dependency move',
    dependencyUpdates[0]?.request?.expectedRevision === 3 && dependencyUpdates[0]?.request?.taskId === 'task-1', JSON.stringify(dependencyUpdates[0]?.request))
  check('swarm_task reports the blockers it set', depended.task.blockedBy.length === 2 && depended.task.blockedBy[0] === 'task-2', JSON.stringify(depended.task.blockedBy))
  const renderedDependency = tool(dependencyTools, 'swarm_task').output.render({}, depended)
  check('swarm_task renders the blockers it set', renderedDependency[0].text.includes('blocked by: task-2, task-3'), renderedDependency[0].text)
  await checkThrows('swarm_task refuses to set dependencies without a blocker list',
    () => tool(dependencyTools, 'swarm_task').execute({ action: 'set_dependencies', task_id: 'task-1', expected_revision: 3 }, { agent, signal }), 'blocked_by')
  await checkThrows('swarm_task refuses a blocker that is not a task id',
    () => tool(dependencyTools, 'swarm_task').execute({ action: 'set_dependencies', task_id: 'task-1', expected_revision: 3, blocked_by: [''] }, { agent, signal }), 'blocked_by')
  await checkThrows('a session outside the team cannot set a dependency',
    () => tool(outsiderTools, 'swarm_task').execute({ action: 'set_dependencies', task_id: 'task-1', expected_revision: 3, blocked_by: ['task-2'] }, { agent: worker, parent: agent, signal }), 'not a team member')

  const refusingTeams = {
    ...memberTeams,
    updateTask: async () => { throw new Error('team task "task-1" is part of a dependency cycle') },
  }
  const refusingTools = buildSwarmTools(hostCtx({ agentTeams: refusingTeams }))
  await checkThrows('swarm_task surfaces the board\'s own refusal',
    () => tool(refusingTools, 'swarm_task').execute({ action: 'set_dependencies', task_id: 'task-1', expected_revision: 3, blocked_by: ['task-2'] }, { agent, signal }), 'dependency cycle')

  const noTeams = buildSwarmTools(hostCtx())
  check('a host without the teams service has no board tool', noTeams.some((entry) => entry.name === 'swarm_task') === false, JSON.stringify(noTeams.map((entry) => entry.name)))
}

// --- the lossless-JSON rule --------------------------------------------------
//
// The host snapshots a tool result before it hands it on, and it rejects the
// WHOLE result when the snapshot is not lossless JSON: an undefined property
// value is dropped by JSON.stringify, so the snapshot comes back undefined and
// the host fails the call with "value is not lossless JSON". The task view the
// host publishes leaves ownerName undefined for a task nobody owns, so a board
// that holds one unowned task used to break swarm_task outright.

/**
 * Every path in a value that carries an undefined.
 * @param {unknown} value - the value to walk.
 * @param {string} [path] - the path walked so far.
 * @returns {string[]} the paths that carry an undefined value.
 */
function undefinedPaths(value, path = 'result') {
  if (value === undefined) return [path]
  if (Array.isArray(value)) return value.flatMap((entry, index) => undefinedPaths(entry, `${path}[${index}]`))
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, entry]) => undefinedPaths(entry, `${path}.${key}`))
  }
  return []
}

{
  // The host's task view for a task nobody owns: every field but ownerName is
  // filled, and ownerName is undefined.
  const unowned = {
    id: 'task-9',
    revision: 1,
    subject: 'A task nobody owns',
    description: 'The host leaves ownerName undefined for it.',
    status: 'pending',
    blockedBy: [],
    writeScopes: [],
    ownerName: undefined,
    ready: true,
    writeScopeWarnings: [],
  }
  const unownedTeams = {
    tryMembership: (candidate) => (candidate === agent ? { role: 'lead' } : undefined),
    listTasks: () => [unowned],
    getTask: (caller, id) => {
      if (id !== unowned.id) throw new Error(`no task ${id}`)
      return unowned
    },
    updateTask: async () => { throw new Error('no update') },
  }
  const tools = buildSwarmTools(hostCtx({ agentTeams: unownedTeams }))
  const boardTool = tool(tools, 'swarm_task')

  const listed = await boardTool.execute({ action: 'list' }, { agent, signal })
  check('an unowned task is listed', listed.tasks.length === 1 && listed.tasks[0].id === 'task-9', JSON.stringify(listed.tasks))
  check('an unowned task carries no undefined value', undefinedPaths(listed).length === 0, undefinedPaths(listed).join(', '))
  check('an unowned task is projected with an empty owner', listed.tasks[0].owner === '', JSON.stringify(listed.tasks[0].owner))

  // A result that survives a JSON round trip is one the host can snapshot:
  // JSON.stringify drops an undefined property, so a lost key is exactly the
  // defect this block is about.
  const roundTripped = JSON.parse(JSON.stringify(listed))
  check('the board result survives a JSON round trip without losing a key',
    Object.keys(roundTripped).join(',') === Object.keys(listed).join(',') &&
    Object.keys(roundTripped.tasks[0]).join(',') === Object.keys(listed.tasks[0]).join(',') &&
    JSON.stringify(roundTripped) === JSON.stringify(listed),
    `${Object.keys(roundTripped.tasks[0]).join(',')} vs ${Object.keys(listed.tasks[0]).join(',')}`)
  const declaredTaskKeys = Object.keys(boardTool.output.schema.properties.task.properties).sort().join(',')
  const projectedTaskKeys = Object.keys(listed.tasks[0]).sort().join(',')
  check('the projected task carries exactly the keys the output schema declares',
    declaredTaskKeys === projectedTaskKeys, `${projectedTaskKeys} vs ${declaredTaskKeys}`)

  const rendered = boardTool.output.render({}, listed)
  check('an unowned task is rendered as unowned', rendered[0].text.includes('unowned'), rendered[0].text)

  const got = await boardTool.execute({ action: 'get', task_id: 'task-9' }, { agent, signal })
  check('a single unowned task carries no undefined value', undefinedPaths(got).length === 0, undefinedPaths(got).join(', '))
  const renderedOne = boardTool.output.render({}, got)
  check('a single unowned task is rendered as unowned', renderedOne[0].text.includes('owner: unowned'), renderedOne[0].text)
}

{
  // The host's membership may name no role at all. The result must still
  // carry a string, because an undefined value is what the host rejects.
  const rolelessTeams = {
    tryMembership: (candidate) => (candidate === agent ? {} : undefined),
    listTasks: () => [],
    getTask: () => { throw new Error('no task') },
    updateTask: async () => ({ id: 'task-9', revision: 2, subject: 'A task nobody owns', description: '', status: 'in_progress', blockedBy: [], writeScopes: [], ownerName: 'lead', ready: true, writeScopeWarnings: [] }),
  }
  const tools = buildSwarmTools(hostCtx({ agentTeams: rolelessTeams }))
  const boardTool = tool(tools, 'swarm_task')
  const listed = await boardTool.execute({ action: 'list' }, { agent, signal })
  check('a membership without a role yields an empty authorityRole', listed.authorityRole === '', JSON.stringify(listed.authorityRole))
  check('a membership without a role yields no undefined value', undefinedPaths(listed).length === 0, undefinedPaths(listed).join(', '))
  const claimed = await boardTool.execute({ action: 'claim', task_id: 'task-9', expected_revision: 1 }, { agent, signal })
  check('a move by a membership without a role yields an empty authorityRole', claimed.authorityRole === '', JSON.stringify(claimed.authorityRole))
  check('a move by a membership without a role yields no undefined value', undefinedPaths(claimed).length === 0, undefinedPaths(claimed).join(', '))
}

{
  // The other two primitives carry the same hazard: the host's own view can
  // leave a field empty, and the host rejects the whole result over it.
  const tools = buildSwarmTools(hostCtx({
    subagents: {
      listChildren: async () => [{ id: undefined, mode: undefined, label: undefined, createdAt: undefined }],
      sendMessage: async () => 'message-1',
      interrupt: () => {},
    },
  }))
  const listed = await tool(tools, 'swarm_child').execute({ action: 'list' }, { agent, signal })
  check('a child lane with no fields carries no undefined value', undefinedPaths(listed).length === 0, undefinedPaths(listed).join(', '))
  check('a child lane with no fields is projected with empty strings',
    listed.children[0].id === '' && listed.children[0].mode === '', JSON.stringify(listed.children[0]))
}

{
  // swarm_worktree has no service on this host, so the primitive cannot be
  // exercised against the real one; it is audited here. A checkout the host
  // gave no path for is reported as the failure it is, not as a success that
  // carries an empty field.
  const tools = buildSwarmTools(hostCtx({
    worktrees: { create: async () => ({ branch: 'swarm/lane' }) },
  }))
  await checkThrows('swarm_worktree reports a host that returned no path',
    () => tool(tools, 'swarm_worktree').execute({}, { agent, signal }), 'the host returned no path')
  const thin = buildSwarmTools(hostCtx({
    worktrees: { create: async () => ({ path: 'D:/worktrees/lane' }) },
  }))
  const created = await tool(thin, 'swarm_worktree').execute({}, { agent, signal })
  check('a worktree with a thin host view carries no undefined value', undefinedPaths(created).length === 0, undefinedPaths(created).join(', '))
}

// --- swarm_child ------------------------------------------------------------

{
  const sent = []
  const stopped = []
  const children = [
    { id: 'child-one-shot', mode: 'one-shot', label: 'probe', createdAt: 1 },
    { id: 'child-continuable', mode: 'continuable', label: 'worker', createdAt: 2 },
  ]
  const ctx = hostCtx({
    subagents: {
      listChildren: async (parentId) => {
        if (parentId !== agent.id) throw new Error(`wrong parent ${parentId}`)
        return children
      },
      sendMessage: async (sender, targetId, content, options) => {
        sent.push({ sender, targetId, content, options })
        return 'message-9'
      },
      interrupt: (targetSessionId, authority) => {
        stopped.push({ targetSessionId, authority })
      },
    },
  })
  const tools = buildSwarmTools(ctx)

  const listed = await tool(tools, 'swarm_child').execute({ action: 'list' }, { agent, signal })
  check('swarm_child lists the child lanes', listed.children.length === 2 && listed.children[0].id === 'child-one-shot' && listed.children[0].mode === 'one-shot')

  const steered = await tool(tools, 'swarm_child').execute({ action: 'steer', target: 'child-continuable', message: 'focus on the tests' }, { agent, signal })
  check('swarm_child steers a continuable child', steered.messageId === 'message-9' && steered.target === 'child-continuable')
  check('swarm_child sends the message as the calling agent', sent[0]?.sender === agent && sent[0]?.content?.[0]?.text === 'focus on the tests')
  check('swarm_child passes the cancellation signal', sent[0]?.options?.signal === signal)

  await checkThrows('swarm_child refuses to steer a one-shot child',
    () => tool(tools, 'swarm_child').execute({ action: 'steer', target: 'child-one-shot', message: 'stop that' }, { agent, signal }), 'only a continuable child can be steered')

  const stoppedResult = await tool(tools, 'swarm_child').execute({ action: 'stop', target: 'child-one-shot' }, { agent, signal })
  check('swarm_child stops a live child', stoppedResult.stopped === 'child-one-shot')
  check('swarm_child interrupts with the calling agent as the ancestor authority',
    stopped[0]?.targetSessionId === 'child-one-shot' && stopped[0]?.authority?.kind === 'ancestor' && stopped[0]?.authority?.agent === agent,
    JSON.stringify(stopped[0]?.authority))

  // The host treats an absent target as an accepted no-op, so the tool must not
  // report a successful stop for an id that is not a live child.
  await checkThrows('swarm_child refuses to stop a child that is not there',
    () => tool(tools, 'swarm_child').execute({ action: 'stop', target: 'child-ghost' }, { agent, signal }), 'nothing was interrupted')
  await checkThrows('swarm_child refuses to steer a child that is not there',
    () => tool(tools, 'swarm_child').execute({ action: 'steer', target: 'child-ghost', message: 'stop' }, { agent, signal }), 'nothing was interrupted')

  await checkThrows('swarm_child refuses a steer without a message',
    () => tool(tools, 'swarm_child').execute({ action: 'steer', target: 'child-continuable' }, { agent, signal }), 'needs a message')
  await checkThrows('swarm_child refuses an action without a target',
    () => tool(tools, 'swarm_child').execute({ action: 'stop' }, { agent, signal }), 'needs a target')

  const noSubagents = buildSwarmTools(hostCtx())
  check('a host without the subagents service has no child tool', noSubagents.some((entry) => entry.name === 'swarm_child') === false, JSON.stringify(noSubagents.map((entry) => entry.name)))
}

// --- the host this bundle now runs on ---------------------------------------

// The installed host answers differently: the tree root comes from its
// subagents service, Team is a selection on that root rather than a
// membership per agent, a session's children come from the descendant listing
// of the same service, and a tool probe reads the definitions the registry
// holds. The scenarios below run against that host.
{
  const descendantRows = [
    { kind: 'child', id: 'child-direct', mode: 'continuable', label: 'lane', activity: 'running', parentId: agent.id, depth: 1 },
    { kind: 'child', id: 'child-deep', mode: 'one-shot', activity: 'inactive', parentId: 'child-direct', depth: 2 },
    { kind: 'diagnostic', id: 'child-broken', reason: 'unavailable' },
  ]
  const installedTeams = {
    isEnabled: () => true,
    listTasks: () => [],
    getTask: () => { throw new Error('no task') },
    updateTask: async () => { throw new Error('no update') },
  }
  const installedSubagents = {
    rootOf: (candidate) => (candidate === worker ? agent : candidate),
    listDescendants: async (sessionId) => {
      if (sessionId !== agent.id) throw new Error(`wrong session ${sessionId}`)
      return descendantRows
    },
    sendMessage: async () => 'message-1',
    interrupt: () => {},
  }
  const installed = hostCtx({
    agentTeams: installedTeams,
    subagents: installedSubagents,
    tools: { register: () => () => {}, getAll: () => [{ name: 'swarm_task' }, { name: 'swarm_child' }] },
  })
  const installedTools = buildSwarmTools(installed)

  const lanes = await tool(installedTools, 'swarm_child').execute({ action: 'list' }, { agent, signal })
  check('the child lanes are the rows one edge from the session',
    lanes.children.length === 1 && lanes.children[0].id === 'child-direct', JSON.stringify(lanes.children))
  check('a child lane carries the activity the host reports',
    lanes.children[0].activity === 'running', JSON.stringify(lanes.children[0]))
  check('a child lane carries no undefined value', undefinedPaths(lanes).length === 0, undefinedPaths(lanes).join(', '))

  const board = await tool(installedTools, 'swarm_task').execute({ action: 'list' }, { agent: worker, signal })
  check('a lane in a Team-enabled tree reads the board as itself',
    board.relayed === false && board.authority === worker.id, JSON.stringify({ relayed: board.relayed, authority: board.authority }))
  check('the role comes from the tree position of the caller',
    board.authorityRole === 'teammate', JSON.stringify(board.authorityRole))
  check('a board read carries no undefined value', undefinedPaths(board).length === 0, undefinedPaths(board).join(', '))

  const leadBoard = await tool(installedTools, 'swarm_task').execute({ action: 'list' }, { agent, signal })
  check('the root of the tree leads the team',
    leadBoard.authorityRole === 'lead', JSON.stringify(leadBoard.authorityRole))
}

// --- the removal stays removed ------------------------------------------------

// The host ships its own `lsp` tool over the very seam this plugin's compiler
// provider answers on, so this plugin ships no language-server tool of its own.
// The checks below are the ones that go red when such a tool comes back — under
// any name, and whether it reaches for the seam, names it, or claims it in the
// manifest.
//
// The scope of the source checks is the shipped set: the files package.json's
// `files` list expands to, with the `test/` subtree left out, because a test is
// not a module and the fault injections live there.
const ROOT = fileURLToPath(new URL('../', import.meta.url))
const manifest = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))

/**
 * The files the plugin ships: the manifest's `files` list, expanded.
 *
 * The list is the source of truth, so a file that joins the shipped set is
 * measured the day it joins it. The `test/` subtree is left out: a test is not
 * a module.
 * @returns {string[]} the repository-relative paths, sorted.
 */
function shippedFiles() {
  const found = []
  const visit = (repoPath) => {
    if (repoPath === 'test' || repoPath.startsWith('test/')) return
    if (repoPath.includes('*')) {
      const slash = repoPath.lastIndexOf('/')
      const dir = slash === -1 ? '' : repoPath.slice(0, slash)
      const pattern = slash === -1 ? repoPath : repoPath.slice(slash + 1)
      const dirPath = dir === '' ? ROOT : join(ROOT, dir)
      if (!existsSync(dirPath)) return
      const matcher = new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}$`)
      for (const entry of readdirSync(dirPath).sort()) {
        if (matcher.test(entry)) visit(dir === '' ? entry : `${dir}/${entry}`)
      }
      return
    }
    const absolute = join(ROOT, repoPath)
    if (!existsSync(absolute)) return
    if (statSync(absolute).isDirectory()) {
      for (const entry of readdirSync(absolute).sort()) visit(`${repoPath}/${entry}`)
      return
    }
    found.push(repoPath)
  }
  for (const entry of manifest.files ?? []) visit(String(entry).replace(/\/$/, ''))
  return [...new Set(found)].sort()
}

const shipped = shippedFiles()
const shippedCode = shipped.filter((path) => /\.(mjs|js)$/.test(path))
const shippedText = shipped.filter((path) => /\.(md|json|yml)$/.test(path))

// 1 — no tool of this plugin is named like a language server, under any spelling

const allDefinitions = buildSwarmToolDefinitions(hostCtx({
  worktrees: worktreesService,
  agentTeams: teamsService,
  subagents: subagentsService,
  lsp: lspService,
}))
const languageServerNames = allDefinitions
  .map((entry) => entry.name)
  .concat(fullTools.map((entry) => entry.name))
  .concat(SWARM_TOOL_NAMES)
  .filter((name) => /lsp/i.test(name))
check('no tool of this plugin is named like a language server: none defined, none built, none declared',
  languageServerNames.length === 0,
  languageServerNames.join(', '))

// 2 — no tool of this plugin declares the language-server seam as its service

const seamServices = Object.entries(SWARM_TOOL_SERVICES)
  .filter(([, service]) => typeof service === 'string' && service.toLowerCase() === 'lsp')
  .map(([name]) => name)
check('no tool of this plugin declares the language-server seam as the service behind it',
  seamServices.length === 0,
  seamServices.join(', '))

// 3 — the seam is reached once, by the provider registration, and only to
// register a provider on it

// The seam is the host's `lsp` service. The compiler provider is registered on
// it and the host's own `lsp` tool asks it. A tool of this plugin that reaches
// for the seam answers language questions itself, which is the tool this round
// removed — so this check follows the seam, not the name.
//
// The host's language-server surface is reachable two ways and both are
// followed here: the seam service itself — `optionalService(ctx, 'lsp')`,
// `ctx.lsp`, `ctx['lsp']`, a destructured `const { lsp } = ctx` — and the host's
// own tool through the tool registry, `ctx.tools.get('lsp')`. The name of the
// seam may carry any quote, a back-tick included.

/**
 * The end of a quoted string, a template or a regular expression.
 * @param {string} source - the file's text.
 * @param {number} start - the index of the opening delimiter.
 * @param {string} closer - the closing delimiter.
 * @returns {number} the index after the literal.
 */
function literalEnd(source, start, closer) {
  let at = start + 1
  while (at < source.length) {
    const ch = source[at]
    if (ch === '\\') { at += 2; continue }
    if (ch === closer) return at + 1
    if (closer !== '`' && ch === '\n') return at
    at += 1
  }
  return source.length
}

/**
 * Whether a slash opens a regular expression rather than a division.
 * @param {string} source - the file's text.
 * @param {number} at - the index of the slash.
 * @returns {boolean} whether it opens a regular expression.
 */
function opensRegex(source, at) {
  const before = source.slice(0, at).replace(/\s+$/, '')
  if (before === '') return true
  const last = before[before.length - 1]
  if (/[)\]}A-Za-z0-9_$]/.test(last)) {
    return /\b(?:return|typeof|instanceof|in|of|new|do|else|case|yield|await|delete|void)$/.test(before)
  }
  return true
}

/**
 * Two views of a source file: the text with the comments blanked (`names`),
 * and the text with the comments and the string contents blanked (`code`).
 *
 * A seam name is written in a string, so the scan that looks for the seam
 * reads `names`. A use of the seam value is code, so the scan that looks for
 * the uses reads `code` — and a word that only appears in a comment or in a
 * path does not read as a use.
 *
 * @param {string} source - the file's text.
 * @returns {{names: string, code: string}} the two views, each the length of the source.
 */
function sourceViews(source) {
  const names = source.split('')
  const code = source.split('')
  const blank = (view, from, to) => {
    for (let at = from; at < to; at += 1) {
      if (view[at] !== '\n') view[at] = ' '
    }
  }
  const stack = ['code']
  let braces = 0
  let at = 0
  while (at < source.length) {
    const ch = source[at]
    if (stack[stack.length - 1] === 'template') {
      if (ch === '\\') { at += 2; continue }
      if (ch === '`') { stack.pop(); at += 1; continue }
      if (ch === '$' && source[at + 1] === '{') { stack.push('code'); braces = 0; at += 2; continue }
      blank(code, at, at + 1)
      at += 1
      continue
    }
    if (stack.length > 1) {
      if (ch === '{') { braces += 1; at += 1; continue }
      if (ch === '}') {
        if (braces === 0) { stack.pop(); at += 1; continue }
        braces -= 1
        at += 1
        continue
      }
    }
    if (ch === '/' && source[at + 1] === '/') {
      const end = source.indexOf('\n', at)
      const stop = end === -1 ? source.length : end
      blank(names, at, stop)
      blank(code, at, stop)
      at = stop
      continue
    }
    if (ch === '/' && source[at + 1] === '*') {
      const end = source.indexOf('*/', at + 2)
      const stop = end === -1 ? source.length : end + 2
      blank(names, at, stop)
      blank(code, at, stop)
      at = stop
      continue
    }
    if (ch === '"' || ch === "'") {
      const stop = literalEnd(source, at, ch)
      blank(code, at + 1, stop - 1)
      at = stop
      continue
    }
    if (ch === '`') { stack.push('template'); at += 1; continue }
    if (ch === '/' && opensRegex(source, at)) {
      const stop = literalEnd(source, at, '/')
      blank(code, at + 1, stop - 1)
      at = stop
      continue
    }
    at += 1
  }
  return { names: names.join(''), code: code.join('') }
}

// The optional chain (`?.`) is part of every lookup: `ctx?.lsp`,
// `optionalService?.(ctx, 'lsp')` and `ctx.tools?.get?.('lsp')` reach the same
// places the plain forms reach, so a lookup that hides behind one is still a
// lookup.
const SEAM_LOOKUPS = [
  // the seam, looked up by name: optionalService(ctx, 'lsp')
  /optionalService\s*(?:\?\.)?\s*\(\s*[A-Za-z_$][\w$]*\s*,\s*(['"`])lsp\1\s*\)/g,
  // the seam, as a property of a context: ctx.lsp
  /\b[A-Za-z_$][\w$]*\s*\??\.\s*lsp\b/g,
  // the seam, as a property of a context, by name: ctx['lsp']
  /\b[A-Za-z_$][\w$]*\s*\??\.\s*\[\s*(['"`])lsp\1\s*\]/g,
  // the seam, destructured: const { lsp } = ctx
  /\b(?:const|let|var)\s*\{[^{}]*?\blsp\b[^{}]*?\}\s*=/g,
  // the host's own language-server tool, through the tool registry:
  // ctx.tools.get('lsp'), ctx.tools.call('lsp', ...)
  /\.\s*tools\s*\??\.\s*\w+\s*(?:\?\.)?\s*\(\s*(['"`])lsp\1/g,
  // ... or by name: ctx.tools['lsp']
  /\.\s*tools\s*\??\.\s*\[\s*(['"`])lsp\1\s*\]/g,
]
const seamSites = []
const seamViews = new Map()
for (const path of shippedCode) {
  const source = readFileSync(join(ROOT, path), 'utf8')
  const views = sourceViews(source)
  seamViews.set(path, views)
  for (const pattern of SEAM_LOOKUPS) {
    for (const match of views.names.matchAll(pattern)) {
      seamSites.push({ path, index: match.index, text: match[0] })
    }
  }
}
check('the language-server seam and the host language-server tool are reached once in the shipped code, by the provider registration',
  seamSites.length === 1,
  seamSites.map((site) => `${site.path}: ${site.text}`).join(', '))

// The one value the seam hands out may be used for one thing: registering the
// compiler provider on it. A query on it is a tool that answers language
// questions itself, and a bare use of it — handed to a helper, stored,
// returned — is the same thing wearing another hat. The one exception is the
// registration's own reachability guard, which asks whether the seam is
// there at all: that reads the value, it does not use it.
const seamUses = []
for (const site of seamSites) {
  const view = seamViews.get(site.path)
  const before = view.code.slice(Math.max(0, site.index - 80), site.index)
  const binding = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*$/.exec(before)
  if (binding === null) {
    const direct = /^\s*\.\s*(\w+)\s*\(/.exec(view.code.slice(site.index + site.text.length))
    if (direct !== null && direct[1] !== 'registerProvider') seamUses.push(`${site.path}: ${site.text}.${direct[1]}(...)`)
    continue
  }
  const name = binding[1]
  for (const occurrence of view.code.matchAll(new RegExp(`\\b${name}\\b`, 'g'))) {
    const at = occurrence.index
    const beforeName = view.code.slice(Math.max(0, at - 16), at)
    // The binding's own declaration is not a use of it.
    if (/(?:const|let|var)\s+$/.test(beforeName)) continue
    const after = view.code.slice(at + name.length)
    const method = /^\s*\.\s*(\w+)\s*\(/.exec(after)
    if (method !== null) {
      if (method[1] !== 'registerProvider') seamUses.push(`${site.path}: ${name}.${method[1]}(...)`)
      continue
    }
    // the registration, written with the name in brackets: lsp['registerProvider'](...)
    if (/^\s*\[\s*(['"`])registerProvider\1\s*\]\s*\(/.test(after)) continue
    // The reachability guard asks whether the seam is there; it does not use it.
    if (/^\s*(?:===|!==|==|!=)\s*undefined\b/.test(after)) continue
    if (/undefined\s*(?:===|!==|==|!=)\s*$/.test(beforeName)) continue
    const context = view.code.slice(Math.max(0, at - 32), at + name.length + 32).replace(/\s+/g, ' ').trim()
    seamUses.push(`${site.path}: ${name} — ${context}`)
  }
}
check('the seam value is used only to register the compiler provider on it',
  seamUses.length === 0,
  seamUses.join(', '))

// 4 — the compiler provider module is imported by the registration and by the
// style measurement, and by nothing else

const PROVIDER_MODULE = 'tools/lsp/index.mjs'
const providerImporters = []
for (const path of shippedCode) {
  const source = readFileSync(join(ROOT, path), 'utf8')
  const specifiers = [
    ...source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g),
    ...source.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g),
  ]
  for (const match of specifiers) {
    const specifier = match[1]
    if (!specifier.startsWith('.')) continue
    const resolved = relative(ROOT, resolve(ROOT, dirname(path), specifier)).split(sep).join('/')
    if (resolved === PROVIDER_MODULE) providerImporters.push(path)
  }
}
const expectedImporters = ['index.js', 'tools/code-style/semantic.mjs']
check('the compiler provider module is imported by the registration and by the style measurement, and by nothing else',
  providerImporters.length === expectedImporters.length
 && expectedImporters.every((path) => providerImporters.includes(path)),
  `imported by: ${[...new Set(providerImporters)].join(', ')}`)

// 5 — no shipped file, and no README, carries the removed tool's name

// The README is not in the manifest's `files` list, so the shipped set does
// not carry it — but npm ships it, and the check before this round read every
// file in the tree and covered it. The scope is the shipped set plus the
// README, and a failure names the file the name was found in.
const nameScope = [...new Set([...shipped, 'README.md'])]
const namedShippedFiles = nameScope.filter((path) => /swarm[-_]lsp/.test(readFileSync(join(ROOT, path), 'utf8')))
check('no shipped file and no README carries the removed tool name (`swarm_lsp` or `swarm-lsp`)',
  namedShippedFiles.length === 0,
  namedShippedFiles.join(', '))

// 6 — no shipped text claims that this plugin ships a language-server tool

// The scope is the manifest description, the README and the shipped text: the
// host's own `lsp` tool is the model-facing surface, and this plugin
// contributes the provider it registers on the host's seam. A sentence that
// mentions the language server and claims a tool, a primitive or a navigation
// surface for this plugin is the claim this round removed — unless it says the
// opposite, which the README does.
const LANGUAGE_SERVER = /\blsp\b|language[\s-]server/i
const CLAIMED_CAPABILITY = /\b(ships?|shipped|provides?|provided|offers?|exposes?|supplies?|primitive|primitives|tool|tools|navigation surface)\b/i
const DISCLAIMED = /\bthe host\b|host's own|\bnot\b/i

/**
 * The sentences of a text that claim a language-server tool of this plugin.
 * @param {string} text - the text.
 * @returns {string[]} the claiming sentences.
 */
function claimsIn(text) {
  const claims = []
  const sentences = text.replace(/\r\n/g, '\n').replace(/\n+/g, ' ').split(/(?<=[.!?])\s+/)
  for (const sentence of sentences) {
    if (!LANGUAGE_SERVER.test(sentence)) continue
    if (!CLAIMED_CAPABILITY.test(sentence)) continue
    if (DISCLAIMED.test(sentence)) continue
    claims.push(sentence.slice(0, 140))
  }
  return claims
}

const claims = []
for (const path of shippedText) {
  for (const sentence of claimsIn(readFileSync(join(ROOT, path), 'utf8'))) claims.push(`${path}: ${sentence}`)
}
for (const sentence of claimsIn(String(manifest.description ?? ''))) claims.push(`package.json: ${sentence}`)
for (const sentence of claimsIn(readFileSync(join(ROOT, 'README.md'), 'utf8'))) claims.push(`README.md: ${sentence}`)
check('no shipped text claims that this plugin ships a language-server tool',
  claims.length === 0,
  claims.join(' | '))

// --- the workspace the review tool reads ---------------------------------------

// The shared workspace-root helper serves one caller: the review tool, whose
// schema names the argument `root`. The helper's refusal must name that
// argument, and the tool's answer must not change: the root the caller names
// wins, and the session's own working directory is the fallback.
const namedWorkspace = mkdtempSync(join(tmpdir(), 'swarm-review-named-'))
const sessionWorkspace = mkdtempSync(join(tmpdir(), 'swarm-review-session-'))
for (const workspace of [namedWorkspace, sessionWorkspace]) {
  mkdirSync(join(workspace, '.agents', 'reviews'), { recursive: true })
}
const reviewTools = buildSwarmTools(hostCtx({
  tools: { register: () => () => {} },
  workingDirectory: { ensure: async () => sessionWorkspace },
}))
const namedAnswer = await tool(reviewTools, 'swarm_review').execute({ op: 'list', root: namedWorkspace }, { agent, signal })
check('the review tool reads the workspace the caller named',
  namedAnswer.root === resolve(namedWorkspace),
  namedAnswer.root)
const sessionAnswer = await tool(reviewTools, 'swarm_review').execute({ op: 'list' }, { agent, signal })
check('the review tool reads the session workspace when the caller names no root',
  sessionAnswer.root === resolve(sessionWorkspace),
  sessionAnswer.root)

// The refusal names the argument the only caller declares. The helper takes
// the name of that argument as a parameter, so the message cannot name one the
// caller cannot pass.
const indexSource = readFileSync(join(ROOT, 'index.js'), 'utf8')
const helper = /async function resolveWorkspaceRoot\([\s\S]*?\n}/.exec(indexSource)
const refusal = helper === null ? '' : /throw new Error\(([^)]*)\)/.exec(helper[0])
check('the workspace-root refusal names the argument the review tool declares',
  refusal !== null && refusal[1].includes('${rootArgument}') && !refusal[1].includes('workspace_root'),
  refusal === null ? 'the helper was not found' : refusal[1])
const reviewCall = /resolveWorkspaceRoot\(ctx, args, exec, '(\w+)'\)/.exec(indexSource)
check('the review tool passes the argument its own schema declares',
  reviewCall !== null && reviewCall[1] === 'root',
  reviewCall === null ? 'the call was not found' : reviewCall[1])

// --- the report -------------------------------------------------------------

const failed = checks.filter((entry) => !entry.ok)
console.log(`SUITE CHECKS: ${checks.length}`)
if (failed.length > 0) {
  console.log(`FAILED ${failed.length} of ${checks.length} checks`)
  for (const entry of failed) console.log(`  FAIL ${entry.name}${entry.detail ? ` — ${entry.detail}` : ''}`)
  process.exitCode = 1
} else {
  console.log(`ALL CHECKS PASSED (${checks.length})`)
}
