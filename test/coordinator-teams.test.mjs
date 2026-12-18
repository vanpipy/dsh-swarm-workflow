// Coordinator Teams activation.
//
// A fresh Swarm Coordinator must have the shared board before its first model
// step. The role preset claims the Agent's role at agent/created, and the host
// awaits that serial event before starting the loop. These checks exercise the
// same listener directly: exact-root ownership, durable enablement, preserved
// user choices, and loud failures instead of a phantom board.
import assert from 'node:assert/strict'
import * as rolePolicy from '../role-policy.js'
import { claimedAgentRole } from '../role-registry.js'
import { loadHostCordis } from './lib/host-cordis.mjs'

let checks = 0
let failures = 0

/**
 * Record one check.
 * @param {string} label - what it proves.
 * @param {boolean} ok - whether it held.
 * @param {string} [detail] - failure evidence.
 * @returns {void}
 */
function check(label, ok, detail = '') {
  checks += 1
  if (ok) {
    console.log(`ok    ${label}`)
    return
  }
  failures += 1
  console.log(`FAIL  ${label}${detail ? ` -> ${detail}` : ''}`)
}

let nextId = 0

/**
 * A live Agent with the parts role-policy reads.
 * @param {object} [options] - session shape and existing Team events.
 * @returns {object} the fake Agent.
 */
function makeAgent({ origin = 'main', inherited = 0, events = [] } = {}) {
  nextId += 1
  const sessionEvents = [...events]
  const session = {
    id: `coordinator-teams-${nextId}`,
    header: { origin },
    inheritedEventCount: inherited,
    readEvents: (from) => sessionEvents.slice(from),
  }
  return {
    id: session.id,
    session,
    ctx: {
      tools: { getAll: () => [], restrict: () => () => {} },
      effect: (callback) => {
        const release = callback()
        return typeof release === 'function' ? release : () => {}
      },
    },
  }
}

/**
 * Mount one role policy against a small event bus.
 * @param {string} role - the preset role.
 * @param {object} [services] - Teams and subagent services.
 * @returns {Promise<object>} the context and its event dispatcher.
 */
function makePolicy(role, services = {}) {
  const listeners = new Map()
  const ctx = {
    agentTeams: services.teams,
    subagents: services.subagents ?? { rootOf: (agent) => agent },
    tools: {
      guard: () => {},
      restrict: () => () => {},
    },
    effect: (callback) => {
      const release = callback()
      return typeof release === 'function' ? release : () => {}
    },
    on: (name, listener) => {
      if (!listeners.has(name)) listeners.set(name, [])
      listeners.get(name).push(listener)
    },
  }
  rolePolicy.apply(ctx, { role })
  return {
    ctx,
    async created(payload) {
      const eventListeners = listeners.get('agent/created') ?? []
      for (const listener of eventListeners) await listener(payload)
    },
  }
}

/**
 * A Team service that records mode changes.
 * @param {object} [options] - starting state and optional host faults.
 * @returns {object} the fake Team service and its calls.
 */
function makeTeams({ enabled = false, fail = null, ignore = false, delayMs = 0 } = {}) {
  const calls = []
  let active = enabled
  return {
    calls,
    isEnabled: () => active,
    async setEnabled(agent, next, signal) {
      calls.push({ agent, next, signal })
      signal?.throwIfAborted()
      if (delayMs > 0) await new Promise((resolve) => { setTimeout(resolve, delayMs) })
      if (fail !== null) throw fail
      if (!ignore) active = next
    },
  }
}

{
  const root = makeAgent()
  const signal = new AbortController().signal
  const teams = makeTeams()
  const policy = makePolicy('coordinator', { teams })
  await policy.created({ agent: root, source: 'startup', signal })
  check('a fresh Coordinator is claimed before Teams changes', claimedAgentRole(root) === 'coordinator')
  check('the fresh Coordinator enables its own Teams during creation',
    teams.calls.length === 1 && teams.calls[0].agent === root && teams.calls[0].next === true)
  check('the creation cancellation signal reaches the host', teams.calls[0]?.signal === signal)
  check('the enabled selection is now readable', teams.isEnabled(root))

  await policy.created({ agent: root, source: 'startup', signal })
  check('an already enabled Coordinator does not append a second selection', teams.calls.length === 1)
}

{
  const root = makeAgent({ events: [{ type: 'team/mode', data: { enabled: false } }] })
  const teams = makeTeams()
  await makePolicy('coordinator', { teams }).created({ agent: root, source: 'startup' })
  check('a fresh session with an explicit stored off choice keeps that choice', teams.calls.length === 0 && !teams.isEnabled(root))
}

