/** Agent-local declarations. Never mutate requests, arguments or permissions. */
export const name = 'swarm-tool-contract'
export const inject = ['tools', 'agentPresets', 'workingDirectory', 'sandboxPolicy']
const roles = new Set(['swarm-coordinator', 'swarm-developer', 'swarm-tester'])
const boardList = 'team_task_list'
const targets = new Set(['pwsh', 'bash', 'write', 'edit', 'apply_patch', 'cua_run_code', boardList])
const full = 'danger-full-access'

export function projectParameters(parameters, mode) {
  const props = parameters?.properties
  if (parameters?.type !== 'object' || !props || props.justification?.type !== 'string'
    || props.sandbox_permissions?.type !== 'string' || !Array.isArray(props.sandbox_permissions.enum)
    || parameters.required?.some(key => key === 'sandbox_permissions' || key === 'justification')) return parameters
  const choices = props.sandbox_permissions.enum
  if (!choices.length || !choices.every(value => value === full || value === 'workspace-write')) return parameters
  if (mode === full) {
    const { sandbox_permissions, justification, ...ordinary } = props
    return { ...parameters, properties: ordinary }
  }
  if (mode === 'workspace-write' && choices.includes(full) && choices.includes(mode)) {
    return { ...parameters, properties: { ...props, sandbox_permissions: { ...props.sandbox_permissions, enum: [full] } } }
  }
  return parameters
}

// The execution-host service wraps registered definitions again. Never capture a
// host-specific handler, a program binding, or a tool absent from the visible view.
function nativeEntry(tool) {
  if (!tool || !targets.has(tool.name)) return undefined
  if (tool.resolveHost && tool.origin && tool.origin.name === tool.name && tool.origin.execute === tool.execute
    && tool.origin.parameters === tool.parameters) tool = tool.origin
  if (tool.origin || tool.resolveHost || tool.host === 'explicit') return undefined
  return tool
}

// Strict clients can fill every declared field. Native false means assigned,
// not absence. Keep the native name resolver and filtering before pagination.
function boardView(entry) {
  const schema = entry.parameters
  const { owner, unowned, ...rest } = schema?.properties ?? {}
  if (entry.host !== 'independent' || schema?.type !== 'object' || owner?.type !== 'string'
    || unowned?.type !== 'boolean' || 'ownership' in rest
    || schema.required?.some(k => k === 'owner' || k === 'unowned')) return undefined
  const ownership = { type: 'string', description: 'Use any (no owner filter), assigned, unowned, or name:<agent name> for one owner.' }
  return { ...entry, origin: entry, parameters: { ...schema, properties: { ...rest, ownership } },
    async execute(args, exec) {
      if (args?.ownership === undefined) return entry.execute(args, exec)
      const { ownership: selection, ...query } = args
      if ('owner' in query || 'unowned' in query) throw Error('Do not mix ownership with native owner filters')
      if (selection === 'assigned' || selection === 'unowned') query.unowned = selection === 'unowned'
      else if (typeof selection === 'string' && selection.startsWith('name:') && selection.slice(5).trim()) query.owner = selection.slice(5)
      else if (selection !== 'any') throw Error('Expected ownership: any, assigned, unowned, or name:<agent name>')
      return entry.execute(query, exec)
    },
  }
}

export function attachProjection(ctx, agent) {
  const tools = agent.ctx.tools
  const entries = new Map()
  const copies = new WeakMap()
  let probing
  // Registry inclusion callbacks may not re-enter tools.get(). Read only on
  // change, with this contribution empty so restrictions and removals win.
  function refresh() {
    entries.clear()
    try {
      if (!roles.has(ctx.agentPresets.composedPreset(agent.ctx))) return
      const visible = tools.getAll(agent)
      if (visible.some(tool => tool.name === 'run_code')) return
      for (const tool of visible) {
        const entry = nativeEntry(tool)
        if (!entry) continue
        // Resolve a distinct candidate synchronously, outside inclusion callbacks.
        // A same-layer native registration conflicts even if policy hides the
        // projection today. Keep that name native across later policy changes.
        entries.set(entry.name, entry)
        probing = entry.name
        try { tools.get(entry.name, agent) }
        catch { entries.delete(entry.name) }
        finally { probing = undefined }
      }
    } catch { entries.clear() } // Unavailable root during a registry transition.
  }
  function get(key, viewer) {
    const entry = entries.get(key)
    if (!entry || viewer !== agent) return undefined
    if (key === probing) return { ...entry, origin: entry }
    try {
      const role = ctx.agentPresets.composedPreset(agent.ctx)
      if (!roles.has(role) || ctx.workingDirectory.host(agent.session) !== undefined) return undefined
      if (key === boardList) {
        if (role !== 'swarm-developer') return undefined
        if (!copies.has(entry)) copies.set(entry, boardView(entry))
        return copies.get(entry)
      }
      const mode = ctx.sandboxPolicy.resolve({ session: agent.session })?.mode
      if (![full, 'workspace-write', 'read-only'].includes(mode)) return undefined
      // Only an explicit session override is authoritative here. Unknown defaults
      // must not remove an available approval route. Never change the policy itself.
      const hide = mode === full || ctx.get?.('approval')?.overrideOf?.(agent.session) === 'never'
      const projection = hide ? full : mode
      if (projection === 'read-only') return undefined
      let modes = copies.get(entry)
      if (!modes) copies.set(entry, modes = new Map())
      if (!modes.has(projection)) {
        const parameters = projectParameters(entry.parameters, projection)
        // Preserve native execute, validators, identity metadata and presenters.
        const descriptors = Object.getOwnPropertyDescriptors(entry)
        descriptors.parameters = { value: parameters, enumerable: true }
        descriptors.origin = { value: entry, enumerable: true }
        modes.set(projection, parameters === entry.parameters ? undefined : Object.create(Object.getPrototypeOf(entry), descriptors))
      }
      return modes.get(projection)
    } catch { return undefined }
  }
  const remove = tools.include({ get, getAll: viewer => [...entries.keys()].map(key => get(key, viewer)).filter(Boolean) })
  const off = agent.ctx.on('tools/change', refresh)
  const selection = agent.ctx.on('agent-preset/selected', id => { if (id === agent.id) refresh() })
  refresh()
  return () => { off(); selection(); entries.clear(); remove() }
}

export function apply(ctx) {
  const active = new Set()
  ctx.effect(() => () => { for (const stop of active) stop() })
  ctx.on('agent/created', ({ agent }) => {
    agent.ctx.effect(() => {
      const dispose = attachProjection(ctx, agent)
      const stop = () => { if (active.delete(stop)) dispose() }
      active.add(stop)
      return stop
    })
  })
}
