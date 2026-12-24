import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { attachProjection, projectParameters } from '../tools/tool-contract.mjs'

const fixture = name => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'))
const { schemas, rows } = fixture('tool-contract-004')
const cases = fixture('pwsh-justification-cases').map(c => [c.role, 1, c.step, c.name, c.arguments.sandbox_permissions, c.arguments.justification])
const full = 'danger-full-access', workspace = 'workspace-write'
const events = new Map()
let view, mode = full, preset = 'swarm-developer', remote, ptc = false
const entries = Object.entries(schemas).map(([name, parameters]) => Object.freeze({ name, parameters, execute() {} }))
const snapshot = JSON.stringify(entries)
let available = entries
const local = new Map()
const agent = { id: 'test', session: {}, ctx: {
  tools: {
    include(source) { view = source; return () => { view = undefined } },
    get(name, viewer) {
      const included = view.get(name, viewer)
      if (local.has(name) && included && local.get(name) !== included) throw Error(`duplicate ${name}`)
      return local.get(name) ?? included ?? available.find(t => t.name === name)
    },
    getAll(viewer) {
      if (viewer === agent) assert.deepEqual(view.getAll(agent), [])
      return ptc ? [{ name: 'run_code' }] : available.map(t => this.get(t.name, viewer))
    },
  },
  on(event, fn) { events.set(event, fn); return () => events.delete(event) },
} }
const ctx = { agentPresets: { composedPreset: () => preset }, workingDirectory: { host: () => remote },
  sandboxPolicy: { resolve({session}) { assert.equal(session, agent.session); return {mode} } } }
