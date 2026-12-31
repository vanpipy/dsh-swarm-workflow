import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { realpath } from 'node:fs/promises'
import { isAbsolute, parse, relative, sep } from 'node:path'
import { promisify } from 'node:util'
import { readItem } from './tools/review/store.mjs'
import { bindCheckouts, deliver } from './tools/review/delivery.mjs'
import { currentEvidence, readAcceptancePolicy } from './tools/review/acceptance.mjs'
import { registerReviewCommands } from './index.js'
import { budget, observe, proofGuide, reconcile, reserve, verifiedClaims } from './tools/attempts.mjs'

export const name = 'swarm-specialist-dispatch'
export const inject = ['agentPresets', 'subagents', 'tools', 'workingDirectory']

const gitExec = promisify(execFile)
const FULL_SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i
const ROLES = ['developer', 'reviewer', 'tester']
const REVIEWABLE_STATES = new Set(['in-review', 'changes-requested'])
const attempts = new Map()
const books = new WeakMap()

// The tool name alone does not distinguish Windows PowerShell from PowerShell 7.
function shellGuidance(ctx, role) {
  if (process.platform !== 'win32' || role === 'reviewer') return ''
  const program = ctx.get?.('shell')?.program
  if (program && program.dialect !== 'pwsh') return ''
  const binary = /(?:^|[\\/])(powershell|pwsh)\.exe$/i.exec(program?.executable)?.[1]
  const host = binary ? `Windows Host (${binary}.exe)` : 'Windows Host'
  return `\n\n${host}: check $PSVersionTable.PSVersion in your first pwsh call. Until confirmed 7+, use PowerShell 5.1 syntax: no && or ||. Use separate calls or guard each native command with if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }. PowerShell 5.1 writes UTF-16 for > and *> redirection; when another program parses captured output, pipe to Out-File -Encoding utf8 or let the tool capture stdout directly.`
}

export function verifyTesterClaims(id, claims) {
  return verifiedClaims(attempts.get(id), claims)
}

