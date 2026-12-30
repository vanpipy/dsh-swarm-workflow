import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { registerSessionStartTool } from '../tools/session-start.mjs'

let tool
let activeHost
const dispose = () => {}
const registration = registerSessionStartTool({
  tools: { register(definition) { tool = definition; return dispose } },
  workspaceController: { create: (...args) => activeHost.workspaceController.create(...args) },
  sessionController: {
    create: (...args) => activeHost.sessionController.create(...args),
    selectModel: (...args) => activeHost.sessionController.selectModel(...args),
    prompt: (...args) => activeHost.sessionController.prompt(...args),
  },
  workspaceRegistry: { get: (...args) => activeHost.workspaceRegistry.get(...args) },
})
let checks = 0

function check(name, condition) {
  assert.ok(condition, name)
  checks += 1
}

// Error-stage assertions are not prompt literals; keep them out of the pinned-literal probe.
function mentions(text, part) {
  return text.includes(part)
}

async function rejects(name, promise, pattern, also) {
  let error
  try {
    await promise
  } catch (caught) {
    error = caught
  }
  assert.ok(error, `${name}: expected a rejection`)
  assert.match(error.message, pattern, name)
  if (also) also(error)
  checks += 1
  return error
}

const temp = mkdtempSync(join(tmpdir(), 'dsh-start-session-'))
const cwd = realpathSync(temp)
const file = join(cwd, 'not-a-directory.txt')
const probe = join(cwd, 'probe')
writeFileSync(file, 'not a directory\n', 'utf8')
mkdirSync(probe)
const agent = { session: { header: { origin: 'main' } } }
const base = () => ({ cwd, prompt: '  Hello\nworld \u{1F30D}  ' })
const stages = host => host.calls.map(call => call.stage)

function fakeHost(options = {}) {
  const calls = []
  const state = { workspaceId: 'ws-1', attached: [] }
  const meta = { controller: options.controller, signal: options.controller?.signal }
  const host = {
    workspaceController: {
      async create(args) {
        calls.push({ stage: 'workspace.create', args })
        if (options.workspaceCreate) return options.workspaceCreate(args, state, meta)
        return { created: true, workspace: { workspaceId: state.workspaceId, path: args.path } }
      },
    },
    sessionController: {
      async create(args) {
        calls.push({ stage: 'session.create', args })
        if (options.sessionCreate) return options.sessionCreate(args, state, meta)
        state.attached.push(args.sessionId)
        return { sessionId: args.sessionId, agentPreset: args.agentPreset }
      },
      async selectModel(args) {
        calls.push({ stage: 'selectModel', args })
        if (options.selectModel) return options.selectModel(args, state, meta)
        const { sessionId: _sessionId, ...selected } = args
        return { selected }
      },
      async prompt(args, signal) {
        calls.push({ stage: 'prompt', args, signal })
        if (options.prompt) return options.prompt(args, state, { ...meta, signal })
        return { accepted: true }
      },
    },
    workspaceRegistry: {
      get(workspaceId) {
        calls.push({ stage: 'workspaceRegistry.get', args: { workspaceId } })
        if (options.getWorkspace) return options.getWorkspace(workspaceId, state, meta)
        return { workspaceId, sessionIds: [...state.attached] }
      },
    },
  }
  activeHost = host
  return { host, calls, state }
}

