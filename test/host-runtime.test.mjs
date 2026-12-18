// The bundle on the installed host.
//
// The installed host ships its runtime inside a packed container, so this suite
// reads that container: it reads the host's own agent registry source out of
// it, and it extracts the host's own cordis runtime and drives the bundle
// against it.
//
// The failure this suite exists for is a runtime one: the host removed the
// tree queries the bundle read, so the bundle raised on every prompt render.
// A check against a model of the host cannot see that, because a model is
// written from what the bundle expects. So the bundle is applied to a context
// the host's own runtime built, with a registry that carries the host's own
// member set, and the prompt is assembled for a Coordinator, a delegated
// worker, and a delegated worker the host cannot place.
//
// When no host is installed, the arm is SKIPPED and says so: an arm that did
// not run must never read as an arm that passed.
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import * as bundle from '../index.js'
import { claimAgentRole } from '../role-registry.js'
import { asarCandidates } from './lib/host-cordis.mjs'
import { extractAsarTree, findPackageRoots, readAsarFile, readAsarHeader } from './lib/asar.mjs'

let checks = 0
let failures = 0

/**
 * Record one check.
 * @param {string} label - what the check proves.
 * @param {boolean} ok - whether it held.
 * @param {string} [detail] - the evidence when it did not hold.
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

/**
 * The packages the suite needs out of the container.
 * @returns {string[]} the package names, under the `@deepseek-ai` scope.
 */
const PACKAGES = ['cordis', 'cosmokit']

/**
 * The path of the host's agent registry build inside the container.
 * @returns {string} the path inside the container.
 */
const AGENT_REGISTRY = 'dsh/node_modules/@deepseek-ai/dsh-agent/lib/index.js'

/**
 * The installed host's container, when there is one.
 * @returns {string|null} the path of the container, or null.
 */
function findContainer() {
  for (const candidate of asarCandidates()) {
    if (existsSync(candidate)) return candidate
  }
  return null
}

/**
 * Extract the cordis runtime out of the container.
 * @param {string} asarPath - the container's path.
 * @param {string} target - the directory the packages are written to.
 * @returns {string|null} the path of the cordis entry, or null.
 */
function extractRuntime(asarPath, target) {
  const { header, base } = readAsarHeader(asarPath)
  const roots = findPackageRoots(header, '@deepseek-ai', PACKAGES)
  if (roots.length === 0) return null
  const scopeDir = join(target, 'node_modules', '@deepseek-ai')
  mkdirSync(scopeDir, { recursive: true })
  for (const name of PACKAGES) {
    const suffix = `/@deepseek-ai/${name}`
    const root = roots.find((candidate) => candidate.endsWith(suffix))
    if (root === undefined) continue
    extractAsarTree(asarPath, header, base, root, join(scopeDir, name))
  }
  const entry = join(scopeDir, 'cordis', 'lib', 'index.js')
  return existsSync(entry) ? entry : null
}

/**
 * The installed host's container, when there is one.
 * @returns {string|null} the path of the container, or null.
 */
