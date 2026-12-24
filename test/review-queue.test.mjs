/**
 * Unit test for the review queue and its public, scoped commands.
 *
 *   tools/review/index.mjs  the barrel the tool imports
 *   tools/review/item.mjs   the item's shape: the states, the verdicts, the severities
 *   tools/review/scan.mjs   the scan: what the workspace artefacts propose
 *   tools/review/store.mjs  the store: the item files, and the ids they may carry
 *   tools/review/commands.mjs  the shared engine and read-only/scoped public definitions
 *
 * The queue is a set of JSON files under .agents/reviews/, one file per item.
 * The suite drives the tool against a fixture workspace it writes itself, so
 * every claim is about the plugin's own code: what the scan proposes and does
 * not write, what the list counts, what the show returns, what the record
 * writes, and what it refuses to write.
 *
 * The fixture is a throwaway directory: the suite writes it, drives the tool
 * against it, and removes it afterwards. Nothing here reads the repository's
 * own .agents/ corpus, so the suite passes in a checkout that has no .agents/.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/review-queue.test.mjs
 * or with any Node: npm test
 */
import fs, { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

import { buildReviewCommands, buildReviewEngine, buildSwarmTools, SWARM_TOOL_NAMES, SWARM_TOOL_SERVICES } from '../index.js'
import { readItem, recordReview, recordTestEvidence } from '../tools/review/store.mjs'
import { claimAgentRole } from '../role-registry.js'
import { deriveId } from '../tools/review/scan.mjs'
import { readAcceptancePolicy } from '../tools/review/acceptance.mjs'
import { repoFacts, stripRemote } from '../tools/review/repo.mjs'

const bundleDir = fileURLToPath(new URL('..', import.meta.url))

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
const reviewer = { id: 'session-reviewer' }
const tester = { id: 'session-tester' }
const releaseCoordinator = claimAgentRole(agent, 'coordinator')
const releaseReviewer = claimAgentRole(reviewer, 'reviewer')
const releaseTester = claimAgentRole(tester, 'tester')
const candidate = 'a'.repeat(40)
const nextCandidate = 'b'.repeat(40)
const signal = new AbortController().signal

// The stubs of the services the other swarm tools wait for. The review queue
// waits for none of them, but a host that has them all builds every swarm
// tool, and that is the host the declared names are compared against.
const worktreesService = { create: async () => ({ path: 'D:/worktrees/lane' }) }
const teamsService = {
  tryMembership: () => undefined,
  listTasks: () => [],
  getTask: () => { throw new Error('no task') },
  updateTask: async () => { throw new Error('no update') },
}
const subagentsService = {
  listChildren: async () => [],
  sendMessage: async () => 'message-1',
  interrupt: () => {},
}
/**
 * A stub host. Only the tool registry is stubbed: the queue is derived from
 * the workspace's own artefacts, so it needs no other service.
 * @param {object} overrides - the services the host has.
 * @returns {object} the plugin context.
 */
function hostCtx(overrides = {}) {
  return {
    agents: {
      list: () => [agent],
      get: (id) => (id === agent.id ? agent : undefined),
    },
    tools: { register: () => () => {} },
    ...overrides,
  }
}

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
 * Every file under a directory, with the hash of its content.
 *
 * The map carries the file list and the content hashes together, so two maps
 * that are equal mean the tree is byte-identical, not merely the same shape.
 * @param {string} dir - the directory to walk.
 * @returns {Map<string, string>} the hash per file, keyed by the relative path.
 */
function treeHashes(dir) {
  const hashes = new Map()
  const walk = (current) => {
    const entries = fs.readdirSync(current, { withFileTypes: true })
      .sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0))
    for (const entry of entries) {
      const full = join(current, entry.name)
      if (entry.isDirectory()) {
        walk(full)
        continue
      }
      const key = relative(dir, full).split('\\').join('/')
      hashes.set(key, createHash('sha256').update(fs.readFileSync(full)).digest('hex'))
    }
  }
  walk(dir)
  return hashes
}

/**
 * The keys two trees disagree on.
 * @param {Map<string, string>} before - the tree before the call.
 * @param {Map<string, string>} after - the tree after the call.
 * @returns {string[]} the paths that were added, removed or changed.
 */
function changedPaths(before, after) {
  const keys = new Set([...before.keys(), ...after.keys()])
  return [...keys].filter((key) => before.get(key) !== after.get(key)).sort()
}

// --- the fixture -------------------------------------------------------------

const workspace = mkdtempSync(join(tmpdir(), 'swarm-review-'))
const swarm = join(workspace, '.agents')
mkdirSync(join(swarm, 'requirements'), { recursive: true })
mkdirSync(join(swarm, 'reports'), { recursive: true })
mkdirSync(join(swarm, 'reviews'), { recursive: true })

