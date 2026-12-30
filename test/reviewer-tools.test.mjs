/**
 * Behavioural suite for the Reviewer preset's tool scope.
 *
 * The worker prompt tells every lane to list the skills that apply before it
 * plans, and the Reviewer preset points at the same rule: "Use the worker
 * handoff's skill discovery rule as you plan." A preset that refuses the tool its
 * own prompt names cannot follow the rule, so the discovery tool has to be in
 * the Reviewer's allow-list — and the write tools still have to be out of it.
 *
 * The same round gives the Reviewer the review queue, the graph read and the
 * board read. The reviewer also owns one queue item; its opening states that
 * write instead of claiming it never edits a file.
 *
 * The suite mounts the preset against a small fake host and reads the three
 * places the policy acts: the tool guard, the allow-list the agent scope is
 * restricted to, and the deny-list a nested worker scope is restricted to. All
 * three are read, because a preset that allows the tool at the guard and drops
 * it at the agent scope has still denied it.
 *
 * The shipped modules this suite covers:
 *   role-policy.js
 *   tools/review/item.mjs
 */
import * as rolePolicy from '../role-policy.js'
import { SEVERITIES, VERDICTS, STATES } from '../tools/review/item.mjs'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const checks = []
let failures = 0

/**
 * Record one check.
 * @param {string} name - what the check proves.
 * @param {boolean} ok - whether it held.
 * @param {string} [detail] - what was seen, when it did not hold.
 */
function check(name, ok, detail = '') {
  checks.push({ name, ok: Boolean(ok), detail })
  if (!ok) failures += 1
}

/**
 * Mount a preset against a fake host.
 *
 * The fake host keeps the things the preset acts through: the guard it
 * installs and the listeners it registers. Nothing else of the host is used by
 * the reviewer path.
 * @param {string} role - the role the preset serves.
 * @returns {{ guard: (name: string, args?: object) => string | undefined, restricted: object[], listeners: Map<string, Function[]> }} the mounted preset.
 */
function mountRole(role) {
  const listeners = new Map()
  const restricted = []
  let guard = null
  const ctx = {
    tools: {
      guard: (predicate) => { guard = predicate },
      restrict: (options) => { restricted.push(options); return () => {} },
    },
    effect: (callback) => {
      const release = callback()
      return typeof release === 'function' ? release : () => {}
    },
    on: (event, listener) => {
      const registered = listeners.get(event) ?? []
      registered.push(listener)
      listeners.set(event, registered)
    },
  }
  rolePolicy.apply(ctx, { role })
  return {
    guard: (name, args) => (guard === null ? 'the preset installed no guard' : guard({ name, arguments: args })),
    restricted,
    listeners,
  }
}

/**
 * The tools an agent has before the preset restricts them.
 * @returns {Array<{ name: string }>} the tools.
 */
function availableTools() {
  return [
    { name: 'read' },
    { name: 'grep' },
    { name: 'glob' },
    { name: 'skill' },
    { name: 'swarm_skills' },
    { name: 'swarm_review' },
    { name: 'swarm_graph' },
    { name: 'swarm_task' },
    { name: 'write' },
    { name: 'bash' },
  ]
}

let agentCount = 0

/**
 * Announce one agent to the mounted preset.
 *
 * Every agent carries its own id: the role registry records the role per agent
 * id, so two presets announcing the same id is a conflict, not a second agent.
 * @param {object} scope - the mounted preset.
 * @param {string} [origin] - the session origin the agent carries.
 * @returns {Promise<object[]>} the allow-lists the agent scope was restricted to.
 */
async function createAgent(scope, origin = 'main') {
  const allowed = []
  agentCount += 1
  const agent = {
    id: `preset-agent-${agentCount}`,
    session: { header: { origin } },
    ctx: {
      tools: {
        getAll: () => availableTools(),
        restrict: (options) => {
          allowed.push(options)
          scope.restricted.push(options)
          return () => {}
        },
      },
      effect: (callback) => {
        const release = callback()
        return typeof release === 'function' ? release : () => {}
      },
    },
  }
  for (const listener of scope.listeners.get('agent/created') ?? []) {
    await listener({ agent, source: 'startup' })
  }
  return allowed
}

const scope = mountRole('reviewer')

// The guard: what the Reviewer may call at all.
check('the Reviewer preset may call swarm_skills', scope.guard('swarm_skills') === undefined,
  String(scope.guard('swarm_skills')))
check('the Reviewer preset still reads the tree', scope.guard('read') === undefined,
  String(scope.guard('read')))
check('the Reviewer preset still loads a skill', scope.guard('skill') === undefined,
  String(scope.guard('skill')))
