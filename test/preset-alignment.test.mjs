// The B-1 round's preset alignment: each preset's persona and role skill say
// which bundle primitives it uses, and the role policy enforces that boundary.
//
// The suite mounts every preset against a small fake host and reads its guard,
// the allow-list it gives a Reviewer agent, and the deny-list it gives a nested
// Developer or Tester worker. It then reads the shipped personas and role
// skills as text. Every expected value is written here independently of the
// module, so weakening the module cannot silently weaken the check.
import * as rolePolicy from '../role-policy.js'
import { createHash } from 'node:crypto'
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

/**
 * Read which role each shipped preset wires to the role-policy plugin.
 *
 * This is deliberately a reader of the small YAML subset the patch uses for
 * plugin entries: an inline `config: { role: ... }` or a block `role:` key.
 * Anything else is reported as a missing role rather than guessed, so the
 * structural check below fails closed on an unreadable wiring.
 * @param {string} patchText - cordis.patch.yml with LF line endings.
 * @returns {Map<string, string[]>} policy role values found in each preset.
 */
function presetPolicyWiring(patchText) {
  const blocks = new Map()
  let preset = null
  let lines = []
  const flush = () => {
    if (preset !== null) blocks.set(preset, lines)
    preset = null
    lines = []
  }
  for (const line of patchText.split('\n')) {
    const opening = line.match(/^    - id:\s+preset-swarm-([a-z]+)\s*$/)
    if (opening) {
      flush()
      preset = opening[1]
      continue
    }
    if (preset === null) continue
    if (/^    - id:\s+\S/.test(line)) {
      flush()
      continue
    }
    lines.push(line)
  }
  flush()

  const wired = new Map()
  for (const [role, block] of blocks) {
    const roles = []
    for (let index = 0; index < block.length; index += 1) {
      const nameLine = block[index].match(/^(\s+)name:\s*(['"]?)dsh-swarm-workflow\/role-policy\2\s*$/)
      if (!nameLine) continue
      const nameIndent = nameLine[1].length
      let found = '<missing-role>'
      for (let cursor = index + 1; cursor < block.length; cursor += 1) {
        const line = block[cursor]
        if (line.trim() === '') continue
        const indent = line.match(/^ */)[0].length
        if (indent < nameIndent) break
        if (indent !== nameIndent) continue
        const config = line.trim().match(/^config:\s*(.*)$/)
        if (!config) continue
        const inline = config[1].match(/^\{\s*role:\s*['"]?([a-z]+)['"]?\s*\}$/)
        if (inline) {
          found = inline[1]
        } else if (config[1].trim() === '') {
          for (let nested = cursor + 1; nested < block.length; nested += 1) {
            const child = block[nested]
            if (child.trim() === '') continue
            const childIndent = child.match(/^ */)[0].length
            if (childIndent <= indent) break
            const mapping = child.trim().match(/^role:\s*['"]?([a-z]+)['"]?\s*$/)
            if (mapping) found = mapping[1]
          }
        }
        break
      }
      roles.push(found)
    }
    wired.set(role, roles)
  }
  return wired
}

/** The six model-facing primitives in the plugin's registry order. */
const BUNDLE = ['swarm_worktree', 'swarm_task', 'swarm_graph', 'swarm_child', 'swarm_review', 'swarm_skills']
const SPECIALISTS = ['swarm_delegate_developer', 'swarm_delegate_reviewer', 'swarm_delegate_tester']
const REVIEW_NATIVE = ['read', 'grep', 'glob', 'skill', 'team_task_list']
const REVIEW_CONTRACT = ['read', 'grep', 'glob', 'skill', 'swarm_skills', 'swarm_review', 'swarm_graph', 'swarm_task', 'team_task_list']
const REVIEW_ALLOWED = new Set(REVIEW_CONTRACT)
// Host tools outside the Reviewer contract. The list deliberately includes
// tools the Reviewer has no business calling even when another preset may,
// as well as tools the Reviewer already refuses through a bundle primitive.
const OTHER_HOST_TOOLS = [
  'write', 'edit', 'bash', 'pwsh', 'read_image', 'write_file', 'edit_file',
  ...SPECIALISTS, 'subagent', 'workflow', 'spawn_teammate', 'spawn_agent',
  'list_agents', 'send_message', 'interrupt_agent', 'wait_agent',
  'team_task_create', 'team_task_get', 'team_task_update',
  'timeline_tree', 'timeline_tasks', 'timeline_pull', 'timeline_read', 'timeline_reply',
  'lsp', 'cua', 'cua_run_code', 'computer_use', 'present', 'search_context', 'compress',
  'swarm_delegate_generic', 'swarm_delegate_coordinator', 'swarm_start_session',
]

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
const available = [...REVIEW_CONTRACT, ...OTHER_HOST_TOOLS, ...BUNDLE.filter((name) => !REVIEW_ALLOWED.has(name))]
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
const justificationCases = JSON.parse(read('test/fixtures/pwsh-justification-cases.json'))
check('historical fixture contains the 39 observed blank-reason calls', justificationCases.length === 39
  && justificationCases.filter(c => c.arm === 'swarm').length === 31
  && justificationCases.every(c => c.name === 'pwsh' && c.arguments.justification === ''))
for (const c of justificationCases.filter(c => c.arm === 'swarm')) {
  const role = c.role.replace('swarm-', '')
  check(`historical ${role} ${c.session} step ${c.step} is not intercepted by the obsolete guard`,
    mounted[role].refusal(c.name, c.arguments) === undefined)
}
for (const role of ['coordinator', 'developer', 'tester']) {
  const guard = mounted[role].refusal
  check(`${role} keeps ordinary pwsh calls and valid escalation unchanged`,
    guard('pwsh', { command: 'git status' }) === undefined
    && guard('pwsh', { sandbox_permissions: 'workspace-write', justification: 'A real denial requires this access.' }) === undefined)
  check(`${role} leaves native argument validation to the Host`,
    guard('pwsh', JSON.stringify({ justification: '  ', sandbox_permissions: 'danger-full-access' })) === undefined
    && guard('read', { justification: '' }) === undefined)
}
check('reviewer retains its read-only denial rather than correction advice',
  mounted.reviewer.refusal('pwsh', { justification: '' }) === rolePolicy.REVIEW_GUARD_MESSAGE)
for (const role of Object.keys(allowedByRole)) {
  for (const tool of BUNDLE) {
    const expected = allowedByRole[role].has(tool)
    const refusal = mounted[role].refusal(tool)
    check(`B11-1 the ${role} guard ${expected ? 'allows' : 'refuses'} ${tool}`,
      expected ? refusal === undefined : typeof refusal === 'string' && refusal.length > 0,
      String(refusal))
  }
}

// B11-1 closure: the exported allow-list is independently pinned in full, so
// admitting any ninth name fails even when that name is absent from every
// other check in this file.
check('B11-1 the exported Reviewer allow-list equals its nine-name contract',
  JSON.stringify(rolePolicy.REVIEW_TOOLS) === JSON.stringify(REVIEW_CONTRACT),
  JSON.stringify(rolePolicy.REVIEW_TOOLS))
for (const tool of OTHER_HOST_TOOLS.filter((name) => !BUNDLE.includes(name))) {
  const refusal = mounted.reviewer.refusal(tool)
  check(`B11-1 the Reviewer guard refuses non-contract host tool ${tool}`,
    typeof refusal === 'string' && refusal.length > 0, String(refusal))
}

// B11-2: the refusals name the role and the boundary. These literals are the
// contract a model reads when it calls a refused tool.
const expectedReviewerRefusal = 'The Swarm Reviewer may only read, search, load and list skills, read the graph (swarm_graph), board (swarm_task) and queue (swarm_review), and submit bound evidence with swarm_review_record, which writes one item file under .agents/reviews/.'
const expectedWorkerRefusal = (role) => `The Swarm ${role} may call only swarm_skills${role === 'tester' ? ' and bound swarm_review_attest' : ''} among the bundle primitives. It refuses swarm_child, swarm_worktree, swarm_review, swarm_graph and swarm_task.`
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
  [...SPECIALISTS, 'write', 'edit', 'bash', 'pwsh', 'team_task_create', 'team_task_update'].every((name) => mounted.reviewer.refusal(name) === expectedReviewerRefusal),
  JSON.stringify([...SPECIALISTS, 'write', 'edit', 'bash', 'pwsh'].map((name) => String(mounted.reviewer.refusal(name)))))

// B11-3: mounted agent scopes enforce the same boundary, not only the guard.
const reviewerScopes = await announce(mounted.reviewer, { origin: 'subagent' })
const reviewerAllow = reviewerScopes.at(-1)?.allow ?? []
check('B11-3 a Reviewer agent scope keeps exactly its nine read and queue tools',
  reviewerAllow.length === REVIEW_ALLOWED.size && reviewerAllow.every((name) => REVIEW_ALLOWED.has(name)),
  JSON.stringify(reviewerAllow))
for (const role of ['developer', 'tester']) {
  const scopes = await announce(mounted[role], { origin: 'subagent' })
  const deny = scopes.at(-1)?.deny ?? []
  const expectedDeny = [...SPECIALISTS, 'swarm_child', 'swarm_worktree', 'swarm_graph', 'swarm_task', 'swarm_review']
  expectedDeny.push('team_task_create', 'team_task_update', 'team_task_get', 'subagent', 'subagent_fork',
    'workflow', 'spawn_agent', 'spawn_teammate', 'interrupt_agent', 'experiment_create_sessions', 'swarm_start_session', 'enable_agent_teams',
    'swarm_review_open', 'swarm_review_accept', 'swarm_review_integrate', 'swarm_review_record')
  expectedDeny.push('swarm_review_attest', 'swarm_review_inspect')
  const rootDeny = (await announce(mount(role), { origin: 'main' })).at(-1)?.deny ?? []
  check(`${role} root and guard also refuse every restricted tool`, expectedDeny.every(name =>
    rootDeny.includes(name) && mounted[role].refusal(name) !== undefined))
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

// B11-3 wiring: the suite mounts the policy directly, so it also reads the
// shipped patch to prove that each preset actually gets its own policy role.
// A policy that is perfect in isolation but attached to the wrong preset is
// not an aligned preset.
const wiring = presetPolicyWiring(patch)
for (const role of ['coordinator', 'developer', 'reviewer', 'tester']) {
  const wiredRoles = wiring.get(role) ?? []
  check(`B11-3 the shipped ${role} preset wires exactly one role policy to its own role`,
    wiredRoles.length === 1 && wiredRoles[0] === role, JSON.stringify(wiredRoles))
}

// B11-4 closed world: each persona is its complete reviewed text, not a set
// of substrings. Appending a contradictory permission sentence changes the
// collapsed text and fails the matching role's check.
const personaContract = {
  coordinator: 'You are the Swarm Coordinator. Load the swarm-coordinator skill before planning work. Own the brief, role choice, integration, and final acceptance. Dispatch only with swarm_delegate_developer, swarm_delegate_reviewer, and swarm_delegate_tester. Independently verify an exact candidate commit SHA. Do not accept a failed, mismatched, or unverified required criterion. You may call every bundle primitive. You own the board (swarm_task), the review queue (swarm_review), the graph (swarm_graph) and child-lane control (swarm_child); the Reviewer shares board reads, graph and queue access, and the Tester may only attest in the queue.',
  developer: 'You are the Swarm Developer. Load the swarm-developer skill before work. Implement only the assigned change in the assigned workspace and write scope, run relevant checks, and hand off the candidate commit SHA with actual results and gaps. Do not perform final acceptance of your own work. Your preset permits only swarm_skills among the bundle primitives and refuses swarm_child, swarm_worktree, swarm_review, swarm_graph and swarm_task.',
  reviewer: 'You are the Swarm Reviewer. Load the swarm-reviewer skill before work. Review the exact candidate commit SHA and diff without editing the candidate or executing its code. Return a verdict, findings with severity and locations, and unverified criteria. Your unbound tools are read, grep, glob, skill, swarm_skills, swarm_task, swarm_graph, team_task_list and swarm_review, all read-only. Bound reviewers inspect Git via swarm_review_inspect and submit via swarm_review_record; your only write is your queue item under .agents/reviews/. Return fixes to the Coordinator.',
  tester: 'You are the Swarm Tester. Load the swarm-tester skill before work. Independently verify the assigned commit SHA in the assigned workspace. Report commands, results, and unverified behavior. Add tests only within the assigned test scope; do not change production code to make tests pass. Among the bundle primitives your preset permits swarm_skills and, when bound, swarm_review_inspect and swarm_review_attest with claims only. It refuses swarm_review, swarm_child, swarm_worktree, swarm_graph and swarm_task.',
}
for (const [role, expected] of Object.entries(personaContract)) {
  const actual = personas.get(role) ?? ''
  check(`B11-4 the ${role} persona is exactly its reviewed permission contract`,
    actual === expected, actual)
}

const coordinatorPersona = personas.get('coordinator') ?? ''
check('B11-4 the Coordinator persona may call every bundle primitive and names its four duties',
  coordinatorPersona.includes('You may call every bundle primitive.')
  && ['swarm_task', 'swarm_review', 'swarm_graph', 'swarm_child'].every((name) => coordinatorPersona.includes(name)),
  coordinatorPersona)
check('B11-4 the Coordinator persona limits Tester queue access to attestation',
   coordinatorPersona.includes('the Reviewer shares board reads, graph and queue access, and the Tester may only attest in the queue.'),
  coordinatorPersona)
const developerPersonaClause = 'Your preset permits only swarm_skills among the bundle primitives and refuses swarm_child, swarm_worktree, swarm_review, swarm_graph and swarm_task.'
const testerPersonaClause = 'Among the bundle primitives your preset permits swarm_skills and, when bound, swarm_review_inspect and swarm_review_attest with claims only. It refuses swarm_review, swarm_child, swarm_worktree, swarm_graph and swarm_task.'
const workerPersonaClauses = { developer: developerPersonaClause, tester: testerPersonaClause }
for (const [role, clause] of Object.entries(workerPersonaClauses)) {
  const persona = personas.get(role) ?? ''
  check(`B11-4 the ${role} persona names the primitive operations it permits and refuses`,
    persona.includes(clause), persona)
}
const reviewerPersona = personas.get('reviewer') ?? ''
const reviewerToolsClause = 'Your unbound tools are read, grep, glob, skill, swarm_skills, swarm_task, swarm_graph, team_task_list and swarm_review, all read-only.'
const personaTools = reviewerPersona.match(/Your unbound tools are (.*?), all read-only\./)?.[1]?.split(/, | and /) ?? []
check('B11-4 the Reviewer persona lists exactly its nine tools and no lane control',
  reviewerPersona.includes(reviewerToolsClause)
   && personaTools.length === REVIEW_ALLOWED.size && personaTools.every((name) => REVIEW_ALLOWED.has(name))
  && !reviewerPersona.includes('swarm_child') && !reviewerPersona.includes('swarm_worktree'),
  reviewerPersona)
check('B11-4 the Reviewer persona states its one queue write and that fixes return to the Coordinator',
  reviewerPersona.includes('your only write is your queue item under .agents/reviews/. Return fixes to the Coordinator.'),
  reviewerPersona)

// B11-4 / B11-6: the role skills carry the cognition and stay inside their ceilings.
const coordinatorRole = read('skills/roles/coordinator.md')
const flatCoordinator = collapse(coordinatorRole)
check('B11-4 the Coordinator role skill owns swarm_child once and names all six primitives',
  (coordinatorRole.match(/swarm_child/g) ?? []).length === 1 && BUNDLE.every((name) => flatCoordinator.includes(name)),
  flatCoordinator)
check('B11-4 the Coordinator role skill maps its tools and names the target and message fields',
  flatCoordinator.includes('Yours are all six bundle primitives: `swarm_child` controls your child lanes (`list`, `inspect`, `steer`, `stop`), `swarm_task` the board, `swarm_review` the queue, `swarm_graph` coverage; `swarm_worktree` and `swarm_skills` stay available too. `list` shows each child and its session id; `steer` sends the child named by `target` the instruction in `message`; `stop` cancels that child.'),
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
  testerRole.includes('swarm_review_attest with only claims; the Host binds all SHAs. It refuses swarm_review, swarm_child, swarm_worktree, swarm_graph and swarm_task.'), testerRole)
const reviewerRole = collapse(read('skills/roles/reviewer.md'))
check('B11-4 the Reviewer role skill opens with the read-only boundary and its single allowed write',
  reviewerRole.includes('You provide a read-only review. Inspect the revision, its diff and contracts. Never edit the candidate, run its code or install dependencies. Your one write is the queue item under `.agents/reviews/`.'),
  reviewerRole)

// The clauses above say what the reviewed skills must contain. These digests
// pin the whole normalised text of each role skill, so a sentence appended
// after the last checked clause cannot quietly contradict the boundary.
// Whitespace is collapsed, so rewrapping alone does not change the digest.
const reviewedRoleDigests = {
  coordinator: '9d765ae575b138533863221e8b3b0037e0c56fb3ad812d86743306fbd196897f',
  developer: '01c1c95b61a577ef61802e5baed1fc833b13c58c91f5a10bd6ec18c97efde5d9',
  reviewer: '79a3b46100280148e1afdaac8a1d18769412dfd62661df3de2a163fe8b933fb2',
  tester: 'd57ad0d93ffb3de69f45613b4c0e46b42a9c036b03129bb9c40faee1cb5f7b6e',
}
for (const [role, expected] of Object.entries(reviewedRoleDigests)) {
  const digest = createHash('sha256').update(collapse(read(`skills/roles/${role}.md`))).digest('hex')
  check(`B11-4 the ${role} role skill is exactly its reviewed permission text`,
    digest === expected, digest)
}

const ceilings = {
  'skills/roles/coordinator.md': 5222,
  'skills/roles/developer.md': 2732,
  'skills/roles/tester.md': 2683,
  'skills/roles/reviewer.md': 3138,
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
