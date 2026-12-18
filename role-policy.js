import Schema from '@deepseek-ai/schemastery'
import { SWARM_ROLES, claimAgentRole } from './role-registry.js'

export const name = 'swarm-role-tool-policy'
export const inject = ['tools']
export const Config = Schema.object({
  role: Schema.union(SWARM_ROLES).required(),
})

const reviewTools = new Set(['read', 'grep', 'glob', 'skill'])
const specialistTools = ['swarm_delegate_developer', 'swarm_delegate_reviewer', 'swarm_delegate_tester']

export function apply(ctx, { role }) {
  // The preset's guard also denies tools added directly to the agent scope,
  // which an inherited-tool mask alone cannot remove.
  if (role === 'reviewer') {
    ctx.tools.guard(({ name }) => reviewTools.has(name) ? undefined : 'The Swarm Reviewer may only read, search, and load skills.')
  }

  const masks = new Set()
  ctx.effect(() => () => {
    for (const dispose of masks) dispose()
  })
  ctx.on('agent/created', ({ agent }) => {
    const release = claimAgentRole(agent, role)
    if (release !== undefined) agent.ctx.effect(() => release)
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
