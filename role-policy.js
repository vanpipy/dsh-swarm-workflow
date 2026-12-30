import Schema from '@deepseek-ai/schemastery'
import { SWARM_ROLES, claimAgentRole } from './role-registry.js'
import { registerReviewCommands } from './index.js'
import { getSpecialistAssignment, observeSpecialist } from './specialist-dispatch.js'
import { inspectionTool } from './tools/review/inspect.mjs'

export const name = 'swarm-role-tool-policy'
export const inject = ['tools']
export const Config = Schema.object({
  role: Schema.union(SWARM_ROLES).required(),
})

// The Reviewer reads the tree, loads the guidance it needs, and records the
// review it made. Listing the skills that exist is a read: the discovery rule
// in the worker prompt tells every lane to call swarm_skills before it plans,
// and a preset that refuses the tool its own prompt names is a preset that
// cannot follow the rule. The queue is the Reviewer's one write: the queue
// tool writes the one item file and writes nothing else.
// The Reviewer's complete allow-list. Exported as data so a check can compare
// it with the independently written contract instead of only
// probing the names the suite happened to think of.
export const REVIEW_TOOLS = Object.freeze([
  'read',
  'grep',
  'glob',
  'skill',
  'swarm_skills',
  'swarm_review',
  'swarm_graph',
  'swarm_task',
  'team_task_list',
])
const reviewTools = new Set(REVIEW_TOOLS)
const specialistTools = ['swarm_delegate_developer', 'swarm_delegate_reviewer', 'swarm_delegate_tester']
const workerBoardDenied = ['team_task_create', 'team_task_update', 'team_task_get']
const laneControl = [...specialistTools, 'subagent', 'subagent_fork', 'workflow', 'spawn_teammate', 'spawn_agent',
  'interrupt_agent', 'experiment_create_sessions', 'swarm_start_session', 'enable_agent_teams']

// The three tools the Reviewer and the Coordinator share: the review queue,
// the graph read, and the board. The queue writes the review item, the board
// belongs to the Coordinator, and the graph is the Reviewer's own coverage
// evidence. The Developer and Tester presets are denied all three.
export const QUEUE_TOOLS = ['swarm_review', 'swarm_graph', 'swarm_task']

// Delegated lanes do not control other lanes and do not create lane
// worktrees. The Coordinator's role skill teaches swarm_child; the Reviewer
// never receives it because its allow-list is reviewTools.
export const LANE_TOOLS = ['swarm_child', 'swarm_worktree']

// Every bundle primitive a Developer or Tester preset is refused. The only
// remaining primitive, swarm_skills, is named by the worker prompt's discovery
// rule, so that is the one a lane may call itself. The four personas in
// cordis.patch.yml state which bundle primitives each preset may use;
// test/preset-alignment.test.mjs compares that prose with the guard's answers.
export const WORKER_DENIED_TOOLS = [...LANE_TOOLS, ...QUEUE_TOOLS]
const workerDenied = [...laneControl, ...WORKER_DENIED_TOOLS, ...workerBoardDenied,
  'swarm_review_open', 'swarm_review_accept', 'swarm_review_integrate', 'swarm_review_record', 'swarm_review_attest', 'swarm_review_inspect']

// Evidence commands are agent-local, never inherited from a parent or another preset.
function boundTo(agent, role) {
  const assignment = getSpecialistAssignment(agent)
  return assignment?.role === role && Boolean(assignment.reviewId)
}

// What the Reviewer's guard says when it refuses a tool. It names what the
// preset may now do, including the one write the queue makes. The sentence
// keeps the phrase the host's own specialization fixture pins, so the refusal
// still reads as the Reviewer's read-only boundary.
export const REVIEW_GUARD_MESSAGE = 'The Swarm Reviewer may only read, search, load and list skills, read the graph (swarm_graph), board (swarm_task) and queue (swarm_review), and submit bound evidence with swarm_review_record, which writes one item file under .agents/reviews/.'

// The board actions that write. The Reviewer reads the board and reports the
// id of its own row; the Coordinator closes every row it opened. The prose in
// the Reviewer's prompt says so, but prose is not a refusal: the guard reads
// the action the call names and denies the four writes there.
export const BOARD_WRITE_ACTIONS = ['claim', 'complete', 'release', 'set_dependencies']

