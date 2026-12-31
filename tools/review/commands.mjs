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
        verbose: {
          type: 'boolean',
          description: 'For read-only show, include full evidence text instead of the compact claim metadata.',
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
          properties: {
            revision: { type: 'integer' },
            components: { type: 'array', items: { type: 'object', additionalProperties: false,
              properties: {
                id: { type: 'string' }, repo: { type: 'string', description: 'Absolute local Git repository root' },
                base: { type: 'string' }, head: { type: 'string' },
                scope: { type: 'array', items: { type: 'string' }, description: 'Exact files or directory prefixes ending in /' },
              }, required: ['id', 'repo', 'base', 'head', 'scope'] } },
          }, required: ['revision', 'components'], additionalProperties: false,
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
                evidence: { type: 'array' },
                findings: { type: 'array' },
                approval: { type: 'object' }, policyDigest: { type: 'string' },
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
          workspace: { type: 'string' },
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
          lines.push(`  ${value.item.id} — ${value.item.state} — ${value.item.evidence.length} claim(s), ${value.item.findings.length} finding(s)`)
          if (value.item.acceptanceReason) lines.push(`  ${value.item.acceptanceReason}`)
          // Claim text can be several KB. Show its provenance by default and
          // keep the full stored evidence behind an explicit verbose request.
          const shown = args.verbose === true ? value.item : { ...value.item, evidence: value.item.evidence.map(({ evidence, ...claim }) => ({
            ...claim, evidenceLength: typeof evidence === 'string' ? evidence.length : 0,
          })) }
          lines.push(JSON.stringify(shown))
        }
        if (value.op === 'record' || value.op === 'attest' || value.op === 'open') {
          lines.push(`  wrote ${value.written} ${value.item.state} digest=${value.item.subject.digest} ${value.item.acceptanceReason ?? ''}`)
          if (value.workspace) lines.push(`Dispatch both roles: ${JSON.stringify({ workspace: value.workspace, sha: value.item.subject.components.find(c => c.id === 'combined').head, targetRef: value.item.subject.targetRef })}`)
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
      let claims = args.claims
      if (writing && (role === 'reviewer' || role === 'tester') && agent?.session?.header?.origin === 'subagent') {
        const dispatch = await import('../../specialist-dispatch.js')
        binding = dispatch.getSpecialistAssignment(agent.id)
        if (!binding?.reviewId || binding.role !== role || args.id !== binding.reviewId
          || args.digest !== binding.digest
          || !sessionRoot || resolvePath(realpathSync.native(sessionRoot)) !== resolvePath(binding.workspace)
          || await dispatch.readCheckoutHead(binding.workspace, exec.signal) !== binding.sha) {
          throw new Error('swarm_review specialist evidence must match its assigned queue item, worktree and candidate SHA')
        }
        const delivery = await import('./delivery.mjs')
        for (const entry of binding.components) await delivery.verifyCheckout(entry, exec.signal)
        delivery.verifyBinding(binding)
        if (!args.claims?.every(claim => binding.criteria.some(c => c.id === claim.id))) {
          throw new Error('Cannot submit an unassigned check')
        }
        if (role === 'tester') claims = dispatch.verifyTesterClaims(agent.id, claims)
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
        const request = {
          id: args?.id,
          state: args?.state,
          claims,
          findings: args?.findings,
          title: args?.title,
          subject: args?.subject,
          digest: args.digest, previousDigest: args.previousDigest,
        }
        if (op === 'open') {
          if (request.subject?.targetRef !== undefined) throw new Error('Only the Host may set targetRef')
          Object.assign(request, prepareOpen(review, agent, request))
          const delivery = await import('./delivery.mjs')
          if (args.compose !== true) await delivery.validateComponents(root, request.subject, exec.signal)
        }
        const actor = { role, id: agent?.id, bound: binding !== undefined, policyDigest: binding?.policyDigest }
        const publish = subject => review.openReview(root, { ...request, subject, criteria: args.criteria }, actor)
        const recorded = op === 'open' && args.compose === true
          ? await (await import('./compose.mjs')).compose(root, request.subject, exec.signal, publish)
          : op === 'open' ? publish(request.subject)
          : op === 'attest' ? review.recordTestEvidence(root, request, actor) : review.recordReview(root, request, actor)
        return {
          op,
          root,
          item: recorded.item,
          ...(recorded.workspace ? { workspace: recorded.workspace } : {}),
          written: `${review.REVIEWS_DIR}/${recorded.item.id}.json`,
          degraded: false,
          degradedReason: '',
        }
      }
      throw new Error(`swarm_review does not know the op ${JSON.stringify(op)}; use one of: scan, list, show, record, attest.`)
    },
  }
}

// Cache only pure input failures. Never suppress a retry after Git, queue or I/O changes.
const openFailures = new WeakMap()
function prepareOpen(review, agent, request) {
  const owner = agent.session ?? agent
  const key = JSON.stringify([request.id, request.subject, request.previousDigest])
  const last = openFailures.get(owner)
  const count = last?.key === key ? last.count : 0
  if (count >= 2) throw new Error(`Stop retrying unchanged review inputs: ${last.message}. Correct the arguments or report the blocker.`)
  try {
    const inputs = review.normalizeOpenInputs(request)
    openFailures.delete(owner)
    return inputs
  } catch (error) {
    const message = error.message === 'Package digest mismatch' ? `${error.message}: omit subject.digest; Host computes it` : error.message
    openFailures.set(owner, { key, count: count + 1, message })
    throw new Error(count ? `Repeated input failure: ${message}. Change the failing fields before retrying.` : message, { cause: error })
  }
}