check('the Reviewer preset still refuses a write tool',
  typeof scope.guard('write') === 'string' && scope.guard('write').length > 0,
  String(scope.guard('write')))

// The queue: the Reviewer gets the queue, the graph and the board.
for (const tool of rolePolicy.QUEUE_TOOLS) {
  check(`the Reviewer preset may call ${tool}`, scope.guard(tool) === undefined,
    String(scope.guard(tool)))
}

// The guard text is pinned, so a change of the message is a failure.
check('the Reviewer refusal is the pinned text',
  scope.guard('write') === rolePolicy.REVIEW_GUARD_MESSAGE,
  String(scope.guard('write')))
check('the Reviewer refusal names the queue and the one write',
  rolePolicy.REVIEW_GUARD_MESSAGE.includes('swarm_review')
  && rolePolicy.REVIEW_GUARD_MESSAGE.includes('.agents/reviews/'),
  rolePolicy.REVIEW_GUARD_MESSAGE)
// The denied set and the guard message agree: every tool the other presets
// are denied is named in the Reviewer's own message.
check('the denied set and the guard message agree',
  rolePolicy.QUEUE_TOOLS.every((tool) => rolePolicy.REVIEW_GUARD_MESSAGE.includes(tool)),
  rolePolicy.QUEUE_TOOLS.join(', '))

// The board: the Reviewer reads its row and never writes one. The refusal is
// the guard's own, and it reads the action the call names rather than
// forbidding it in prose alone.
//
// The four write actions are named here rather than read from the module, so
// a module that drops one of them fails the check that names it instead of
// quietly shrinking the set of checks that run.
const boardWriteActions = ['claim', 'complete', 'release', 'set_dependencies']
for (const action of boardWriteActions) {
  check(`the Reviewer preset refuses the swarm_task ${action} action`,
    scope.guard('swarm_task', { action }) === rolePolicy.BOARD_WRITE_DENIAL_MESSAGE,
    String(scope.guard('swarm_task', { action })))
}
check('the board write actions are the four the board read names',
  rolePolicy.BOARD_WRITE_ACTIONS.join(',') === boardWriteActions.join(','),
  rolePolicy.BOARD_WRITE_ACTIONS.join(','))
check('the board refusal names the tool and the four actions it refuses',
  rolePolicy.BOARD_WRITE_DENIAL_MESSAGE.includes('swarm_task')
  && boardWriteActions.every((action) => rolePolicy.BOARD_WRITE_DENIAL_MESSAGE.includes(action)),
  rolePolicy.BOARD_WRITE_DENIAL_MESSAGE)
for (const action of ['list', 'get']) {
  check(`the Reviewer preset still reads the board with the ${action} action`,
    scope.guard('swarm_task', { action }) === undefined,
    String(scope.guard('swarm_task', { action })))
}
check('the Reviewer preset leaves a board call that names no action to the tool',
  scope.guard('swarm_task', {}) === undefined,
  String(scope.guard('swarm_task', {})))

const allowed = await createAgent(scope)
const allow = allowed.at(-1)?.allow ?? []

// The agent scope: what the Reviewer keeps when the preset masks the rest.
check('the Reviewer agent scope keeps swarm_skills', allow.includes('swarm_skills'),
  JSON.stringify(allow))
check('the Reviewer agent scope still drops the write tools',
  !allow.includes('write') && !allow.includes('bash'),
  JSON.stringify(allow))
for (const tool of rolePolicy.QUEUE_TOOLS) {
  check(`the Reviewer agent scope keeps ${tool}`, allow.includes(tool),
    JSON.stringify(allow))
}

// The other presets: only the worker's own skill-list and execution surfaces
// remain; lane control, worktrees, the queue, the graph and the board are
// refused. The shipped personas state this same set (preset-alignment suite).
for (const role of ['developer', 'tester']) {
  const other = mountRole(role)
  for (const tool of rolePolicy.WORKER_DENIED_TOOLS) {
    check(`the ${role} preset refuses ${tool}`,
      other.guard(tool) === rolePolicy.workerDenialMessage(role),
      String(other.guard(tool)))
  }
  check(`the ${role} preset still reads the tree`, other.guard('read') === undefined,
    String(other.guard('read')))
  check(`the ${role} preset still loads a skill`, other.guard('skill') === undefined,
    String(other.guard('skill')))
}