/** Look up a fixed dispatch in this Host lifetime, never in caller-supplied prompt text. */
export function getSpecialistAssignment(agentOrId) {
  return attempts.get(typeof agentOrId === 'string' ? agentOrId : agentOrId?.id)?.binding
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
export async function assertCleanCheckout(workspace, signal, recovery, component) {
  const status = await git(workspace, ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=none'], signal)
  if (recovery) recovery.worktreeClean = !status
  if (!status) return
  if (recovery) throw new Error(`${recovery.role} recovery requires a clean Git worktree. Preserve and inspect uncommitted changes; do not reset or replay.`)
  const records = await git(workspace, ['worktree', 'list', '--porcelain', '-z'], signal)
  const nested = records.split('\0').filter(row => row.startsWith('worktree '))
    .map(row => relative(workspace, row.slice(9)))
    .find(path => path && !isAbsolute(path) && path !== '..' && !path.startsWith(`..${sep}`))
  const label = component ? `Component ${component.id} at ${component.sha}. ` : ''
  const hint = nested ? ` Nested registered worktree: ${JSON.stringify(nested)}. Use sibling checkouts.` : ''
  const sample = status.split('\0', 5).filter(Boolean).map(row => row.slice(0, 300))
  throw new Error(`${label}Prepare a clean Git worktree for the candidate SHA. Workspace: ${workspace}. Git status: ${JSON.stringify(sample)}.${hint}`)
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

export async function integrateAcceptedReview(ctx, parent, id, digest, signal) {
  assertCoordinator(ctx, parent)
  return deliver(ctx, parent, id, digest, signal)
}

async function validateAssignment(ctx, role, args, parent, signal, recovery) {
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
  // Bound specialists may anchor in any component checkout; bindCheckouts ties
  // every workspace to the queued package. Unbound reviews stay on the
  // Coordinator's repository.
  if (role !== 'developer' && !reviewId && candidateGitDir !== await gitPath(queueRoot, '--git-common-dir')) {
    throw new Error('Workspace must belong to the same Git repository as the Coordinator checkout.')
  }
  const worktrees = (await git(workspace, ['worktree', 'list', '--porcelain', '-z'], signal))
    .split('\0').filter(field => field.startsWith('worktree ')).map(field => field.slice('worktree '.length))
  const registeredPaths = await Promise.allSettled(worktrees.map(path => realpath(path)))
  if (!registeredPaths.some(path => path.status === 'fulfilled' && path.value === workspace)) {
    throw new Error('Workspace must be a registered Git worktree, not a copy of a checkout.')
  }
  const sha = await readCheckoutHead(workspace, signal)
  if (recovery) recovery.currentSha = sha
  // Bound reviews check every component with its identity in bindCheckouts.
  if (recovery || (role !== 'developer' && !reviewId)) await assertCleanCheckout(workspace, signal, recovery)
  if (recovery && recovery.originalSha !== sha) {
    throw new Error(`HEAD changed from ${recovery.originalSha} to ${sha}. Verify ancestry, provenance and scope before reviewing existing work; do not replay.`)
  }
  if (args.sha !== undefined && args.sha.toLowerCase() !== sha) {
    throw new Error(`Workspace HEAD is ${sha}, not the requested candidate SHA ${args.sha}.`)
  }
  let policy, digest, components, criteria
  if (reviewId !== undefined) {
    const item = readItem(queueRoot, reviewId)
    if (item === null || item.id !== reviewId) {
      throw new Error(`Review queue item ${reviewId} does not exist in the Coordinator's queue; open it before dispatch.`)
    }
    if (item.state === 'stale') throw new Error('Review requires unchanged acceptance.json before dispatch')
    if (!REVIEWABLE_STATES.has(item.state) || !item.subject.components.some(c => c.head === sha)) {
      throw new Error(`Review queue item ${item.id} must be open for workspace HEAD ${sha}; reopen it for this candidate before dispatch.`)
    }
    digest = item.subject.digest
    if (item.subject.targetRef && item.subject.components.find(c => c.id === 'combined').head !== sha) {
      throw new Error('Dispatch both roles on the combined candidate SHA')
    }
    components = await bindCheckouts(queueRoot, item.subject, workspace, sha, signal)
    policy = readAcceptancePolicy(queueRoot, item.id, item.subject)
    if (!policy) throw new Error(`Review queue item ${item.id} requires .agents/requirements/${item.id}.acceptance.json before dispatch.`)
    if (policy.digest !== item.policyDigest || readItem(queueRoot, reviewId)?.subject.digest !== digest) throw new Error('Review changed during dispatch')
    const assigned = policy.criteria.filter(c => c.role === role)
    const pending = assigned.filter(c => !item.evidence.some(e => e.checkId === c.id && e.verdict === 'met'
      && currentEvidence(policy, item.subject, e)))
    criteria = pending.length ? pending : assigned
    if (!criteria.length) {
      throw new Error(`Review queue item ${item.id} has no acceptance criteria assigned to ${role}.`)
    }
  }
  if (ctx.workingDirectory.get(parent.session) !== parentCwd) {
    throw new Error('The Coordinator working directory changed during validation; retry from the intended checkout.')
  }
  return Object.freeze({ role, parentId: parent.id, workspace, sha, queueRoot,
    ...(reviewId === undefined ? {} : { reviewId, components, digest, policyDigest: policy.digest,
      criteria: Object.freeze(criteria.map(c => Object.freeze({ ...c, components: Object.freeze(c.components) }))) }) })
}

// A preview runs the dispatch checks on the original binding, never the reservation.
// Queue evidence and delivery remain authoritative in swarm_review show.
export async function inspectRecovery(parent, target, signal) {
  const prior = attempts.get(target)
  if (!prior || prior.book !== books.get(parent)) throw new Error('Unknown recovery attempt for this root')
  const { ctx } = prior.book
  assertCoordinator(ctx, parent)
  const { role, workspace, sha, reviewId, digest } = prior.binding
  const snapshot = { taskId: prior.task, attemptNumber: prior.number, role, workspace, originalSha: sha,
    ...(reviewId ? { reviewId, digest } : {}) }
  try {
    await validateRecovery(ctx, parent, prior, { workspace, sha, review_id: reviewId }, signal, snapshot)
  } catch (error) {
    signal.throwIfAborted()
    snapshot.blockedBy = error.message || 'Unknown recovery state; do not replay'
  }
  assertCoordinator(ctx, parent)
  return { ...snapshot, possibleSideEffects: !!prior.sideEffects, replayAllowed: !snapshot.blockedBy }
}

async function validateRecovery(ctx, parent, prior, args, signal, snapshot = { role: prior.binding.role, originalSha: prior.binding.sha }) {
  const assignment = await validateAssignment(ctx, prior.binding.role, args, parent, signal, snapshot)
  await reconcile(ctx, parent, prior, assignment, signal)
  return assignment
}

function handoff(assignment) {
  const { workspace, sha, queueRoot, reviewId } = assignment
  return `Swarm checkout: ${JSON.stringify(workspace)}\nChecked-out SHA: ${sha}\nCoordinator review queue root: ${JSON.stringify(queueRoot)}`
    + (reviewId === undefined ? '\nNo review queue item was bound to this dispatch.' : `\nBound review queue item ID: ${reviewId}\nPackage digest: ${assignment.digest}\nComponent checkouts: ${JSON.stringify(assignment.components)}`)
    + (assignment.criteria ? `\nAssigned acceptance criteria: ${JSON.stringify(assignment.criteria)}` : '')
    + (assignment.role === 'developer' ? '\nDerive boundary test expectations from the stated contract and language semantics, not the implementation. Do not reject valid inputs by adding unstated restrictions.' : '')
    + (assignment.criteria?.some(check => check.requirementId) ? '\nSubmit one verdict per assigned check id, not requirementId. Judge only its description. Use not-met for a demonstrated failure and not-demonstrated for missing proof. Other roles report separately.' : '')
    + (!reviewId ? '' : '\nUse swarm_review_inspect with componentId for each status and diff. '
      + (assignment.role === 'reviewer' ? 'Read the diff, not shell commands. Do not infer missing or truncated evidence. Timeline IDs are not Board IDs. Unless explicitly assigned a Board task ID, skip swarm_task and inspect the bound candidate directly.'
        : `Check status before and after tests. ${proofGuide}`))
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
        recover_from: { type: 'string', description: 'Only with authorized SWARM_DISPATCH_BUDGET: prior failed session ID. Use a new name; original prompt is replayed, not replaced. Never retry business failures or uncertain side effects.' },
        workspace: { type: 'string', description: 'Absolute root of a local registered Git worktree; bound specialists may use any component checkout.' },
        sha: { type: 'string', description: specialist
          ? 'Full candidate commit SHA already checked out in this clean worktree.'
          : 'Optional full commit SHA expected at this worktree’s HEAD.' },
        ...(specialist ? { review_id: {
          type: 'string',
          description: 'Optional existing item ID in the Coordinator’s review queue, open for a package containing this SHA. Bind one clean worktree per head. Omit or pass an empty string for a read-only assignment with no queue binding.',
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
          attemptId: { type: 'string' }, taskId: { type: 'string' }, attemptNumber: { type: 'integer' },
          name: { type: 'string' },
          workspace: { type: 'string' },
          sha: { type: 'string' },
          queueRoot: { type: 'string' },
          reviewId: { type: 'string' },
          components: { type: 'array', items: { type: 'object' } },
          digest: { type: 'string' },
          policyDigest: { type: 'string' },
          criteria: { type: 'array', items: { type: 'object' } },
        },
        required: ['kind', 'name', 'workspace', 'sha', 'queueRoot'],
      },
      render: (_args, value) => [{ type: 'text', text: `started subagent ${value.name}\nTask ${value.taskId} attempt ${value.attemptNumber}: ${value.attemptId}\n${handoff(value)}` }],
      presentationMeta: (_args, value) => value,
    },
    isConcurrencySafe: () => true,
    async execute(args, { agent: parent, signal }) {
      assertCoordinator(ctx, parent)
      if (!books.has(parent)) books.set(parent, { ctx, limits: budget(process.env.SWARM_DISPATCH_BUDGET), used: {}, retries: 0 })
      const book = books.get(parent)
      const prior = attempts.get(args.recover_from)
      if (args.recover_from && (!prior || prior.book !== book || prior.binding.role !== role)) throw new Error('Unknown recovery attempt for this root and role')
      const assignment = prior ? await validateRecovery(ctx, parent, prior, args, signal)
        : await validateAssignment(ctx, role, args, parent, signal)
      assertCoordinator(ctx, parent)
      signal.throwIfAborted()
      const childId = `session-${randomUUID()}`
      // Child tools may run as soon as Host accepts the initial message.
      reserve(book, role, prior)
      const attempt = { id: childId, task: prior?.task ?? childId, number: (prior?.number ?? 0) + 1,
        prompt: prior?.prompt ?? args.prompt, binding: assignment, book, calls: new Map(), proofs: new Map() }
      attempts.set(childId, attempt)
      try {
        parent.ctx.effect(() => () => attempts.delete(childId))
        const started = await ctx.subagents.startActivation({
          provider: 'spawn', parent, childId, cwd: assignment.workspace, agentPreset: `swarm-${role}`,
          maxDepth: 1, label: args.description, ...(args.name === undefined ? {} : { name: args.name }),
          prompt: [{ type: 'text', text: `${attempt.prompt}\n\n${handoff(assignment)}${shellGuidance(ctx, role)}` }],
          signal, delivery: 'parent',
        })
        const { workspace, sha, queueRoot, reviewId, criteria, policyDigest, components, digest } = assignment
        return { kind: 'activation', attemptId: childId, taskId: attempt.task, attemptNumber: attempt.number, name: started.name, workspace, sha, queueRoot,
          ...(reviewId === undefined ? {} : { reviewId, criteria, policyDigest, components, digest }) }
      } catch (error) {
        attempts.delete(childId)
        throw error
      }
    },
  }
}

export function observeSpecialist(session, event) {
  const attempt = attempts.get(session.id)
  if (attempt) observe(attempt, event)
}

export function apply(ctx) {
  for (const role of ROLES) ctx.effect(() => ctx.tools.register(specialistTool(ctx, role)))
  registerReviewCommands(ctx, ctx, 'coordinator')
}