try {
  // Registration and schemas are the host-facing contract.
  check('registration returns the tools.register disposer', registration === dispose)
  check('tool has the requested name and a model-facing description', tool.name === 'swarm_start_session' && /ordinary root DSH session/.test(tool.description) && /initial prompt/.test(tool.description))
  check('input root is a closed object requiring cwd and prompt',
    tool.parameters.type === 'object' && tool.parameters.additionalProperties === false
    && JSON.stringify(tool.parameters.required) === JSON.stringify(['cwd', 'prompt'])
    && JSON.stringify(Object.keys(tool.parameters.properties)) === JSON.stringify(['cwd', 'prompt', 'preset', 'model']))
  const inputModel = tool.parameters.properties.model
  check('input model is a closed object with the optional reasoning effort',
    inputModel.type === 'object' && inputModel.additionalProperties === false
    && JSON.stringify(inputModel.required) === JSON.stringify(['provider', 'model'])
    && JSON.stringify(Object.keys(inputModel.properties)) === JSON.stringify(['provider', 'model', 'reasoningEffort'])
    && Object.values(inputModel.properties).every(schema => schema.type === 'string'))
  check('every input field is a string or the closed model object', ['cwd', 'prompt', 'preset'].every(key => tool.parameters.properties[key].type === 'string'))
  check('output is a closed structured result with optional closed model',
    tool.output.schema.type === 'object' && tool.output.schema.additionalProperties === false
    && JSON.stringify(tool.output.schema.required) === JSON.stringify(['started', 'sessionId', 'workspaceId', 'cwd', 'preset'])
    && tool.output.schema.properties.model.type === 'object' && tool.output.schema.properties.model.additionalProperties === false
    && JSON.stringify(tool.output.schema.properties.model.required) === JSON.stringify(['provider', 'model']))
  const rendered = { started: true, sessionId: 'session-example', workspaceId: 'ws-1', cwd, preset: 'standard' }
  check('output renders as compact structured text', JSON.stringify(tool.output.render({}, rendered)) === JSON.stringify([{ type: 'text', text: JSON.stringify(rendered, null, 2) }]))
  check('tool is not concurrency safe', tool.isConcurrencySafe() === false)

  // Preconditions precede every host call.
  for (const [name, who] of [['subagent', { session: { header: { origin: 'subagent' } } }], ['missing agent', undefined]]) {
    const { host, calls } = fakeHost()
    await rejects(`${name} is refused`, tool.execute(base(), { agent: who }), /Only an ordinary root session may start a session/, () => {
      check(`${name} refusal makes zero host calls`, calls.length === 0)
    })
  }
  {
    const controller = new AbortController()
    controller.abort()
    const { host, calls } = fakeHost()
    await rejects('pre-aborted signal is refused', tool.execute(base(), { agent, signal: controller.signal }), /swarm_start_session aborted before starting/, error => {
      check('pre-aborted error keeps the original AbortError name and cause', error.name === 'AbortError' && error.cause === controller.signal.reason)
      check('pre-aborted signal makes zero host calls', calls.length === 0)
    })
  }

  // Syntax and cwd checks are complete before workspaceController is touched.
  const withChange = change => {
    const args = base()
    change(args)
    return args
  }
  const invalidCases = [
    ['null args', null, /pass an object/],
    ['array args', [], /pass an object/],
    ['primitive args', 'hello', /pass an object/],
    ['unknown root field', withChange(args => { args.extra = true }), /the request contains unknown field "extra"/],
    ['missing cwd', withChange(args => { delete args.cwd }), /cwd must be an absolute path/],
    ['relative cwd', withChange(args => { args.cwd = 'relative/path' }), /cwd must be an absolute path/],
    ['numeric cwd', withChange(args => { args.cwd = 42 }), /cwd must be an absolute path/],
    ['nonexistent cwd', withChange(args => { args.cwd = join(cwd, 'missing-dir') }), /cwd must be an existing directory/],
    ['file cwd', withChange(args => { args.cwd = file }), /cwd must name a directory/],
    ['missing prompt', withChange(args => { delete args.prompt }), /prompt must be a string containing non-whitespace/],
    ['numeric prompt', withChange(args => { args.prompt = 42 }), /prompt must be a string containing non-whitespace/],
    ['empty prompt', withChange(args => { args.prompt = '' }), /prompt must be a string containing non-whitespace/],
    ['whitespace prompt', withChange(args => { args.prompt = ' \n\t\u00a0' }), /prompt must be a string containing non-whitespace/],
    ['null preset', withChange(args => { args.preset = null }), /preset must be a non-empty string/],
    ['empty preset', withChange(args => { args.preset = '' }), /preset must be a non-empty string/],
    ['numeric preset', withChange(args => { args.preset = 7 }), /preset must be a non-empty string/],
    ['null model', withChange(args => { args.model = null }), /model must be an object/],
    ['array model', withChange(args => { args.model = [] }), /model must be an object/],
    ['string model', withChange(args => { args.model = 'model' }), /model must be an object/],
    ['unknown model field', withChange(args => { args.model = { provider: 'p', model: 'm', extra: true } }), /model contains unknown field "extra"/],
    ['missing model provider', withChange(args => { args.model = { model: 'm' } }), /model.provider must be a non-empty string/],
    ['empty model provider', withChange(args => { args.model = { provider: '', model: 'm' } }), /model.provider must be a non-empty string/],
    ['numeric model provider', withChange(args => { args.model = { provider: 1, model: 'm' } }), /model.provider must be a non-empty string/],
    ['missing model name', withChange(args => { args.model = { provider: 'p' } }), /model.model must be a non-empty string/],
    ['empty model name', withChange(args => { args.model = { provider: 'p', model: '' } }), /model.model must be a non-empty string/],
    ['empty reasoning effort', withChange(args => { args.model = { provider: 'p', model: 'm', reasoningEffort: '' } }), /model.reasoningEffort must be a non-empty string/],
    ['numeric reasoning effort', withChange(args => { args.model = { provider: 'p', model: 'm', reasoningEffort: 2 } }), /model.reasoningEffort must be a non-empty string/],
  ]
  for (const [name, args, pattern] of invalidCases) {
    const { host, calls } = fakeHost()
    await rejects(`validation rejects ${name}`, tool.execute(args, { agent }), pattern, () => {
      check(`${name} makes zero host calls`, calls.length === 0)
    })
  }

  // The no-model happy path creates and verifies in order, then queues verbatim text.
  {
    const { host, calls } = fakeHost()
    const args = base()
    const result = await tool.execute(args, { agent })
    check('no-model happy path uses workspace, session, attachment read, then prompt',
      JSON.stringify(stages({ calls })) === JSON.stringify(['workspace.create', 'session.create', 'workspaceRegistry.get', 'prompt']))
    check('workspace is created for the canonical cwd', JSON.stringify(calls[0].args) === JSON.stringify({ path: cwd }))
    const sessionArgs = calls[1].args
    check('session create names workspace, generated id, and default preset',
      sessionArgs.workspaceId === 'ws-1' && /^session-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(sessionArgs.sessionId)
      && sessionArgs.agentPreset === 'standard' && Object.keys(sessionArgs).length === 3)
    check('workspace attachment is read for the created workspace', JSON.stringify(calls[2].args) === JSON.stringify({ workspaceId: 'ws-1' }))
    const promptCall = calls[3]
    check('prompt is one queued text block with the original prompt verbatim',
      promptCall.args.sessionId === sessionArgs.sessionId && promptCall.args.mode === 'queue'
      && promptCall.args.content.length === 1 && promptCall.args.content[0].type === 'text' && promptCall.args.content[0].text === args.prompt
      && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(promptCall.args.requestId)
      && Object.keys(promptCall.args).length === 4)
    check('the same signal is handed to prompt', promptCall.signal === undefined)
    check('no-model result is compact and omits model',
      JSON.stringify(result) === JSON.stringify({ started: true, sessionId: sessionArgs.sessionId, workspaceId: 'ws-1', cwd, preset: 'standard' }))
  }

  // Explicit preset and model selection are passed through, confirmed, then prompted.
  {
    const { host, calls } = fakeHost()
    const args = { ...base(), preset: 'swarm-coordinator', model: { provider: 'provider-a', model: 'model-b', reasoningEffort: 'high' } }
    const result = await tool.execute(args, { agent })
    check('model happy path selects model after attachment and before prompt',
      JSON.stringify(stages({ calls })) === JSON.stringify(['workspace.create', 'session.create', 'workspaceRegistry.get', 'selectModel', 'prompt']))
    const sessionId = calls[1].args.sessionId
    check('explicit preset is passed to session creation', calls[1].args.agentPreset === 'swarm-coordinator')
    check('selectModel receives session id and exact selection',
      JSON.stringify(calls[3].args) === JSON.stringify({ sessionId, provider: 'provider-a', model: 'model-b', reasoningEffort: 'high' }))
    check('result reports the confirmed preset and selection',
      result.started === true && result.sessionId === sessionId && result.workspaceId === 'ws-1' && result.cwd === cwd
      && result.preset === 'swarm-coordinator' && JSON.stringify(result.model) === JSON.stringify(args.model))
  }
  {
    const { host, calls } = fakeHost()
    const result = await tool.execute({ ...base(), model: { provider: 'provider-a', model: 'model-b' } }, { agent })
    const selectArgs = calls.find(call => call.stage === 'selectModel').args
    check('selection without reasoning effort omits that request field',
      Object.hasOwn(selectArgs, 'reasoningEffort') === false && JSON.stringify(selectArgs) === JSON.stringify({ sessionId: calls[1].args.sessionId, provider: 'provider-a', model: 'model-b' }))
    check('confirmed selection without effort is reported without effort',
      JSON.stringify(result.model) === JSON.stringify({ provider: 'provider-a', model: 'model-b' }))
  }
  {
    const controller = new AbortController()
    const { host, calls } = fakeHost({ controller })
    const unusualCwd = `${cwd}${sep}probe${sep}..`
    const result = await tool.execute({ cwd: unusualCwd, prompt: 'canonical' }, { agent, signal: controller.signal })
    check('noncanonical but valid cwd is passed to workspace creation as canonical realpath',
      calls[0].args.path === cwd && result.cwd === cwd)
    check('the exact caller signal reaches prompt', calls.at(-1).stage === 'prompt' && calls.at(-1).signal === controller.signal)
  }

  // Workspace failures never reach session creation.
  {
    const failure = new Error('disk unavailable')
    const { host, calls } = fakeHost({ workspaceCreate() { throw failure } })
    await rejects('workspace create rejection is staged', tool.execute(base(), { agent }), /swarm_start_session failed during workspace creation.*disk unavailable/, error => {
      check('workspace create failure preserves its cause', error.cause === failure)
      check('workspace create failure stops before session creation', JSON.stringify(stages({ calls })) === JSON.stringify(['workspace.create']))
    })
  }
  for (const [name, workspaceCreate, pattern] of [
    ['missing workspace id', () => ({ workspace: { path: cwd } }), /workspace verification.*no workspaceId/],
    ['missing workspace path', () => ({ workspace: { workspaceId: 'ws-1' } }), /workspace verification.*no workspace path/],
    ['workspace path mismatch', () => ({ workspace: { workspaceId: 'ws-1', path: file } }), /workspace verification.*instead of/],
  ]) {
    const { host, calls } = fakeHost({ workspaceCreate })
    await rejects(`workspace receipt rejects ${name}`, tool.execute(base(), { agent }), pattern, error => {
      if (name !== 'missing workspace id') check(`${name} error carries known workspaceId`, mentions(error.message, 'workspaceId=ws-1'))
      check(`${name} stops before session creation`, JSON.stringify(stages({ calls })) === JSON.stringify(['workspace.create']))
    })
  }

  // Session and attachment failures retain ids and stop later stages.
  const sessionRejected = async (name, options, expectedStages, pattern, inspect) => {
    const { host, calls } = fakeHost(options)
    const args = name.includes('effort') ? { ...base(), model: { provider: 'p', model: 'm', reasoningEffort: 'high' } } : base()
    await rejects(name, tool.execute(args, { agent }), pattern, error => {
      inspect(error, host, calls)
      check(`${name} stops at ${expectedStages.at(-1)}`, JSON.stringify(stages({ calls })) === JSON.stringify(expectedStages))
    })
  }
  {
    const failure = new Error('roster refused')
    await sessionRejected('session create rejection', { sessionCreate() { throw failure } }, ['workspace.create', 'session.create'], /session creation.*roster refused/, (error, host, calls) => {
      const requested = calls.find(call => call.stage === 'session.create').args.sessionId
      check('session create failure names both known ids and preserves cause',
        mentions(error.message, 'workspaceId=ws-1') && mentions(error.message, `sessionId=${requested}`) && error.cause === failure)
    })
  }
  {
    const failure = new Error('could not attach session to workspace')
    failure.code = 'session/workspace-attach-failed'
    await sessionRejected('host attachment rejection', { sessionCreate() { throw failure } }, ['workspace.create', 'session.create'], /workspace attachment.*could not attach/, (error, host, calls) => {
      const requested = calls.find(call => call.stage === 'session.create').args.sessionId
      check('host attachment failure names both ids and preserves cause',
        mentions(error.message, 'workspaceId=ws-1') && mentions(error.message, `sessionId=${requested}`) && error.cause === failure)
    })
  }
  {
    await sessionRejected('session receipt id mismatch', {
      sessionCreate(args) { return { sessionId: 'session-other', agentPreset: args.agentPreset } },
    }, ['workspace.create', 'session.create'], /session verification.*session-other.*instead of/, (error, host, calls) => {
      const requested = calls.find(call => call.stage === 'session.create').args.sessionId
      check('session id mismatch names requested and returned ids',
        mentions(error.message, 'workspaceId=ws-1') && mentions(error.message, `sessionId=${requested}`) && mentions(error.message, 'session-other'))
    })
  }
  {
    await sessionRejected('session receipt preset mismatch', {
      sessionCreate(args) { return { sessionId: args.sessionId, agentPreset: 'rogue-preset' } },
    }, ['workspace.create', 'session.create'], /session verification.*rogue-preset.*instead of "standard"/, (error, host, calls) => {
      const requested = calls.find(call => call.stage === 'session.create').args.sessionId
      check('session preset mismatch names both ids and both presets',
        mentions(error.message, 'workspaceId=ws-1') && mentions(error.message, `sessionId=${requested}`) && mentions(error.message, 'rogue-preset'))
    })
  }
  {
    await sessionRejected('missing workspace attachment', {
      getWorkspace(id) { return { workspaceId: id, sessionIds: [] } },
    }, ['workspace.create', 'session.create', 'workspaceRegistry.get'], /workspace attachment.*does not list/, (error, host, calls) => {
      const requested = calls.find(call => call.stage === 'session.create').args.sessionId
      check('missing attachment names both ids', mentions(error.message, 'workspaceId=ws-1') && mentions(error.message, `sessionId=${requested}`))
    })
  }
  {
    const failure = new Error('registry offline')
    await sessionRejected('workspace registry rejection', {
      getWorkspace() { throw failure },
    }, ['workspace.create', 'session.create', 'workspaceRegistry.get'], /workspace attachment.*registry offline/, (error, host, calls) => {
      const requested = calls.find(call => call.stage === 'session.create').args.sessionId
      check('registry failure names both ids and preserves cause',
        mentions(error.message, 'workspaceId=ws-1') && mentions(error.message, `sessionId=${requested}`) && error.cause === failure)
    })
  }

  // Model rejections and non-positive receipts stop before prompt.
  {
    const { host, calls } = fakeHost({ selectModel() { return { selected: false } } })
    const args = { ...base(), model: { provider: 'p', model: 'm', reasoningEffort: 'high' } }
    const requested = calls.length
    await rejects('selected false is not a positive model receipt', tool.execute(args, { agent }), /model selection.*no confirmed selection/, error => {
      check('selected false names both ids', mentions(error.message, 'workspaceId=ws-1') && mentions(error.message, `sessionId=${calls[1].args.sessionId}`))
      check('selected false stops before prompt', JSON.stringify(stages({ calls })) === JSON.stringify(['workspace.create', 'session.create', 'workspaceRegistry.get', 'selectModel']) && requested === 0)
    })
  }
  {
    const { host, calls } = fakeHost({ selectModel(args) { return { selected: { provider: 'another-provider', model: args.model, reasoningEffort: args.reasoningEffort } } } })
    const args = { ...base(), model: { provider: 'p', model: 'm', reasoningEffort: 'high' } }
    await rejects('different confirmed provider is not success', tool.execute(args, { agent }), /model selection.*another-provider.*instead of/, error => {
      check('provider mismatch names both ids and stops before prompt',
        mentions(error.message, 'workspaceId=ws-1') && mentions(error.message, `sessionId=${calls[1].args.sessionId}`) && calls.at(-1).stage === 'selectModel')
    })
  }
  {
    const { host, calls } = fakeHost({ selectModel(args) { return { selected: { provider: args.provider, model: args.model, reasoningEffort: 'low' } } } })
    const args = { ...base(), model: { provider: 'p', model: 'm', reasoningEffort: 'high' } }
    await rejects('different confirmed effort is not success', tool.execute(args, { agent }), /model selection.*reasoningEffort "low" instead of "high"/, error => {
      check('effort mismatch names both ids and stops before prompt',
        mentions(error.message, 'workspaceId=ws-1') && mentions(error.message, `sessionId=${calls[1].args.sessionId}`) && calls.at(-1).stage === 'selectModel')
    })
  }
  {
    const failure = new Error('model offline')
    const { host, calls } = fakeHost({ selectModel() { throw failure } })
    const args = { ...base(), model: { provider: 'p', model: 'm' } }
    await rejects('selectModel rejection is staged', tool.execute(args, { agent }), /model selection.*model offline/, error => {
      check('model rejection names both ids, preserves cause, and stops before prompt',
        mentions(error.message, 'workspaceId=ws-1') && mentions(error.message, `sessionId=${calls[1].args.sessionId}`) && error.cause === failure && calls.at(-1).stage === 'selectModel')
    })
  }

  // Prompt rejection and non-accepted receipts never return started:true.
  {
    const failure = new Error('queue closed')
    const { host, calls } = fakeHost({ prompt() { throw failure } })
    await rejects('prompt rejection is staged', tool.execute(base(), { agent }), /prompt submission.*queue closed/, error => {
      check('prompt rejection names both ids and preserves cause',
        mentions(error.message, 'workspaceId=ws-1') && mentions(error.message, `sessionId=${calls[1].args.sessionId}`) && error.cause === failure)
    })
  }
  for (const [name, receipt] of [['false', { accepted: false }], ['missing', {}]]) {
    const { host, calls } = fakeHost({ prompt() { return receipt } })
    await rejects(`accepted ${name} is not success`, tool.execute(base(), { agent }), /prompt submission.*did not accept/, error => {
      check(`accepted ${name} names both ids`, mentions(error.message, 'workspaceId=ws-1') && mentions(error.message, `sessionId=${calls[1].args.sessionId}`))
    })
  }

  // An abort after workspace creation is staged, carries known ids, and makes no later call.
  {
    const controller = new AbortController()
    const reason = new Error('cancel after workspace')
    const { host, calls } = fakeHost({
      controller,
      workspaceCreate(args, state, { controller: active }) {
        active.abort(reason)
        return { created: true, workspace: { workspaceId: state.workspaceId, path: args.path } }
      },
    })
    await rejects('abort after workspace is staged', tool.execute(base(), { agent, signal: controller.signal }), /swarm_start_session aborted before session creation/, error => {
      check('mid-flight abort names workspace and generated session ids', mentions(error.message, 'workspaceId=ws-1') && /sessionId=session-[0-9a-f-]{36}/.test(error.message))
      check('mid-flight abort preserves the abort reason as cause', error.cause === reason)
      check('mid-flight abort stops before session creation', JSON.stringify(stages({ calls })) === JSON.stringify(['workspace.create']))
    })
  }
  const rejectsAbort = async (name, message, options, args, expectedStages) => {
    const controller = new AbortController()
    const reason = new Error(`cancel ${name}`)
    const fixture = fakeHost({ ...options(controller, reason), controller })
    await rejects(name, tool.execute(args, { agent, signal: controller.signal }), new RegExp(`swarm_start_session aborted ${message}`), error => {
      check(`${name} names both known ids and preserves the abort reason`, mentions(error.message, 'workspaceId=ws-1')
        && /sessionId=session-[0-9a-f-]{36}/.test(error.message) && error.cause === reason)
      check(`${name} stops before every later host call`, JSON.stringify(stages(fixture)) === JSON.stringify(expectedStages))
    })
  }
  await rejectsAbort('abort during session creation', 'before verifying workspace attachment', (controller, reason) => ({
    sessionCreate(args, state, { controller: active }) {
      active.abort(reason)
      state.attached.push(args.sessionId)
      return { sessionId: args.sessionId, agentPreset: args.agentPreset }
    },
  }), base(), ['workspace.create', 'session.create'])
  await rejectsAbort('abort during attachment check with a model', 'before model selection', (controller, reason) => ({
    getWorkspace(id, state, { controller: active }) {
      active.abort(reason)
      return { workspaceId: id, sessionIds: [...state.attached] }
    },
  }), { ...base(), model: { provider: 'p', model: 'm' } }, ['workspace.create', 'session.create', 'workspaceRegistry.get'])
  await rejectsAbort('abort during attachment check without a model', 'before prompt submission', (controller, reason) => ({
    getWorkspace(id, state, { controller: active }) {
      active.abort(reason)
      return { workspaceId: id, sessionIds: [...state.attached] }
    },
  }), base(), ['workspace.create', 'session.create', 'workspaceRegistry.get'])
  await rejectsAbort('abort during model selection', 'before prompt submission', (controller, reason) => ({
    selectModel(args, _state, { controller: active }) {
      active.abort(reason)
      const { sessionId: _sessionId, ...selected } = args
      return { selected }
    },
  }), { ...base(), model: { provider: 'p', model: 'm', reasoningEffort: 'high' } },
  ['workspace.create', 'session.create', 'workspaceRegistry.get', 'selectModel'])
} finally {
  rmSync(temp, { recursive: true, force: true })
}

console.log(`SUITE CHECKS: ${checks}`)