// A nested worker of the other presets drops the same five primitives from its
// own scope, not only at the guard.
for (const role of ['developer', 'tester']) {
  const other = mountRole(role)
  const nested = await createAgent(other, 'subagent')
  const deny = nested.at(-1)?.deny ?? []
  for (const tool of rolePolicy.WORKER_DENIED_TOOLS) {
    check(`the ${role} worker scope drops ${tool}`, deny.includes(tool),
      JSON.stringify(deny))
  }
  if (role === 'tester') {
    for (const tool of ['team_task_create', 'team_task_update', 'team_task_get']) {
      check(`Tester hides inherited ${tool}`, deny.includes(tool))
      check(`Tester refuses agent-local ${tool}`, Boolean(other.guard(tool)))
    }
    check('Tester retains native Board inventory', !deny.includes('team_task_list') && other.guard('team_task_list') === undefined)
    check('Unbound Tester guard rejects even a local attestation command', other.guard('swarm_review_attest', { claims: [] }) !== undefined
      && other.guard('swarm_review', { op: 'attest' }) !== undefined && other.guard('swarm_review_record') !== undefined && other.guard('swarm_review_accept') !== undefined)
  }
}

// The cognition itself: the shipped reviewer role skill tells the Reviewer
// what the queue is and how it may use it. These checks read the shipped file
// as text, so a cut that drops a rule is visible here.
//
// Every rule is checked against the one sentence that carries it: the
// fragment is a whole clause of that sentence, so a check cannot pass while
// the rule it names is absent, and a re-wrap of the file does not break it.
const root = fileURLToPath(new URL('..', import.meta.url))
const reviewerRole = readFileSync(`${root}/skills/roles/reviewer.md`, 'utf8')
// The shipped file is hard-wrapped, so a phrase check runs against the text
// with its line breaks collapsed: a re-wrap is not a change of the rule.
const flat = reviewerRole.replace(/\s+/g, ' ')

// Each entry is [what the check proves, the clause of the sentence that
// carries the rule].
const shippedRules = [
  ['the reviewer role skill states that the review is read-only',
    'You provide a read-only review.'],
  ['the reviewer role skill keeps the read-only rule',
    'Never edit the candidate, run its code or install dependencies'],
  ['the reviewer role skill states its one queue-item write',
    'Your one write is the queue item under `.agents/reviews/`.'],
  ['the reviewer role skill follows the skill discovery rule',
    "Use the worker handoff's skill discovery rule as you plan."],
  ['the reviewer role skill reads the brief and the exact candidate',
    'Read the brief, requirements and the exact candidate SHA'],
  ['the reviewer role skill blocks a candidate it cannot confirm',
    'confirm the source or diff matches it, or report blocked'],
  ['the reviewer role skill follows the changed paths and their callers',
    'Follow every changed path that can affect behavior and callers'],
  ['the reviewer role skill reviews against the requested behavior',
    'Review against the requested behavior and contracts'],
  ['the reviewer role skill separates a defect from a concern',
    'Separate a defect from a speculative concern'],
  ['the reviewer role skill classifies a finding with the three queue severities',
    'Classify each finding as **blocking**, **material** or **non-blocking**'],
  ['the reviewer role skill gives a finding a location, evidence, impact and fix',
    'with location, evidence, impact and the smallest fix'],
  ["the reviewer role skill states its own verdict",
    'State pass, fail or unverified.'],
  ['the reviewer role skill orders the findings and names what it did not check',
    'List findings in severity order, then requirement coverage and what you did not check'],
  ['the reviewer role skill closes the report with the skill candidate',
    'The skill candidate (name, practice, home) or `none` closes the report'],
  ['the reviewer role skill leaves acceptance to the Coordinator',
    'The Coordinator owns acceptance and routes fixes'],
  ['the reviewer role skill names the queue',
    '`swarm_review` is the read-only review queue'],
  ['the reviewer role skill names the three read-only ops',
    '`op` takes `scan`, `list`, `show`'],
  ['the reviewer role skill says what scan does',
    '`scan` proposes requirement sets and reports, writes nothing'],
  ['the reviewer role skill says what list does',
    '`list` returns every item and counts per state'],
  ['the reviewer role skill says what show does',
    '`show` returns one item with its claims and findings'],
  ['the reviewer role skill uses a host-bound record command',
    'use `swarm_review_record` with `claims` and `findings` only'],
  ['the reviewer role skill leaves binding to the Host',
    'the Host supplies ID, SHA and state'],
  ['the reviewer role skill names the claim fields',
    'Record one claim per assigned criterion with its `id`, `verdict` and `evidence`'],
  ['the reviewer submits a check rather than its parent',
    'When `requirementId` is present, cite it in the report but submit the check `id`'],
  ['the reviewer role skill maps a pass to met',
    '`met` for a pass'],
  ['the reviewer role skill maps a fail to not-met',
    '`not-met` for a fail'],
  ['the reviewer role skill maps unverified to not-demonstrated',
    '`not-demonstrated` for unverified'],
  ['the reviewer role skill maps an out-of-scope criterion to a not-in-scope claim and no finding',
    '`not-in-scope` for a criterion outside the candidate, a claim that produces no finding'],
  ['the reviewer role skill names the finding fields',
    'Give each finding an id, a summary, one of three severities'],
  ['the reviewer role skill names the three queue severities',
    '**blocking**, **material** or **non-blocking**'],
  ['the reviewer role skill requires the finding open flag', 'a boolean `open`'],
  ['the reviewer role skill does not invent title or subject', 'the Host supplies ID, SHA and state'],
  ['the reviewer role skill reports rather than writes when unbound', 'Unbound delegated reviewers report to the Coordinator instead of writing'],
  ['the reviewer role skill leaves state derivation to the Host', 'The Host derives `in-review` or `changes-requested` from the verdicts and findings'],
  ["the reviewer role skill leaves accepted to the Coordinator",
    "`accepted` is the Coordinator's"],
  ['the reviewer role skill names the one file it may write',
    'Your one write is a file, `<root>/.agents/reviews/<id>.json`'],
  ['the reviewer reads only an explicitly assigned board row',
    'Only if the brief explicitly assigns a Board task ID, read that row with `swarm_task` (`list` or `get`) and report its ID'],
  ['timeline and queue IDs do not trigger a board lookup',
    'Never infer it from Timeline tasks, roles, review or check IDs. Without a Board assignment, skip the lookup and follow the bound checks or unbound brief'],
  ['the reviewer role skill never writes a board row',
    'you never claim, complete, release or set_dependencies'],
]

