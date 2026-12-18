// Prompt assembly and on-demand role skill registration after the legacy
// mega-skill was split into a shared policy, a Coordinator method, a worker
// handoff, and four role skills. These are behavior checks, not snapshots of
// prose copied from removed documents.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as bundle from '../index.js'
import { claimAgentRole } from '../role-registry.js'
import { ModelContext } from './lib/cordis-model.mjs'

const read = (relative) => readFileSync(fileURLToPath(new URL(`../${relative}`, import.meta.url)), 'utf8')
const policy = read('prompt-overlay.md')
const method = read('swarm-prompt.md')
const handoff = read('worker-prompt.md')
let checks = 0
let failures = 0
const check = (label, ok) => {
  checks += 1
  if (ok) console.log(`ok    ${label}`)
  else { failures += 1; console.log(`FAIL  ${label}`) }
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

const names = ['subagent', 'todo_write', 'swarm_worktree', 'swarm_task']
const coordinator = bundle.composeCoordinatorPrompt({ overlay: policy, brief: method, names, options: {} })
const worker = bundle.composeWorkerPrompt({ overlay: policy, handoff, names, options: {} })
check('Coordinator receives the shared policy and Coordinator method', coordinator.includes('Shared engineering policy') && coordinator.includes('# Coordinator method'))
check('Coordinator does not receive the specialist handoff', !coordinator.includes('# Specialist handoff'))
check('Worker receives the shared policy and specialist handoff', worker.includes('Shared engineering policy') && worker.includes('# Specialist handoff'))
check('Worker does not receive the Coordinator method', !worker.includes('# Coordinator method'))
check('Rendered prompts append live capabilities', coordinator.includes('## Host capabilities') && worker.includes('## Host capabilities'))
check('No removed legacy swarm-engineering mega-skill is advertised', !coordinator.includes('swarm-engineering` skill') && !worker.includes('swarm-engineering.md'))
check('Coordinator method names the three fixed specialist dispatch tools', ['swarm_delegate_developer', 'swarm_delegate_reviewer', 'swarm_delegate_tester'].every((name) => method.includes(name)))
check('Worker handoff requires per-requirement evidence, actual checks, and gaps', ['evidence', 'checks actually run', 'limitations'].every((word) => handoff.toLowerCase().includes(word)))

const sections = []
const skills = []
const ctx = new ModelContext()
ctx.provide('systemPrompt', { section: (definition) => { sections.push(definition); return () => {} } })
ctx.provide('agents', { list: () => [], get: () => undefined })
ctx.provide('skills', { register: (definition) => { skills.push(definition); return () => {} } })
ctx.provide('tools', { register: () => () => {}, getAll: () => [] })
ctx.plugin({ inject: bundle.inject, apply: bundle.apply })
await tick()
const roleNames = ['swarm-coordinator', 'swarm-developer', 'swarm-tester', 'swarm-reviewer']
const workflowNames = ['swarm-author-skill', 'swarm-create-verification-skill', 'swarm-correct', 'swarm-eval']
const craftNames = ['swarm-craft-shared', 'swarm-craft-developer', 'swarm-craft-tester', 'swarm-craft-reviewer', 'swarm-craft-python', 'swarm-craft-java', 'swarm-craft-go', 'swarm-craft-typescript', 'swarm-craft-rust']
const registered = skills.map(({ name }) => name)
check('Four role skills register on demand', roleNames.every((name) => registered.includes(name)))
check('Four workflow skills register on demand', workflowNames.every((name) => registered.includes(name)))
check('Nine craft skills remain registered on demand', craftNames.every((name) => registered.includes(name)))
check('Legacy swarm-engineering skill is not registered', !registered.includes('swarm-engineering'))
for (const name of roleNames) {
  const definition = skills.find((entry) => entry.name === name)
  check(`${name} carries on-demand metadata and body`, Boolean(definition?.whenToUse) && definition.content.trimStart().startsWith(`# ${name.slice('swarm-'.length).replace(/^./, (c) => c.toUpperCase())}`))
}
for (const name of workflowNames) {
  const definition = skills.find((entry) => entry.name === name)
  check(`${name} is owned by this bundle and carries its body`, definition?.source === 'dsh-swarm-workflow' && Boolean(definition.whenToUse) && definition.content.includes('\n# ') && !definition.content.startsWith('---'))
}
const correction = skills.find((entry) => entry.name === 'swarm-correct')?.content ?? ''
const priorities = ['Architecture or structure', 'Types or schema', 'Lint or structural check', 'Behavior test', 'Instructions, then a skill, only for judgment']
const priorityPositions = priorities.map((label) => correction.indexOf(label))
check('Correction tries structural, type, lint, and behavioral constraints before instructions or a skill', priorityPositions.every((position) => position >= 0) && priorityPositions.every((position, index) => index === 0 || position > priorityPositions[index - 1]))
check('Correction requires repeated evidence and a reproduced failure before the fix', correction.includes('at least two real') && correction.includes('Replay a real past mistake') && correction.includes('same command locally and in the repository'))
check('Correction keeps one rule table, restricts waivers, and permits no skill as the outcome', correction.includes("Keep the repository's rule-to-enforcement map") && correction.includes('Never approve your own waiver') && correction.includes('No skill was needed'))

claimAgentRole({ id: 'coord' }, 'coordinator')
claimAgentRole({ id: 'dev' }, 'developer')
claimAgentRole({ id: 'child' }, 'coordinator')
const section = sections.find((entry) => entry.name === 'swarm-workflow:swarm')
const coordinatorRuntime = section.text({ agent: { id: 'coord' } })
const developerRuntime = section.text({ agent: { id: 'dev' } })
const childRuntime = section.text({ agent: { id: 'child', session: { header: { origin: 'subagent' } } } })
check('Runtime adapter composes Coordinator prompt for a claimed Coordinator', coordinatorRuntime.includes('# Coordinator method') && coordinatorRuntime.includes('Shared engineering policy'))
check('Runtime adapter composes worker prompt for a claimed specialist', developerRuntime.includes('# Specialist handoff') && developerRuntime.includes('Shared engineering policy'))
check('A delegated child never receives the Coordinator method', childRuntime.includes('# Specialist handoff') && !childRuntime.includes('# Coordinator method'))
check('An undeclared agent receives no Swarm prompt', section.text({ agent: { id: 'ordinary' } }) === '')
check('A later prompt reuses the cached skill definitions and still composes', section.text({ agent: { id: 'dev' } }).length > 0 && skills.length === 17)

console.log(`SUITE CHECKS: ${checks}`)
if (failures > 0) console.log(`${failures} CHECK(S) FAILED`)
process.exitCode = failures === 0 ? 0 : 1
