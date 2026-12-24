import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply, getSpecialistAssignment } from '../specialist-dispatch.js'
import { recordReview } from '../tools/review/store.mjs'
import { inspectionTool } from '../tools/review/inspect.mjs'

// Exercise the registered tools with real Git and queue checks, stopping at Host activation.
const workspace = mkdtempSync(join(tmpdir(), 'swarm-dispatch-'))
const git = (...args) => execFileSync('git', args, { cwd: workspace, encoding: 'utf8' }).trim()
const tools = new Map()
const cleanups = []
const agent = { id: 'lead', session: { header: {} }, ctx: { effect: fn => cleanups.push(fn()) } }
const starts = []
apply({
  effect: fn => fn(), tools: { register: tool => tools.set(tool.name, tool) },
  agentPresets: { composedPreset: () => 'swarm-coordinator' },
  workingDirectory: { host: () => undefined, ensure: () => workspace, get: () => workspace },
  subagents: {
    rootOf: () => agent,
    startActivation(request) { starts.push(request); return { name: request.agentPreset } },
  },
})
let checks = 0
try {
  git('init', '-q')
  writeFileSync(join(workspace, '.gitignore'), '/.agents/\n')
  git('add', '.gitignore')
  git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'Baseline')
  const base = git('rev-parse', 'HEAD')
  writeFileSync(join(workspace, 'scope.txt'), 'evidence\n'.repeat(1600) + 'END\n')
  git('add', 'scope.txt')
  git('-c', 'user.name=Fixture', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'Candidate')
  const sha = git('rev-parse', 'HEAD')
  const roles = ['reviewer', 'tester']
  const requirements = join(workspace, '.agents', 'requirements')
  mkdirSync(requirements, { recursive: true })
  recordReview(workspace, { id: 'stale', state: 'in-review', subject: { kind: 'requirement-set', head: 'a'.repeat(40) } })
  for (const role of roles) {
    recordReview(workspace, { id: role, state: 'in-review', subject: { kind: 'requirement-set', base, head: sha } })
    writeFileSync(join(requirements, `${role}.acceptance.json`), JSON.stringify({
      schema: 'swarm.acceptance/1', criteria: [{ id: 'AC-1', roles: [role] }],
    }))
  }
  const signal = new AbortController().signal
  const dispatch = (role, options, parent = agent) => tools.get(`swarm_delegate_${role}`).execute(
    { workspace, sha, description: 'Check binding', prompt: 'Inspect only', ...options }, { agent: parent, signal })
  for (const role of roles) {
    for (const options of [{}, { review_id: '' }]) {
      const receipt = await dispatch(role, options)
      const request = starts.at(-1)
      assert.equal(request.agentPreset, `swarm-${role}`)
      for (const value of [receipt, getSpecialistAssignment(request.childId)]) {
        for (const key of ['reviewId', 'criteria', 'policyDigest']) assert.ok(!(key in value))
      }
      checks += 7
    }
    assert.match(tools.get(`swarm_delegate_${role}`).parameters.properties.review_id.description, /empty string/)
    const bound = await dispatch(role, { review_id: role })
    assert.equal(bound.reviewId, role)
    assert.deepEqual(bound.criteria, [{ id: 'AC-1', roles: [role] }])
    assert.match(bound.policyDigest, /^[a-f0-9]{64}$/)
    assert.equal(getSpecialistAssignment(starts.at(-1).childId).reviewId, role)
    const child = { id: starts.at(-1).childId }
    const inspector = inspectionTool(getSpecialistAssignment(child))
    const inspect = (action, options = {}) => inspector.execute({ action, ...options }, { agent: child, signal })
    await assert.rejects(inspector.execute({ action: 'status' }, { agent, signal }), /original bound/)
    await assert.rejects(inspect('checkout'), /Invalid inspection/)
    await assert.rejects(inspect('diff', { base: 'HEAD' }), /Invalid inspection/)
    await assert.rejects(inspect('files', { offset: -1 }), /Invalid inspection/)
    assert.match((await inspect('files')).text, /A\tscope\.txt/)
    const page = await inspect('diff')
    const meta = JSON.parse(page.text.split('\n')[0])
    assert.ok(meta.clean && meta.base === base && meta.sha === sha && meta.nextOffset > 0)
    const end = await inspect('diff', { offset: meta.nextOffset })
    assert.match(end.text, /"nextOffset":null/)
    assert.match(end.text, /\+END/)
    const file = join(workspace, '.agents', 'reviews', `${role}.json`)
    const original = readFileSync(file, 'utf8')
    const changed = JSON.parse(original)
    changed.subject.base = sha
    writeFileSync(file, JSON.stringify(changed))
    await assert.rejects(inspect('diff'), /binding changed/)
    writeFileSync(file, original)
    checks += 9
    checks += 5
    await assert.rejects(dispatch(role, { review_id: ' ' }), /Pass review_id/)
    await assert.rejects(dispatch(role, { review_id: '../bad' }), /refuses the id/)
    await assert.rejects(dispatch(role, { review_id: 'missing' }), /does not exist/)
    await assert.rejects(dispatch(role, { review_id: '', sha: '0'.repeat(40) }), /not the requested candidate SHA/)
    await assert.rejects(dispatch(role, { review_id: 'stale' }), /reopen it for this candidate/)
    await assert.rejects(dispatch(role, { review_id: roles.find(other => other !== role) }), /no acceptance criteria/)
    await assert.rejects(dispatch(role, { review_id: '' }, { session: { header: { origin: 'subagent' } } }), /Coordinator root/)
    checks += 7
  }
  await assert.rejects(dispatch('developer', { review_id: '' }), /Pass review_id/)
  writeFileSync(join(workspace, 'untracked.txt'), 'dirty')
  const child = { id: starts.at(-1).childId }
  const inspector = inspectionTool(getSpecialistAssignment(child))
  const status = () => inspector.execute({ action: 'status' }, { agent: child, signal })
  assert.match((await status()).text, /"clean":false.*\n\?\? untracked.txt/)
  checks++
  for (const role of roles) {
    await assert.rejects(dispatch(role, { review_id: '' }), /clean Git worktree/)
    checks++
  }
  assert.equal(starts.length, 6)
  git('checkout', '-q', '--detach', base)
  await assert.rejects(status(), /candidate SHA changed/)
  checks++
  console.log(`SUITE CHECKS: ${checks + 2}`)
} finally {
  for (const cleanup of cleanups) cleanup()
  rmSync(workspace, { recursive: true, force: true })
}
