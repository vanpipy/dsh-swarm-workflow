import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { normalizeClaim } from './item.mjs'

export const EVIDENCE_ROLES = ['reviewer', 'tester']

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
  if (source?.schema !== 'swarm.acceptance/1' || !Array.isArray(source.criteria) || source.criteria.length === 0) {
    throw new Error(`swarm_review requires a nonempty swarm.acceptance/1 policy in ${file}`)
  }
  const ids = new Set()
  const criteria = source.criteria.map((entry) => {
    const { id: criterion, roles, description } = entry ?? {}
    if (typeof criterion !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(criterion)
      || ids.has(criterion) || !Array.isArray(roles) || roles.length === 0
      || new Set(roles).size !== roles.length || roles.some((role) => !EVIDENCE_ROLES.includes(role))
      || (description !== undefined && (typeof description !== 'string' || !description.trim()))) {
      throw new Error(`swarm_review found an invalid or duplicate criterion in ${file}`)
    }
    ids.add(criterion)
    return { id: criterion, roles, ...(description === undefined ? {} : { description }) }
  })
  return { criteria, digest: createHash('sha256').update(bytes).digest('hex') }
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

export function assertAcceptanceEvidence(root, id, head, evidence) {
  const policy = readAcceptancePolicy(root, id)
  if (!policy) throw new Error(`swarm_review acceptance requires .agents/requirements/${id}.acceptance.json`)
  if (evidence?.reviewer?.findings?.some(({ open, severity }) => open && severity !== 'non-blocking')) {
    throw new Error('swarm_review acceptance cannot accept unresolved Reviewer findings')
  }
  const unresolved = []
  for (const { id: criterion, roles } of policy.criteria) {
    for (const role of roles) {
      const entry = evidence?.[role]
      const claims = entry?.claims?.filter(({ id }) => id === criterion)
      if (entry?.head !== head || entry?.policy !== policy.digest || !entry.session
        || claims?.length !== 1 || claims[0].verdict !== 'met' || !claims[0].evidence.trim()) {
        unresolved.push(`${criterion} (${role})`)
      }
    }
  }
  if (unresolved.length > 0) {
    throw new Error(`swarm_review acceptance lacks passing evidence for: ${unresolved.join(', ')}`)
  }
}
