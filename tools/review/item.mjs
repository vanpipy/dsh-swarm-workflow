import { PACKAGE_SCHEMA, normalizePackageSubject, packageDigest } from './package.mjs'
/**
 * The item's shape.
 *
 * A queue item is the record of one review: the requirement set it covers,
 * the state it stands in, the claims the reviewer made about each criterion,
 * and the findings the reviewer made. This module owns the vocabulary and
 * the normalizer that turns a caller's payload into an item the store may
 * write.
 *
 * It does not read a file and it does not write one.
 */

/** the schema every queue item carries */
export const SCHEMA = PACKAGE_SCHEMA

/** the states a queue item may be in */
export const STATES = ['needs-review', 'in-review', 'changes-requested', 'accepted', 'stale']

/** the verdicts a claim may carry */
export const VERDICTS = ['met', 'not-met', 'not-demonstrated', 'not-in-scope']

/** the severities a finding may carry */
export const SEVERITIES = ['blocking', 'material', 'non-blocking']

/** the kinds of work a queue item may cover */


/**
 * Refuse a value that is not in a list, and say what was allowed.
 *
 * @param {string} what - what the value is, named in the refusal.
 * @param {unknown} value - the value the caller supplied.
 * @param {string[]} allowed - the values the caller may supply.
 * @returns {string} the value, once it is known to be allowed.
 */
function oneOf(what, value, allowed) {
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new Error(`swarm_review refuses ${what}: ${JSON.stringify(value)} is not one of ${allowed.join(', ')}`)
  }
  return value
}

/**
 * Normalize one claim: the criterion it is about, the verdict, and the
 * evidence behind it.
 *
 * @param {unknown} raw - the claim the caller supplied.
 * @returns {{id: string, verdict: string, evidence: string}} the claim.
 */
export function normalizeClaim(raw) {
  const claim = raw !== null && typeof raw === 'object' ? raw : {}
  const id = typeof claim.id === 'string' ? claim.id.trim() : ''
  if (id === '') {
    throw new Error('swarm_review refuses a claim without an id')
  }
  return {
    id,
    verdict: oneOf(`the verdict of claim ${id}`, claim.verdict, VERDICTS),
    evidence: typeof claim.evidence === 'string' ? claim.evidence : '',
  }
}

/**
 * Normalize one finding: its id, its severity, what it says, and whether it
 * is still open.
 *
 * @param {unknown} raw - the finding the caller supplied.
 * @returns {{id: string, severity: string, summary: string, open: boolean}} the finding.
 */
export function normalizeFinding(raw) {
  const finding = raw !== null && typeof raw === 'object' ? raw : {}
  const id = typeof finding.id === 'string' ? finding.id.trim() : ''
  if (id === '') {
    throw new Error('swarm_review refuses a finding without an id')
  }
  const open = finding.open === undefined ? true : finding.open
  if (typeof open !== 'boolean') {
    throw new Error(`swarm_review refuses the open flag of finding ${id}: ${JSON.stringify(open)} is not a boolean`)
  }
  return {
    id,
    severity: oneOf(`the severity of finding ${id}`, finding.severity, SEVERITIES),
    summary: typeof finding.summary === 'string' ? finding.summary : '',
    open,
  }
}

export function normalizeSubject(raw) {
  const subject = normalizePackageSubject(raw)
  if (subject.digest !== packageDigest(subject)) throw new Error('Package digest mismatch')
  return subject
}

/**
 * Normalize the provenance: where the item came from, and when it last moved.
 *
 * @param {unknown} raw - the provenance the caller supplied.
 * @returns {object} the provenance, with every field present.
 */
export function normalizeProvenance(raw) {
  const provenance = raw !== null && typeof raw === 'object' ? raw : {}
  return {
    requirementSet: typeof provenance.requirementSet === 'string' ? provenance.requirementSet : '',
    report: typeof provenance.report === 'string' ? provenance.report : '',
    session: typeof provenance.session === 'string' ? provenance.session : '',
    updatedAt: typeof provenance.updatedAt === 'string' ? provenance.updatedAt : '',
  }
}

/**
 * Normalize a whole item into the shape the store writes and the client
 * reads. Every field is present, so a reader never has to ask whether a
 * field is there.
 *
 * @param {unknown} raw - the item the caller supplied.
 * @param {string} id - the item's id, which is the base name of its file.
 * @returns {object} the item, in the shape of the contract.
 */
export function normalizeItem(raw, id) {
  if (raw?.schema !== SCHEMA || raw.id !== id || !Array.isArray(raw.evidence) || !Array.isArray(raw.findings)) {
    throw new Error('Expected swarm.review/2 package item; historic items are read-only archives')
  }
  return {
    schema: SCHEMA, id, title: raw.title || id, subject: normalizeSubject(raw.subject),
    state: oneOf('the item state', raw.state, STATES), policyDigest: raw.policyDigest,
    evidence: raw.evidence, findings: raw.findings.map(normalizeFinding),
    provenance: normalizeProvenance(raw.provenance),
    ...(raw.approval ? { approval: raw.approval } : {}),
  }
}
