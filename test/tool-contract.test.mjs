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
preset = 'swarm-reviewer'; assert.deepEqual(view.getAll(agent), [])
const required = { ...schemas.pwsh, required: ['justification'] }
assert.equal(projectParameters(required, full), required)
assert.equal(JSON.stringify(entries), snapshot)
stop(); assert.equal(view, undefined); assert.equal(events.size, 0)
console.log(`Historical schemas: ${projected} Swarm projections, ${controls} Standard controls; isolation and lifecycle passed`)
console.log(`SUITE CHECKS: ${projected + controls}`)
