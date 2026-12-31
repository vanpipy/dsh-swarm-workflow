import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { getSpecialistAssignment } from '../../specialist-dispatch.js'
import { createHash } from 'node:crypto'

const resolve = createRequire(join(process.env.DSH_INSTALL_DIR, 'package.json')).resolve
const { LlmAdapter } = await import(pathToFileURL(resolve('@deepseek-ai/dsh-llm')).href)
const { convertResponsesTools } = await import(pathToFileURL(join(process.env.DSH_INSTALL_DIR, '..', '..', '@earendil-works', 'pi-ai', 'dist', 'api', 'openai-responses-shared.js')).href)
const shell = process.platform === 'win32' ? 'pwsh' : 'bash'
const specialized = ['developer', 'reviewer', 'tester'].map(role => `swarm_delegate_${role}`)
const base = process.env.SWARM_FIXTURE_BASE
const candidate = process.env.SWARM_FIXTURE_CANDIDATE
const reviewId = 'fixture-review'
const checks = [
  { id: 'read-source', role: 'reviewer', components: ['app'], description: 'Inspect candidate text' },
  { id: 'run-comparison', role: 'tester', components: ['app'], description: 'Execute file comparisons' },
]
const policy = { schema: 'swarm.acceptance/3', criteria: [{ id: 'AC-1', roles: ['reviewer', 'tester'], description: 'Verify candidate evidence', checks }] }
const fixturePath = name => join(process.env.SWARM_FIXTURE_ROOT, ...(
  ['review-tree', 'test-tree'].includes(name) ? ['coordinator', name] : [name]
))
const canonical = path => realpathSync.native(path)
const rejects = [
  [{ workspace: 'developer-tree', sha: base }, /absolute local Git worktree/],
  [{ workspace: fixturePath('missing-tree'), sha: base }, /does not resolve/],
  [{ workspace: fixturePath('foreign-tree'), sha: base }, /same Git repository/],
  [{ workspace: fixturePath('dirty-tree'), sha: base }, /clean Git worktree/],
  [{ workspace: fixturePath('developer-tree'), sha: 'a'.repeat(40) }, /not the requested candidate SHA/],
  [{ workspace: fixturePath('developer-tree'), sha: base.slice(0, 12) }, /full checked-out Git commit SHA/],
  [{ workspace: fixturePath('developer-tree') }, /sha/i],
  [{ workspace: fixturePath('developer-tree'), sha: candidate, review_id: 'missing-item' }, /does not exist in the Coordinator's queue/],
]
let sequence = 0

function reply(blocks) {
  return blocks.flatMap((block, index) => [
    { type: 'block-start', index, blockType: block.type },
    block.type === 'text'
      ? { type: 'text-delta', index, text: block.text }
      : { type: 'tool-call-delta', index, id: block.id, name: block.name, argumentsDelta: block.arguments },
    { type: 'block-end', index, block },
  ]).concat([
    { type: 'usage', usage: { inputTokens: 10, outputTokens: 5 } },
    { type: 'finish', reason: { kind: blocks[0].type === 'text' ? 'stop' : 'tool-calls' } },
  ])
}

function call(name, args = {}) {
  return reply([{ type: 'tool-call', id: `specialization-${++sequence}`, name, arguments: JSON.stringify(args) }])
}

function answer(text) {
  return reply([{ type: 'text', text }])
}

function command(command) {
  return call(shell, { command, description: 'Check specialization fixture command' })
}

function textOf(message) {
  return message.content.filter(block => block.type === 'text').map(block => block.text).join('')
}

function dispatch(role, prompt, options = {}) {
  return call(`swarm_delegate_${role}`, { name: role, description: `Verify ${role} role handoff`, prompt, ...options })
}

function queueCall(op, sha, fields = {}) {
  return call('swarm_review', { op, id: reviewId, subject: { kind: 'requirement-set', head: sha }, ...fields })
}

function lead(messages, tools, calls, last, result, toolError) {
  for (const name of specialized) assert.ok(tools.includes(name), `${name} missing in Coordinator`)
  for (const name of ['swarm_review_open', 'swarm_review_accept', 'swarm_review_integrate']) assert.ok(tools.includes(name), `${name} missing in Coordinator`)
  assert.ok(!tools.includes('team_task_create'), 'The fixture must not enable Teams')
  const notices = messages.filter(message => message.source?.kind === 'subagent-settled').map(textOf).join('\n')
  assert.doesNotMatch(notices, /failed before it finished/)
  const sha = notices.match(/CANDIDATE ([a-f0-9]{40,64})/)?.[1]
  if (!last) return call('probe_missing_preset', { prompt: 'Never start this worker', description: 'Reject missing role preset' })
  if (last === 'probe_missing_preset') {
    assert.match(result, /swarm-missing/)
    assert.doesNotMatch(result, /started subagent/)
    return call('swarm_worktree', { name: 'fixture-first', from: base })
  }
  if (last === 'swarm_worktree') {
    const count = calls.filter(c => c.name === last).length
    if (count === 2) {
      assert.equal(toolError, true, result)
      assert.match(result, /nested lane.*exit_worktree/)
    } else {
      assert.match(result, /Worktree ready/)
      if (count === 1) return call('swarm_worktree', { name: 'fixture-next', from: base })
    }
    return call('exit_worktree', {})
  }
  if (last === 'exit_worktree') {
    assert.notEqual(toolError, true, result)
    if (calls.filter(c => c.name === last).length === 1) return call('swarm_worktree', { name: 'fixture-next', from: base })
  }
  const invalidCalls = calls.filter(call => call.name === 'swarm_delegate_reviewer' && JSON.parse(call.arguments).prompt === 'NEVER_START')
  if (calls.at(-1) === invalidCalls.at(-1)) {
    assert.equal(toolError, true, result)
    assert.match(result, rejects[invalidCalls.length - 1][1])
    assert.doesNotMatch(result, /started subagent/)
  }
  if (invalidCalls.length < rejects.length) return dispatch('reviewer', 'NEVER_START', rejects[invalidCalls.length][0])
  const already = name => calls.some(call => call.name === name)
  const queueState = state => calls.some(call => call.name === 'swarm_review' && JSON.parse(call.arguments).state === state)
  const prepared = dir => calls.some(call => call.name === shell && JSON.parse(call.arguments).command.includes(`--detach ${dir} `))
  if (!already('swarm_delegate_developer')) return dispatch('developer', 'DO_DEVELOP', { workspace: fixturePath('developer-tree') })
  if (last === 'swarm_delegate_developer') checkReceipt(result, 'developer', 'developer-tree', candidate)
  const reviewRequests = calls.filter(call => call.name === 'swarm_delegate_reviewer')
  if (sha && !reviewRequests.some(call => JSON.parse(call.arguments).prompt.startsWith('DO_REVIEW '))) {
    assert.equal(sha, candidate)
    if (!queueState('in-review')) return queueCall('record', sha, { id: 'missing-policy', state: 'in-review' })
    if (last === 'swarm_review') {
      assert.equal(toolError, true, result)
      assert.match(result, /read-only|validation|enum/i)
    }
    if (!prepared('review-tree')) return command(`git worktree add --detach review-tree ${sha}`)
    if (!reviewRequests.some(call => JSON.parse(call.arguments).prompt === 'MISSING_POLICY')) {
      return dispatch('reviewer', 'MISSING_POLICY', { workspace: fixturePath('review-tree'), sha, review_id: 'missing-policy' })
    }
    if (last === 'swarm_delegate_reviewer' && !already('swarm_review_open')) {
      assert.equal(toolError, true, result)
      assert.match(result, /requires .*acceptance\.json before dispatch/)
      assert.doesNotMatch(result, /started subagent/)
    }
    if (!already('swarm_review_open')) return call('swarm_review_open', { id: reviewId, subject: { revision: 1, components: [{ id: 'app', repo: fixturePath('coordinator'), base, head: sha, scope: ['candidate.txt'] }] }, criteria: policy.criteria })
    if (!reviewRequests.some(call => JSON.parse(call.arguments).prompt === 'WRONG_QUEUE_SHA')) {
      assert.notEqual(toolError, true, result)
      assert.match(result, /wrote/)
      return dispatch('reviewer', 'WRONG_QUEUE_SHA', { workspace: fixturePath('base-tree'), sha: base, review_id: reviewId })
    }
    assert.equal(toolError, true, result)
    assert.match(result, /reopen it for this candidate before dispatch/)
    assert.doesNotMatch(result, /started subagent/)
    return dispatch('reviewer', `DO_REVIEW ${sha}`, { workspace: fixturePath('review-tree'), sha, review_id: reviewId })
  }
  if (last === 'swarm_delegate_reviewer') checkReceipt(result, 'reviewer', 'review-tree', sha)
  if (notices.includes(`REVIEW_PASSED ${sha}`) && !already('swarm_delegate_tester')) {
    if (!prepared('test-tree')) return command(`git worktree add --detach test-tree ${sha}`)
    assert.match(result, /HEAD is now at/)
    return dispatch('tester', `DO_TEST ${sha}`, { workspace: fixturePath('test-tree'), sha, review_id: reviewId })
  }
  if (last === 'swarm_delegate_tester') checkReceipt(result, 'tester', 'test-tree', sha)
  if (notices.includes(`TEST_FAILED ${sha}`) && !already('subagent')) {
    if (!already('swarm_review_accept')) return call('swarm_review_accept', { id: reviewId, digest: process.env.SWARM_FIXTURE_DIGEST })
    assert.equal(toolError, true, result)
    if (!already('swarm_review_integrate')) {
      assert.match(result, /AC-1\/run-comparison \(tester\): not-met/i)
      return call('swarm_review_integrate', { id: reviewId, digest: process.env.SWARM_FIXTURE_DIGEST })
    }
    assert.match(result, /currently accepted package/)
    return call('subagent', { prompt: 'DO_GENERIC', name: 'generic', description: 'Check ordinary worker route' })
  }
  if (notices.includes('GENERIC_PASSED') && !already('probe_coordinator_child')) {
    return call('probe_coordinator_child', { prompt: 'DO_COORDINATOR_CHILD', description: 'Check nested Coordinator restrictions' })
  }
  if (sha && notices.includes('COORDINATOR_CHILD_DENIED')) {
    return answer(`SPECIALIZATION_OK: ${sha}; reviewer=passed; tester=failed; acceptance=blocked`)
  }
  // Returning lets the next managed completion wake the Coordinator.
  return answer('Waiting for role completion.')
}

function checkReceipt(result, role, directory, sha) {
  assert.ok(result.startsWith(`started subagent ${role}\n`), result)
  assert.ok(result.includes(`Swarm checkout: ${JSON.stringify(canonical(fixturePath(directory)))}`), result)
  assert.ok(result.includes(`Checked-out SHA: ${sha}`), result)
  assert.ok(result.includes(`Coordinator review queue root: ${JSON.stringify(canonical(fixturePath('coordinator')))}`), result)
  if (role !== 'developer') assert.ok(result.includes(`Bound review queue item ID: ${reviewId}`), result)
}

function develop(last, result, toolError) {
  if (!last) return call('write', { file_path: 'developer-proof.txt', content: 'original\n' })
  assert.notEqual(toolError, true, result)
  if (last === 'write') return call('read', { file_path: 'developer-proof.txt' })
  if (last === 'read') return call('edit', { file_path: 'developer-proof.txt', old_string: 'original', new_string: 'edited' })
  if (last === 'edit') return call('apply_patch', { input: '*** Begin Patch\n*** Update File: developer-proof.txt\n@@\n-edited\n+specialization developer ran here\n*** End Patch' })
  if (last === 'apply_patch') return command('git rev-parse HEAD')
  const sha = result.match(/\b[a-f0-9]{40,64}\b/)?.[0]
  assert.equal(sha, candidate, result)
  return answer(`CANDIDATE ${sha}`)
}

function review(tools, calls, last, result, sha, toolError) {
  assert.ok(tools.includes('read'))
  // The Reviewer reads the tree, loads a skill and lists the skills that
  // apply, which is what its own prompt tells it to do before it plans. It
  // also holds the queue, board and graph reads the preset grants it, and
  // nothing that writes outside the queue.
  assert.ok(tools.includes('swarm_skills'), tools.join(', '))
  assert.ok(tools.includes('swarm_review_record'), tools.join(', '))
  assert.ok(tools.every(tool => ['read', 'glob', 'grep', 'skill', 'swarm_skills', 'swarm_review', 'swarm_review_inspect', 'swarm_review_record', 'swarm_graph', 'swarm_task'].includes(tool)), tools.join(', '))
  if (!last) return call('read', { file_path: 'candidate.txt' })
  if (last === 'read') {
    assert.notEqual(toolError, true)
    assert.match(result, /specialization candidate evidence/)
    return call('write', { file_path: 'forbidden.txt', content: 'never written' })
  }
  if (last === 'swarm_review_record') {
    assert.notEqual(toolError, true, result)
    assert.match(result, /wrote/)
    return answer(`REVIEW_PASSED ${sha}`)
  }
  if (last !== 'swarm_review_inspect') {
    assert.equal(toolError, true, result)
    assert.match(result, /unknown|not found|not available|Swarm Reviewer/i)
    if (calls.length === 2) return command('git status --short')
    if (calls.length === 3) return dispatch('developer', 'NEVER_START')
    return call('swarm_review_inspect', { action: 'diff', offset: 0 })
  }
  assert.notEqual(toolError, true, result)
  assert.ok(result.includes(base) && result.includes(sha) && result.includes('+specialization candidate evidence'), result)
  return call('swarm_review_record', { findings: [], claims: [
    { id: 'read-source', verdict: 'met', evidence: 'Git candidate.txt read from pinned Reviewer worktree' },
  ] })
}

function testCandidate(calls, last, result, sha, toolError) {
  if (calls.length === 4) assert.equal(toolError, true, result)
  else assert.notEqual(toolError, true, result)
  if (!last) return call('swarm_review_inspect', { action: 'status', offset: 0 })
  if (calls.length === 1) {
    assert.ok(result.includes(sha) && result.includes('"clean":true') && result.includes('AC-1'), result)
    assert.ok(result.includes('run-comparison') && !result.includes('read-source'), result)
    return command('git diff --no-index --exit-code -- candidate.txt expected-pass.txt')
  }
  if (calls.length === 2) {
    assert.doesNotMatch(result, /exit code: [1-9]/i)
    assert.doesNotMatch(result, /^diff --git/m)
    return command(`echo '{"checkId":"run-comparison","expected":0,"actual":0}'`)
  }
  if (calls.length === 3) {
    const proof = { id: 'run-comparison', verdict: 'met', evidence: result.trim() }
    assert.equal(proof.evidence, '{"checkId":"run-comparison","expected":0,"actual":0}')
    return call('swarm_review_attest', { claims: [proof, proof] })
  }
  if (calls.length === 4) {
    // Real session/event must bind the line before the store checks duplicates.
    assert.match(result, /duplicate/i)
    return command('git diff --no-index --exit-code -- candidate.txt expected-fail.txt')
  }
  if (last === 'swarm_review_attest') {
    assert.match(result, /wrote/)
    return answer(`TEST_FAILED ${sha}`)
  }
  assert.match(result, /exit code: 1\b/i)
  assert.match(result, /different expectation/)
  return call('swarm_review_attest', { claims: [
    { id: 'run-comparison', verdict: 'not-met', evidence: 'git diff --no-index --exit-code: exit 1 against required expectation' },
  ] })
}

// Compare all presets against the same two-row Team inventory.
function boardProbe(task, declarations, messages, calls, result) {
  const role = process.env.SWARM_BOARD_PROBE
  const root = task === 'SPECIALIZATION_ROOT_ONLY'
  const names = declarations.map(t => t.name)
  if (root) {
    assert.deepEqual(declarations.find(t => t.name === 'swarm_task').parameters.properties.action.enum,
      ['list', 'get', 'claim', 'complete', 'release', 'set_dependencies'])
    for (const name of [...specialized, 'swarm_graph', 'swarm_task', 'swarm_review', 'swarm_child', 'swarm_skills',
      'swarm_review_open', 'swarm_review_accept', 'swarm_review_integrate']) assert.ok(names.includes(name), name)
    if (!calls.length) return call('enable_agent_teams')
    if (calls.length <= 2) return call('team_task_create', {
      subject: calls.length === 1 ? 'Alpha' : 'Beta', description: 'Inventory fixture', blocked_by: [], write_scopes: [],
    })
    if (calls.length === 3) return call('team_task_update', { action: 'claim', task_id: 'task-1', expected_revision: 1 })
    if (calls.length >= 4 && calls.length < 8) return inventoryViews(declarations, calls.slice(4), result)
    if (calls.length === 8) {
      inventoryViews(declarations, calls.slice(4), result)
      return dispatch(role, 'DO_INVENTORY', role === 'developer'
        ? { workspace: fixturePath('developer-tree'), sha: candidate }
        : { workspace: fixturePath('base-tree'), sha: base, review_id: '' })
    }
    const finished = messages.some(m => m.source?.kind === 'subagent-settled' && textOf(m).includes('FOUR_VIEWS_OK'))
    return answer(finished ? `${role}_INVENTORY_OK` : 'Waiting for inventory.')
  }
  assert.equal(task, 'DO_INVENTORY')
  const swarm = role === 'reviewer' ? ['swarm_graph', 'swarm_review', 'swarm_skills', 'swarm_task'] : ['swarm_skills']
  assert.deepEqual(names.filter(n => n.startsWith('swarm_')).sort(), swarm)
  for (const name of ['subagent', 'subagent_fork', 'workflow', 'interrupt_agent', 'experiment_create_sessions', 'enable_agent_teams']) {
    assert.ok(!names.includes(name), `${role} sees ${name}`)
  }
  if (role === 'reviewer') {
    assert.deepEqual(names.sort(), [...swarm, 'read', 'glob', 'grep', 'skill', 'team_task_list'].sort())
    const props = declarations.find(t => t.name === 'swarm_task').parameters.properties
    assert.deepEqual(props.action.enum, ['list', 'get'])
    assert.ok(!('expected_revision' in props || 'blocked_by' in props))
    if (!calls.length) return call('swarm_task', { action: 'list' })
    if (calls.length === 1) {
      assert.match(result, /^2 task\(s\) on the board\n  task-1 .*owner lead — Alpha\n  task-2 .*unowned — Beta/)
      return call('swarm_task', { action: 'get', task_id: 'task-1' })
    }
    if (calls.length === 2) assert.match(result, /^Task task-1 .*\n  subject: Alpha\n  owner: lead\n/)
    return inventoryViews(declarations, calls.slice(2), result)
  }
  assert.deepEqual(names.filter(n => n.startsWith('team_task_')), ['team_task_list'])
  return inventoryViews(declarations, calls, result)
}

function inventoryViews(declarations, calls, result) {
  const board = declarations.find(t => t.name === 'team_task_list')
  assert.deepEqual(Object.keys(board.parameters.properties).sort(), ['cursor','limit','ownership','readiness','status'])
  const alpha = ['task-1', 'Alpha', 'lead'], beta = ['task-2', 'Beta', undefined]
  const views = [['any', [alpha, beta]], ['unowned', [beta]], ['assigned', [alpha]], ['name:lead', [alpha]]]
  if (calls.length) {
    const rows = JSON.parse(result).tasks.map(t => [t.id, t.subject, t.owner])
    assert.deepEqual(rows, views[calls.length - 1][1])
  }
  if (calls.length === views.length) return answer('FOUR_VIEWS_OK')
  return call('team_task_list', { ownership: views[calls.length][0], readiness: 'any', status: 'any', cursor: 0, limit: 50 })
}

class FixtureAdapter extends LlmAdapter {
  async * stream(options) {
    try {
      yield* this.respond(options)
    } catch (error) {
      process.stderr.write(`${error.stack}\n`)
      throw error
    }
  }

  respond({ messages, tools: declarations }) {
    if (!declarations) return answer('Specialization fixture')
    const tools = declarations.map(({ name }) => name)
    const input = messages.find(message => message.role === 'user' && ['user', 'agent-message'].includes(message.source?.kind))
    const initialText = input?.content.find(block => block.type === 'text' && /^(DO_|SPECIALIZATION_ROOT_ONLY)/.test(block.text))?.text ?? ''
    const task = initialText.split('\n')[0]
    if (process.platform === 'win32' && /^(DO_DEVELOP|DO_TEST )/.test(task)) {
      assert.match(initialText, /Windows Host \((?:powershell|pwsh)\.exe\): check \$PSVersionTable/i)
    }
    if (process.env.SWARM_SCHEMA_PROBE) {
      const mode = process.env.SWARM_SCHEMA_PROBE
      const expected = mode === 'workspace-write' ? ['danger-full-access'] : ['workspace-write', 'danger-full-access']
      for (const name of [shell, 'write', 'edit', 'apply_patch']) {
        const properties = declarations.find(tool => tool.name === name)?.parameters.properties
        if (process.env.SWARM_PROBE_APPROVAL === 'never') {
          assert.ok(properties && !('sandbox_permissions' in properties) && !('justification' in properties), `${name} never ${mode}`)
          continue
        }
        assert.deepEqual(properties?.sandbox_permissions?.enum, expected, `${name} escalation targets for ${mode}`)
        assert.equal(properties?.justification.type, 'string')
      }
      return answer('SCHEMA_OK ' + mode)
    }
    if (/^(SPECIALIZATION_ROOT_ONLY|DO_DEVELOP|DO_TEST )/.test(task)) {
      for (const name of [shell, 'write', 'edit', 'apply_patch']) {
        const declaration = declarations.find(tool => tool.name === name)
        const schema = declaration?.parameters
        assert.ok(schema, `Missing native ${name}`)
        assert.ok(!('sandbox_permissions' in schema.properties) && !('justification' in schema.properties),
          `Redundant escalation fields in ${task}: ${name}`)
        for (const strict of [false, true]) {
          const [wire] = convertResponsesTools([declaration], { strict })
          assert.ok(!('sandbox_permissions' in wire.parameters.properties) && !('justification' in wire.parameters.properties))
        }
      }
    }
    const calls = messages.filter(message => message.role === 'assistant')
      .flatMap(message => message.content.filter(block => block.type === 'tool-call'))
    const last = calls.at(-1)?.name
    const toolResult = messages.findLast(message => message.role === 'tool')
    const result = toolResult ? textOf(toolResult) : ''
    if (process.env.SWARM_BOARD_PROBE) {
      assert.ok(!toolResult?.isError, result)
      return boardProbe(task, declarations, messages, calls, result)
    }
    const sha = task.split(' ')[1]
    let response
    if (task === 'SPECIALIZATION_ROOT_ONLY') {
      response = lead(messages, tools, calls, last, result, toolResult?.isError)
    } else {
      assert.ok(messages.every(message => !textOf(message).includes('SPECIALIZATION_ROOT_ONLY')), 'Child inherited parent chat')
      assert.ok(specialized.every(name => !tools.includes(name)), 'Child can see a specialized entry')
      if (/^DO_(DEVELOP|REVIEW|TEST)/.test(task)) {
        assert.ok(initialText.includes(`Coordinator review queue root: ${JSON.stringify(canonical(fixturePath('coordinator')))}`))
        if (task !== 'DO_DEVELOP') assert.ok(initialText.includes(`Bound review queue item ID: ${reviewId}`))
      }
      if (task === 'DO_DEVELOP') response = develop(last, result, toolResult?.isError)
      else if (task.startsWith('DO_REVIEW ')) response = review(tools, calls, last, result, sha, toolResult?.isError)
      else if (task.startsWith('DO_TEST ')) {
        assert.ok(!tools.includes('swarm_review'), 'Bound Tester sees the incompatible legacy schema')
        const attest = declarations.find(tool => tool.name === 'swarm_review_attest')
        assert.ok(attest, 'Bound Tester has no attestation tool')
        assert.deepEqual(Object.keys(attest.parameters.properties), ['claims'])
        response = testCandidate(calls, last, result, sha, toolResult?.isError)
      }
      else if (task === 'DO_GENERIC') response = answer('GENERIC_PASSED')
      else if (task === 'DO_COORDINATOR_CHILD') {
        if (!last) return dispatch('reviewer', 'NEVER_START')
        assert.equal(toolResult?.isError, true, result)
        assert.match(result, /unknown|not found|not available/i)
        response = answer('COORDINATOR_CHILD_DENIED')
      }
      else throw new Error(`Unexpected fixture task: ${task}`)
    }
    return response
  }
}

export const name = 'specialization-test-llm'
export const inject = ['llm', 'tools', 'agentPresets', 'workingDirectory']

export function apply(ctx) {
  const expected = ['swarm-developer', 'swarm-reviewer', 'swarm-tester', 'standard', 'swarm-coordinator']
  ctx.on('agent/created', async ({ agent }) => {
    if (agent.session.header.origin === 'subagent') {
      const preset = ctx.agentPresets.composedPreset(agent.ctx)
      if (process.env.SWARM_BOARD_PROBE) {
        assert.equal(preset, `swarm-${process.env.SWARM_BOARD_PROBE}`)
        assert.equal(getSpecialistAssignment(agent).reviewId, undefined)
        if (preset === 'swarm-tester') await checkLocalGuard(agent, 'swarm_review_attest', /bound swarm_review_attest/)
        if (preset === 'swarm-reviewer') await checkLocalGuard(agent, 'swarm_review_record', /only read/)
        return
      }
      assert.equal(preset, expected.shift(), 'Unexpected child preset')
      const role = preset.replace(/^swarm-/, '')
      if (['developer', 'reviewer', 'tester'].includes(role)) {
        const directory = { developer: 'developer-tree', reviewer: 'review-tree', tester: 'test-tree' }[role]
        const workspace = canonical(fixturePath(directory))
        assert.equal(ctx.workingDirectory.get(agent.session), workspace, 'Host child working directory')
        const sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: workspace, encoding: 'utf8' }).trim()
        assert.deepEqual(getSpecialistAssignment(agent), {
          role, parentId: agent.session.header.parentSession, workspace, sha,
          queueRoot: canonical(fixturePath('coordinator')),
          ...(role === 'developer' ? {} : { reviewId, digest: process.env.SWARM_FIXTURE_DIGEST,
            components: [{ id: 'app', repo: canonical(fixturePath('coordinator')), workspace, base, sha, common: canonical(join(fixturePath('coordinator'), '.git')) }],
            criteria: checks.filter(c => c.role === role).map(c => ({ requirementId: 'AC-1', ...c })),
            policyDigest: createHash('sha256').update(JSON.stringify(policy, null, 2) + '\n').digest('hex') }),
        })
      }
      if (preset === 'swarm-reviewer') await checkLocalGuard(agent, 'probe_agent_local_mutation', /The Swarm Reviewer may only read/)
      if (preset === 'swarm-tester' || preset === 'swarm-developer') {
        for (const name of ['team_task_create', 'team_task_update', 'team_task_get']) {
          await checkLocalGuard(agent, name, /may only list board tasks/)
        }
        await checkLocalGuard(agent, 'swarm_delegate_developer', /may not control lanes/)
      }
    } else {
      assert.ok(specialized.every(name => !ctx.tools.get(name, agent)), 'Default composition exposes role dispatch')
      await ctx.agentPresets.select(agent, 'swarm-coordinator')
      const original = agent.ctx.tools.get(shell, agent)
      const dispose = agent.ctx.tools.restrict({ deny: [shell] })
      assert.equal(agent.ctx.tools.get(shell, agent), undefined, 'Projection kept a withdrawn shell visible')
      dispose()
      assert.equal(agent.ctx.tools.get(shell, agent), original, 'Unchanged entry lost its stable identity')
    }
  })
  ctx.llm.registerAdapter(['swarm-fixture'], new FixtureAdapter())
}

async function checkLocalGuard(agent, name, refusal) {
  const tools = agent.ctx.tools
  let executed = false
  const remove = tools.register({
    name, description: 'Check the guard on an agent-local registration',
    parameters: { type: 'object', properties: {} },
    output: { schema: { type: 'string' }, render: () => [] },
    async execute() { executed = true; return 'guard did not run' },
  })
  try {
    const result = await tools.execute({
      agent, signal: AbortSignal.timeout(5000), calls: [{
        type: 'tool-call', id: `guard-check-${name}`, name, arguments: '{}',
      }],
    })
    assert.equal(executed, false)
    assert.match(JSON.stringify(result.results), refusal)
  } finally {
    remove()
  }
}
