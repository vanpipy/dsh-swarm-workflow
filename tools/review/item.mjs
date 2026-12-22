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
export const SCHEMA = 'swarm.review/1'

/** the states a queue item may be in */
export const STATES = ['needs-review', 'in-review', 'changes-requested', 'accepted', 'stale']

/** the verdicts a claim may carry */
export const VERDICTS = ['met', 'not-met', 'not-demonstrated', 'not-in-scope']

/** the severities a finding may carry */
export const SEVERITIES = ['blocking', 'material', 'non-blocking']

/** the kinds of work a queue item may cover */
export const SUBJECT_KINDS = ['requirement-set', 'reviewer-report']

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

/**
 * Normalize the subject: what the item covers, and where that work lives.
 *
 * @param {unknown} raw - the subject the caller supplied.
 * @returns {object} the subject, with every field present.
 */
export function normalizeSubject(raw) {
  const subject = raw !== null && typeof raw === 'object' ? raw : {}
  const kind = subject.kind === undefined ? 'requirement-set' : subject.kind
  return {
    kind: oneOf('the subject kind', kind, SUBJECT_KINDS),
    path: typeof subject.path === 'string' ? subject.path : '',
    repo: typeof subject.repo === 'string' ? subject.repo : '',
    branch: typeof subject.branch === 'string' ? subject.branch : '',
    upstream: typeof subject.upstream === 'string' ? subject.upstream : '',
    base: typeof subject.base === 'string' && subject.base !== '' ? subject.base : null,
    head: typeof subject.head === 'string' && subject.head !== '' ? subject.head : null,
  }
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
  const item = raw !== null && typeof raw === 'object' ? raw : {}
  const claims = Array.isArray(item.claims) ? item.claims.map((claim) => normalizeClaim(claim)) : []
  const findings = Array.isArray(item.findings) ? item.findings.map((finding) => normalizeFinding(finding)) : []
  const title = typeof item.title === 'string' && item.title.trim() !== '' ? item.title.trim() : id
  const roleEvidence = {}
  for (const role of ['reviewer', 'tester']) {
    const entry = item.roleEvidence?.[role]
    if (typeof entry?.session !== 'string' || typeof entry.head !== 'string'
      || typeof entry.policy !== 'string' || !Array.isArray(entry.claims)) continue
    roleEvidence[role] = {
      session: entry.session,
      head: entry.head,
      policy: entry.policy,
      claims: entry.claims.map(normalizeClaim),
      findings: Array.isArray(entry.findings) ? entry.findings.map(normalizeFinding) : [],
    }
  }
  return {
    schema: SCHEMA,
    id,
    title,
    subject: normalizeSubject(item.subject),
    state: oneOf('the item state', item.state, STATES),
    claims,
    findings,
    ...(Object.keys(roleEvidence).length > 0 ? { roleEvidence } : {}),
    provenance: normalizeProvenance(item.provenance),
  }
}
