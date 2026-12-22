import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { realpath } from 'node:fs/promises'
import { isAbsolute, parse } from 'node:path'
import { promisify } from 'node:util'
import { readItem } from './tools/review/store.mjs'

export const name = 'swarm-specialist-dispatch'
export const inject = ['agentPresets', 'subagents', 'tools', 'workingDirectory']

const gitExec = promisify(execFile)
const FULL_SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i
const ROLES = ['developer', 'reviewer', 'tester']
const REVIEWABLE_STATES = new Set(['in-review', 'changes-requested', 'accepted'])
const assignments = new Map()

/** Look up a fixed dispatch in this Host lifetime, never in caller-supplied prompt text. */
export function getSpecialistAssignment(agentOrId) {
  return assignments.get(typeof agentOrId === 'string' ? agentOrId : agentOrId?.id)
}

async function git(cwd, args, signal) {
  // Repo/discovery overrides would make the check name a different checkout than cwd.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
  env.GIT_OPTIONAL_LOCKS = '0'
  env.GIT_NO_LAZY_FETCH = '1'
  try {
    const { stdout } = await gitExec('git', ['-c', 'core.fsmonitor=false', ...args], {
      cwd, env, signal, encoding: 'utf8', windowsHide: true,
    })
    return stdout
  } catch (cause) {
    signal?.throwIfAborted()
    throw new Error(`Cannot check Git ${args[0]} in ${cwd}: ${cause.stderr?.trim() || cause.message}`, { cause })
  }
}

// Git adds one line ending. Do not trim spaces that may be part of a path.
const withoutEol = (text) => text.replace(/\r?\n$/, '')

/** Return the exact commit checked out at workspace, or throw when it has no valid HEAD. */
export async function readCheckoutHead(workspace, signal) {
  const head = withoutEol(await git(workspace, ['rev-parse', '--verify', 'HEAD^{commit}'], signal))
  if (!FULL_SHA.test(head)) throw new Error(`Git did not report a full HEAD commit SHA in ${workspace}.`)
  return head.toLowerCase()
}

