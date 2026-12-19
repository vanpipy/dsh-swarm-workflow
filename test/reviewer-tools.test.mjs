/**
 * Behavioural suite for the Reviewer preset's tool scope.
 *
 * The worker prompt tells every lane to list the skills that apply before it
 * plans, and the Reviewer preset says the same: "Before you plan, follow the
 * worker handoff's skill discovery rule." A preset that refuses the tool its
 * own prompt names cannot follow the rule, so the discovery tool has to be in
 * the Reviewer's allow-list — and the write tools still have to be out of it.
 *
 * The suite mounts the preset against a small fake host and reads the two
 * places the policy acts: the tool guard, and the allow-list the agent scope
 * is restricted to. Both are read, because a preset that allows the tool at
 * the guard and drops it at the agent scope has still denied it.
 *
 * The shipped modules this suite covers:
 *   role-policy.js
 */
import * as rolePolicy from '../role-policy.js'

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
 * Mount the Reviewer preset against a fake host.
 *
 * The fake host keeps the two things the preset acts through: the guard it
 * installs and the listeners it registers. Nothing else of the host is used
 * by the reviewer path.
 * @returns {{ guard: (name: string) => string | undefined, restricted: object[], listeners: Map<string, Function[]> }} the mounted preset.
 */
function mountReviewer() {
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
  rolePolicy.apply(ctx, { role: 'reviewer' })
  return {
    guard: (name) => (guard === null ? 'the preset installed no guard' : guard({ name })),
    restricted,
    listeners,
  }
}

/**
 * The tools a reviewer agent has before the preset restricts them.
 * @returns {Array<{ name: string }>} the tools.
 */
function availableTools() {
  return [
    { name: 'read' },
    { name: 'grep' },
    { name: 'glob' },
    { name: 'skill' },
    { name: 'swarm_skills' },
    { name: 'write' },
    { name: 'bash' },
  ]
}

/**
 * Announce one agent to the mounted preset.
 * @param {object} scope - the mounted preset.
 * @returns {Promise<object[]>} the allow-lists the agent scope was restricted to.
 */
async function createAgent(scope) {
  const allowed = []
  const agent = {
    id: 'reviewer-agent',
    session: { header: { origin: 'main' } },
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

const scope = mountReviewer()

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

const allowed = await createAgent(scope)
const allow = allowed.at(-1)?.allow ?? []

// The agent scope: what the Reviewer keeps when the preset masks the rest.
check('the Reviewer agent scope keeps swarm_skills', allow.includes('swarm_skills'),
  JSON.stringify(allow))
check('the Reviewer agent scope still drops the write tools',
  !allow.includes('write') && !allow.includes('bash'),
  JSON.stringify(allow))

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