const stop = attachProjection(ctx, agent)
assert.equal(cases.length, 39)
assert.equal(rows.length, 85)
let projected = 0, controls = 0
for (const [role, , , name, target, reason] of [...cases, ...rows]) {
  preset = role
  events.get('agent-preset/selected')(agent.id)
  assert.equal(reason, '')
  assert.ok(schemas[name].properties.sandbox_permissions.enum.includes(target))
  const result = view.get(name, agent)
  if (role === 'standard') {
    assert.equal(result, undefined); controls++
  } else {
    const native = entries.find(e => e.name === name)
    assert.equal(result.origin, native)
    assert.equal(result.execute, native.execute)
    assert.equal(result, view.getAll(agent).find(t => t.name === name))
    assert.deepEqual(Object.keys(result.parameters.properties), Object.keys(native.parameters.properties).filter(k => !['sandbox_permissions','justification'].includes(k)))
    assert.deepEqual(result.parameters.required, native.parameters.required)
    projected++
  }
}
assert.deepEqual([projected, controls], [105, 19])
preset = 'swarm-tester'; events.get('agent-preset/selected')(agent.id)
const first = view.get('pwsh', agent)
assert.ok(first)
assert.equal(view.get('pwsh', {}), undefined)
mode = workspace
const constrained = view.get('pwsh', agent)
assert.deepEqual(constrained.parameters.properties.sandbox_permissions.enum, [full])
assert.equal(constrained.parameters.properties.justification.type, 'string')
for (mode of ['read-only', undefined, 'future-mode']) assert.equal(view.get('pwsh', agent), undefined)
ctx.get = () => ({ overrideOf: () => 'never' })
assert.equal(view.get('pwsh', agent), undefined)
mode = 'read-only'; assert.equal(view.get('pwsh', agent), first)
ctx.get = () => ({ overrideOf: () => 'ask' })
assert.equal(view.get('pwsh', agent), undefined)
mode = workspace; assert.equal(view.get('pwsh', agent), constrained)
mode = full; remote = 'remote'; assert.equal(view.get('pwsh', agent), undefined)
remote = undefined; assert.equal(view.get('pwsh', agent), first)
ptc = true; events.get('tools/change')(); assert.deepEqual(view.getAll(agent), [])
ptc = false; available = []; events.get('tools/change')(); assert.equal(view.get('pwsh', agent), undefined)
available = entries; events.get('tools/change')(); assert.equal(view.get('pwsh', agent), first)
// Desktop can contribute its own tool in the very scope where Swarm includes its view.
const desktop = entries.find(t => t.name === 'cua_run_code')
assert.ok(desktop)
for (const tool of [desktop, first.origin]) {
  mode = 'read-only'
  local.set(tool.name, tool); events.get('tools/change')()
  mode = full
  assert.equal(agent.ctx.tools.get(tool.name, agent), tool)
  assert.equal(view.get('write', agent).parameters.properties.justification, undefined)
  local.clear(); events.get('tools/change')()
  assert.equal(view.get(tool.name, agent).origin, tool)
}
preset = 'swarm-reviewer'; events.get('agent-preset/selected')(agent.id)
assert.deepEqual(view.getAll(agent), [])
const required = { ...schemas.pwsh, required: ['justification'] }
assert.equal(projectParameters(required, full), required)
assert.equal(JSON.stringify(entries), snapshot)
// Pilot 006: session-6743f1e2 (4 calls), session-1613add2 (3 calls).
const list = 'team_task_list'
const exec = {}, page = { cursor: 0, limit: 10, ready: true, status: 'pending' }
const board = Object.freeze({ name: list, host: 'independent', parameters: { type: 'object', properties: {
  owner: { type: 'string' }, unowned: { type: 'boolean' }, ready: { type: 'boolean' },
  status: { type: 'string', enum: ['pending','in_progress','completed'] }, cursor: { type: 'integer' }, limit: { type: 'integer' },
} }, execute(args, context) {
  assert.equal(context, exec)
  if (args.owner !== undefined && args.unowned !== undefined) throw Error('owner and unowned filters cannot be combined')
  return args
} })
preset = 'swarm-developer'; available = []; events.get('tools/change')()
// Team registry membership changes without a tools/change event. Test both listener orders.
events.get('subagent/start')({ id: agent.id })
available = [board]
await Promise.resolve()
const projectedBoard = agent.ctx.tools.get(list, agent)
assert.equal(projectedBoard.origin, board)
available = []; events.get('session/event')({}, { type: 'team/mode' }); await Promise.resolve()
assert.equal(view.get(list, agent), undefined)
available = [board]; events.get('subagent/start')({ id: agent.id })
assert.equal(view.get(list, agent), projectedBoard)
await Promise.resolve(); events.get('tools/change')()
assert.equal(view.get(list, agent), projectedBoard)
for (const [owner, unowned] of [['', false], ['', true], ['dev', false], ['dev', true], ['', true], ['', false], ['', true]]) {
  const old = { ...page, owner, unowned }
  assert.throws(() => board.execute(old, exec), /cannot be combined/)
  assert.ok(!Object.keys(old).every(k => k in projectedBoard.parameters.properties), 'team_task_list still advertises both conflicting filters')
}
assert.equal(projectedBoard, view.get(list, agent))
assert.equal(projectedBoard.parameters.properties.ownership.type, 'string')
const fields = projectedBoard.parameters.properties
assert.equal(fields.ready, undefined)
assert.deepEqual(fields.readiness.enum, ['any','ready','not_ready'])
assert.deepEqual(fields.status.enum, ['any', ...board.parameters.properties.status.enum])
for (const [readiness, filter] of [['ready',{ready:true}],['not_ready',{ready:false}],['any',{}]]) {
  assert.deepEqual(await projectedBoard.execute({ readiness, status:'any' }, exec), filter)
}
for (const bad of [{readiness:'false'}, {readiness:'any',ready:false}]) {
  await assert.rejects(projectedBoard.execute(bad, exec), /readiness/)
}
// 007: one fully populated strict-client request per owner view, no status fan-out.
const tasks = [{ id:'Alpha', owner:'lead', ready:false, status:'in_progress' }, { id:'Beta', ready:true, status:'pending' }]
for (const [ownership, ids] of [['any',['Alpha','Beta']], ['unowned',['Beta']], ['assigned',['Alpha']], ['name:lead',['Alpha']]]) {
  const args = Object.freeze({ ownership, readiness:'any', status:'any', cursor:0, limit:100 })
  assert.deepEqual(Object.keys(args).sort(), Object.keys(fields).sort())
  const q = await projectedBoard.execute(args, exec)
  assert.equal('ready' in q || 'status' in q, false)
  const found = tasks.filter(t => (q.owner === undefined || t.owner === q.owner)
    && (q.unowned === undefined || !t.owner === q.unowned))
  assert.deepEqual(found.map(t => t.id), ids)
}
for (const [ownership, filters] of [['any', {}], ['assigned', {unowned:false}], ['unowned', {unowned:true}], ['name:dev', {owner:'dev'}], ['name:any', {owner:'any'}]]) {
  const args = Object.freeze({ ...page, ownership })
  assert.deepEqual(await projectedBoard.execute(args, exec), { ...page, ...filters })
  assert.deepEqual(await projectedBoard.execute({ ...page, ...filters }, exec), { ...page, ...filters })
}
for (const bad of [{ownership:'name:'}, {ownership:'bad'}, {ownership:'any',owner:'dev'}, {owner:'dev',unowned:true}]) {
  await assert.rejects(async () => projectedBoard.execute(bad, exec), /ownership|cannot be combined/)
}
// 009: the root enables Teams after creation, without a subagent/start event.
preset = 'swarm-coordinator'; available = entries; events.get('agent-preset/selected')(agent.id)
assert.equal(view.get(list, agent), undefined)
available = [...entries, board]; events.get('session/event')({}, {type:'team/mode'})
assert.equal(agent.ctx.tools.get(list, agent), projectedBoard, 'Coordinator must reuse the verified Developer contract')
await Promise.resolve()
assert.equal(view.getAll(agent).find(t => t.name === list), projectedBoard)
remote = 'remote'; assert.equal(agent.ctx.tools.get(list, agent), board); remote = undefined
// Changing board eligibility must not change sandbox tool eligibility.
for (const [role, query, sandbox] of [
  ['standard', false, false], ['swarm-reviewer', true, false], ['swarm-tester', true, true],
  ['swarm-coordinator', true, true], ['swarm-developer', true, true], ['unknown', false, false],
]) {
  preset = role; events.get('agent-preset/selected')(agent.id)
  assert.equal(agent.ctx.tools.get(list, agent), query ? projectedBoard : board, role)
  assert.equal(Boolean(view.get('pwsh', agent)), sandbox, role)
}
// 014: a Tester joining an existing Team must never advertise conflicting native filters.
preset = 'swarm-tester'; available = entries; events.get('agent-preset/selected')(agent.id)
events.get('subagent/start')({ id: agent.id })
available = [...entries, board]
await Promise.resolve()
const testerList = agent.ctx.tools.get(list, agent)
assert.match(testerList.description, /failures, retries and each parallel call.*remaining budget.*Stop at the limit/)
assert.deepEqual(Object.keys(testerList.parameters.properties).sort(), ['cursor','limit','ownership','readiness','status'])
const pagination = { cursor: 0, limit: 50 }
for (const [ownership, native] of [['any', {}], ['unowned', { unowned: true }], ['assigned', { unowned: false }], ['name:lead', { owner: 'lead' }]]) {
  const query = { ...pagination, ownership, readiness: 'any', status: 'any' }
  assert.deepEqual(await testerList.execute(query, exec), { ...pagination, ...native })
}
assert.ok(board.parameters.properties.unowned)
stop(); assert.equal(view, undefined); assert.equal(events.size, 0)
console.log(`Historical schemas: ${projected} Swarm projections, ${controls} Standard controls; isolation and lifecycle passed`)
console.log(`SUITE CHECKS: ${projected + controls + 6}`)
