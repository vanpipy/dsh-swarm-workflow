// The host's own oracle: does the installed host accept what this plugin ships?
//
// The oracle extracts the installed host's own `@deepseek-ai/dsh-tools` tree
// out of the host's `app.asar`, imports the host's OWN `assertSupportedJsonSchema`
// and `NativeToolRegistry` from that tree, and asks the host about every schema
// and every definition this plugin ships. The plugin never restates the host's
// rule: the host's rule is `dsh-tools/src/json-schema.ts`, and the oracle asks
// the host's own code.
//
// The suite holds the host's complaints to a RECORDED BASELINE
// (test/fixtures/host-oracle.json). The baseline is a recorded set of known
// host complaints, NOT a claim that the plugin is clean: today the host
// refuses the `swarm_review` definition, because its output schema carries an
// `additionalProperties` that is not a boolean (index.js:2497-2501). The round
// that fixes that schema updates the baseline.
//
// The suite goes red when a complaint appears that the baseline does not
// record, and when a recorded complaint disappears without the baseline being
// updated.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { buildSwarmToolDefinitions } from '../index.js'
import { inspectDefinitions, openHostOracle } from './lib/host-oracle.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')

const checks = []
let failures = 0

/**
 * Record one check.
 *
 * @param {string} name - what the check is about.
 * @param {boolean} ok - whether the check holds.
 * @param {string} [detail] - what the check saw.
 * @returns {void}
 */
function check(name, ok, detail = '') {
  checks.push({ name, ok, detail })
  if (!ok) failures += 1
}

/**
 * The stub host of the plugin's own tool tests.
 *
 * @param {object} overrides - the services the host has.
 * @returns {object} the plugin context.
 */
function hostCtx(overrides = {}) {
  const rootSession = { id: 'session-root', session: { header: {} } }
  const agentSession = { id: 'session-agent', session: { header: { parentSession: 'session-lead', origin: 'subagent' } } }
  const workerSession = { id: 'session-worker', session: { header: { parentSession: 'session-lead', origin: 'subagent' } } }
  const agents = [rootSession, agentSession, workerSession]
  return {
    agents: {
      list: () => agents,
      get: (id) => agents.find((entry) => entry.id === id),
    },
    // Every real host has a tool registry; the graph is registered on it
    // alone, so it does not need any of the other services.
    tools: { register: () => () => {} },
    ...overrides,
  }
}

/**
 * The key a schema violation is compared by.
 *
 * @param {object} entry - the violation.
 * @returns {string} the key.
 */
function violationKey(entry) {
  return `${entry.tool}|${entry.kind}|${entry.path}|${entry.message}`
}

/**
 * The key a refused registration is compared by.
 *
 * @param {object} entry - the refusal.
 * @returns {string} the key.
 */
function registrationKey(entry) {
  return `${entry.tool}|${entry.reason}`
}

/**
 * The names two sets hold, when both hold the same names.
 *
 * @param {string[]} left - the measured names.
 * @param {string[]} right - the recorded names.
 * @returns {boolean} whether the two sets are the same.
 */
function sameNames(left, right) {
  const a = [...left].sort()
  const b = [...right].sort()
  return a.length === b.length && a.every((name, index) => name === b[index])
}

const baseline = JSON.parse(readFileSync(join(root, 'test', 'fixtures', 'host-oracle.json'), 'utf8'))
const definitions = buildSwarmToolDefinitions(hostCtx())

const oracle = await openHostOracle()
if (oracle === null) {
  console.log('SUITE ARM: host oracle = SKIPPED (no installed host found on this machine)')
  console.log('SUITE CHECKS: 0')
  process.exit(0)
}

let measured
try {
  measured = inspectDefinitions(oracle, definitions)

  // The oracle has to be able to answer both ways, or a green run would only
  // say that the oracle never said anything.
  let acceptsValid = true
  try {
    oracle.assertSupportedJsonSchema({
      type: 'object',
      properties: { name: { type: 'string' } },
      additionalProperties: false,
    })
  } catch {
    acceptsValid = false
  }
  check('the host\'s own check accepts a schema the host accepts', acceptsValid)

  let refusesBad = ''
  try {
    oracle.assertSupportedJsonSchema({ type: 'object', additionalProperties: { type: 'number' } })
  } catch (error) {
    refusesBad = String(error?.message ?? error)
  }
  check('the host\'s own check refuses a schema whose additionalProperties is not a boolean',
    refusesBad.includes('additionalProperties must be a boolean'),
    refusesBad)
} finally {
  oracle.close()
}

check('the oracle measured the installed host', oracle.closure.names.includes('dsh-tools'),
  `${oracle.closure.names.length} packages`)
check('the measured runtime closure is the recorded closure',
  sameNames(oracle.closure.names, baseline.runtimeClosure),
  oracle.closure.names.join(', '))
check('every shipped definition carries a schema the oracle checked',
  definitions.length > 0 && definitions.every((entry) => entry.parameters !== undefined && entry.output?.schema !== undefined),
  definitions.map((entry) => entry.name).join(', '))

const measuredViolations = new Set(measured.schemaViolations.map(violationKey))
const recordedViolations = new Set(baseline.schemaViolations.map(violationKey))
const unrecordedViolations = [...measuredViolations].filter((key) => !recordedViolations.has(key))
const disappearedViolations = [...recordedViolations].filter((key) => !measuredViolations.has(key))
check('every schema violation the host reports is recorded in the baseline',
  unrecordedViolations.length === 0,
  unrecordedViolations.join(' ; '))
check('every recorded schema violation is still reported by the host',
  disappearedViolations.length === 0,
  disappearedViolations.join(' ; '))

const measuredRegistrations = new Set(measured.refusedRegistrations.map(registrationKey))
const recordedRegistrations = new Set(baseline.refusedRegistrations.map(registrationKey))
const unrecordedRegistrations = [...measuredRegistrations].filter((key) => !recordedRegistrations.has(key))
const disappearedRegistrations = [...recordedRegistrations].filter((key) => !measuredRegistrations.has(key))
check('every refused registration the host reports is recorded in the baseline',
  unrecordedRegistrations.length === 0,
  unrecordedRegistrations.join(' ; '))
check('every recorded refused registration is still refused by the host',
  disappearedRegistrations.length === 0,
  disappearedRegistrations.join(' ; '))

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
