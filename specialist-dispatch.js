import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { realpath, mkdir, lstat, writeFile } from 'node:fs/promises'
import { isAbsolute, parse, join } from 'node:path'
import { promisify } from 'node:util'
import { readItem } from './tools/review/store.mjs'
import { assertAcceptanceEvidence, readAcceptancePolicy } from './tools/review/acceptance.mjs'
import { registerReviewCommands } from './index.js'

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

export async function git(cwd, args, signal) {
  // Repo/discovery overrides would make the check name a different checkout than cwd.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
  env.GIT_OPTIONAL_LOCKS = '0'
  env.GIT_NO_LAZY_FETCH = '1'
  env.GIT_NO_REPLACE_OBJECTS = '1'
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

/** Integrate only the exact accepted commit; divergent histories need a new candidate. */
export async function integrateAcceptedReview(ctx, parent, id, sha, signal) {
  assertCoordinator(ctx, parent)
  if (typeof sha !== 'string' || !FULL_SHA.test(sha)) throw new Error('Integration requires the full accepted candidate SHA')
  const cwd = await ctx.workingDirectory.ensure(parent, signal)
  const root = await realpath(cwd)
  const top = await realpath(withoutEol(await git(root, ['rev-parse', '--show-toplevel'], signal)))
  if (top !== root) throw new Error('Integrate from the Coordinator Git worktree root')
  const head = await readCheckoutHead(root, signal)
  const candidate = sha.toLowerCase()
  if (await git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=no'], signal) !== '') {
    throw new Error('Integration requires a clean tracked index and worktree')
  }
  await git(root, ['merge-base', '--is-ancestor', head, candidate], signal)
  const item = readItem(root, id)
  if (item?.state !== 'accepted' || item.subject.head !== candidate) throw new Error('Integration requires a currently accepted review for this exact SHA')
  assertAcceptanceEvidence(root, id, candidate, item.roleEvidence)
  const policy = readAcceptancePolicy(root, id)
  const receiptDirectory = join(root, '.agents', 'integrations')
  await mkdir(receiptDirectory).catch(error => { if (error.code !== 'EEXIST') throw error })
  const stat = await lstat(receiptDirectory)
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Integration receipt directory must be a real directory')
  if (ctx.workingDirectory.get(parent.session) !== cwd || await readCheckoutHead(root, signal) !== head) {
    throw new Error('Coordinator checkout changed during integration validation')
  }
  const current = readItem(root, id)
  if (current?.state !== 'accepted' || current.subject.head !== candidate
    || readAcceptancePolicy(root, id)?.digest !== policy.digest || JSON.stringify(current.roleEvidence) !== JSON.stringify(item.roleEvidence)) {
    throw new Error('Review evidence changed during integration validation; retry')
  }
  await git(root, ['merge', '--ff-only', candidate], signal)
  const integrated = await readCheckoutHead(root, signal)
  if (integrated !== candidate) throw new Error(`Integration HEAD ${integrated} is not accepted SHA ${candidate}`)
  const receipt = { id, previousHead: head, head: integrated, status: 'integrated', policyDigest: policy.digest }
  const file = join(receiptDirectory, `${item.id}-${candidate}-${randomUUID()}.json`)
  try {
    await writeFile(file, JSON.stringify({ ...receipt, policy, item, session: parent.id, integratedAt: new Date().toISOString() }, null, 2) + '\n', { flag: 'wx' })
  } catch (cause) {
    throw new Error(`Git advanced to ${integrated}, but the integration receipt could not be written: ${cause.message}`, { cause })
  }
  return receipt
}

async function validateAssignment(ctx, role, args, parent, signal) {
  if (!isAbsoluteWorkspace(args.workspace)) throw new Error('Pass workspace as an absolute local Git worktree root.')
  if (args.sha !== undefined || role !== 'developer') {
    if (typeof args.sha !== 'string' || !FULL_SHA.test(args.sha)) {
      throw new Error('Pass sha as the full checked-out Git commit SHA, not a short SHA, branch, or tag.')
    }
  }
  const reviewId = (role === 'reviewer' || role === 'tester') && args.review_id === '' ? undefined : args.review_id
  if (reviewId !== undefined && (role === 'developer' || typeof reviewId !== 'string' || reviewId.trim() !== reviewId)) {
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
  let policy, base
  if (reviewId !== undefined) {
    const item = readItem(queueRoot, reviewId)
    if (item === null || item.id !== reviewId) {
      throw new Error(`Review queue item ${reviewId} does not exist in the Coordinator's queue; open it before dispatch.`)
    }
    if (!REVIEWABLE_STATES.has(item.state) || item.subject.head?.toLowerCase() !== sha) {
      throw new Error(`Review queue item ${item.id} must be open or accepted for workspace HEAD ${sha}; reopen it for this candidate before dispatch.`)
    }
    base = item.subject.base
    policy = readAcceptancePolicy(queueRoot, item.id)
    if (!policy) throw new Error(`Review queue item ${item.id} requires .agents/requirements/${item.id}.acceptance.json before dispatch.`)
    if (!policy.criteria.some(criterion => criterion.roles.includes(role))) {
      throw new Error(`Review queue item ${item.id} has no acceptance criteria assigned to ${role}.`)
    }
  }
  if (ctx.workingDirectory.get(parent.session) !== parentCwd) {
    throw new Error('The Coordinator working directory changed during validation; retry from the intended checkout.')
  }
  return Object.freeze({ role, parentId: parent.id, workspace, sha, queueRoot,
    ...(reviewId === undefined ? {} : { reviewId, base, policyDigest: policy.digest,
      criteria: Object.freeze(policy.criteria.filter(criterion => criterion.roles.includes(role)).map(criterion => Object.freeze({ ...criterion, roles: Object.freeze([...criterion.roles]) }))) }) })
}

function handoff(assignment) {
  const { workspace, sha, queueRoot, reviewId } = assignment
  return `Swarm checkout: ${JSON.stringify(workspace)}\nChecked-out SHA: ${sha}\nCoordinator review queue root: ${JSON.stringify(queueRoot)}`
    + (reviewId === undefined ? '\nNo review queue item was bound to this dispatch.' : `\nBound review queue item ID: ${reviewId}`)
    + (assignment.criteria ? `\nAssigned acceptance criteria: ${JSON.stringify(assignment.criteria)}` : '')
    + (assignment.criteria?.some(check => check.requirementId) ? '\nSubmit one verdict per assigned check id, not requirementId. Judge only its description. Use not-met for a demonstrated failure and not-demonstrated for missing proof. Other roles report separately.' : '')
    + (!reviewId ? '' : '\nUse swarm_review_inspect for live status and pinned changes. '
      + (assignment.role === 'reviewer' ? 'Read the diff, not shell commands. Do not infer missing or truncated evidence.'
        : 'Check status before and after tests. Report commands and results separately; interruption is not a failed assertion.'))
}

function specialistTool(ctx, role) {
  const specialist = role !== 'developer'
  return {
    name: `swarm_delegate_${role}`,
    host: 'independent',
    description: `Start the fixed Swarm ${role} in its validated worktree and return immediately. The Host delivers the worker's completion separately.`
      + (role === 'reviewer' ? ' For Git evidence bind a review with a full base SHA. Request swarm_review_inspect, never shell commands.' : ''),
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
        ...(specialist ? { review_id: {
          type: 'string',
          description: 'Optional existing item ID in the Coordinator’s review queue, opened or accepted for this SHA. Omit or pass an empty string for a read-only assignment with no queue binding.',
        } } : {}),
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
          policyDigest: { type: 'string' },
          criteria: { type: 'array', items: { type: 'object' } },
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
        const { workspace, sha, queueRoot, reviewId, criteria, policyDigest } = assignment
        return { kind: 'activation', name: started.name, workspace, sha, queueRoot,
          ...(reviewId === undefined ? {} : { reviewId, criteria, policyDigest }) }
      } catch (error) {
        assignments.delete(childId)
        throw error
      }
    },
  }
}

export function apply(ctx) {
  for (const role of ROLES) ctx.effect(() => ctx.tools.register(specialistTool(ctx, role)))
  registerReviewCommands(ctx, ctx, 'coordinator')
}
