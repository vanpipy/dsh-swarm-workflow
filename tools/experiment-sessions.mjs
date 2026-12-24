import { randomUUID } from 'node:crypto'
import { realpath, readFile, stat, writeFile } from 'node:fs/promises'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'

const TOOL_NAME = 'experiment_create_sessions'

function fail(message) { throw new Error(message) }

function childPath(base, candidate, label) {
  if (isAbsolute(candidate)) fail(`${label} must be relative to root.`)
  const resolved = resolve(base, candidate)
  const distance = relative(base, resolved)
  if (distance === '' || distance.startsWith(`..${sep}`) || distance === '..' || isAbsolute(distance)) fail(`${label} must stay inside root.`)
  return resolved
}

export async function createExperimentSessions({ workspaceController, sessionController, workspaceRegistry }, args, agent, signal) {
  if (!agent || agent.session?.header?.origin === 'subagent') fail('Only an ordinary root session may create experiment sessions.')
  signal?.throwIfAborted()
  if (!args || typeof args.root !== 'string' || !Array.isArray(args.arms) || args.arms.length < 1 || args.arms.length > 8) fail('Pass root and one to eight arms.')
  const base = await realpath(resolve(args.root))
  const prompt = args.prompt === undefined ? undefined : String(args.prompt)
  const rows = args.arms.map((arm) => {
    if (!arm || typeof arm.name !== 'string' || typeof arm.cwd !== 'string' || typeof arm.preset !== 'string') fail('Each arm requires name, cwd, and preset.')
    return { arm: arm.name, cwd: childPath(base, arm.cwd, 'arm cwd'), preset: arm.preset, requestedId: `session-${randomUUID()}`, requestId: randomUUID(), state: 'planned' }
  })
  for (const row of rows) {
    if (await realpath(row.cwd) !== row.cwd || !(await stat(row.cwd)).isDirectory()) fail(`Unexpected experiment directory: ${row.cwd}`)
  }
  const ledger = childPath(base, args.ledger ?? 'desktop-session-pair.json', 'ledger')
  try { return JSON.parse(await readFile(ledger, 'utf8')) } catch (error) { if (error?.code !== 'ENOENT') throw error }
  const record = { root: base, prompt: prompt === undefined ? null : prompt, rows, createdAt: new Date().toISOString() }
  const save = (flag) => writeFile(ledger, JSON.stringify(record, null, 2) + '\n', { encoding: 'utf8', flag })
  try { await save('wx') } catch (error) { if (error?.code === 'EEXIST') return JSON.parse(await readFile(ledger, 'utf8')); throw error }
  try {
    for (const row of rows) {
      signal?.throwIfAborted()
      const workspace = await workspaceController.create({ path: row.cwd })
      if (!workspace?.workspace?.workspaceId || await realpath(workspace.workspace.path) !== row.cwd) fail('Unexpected workspace receipt')
      row.workspaceId = workspace.workspace.workspaceId
      const session = await sessionController.create({ workspaceId: row.workspaceId, sessionId: row.requestedId, agentPreset: row.preset })
      row.session = session
      if (session?.sessionId !== row.requestedId || session?.agentPreset !== row.preset) fail('Unexpected session receipt')
      if (!workspaceRegistry.get(row.workspaceId)?.sessionIds.includes(session.sessionId)) fail('Session not attached to workspace')
      row.state = 'created'
      if (prompt !== undefined) {
        const receipt = await sessionController.prompt({ sessionId: row.requestedId, requestId: row.requestId, mode: 'queue', content: [{ type: 'text', text: prompt }] }, signal)
        if (receipt?.accepted !== true) fail('Prompt not accepted')
        row.prompt = receipt
        row.state = 'prompt-accepted'
      }
      await save('w')
    }
    return record
  } catch (error) {
    record.error = error instanceof Error ? error.message : String(error)
    await save('w')
    throw error
  }
}

export function registerExperimentSessionTool(ctx) {
  const tools = ctx.tools
  const services = { workspaceController: ctx.workspaceController, sessionController: ctx.sessionController, workspaceRegistry: ctx.workspaceRegistry }
  const definition = {
    name: TOOL_NAME,
    description: 'Create idempotent ordinary root experiment sessions for one to eight arms in existing workspaces. Use for controlled evaluations; it does not create or install plugins.',
    parameters: { type: 'object', additionalProperties: false, required: ['root', 'arms'], properties: {
      root: { type: 'string' }, ledger: { type: 'string' }, prompt: { type: 'string' },
      arms: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'cwd', 'preset'], properties: { name: { type: 'string' }, cwd: { type: 'string' }, preset: { type: 'string' } } } },
    } },
    async execute(args, { agent, signal }) { return createExperimentSessions(services, args, agent, signal) },
    output: {
      schema: {
        type: 'object', additionalProperties: true, required: ['root', 'rows', 'createdAt'],
        properties: {
          root: { type: 'string' },
          rows: { type: 'array', items: { type: 'object', properties: {}, additionalProperties: true } },
          createdAt: { type: 'string' },
        },
      },
      render: (_args, result) => [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    },
    isConcurrencySafe: () => false,
  }
  return tools.register(definition)
}

export { TOOL_NAME }
