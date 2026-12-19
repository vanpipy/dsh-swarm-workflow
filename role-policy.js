import Schema from '@deepseek-ai/schemastery'
import { SWARM_ROLES, claimAgentRole } from './role-registry.js'

export const name = 'swarm-role-tool-policy'
export const inject = ['tools']
export const Config = Schema.object({
  role: Schema.union(SWARM_ROLES).required(),
})

// The Reviewer reads the tree and loads the guidance it needs. Listing the
// skills that exist is a read: the discovery rule in the worker prompt tells
// every lane to call swarm_skills before it plans, and a preset that refuses
// the tool its own prompt names is a preset that cannot follow the rule.
const reviewTools = new Set(['read', 'grep', 'glob', 'skill', 'swarm_skills'])
const specialistTools = ['swarm_delegate_developer', 'swarm_delegate_reviewer', 'swarm_delegate_tester']

/**
 * Resolve one host service without requiring it when the preset is mounted.
 * @param {object} ctx - the preset context.
 * @param {string} name - the service name.
 * @returns {any} the service, when this host provides it.
 */
function optionalService(ctx, name) {
  try {
    if (ctx[name] !== undefined) return ctx[name]
  } catch {
    // A missing Cordis accessor throws; the getter below is the other form.
  }
  try {
    return typeof ctx.get === 'function' ? ctx.get(name) : undefined
  } catch {
    return undefined
  }
}

/**
 * Whether this session already carries a Team mode choice.
 *
 * A fork inherits its parent's log. Team mode is selected by the last
 * `team/mode` event after the inherited prefix, so a fresh log has no choice
 * to preserve while an explicit choice — including "off" — does.
 * @param {any} session - the live Agent session.
 * @returns {boolean} whether a choice already exists.
 */
function hasTeamSelection(session) {
  if (typeof session?.readEvents !== 'function') return false
  try {
    const inherited = Number.isInteger(session.inheritedEventCount) ? session.inheritedEventCount : 0
    return session.readEvents(inherited).some((event) => event?.type === 'team/mode')
  } catch {
    return false
  }
}

/**
 * Enable Agent Teams for a fresh Coordinator before its first model step.
 *
 * This runs from `agent/created`, which the host awaits serially before it
 * starts the Agent loop. Its session append also synchronizes the host's Team
 * tools before that first step assembles. Only a declared Coordinator that is
 * the exact live root participates; workers and resumes keep their state.
 * @param {object} ctx - the preset context.
 * @param {object} agent - the Agent just announced by the host.
 * @param {string} source - the host's creation source.
 * @param {AbortSignal | undefined} signal - cancellation for creation.
 * @returns {Promise<void>} completion of the persistent selection.
 */
async function enableCoordinatorTeams(ctx, agent, source, signal) {
  if (source !== 'startup' || hasTeamSelection(agent?.session)) return
  if (agent?.session?.header?.origin === 'subagent') return

  const teams = optionalService(ctx, 'agentTeams')
  const subagents = optionalService(ctx, 'subagents')
  if (typeof teams?.setEnabled !== 'function' || typeof teams?.isEnabled !== 'function'
    || typeof subagents?.rootOf !== 'function') {
    throw new Error('Swarm Coordinator could not enable Agent Teams: the host did not expose the agentTeams and subagents services.')
  }
  let isLiveRoot = false
  try {
    isLiveRoot = subagents.rootOf(agent) === agent
  } catch {
    // A disposed or unowned Agent is not an acceptable Teams root.
  }
  if (!isLiveRoot) return
  if (teams.isEnabled(agent)) return
  try {
    await teams.setEnabled(agent, true, signal)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`Swarm Coordinator could not enable Agent Teams before its first step: ${reason}`, { cause: error })
  }
  if (!teams.isEnabled(agent)) {
    throw new Error('Swarm Coordinator could not enable Agent Teams before its first step: the host did not apply the selection.')
  }
}

export function apply(ctx, { role }) {
  // The preset's guard also denies tools added directly to the agent scope,
  // which an inherited-tool mask alone cannot remove.
  if (role === 'reviewer') {
    ctx.tools.guard(({ name }) => reviewTools.has(name) ? undefined : 'The Swarm Reviewer may only read, search, load, and list skills.')
  }

  const masks = new Set()
  ctx.effect(() => () => {
    for (const dispose of masks) dispose()
  })
  ctx.on('agent/created', async ({ agent, source, signal }) => {
    const release = claimAgentRole(agent, role)
    if (release !== undefined) agent.ctx.effect(() => release)
    if (role === 'coordinator') await enableCoordinatorTeams(ctx, agent, source, signal)
    const tools = agent.ctx.tools
    let dispose
    if (role === 'reviewer') {
      // At agent scope the preset's tools are inherited, so they can survive
      // the same mask that removes every other inherited Host tool.
      const available = tools.getAll(agent).map(({ name }) => name)
      dispose = tools.restrict({ allow: available.filter((name) => reviewTools.has(name)) })
    } else if (agent.session.header.origin === 'subagent') {
      // A Host can separately expose fork or a generic inherited spawn.
      dispose = tools.restrict({ deny: specialistTools })
    } else {
      return
    }
    masks.add(dispose)
    agent.ctx.effect(() => () => { masks.delete(dispose) })
  })
}
