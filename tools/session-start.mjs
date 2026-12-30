import { randomUUID } from 'node:crypto'
import { realpath, stat } from 'node:fs/promises'
import { isAbsolute } from 'node:path'

export const TOOL_NAME = 'swarm_start_session'
const DEFAULT_PRESET = 'standard'

function invalid(message) {
  throw new Error(`Invalid ${TOOL_NAME} arguments: ${message}`)
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function reasonOf(error) {
  return error instanceof Error ? error.message : String(error)
}

function contextOf(ids) {
  const known = []
  if (ids.workspaceId !== undefined) known.push(`workspaceId=${ids.workspaceId}`)
  if (ids.sessionId !== undefined) known.push(`sessionId=${ids.sessionId}`)
  return known.length === 0 ? '' : ` (${known.join(', ')})`
}

function stageError(stage, ids, error) {
  return new Error(`${TOOL_NAME} failed during ${stage}${contextOf(ids)}: ${reasonOf(error)}`, { cause: error })
}

function checkpoint(signal, stage, ids) {
  if (!signal?.aborted) return
  const reason = signal.reason ?? new Error('The operation was aborted.')
  const error = new Error(`${TOOL_NAME} aborted ${stage}${contextOf(ids)}: ${reasonOf(reason)}`, { cause: reason })
  if (reason instanceof Error && reason.name !== '') error.name = reason.name
  throw error
}

function assertKnownKeys(value, allowed, label) {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) invalid(`${label} contains unknown field "${key}".`)
  }
}

function normalizeModel(value) {
  if (value === undefined) return undefined
  if (!isRecord(value)) invalid('model must be an object with provider and model strings.')
  assertKnownKeys(value, ['provider', 'model', 'reasoningEffort'], 'model')
  for (const key of ['provider', 'model']) {
    if (typeof value[key] !== 'string' || value[key].length === 0) invalid(`model.${key} must be a non-empty string.`)
  }
  const model = { provider: value.provider, model: value.model }
  if (value.reasoningEffort !== undefined) {
    if (typeof value.reasoningEffort !== 'string' || value.reasoningEffort.length === 0) invalid('model.reasoningEffort must be a non-empty string.')
    model.reasoningEffort = value.reasoningEffort
  }
  return model
}

function validateRequest(args) {
  if (!isRecord(args)) invalid('pass an object with cwd, prompt, and optional preset and model.')
  assertKnownKeys(args, ['cwd', 'prompt', 'preset', 'model'], 'the request')
  if (typeof args.cwd !== 'string' || !isAbsolute(args.cwd)) invalid('cwd must be an absolute path to an existing directory.')
  if (typeof args.prompt !== 'string' || args.prompt.trim().length === 0) invalid('prompt must be a string containing non-whitespace.')
  let preset = DEFAULT_PRESET
  if (args.preset !== undefined) {
    if (typeof args.preset !== 'string' || args.preset.length === 0) invalid('preset must be a non-empty string.')
    preset = args.preset
  }
  return { cwd: args.cwd, prompt: args.prompt, preset, model: normalizeModel(args.model) }
}

async function canonicalDirectory(cwd) {
  let canonical
  try {
    canonical = await realpath(cwd)
  } catch (error) {
    throw new Error(`Invalid ${TOOL_NAME} arguments: cwd must be an existing directory: ${cwd}.`, { cause: error })
  }
  let entry
  try {
    entry = await stat(canonical)
  } catch (error) {
    throw new Error(`Invalid ${TOOL_NAME} arguments: could not inspect cwd: ${cwd}.`, { cause: error })
  }
  if (!entry.isDirectory()) invalid(`cwd must name a directory in an existing workspace: ${cwd}.`)
  return canonical
}

function confirmedSelection(receipt, requested) {
  const selected = receipt?.selected
  if (!isRecord(selected)) return { problem: 'the host returned no confirmed selection.' }
  if (selected.provider !== requested.provider || selected.model !== requested.model) {
    return { problem: `the host confirmed provider "${selected.provider}" and model "${selected.model}" instead of the requested selection.` }
  }
  if (requested.reasoningEffort !== undefined && selected.reasoningEffort !== requested.reasoningEffort) {
    return { problem: `the host confirmed reasoningEffort "${selected.reasoningEffort}" instead of "${requested.reasoningEffort}".` }
  }
  if (selected.reasoningEffort !== undefined && (typeof selected.reasoningEffort !== 'string' || selected.reasoningEffort.length === 0)) {
    return { problem: 'the host returned an invalid reasoningEffort in its confirmed selection.' }
  }
  const confirmed = { provider: selected.provider, model: selected.model }
  if (selected.reasoningEffort !== undefined) confirmed.reasoningEffort = selected.reasoningEffort
  return { selected: confirmed }
}

function sessionFailureStage(error) {
  return error?.code === 'session/workspace-attach-failed' || /attach/i.test(reasonOf(error)) ? 'workspace attachment' : 'session creation'
}

/**
 * Start an ordinary root session, verify its workspace attachment and optional
 * model selection, then submit its initial prompt. Host receipts are checked
 * before advancing. Failures keep the original cause and never roll back a
 * session the host already created.
 */