/** Preset-local commands use narrow schemas and derive the bound identifiers from the Host. */
export function buildReviewCommands(ctx, role, binding, helpers) {
  const { callingAgent, textBlock } = helpers
  const engine = createReviewEngine(ctx, helpers)
  const { claims: legacyClaims, findings: legacyFindings, id, title, subject } = engine.fields
  const claims = { ...legacyClaims, items: { ...legacyClaims.items, required: ['id', 'verdict', 'evidence'] } }
  const findings = { ...legacyFindings, items: { ...legacyFindings.items, required: ['id', 'severity', 'summary', 'open'] } }
  const digest = { type: 'string', description: 'Exact package digest returned by open' }
  const command = (name, description, properties, required, execute) => ({
    name, description, parameters: { type: 'object', additionalProperties: false, properties, required },
    output: engine.output, execute,
  })
  if (role === 'coordinator') return [
    command('swarm_review_open', 'Host computes and returns the package digest. Open revision 1 or replace with revision +1 and identical criteria. Assign explicit component IDs to each check.', {
      compose: { type: 'boolean', description: 'True for same-repo auto-integration from current HEAD. Supply only source components; include combined in both reviewer and tester checks, dispatch both on returned workspace and SHA. Repeat on revisions. Otherwise multiple components are manifest-only.' },
      id, title, subject, previousDigest: { type: 'string', description: 'Omit for revision 1. For updates copy the exact current package digest.' }, criteria: { type: 'array', minItems: 1, items: { type: 'object', additionalProperties: false,
        properties: { id: { type: 'string' }, description: { type: 'string', description: 'Observable acceptance condition' },
          checks: { type: 'array', minItems: 1, description: 'Atomic obligations. Each check ID must be unique and distinct from requirement IDs.',
            items: { type: 'object', additionalProperties: false, required: ['id', 'role', 'description', 'components'], properties: {
              components: { type: 'array', items: { type: 'string' } },
              id: { type: 'string' }, role: { type: 'string', enum: ['reviewer', 'tester'] }, description: { type: 'string' },
            } } },
          roles: { type: 'array', minItems: 1, items: { type: 'string', enum: ['reviewer', 'tester'] } } },
        required: ['id', 'description', 'roles', 'checks'] } },
    }, ['id', 'subject', 'criteria'], (args, exec) => engine.execute({ ...args, op: 'open' }, exec)),
    command('swarm_review_accept', 'Accept the exact candidate only when independent required evidence passes.', {
      id, digest,
    }, ['id', 'digest'], (args, exec) => engine.execute({ op: 'record', id: args.id, state: 'accepted', digest: args.digest }, exec)),
    { name: 'swarm_review_integrate', description: 'Deliver an accepted digest once. Single or composed: exact fast-forward. Other packages: manifest-only.',
      parameters: { type: 'object', additionalProperties: false, properties: { id, digest }, required: ['id', 'digest'] },
      output: { schema: { type: 'object', properties: { digest, id: { type: 'string' }, previousHead: { type: 'string' }, head: { type: 'string' }, status: { type: 'string' }, policyDigest: { type: 'string' } }, required: ['id', 'previousHead', 'head', 'status', 'policyDigest'], additionalProperties: false },
        render: (_args, value) => [textBlock(`${value.status} accepted review ${value.id}: ${value.previousHead} -> ${value.head}`)] },
      async execute(args, exec) {
        const dispatch = await import('../../specialist-dispatch.js')
        return dispatch.integrateAcceptedReview(ctx, callingAgent(exec), args.id, args.digest, exec.signal)
      } },
  ]
  if (!binding?.reviewId || !['reviewer', 'tester'].includes(role)) return []
  const bound = { id: binding.reviewId, digest: binding.digest }
  if (role === 'tester') return [command('swarm_review_attest', 'Submit Tester claims. For met copy the single JSON object with checkId, expected and actual from a successful shell test; JSON key order and whitespace may differ. The Host supplies package and bindings.',
    { claims }, ['claims'], (args, exec) => engine.execute({ ...bound, op: 'attest', claims: args.claims }, exec))]
  return [command('swarm_review_record', 'Submit checks and finding updates. Close an existing finding by ID with unchanged severity, resolution summary and open=false; omission preserves it.',
    { claims, findings }, ['claims', 'findings'], (args, exec) => engine.execute({ ...bound, op: 'record',
      state: args.claims.some(c => c.verdict === 'not-met' || c.verdict === 'not-demonstrated') || args.findings.some(f => f.open && f.severity !== 'non-blocking') ? 'changes-requested' : 'in-review',
      claims: args.claims, findings: args.findings }, exec))]
}


export function buildReviewQuery(ctx, helpers) {
  const engine = createReviewEngine(ctx, helpers)
  const { op, root, id, verbose } = engine.fields
  return { name: 'swarm_review', output: engine.output, description: 'Read-only review queue: scan proposals, list items, or show an item. show renders compact claim metadata; pass verbose=true for full evidence text.',
    parameters: { type: 'object', additionalProperties: false, properties: { op: { ...op, enum: ['scan', 'list', 'show'] }, root, id, verbose }, required: ['op'] },
    execute(args, exec) {
      if (['record', 'attest', 'open'].includes(args?.op)) throw new Error('swarm_review is read-only; use the role-specific review commands')
      if (!['scan', 'list', 'show'].includes(args?.op)) throw new Error(`swarm_review does not know the op ${JSON.stringify(args?.op)}; use scan, list or show`)
      return engine.execute(args, exec)
    } }
}
