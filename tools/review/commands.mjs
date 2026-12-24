import { realpathSync } from 'node:fs'
import { resolve as resolvePath } from 'node:path'
import { SWARM_ROLES, claimedAgentRole } from '../../role-registry.js'
import { STATES } from './item.mjs'

export function createReviewEngine(ctx, { optionalService, callingAgent, sessionWorkingDirectory, textBlock }) {
  /**
   * The review queue module, loaded on demand.
   *
   * The queue lives in the package (tools/review/), not in the workspace, for
   * the same reason the graph module does: a workspace directory can be
   * deleted with one command while a shipped plugin cannot. The import is
   * lazy, so a missing module costs the caller one clear message instead of
   * the whole plugin failing to load.
   * @returns {Promise<object>} the module.
   */
  let reviewModule = null
  const loadReview = async () => {
    if (reviewModule !== null) return reviewModule
    try {
      reviewModule = await import('./index.mjs')
    } catch (error) {
      throw new Error(`swarm_review could not load the review module: ${error?.message ?? String(error)}`)
    }
    return reviewModule
  }


  return {
    fields: {
        op: {
          type: 'string',
          enum: ['scan', 'list', 'show'],
          description: 'Which question to ask the queue.',
        },
        root: {
          type: 'string',
          description: 'The workspace root to read, as an absolute path. Without it the tool walks up from the session working directory to the first directory that holds .agents/.',
        },
        id: {
          type: 'string',
          description: 'The id of the item, which is the base name of its file under .agents/reviews/. show needs it; open and acceptance use the same ID.',
        },
        claims: {
          type: 'array',
          description: 'The claims the Reviewer or Tester makes about the criteria of the requirement set.',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', description: 'Assigned check id, not its parent requirementId.' },
              verdict: {
                type: 'string',
                enum: ['met', 'not-met', 'not-demonstrated', 'not-in-scope'],
                description: 'What the reviewer concluded about the criterion.',
              },
              evidence: { type: 'string', description: 'The file and line, or the command and its output, that backs the verdict.' },
            },
            required: ['id', 'verdict'],
            additionalProperties: false,
          },
        },
        findings: {
          type: 'array',
          description: 'The findings the reviewer made.',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', description: 'The id of the finding.' },
              severity: {
                type: 'string',
                enum: ['blocking', 'material', 'non-blocking'],
                description: 'How much the finding matters.',
              },
              summary: { type: 'string', description: 'What the finding says.' },
              open: { type: 'boolean', description: 'Whether the finding is still open.' },
            },
            required: ['id', 'severity'],
            additionalProperties: false,
          },
        },
        title: {
          type: 'string',
          description: 'Optional title of the review item.',
        },
        subject: {
          type: 'object',
          description: 'What the item covers.',
          properties: {
            kind: {
              type: 'string',
              enum: ['requirement-set', 'reviewer-report'],
              description: 'The kind of work the item covers.',
            },
            path: { type: 'string', description: 'The requirement set the item covers, relative to the workspace root.' },
            repo: { type: 'string', description: 'The repository the work happened in, as a directory.' },
            branch: { type: 'string', description: 'The feature branch the work is on.' },
            upstream: { type: 'string', description: 'The branch the feature branch is based on, such as main.' },
            base: { type: 'string', description: 'The base revision of the work.' },
            head: { type: 'string', description: 'Full candidate commit SHA, required when recording evidence or accepting a review.' },
          },
          required: ['kind'],
          additionalProperties: false,
        },
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          op: { type: 'string', description: 'Which question was asked.' },
          root: { type: 'string', description: 'The workspace root the queue was read from.' },
          proposals: {
            type: 'array',
            description: 'The items the workspace artefacts propose, for op=scan.',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', description: 'The id the proposal would carry.' },
                title: { type: 'string', description: 'The title the requirement set or the report gives.' },
                requirementSet: { type: 'string', description: 'The requirement set the item would cover.' },
                report: { type: 'string', description: 'The reviewer report the item would cover.' },
                sources: {
                  type: 'array',
                  description: 'Every artefact the item would be built from.',
                  items: { type: 'string' },
                },
              },
              required: ['id'],
              additionalProperties: false,
            },
          },
          items: {
            type: 'array',
            description: 'Every item in the queue, for op=list.',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                schema: { type: 'string' },
                title: { type: 'string' },
                state: { type: 'string' },
                subject: { type: 'object' },
                claims: { type: 'array' },
                findings: { type: 'array' },
                roleEvidence: { type: 'object' },
                acceptanceReason: { type: 'string' },
                provenance: { type: 'object' },
              },
              required: ['id', 'state'],
              additionalProperties: false,
            },
          },
          item: { type: 'object', description: 'The item, for op=show and op=record.' },
          repository: {
            type: 'object',
            description: 'The repository facts of the workspace: the directory, the branch, and the branch it is based on.',
            properties: {
              repo: { type: 'string' },
              branch: { type: 'string' },
              upstream: { type: 'string' },
            },
            additionalProperties: false,
          },
          counts: {
            type: 'object',
            description: 'The count per state, for op=list.',
            properties: Object.fromEntries(STATES.map((state) => [state, { type: 'number' }])),
            additionalProperties: false,
          },
          total: { type: 'number', description: 'How many items the queue holds, for op=list.' },
          written: { type: 'string', description: 'The file op=record wrote, relative to the workspace root.' },
          degraded: { type: 'boolean', description: 'Whether the answer is degraded.' },
          degradedReason: { type: 'string', description: 'Why the answer is degraded.' },
        },
        required: ['op', 'root', 'degraded', 'degradedReason'],
        additionalProperties: false,
      },
      render: (args, value) => {
        const lines = [`swarm_review ${value.op} — ${value.root}`]
        if (value.degraded) lines.push(`  incomplete queue: ${value.degradedReason}`)
        if (value.op === 'scan') {
          const ids = value.proposals.map((proposal) => proposal.id)
          lines.push(`  ${value.proposals.length} proposal(s): ${ids.length === 0 ? 'none' : ids.join(', ')}`)
          if (value.repository && value.repository.repo !== '') {
            lines.push(`  repository: ${value.repository.repo} · ${value.repository.branch || 'no branch'} · ${value.repository.upstream || 'no upstream'}`)
          }
        }
        if (value.op === 'list') {
          const counts = Object.entries(value.counts).map(([state, count]) => `${state}=${count}`).join(' ')
          lines.push(`  ${value.total} item(s): ${counts}`)
          for (const item of value.items) lines.push(`  ${item.id} — ${item.state}${item.acceptanceReason ? ` — ${item.acceptanceReason}` : ''}`)
        }
        if (value.op === 'show') {
          lines.push(`  ${value.item.id} — ${value.item.state} — ${value.item.claims.length} claim(s), ${value.item.findings.length} finding(s)`)
          if (value.item.acceptanceReason) lines.push(`  ${value.item.acceptanceReason}`)
          for (const [role, entry] of Object.entries(value.item.roleEvidence ?? {})) {
            lines.push(`  ${role} at ${entry.head}: ${entry.claims.map(({ id, verdict }) => `${id}=${verdict}`).join(', ') || 'no claims'}`)
          }
        }
        if (value.op === 'record' || value.op === 'attest' || value.op === 'open') {
          lines.push(`  wrote ${value.written}`)
        }
        return [textBlock(lines.join('\n'))]
      },
    },
    execute: async (args, exec) => {
      const review = await loadReview()
      const op = typeof args?.op === 'string' ? args.op : ''
      const agent = callingAgent(exec)
      const presets = optionalService(ctx, 'agentPresets')
      const currentPreset = agent?.ctx ? presets?.composedPreset?.(agent.ctx) : undefined
      const role = currentPreset === undefined ? claimedAgentRole(agent)
        : SWARM_ROLES.find((candidate) => currentPreset === `swarm-${candidate}`)
      const writing = op === 'record' || op === 'attest' || op === 'open'
      if (op === 'open' && (role !== 'coordinator' || agent?.session?.header?.origin === 'subagent')) {
        throw new Error('Only the Swarm Coordinator root may open reviews')
      }
      if (role === 'tester' && op !== 'attest') throw new Error('swarm_review only permits attest for a Swarm Tester')
      if (op === 'record' && args?.state === 'accepted'
        && (role !== 'coordinator' || agent?.session?.header?.origin === 'subagent')) {
        throw new Error('swarm_review only permits the Swarm Coordinator to accept a review')
      }
      if (op === 'attest' && (role !== 'tester' || args.state !== undefined || args.findings !== undefined)) {
        throw new Error('swarm_review attest requires a Swarm Tester and does not accept state or findings')
      }
      if (writing && agent?.session != null && optionalService(ctx, 'workingDirectory')?.host?.(agent.session) != null) {
        throw new Error('swarm_review record requires a local session workspace from the Host')
      }
      const sessionRoot = writing || !args?.root ? await sessionWorkingDirectory(ctx, exec) : undefined
      let binding
      if (writing && (role === 'reviewer' || role === 'tester') && agent?.session?.header?.origin === 'subagent') {
        const dispatch = await import('../../specialist-dispatch.js')
        binding = dispatch.getSpecialistAssignment(agent.id)
        if (!binding?.reviewId || binding.role !== role || args.id !== binding.reviewId
          || args.subject?.head?.toLowerCase() !== binding.sha
          || !sessionRoot || resolvePath(realpathSync.native(sessionRoot)) !== resolvePath(binding.workspace)
          || await dispatch.readCheckoutHead(binding.workspace, exec.signal) !== binding.sha) {
          throw new Error('swarm_review specialist evidence must match its assigned queue item, worktree and candidate SHA')
        }
        await dispatch.assertCleanCheckout(binding.workspace, exec.signal)
      }
      const root = writing
        ? review.resolveReviewWriteRoot(args?.root, binding?.queueRoot ?? sessionRoot, op === 'open')
        : review.resolveReviewRoot(args?.root, sessionRoot).root
      if (op === 'scan' || op === 'list') {
        const { items, ids, errors } = review.listItems(root)
        const status = { degraded: errors.length > 0, degradedReason: errors.join('; ') }
        if (op === 'scan') {
          return { op, root, proposals: review.scanProposals(root, ids), repository: review.repoFacts(root), ...status }
        }
        return { op, root, items, counts: review.countByState(items), total: items.length, ...status }
      }
      if (op === 'show') {
        const item = review.readItem(root, args?.id)
        if (item === null) {
          throw new Error(`swarm_review has no item with the id ${JSON.stringify(args?.id ?? '')} in ${review.REVIEWS_DIR}`)
        }
        return { op, root, item, degraded: false, degradedReason: '' }
      }
      if (writing) {
        if (binding && review.readItem(root, binding.reviewId)?.subject.base !== binding.base) {
          throw new Error('Review base changed after dispatch; request a fresh binding.')
        }
        const request = {
          id: args?.id,
          state: args?.state,
          claims: args?.claims,
          findings: args?.findings,
          title: args?.title,
          subject: args?.subject,
          session: args?.session,
        }
        const actor = { role, id: agent?.id, bound: binding !== undefined, policyDigest: binding?.policyDigest }
        const recorded = op === 'open' ? review.openReview(root, { ...request, criteria: args.criteria }, actor)
          : op === 'attest' ? review.recordTestEvidence(root, request, actor) : review.recordReview(root, request, actor)
        return {
          op,
          root,
          item: recorded.item,
          written: `${review.REVIEWS_DIR}/${recorded.item.id}.json`,
          degraded: false,
          degradedReason: '',
        }
      }
      throw new Error(`swarm_review does not know the op ${JSON.stringify(op)}; use one of: scan, list, show, record, attest.`)
    },
  }
}

