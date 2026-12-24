import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { normalizeClaim } from './item.mjs'

export const EVIDENCE_ROLES = ['reviewer', 'tester']

const validId = id => typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)
const nonblank = text => typeof text === 'string' && text.trim().length > 0

// One namespace for claim IDs across all requirements. Never infer required
// roles from submitted evidence, or silently discard an uncovered role.
function compileChecks(requirements) {
  const ids = new Set(requirements.map(entry => entry.id))
  return requirements.flatMap(({ id, roles, description, checks }) => {
    if (!nonblank(description) || !Array.isArray(checks) || !checks.length) {
      throw new Error(`Requirement ${id} needs a description and role checks`)
    }
    const assigned = checks.map(check => {
      if (!validId(check?.id) || ids.has(check.id) || !roles.includes(check.role) || !nonblank(check.description)) {
        throw new Error(`Invalid or duplicate role check for ${id}`)
      }
      ids.add(check.id)
      return { requirementId: id, id: check.id, roles: [check.role], description: check.description }
    })
    if (roles.some(role => !checks.some(check => check.role === role))) throw new Error(`Missing required role check for ${id}`)
    return assigned
  })
}

// This is the machine-readable requirement source, not a list inferred from
// whatever claims the lanes happened to return.
export function readAcceptancePolicy(root, id) {
  const directory = path.join(root, '.agents', 'requirements')
  const file = path.join(directory, `${id}.acceptance.json`)
  for (const [entry, isDirectory] of [[directory, true], [file, false]]) {
    const stat = fs.lstatSync(entry, { throwIfNoEntry: false })
    if (!stat) return undefined
    if (stat.isSymbolicLink() || !(isDirectory ? stat.isDirectory() : stat.isFile())) {
      throw new Error(`swarm_review refuses an unexpected acceptance policy path: ${entry}`)
    }
  }
  const bytes = fs.readFileSync(file)
  const source = JSON.parse(bytes.toString('utf8'))
  const scoped = source?.schema === 'swarm.acceptance/2'
  if ((!scoped && source?.schema !== 'swarm.acceptance/1') || !Array.isArray(source.criteria) || source.criteria.length === 0) {
    throw new Error(`swarm_review requires a nonempty swarm.acceptance/1 or swarm.acceptance/2 policy in ${file}`)
  }
  const ids = new Set()
  const criteria = source.criteria.map((entry) => {
    const { id: criterion, roles, description } = entry ?? {}
    if (!validId(criterion) || (!scoped && entry.checks !== undefined)
      || ids.has(criterion) || !Array.isArray(roles) || roles.length === 0
      || new Set(roles).size !== roles.length || roles.some((role) => !EVIDENCE_ROLES.includes(role))
      || (description !== undefined && (typeof description !== 'string' || !description.trim()))) {
      throw new Error(`swarm_review found an invalid or duplicate criterion in ${file}`)
    }
    ids.add(criterion)
    return { id: criterion, roles, ...(description === undefined ? {} : { description }), ...(scoped ? { checks: entry.checks } : {}) }
  })
  return { ...(scoped ? { requirements: criteria } : {}), criteria: scoped ? compileChecks(criteria) : criteria,
    digest: createHash('sha256').update(bytes).digest('hex') }
}

export function captureEvidence(policy, role, actor, head, claims, findings = []) {
  const normalized = claims.map(normalizeClaim)
  const seen = new Set()
  for (const claim of normalized) {
    if (!policy.criteria.some(criterion => criterion.id === claim.id && criterion.roles.includes(role))) {
      throw new Error(`swarm_review criterion ${claim.id} is not assigned to ${role}`)
    }
    if (seen.has(claim.id) || !claim.evidence.trim()) {
      throw new Error(`swarm_review requires distinct claims and nonblank ${role} evidence for ${claim.id}`)
    }
    seen.add(claim.id)
  }
  return { session: actor, head, policy: policy.digest, claims: normalized, findings }
}

export function assertPolicyBinding(policy, digest) {
  if (digest && policy?.digest !== digest) throw new Error('swarm_review acceptance policy changed since dispatch; redispatch the specialist')
}

export function assessEvidence(policy, head, evidence) {
  const findings = evidence?.reviewer?.findings?.some(({ open, severity }) => open && severity !== 'non-blocking') ?? false
  const failed = [], pending = []
  for (const { id: criterion, roles, requirementId } of policy.criteria) {
    for (const role of roles) {
      const entry = evidence?.[role]
      const claims = entry?.claims?.filter(({ id }) => id === criterion)
      const current = entry?.head === head && entry?.policy === policy.digest && entry.session
        && claims?.length === 1 && nonblank(claims[0].evidence)
      const verdict = current ? claims[0].verdict : 'missing or stale'
      if (verdict === 'met') continue
      const label = requirementId ? `${requirementId}/${criterion}` : criterion
      const gaps = verdict === 'not-met' ? failed : pending
      gaps.push(`${label} (${role}): ${verdict}`)
    }
  }
  const status = findings || failed.length ? 'changes-requested' : pending.length ? 'evidence-pending' : 'ready-for-acceptance'
  return { status, findings, failed, pending }
}

export function assertAcceptanceEvidence(root, id, head, evidence) {
  const policy = readAcceptancePolicy(root, id)
  if (!policy) throw new Error(`swarm_review acceptance requires .agents/requirements/${id}.acceptance.json`)
  const { findings, failed, pending } = assessEvidence(policy, head, evidence)
  if (findings) throw new Error('swarm_review acceptance cannot accept unresolved Reviewer findings')
  const unresolved = [...failed, ...pending]
  if (unresolved.length) throw new Error(`swarm_review acceptance lacks passing evidence for: ${unresolved.join(', ')}`)
}
