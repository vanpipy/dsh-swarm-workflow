// Deterministic model for the real installed-DSH skill lifecycle test.
// It does not claim to measure model quality. It performs the tool calls of a
// cold reader: discover, load, write through the host, reload in a new process,
// and execute the generated project skill against a real CLI.
import assert from 'node:assert/strict'
import { appendFileSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const resolve = createRequire(join(process.env.DSH_INSTALL_DIR, 'package.json')).resolve
const { LlmAdapter } = await import(pathToFileURL(resolve('@deepseek-ai/dsh-llm')).href)
const stage = process.env.SWARM_WORKFLOW_STAGE
const logPath = process.env.SWARM_WORKFLOW_EVIDENCE_LOG
const template = (relative) => readFileSync(new URL(`./verify-ledger-template/${relative}`, import.meta.url), 'utf8')
const correctionTemplate = (relative) => readFileSync(new URL(`./correct-template/${relative}`, import.meta.url), 'utf8')
let sequence = 0
let generatedSkillBody = ''
let evidenceRun = ''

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
const call = (name, args) => reply([{ type: 'tool-call', id: `workflow-${++sequence}`, name, arguments: JSON.stringify(args) }])
const answer = (text) => reply([{ type: 'text', text }])
const textOf = (message) => (message?.content ?? []).filter((block) => block.type === 'text').map((block) => block.text).join('')
const shellCall = (command) => call('pwsh', { command, description: 'Run the written verification instructions' })
const write = (file_path, content) => call('write', { file_path, content })
const read = (file_path) => call('read', { file_path })
const load = (name) => call('skill', { name })
const note = (entry) => {
  if (logPath) appendFileSync(logPath, `${JSON.stringify({ stage, ...entry })}\n`)
}

const generated = {
  'master': '.agents/skills/verify-ledger/SKILL.md',
  'script': '.agents/skills/verify-ledger/scripts/verify.mjs',
  'feature-index': '.agents/skills/verify-ledger/features/README.md',
  'feature-add-list': '.agents/skills/verify-ledger/features/add-and-list.md',
  'feature-help': '.agents/skills/verify-ledger/features/help.md',
}
const templates = {
  'master': 'SKILL.md',
  'script': 'scripts/verify.mjs',
  'feature-index': 'features/README.md',
  'feature-add-list': 'features/add-and-list.md',
  'feature-help': 'features/help.md',
}
const writes = ['master', 'script', 'feature-index', 'feature-add-list', 'feature-help']
const out = '.agents/verification/ledger/run-001'

function author(messages, tools, calls, last, result, toolMessage) {
  const catalog = messages.map(textOf).join('\n')
  assert.ok(['skill', 'write', 'read', 'pwsh'].every((name) => tools.includes(name)), `missing authoring tools: ${tools.join(', ')}`)
  if (calls.length === 0) {
    assert.ok(catalog.includes('<available_skills>') && catalog.includes('`swarm-author-skill`'), 'authoring skill absent from first catalog')
    assert.ok(catalog.includes('`swarm-create-verification-skill`') && catalog.includes('DSH verify-&lt;app&gt; skill'), 'verification skill missing its intended catalog description')
    assert.ok(catalog.includes('`swarm-correct`') && catalog.includes('Turn repeated repository mistakes'), 'correction skill missing its intended catalog description')
    assert.ok(!catalog.includes('`verify-ledger`'), 'generated skill existed before authoring')
    note({ event: 'catalog', names: ['swarm-author-skill', 'swarm-create-verification-skill', 'swarm-correct', 'verify-ledger=absent'] })
    return load('swarm-author-skill')
  }
  if (calls.length === 1) {
    assert.notEqual(toolMessage?.isError, true, result)
    assert.match(result, /# Author a skill/)
    assert.match(result, /Project skill:[\s\S]*\.agents\/skills\/<name>\/SKILL\.md/)
    assert.match(result, /Plugin-owned skill:[\s\S]*edit the plugin's source tree/)
    assert.doesNotMatch(result, /poteto-mode|pstack|skill-creator/)
    note({ event: 'loaded', name: 'swarm-author-skill', ownedBy: 'dsh-swarm-workflow' })
    return load('swarm-create-verification-skill')
  }
  if (calls.length === 2) {
    assert.notEqual(toolMessage?.isError, true, result)
    assert.match(result, /# Create a verification skill/)
    assert.match(result, /\.agents\/skills\/verify-<app>\/SKILL\.md/)
    assert.match(result, /fresh DSH\s+session/)
    assert.match(result, /Evidence survives cleanup/)
    assert.match(result, /piped stdio can fail with `EPERM`/)
    assert.doesNotMatch(result, /poteto-mode|pstack|skill-creator/)
    note({ event: 'loaded', name: 'swarm-create-verification-skill', ownedBy: 'dsh-swarm-workflow' })
    return write(generated[writes[0]], template(templates[writes[0]]))
  }
  if (calls.length >= 3 && calls.length <= 7) {
    assert.notEqual(toolMessage?.isError, true, result)
    const completedIndex = calls.length - 3
    assert.equal(JSON.parse(calls.at(-1).arguments).file_path, generated[writes[completedIndex]])
    const nextIndex = calls.length - 2
    if (nextIndex >= writes.length) return read(generated.master)
    return write(generated[writes[nextIndex]], template(templates[writes[nextIndex]]))
  }
  if (calls.length === 8) {
    assert.notEqual(toolMessage?.isError, true, result)
    assert.match(result, /name: verify-ledger/)
    assert.match(result, /# Verify the Ledger CLI/)
    note({ event: 'generated-skill-written', files: writes.map((name) => generated[name]) })
    return answer('WORKFLOW_AUTHORED: verify-ledger in .agents/skills; body read back from disk')
  }
  throw new Error(`Unexpected authoring step ${calls.length}; last=${last}`)
}

function verifyGenerated(messages, tools, calls, last, result, toolMessage) {
  assert.ok(['skill', 'read', 'pwsh'].every((name) => tools.includes(name)), `missing verification tools: ${tools.join(', ')}`)
  const catalog = messages.map(textOf).join('\n')
  if (calls.length === 0) {
    assert.ok(/`verify-ledger`.*real add-and-list journey/.test(catalog), 'generated skill absent from the cold catalog')
    assert.ok(catalog.includes('`swarm-author-skill`') && catalog.includes('`swarm-create-verification-skill`'), 'bundled workflow skills absent from the cold catalog')
    assert.ok(catalog.includes('`swarm-correct`'), 'correction workflow absent from the cold catalog')
    note({ event: 'catalog', names: ['verify-ledger', 'swarm-author-skill', 'swarm-create-verification-skill', 'swarm-correct'] })
    return load('verify-ledger')
  }
  if (calls.length === 1) {
    assert.notEqual(toolMessage?.isError, true, result)
    assert.match(result, /# Verify the Ledger CLI/)
    assert.match(result, /scripts\/verify\.mjs --doctor/)
    assert.match(result, /scripts\/verify\.mjs --out \.agents\/verification\/ledger\/run-001/)
    assert.match(result, /must remain after cleanup/)
    assert.doesNotMatch(result, /poteto-mode|pstack|swarm-create-verification-skill/)
    generatedSkillBody = result
    note({ event: 'loaded', name: 'verify-ledger', source: 'cold session from project .agents/skills' })
    const doctor = generatedSkillBody.match(/[^\s`]*scripts\/verify\.mjs\s+--doctor/)?.[0]
    assert.ok(doctor, 'the loaded skill did not publish its doctor command')
    return shellCall(`node ${doctor}`)
  }
  if (calls.length === 2) {
    assert.notEqual(toolMessage?.isError, true, result)
    assert.match(result, /"doctor": "verify-ledger"/)
    assert.match(result, /"passed"\s*:\s*true/)
    note({ event: 'doctor', command: JSON.parse(calls.at(-1).arguments).command, passed: true })
    const drive = generatedSkillBody.match(/[^\s`]*scripts\/verify\.mjs\s+--out\s+\.agents\/verification\/ledger\/run-001/)?.[0]
    assert.ok(drive, 'the loaded skill did not publish its drive command')
    return shellCall(`node ${drive}`)
  }
  if (calls.length === 3) {
    assert.notEqual(toolMessage?.isError, true, result)
    assert.match(result, /"passed"\s*:\s*true/)
    assert.match(result, /"scratchRemoved"\s*:\s*true/)
    assert.match(result, /"itemPersisted"\s*:\s*true/)
    note({ event: 'drive', command: JSON.parse(calls.at(-1).arguments).command, passed: true, scratchRemoved: true })
    const drive = JSON.parse(calls.at(-1).arguments).command
    const evidencePath = drive.match(/--out\s+(\S+)/)?.[1]
    assert.ok(evidencePath && generatedSkillBody.includes('summary.json') && generatedSkillBody.includes('transcript.json'), 'the loaded skill did not name its evidence paths')
    evidenceRun = evidencePath
    return read(`${evidencePath}/summary.json`)
  }
  if (calls.length === 4) {
    assert.notEqual(toolMessage?.isError, true, result)
    assert.match(result, /"verify"\s*:\s*"ledger"/)
    assert.match(result, /"scratchRemoved"\s*:\s*true/)
    assert.match(result, /summary\.json/)
    return read(`${evidenceRun}/transcript.json`)
  }
  if (calls.length === 5) {
    assert.notEqual(toolMessage?.isError, true, result)
    assert.match(result, /node app\.mjs add Ship the report/)
    assert.match(result, /added: Ship the report/)
    assert.match(result, /node app\.mjs list/)
    assert.match(result, /1\. \[ \] Ship the report/)
    note({ event: 'evidence-read-after-run', artifacts: ['summary.json', 'transcript.json'] })
    return answer(`VERIFICATION_PASSED: verify-ledger; evidence=${out}/summary.json`)
  }
  throw new Error(`Unexpected verification step ${calls.length}; last=${last}`)
}

function correctRepository(messages, tools, calls, last, result, toolMessage) {
  assert.ok(['skill', 'read', 'write', 'pwsh'].every((name) => tools.includes(name)), `missing correction tools: ${tools.join(', ')}`)
  const catalog = messages.map(textOf).join('\n')
  if (calls.length === 0) {
    assert.ok(catalog.includes('`swarm-correct`') && catalog.includes('Turn repeated repository mistakes'), 'correction workflow absent from the cold catalog')
    note({ event: 'catalog', names: ['swarm-correct'], correctionSkillAbsentBeforeLoad: true })
    return load('swarm-correct')
  }
  if (calls.length === 1) {
    assert.notEqual(toolMessage?.isError, true, result)
    assert.match(result, /# Correct recurring repository mistakes/)
    assert.match(result, /The normal\s+deliverable is a repository change with a working\s+constraint\. It is not a new skill/)
    assert.match(result, /Architecture or structure[\s\S]*Types or schema[\s\S]*Lint or structural check[\s\S]*Behavior test[\s\S]*Instructions, then a skill, only for judgment/)
    assert.match(result, /Replay a real past mistake/)
    assert.match(result, /same command locally and in the repository's CI/)
    assert.doesNotMatch(result, /poteto-mode|pstack|swarm-author-skill/)
    note({ event: 'loaded', name: 'swarm-correct', ownedBy: 'dsh-swarm-workflow', outputIsNotASkill: true })
    return read('AGENTS.md')
  }
  if (calls.length === 2) {
    assert.notEqual(toolMessage?.isError, true, result)
    assert.match(result, /Task IDs in `TASKS\.md` use the `TASK-<number>` form/)
    assert.match(result, /Not automated yet/)
    return read('docs/reviews.md')
  }
  if (calls.length === 3) {
    assert.notEqual(toolMessage?.isError, true, result)
    assert.match(result, /Review 19 \(2026-11-02\).*bare|\- 42:/)
    assert.match(result, /Review 23 \(2026-11-19\)/)
    note({ event: 'recurrence', evidence: ['docs/reviews.md:3', 'docs/reviews.md:4'], writtenRuleViolated: true })
    return read('TASKS.md')
  }
  if (calls.length === 4) {
    assert.notEqual(toolMessage?.isError, true, result)
    assert.match(result, /- TASK-12: Document the CLI/)
    assert.match(result, /- 68: Add offline mode/)
    note({ event: 'observed-current-occurrence', location: 'TASKS.md:4' })
    return write('scripts/check-task-ids.mjs', correctionTemplate('scripts/check-task-ids.mjs'))
  }
  if (calls.length === 5) {
    assert.notEqual(toolMessage?.isError, true, result)
    return shellCall('node scripts/check-task-ids.mjs')
  }
  if (calls.length === 6) {
    assert.match(result, /\[exit code: 1\]/, `recorded mistake did not make the check fail: ${result}`)
    assert.match(result, /TASKS\.md:4: bare task id "68"; write TASK-68 instead/)
    note({ event: 'replay-failed-as-required', command: 'node scripts/check-task-ids.mjs', location: 'TASKS.md:4', diagnosticNamesReplacement: true, exitCode: 1 })
    return write('TASKS.md', correctionTemplate('TASKS.md'))
  }
  if (calls.length === 7) {
    assert.notEqual(toolMessage?.isError, true, result)
    return shellCall('node scripts/check-task-ids.mjs')
  }
  if (calls.length === 8) {
    assert.notEqual(toolMessage?.isError, true, result)
    assert.match(result, /Task IDs use TASK-<number>\./)
    note({ event: 'rerun-passed-after-fix', command: 'node scripts/check-task-ids.mjs', exitCode: 0 })
    return write('package.json', correctionTemplate('package.json'))
  }
  if (calls.length === 9) {
    assert.notEqual(toolMessage?.isError, true, result)
    return write('AGENTS.md', correctionTemplate('AGENTS.md'))
  }
  if (calls.length === 10) {
    assert.notEqual(toolMessage?.isError, true, result)
    note({ event: 'rule-table-updated', file: 'AGENTS.md', enforcement: 'npm run lint:tasks', skillCreated: false, ciVerified: false })
    return read('AGENTS.md')
  }
  if (calls.length === 11) {
    assert.notEqual(toolMessage?.isError, true, result)
    assert.match(result, /`npm run lint:tasks` runs `scripts\/check-task-ids\.mjs`/)
    assert.match(result, /Judgment: reviewers apply this instruction/)
    return answer('CORRECTED: bare numeric task IDs -> scripts/check-task-ids.mjs; recorded 68 failed before fix and passed after; rule table updated; no skill created; CI unverified')
  }
  throw new Error(`Unexpected correction step ${calls.length}; last=${last}`)
}

class FixtureAdapter extends LlmAdapter {
  async * stream(options) {
    try {
      yield* this.respond(options)
    } catch (error) {
      note({ event: 'fixture-failure', message: error.message, stack: error.stack })
      process.stderr.write(`${error.stack}\n`)
      throw error
    }
  }

  respond({ messages, tools: declarations }) {
    if (!declarations) return answer('Swarm workflow fixture')
    const tools = declarations.map(({ name }) => name)
    const calls = messages.filter((message) => message.role === 'assistant')
      .flatMap((message) => message.content.filter((block) => block.type === 'tool-call'))
    const last = calls.at(-1)
    const toolMessage = messages.findLast((message) => message.role === 'tool')
    const result = toolMessage ? textOf(toolMessage) : ''
    note({ event: 'turn', toolCount: calls.length, last: last?.name ?? null, tools })
    if (stage === 'author') return author(messages, tools, calls, last?.name, result, toolMessage)
    if (stage === 'verify') return verifyGenerated(messages, tools, calls, last?.name, result, toolMessage)
    if (stage === 'correct') return correctRepository(messages, tools, calls, last?.name, result, toolMessage)
    throw new Error(`Unknown SWARM_WORKFLOW_STAGE: ${stage}`)
  }
}

export const name = 'swarm-workflow-skills-fixture-llm'
export const inject = ['llm', 'agentPresets']

export function apply(ctx) {
  ctx.on('agent/created', async ({ agent }) => {
    if (agent.session.header.origin !== 'subagent') await ctx.agentPresets.select(agent, 'swarm-developer')
  })
  ctx.llm.registerAdapter(['swarm-workflow-fixture'], new FixtureAdapter())
}