/** Preset-local commands use narrow schemas and derive the bound identifiers from the Host. */
export function buildReviewCommands(ctx, role, binding, helpers) {
  const { callingAgent, textBlock } = helpers
  const engine = createReviewEngine(ctx, helpers)
  const { claims: legacyClaims, findings: legacyFindings, id, title, subject: legacySubject } = engine.fields
  const claims = { ...legacyClaims, items: { ...legacyClaims.items, required: ['id', 'verdict', 'evidence'] } }
  const findings = { ...legacyFindings, items: { ...legacyFindings.items, required: ['id', 'severity', 'summary', 'open'] } }
  const subject = { ...legacySubject, required: ['kind', 'head'] }
  const command = (name, description, properties, required, execute) => ({
    name, description, parameters: { type: 'object', additionalProperties: false, properties, required },
    output: engine.output, execute,
  })
  if (role === 'coordinator') return [
    command('swarm_review_open', 'Use a new ID. For role-specific acceptance give every requirement checks covering every required role: static Reviewer checks, execution Tester checks. Only omit checks for legacy shared verdicts.', {
      id, title, subject, criteria: { type: 'array', minItems: 1, items: { type: 'object', additionalProperties: false,
        properties: { id: { type: 'string' }, description: { type: 'string', description: 'Observable acceptance condition' },
          checks: { type: 'array', minItems: 1, description: 'Atomic obligations. Each check ID must be unique and distinct from requirement IDs.',
            items: { type: 'object', additionalProperties: false, required: ['id', 'role', 'description'], properties: {
              id: { type: 'string' }, role: { type: 'string', enum: ['reviewer', 'tester'] }, description: { type: 'string' },
            } } },
          roles: { type: 'array', minItems: 1, items: { type: 'string', enum: ['reviewer', 'tester'] } } },
        required: ['id', 'description', 'roles'] } },
    }, ['id', 'subject', 'criteria'], (args, exec) => engine.execute({ ...args, op: 'open' }, exec)),
    command('swarm_review_accept', 'Accept the exact candidate only when independent required evidence passes.', {
      id, sha: { type: 'string', description: 'Full candidate SHA' },
    }, ['id', 'sha'], (args, exec) => engine.execute({ op: 'record', id: args.id, state: 'accepted', subject: { head: args.sha } }, exec)),
    { name: 'swarm_review_integrate', description: 'Fast-forward the Coordinator checkout to the exact accepted SHA. Retain the review and policy files. Divergent history requires a new candidate.',
      parameters: { type: 'object', additionalProperties: false, properties: { id, sha: { type: 'string' } }, required: ['id', 'sha'] },
      output: { schema: { type: 'object', properties: { id: { type: 'string' }, previousHead: { type: 'string' }, head: { type: 'string' }, status: { type: 'string' }, policyDigest: { type: 'string' } }, required: ['id', 'previousHead', 'head', 'status', 'policyDigest'], additionalProperties: false },
        render: (_args, value) => [textBlock(`Integrated accepted review ${value.id}: ${value.previousHead} -> ${value.head}`)] },
      async execute(args, exec) {
        const dispatch = await import('../../specialist-dispatch.js')
        return dispatch.integrateAcceptedReview(ctx, callingAgent(exec), args.id, args.sha, exec.signal)
      } },
  ]
  if (!binding?.reviewId || !['reviewer', 'tester'].includes(role)) return []
  const bound = { id: binding.reviewId, subject: { head: binding.sha } }
  if (role === 'tester') return [command('swarm_review_attest', 'Submit Tester claims for your assigned candidate. The Host supplies the item and SHA.',
    { claims }, ['claims'], (args, exec) => engine.execute({ ...bound, op: 'attest', claims: args.claims }, exec))]
  return [command('swarm_review_record', 'Submit Reviewer claims and findings for your assigned candidate.',
    { claims, findings }, ['claims', 'findings'], (args, exec) => engine.execute({ ...bound, op: 'record',
      state: args.claims.some(c => c.verdict === 'not-met' || c.verdict === 'not-demonstrated') || args.findings.some(f => f.open && f.severity !== 'non-blocking') ? 'changes-requested' : 'in-review',
      claims: args.claims, findings: args.findings }, exec))]
}


export function buildReviewQuery(ctx, helpers) {
  const engine = createReviewEngine(ctx, helpers)
  const { op, root, id } = engine.fields
  return { name: 'swarm_review', output: engine.output, description: 'Read-only review queue: scan proposals, list items, or show an item.',
    parameters: { type: 'object', additionalProperties: false, properties: { op: { ...op, enum: ['scan', 'list', 'show'] }, root, id }, required: ['op'] },
    execute(args, exec) {
      if (['record', 'attest', 'open'].includes(args?.op)) throw new Error('swarm_review is read-only; use the role-specific review commands')
      if (!['scan', 'list', 'show'].includes(args?.op)) throw new Error(`swarm_review does not know the op ${JSON.stringify(args?.op)}; use scan, list or show`)
      return engine.execute(args, exec)
    } }
}
