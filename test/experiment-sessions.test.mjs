import assert from 'node:assert/strict'
import { registerExperimentSessionTool } from '../tools/experiment-sessions.mjs'

let tool
const dispose = () => {}
const registration = registerExperimentSessionTool({
  tools: { register(definition) { tool = definition; return dispose } },
})
assert.equal(registration, dispose)
assert.equal(tool.name, 'experiment_create_sessions')
assert.equal(tool.output?.schema?.type, 'object')
assert.equal(typeof tool.output.render, 'function')
const ledger = { root: 'pilot', rows: [{ arm: 'swarm', state: 'created' }], prompt: null, createdAt: '2026-12-24T00:00:00Z' }
assert.deepEqual(tool.output.render({}, ledger), [{ type: 'text', text: JSON.stringify(ledger, null, 2) }])

// DSH's schema subset excludes array bounds. Enforce them before any filesystem access.
const arms = tool.parameters.properties.arms
assert.equal('minItems' in arms, false)
assert.equal('maxItems' in arms, false)
for (const count of [0, 9]) {
  await assert.rejects(tool.execute({ root: '.', arms: Array(count) }, { agent: {} }), /one to eight arms/)
}
assert.equal(tool.isConcurrencySafe(), false)
console.log('SUITE CHECKS: 10')
