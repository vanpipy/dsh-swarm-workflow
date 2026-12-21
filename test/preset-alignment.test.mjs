// The B-1 round's preset alignment: each preset's persona and role skill say
// which bundle primitives it uses, and the role policy enforces that boundary.
//
// The suite mounts every preset against a small fake host and reads its guard,
// the allow-list it gives a Reviewer agent, and the deny-list it gives a nested
// Developer or Tester worker. It then reads the shipped personas and role
// skills as text. Every expected value is written here independently of the
// module, so weakening the module cannot silently weaken the check.
import * as rolePolicy from '../role-policy.js'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const checks = []
let failures = 0

/**
 * Record one check.
 * @param {string} name - what the check proves.
 * @param {boolean} ok - whether it held.
 * @param {string} [detail] - what was seen.
 * @returns {void}
 */
function check(name, ok, detail = '') {
  checks.push({ name, ok: Boolean(ok), detail })
  if (!ok) failures += 1
}

/**
 * One shipped file with LF line endings.
 * @param {string} relative - path from the repository root.
 * @returns {string} the text.
 */
function read(relative) {
  return readFileSync(join(root, relative), 'utf8').replace(/\r\n/g, '\n')
}

/**
 * Collapse all whitespace so a hard-wrapped sentence reads as one line.
 * @param {string} text - the text.
 * @returns {string} the collapsed text.
 */
function collapse(text) {
  return text.replace(/\s+/g, ' ').trim()
}

/** The six model-facing primitives in the plugin's registry order. */
const BUNDLE = ['swarm_worktree', 'swarm_task', 'swarm_graph', 'swarm_child', 'swarm_review', 'swarm_skills']
const SPECIALISTS = ['swarm_delegate_developer', 'swarm_delegate_reviewer', 'swarm_delegate_tester']
const REVIEW_NATIVE = ['read', 'grep', 'glob', 'skill']
const REVIEW_ALLOWED = new Set([...REVIEW_NATIVE, 'swarm_skills', 'swarm_review', 'swarm_graph', 'swarm_task'])

/**
 * Mount a role preset against a fake host.
 * @param {string} role - the preset role.
 * @returns {{ guard: Function | null, restrictions: object[], listeners: Map<string, Function[]> }} the mount.
 */