writeFileSync(
  join(swarm, 'requirements', 'alpha-review.md'),
  '# Alpha — the first piece of work\n\nThe requirement set.\n',
  'utf8',
)
writeFileSync(
  join(swarm, 'requirements', 'beta.md'),
  '# Beta piece of work\n\nThe second requirement set.\n',
  'utf8',
)
writeFileSync(
  join(swarm, 'reports', 'alpha-review-reviewer.md'),
  '# Alpha reviewer report\n\nWhat the reviewer found.\n',
  'utf8',
)
writeFileSync(
  join(swarm, 'reports', 'gamma-review.md'),
  '# Gamma review\n\nA review of work whose requirement set is gone.\n',
  'utf8',
)
writeFileSync(
  join(swarm, 'reports', 'lane-notes.md'),
  '# Lane notes\n\nA lane report, not a review of anything.\n',
  'utf8',
)

/**
 * The item the queue holds, in the shape of the contract.
 * @param {string} id - the item's id.
 * @param {string} state - the item's state.
 * @returns {object} the item.
 */
function queueItem(id, state) {
  const requirementSet = `.agents/requirements/${id}-review.md`
  return {
    schema: 'swarm.review/1',
    id,
    title: `${id} — the first piece of work`,
    subject: { kind: 'requirement-set', path: requirementSet, repo: 'D:/nowhere/swarm-lab', base: null, head: null },
    state,
    claims: [{ id: 'AC-1', verdict: 'met', evidence: 'src/textmetrics/core.py:12' }],
    findings: [{ id: 'F1', severity: 'material', summary: 'The evidence names a line that does not carry it.', open: true }],
    provenance: {
      requirementSet,
      report: `.agents/reports/${id}-review-reviewer.md`,
      session: 'session-lead',
      updatedAt: '2026-12-13T18:00:00+08:00',
    },
  }
}

writeFileSync(join(swarm, 'reviews', 'beta.json'), `${JSON.stringify(queueItem('beta', 'accepted'), null, 2)}\n`, 'utf8')

// --- the tool ----------------------------------------------------------------

const tools = buildSwarmTools(hostCtx())
const reviewTool = tool(tools, 'swarm_review')
// Historical write tests exercise the shared engine directly, not a registered tool.
const run = (args, actor = agent, cwd = workspace) => {
  const ctx = hostCtx({ workingDirectory: { ensure: async () => cwd } })
  const definition = ['record', 'attest'].includes(args.op) ? buildReviewEngine(ctx) : tool(buildSwarmTools(ctx), 'swarm_review')
  return definition.execute(args, { agent: actor, signal })
}
const fullTools = buildSwarmTools(hostCtx({ worktrees: worktreesService, agentTeams: teamsService, subagents: subagentsService }))

// --- RQ-5: the registration --------------------------------------------------

check('the tool name is in SWARM_TOOL_NAMES', SWARM_TOOL_NAMES.includes('swarm_review'), SWARM_TOOL_NAMES.join(','))
check('the tool name is in SWARM_TOOL_SERVICES', SWARM_TOOL_SERVICES.swarm_review === 'tools', String(SWARM_TOOL_SERVICES.swarm_review))
check('the built tool names are the declared ones',
  JSON.stringify(fullTools.map((entry) => entry.name)) === JSON.stringify(SWARM_TOOL_NAMES),
  JSON.stringify(fullTools.map((entry) => entry.name)))
check('the review tool is built on a host that has every service',
  fullTools.some((entry) => entry.name === 'swarm_review'))
check('the tool is built on a host with the tool registry alone',
  buildSwarmTools(hostCtx({})).some((entry) => entry.name === 'swarm_review'))
check('the op enum carries only read operations',
   JSON.stringify(reviewTool.parameters?.properties?.op?.enum) === JSON.stringify(['scan', 'list', 'show']),
   JSON.stringify(reviewTool.parameters?.properties?.op?.enum))
for (const op of ['record', 'attest', 'open']) await checkThrows(`public query rejects ${op}`, () => reviewTool.execute({ op }, { agent, signal }), 'read-only')
check('the tool declares an output schema', reviewTool.output?.schema?.type === 'object')
check('the tool can render its answer', typeof reviewTool.output?.render === 'function')
check('the tool renders one text block', (reviewTool.output?.render?.({ op: 'list' }, { op: 'list', root: workspace, items: [], counts: {}, total: 0, degraded: false, degradedReason: '' }) ?? []).length === 1)
check('the id a source proposes drops the suffix that names the kind of file',
  deriveId('alpha-review-reviewer') === 'alpha' && deriveId('alpha-review') === 'alpha' && deriveId('beta') === 'beta',
  `${deriveId('alpha-review-reviewer')}, ${deriveId('alpha-review')}, ${deriveId('beta')}`)