for (const [name, fragment] of shippedRules) {
  check(name, flat.includes(fragment), fragment)
}

check('the reviewer role skill does not ask for caller-supplied subject metadata',
   !flat.includes('its `subject`') && flat.includes('the Host supplies ID, SHA and state'), flat)

// The trigger line in the frontmatter says when the skill applies, so a
// reworded trigger is visible here too.
check('the reviewer role skill states when it applies',
  flat.includes('a read-only defect and risk review of a candidate revision or diff'),
  'a read-only defect and risk review of a candidate revision or diff')

// Bound specialists have a separate evidence command instead of repeating identifiers.
check('the reviewer role skill distinguishes the queue and bound record command',
  flat.includes('`swarm_review` is the read-only review queue') && flat.includes('use `swarm_review_record` with `claims` and `findings` only'), flat)
// One vocabulary: the queue takes three severities, so the report's own
// fourth severity has no place in the file.
check('the reviewer role skill offers no fourth severity',
  !/out[\s-]of[\s-]scope/i.test(flat),
  String(flat.match(/out[\s-]of[\s-]scope/i)?.[0] ?? 'none'))

// The prompt's vocabulary is the queue's vocabulary. The tool's own arrays
// decide what a Reviewer may write, so these checks compare the words the
// shipped prompt uses with the arrays the tool exports: a tool that drops a
// severity fails here instead of leaving the prompt quietly wrong.
const queueSeverities = ['blocking', 'material', 'non-blocking']
const queueVerdicts = ['met', 'not-met', 'not-demonstrated', 'not-in-scope']
const queueStates = ['needs-review', 'in-review', 'changes-requested', 'accepted', 'stale']
const queueSubjectKinds = ['requirement-set', 'reviewer-report']
check('the reviewer role skill names the severities the queue accepts',
  queueSeverities.join(',') === SEVERITIES.join(',')
  && queueSeverities.every((severity) => flat.includes(`**${severity}**`)),
  `${queueSeverities.join(',')} / ${SEVERITIES.join(',')}`)
check('the reviewer role skill names the verdicts the queue accepts',
  queueVerdicts.join(',') === VERDICTS.join(',')
  && queueVerdicts.every((verdict) => flat.includes(`\`${verdict}\``)),
  `${queueVerdicts.join(',')} / ${VERDICTS.join(',')}`)
check('the reviewer role skill names the states derived from review evidence',
  queueStates.join(',') === STATES.join(',')
  && ['in-review', 'changes-requested', 'accepted'].every((state) => flat.includes(`\`${state}\``)),
  `${queueStates.join(',')} / ${STATES.join(',')}`)
check('the reviewer role skill does not reintroduce subject construction',
  queueSubjectKinds.every((kind) => !flat.includes(`\`${kind}\``)),
  `${queueSubjectKinds.join(',')}`)

console.log(`SUITE CHECKS: ${checks.length}`)
if (failures > 0) {
  console.log(`FAILED ${failures} of ${checks.length} checks`)
  for (const entry of checks) {
    if (entry.ok) continue
    console.log(`  FAIL ${entry.name}${entry.detail ? ` — ${entry.detail}` : ''}`)
  }
  process.exitCode = 1
} else {
  console.log(`ALL CHECKS PASSED (${checks.length})`)
}