const container = findContainer()
if (container === null) {
  console.log('host runtime: NOT FOUND - the arm is SKIPPED, not passed')
  console.log(`host runtime: looked at ${asarCandidates().join(', ')}`)
  console.log('SUITE ARM: the installed host = SKIPPED (no host runtime found on this machine)')
  console.log(`SUITE CHECKS: ${checks}`)
  console.log('HOST RUNTIME ARM SKIPPED - NOT VERIFIED')
  process.exitCode = 0
} else {
  const agentSource = readAsarFile(container, AGENT_REGISTRY)
  const target = mkdtempSync(join(tmpdir(), 'dsh-swarm-host-'))
  process.on('exit', () => { rmSync(target, { recursive: true, force: true }) })
  const cordisEntry = extractRuntime(container, target)
  const cordis = cordisEntry === null ? null : await import(pathToFileURL(cordisEntry).href)

  check('the container carries the host\'s agent registry build', agentSource !== null)
  check('the container carries the host\'s cordis runtime', cordis !== null && typeof cordis.Context === 'function')

  const source = agentSource ?? ''
  check('the host\'s registry declares no roots()', !source.includes('roots('))
  check('the host\'s registry declares no isOwnedBy()', !source.includes('isOwnedBy'))
  check('the host\'s registry declares get()', /\bget\s*\(\s*id\s*\)/.test(source))
  check('the host\'s registry declares list()', /\blist\s*\(\s*\)/.test(source))
  check('the host\'s registry declares the live agent lookup', /\bget\s*\(\s*id\s*\)\s*\{/.test(source))

  // The reader's own contract: a path the container does not carry reads as
  // null, not as a raised error. A reader that raises cannot be asked about a
  // package the host does not ship, and the bundle's own probe of the host
  // asks that question.
  let missingRead = 'not read'
  try {
    missingRead = readAsarFile(container, 'dsh/node_modules/@deepseek-ai/dsh-not-shipped/package.json')
  } catch (error) {
    missingRead = `raised: ${String(error?.message ?? error)}`
  }
  check('a path the container does not carry reads as null', missingRead === null, missingRead === null ? '' : missingRead)

  if (cordis !== null) {
    // The registry the bundle sees: the host's own member set, with the live
    // agents it keeps. A call to a member the host removed raises, which is
    // the failure this suite exists for.
    const coordinator = {
      id: 'session-coordinator',
      session: { id: 'session-coordinator', header: { id: 'session-coordinator', version: 4 } },
    }
    const worker = {
      id: 'session-worker',
      session: {
        id: 'session-worker',
        header: { id: 'session-worker', version: 4, origin: 'subagent', parentSession: 'session-coordinator' },
      },
    }
    const staleWorker = {
      id: 'session-stale',
      session: {
        id: 'session-stale',
        header: { id: 'session-stale', version: 4, origin: 'subagent', parentSession: 'session-coordinator' },
      },
    }
    const live = new Map([[coordinator.id, coordinator], [worker.id, worker], [staleWorker.id, staleWorker]])
    claimAgentRole(coordinator, 'coordinator')
    claimAgentRole(worker, 'developer')
    const registry = {
      get: (id) => live.get(id),
      list: () => [...live.values()],
    }

    const ctx = new cordis.Context()
    const sections = []
    const sources = new Set()
    const teamCalls = []
    let teamEnabled = false
    let failFlush = false
    const rootOf = (agent) => {
      if (agent === coordinator || agent === worker) return coordinator
      throw new Error('No live root')
    }
    ctx.provide('agents', registry)
    ctx.provide('skills', { register: () => () => {} })
    ctx.provide('systemPrompt', { section: (definition) => { sections.push(definition); return () => {} } })
    ctx.provide('tools', {
      register: () => () => {},
      include: (source) => { sources.add(source); return () => sources.delete(source) },
      getAll: (scope) => [{ name: 'swarm_task' }, { name: 'subagent' }, ...[...sources].flatMap((source) => source.getAll(scope))],
    })
    ctx.provide('subagents', { rootOf })
    ctx.plugin({ inject: bundle.inject, apply: bundle.apply })
    check('the switch is absent before the Team service arrives', sources.size === 0)
    ctx.provide('agentTeams', {
      isEnabled: (agent) => rootOf(agent) === coordinator && teamEnabled,
      async setEnabled(agent, enabled, signal) {
        teamCalls.push({ agent, enabled, signal })
        signal.throwIfAborted()
        teamEnabled = enabled
        if (failFlush) throw new Error('flush failed')
      },
    })
    await new Promise((resolve) => { setTimeout(resolve, 50) })

    const switchName = 'enable_agent_teams'
    const visible = (scope) => ctx.tools.getAll(scope).find((tool) => tool.name === switchName)
    const enable = visible(coordinator)
    check('the live root sees the switch even while Teams is off', enable !== undefined && !teamEnabled)
    for (const [label, agent] of [['child', worker], ['stale child', staleWorker], ['unscoped caller', undefined]]) {
      check(`the ${label} cannot resolve the switch`, visible(agent) === undefined
        && [...sources].every((source) => source.get(switchName, agent) === undefined))
    }
    if (enable !== undefined) {
      const signal = new AbortController().signal
      const failure = async (agent, callSignal) => {
        try {
          await enable.execute({}, { agent, signal: callSignal })
          return null
        } catch (error) {
          return error
        }
      }
      for (const agent of [worker, staleWorker, { ...coordinator }, undefined]) {
        check('a non-root invocation is denied before touching the Team service',
          /live root/.test((await failure(agent, signal))?.message ?? '') && teamCalls.length === 0)
      }
      const cancelled = AbortSignal.abort(new Error('cancelled'))
      check('cancellation does not turn Teams on', (await failure(coordinator, cancelled)) === cancelled.reason && !teamEnabled)
      failFlush = true
      const flushError = await failure(coordinator, signal)
      check('a failed flush reports the live change without claiming persistence',
        teamEnabled && /persistence was not confirmed/.test(flushError?.message ?? '') && flushError?.cause?.message === 'flush failed')
      failFlush = false
      const result = await enable.execute({}, { agent: coordinator, signal })
      const call = teamCalls.at(-1)
      check('a retry flushes via the host using the exact root and call signal',
        teamCalls.length === 3 && call?.agent === coordinator && call?.enabled === true && call?.signal === signal)
      check('the receipt tells the root to use the board on the next step', /next model step/.test(result))
      check('a child still cannot see the switch after Teams is enabled', visible(worker) === undefined)
    }

    const section = sections.find((entry) => entry.name === 'swarm-workflow:swarm')
    check('the bundle registered its prompt section', section !== undefined)

    if (section !== undefined) {
      let coordinatorPrompt = ''
      let workerPrompt = ''
      let stalePrompt = ''
      let raised = null
      try {
        coordinatorPrompt = section.text({ agent: coordinator, session: coordinator.session, scope: coordinator })
        workerPrompt = section.text({ agent: worker, session: worker.session, scope: worker })
        stalePrompt = section.text({ agent: staleWorker, session: staleWorker.session, scope: staleWorker })
      } catch (error) {
        raised = error
      }
      check('the prompt assembles without raising', raised === null, raised === null ? '' : String(raised?.message ?? raised))
      if (raised === null) {
        check('the coordinator gets the coordinator prompt', coordinatorPrompt.includes('Coordinator'))
        check('the delegated worker gets the worker prompt', workerPrompt !== coordinatorPrompt)
        check('a worker the host cannot place does not get the coordinator prompt', stalePrompt !== coordinatorPrompt)
        check('the capability block reports a surface the host registers',
          coordinatorPrompt.includes('Host capabilities — probed live')
            && coordinatorPrompt.includes('**Delegation:** `subagent`'))
      }
    }
  }

  console.log(`SUITE ARM: the installed host = ran (${container})`)
  console.log(`SUITE CHECKS: ${checks}`)
  if (failures === 0) {
    console.log(`ALL CHECKS PASSED (${checks})`)
  } else {
    console.log(`FAILED ${failures} of ${checks} checks`)
    process.exitCode = 1
  }
}