// --- RQ-6: the scan proposes, and writes nothing ------------------------------

const beforeScan = treeHashes(workspace)
const scan = await run({ op: 'scan', root: workspace })
const afterScan = treeHashes(workspace)
const proposedIds = (scan.proposals ?? []).map((proposal) => proposal.id)

check('the scan proposes the requirement sets and the reviewer reports with no queue item',
  JSON.stringify(proposedIds) === JSON.stringify(['alpha', 'gamma']),
  JSON.stringify(proposedIds))
check('the scan does not propose an item the queue already holds', !proposedIds.includes('beta'), JSON.stringify(proposedIds))
check('the scan does not propose an item for a lane report', !proposedIds.includes('lane-notes'), JSON.stringify(proposedIds))
check('the scan writes nothing', JSON.stringify([...beforeScan.keys()]) === JSON.stringify([...afterScan.keys()])
  && [...beforeScan.keys()].every((key) => beforeScan.get(key) === afterScan.get(key)),
  changedPaths(beforeScan, afterScan).join(','))
const alphaProposal = (scan.proposals ?? []).find((proposal) => proposal.id === 'alpha')
check('the proposal names the requirement set the item would cover',
  alphaProposal?.requirementSet === '.agents/requirements/alpha-review.md', alphaProposal?.requirementSet)
check('the proposal names the reviewer report the item would cover',
  alphaProposal?.report === '.agents/reports/alpha-review-reviewer.md', alphaProposal?.report)
check('the proposal carries the title the requirement set gives', alphaProposal?.title === 'Alpha', alphaProposal?.title)

// --- RQ-7: the list counts, and the show returns ------------------------------

writeFileSync(join(swarm, 'reviews', 'alpha.json'), `${JSON.stringify(queueItem('alpha', 'needs-review'), null, 2)}\n`, 'utf8')
writeFileSync(join(swarm, 'reviews', 'gamma.json'), `${JSON.stringify(queueItem('gamma', 'in-review'), null, 2)}\n`, 'utf8')

const list = await run({ op: 'list', root: workspace })
check('the list returns every item in the queue',
  list.total === 3 && JSON.stringify((list.items ?? []).map((item) => item.id)) === JSON.stringify(['alpha', 'beta', 'gamma']),
  `${list.total}: ${JSON.stringify((list.items ?? []).map((item) => item.id))}`)
check('the list counts the items per state',
   list.counts?.['needs-review'] === 1 && list.counts?.['in-review'] === 1 && list.counts?.['stale'] === 1,
  JSON.stringify(list.counts))
check('the list counts every state, so the counts have a denominator',
   list.counts?.['changes-requested'] === 0 && list.counts?.['accepted'] === 0, JSON.stringify(list.counts))
check('the scan no longer proposes an item the queue holds',
  JSON.stringify((await run({ op: 'scan', root: workspace })).proposals.map((proposal) => proposal.id)) === JSON.stringify([]),
  JSON.stringify((await run({ op: 'scan', root: workspace })).proposals.map((proposal) => proposal.id)))

const shown = await run({ op: 'show', root: workspace, id: 'alpha' })
check('the show returns exactly the item asked for', shown.item?.id === 'alpha', shown.item?.id)
check('the show returns the claims of the item',
  shown.item?.claims?.length === 1 && shown.item.claims[0].id === 'AC-1' && shown.item.claims[0].verdict === 'met',
  JSON.stringify(shown.item?.claims))
check('the show returns the findings of the item',
  shown.item?.findings?.length === 1 && shown.item.findings[0].severity === 'material' && shown.item.findings[0].open === true,
  JSON.stringify(shown.item?.findings))
await checkThrows('the show refuses an id the queue does not hold',
  () => run({ op: 'show', root: workspace, id: 'delta' }), 'has no item with the id')

// --- RQ-8: the record writes one file, and refuses the rest ------------------

const beforeRecord = treeHashes(workspace)
const recorded = await run({
  op: 'record',
  root: workspace,
  id: 'alpha',
  state: 'changes-requested',
  subject: { kind: 'requirement-set', head: candidate },
  claims: [
    { id: 'AC-1', verdict: 'not-met', evidence: 'test/review-queue.test.mjs:1' },
    { id: 'AC-2', verdict: 'not-demonstrated', evidence: 'no check covers AC-2' },
  ],
  findings: [
    { id: 'F1', severity: 'blocking', summary: 'The evidence names a line that does not carry it.', open: true },
    { id: 'F2', severity: 'non-blocking', summary: 'A naming nit.', open: false },
  ],
  session: 'session-reviewer',
})
const afterRecord = treeHashes(workspace)
const written = JSON.parse(readFileSync(join(swarm, 'reviews', 'alpha.json'), 'utf8'))

