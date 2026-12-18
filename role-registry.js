/** Declared Swarm roles, keyed by the live Agent id that a preset claimed. */

export const SWARM_ROLES = ['coordinator', 'developer', 'tester', 'reviewer']

const claimed = new Map()
const declaredRoles = new Set(SWARM_ROLES)

/**
 * Record the role a mounted preset declares for one Agent.
 * @param {{ id?: string }} agent - the live Agent created in the preset scope.
 * @param {string} role - the role declared by that preset.
 * @returns {(() => void) | undefined} a release callback, when the Agent has an id.
 */
export function claimAgentRole(agent, role) {
  if (!declaredRoles.has(role)) throw new Error(`Unknown Swarm role: ${role}`)
  if (typeof agent?.id !== 'string' || agent.id.length === 0) return undefined
  const previous = claimed.get(agent.id)
  if (previous !== undefined && previous !== role) {
    throw new Error(`Agent ${agent.id} already declared Swarm role ${previous}, not ${role}`)
  }
  claimed.set(agent.id, role)
  return () => {
    if (claimed.get(agent.id) === role) claimed.delete(agent.id)
  }
}

/**
 * Read the role claimed for an Agent; an undeclared Agent has none.
 * @param {{ id?: string }} agent - the Agent or prompt scope being rendered.
 * @returns {string | undefined} its declared role.
 */
export function claimedAgentRole(agent) {
  return typeof agent?.id === 'string' ? claimed.get(agent.id) : undefined
}