export async function startSession({ workspaceController, sessionController, workspaceRegistry }, args, agent, signal) {
  if (!agent || agent.session?.header?.origin === 'subagent') throw new Error('Only an ordinary root session may start a session.')
  checkpoint(signal, 'before starting', {})
  const request = validateRequest(args)
  checkpoint(signal, 'before checking cwd', {})
  const cwd = await canonicalDirectory(request.cwd)
  checkpoint(signal, 'before workspace creation', {})

  const ids = {}
  let workspaceReceipt
  try {
    workspaceReceipt = await workspaceController.create({ path: cwd })
  } catch (error) {
    throw stageError('workspace creation', ids, error)
  }
  const workspace = workspaceReceipt?.workspace
  if (typeof workspace?.workspaceId === 'string' && workspace.workspaceId.length > 0) ids.workspaceId = workspace.workspaceId
  if (ids.workspaceId === undefined) throw stageError('workspace verification', ids, new Error('the host returned no workspaceId.'))
  if (typeof workspace.path !== 'string' || workspace.path.length === 0) throw stageError('workspace verification', ids, new Error('the host returned no workspace path.'))
  let workspacePath
  try {
    workspacePath = await realpath(workspace.path)
  } catch (error) {
    throw stageError('workspace verification', ids, error)
  }
  if (workspacePath !== cwd) throw stageError('workspace verification', ids, new Error(`the host returned workspace path "${workspacePath}" instead of "${cwd}".`))

  const sessionId = `session-${randomUUID()}`
  const requestId = randomUUID()
  ids.sessionId = sessionId
  checkpoint(signal, 'before session creation', ids)
  let sessionReceipt
  try {
    sessionReceipt = await sessionController.create({ workspaceId: ids.workspaceId, sessionId, agentPreset: request.preset })
  } catch (error) {
    throw stageError(sessionFailureStage(error), ids, error)
  }
  if (sessionReceipt?.sessionId !== sessionId) {
    throw stageError('session verification', ids, new Error(`the host returned sessionId "${sessionReceipt?.sessionId}" instead of "${sessionId}".`))
  }
  if (sessionReceipt?.agentPreset !== request.preset) {
    throw stageError('session verification', ids, new Error(`the host returned agentPreset "${sessionReceipt?.agentPreset}" instead of "${request.preset}".`))
  }
  checkpoint(signal, 'before verifying workspace attachment', ids)

  let attached = false
  try {
    const listed = workspaceRegistry.get(ids.workspaceId)?.sessionIds
    attached = Array.isArray(listed) && listed.includes(sessionId)
  } catch (error) {
    throw stageError('workspace attachment', ids, error)
  }
  if (!attached) throw stageError('workspace attachment', ids, new Error('the workspace does not list the new session.'))

  let selected
  if (request.model !== undefined) {
    checkpoint(signal, 'before model selection', ids)
    let modelReceipt
    try {
      modelReceipt = await sessionController.selectModel({ sessionId, ...request.model })
    } catch (error) {
      throw stageError('model selection', ids, error)
    }
    const confirmation = confirmedSelection(modelReceipt, request.model)
    if (confirmation.selected === undefined) throw stageError('model selection', ids, new Error(confirmation.problem))
    selected = confirmation.selected
  }

  checkpoint(signal, 'before prompt submission', ids)
  let promptReceipt
  try {
    promptReceipt = await sessionController.prompt({
      sessionId,
      requestId,
      mode: 'queue',
      content: [{ type: 'text', text: request.prompt }],
    }, signal)
  } catch (error) {
    throw stageError('prompt submission', ids, error)
  }
  if (promptReceipt?.accepted !== true) throw stageError('prompt submission', ids, new Error('the host did not accept the initial prompt.'))

  return {
    started: true,
    sessionId,
    workspaceId: ids.workspaceId,
    cwd,
    preset: request.preset,
    ...(selected === undefined ? {} : { model: selected }),
  }
}

export function registerSessionStartTool(ctx) {
  const tools = ctx.tools
  const services = { workspaceController: ctx.workspaceController, sessionController: ctx.sessionController, workspaceRegistry: ctx.workspaceRegistry }
  const modelSchema = {
    type: 'object',
    additionalProperties: false,
    required: ['provider', 'model'],
    properties: {
      provider: { type: 'string', description: 'Provider id accepted by the host model registry.' },
      model: { type: 'string', description: 'Model id accepted by the host model registry.' },
      reasoningEffort: { type: 'string', description: 'Optional reasoning effort for the selected model.' },
    },
  }
  const definition = {
    name: TOOL_NAME,
    description: 'Start a new ordinary root DSH session in an existing workspace and submit its first user prompt. The caller chooses the agent preset and may select a model. Success means the host accepted the initial prompt, not that the agent completed its turn; the session continues independently, and a later failure does not delete a session already created.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['cwd', 'prompt'],
      properties: {
        cwd: { type: 'string', description: 'Absolute path to an existing workspace directory. It is canonicalized with realpath.' },
        prompt: { type: 'string', description: 'Initial user prompt, submitted verbatim as one queued text message. It must contain non-whitespace.' },
        preset: { type: 'string', description: `Agent preset for the new session (default "${DEFAULT_PRESET}").` },
        model: modelSchema,
      },
    },
    async execute(args, { agent, signal }) {
      return startSession(services, args, agent, signal)
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['started', 'sessionId', 'workspaceId', 'cwd', 'preset'],
        properties: {
          started: { type: 'boolean' },
          sessionId: { type: 'string' },
          workspaceId: { type: 'string' },
          cwd: { type: 'string' },
          preset: { type: 'string' },
          model: modelSchema,
        },
      },
      render: (_args, result) => [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    },
    isConcurrencySafe: () => false,
  }
  return tools.register(definition)
}