check('the record writes the state into the item file', written.state === 'changes-requested', written.state)
check('the record writes the claims into the item file',
  written.claims.length === 2 && written.claims[0].verdict === 'not-met' && written.claims[1].verdict === 'not-demonstrated',
  JSON.stringify(written.claims))
check('the record writes the findings into the item file',
  written.findings.length === 2 && written.findings[0].severity === 'blocking' && written.findings[1].open === false,
  JSON.stringify(written.findings))
check('the record keeps the item in the shape of the contract',
  written.schema === 'swarm.review/1' && written.id === 'alpha' && written.subject?.kind === 'requirement-set'
  && written.provenance?.session === 'session-reviewer' && String(written.provenance?.updatedAt).length > 0,
  JSON.stringify({ schema: written.schema, id: written.id, session: written.provenance?.session }))
check('the record leaves every other file untouched',
  JSON.stringify(changedPaths(beforeRecord, afterRecord)) === JSON.stringify(['.agents/reviews/alpha.json']),
  changedPaths(beforeRecord, afterRecord).join(','))
check('the record reports the file it wrote', recorded.written === '.agents/reviews/alpha.json', recorded.written)

const beforeEscape = treeHashes(workspace)
await checkThrows('the record refuses an id that escapes the queue directory',
  () => run({ op: 'record', root: workspace, id: '../escape', state: 'accepted' }), 'refuses the id')
const afterEscape = treeHashes(workspace)
check('the record writes nothing when it refuses', changedPaths(beforeEscape, afterEscape).length === 0,
  changedPaths(beforeEscape, afterEscape).join(','))
check('the refused record left no file outside the queue',
  !fs.existsSync(join(swarm, 'escape.json')) && !fs.existsSync(join(workspace, 'escape.json')),
   'an escape file exists')

const evidence = [{ id: 'AC-1', verdict: 'met', evidence: 'test/review-queue.test.mjs:1' }]
const second = { id: 'AC-2', verdict: 'met', evidence: 'assertion for AC-2 passed' }
const atRevision = (head) => ({ kind: 'requirement-set', head })
const record = (id, state, args = {}) => ({ op: 'record', root: workspace, id, state, ...args })
const policyFile = join(swarm, 'requirements', 'revision.acceptance.json')
const policy = {
  schema: 'swarm.acceptance/1',
  criteria: [{ id: 'AC-1', roles: ['reviewer', 'tester'] }, { id: 'AC-2', roles: ['reviewer'] }],
}
writeFileSync(policyFile, JSON.stringify(policy))
check('the required criterion set preserves required roles',
    JSON.stringify(readAcceptancePolicy(workspace, 'revision').criteria) === JSON.stringify(policy.criteria))
await checkThrows('recording evidence requires an exact SHA',
  () => run(record('revision', 'in-review', { claims: evidence }), reviewer), 'full candidate commit SHA')
await checkThrows('Reviewer evidence must contain more than whitespace',
  () => run(record('revision', 'in-review', { subject: atRevision(candidate), claims: [{ ...evidence[0], evidence: '  ' }] }), reviewer), 'nonblank reviewer evidence')
await run(record('revision', 'in-review', { subject: atRevision(candidate), claims: evidence }), reviewer)
const accept = record('revision', 'accepted', { subject: atRevision(candidate) })
const attest = (head, claims) => ({ op: 'attest', id: 'revision', subject: atRevision(head), claims })
await checkThrows('acceptance denies a missing required criterion', () => run(accept), 'AC-2 (reviewer)')
await checkThrows('Coordinator cannot author Tester evidence', () => run(attest(candidate, evidence)), 'requires a Swarm Tester')
await checkThrows('Tester cannot record Reviewer evidence',
  () => run(record('revision', 'in-review', { subject: atRevision(candidate), claims: evidence }), tester), 'only permits attest')
await checkThrows('Tester cannot attest a different revision', () => run(attest(nextCandidate, evidence), tester), 'exact full SHA')
await run(record('revision', 'in-review', { subject: atRevision(candidate), claims: [...evidence, second] }), reviewer)
await run(attest(candidate, [{ ...evidence[0], verdict: 'not-met', evidence: 'test command exited 1' }]), tester)
await checkThrows('Reviewer pass cannot mask a failed required Tester check', () => run(accept), 'AC-1 (tester)')
await run(attest(candidate, evidence), tester)
await checkThrows('Reviewer cannot accept a candidate', () => run(accept, reviewer), 'only permits the Swarm Coordinator')
await checkThrows('an undeclared role cannot accept a candidate', () => run(accept, { id: 'standard' }), 'only permits the Swarm Coordinator')
await checkThrows('an unscoped caller cannot record a review',
  () => run(record('no-session', 'needs-review'), {}), 'requires a local session workspace')
