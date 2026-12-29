import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { normalizeClaim } from './item.mjs'
import { ACCEPTANCE_SCHEMA, bindingsMatch, resolveCheckBindings } from './package.mjs'

export const EVIDENCE_ROLES = ['reviewer', 'tester']
const validId = id => typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)
const nonblank = text => typeof text === 'string' && text.trim().length > 0
export const digestOf = bytes => createHash('sha256').update(bytes).digest('hex')

export function compilePolicy(source, subject) {
  const requirements = source?.criteria
  if (source?.schema !== ACCEPTANCE_SCHEMA || !Array.isArray(requirements) || !requirements.length) {
    throw new Error('Expected a nonempty swarm.acceptance/3 policy')
  }
  const ids = new Set()
  for (const entry of requirements) {
    const { id, roles, description, checks } = entry ?? {}
    if (!validId(id) || ids.has(id) || !nonblank(description) || !Array.isArray(roles) || !roles.length
      || new Set(roles).size !== roles.length || roles.some(role => !EVIDENCE_ROLES.includes(role))
      || !Array.isArray(checks) || !checks.length) throw new Error('Invalid or duplicate criterion; checks required')
    ids.add(id)
  }
  const criteria = requirements.flatMap(({ id, roles, checks }) => {
    const assigned = checks.map(check => {
      if (!validId(check?.id) || ids.has(check.id) || !roles.includes(check.role) || !nonblank(check.description)) {
        throw new Error(`Invalid or duplicate role check for ${id}`)
      }
      ids.add(check.id)
      resolveCheckBindings(subject, check.components)
      return { requirementId: id, id: check.id, role: check.role, description: check.description, components: check.components }
    })
    if (roles.some(role => !assigned.some(check => check.role === role))) throw new Error(`Missing required role check for ${id}`)
    return assigned
  })
  if (subject.targetRef && EVIDENCE_ROLES.some(role => !criteria.some(c => c.role === role && c.components.includes('combined')))) {
    throw new Error('Both reviewer and tester need checks referencing combined')
  }
  if (subject.components.some(c => !criteria.some(check => check.components.includes(c.id)))) {
    throw new Error('Every component needs a check')
  }
  return { requirements, criteria }
}

export function readAcceptancePolicy(root, id, subject) {
  if (!validId(id)) throw new Error('Invalid policy ID')
  const directory = path.join(root, '.agents', 'requirements')
  const file = path.join(directory, `${id}.acceptance.json`)
  for (const [entry, directoryOnly] of [[directory, true], [file, false]]) {
    const stat = fs.lstatSync(entry, { throwIfNoEntry: false })
    if (!stat) return undefined
    if (stat.isSymbolicLink() || !(directoryOnly ? stat.isDirectory() : stat.isFile())) {
      throw new Error(`swarm_review refuses an unexpected acceptance policy path: ${entry}`)
    }
  }
  const bytes = fs.readFileSync(file)
  return { ...compilePolicy(JSON.parse(bytes.toString('utf8')), subject), digest: digestOf(bytes) }
}

export function captureEvidence(policy, actor, subject, claims) {
  if (!Array.isArray(claims) || !claims.length || !actor.bound || !nonblank(actor.id) || actor.policyDigest !== policy.digest) {
    throw new Error('Bound claims required; policy changed or missing assignment')
  }
  const seen = new Set()
  return claims.map(raw => {
    const { id, evidence, verdict } = normalizeClaim(raw)
    const check = policy.criteria.find(c => c.id === id && c.role === actor.role)
    if (!check || seen.has(id) || !nonblank(evidence)) throw new Error(`Invalid, duplicate or unassigned claim ${id}`)
    seen.add(id)
    return { checkId: id, role: actor.role, session: actor.id, policyDigest: policy.digest,
      bindings: resolveCheckBindings(subject, check.components), verdict, evidence }
  })
}

export function currentEvidence(policy, subject, entry) {
  const check = policy.criteria.find(c => c.id === entry?.checkId && c.role === entry.role)
  return Boolean(check && entry.policyDigest === policy.digest && nonblank(entry.session) && nonblank(entry.evidence)
    && bindingsMatch(resolveCheckBindings(subject, check.components), entry.bindings))
}

export function assessEvidence(policy, item) {
  const findings = item.findings.some(({ open, severity }) => open && severity !== 'non-blocking')
  const failed = [], pending = []
  for (const { id, role, requirementId } of policy.criteria) {
    const matches = item.evidence.filter(e => e?.checkId === id)
    const current = matches.length === 1 && currentEvidence(policy, item.subject, matches[0])
    const verdict = current ? matches[0].verdict : 'missing or stale'
    if (verdict !== 'met') (verdict === 'not-met' ? failed : pending).push(`${requirementId}/${id} (${role}): ${verdict}`)
  }
  const status = findings || failed.length ? 'changes-requested' : pending.length ? 'evidence-pending' : 'ready-for-acceptance'
  return { status, findings, failed, pending }
}

export function approvalDigest({ subject, policyDigest, evidence, findings }) {
  return digestOf(JSON.stringify({ subject, policyDigest, evidence, findings }))
}