function mount(role) {
  const listeners = new Map()
  const restrictions = []
  let guard = null
  const ctx = {
    tools: {
      guard: (predicate) => { guard = predicate },
      restrict: (options) => { restrictions.push(options); return () => {} },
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
    // No guard installed means the host may call the tool: the Coordinator
    // relies on that for all six primitives.
    refusal: (name, args) => (guard === null ? undefined : guard({ name, arguments: args })),
    restrictions,
    listeners,
  }
}

/**
 * Announce one agent to a mounted preset and return the restrictions its scope received.
 * @param {ReturnType<typeof mount>} scope - the mounted preset.
 * @param {{ origin?: string, source?: string }} [options] - session origin and creation source.
 * @returns {Promise<object[]>} restrictions sent to the agent's tool scope.
 */
let agentCount = 0
async function announce(scope, { origin = 'main', source = 'startup' } = {}) {
  agentCount += 1
  const available = [...REVIEW_NATIVE, 'write', 'edit', 'bash', 'pwsh', ...SPECIALISTS, ...BUNDLE]
  const received = []
  const agent = {
    id: `preset-alignment-agent-${agentCount}`,
    session: { header: { origin } },
    ctx: {
      tools: {
        getAll: () => available.map((name) => ({ name })),
        restrict: (options) => { received.push(options); return () => {} },
      },
      effect: (callback) => {
        const release = callback()
        return typeof release === 'function' ? release : () => {}
      },
    },
  }
  for (const listener of scope.listeners.get('agent/created') ?? []) {
    await listener({ agent, source })
  }
  return received
}

// B11-1: the guard answers, role by role, for every bundle primitive.
const allowedByRole = {
  coordinator: new Set(BUNDLE),
  reviewer: new Set(['swarm_task', 'swarm_graph', 'swarm_review', 'swarm_skills']),
  developer: new Set(['swarm_skills']),
  tester: new Set(['swarm_skills']),
}
const mounted = Object.fromEntries(Object.keys(allowedByRole).map((role) => [role, mount(role)]))
for (const role of Object.keys(allowedByRole)) {
  for (const tool of BUNDLE) {
    const expected = allowedByRole[role].has(tool)
    const refusal = mounted[role].refusal(tool)
    check(`B11-1 the ${role} guard ${expected ? 'allows' : 'refuses'} ${tool}`,
      expected ? refusal === undefined : typeof refusal === 'string' && refusal.length > 0,
      String(refusal))
  }
}

// B11-2: the refusals name the role and the boundary. These literals are the
// contract a model reads when it calls a refused tool.
const expectedReviewerRefusal = 'The Swarm Reviewer may only read, search, load and list skills, read the graph (swarm_graph), read the board (swarm_task), and record its review in the queue (swarm_review), which writes one item file under .agents/reviews/.'
const expectedWorkerRefusal = (role) => `The Swarm ${role} may call only swarm_skills among the bundle primitives. It refuses swarm_child and swarm_worktree because a delegated lane does not control lanes or create lane worktrees; it refuses swarm_review, swarm_graph and swarm_task because the Coordinator owns them and the Reviewer shares them.`
for (const tool of ['swarm_child', 'swarm_worktree']) {
  check(`B11-2 the Reviewer refusal for ${tool} names its permitted work`,
    mounted.reviewer.refusal(tool) === expectedReviewerRefusal, String(mounted.reviewer.refusal(tool)))
}
for (const role of ['developer', 'tester']) {
  const refusals = rolePolicy.WORKER_DENIED_TOOLS.map((tool) => mounted[role].refusal(tool))
  check(`B11-2 the ${role} refusal states the five refused primitives and the one permitted`,
    refusals.every((refusal) => refusal === expectedWorkerRefusal(role)), JSON.stringify(refusals))
}

// The Reviewer's existing native read tools stay, and its preset still refuses
// write tools and the Coordinator's dispatch tools.
check('B11-1 the Reviewer preset still allows its native read tools',
  REVIEW_NATIVE.every((name) => mounted.reviewer.refusal(name) === undefined),
  JSON.stringify(REVIEW_NATIVE.map((name) => String(mounted.reviewer.refusal(name)))))
check('B11-1 the Reviewer preset still refuses write tools and specialist dispatch',
  [...SPECIALISTS, 'write', 'edit', 'bash', 'pwsh'].every((name) => mounted.reviewer.refusal(name) === expectedReviewerRefusal),
  JSON.stringify([...SPECIALISTS, 'write', 'edit', 'bash', 'pwsh'].map((name) => String(mounted.reviewer.refusal(name)))))

// B11-3: mounted agent scopes enforce the same boundary, not only the guard.
const reviewerScopes = await announce(mounted.reviewer, { origin: 'subagent' })
const reviewerAllow = reviewerScopes.at(-1)?.allow ?? []
check('B11-3 a Reviewer agent scope keeps exactly its eight read and queue tools',
  reviewerAllow.length === REVIEW_ALLOWED.size && reviewerAllow.every((name) => REVIEW_ALLOWED.has(name)),
  JSON.stringify(reviewerAllow))
for (const role of ['developer', 'tester']) {
  const scopes = await announce(mounted[role], { origin: 'subagent' })
  const deny = scopes.at(-1)?.deny ?? []
  const expectedDeny = [...SPECIALISTS, 'swarm_child', 'swarm_worktree', 'swarm_review', 'swarm_graph', 'swarm_task']
  check(`B11-3 a nested ${role} worker scope drops lane control, worktrees, the shared three and specialist dispatch`,
    deny.length === expectedDeny.length && expectedDeny.every((name) => deny.includes(name)),
    JSON.stringify(deny))
}
const coordinatorMount = mount('coordinator')
const coordinatorScopes = await announce(coordinatorMount, { origin: 'main', source: 'resume' })
check('B11-1 the Coordinator root keeps every host tool without a scope restriction',
  coordinatorMount.restrictions.length === 0 && coordinatorScopes.length === 0,
  JSON.stringify([...coordinatorMount.restrictions, ...coordinatorScopes]))
check('B11-3 the worker-denied set is exactly the five primitives outside the Reviewer boundary',
  rolePolicy.WORKER_DENIED_TOOLS.length === 5
  && ['swarm_child', 'swarm_worktree', 'swarm_review', 'swarm_graph', 'swarm_task'].every((name) => rolePolicy.WORKER_DENIED_TOOLS.includes(name))
  && !rolePolicy.WORKER_DENIED_TOOLS.includes('swarm_skills'),
  JSON.stringify(rolePolicy.WORKER_DENIED_TOOLS))

// B11-4: the shipped personas state the same boundary the code enforces.
const patch = read('cordis.patch.yml')
const personas = new Map()
let currentPreset = null
let prefixIndent = null
for (const line of patch.split('\n')) {
  const preset = line.match(/^\s*-\s+id:\s+(preset-swarm-[a-z]+)\s*$/)
  if (preset) {
    currentPreset = preset[1].replace('preset-swarm-', '')
    personas.set(currentPreset, [])
    prefixIndent = null
    continue
  }
  if (currentPreset === null) continue
  if (prefixIndent !== null) {
    const indent = line.match(/^ */)[0].length
    if (line.trim().length > 0 && indent > prefixIndent) {
      personas.get(currentPreset).push(line.trim())
      continue
    }
    prefixIndent = null
  }
  if (/^\s+prefix:\s*>-\s*$/.test(line)) {
    prefixIndent = line.match(/^ */)[0].length
  }
}
for (const [role, lines] of personas) personas.set(role, collapse(lines.join(' ')))
check('B11-4 the shipped patch declares a persona for all four presets',
  [...personas.keys()].sort().join(',') === 'coordinator,developer,reviewer,tester'
  && [...personas.values()].every((text) => text.startsWith('You are the Swarm ')),
  JSON.stringify([...personas.entries()]))

const coordinatorPersona = personas.get('coordinator') ?? ''
check('B11-4 the Coordinator persona may call every bundle primitive and names its four duties',
  coordinatorPersona.includes('You may call every bundle primitive.')
  && ['swarm_task', 'swarm_review', 'swarm_graph', 'swarm_child'].every((name) => coordinatorPersona.includes(name)),
  coordinatorPersona)
check('B11-4 the Coordinator persona reserves the board, queue and graph to the Coordinator and Reviewer',
  coordinatorPersona.includes('You own the board (swarm_task), the review queue (swarm_review), the graph (swarm_graph) and child-lane control (swarm_child); only you and the Reviewer may use the first three.'),
  coordinatorPersona)
const developerPersonaClause = 'Your preset permits only swarm_skills among the bundle primitives and refuses swarm_child, swarm_worktree, swarm_review, swarm_graph and swarm_task.'
const testerPersonaClause = 'Among the bundle primitives your preset permits only swarm_skills and refuses swarm_child, swarm_worktree, swarm_review, swarm_graph and swarm_task.'
const workerPersonaClauses = { developer: developerPersonaClause, tester: testerPersonaClause }
for (const [role, clause] of Object.entries(workerPersonaClauses)) {
  const persona = personas.get(role) ?? ''
  check(`B11-4 the ${role} persona names the one permitted primitive and the five it refuses`,
    persona.includes(clause), persona)
}
const reviewerPersona = personas.get('reviewer') ?? ''
const reviewerToolsClause = 'Your only tools are read, grep, glob, skill, swarm_skills, swarm_task, swarm_graph and swarm_review.'
const personaTools = reviewerPersona.match(/Your only tools are (.*?)\. /)?.[1]?.split(/, | and /) ?? []
check('B11-4 the Reviewer persona lists exactly its eight tools and no lane control',
  reviewerPersona.includes(reviewerToolsClause)
  && personaTools.length === 8 && personaTools.every((name) => REVIEW_ALLOWED.has(name))
  && !reviewerPersona.includes('swarm_child') && !reviewerPersona.includes('swarm_worktree'),
  reviewerPersona)
check('B11-4 the Reviewer persona states its one queue write and that fixes return to the Coordinator',
  reviewerPersona.includes('Your only write is your queue item under .agents/reviews/; return fixes to the Coordinator.'),
  reviewerPersona)

// B11-4 / B11-6: the role skills carry the cognition and stay inside their ceilings.
const coordinatorRole = read('skills/roles/coordinator.md')
const flatCoordinator = collapse(coordinatorRole)
check('B11-4 the Coordinator role skill owns swarm_child once and names all six primitives',
  (coordinatorRole.match(/swarm_child/g) ?? []).length === 1 && BUNDLE.every((name) => flatCoordinator.includes(name)),
  flatCoordinator)
check('B11-4 the Coordinator role skill maps its tools and names the target and message fields',
  flatCoordinator.includes('Yours are all six bundle primitives: `swarm_child` controls your child lanes (`list`, `steer`, `stop`), `swarm_task` the board, `swarm_review` the queue, `swarm_graph` coverage; `swarm_worktree` and `swarm_skills` stay available too. `list` shows each child and its session id; `steer` sends the child named by `target` the instruction in `message`; `stop` cancels that child.'),
  flatCoordinator)
check('B11-4 the Coordinator role skill says only a continuable lane can be steered and others can be stopped',
  flatCoordinator.includes('Only a continuable (`subagent`) lane can be steered; a one-shot or external lane can only be stopped.'),
  flatCoordinator)
check('B11-4 the Coordinator role skill says an absent target is an error, not a no-op',
  flatCoordinator.includes('Read ids from `list`: an absent target is an error, not a no-op.'),
  flatCoordinator)
const plain = (text) => collapse(text).replaceAll('`', '')
const developerRole = plain(read('skills/roles/developer.md'))
const testerRole = plain(read('skills/roles/tester.md'))
check('B11-4 the Developer role skill states the same worker boundary as its persona',
  developerRole.includes(developerPersonaClause), developerRole)
check('B11-4 the Tester role skill states the same worker boundary as its persona',
  testerRole.includes(testerPersonaClause), testerRole)
const reviewerRole = collapse(read('skills/roles/reviewer.md'))
check('B11-4 the Reviewer role skill opens with the read-only boundary and its single allowed write',
  reviewerRole.includes('You provide a read-only review. Inspect the revision, its diff and contracts. Never edit the candidate, run its code or install dependencies. Your one write is the queue item under `.agents/reviews/`.'),
  reviewerRole)

const ceilings = {
  'skills/roles/coordinator.md': 4754,
  'skills/roles/developer.md': 2732,
  'skills/roles/tester.md': 2683,
  'skills/roles/reviewer.md': 2900,
}
for (const [file, ceiling] of Object.entries(ceilings)) {
  const size = Buffer.byteLength(read(file), 'utf8')
  check(`B11-6 ${file} stays within its pre-round size of ${ceiling} bytes`, size <= ceiling, `${size} bytes`)
}

for (const entry of checks) {
  if (!entry.ok) console.log(`FAILED: ${entry.name}${entry.detail ? ` (${entry.detail})` : ''}`)
}
console.log(`SUITE CHECKS: ${checks.length}`)
if (failures === 0) console.log('ALL CHECKS PASSED')
else console.log(`CHECKS FAILED: ${failures}`)
process.exit(failures === 0 ? 0 : 1)