await checkThrows('Coordinator must accept the reviewed SHA, not a replacement',
  () => run({ ...accept, subject: atRevision(nextCandidate) }), 'already in review')
await checkThrows('acceptance cannot replace the existing evidence',
  () => run({ ...accept, claims: [] }), 'cannot change evidence')
const accepted = await run(accept)
check('Coordinator accepts the reviewed SHA without losing its evidence',
   accepted.item.state === 'accepted' && accepted.item.subject.head === candidate && accepted.item.claims.length === 2
   && accepted.item.roleEvidence.tester.session === tester.id && accepted.item.roleEvidence.reviewer.session === reviewer.id)
writeFileSync(policyFile, JSON.stringify({ ...policy, criteria: [...policy.criteria, { id: 'AC-3', roles: ['tester'] }] }))
const staleApproval = await run({ op: 'show', id: 'revision', root: workspace })
check('changing the requirement policy makes a previous approval stale', staleApproval.item.state === 'stale'
  && staleApproval.item.acceptanceReason?.includes('AC-3 (tester)'))
const changed = await run(record('revision', 'in-review', { subject: atRevision(nextCandidate) }), reviewer)
check('changing candidate replaces the old approval and does not inherit evidence',
  changed.item.subject.head === nextCandidate && changed.item.state === 'in-review'
   && changed.item.claims.length === 0 && changed.item.findings.length === 0 && changed.item.roleEvidence === undefined)
await checkThrows('a replacement revision cannot be accepted without fresh passing evidence',
   () => run({ ...accept, subject: atRevision(nextCandidate) }), 'lacks passing evidence')
await checkThrows('record refuses an explicit root outside the current session workspace',
  () => run(record('wrong-root', 'needs-review'), agent, swarm), 'current session workspace')
const damagedFile = join(swarm, 'reviews', 'alpha.json')
const savedItem = readFileSync(damagedFile, 'utf8')
writeFileSync(damagedFile, '{', 'utf8')
for (const op of ['list', 'scan']) {
  const partial = await run({ op, root: workspace })
  check(`${op} identifies a damaged entry without failing the queue`,
    partial.degraded && partial.degradedReason.includes('alpha.json')
    && (op === 'list' ? partial.items.some((item) => item.id === 'revision')
      : partial.proposals.every((proposal) => proposal.id !== 'alpha')))
}
writeFileSync(damagedFile, savedItem, 'utf8')
const originalRename = fs.renameSync
const beforeReplace = treeHashes(workspace)
try {
  fs.renameSync = () => { throw new Error('simulated atomic replacement failure') }
  await checkThrows('atomic replacement reports the original failure',
    () => run(record('alpha', 'needs-review')), 'simulated atomic replacement failure')
} finally {
  fs.renameSync = originalRename
}
check('failed replacement preserves the original item and cleans up the temporary file',
  changedPaths(beforeReplace, treeHashes(workspace)).length === 0)

const linkedWorkspace = join(workspace, 'linked-workspace')
const emptyQueue = join(workspace, 'empty-queue')
mkdirSync(join(linkedWorkspace, '.agents'), { recursive: true })
mkdirSync(emptyQueue)
fs.symlinkSync(emptyQueue, join(linkedWorkspace, '.agents', 'reviews'), process.platform === 'win32' ? 'junction' : 'dir')
await checkThrows('record refuses a queue directory that is not an ordinary directory',
  () => run({ op: 'record', id: 'linked', state: 'needs-review' }, agent, linkedWorkspace), 'refuses a link')
check('a rejected linked directory receives no writes', readdirSync(emptyQueue).length === 0)
fs.unlinkSync(join(linkedWorkspace, '.agents', 'reviews'))

const beforeBadState = treeHashes(workspace)
await checkThrows('the record refuses a state it does not know',
  () => run({ op: 'record', root: workspace, id: 'alpha', state: 'nonsense' }), 'refuses the item state')
check('the record writes nothing when it refuses a bad state',
  changedPaths(beforeBadState, treeHashes(workspace)).length === 0,
  changedPaths(beforeBadState, treeHashes(workspace)).join(','))

await checkThrows('the tool refuses an op it does not know',
  () => run({ op: 'nonsense', root: workspace }), 'does not know the op')
await checkThrows('the tool refuses a root that holds no .agents/',
  () => run({ op: 'list', root: join(workspace, 'no-such-place') }), 'holds no .agents/ directory')

// --- RF-1 .. RF-8: the repository facts -----------------------------------------