/** Throw unless Git sees a clean index and worktree, including untracked files and submodule changes. */
export async function assertCleanCheckout(workspace, signal) {
  if (await git(workspace, ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=none'], signal) !== '') {
    throw new Error('Reviewer and Tester need a clean Git worktree; prepare a clean worktree for the candidate SHA.')
  }
}

function isAbsoluteWorkspace(workspace) {
  if (typeof workspace !== 'string' || !isAbsolute(workspace)) return false
  // On Windows, a single leading slash is relative to the current drive.
  return process.platform !== 'win32' || !/^[\\/]$/.test(parse(workspace).root)
}

function assertCoordinator(ctx, parent) {
  if (!parent || parent.session.header.origin === 'subagent' || ctx.agentPresets.composedPreset(parent.ctx) !== 'swarm-coordinator'
    || ctx.subagents.rootOf(parent) !== parent) {
    throw new Error('Only the live Swarm Coordinator root may dispatch specialists.')
  }
  if (ctx.workingDirectory.host(parent.session) !== undefined) {
    throw new Error('Specialist dispatch needs the Coordinator on the local Host; switch to the local checkout first.')
  }
}

async function validateAssignment(ctx, role, args, parent, signal) {
  if (!isAbsoluteWorkspace(args.workspace)) throw new Error('Pass workspace as an absolute local Git worktree root.')
  if (args.sha !== undefined || role !== 'developer') {
    if (typeof args.sha !== 'string' || !FULL_SHA.test(args.sha)) {
      throw new Error('Pass sha as the full checked-out Git commit SHA, not a short SHA, branch, or tag.')
    }
  }
  if (args.review_id !== undefined && (role === 'developer' || typeof args.review_id !== 'string'
    || args.review_id.trim() !== args.review_id)) {
    throw new Error('Pass review_id as a single review queue item ID for a Reviewer or Tester.')
  }

  const parentCwd = await ctx.workingDirectory.ensure(parent, signal)
  const queueRoot = await realpath(parentCwd)
  let workspace
  try {
    workspace = await realpath(args.workspace)
  } catch (cause) {
    throw new Error(`Workspace does not resolve to an existing local Git worktree: ${args.workspace}`, { cause })
  }
  const gitPath = async (cwd, flag) => realpath(withoutEol(await git(cwd, ['rev-parse', '--path-format=absolute', flag], signal)))
  if (workspace !== await gitPath(workspace, '--show-toplevel')) {
    throw new Error('Pass the Git worktree root as workspace, not a subdirectory.')
  }
  const candidateGitDir = await gitPath(workspace, '--git-common-dir')
  if (candidateGitDir !== await gitPath(queueRoot, '--git-common-dir')) {
    throw new Error('Workspace must belong to the same Git repository as the Coordinator checkout.')
  }
  const worktrees = (await git(workspace, ['worktree', 'list', '--porcelain', '-z'], signal))
    .split('\0').filter(field => field.startsWith('worktree ')).map(field => field.slice('worktree '.length))
  const registeredPaths = await Promise.allSettled(worktrees.map(path => realpath(path)))
  if (!registeredPaths.some(path => path.status === 'fulfilled' && path.value === workspace)) {
    throw new Error('Workspace must be a registered Git worktree, not a copy of a checkout.')
  }
  if (role !== 'developer') await assertCleanCheckout(workspace, signal)
  const sha = await readCheckoutHead(workspace, signal)
  if (args.sha !== undefined && args.sha.toLowerCase() !== sha) {
    throw new Error(`Workspace HEAD is ${sha}, not the requested candidate SHA ${args.sha}.`)
  }
  if (args.review_id !== undefined) {
    const item = readItem(queueRoot, args.review_id)
    if (item === null || item.id !== args.review_id) {
      throw new Error(`Review queue item ${args.review_id} does not exist in the Coordinator's queue; open it before dispatch.`)
    }
    if (!REVIEWABLE_STATES.has(item.state) || item.subject.head?.toLowerCase() !== sha) {
      throw new Error(`Review queue item ${item.id} must be open or accepted for workspace HEAD ${sha}; reopen it for this candidate before dispatch.`)
    }
  }
  if (ctx.workingDirectory.get(parent.session) !== parentCwd) {
    throw new Error('The Coordinator working directory changed during validation; retry from the intended checkout.')
  }
  return Object.freeze({ role, parentId: parent.id, workspace, sha, queueRoot,
    ...(args.review_id === undefined ? {} : { reviewId: args.review_id }) })
}

function handoff(assignment) {
  const { workspace, sha, queueRoot, reviewId } = assignment
  return `Swarm checkout: ${JSON.stringify(workspace)}\nChecked-out SHA: ${sha}\nCoordinator review queue root: ${JSON.stringify(queueRoot)}`
    + (reviewId === undefined ? '\nNo review queue item was bound to this dispatch.' : `\nBound review queue item ID: ${reviewId}`)
}

function specialistTool(ctx, role) {
  const specialist = role !== 'developer'
  return {
    name: `swarm_delegate_${role}`,
    host: 'independent',
    description: `Start the fixed Swarm ${role} in its validated worktree and return immediately. The Host delivers the worker's completion separately.`,
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        description: { type: 'string', description: 'Short description of the delegated task, for display.' },
        name: { type: 'string', description: 'Optional unique lower-case child name; the Host assigns one when omitted.' },
        prompt: { type: 'string', description: 'Self-contained task and scope for the specialist.' },
        workspace: { type: 'string', description: 'Absolute root of a local worktree in the Coordinator’s Git repository.' },
        sha: { type: 'string', description: specialist
          ? 'Full candidate commit SHA already checked out in this clean worktree.'
          : 'Optional full commit SHA expected at this worktree’s HEAD.' },
        ...(specialist ? { review_id: { type: 'string', description: 'Optional existing item ID in the Coordinator’s review queue, opened or accepted for this SHA.' } } : {}),
      },
      required: ['description', 'prompt', 'workspace', ...(specialist ? ['sha'] : [])],
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          kind: { type: 'string', const: 'activation' },
          name: { type: 'string' },
          workspace: { type: 'string' },
          sha: { type: 'string' },
          queueRoot: { type: 'string' },
          reviewId: { type: 'string' },
        },
        required: ['kind', 'name', 'workspace', 'sha', 'queueRoot'],
      },
      render: (_args, value) => [{ type: 'text', text: `started subagent ${value.name}\n${handoff(value)}` }],
      presentationMeta: (_args, value) => value,
    },
    isConcurrencySafe: () => true,
    async execute(args, { agent: parent, signal }) {
      assertCoordinator(ctx, parent)
      const assignment = await validateAssignment(ctx, role, args, parent, signal)
      assertCoordinator(ctx, parent)
      signal.throwIfAborted()
      const childId = `session-${randomUUID()}`
      // Child tools may run as soon as Host accepts the initial message.
      assignments.set(childId, assignment)
      try {
        parent.ctx.effect(() => () => assignments.delete(childId))
        const started = await ctx.subagents.startActivation({
          provider: 'spawn', parent, childId, cwd: assignment.workspace, agentPreset: `swarm-${role}`,
          maxDepth: 1, label: args.description, ...(args.name === undefined ? {} : { name: args.name }),
          prompt: [{ type: 'text', text: `${args.prompt}\n\n${handoff(assignment)}` }],
          signal, delivery: 'parent',
        })
        const { workspace, sha, queueRoot, reviewId } = assignment
        return { kind: 'activation', name: started.name, workspace, sha, queueRoot,
          ...(reviewId === undefined ? {} : { reviewId }) }
      } catch (error) {
        assignments.delete(childId)
        throw error
      }
    },
  }
}

export function apply(ctx) {
  for (const role of ROLES) ctx.effect(() => ctx.tools.register(specialistTool(ctx, role)))
}