{
  const root = makeAgent({ origin: 'subagent' })
  const teams = makeTeams()
  const policy = makePolicy('coordinator', { teams })
  await policy.created({ agent: root, source: 'startup' })
  check('a subagent using the Coordinator composition never enables the tree', teams.calls.length === 0)
}

{
  const root = makeAgent()
  const teams = makeTeams()
  await makePolicy('coordinator', { teams }).created({ agent: root, source: 'resume' })
  check('a resumed Coordinator keeps its existing selection', teams.calls.length === 0)
}

{
  const root = makeAgent({ inherited: 2, events: [{ type: 'team/mode', data: { enabled: false } }, { type: 'turn/start', data: {} }] })
  const teams = makeTeams()
  await makePolicy('coordinator', { teams }).created({ agent: root, source: 'startup' })
  check('a new forked root gets a fresh selection because inherited mode events do not apply',
    teams.calls.length === 1 && teams.calls[0].next === true)
}

{
  const worker = makeAgent()
  const teams = makeTeams()
  await makePolicy('developer', { teams }).created({ agent: worker, source: 'startup' })
  check('a Developer never auto-enables Teams', teams.calls.length === 0 && claimedAgentRole(worker) === 'developer')
}

{
  const root = makeAgent()
  const teams = makeTeams()
  const policy = makePolicy('coordinator', {
    teams,
    subagents: { rootOf: () => ({ id: 'another-root' }) },
  })
  await policy.created({ agent: root, source: 'startup' })
  check('an Agent that is not the exact live root cannot enable Teams', teams.calls.length === 0)
}

{
  const root = makeAgent()
  let failure = null
  try {
    await makePolicy('coordinator', {}).created({ agent: root, source: 'startup' })
  } catch (error) {
    failure = error
  }
  check('a missing Agent Teams service rejects Coordinator creation explicitly',
    /did not expose the agentTeams and subagents services/.test(failure?.message ?? ''))
}

{
  const root = makeAgent()
  const cause = new Error('flush failed')
  const teams = makeTeams({ fail: cause })
  let failure = null
  try {
    await makePolicy('coordinator', { teams }).created({ agent: root, source: 'startup' })
  } catch (error) {
    failure = error
  }
  check('a failed Teams enable is not swallowed', failure?.cause === cause
    && /could not enable Agent Teams before its first step: flush failed/.test(failure?.message ?? ''))
}

{
  const root = makeAgent()
  const teams = makeTeams({ ignore: true })
  let failure = null
  try {
    await makePolicy('coordinator', { teams }).created({ agent: root, source: 'startup' })
  } catch (error) {
    failure = error
  }
  check('a host that ignores the selection rejects Coordinator creation explicitly',
    /host did not apply the selection/.test(failure?.message ?? '') && teams.calls.length === 1)
}

{
  const loaded = await loadHostCordis()
  if (loaded === null) {
    console.log('SUITE ARM: the installed host Cordis runtime = SKIPPED (not verified)')
  } else {
    const cordis = loaded.module
    const root = makeAgent()
    const signal = new AbortController().signal
    const teams = makeTeams({ delayMs: 15 })
    const ctx = new cordis.Context()
    ctx.provide('tools', { guard: () => {}, restrict: () => () => {}, getAll: () => [] })
    ctx.provide('subagents', { rootOf: (agent) => agent })
    ctx.provide('agentTeams', teams)
    ctx.plugin({
      inject: rolePolicy.inject,
      apply: (scope) => rolePolicy.apply(scope, { role: 'coordinator' }),
    })
    // Cordis starts a newly mounted Fiber on its scheduler.
    await new Promise((resolve) => { setTimeout(resolve, 0) })
    await ctx.serial('agent/created', { agent: root, source: 'startup', signal })
    check('the installed Cordis runtime resolves optional services and awaits the enable listener',
      teams.calls.length === 1 && teams.isEnabled(root) && teams.calls[0].signal === signal)
    console.log(`SUITE ARM: the installed Cordis runtime = ran (${loaded.path})`)
  }
}

console.log(`SUITE CHECKS: ${checks}`)
if (failures > 0) {
  console.log(`FAILED: ${failures} of ${checks} checks`)
  process.exitCode = 1
} else {
  console.log(`ALL CHECKS PASSED (${checks})`)
}