// The git fixture is a repository of its own, in a directory of its own: the
// first workspace holds the queue, this one holds the repository the facts
// are read from, so the tree hashes of the queue stay clean.
const gitWorkspace = mkdtempSync(join(tmpdir(), 'swarm-review-git-'))
const originDir = join(gitWorkspace, 'origin')
const repoDir = join(gitWorkspace, 'repo')
const gitAvailable = (() => {
  try {
    execFileSync('git', ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    return true
  } catch {
    return false
  }
})()

/**
 * Run one git command and return what it said.
 * @param {string[]} args - the arguments.
 * @param {string} cwd - the directory to run it in.
 * @returns {string} the output.
 */
function git(args, cwd) {
  return String(execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })).trim()
}

let featureRevision = ''
let otherRevision = ''

if (gitAvailable) {
  git(['init', '-b', 'main', originDir], gitWorkspace)
  git(['-c', 'user.email=suite@example.com', '-c', 'user.name=Suite', 'commit', '--allow-empty', '-m', 'first'], originDir)
  git(['clone', originDir, repoDir], gitWorkspace)
  git(['checkout', '-b', 'feature/x'], repoDir)
  git(['-c', 'user.email=suite@example.com', '-c', 'user.name=Suite', 'commit', '--allow-empty', '-m', 'second'], repoDir)
  featureRevision = git(['rev-parse', 'feature/x'], repoDir)
  git(['checkout', '--orphan', 'other'], repoDir)
  git(['-c', 'user.email=suite@example.com', '-c', 'user.name=Suite', 'commit', '--allow-empty', '-m', 'third'], repoDir)
  otherRevision = git(['rev-parse', 'other'], repoDir)
  git(['checkout', 'feature/x'], repoDir)
}
mkdirSync(join(repoDir, '.agents', 'reviews'), { recursive: true })

