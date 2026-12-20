/**
 * Behavioural suite for the Reviewer preset's tool scope.
 *
 * The worker prompt tells every lane to list the skills that apply before it
 * plans, and the Reviewer preset says the same: "Before you plan, follow the
 * worker handoff's skill discovery rule." A preset that refuses the tool its
 * own prompt names cannot follow the rule, so the discovery tool has to be in
 * the Reviewer's allow-list — and the write tools still have to be out of it.
 *
 * The same round gives the Reviewer the review queue, the graph read and the
 * board read, and denies those three tools to the developer and the tester
 * presets: the queue is the Reviewer's one write, and the board belongs to the
 * Coordinator, which closes every row it opened.
 *
 * The suite mounts the preset against a small fake host and reads the three
 * places the policy acts: the tool guard, the allow-list the agent scope is
 * restricted to, and the deny-list a nested worker scope is restricted to. All
 * three are read, because a preset that allows the tool at the guard and drops
 * it at the agent scope has still denied it.
 *
 * The shipped modules this suite covers:
 *   role-policy.js
 */
import * as rolePolicy from '../role-policy.js'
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
 * @returns {{ guard: (name: string) => string | undefined, restricted: object[], listeners: Map<string, Function[]> }} the mounted preset.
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
    guard: (name) => (guard === null ? 'the preset installed no guard' : guard({ name })),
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

// The other presets: the queue is the Reviewer's, the board the Coordinator's.
for (const role of ['developer', 'tester']) {
  const other = mountRole(role)
  for (const tool of rolePolicy.QUEUE_TOOLS) {
    check(`the ${role} preset refuses ${tool}`,
      other.guard(tool) === rolePolicy.queueDenialMessage(role),
      String(other.guard(tool)))
  }
  check(`the ${role} preset still reads the tree`, other.guard('read') === undefined,
    String(other.guard('read')))
  check(`the ${role} preset still loads a skill`, other.guard('skill') === undefined,
    String(other.guard('skill')))
}

// A nested worker of the other presets drops the same three tools from its
// own scope, not only at the guard.
for (const role of ['developer', 'tester']) {
  const other = mountRole(role)
  const nested = await createAgent(other, 'subagent')
  const deny = nested.at(-1)?.deny ?? []
  for (const tool of rolePolicy.QUEUE_TOOLS) {
    check(`the ${role} worker scope drops ${tool}`, deny.includes(tool),
      JSON.stringify(deny))
  }
}

// The cognition itself: the shipped reviewer role skill tells the Reviewer
// what the queue is and how it may use it. These checks read the shipped file
// as text, so a cut that drops a rule is visible here.
const root = fileURLToPath(new URL('..', import.meta.url))
const reviewerRole = readFileSync(`${root}/skills/roles/reviewer.md`, 'utf8')
// The shipped file is hard-wrapped, so a phrase check runs against the text
// with its line breaks collapsed: a re-wrap is not a change of the rule.
const flat = reviewerRole.replace(/\s+/g, ' ')

// The queue is named exactly once, in the one sentence that names it.
check('the reviewer role skill names the queue exactly once',
  (reviewerRole.match(/swarm_review/g) ?? []).length === 1,
  String((reviewerRole.match(/swarm_review/g) ?? []).length))
// The shipped prompt names the queue.
check('the shipped reviewer role skill names the queue',
  flat.includes('swarm_review'))

// The four ops, and when each is used.
for (const op of ['scan', 'list', 'show', 'record']) {
  check(`the reviewer role skill names the ${op} op`, reviewerRole.includes(`\`${op}\``))
}
check('the reviewer role skill says what scan does',
  flat.includes('`scan` proposes') && reviewerRole.includes('writes nothing'))
check('the reviewer role skill says what list does',
  flat.includes('`list` returns every item'))
check('the reviewer role skill says what show does',
  flat.includes('`show` returns one item'))
check('the reviewer role skill says what record does',
  flat.includes('`record` writes your claims'))
check('the reviewer role skill takes the id from scan or list first',
  flat.includes('Take the id from `scan` or `list`'))

// The item's shape and the fields the Reviewer supplies.
check('the reviewer role skill names the claim fields',
  flat.includes('Record one claim per criterion with its requirement id, verdict, and evidence'))
check('the reviewer role skill names the finding fields',
  flat.includes('Give each finding an id, a summary, and one of the three queue severities'))

// The four claim verdicts, and their relation to the report's own verdicts.
for (const verdict of ['met', 'not-met', 'not-demonstrated', 'not-in-scope']) {
  check(`the reviewer role skill names the ${verdict} claim verdict`,
    flat.includes(`\`${verdict}\``))
}
check('the reviewer role skill maps pass to met',
  flat.includes('`met` for a pass'))
check('the reviewer role skill maps fail to not-met',
  flat.includes('`not-met` for a fail'))
check('the reviewer role skill maps unverified to not-demonstrated',
  flat.includes('`not-demonstrated` for unverified'))
check('the reviewer role skill maps an out-of-scope criterion to not-in-scope',
  flat.includes('`not-in-scope` for a criterion outside this candidate'))

// The three queue severities, and the report's own fourth severity.
check('the reviewer role skill names the three queue severities',
  flat.includes('`blocking`, `material`, or `non-blocking`'))
check('the reviewer role skill keeps an out-of-scope criterion out of the severities',
  flat.includes('is a claim verdict, not a finding severity'))
check("the reviewer role skill keeps the report's four severities",
  flat.includes('**blocking**, **material**, **non-blocking**, or **out of scope**'))
check("the reviewer role skill keeps the report's own verdicts",
  flat.includes('State pass, fail, or unverified.'))

// The states, and who moves them.
check('the reviewer role skill names the in-review state',
  flat.includes('`in-review`'))
check('the reviewer role skill names the changes-requested state',
  flat.includes('`changes-requested`'))
check('the reviewer role skill holds changes-requested for a blocking or material finding',
  flat.includes('`changes-requested` when you hold a blocking or material finding'))
check("the reviewer role skill leaves accepted to the Coordinator",
  flat.includes("`accepted` is the Coordinator's"))
// The other two states of the queue: the Reviewer reads them and passes neither.
check('the reviewer role skill names the two states it never passes',
  flat.includes('you pass neither `needs-review` nor `stale`')
  && reviewerRole.includes('`needs-review`') && reviewerRole.includes('`stale`'))

// The one write.
check('the reviewer role skill keeps the read-only rule',
  flat.includes('Do not edit files, run candidate code, or install dependencies'))
check('the reviewer role skill names the one file it may write',
  flat.includes('the one file you may write is the queue item')
  && reviewerRole.includes('`<root>/.agents/reviews/<id>.json`'))

// The board row.
check('the reviewer role skill names the board read',
  flat.includes('`swarm_task`') && reviewerRole.includes('(`list` or `get`)'))
check('the reviewer role skill never claims, completes or releases a row',
  flat.includes('you never claim, complete, or release one'))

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
