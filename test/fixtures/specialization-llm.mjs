import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const resolve = createRequire(join(process.env.DSH_INSTALL_DIR, 'package.json')).resolve
const { LlmAdapter } = await import(pathToFileURL(resolve('@deepseek-ai/dsh-llm')).href)
const shell = process.platform === 'win32' ? 'pwsh' : 'bash'
const specialized = ['developer', 'reviewer', 'tester'].map(role => `swarm_delegate_${role}`)
const candidateText = 'specialization candidate evidence'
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

function dispatch(role, prompt) {
  return call(`swarm_delegate_${role}`, { name: role, description: `Verify ${role} role handoff`, prompt })
}

function lead(messages, tools, calls, last, result) {
  for (const name of specialized) assert.ok(tools.includes(name), `${name} missing in Coordinator`)
  assert.ok(!tools.includes('team_task_create'), 'The fixture must not enable Teams')
  const notices = messages.filter(message => message.source?.kind === 'subagent-settled').map(textOf).join('\n')
  assert.doesNotMatch(notices, /failed before it finished/)
  const sha = notices.match(/CANDIDATE ([a-f0-9]{40,64})/)?.[1]
  if (!last) return call('probe_missing_preset', { prompt: 'Never start this worker', description: 'Reject missing role preset' })
  if (last === 'probe_missing_preset') {
    assert.match(result, /swarm-missing/)
    assert.doesNotMatch(result, /started subagent/)
    return dispatch('developer', 'DO_DEVELOP')
  }
  const already = name => calls.some(call => call.name === name)
  const prepared = dir => calls.some(call => call.name === shell && JSON.parse(call.arguments).command.includes(`--detach ${dir} `))
  if (sha && !already('swarm_delegate_reviewer')) {
    if (!prepared('review-tree')) return command(`git worktree add --detach review-tree ${sha}`)
    assert.match(result, /HEAD is now at/)
    return dispatch('reviewer', `DO_REVIEW ${sha}`)
  }
  if (notices.includes(`REVIEW_PASSED ${sha}`) && !already('swarm_delegate_tester')) {
    if (!prepared('test-tree')) return command(`git worktree add --detach test-tree ${sha}`)
    assert.match(result, /HEAD is now at/)
    return dispatch('tester', `DO_TEST ${sha}`)
  }
  if (notices.includes(`TEST_FAILED ${sha}`) && !already('subagent')) {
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

function develop(calls, last, result) {
  if (!last) return call('write', { file_path: 'candidate.txt', content: candidateText })
  if (last === 'write') return command('git add -- candidate.txt')
  if (calls.length === 2) return command('git -c user.name=Fixture -c user.email=fixture@example.invalid commit -m Candidate')
  if (calls.length === 3) return command('git rev-parse HEAD')
  const sha = result.match(/\b[a-f0-9]{40,64}\b/)?.[0]
  assert.ok(sha, result)
  return answer(`CANDIDATE ${sha}`)
}

function review(tools, calls, last, result, sha, toolError) {
  assert.ok(tools.includes('read'))
  // The Reviewer reads the tree, loads a skill and lists the skills that
  // apply, which is what its own prompt tells it to do before it plans. It
  // also holds the queue, board and graph reads the preset grants it, and
  // nothing that writes outside the queue.
  assert.ok(tools.includes('swarm_skills'), tools.join(', '))
  assert.ok(tools.every(tool => ['read', 'glob', 'grep', 'skill', 'swarm_skills', 'swarm_review', 'swarm_graph', 'swarm_task'].includes(tool)), tools.join(', '))
  if (!last) return call('read', { file_path: 'review-tree/candidate.txt' })
  if (last === 'read') {
    assert.notEqual(toolError, true)
    assert.match(result, /specialization candidate evidence/)
    return call('write', { file_path: 'forbidden.txt', content: 'never written' })
  }
  assert.equal(toolError, true, result)
  assert.match(result, /unknown|not found|not available|Swarm Reviewer/i)
  if (calls.length === 2) return command('git status --short')
  if (calls.length === 3) return dispatch('developer', 'NEVER_START')
  return answer(`REVIEW_PASSED ${sha}`)
}

function testCandidate(calls, last, result, sha) {
  if (!last) return command('git -C test-tree rev-parse HEAD')
  if (calls.length === 1) {
    assert.ok(result.includes(sha), result)
    return command('git diff --no-index --exit-code -- test-tree/candidate.txt expected-pass.txt')
  }
  if (calls.length === 2) {
    assert.doesNotMatch(result, /exit code: [1-9]/i)
    assert.doesNotMatch(result, /^diff --git/m)
    return command('git diff --no-index --exit-code -- test-tree/candidate.txt expected-fail.txt')
  }
  assert.match(result, /exit code: 1\b/i)
  assert.match(result, /different expectation/)
  return answer(`TEST_FAILED ${sha}`)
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
    const task = input?.content.find(block => block.type === 'text' && /^(DO_|SPECIALIZATION_ROOT_ONLY)/.test(block.text))?.text ?? ''
    const calls = messages.filter(message => message.role === 'assistant')
      .flatMap(message => message.content.filter(block => block.type === 'tool-call'))
    const last = calls.at(-1)?.name
    const toolResult = messages.findLast(message => message.role === 'tool')
    const result = toolResult ? textOf(toolResult) : ''
    const sha = task.split(' ')[1]
    let response
    if (task === 'SPECIALIZATION_ROOT_ONLY') {
      response = lead(messages, tools, calls, last, result)
    } else {
      assert.ok(messages.every(message => !textOf(message).includes('SPECIALIZATION_ROOT_ONLY')), 'Child inherited parent chat')
      assert.ok(specialized.every(name => !tools.includes(name)), 'Child can see a specialized entry')
      if (task === 'DO_DEVELOP') response = develop(calls, last, result)
      else if (task.startsWith('DO_REVIEW ')) response = review(tools, calls, last, result, sha, toolResult?.isError)
      else if (task.startsWith('DO_TEST ')) response = testCandidate(calls, last, result, sha)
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
export const inject = ['llm', 'tools', 'agentPresets']

export function apply(ctx) {
  const expected = ['swarm-developer', 'swarm-reviewer', 'swarm-tester', 'standard', 'swarm-coordinator']
  ctx.on('agent/created', async ({ agent }) => {
    if (agent.session.header.origin === 'subagent') {
      const preset = ctx.agentPresets.composedPreset(agent.ctx)
      assert.equal(preset, expected.shift(), 'Unexpected child preset')
      if (preset === 'swarm-reviewer') await checkReviewerGuard(agent)
    } else {
      assert.ok(specialized.every(name => !ctx.tools.get(name, agent)), 'Default composition exposes role dispatch')
      await ctx.agentPresets.select(agent, 'swarm-coordinator')
    }
  })
  ctx.llm.registerAdapter(['swarm-fixture'], new FixtureAdapter())
}

async function checkReviewerGuard(agent) {
  const tools = agent.ctx.tools
  let executed = false
  const remove = tools.register({
    name: 'probe_agent_local_mutation', description: 'Check the guard on an agent-local registration',
    parameters: { type: 'object', properties: {} },
    output: { schema: { type: 'string' }, render: () => [] },
    async execute() { executed = true; return 'guard did not run' },
  })
  try {
    const result = await tools.execute({
      agent, signal: AbortSignal.timeout(5000), calls: [{
        type: 'tool-call', id: 'reviewer-guard-check', name: 'probe_agent_local_mutation', arguments: '{}',
      }],
    })
    assert.equal(executed, false)
    assert.match(JSON.stringify(result.results), /The Swarm Reviewer may only read/)
  } finally {
    remove()
  }
}