if (!gitAvailable) {
  console.log('SKIPPED  the repository facts: git is not installed on this host')
} else {
  const facts = repoFacts(repoDir)

  const canonicalRepo = fs.realpathSync.native(repoDir).split('\\').join('/')
  check('the facts name the directory of the repository',
    facts.repo === canonicalRepo, facts.repo)
  check('the facts name the branch the work is on',
    facts.branch === 'feature/x', facts.branch)
  check('the facts name the upstream branch the work is based on',
    facts.upstream === 'main', facts.upstream)
  check('the facts of a revision name the branch that carries it',
    repoFacts(repoDir, otherRevision).branch === 'other',
    repoFacts(repoDir, otherRevision).branch)
  check('the facts of a revision the current branch carries name the current branch',
    repoFacts(repoDir, featureRevision).branch === 'feature/x',
    repoFacts(repoDir, featureRevision).branch)
  check('a directory that is not a repository yields no facts',
    JSON.stringify(repoFacts(join(gitWorkspace, 'no-such-place'))) === JSON.stringify({ repo: '', branch: '', upstream: '' }),
    JSON.stringify(repoFacts(join(gitWorkspace, 'no-such-place'))))
  check('a path that is not a directory yields no facts',
    JSON.stringify(repoFacts(join(repoDir, '.git', 'HEAD'))) === JSON.stringify({ repo: '', branch: '', upstream: '' }),
    JSON.stringify(repoFacts(join(repoDir, '.git', 'HEAD'))))
  check('the remote name is stripped from a remote branch',
    stripRemote('origin/main', ['origin']) === 'main' && stripRemote('main', ['origin']) === 'main',
    stripRemote('origin/main', ['origin']))

  const beforeFacts = treeHashes(join(repoDir, '.agents'))
  await run({
    op: 'record',
    root: repoDir,
    id: 'gamma',
    state: 'in-review',
    subject: { kind: 'requirement-set', path: '.agents/requirements/gamma.md' },
    session: 'session-reviewer',
  }, agent, repoDir)
  const afterFacts = treeHashes(join(repoDir, '.agents'))
  const factItem = JSON.parse(readFileSync(join(repoDir, '.agents', 'reviews', 'gamma.json'), 'utf8'))

  check('the record writes the directory of the repository into the item',
    factItem.subject?.repo === canonicalRepo, factItem.subject?.repo)
  check('the record writes the feature branch into the item',
    factItem.subject?.branch === 'feature/x', factItem.subject?.branch)
  check('the record writes the upstream branch into the item',
    factItem.subject?.upstream === 'main', factItem.subject?.upstream)
  check('the record touches nothing but the item file',
    JSON.stringify(changedPaths(beforeFacts, afterFacts)) === JSON.stringify(['reviews/gamma.json']),
    changedPaths(beforeFacts, afterFacts).join(','))

  await run({
    op: 'record',
    root: repoDir,
    id: 'delta',
    state: 'needs-review',
    subject: {
      kind: 'requirement-set',
      path: '.agents/requirements/delta.md',
      repo: 'D:/nowhere/other',
      branch: 'caller-branch',
      upstream: 'caller-upstream',
    },
  }, agent, repoDir)
  const callerItem = JSON.parse(readFileSync(join(repoDir, '.agents', 'reviews', 'delta.json'), 'utf8'))

  check("the caller's repository wins over the derived one",
    callerItem.subject?.repo === 'D:/nowhere/other', callerItem.subject?.repo)
  check("the caller's branch wins over the derived one",
    callerItem.subject?.branch === 'caller-branch', callerItem.subject?.branch)
  check("the caller's upstream wins over the derived one",
    callerItem.subject?.upstream === 'caller-upstream', callerItem.subject?.upstream)

  const scanFacts = await run({ op: 'scan', root: repoDir })
  check('the scan names the repository facts of the workspace',
    scanFacts.repository?.branch === 'feature/x' && scanFacts.repository?.upstream === 'main',
    JSON.stringify(scanFacts.repository))

  // Exercise the complete supported integration protocol in a disposable real Git repo.
  git(['checkout', 'main'], repoDir)
  const baseHead = git(['rev-parse', 'HEAD'], repoDir)
  const parent = { id: agent.id, ctx: {}, session: { header: { origin: 'root' } } }
  const workflowCtx = hostCtx({
    agentPresets: { composedPreset: () => 'swarm-coordinator' },
    subagents: { rootOf: value => value },
    workingDirectory: { ensure: async () => repoDir, get: () => repoDir, host: () => undefined },
  })
  const commands = buildReviewCommands(workflowCtx, 'coordinator')
  const execute = (name, args) => tool(commands, name).execute(args, { agent: parent, signal })
  const opening = { id: 'workflow', subject: { kind: 'requirement-set', head: featureRevision },
    criteria: [{ id: 'AC-1', description: 'Verify the candidate', roles: ['reviewer', 'tester'] }] }
  await checkThrows('invalid policy creates no review', () => execute('swarm_review_open', { ...opening, criteria: [{ id: 'AC-1', description: 'bad', roles: ['invalid'] }] }), 'invalid or duplicate criterion')
  const opened = await execute('swarm_review_open', opening)
  check('open publishes matching item and policy', opened.item.state === 'in-review' && readAcceptancePolicy(repoDir, 'workflow')?.criteria[0].id === 'AC-1')
  await checkThrows('duplicate open refuses replacement', () => execute('swarm_review_open', opening), 'already exists')
  await checkThrows('unaccepted integration refuses candidate', () => execute('swarm_review_integrate', { id: 'workflow', sha: featureRevision }), 'currently accepted review')
  check('failed integration leaves HEAD unchanged', git(['rev-parse', 'HEAD'], repoDir) === baseHead)
  // A shared requirement is not a shared verdict. Exercise both arrival orders,
  // interrupted proof, a demonstrated failure, and a retry on the same SHA.
  const scoped = { ...opening, id: 'scoped', criteria: [{ id: 'R2', description: 'Coverage and execution', roles: ['reviewer', 'tester'], checks: [
    { id: 'coverage', role: 'reviewer', description: 'Inspect assertions' },
    { id: 'suite', role: 'tester', description: 'Run suite' },
    { id: 'probe', role: 'tester', description: 'Probe boundaries' },
  ] }] }
  const [requirement] = scoped.criteria
  const [coverage, suite] = requirement.checks
  for (const [label, checks, error] of [
    ['uncovered role', [coverage], 'Missing required role'],
    ['duplicate', [coverage, suite, suite], 'duplicate role check'],
    ['parent collision', [coverage, { ...suite, id: 'R2' }], 'duplicate role check'],
    ['unknown role', [coverage, { ...suite, role: 'developer' }], 'duplicate role check'],
    ['blank', [coverage, { ...suite, description: ' ' }], 'duplicate role check'],
  ]) await checkThrows(label, () => execute('swarm_review_open', { ...scoped, criteria: [{ ...requirement, checks }] }), error)
  await execute('swarm_review_open', scoped)
  const scopedPolicy = readAcceptancePolicy(repoDir, scoped.id)
  const readScoped = () => readItem(repoDir, scoped.id)
  const approve = () => execute('swarm_review_accept', { id: scoped.id, sha: featureRevision })
  const claim = (id, verdict = 'met') => ({ id, verdict, evidence: `fixture: ${id} ${verdict}` })
  const review = verdict => recordReview(repoDir, { id: scoped.id, subject: scoped.subject, state: 'in-review', claims: [claim('coverage', verdict)] },
    { role: 'reviewer', id: reviewer.id, bound: true, policyDigest: scopedPolicy.digest })
  const attest = (...claims) => recordTestEvidence(repoDir, { id: scoped.id, subject: scoped.subject, claims },
    { role: 'tester', id: tester.id, policyDigest: scopedPolicy.digest })
  await checkThrows('cannot attest parent', async () => attest(claim('R2')), 'not assigned')
  await checkThrows('cannot attest peer check', async () => attest(claim('coverage')), 'not assigned')
  attest(claim('suite', 'not-met'))
  review('not-demonstrated')
  check('failure survives peer submission', readScoped().state === 'changes-requested')
  await checkThrows('Tester failure blocks', approve, 'suite (tester): not-met')
  attest(claim('suite'), claim('probe'))
  check('missing static evidence is not a defect', readScoped().state === 'in-review' && readScoped().acceptanceReason.includes('evidence-pending'))
  await checkThrows('missing static evidence blocks', approve, 'coverage (reviewer): not-demonstrated')
  review('met')
  attest(claim('suite'))
  await checkThrows('partial resubmission replaces old claims', approve, 'probe (tester)')
  attest(claim('suite'), claim('probe'))
  check('ready is not accepted', readScoped().state === 'in-review' && readScoped().acceptanceReason === 'ready-for-acceptance')
  await approve()
  const scopedFile = join(repoDir, '.agents', 'requirements', 'scoped.acceptance.json')
  const original = readFileSync(scopedFile, 'utf8')
  writeFileSync(scopedFile, original.replace('Run suite', 'Run extended suite'))
  check('check wording drift invalidates approval', readScoped().state === 'stale')
  await checkThrows('drift blocks integration', () => execute('swarm_review_integrate', { id: scoped.id, sha: featureRevision }), 'currently accepted')
  writeFileSync(scopedFile, original)
  const scopedIntegration = await execute('swarm_review_integrate', { id: scoped.id, sha: featureRevision })
  check('role-scoped integration advances exact SHA and binds policy', scopedIntegration.previousHead === baseHead && scopedIntegration.head === featureRevision && scopedIntegration.policyDigest === scopedPolicy.digest)
  const policy = readAcceptancePolicy(repoDir, 'workflow')
  const claims = [{ id: 'AC-1', verdict: 'met', evidence: 'fixture evidence' }]
  const subject = opening.subject
  recordReview(repoDir, { id: 'workflow', subject, state: 'in-review', claims }, { role: 'reviewer', id: reviewer.id, bound: true, policyDigest: policy.digest })
  await checkThrows('stale policy binding refuses evidence', async () => recordTestEvidence(repoDir, { id: 'workflow', subject, claims }, { role: 'tester', id: tester.id, policyDigest: 'stale' }), 'policy changed since dispatch')
  await checkThrows('unknown criterion refuses evidence', async () => recordTestEvidence(repoDir, { id: 'workflow', subject, claims: [{ ...claims[0], id: 'unknown' }] }, { role: 'tester', id: tester.id }), 'not assigned')
  await checkThrows('missing Tester evidence blocks acceptance', () => execute('swarm_review_accept', { id: 'workflow', sha: featureRevision }), 'AC-1 (tester)')
  recordTestEvidence(repoDir, { id: 'workflow', subject, claims }, { role: 'tester', id: tester.id, policyDigest: policy.digest })
  const accepted = await execute('swarm_review_accept', { id: 'workflow', sha: featureRevision })
  check('independent evidence allows acceptance', accepted.item.state === 'accepted')
  const integration = await execute('swarm_review_integrate', { id: 'workflow', sha: featureRevision })
  const receiptDir = join(repoDir, '.agents', 'integrations')
  const receipt = JSON.parse(readFileSync(join(receiptDir, readdirSync(receiptDir).find(name => name.startsWith('workflow-'))), 'utf8'))
  check('integration advances exact SHA and retains policy and both evidence roles', integration.head === featureRevision && git(['rev-parse', 'HEAD'], repoDir) === featureRevision
    && receipt.item.state === 'accepted' && receipt.policy.digest === policy.digest && receipt.item.roleEvidence.tester.session === tester.id && receipt.item.roleEvidence.reviewer.session === reviewer.id)

  const reviewSources = readdirSync(join(bundleDir, 'tools', 'review'))
    .filter((name) => name.endsWith('.mjs'))
    .map((name) => ({ name, source: readFileSync(join(bundleDir, 'tools', 'review', name), 'utf8') }))
  const gitOwners = reviewSources.filter((entry) => entry.source.includes('child_process'))
  check('one module owns every git call',
    gitOwners.length === 1 && gitOwners[0].name === 'repo.mjs',
    gitOwners.map((entry) => entry.name).join(','))
}

releaseCoordinator()
releaseReviewer()
releaseTester()
rmSync(gitWorkspace, { recursive: true, force: true })
rmSync(workspace, { recursive: true, force: true })

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