// What the Reviewer's guard says when a board call names a write action. It
// names the tool and the four actions it refuses, so the denial tells the
// Reviewer what it may do instead.
export const BOARD_WRITE_DENIAL_MESSAGE = 'The Swarm Reviewer may not write the board (swarm_task): it refuses the claim, complete, release and set_dependencies actions, and the Coordinator closes every row it opened.'

/**
 * The message a Developer or Tester preset shows when it refuses one of the
 * five bundle primitives its lane may not call.
 * @param {string} role - the role the preset serves.
 * @returns {string} the message.
 */
export function workerDenialMessage(role) {
  return `The Swarm ${role} may call only swarm_skills${role === 'tester' ? ' and bound swarm_review_attest' : ''} among the bundle primitives. It refuses swarm_child, swarm_worktree, swarm_review, swarm_graph and swarm_task.`
}

/**
 * Read the action a board call names.
 *
 * The host hands the guard the parsed arguments of the call
 * (`ToolExecution.arguments`), so the action is a field of an object. A call
 * whose arguments name no action names none, and the guard leaves the call to
 * the tool's own validation.
 * @param {unknown} args - the arguments of the call.
 * @returns {string | undefined} the action, when the call names one.
 */
function stringArgument(args, key) {
  let parsed = args
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed)
    } catch {
      return undefined
    }
  }
  if (parsed === null || typeof parsed !== 'object') return undefined
  const value = parsed[key]
  return typeof value === 'string' ? value : undefined
}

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
  const worker = role === 'developer' || role === 'tester'
  // The preset's guard also denies tools added directly to the agent scope,
  // which an inherited-tool mask alone cannot remove.
  if (role === 'reviewer') {
    ctx.tools.guard((execution) => {
      const name = execution?.name
      if (!reviewTools.has(name) && !(['swarm_review_record', 'swarm_review_inspect'].includes(name) && boundTo(execution.agent, role))) return REVIEW_GUARD_MESSAGE
      if (name !== 'swarm_task') return undefined
      const action = stringArgument(execution?.arguments, 'action')
      return action !== undefined && BOARD_WRITE_ACTIONS.includes(action)
        ? BOARD_WRITE_DENIAL_MESSAGE
        : undefined
    })
  } else if (worker) {
    // A delegated lane lists skills and does its own work. Lane control,
    // worktrees, the queue, the graph and the board belong to its caller.
    ctx.tools.guard(({ name, agent }) => {
      if (workerBoardDenied.includes(name)) {
        return `The Swarm ${role === 'tester' ? 'Tester' : 'Developer'} may only list board tasks with team_task_list.`
      }
      if (laneControl.includes(name)) return `The Swarm ${role} may not control lanes, start sessions or enable Teams.`
      if (typeof name === 'string' && name.startsWith('swarm_review_')) {
        return role === 'tester' && ['swarm_review_attest', 'swarm_review_inspect'].includes(name) && boundTo(agent, role) ? undefined : workerDenialMessage(role)
      }
      return workerDenied.includes(name) ? workerDenialMessage(role) : undefined
    })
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
    const binding = getSpecialistAssignment(agent)
    if (binding && binding.role === role) agent.ctx.on('session/event', observeSpecialist)
    if (binding?.reviewId && binding.role === role && typeof tools.register === 'function') {
      registerReviewCommands(ctx, agent.ctx, role, binding)
      agent.ctx.effect(() => tools.register(inspectionTool(binding)))
    }
    let dispose
    if (role === 'reviewer') {
      // At agent scope the preset's tools are inherited, so they can survive
      // the same mask that removes every other inherited Host tool.
      const available = tools.getAll(agent).map(({ name }) => name)
      // Teams may populate this inherited registry only on subagent/start.
      const allow = available.filter((name) => reviewTools.has(name))
      if (!allow.includes('team_task_list')) {
        try { dispose = tools.restrict({ allow: [...allow, 'team_task_list'] }) }
        catch (error) {
          if (!error?.message?.includes('unknown inherited tool "team_task_list"')) throw error
        }
      }
      dispose ??= tools.restrict({ allow })
    } else if (worker) {
      dispose = tools.restrict({ deny: workerDenied })
    } else if (agent.session.header.origin === 'subagent') {
      dispose = tools.restrict({ deny: laneControl })
    } else {
      return
    }
    masks.add(dispose)
    agent.ctx.effect(() => () => { masks.delete(dispose) })
  })
}
