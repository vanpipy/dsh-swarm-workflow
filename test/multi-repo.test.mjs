import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { apply, getSpecialistAssignment, observeSpecialist as emit } from '../specialist-dispatch.js'
import { buildReviewCommands } from '../index.js'
import { inspectionTool } from '../tools/review/inspect.mjs'
import { compose } from '../tools/review/compose.mjs'

// Real Git repositories; only Host activation is simulated.
const dir = realpathSync.native(mkdtempSync(join(tmpdir(), 'multi-repo-')))
const planner = join(dir, 'planner'), pricing = join(dir, 'pricing')
const plannerWt = join(dir, 'planner-wt'), pricingWt = join(dir, 'pricing-wt')
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
function commit(cwd, file, content) {
  writeFileSync(join(cwd, file), content)
  git(cwd, 'add', file)
  git(cwd, '-c', 'user.name=Pilot', '-c', 'user.email=pilot@example.invalid', 'commit', '-qm', content)
  return git(cwd, 'rev-parse', 'HEAD')
}
const tools = new Map(), cleanups = []
const parent = { id: 'lead', session: { header: {}, cwd: planner }, ctx: { preset: 'swarm-coordinator', effect: fn => cleanups.push(fn()) } }
let child
const ctx = {
  effect: fn => fn(), tools: { register: tool => tools.set(tool.name, tool) },
  agentPresets: { composedPreset: c => c.preset },
  workingDirectory: { host: () => undefined, ensure: agent => agent.session.cwd, get: session => session.cwd },
  subagents: { rootOf: () => parent, startActivation({ childId, cwd, agentPreset }) {
    child = { id: childId, session: { header: { origin: 'subagent' }, cwd }, ctx: { preset: agentPreset } }
    return { name: agentPreset }
  } },
}
apply(ctx)
const signal = new AbortController().signal
const run = (name, args) => tools.get(`swarm_review_${name}`).execute(args, { agent: parent, signal })
const dispatch = async (role, workspace, sha, id) => {
  await tools.get(`swarm_delegate_${role}`).execute({ workspace, sha, review_id: id, prompt: 'check', description: 'check' }, { agent: parent, signal })
  const agent = child
  const binding = getSpecialistAssignment(agent)
  const [command] = buildReviewCommands(ctx, role, binding)
  return { agent, binding, command }
}
const criteria = component => [{ id: 'R', description: 'Both roles cover the component', roles: ['reviewer', 'tester'], checks: [
  { id: 'rev', role: 'reviewer', description: 'Inspect changes', components: [component] },
  { id: 'run', role: 'tester', description: 'Exercise changes', components: [component] },
] }]
const claim = (id, evidence) => ({ id, verdict: 'met', evidence })
try {
  mkdirSync(planner)
  git(planner, 'init', '-q')
  const base = commit(planner, 'planner.txt', 'Planner base')
  git(planner, 'clone', '-q', planner, pricing)
  git(planner, 'worktree', 'add', '--quiet', '--detach', plannerWt, base)
  git(pricing, 'worktree', 'add', '--quiet', '--detach', pricingWt, base)
  const plannerHead = commit(plannerWt, 'planner.txt', 'Planner changed')
  const pricingHead = commit(pricingWt, 'pricing.txt', 'Pricing changed')
  const app = { id: 'app', repo: planner, base, head: plannerHead, scope: ['planner.txt'] }
  const price = { id: 'pricing', repo: pricing, base, head: pricingHead, scope: ['pricing.txt'] }

  // Composition never combines independent repositories; it refuses before creating a candidate.
  await assert.rejects(compose(planner, { components: [app, price] }, signal), /Composition only supports sources in the Coordinator repository/)
  assert.equal(readFileSync(join(pricingWt, 'pricing.txt'), 'utf8'), 'Pricing changed')

  // A Developer may enter another component repository directly.
  await tools.get('swarm_delegate_developer').execute({ workspace: pricingWt, prompt: 'change pricing', description: 'change pricing' }, { agent: parent, signal })
  assert.equal(getSpecialistAssignment(child).workspace, pricingWt)
  assert.equal(getSpecialistAssignment(child).role, 'developer')

  // Both roles bind the cross-repository package while anchored in one of its component checkouts.
  const id = 'multi'
  const opened = await run('open', { id, subject: { revision: 1, components: [app, price] }, criteria: criteria('app').map(row => ({ ...row, checks: row.checks.map(check => ({ ...check, components: ['app', 'pricing'] })) })) })
  const digest = opened.item.subject.digest
  const reviewer = await dispatch('reviewer', plannerWt, plannerHead, id)
  assert.deepEqual(reviewer.binding.components.map(c => [c.id, c.repo, c.workspace]), [
    ['app', planner, plannerWt], ['pricing', pricing, pricingWt],
  ])
  const inspect = inspectionTool(reviewer.binding)
  assert.match((await inspect.execute({ action: 'files', componentId: 'app' }, { agent: reviewer.agent, signal })).text, /M\tplanner.txt/)
  assert.match((await inspect.execute({ action: 'diff', componentId: 'pricing' }, { agent: reviewer.agent, signal })).text, /\+Pricing changed/)
  await reviewer.command.execute({ claims: [claim('rev', 'Inspected both diffs')], findings: [] }, { agent: reviewer.agent, signal })
  writeFileSync(join(pricingWt, 'scratch.txt'), 'not part of the candidate')
  await assert.rejects(
    tools.get('swarm_delegate_tester').execute({ workspace: plannerWt, sha: plannerHead, review_id: id, prompt: 'check', description: 'check' }, { agent: parent, signal }),
    /Component pricing at [0-9a-f]{40}\. Prepare a clean Git worktree/,
  )
  rmSync(join(pricingWt, 'scratch.txt'))
  const tester = await dispatch('tester', pricingWt, pricingHead, id)
  assert.deepEqual(tester.binding.components.map(c => [c.id, c.workspace]), [['app', plannerWt], ['pricing', pricingWt]])
  const proof = JSON.stringify({ checkId: 'run', expected: ['Planner changed', 'Pricing changed'], actual: ['Planner changed', 'Pricing changed'] })
  emit(tester.agent, { seq: 1, type: 'tool/call', data: { name: 'pwsh', callId: 'probe', arguments: '{}' } })
  emit(tester.agent, { type: 'tool/result', data: { message: { toolCallId: 'probe', content: [{ text: proof }], isError: false } } })
  await tester.command.execute({ claims: [claim('run', proof)] }, { agent: tester.agent, signal })
  await run('accept', { id, digest })
  const receipt = await run('integrate', { id, digest })
  assert.equal(receipt.status, 'manifest-only')
  assert.equal(git(planner, 'rev-parse', 'HEAD'), base)
  assert.equal(git(pricingWt, 'rev-parse', 'HEAD'), pricingHead)

  // A single component in another repository also stays manifest-only and still admits bound review.
  const single = 'pricing-only'
  const only = await run('open', { id: single, subject: { revision: 1, components: [price] }, criteria: criteria('pricing') })
  const onlyDigest = only.item.subject.digest
  const onlyReviewer = await dispatch('reviewer', pricingWt, pricingHead, single)
  assert.equal(onlyReviewer.binding.workspace, pricingWt)
  await onlyReviewer.command.execute({ claims: [claim('rev', 'Read the pricing diff')], findings: [] }, { agent: onlyReviewer.agent, signal })
  const onlyTester = await dispatch('tester', pricingWt, pricingHead, single)
  const singleProof = JSON.stringify({ checkId: 'run', expected: 'Pricing changed', actual: 'Pricing changed' })
  emit(onlyTester.agent, { seq: 2, type: 'tool/call', data: { name: 'pwsh', callId: 'single', arguments: '{}' } })
  emit(onlyTester.agent, { type: 'tool/result', data: { message: { toolCallId: 'single', content: [{ text: singleProof }], isError: false } } })
  await onlyTester.command.execute({ claims: [claim('run', singleProof)] }, { agent: onlyTester.agent, signal })
  await run('accept', { id: single, digest: onlyDigest })
  const singleReceipt = await run('integrate', { id: single, digest: onlyDigest })
  assert.equal(singleReceipt.status, 'manifest-only')
  assert.equal(git(planner, 'rev-parse', 'HEAD'), base)
  assert.equal(git(pricingWt, 'rev-parse', 'HEAD'), pricingHead)
  console.log('SUITE CHECKS: 15')
} finally {
  for (const cleanup of cleanups) cleanup()
  rmSync(dir, { recursive: true, force: true })
}
