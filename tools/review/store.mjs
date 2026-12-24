/**
 * The queue store.
 *
 * The store owns the files: where the item files live, which ids may name
 * them, and what may be written into them. It reads and writes inside
 * `.agents/reviews/` and nowhere else.
 */

import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

import { normalizeItem, STATES } from './item.mjs'
import { repoFacts } from './repo.mjs'
import { findProposal } from './scan.mjs'
import { assessEvidence, assertAcceptanceEvidence, assertPolicyBinding, captureEvidence, readAcceptancePolicy } from './acceptance.mjs'

/** the directory that marks a workspace root */
export const SWARM_DIR = '.agents'

/** the directory the queue items live in, under the workspace root */
export const REVIEWS_DIR = '.agents/reviews'

/** how many parents above the starting directory the walk-up may look */
export const MAX_PARENTS = 5

/** the shape an id may take: the base name of the item's own file */
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const COMMIT_PATTERN = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i

function statIfPresent(file) {
  try {
    return fs.lstatSync(file)
  } catch (error) {
    if (error?.code === 'ENOENT') return undefined
    throw error
  }
}

function checkedEntry(file, directory) {
  const stat = statIfPresent(file)
  if (stat && (stat.isSymbolicLink() || !(directory ? stat.isDirectory() : stat.isFile()))) {
    throw new Error(`swarm_review refuses a link or unexpected file type at ${file}`)
  }
  return stat
}

function checkedQueueDir(root, create = false) {
  const agents = path.join(root, SWARM_DIR)
  if (!checkedEntry(agents, true)) return undefined
  const dir = path.join(root, REVIEWS_DIR)
  if (checkedEntry(dir, true)) return dir
  if (!create) return undefined
  fs.mkdirSync(dir)
  checkedEntry(dir, true)
  return dir
}

/** Recordings never walk up or let a tool argument move the Host workspace. */
export function resolveReviewWriteRoot(explicit, sessionRoot, create = false) {
  if (typeof sessionRoot !== 'string' || !path.isAbsolute(sessionRoot)) {
    throw new Error('swarm_review record requires a local session workspace from the Host')
  }
  const root = fs.realpathSync.native(sessionRoot)
  if (typeof explicit === 'string' && explicit.trim() !== '') {
    const requested = path.resolve(explicit.trim())
    if (path.relative(path.resolve(sessionRoot), requested) !== '' && path.relative(root, requested) !== '') {
      throw new Error('swarm_review record root must be the current session workspace')
    }
  }
  if (!checkedEntry(path.join(root, SWARM_DIR), true)) {
    if (create) {
      fs.mkdirSync(path.join(root, SWARM_DIR))
      return root
    }
    throw new Error(`swarm_review refuses the workspace ${root}: it holds no ${SWARM_DIR}/ directory`)
  }
  return root
}

/**
 * Does a directory hold a `.agents/` directory?
 *
 * @param {string} dir - the directory to look at.
 * @returns {boolean} whether it holds one.
 */
export function hasSwarm(dir) {
  try {
    return fs.statSync(path.join(dir, SWARM_DIR)).isDirectory()
  } catch {
    return false
  }
}

/**
 * Resolve the workspace root the queue lives in.
 *
 * A root the caller names must hold `.agents/`; without one the walk goes up
 * from the session's working directory. A root that holds no `.agents/` is
 * refused, and the refusal names every directory that was tried.
 *
 * @param {string} [explicit] - the root the caller named.
 * @param {string} [sessionRoot] - the session's working directory.
 * @returns {{root: string, tried: string[]}} the root, and the directories tried.
 */
export function resolveReviewRoot(explicit, sessionRoot) {
  const tried = []
  if (typeof explicit === 'string' && explicit.trim() !== '') {
    const resolved = path.resolve(explicit.trim())
    tried.push(resolved)
    if (!hasSwarm(resolved)) {
      throw new Error(`swarm_review refuses the root ${resolved}: it holds no ${SWARM_DIR}/ directory (tried: ${tried.join(', ')})`)
    }
    return { root: resolved, tried }
  }
  const start = typeof sessionRoot === 'string' && sessionRoot.trim() !== '' ? path.resolve(sessionRoot.trim()) : process.cwd()
  let dir = start
  for (let depth = 0; depth <= MAX_PARENTS; depth += 1) {
    tried.push(dir)
    if (hasSwarm(dir)) return { root: dir, tried }
    const parent = path.dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  throw new Error(`swarm_review needs a workspace root that holds a ${SWARM_DIR}/ directory; none of ${tried.join(', ')} holds one`)
}

/**
 * The path an id may write to.
 *
 * An id is the base name of the item's own file. An id that carries a
 * separator, or one that would land outside the queue's directory, is
 * refused before anything is written.
 *
 * @param {string} root - the workspace root.
 * @param {string} id - the item's id.
 * @returns {string} the absolute path of the item's file.
 */
export function itemPath(root, id) {
  const name = typeof id === 'string' ? id.trim() : ''
  if (name === '') {
    throw new Error('swarm_review refuses an empty id')
  }
  if (!ID_PATTERN.test(name)) {
    throw new Error(`swarm_review refuses the id ${JSON.stringify(id)}: an id is letters, digits, dots, dashes and underscores`)
  }
  const dir = path.resolve(root, REVIEWS_DIR)
  const file = path.resolve(dir, `${name}.json`)
  if (path.dirname(file) !== dir) {
    throw new Error(`swarm_review refuses the id ${JSON.stringify(id)}: it would land outside ${REVIEWS_DIR}`)
  }
  return file
}

/**
 * Read one item file.
 *
 * @param {string} file - the item's file.
 * @param {string} id - the item's id.
 * @returns {object} the item.
 */
function readItemFile(file, id) {
  let parsed = null
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    throw new Error(`swarm_review cannot read ${file}: ${error?.message ?? String(error)}`)
  }
  return normalizeItem(parsed, id)
}

/**
 * Read one item, or null when the queue holds no item with that id.
 *
 * @param {string} root - the workspace root.
 * @param {string} id - the item's id.
 * @returns {object | null} the item, or null.
 */
export function readItem(root, id) {
  const file = itemPath(root, id)
  if (!checkedQueueDir(root) || !checkedEntry(file, false)) return null
  const item = readItemFile(file, path.basename(file, '.json'))
  if (item.state === 'accepted') {
    try {
      assertAcceptanceEvidence(root, item.id, item.subject.head, item.roleEvidence)
    } catch (error) {
      return { ...item, state: 'stale', acceptanceReason: error.message }
    }
  }
  if (['in-review', 'changes-requested'].includes(item.state) && item.subject.head) {
    const policy = readAcceptancePolicy(root, item.id)
    if (policy?.requirements) {
      const assessment = assessEvidence(policy, item.subject.head, item.roleEvidence)
      const details = [...assessment.failed, ...assessment.pending]
      if (assessment.findings) details.unshift('open Reviewer findings')
      return { ...item, state: reviewState(assessment), acceptanceReason: [assessment.status, ...details].join('; ') }
    }
  }
  return item
}

// Readiness is not authorization. Only an explicit Coordinator acceptance
// may advance an item beyond review, even when every check passes.
function reviewState(assessment) {
  return assessment.status === 'changes-requested' ? 'changes-requested' : 'in-review'
}

/**
 * Every item in the queue, ordered by id.
 *
 * @param {string} root - the workspace root.
 * @returns {{items: object[], ids: string[], errors: string[]}} the readable items, occupied ids, and diagnostics.
 */
export function listItems(root) {
  const result = { items: [], ids: [], errors: [] }
  const dir = checkedQueueDir(root)
  if (!dir) return result
  for (const name of fs.readdirSync(dir).filter((entry) => entry.endsWith('.json')).sort()) {
    const id = name.slice(0, -'.json'.length)
    result.ids.push(id)
    try {
      const item = readItem(root, id)
      if (item) result.items.push(item)
    } catch (error) {
      result.errors.push(`${name}: ${error.message}`)
    }
  }
  return result
}

/**
 * Write one item into the queue.
 *
 * Every other file in the workspace is left untouched: the store creates the
 * queue's own directory and writes one file.
 *
 * @param {string} root - the workspace root.
 * @param {object} item - the item to write.
 * @returns {string} the file it wrote.
 */
export function writeItem(root, item) {
  const file = itemPath(root, item.id)
  const dir = checkedQueueDir(root, true)
  if (!dir) throw new Error(`swarm_review cannot write without ${SWARM_DIR}/ in ${root}`)
  checkedEntry(file, false)
  const temporary = path.join(dir, `.review-${randomUUID()}.tmp`)
  const fd = fs.openSync(temporary, 'wx', 0o600)
  try {
    try {
      fs.writeFileSync(fd, `${JSON.stringify(item, null, 2)}\n`, 'utf8')
      fs.fsyncSync(fd)
    } finally {
      fs.closeSync(fd)
    }
    checkedQueueDir(root)
    checkedEntry(file, false)
    fs.renameSync(temporary, file)
  } catch (error) {
    fs.rmSync(temporary, { force: true })
    throw error
  }
  return file
}

/**
 * The per-state counts, with every state present so the counts have a
 * denominator.
 *
 * @param {object[]} items - the items in the queue.
 * @returns {object} the count per state.
 */
export function countByState(items) {
  const counts = {}
  for (const state of STATES) counts[state] = 0
  for (const item of items) counts[item.state] = (counts[item.state] ?? 0) + 1
  return counts
}

/**
 * The time an item was written, in the local offset the contract shows.
 *
 * @returns {string} the timestamp.
 */
function timestamp() {
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  const offset = -now.getTimezoneOffset()
  const sign = offset >= 0 ? '+' : '-'
  const absolute = Math.abs(offset)
  const hours = String(Math.floor(absolute / 60)).padStart(2, '0')
  const minutes = String(absolute % 60).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}${sign}${hours}:${minutes}`
}

/**
 * Is a path a directory?
 *
 * @param {string} dir - the path to look at.
 * @returns {boolean} whether it is a directory.
 */
function isDirectory(dir) {
  try {
    return fs.statSync(dir).isDirectory()
  } catch {
    return false
  }
}

/**
 * The subject of the item, with the repository facts filled in.
 *
 * The caller's facts win. The facts that are missing are kept from the item
 * already in the queue, and the ones that are missing there are read from the
 * repository: the directory the work happened in, the branch it is on, and
 * the branch it is based on. A directory that holds no repository yields no
 * facts, and the subject is then what the caller gave.
 *
 * @param {string} root - the workspace root.
 * @param {object} subject - the subject the caller or the queue chose.
 * @param {object | null} existing - the item already in the queue.
 * @returns {object} the subject, with the facts filled in.
 */
function subjectWithFacts(root, subject, existing) {
  const given = subject !== null && typeof subject === 'object' ? subject : {}
  const old = existing !== null && typeof existing === 'object' && existing.subject !== null && typeof existing.subject === 'object'
    ? existing.subject
    : {}
  // The first of the two values that is a string and is not empty.
  const pick = (key) => {
    const fromCaller = typeof given[key] === 'string' ? given[key] : ''
    if (fromCaller !== '') return fromCaller
    const fromQueue = typeof old[key] === 'string' ? old[key] : ''
    return fromQueue
  };
  const base = {
    kind: given.kind ?? old.kind ?? 'requirement-set',
    path: pick('path'),
    repo: pick('repo'),
    branch: pick('branch'),
    upstream: pick('upstream'),
    base: given.base ?? old.base ?? null,
    head: given.head ?? old.head ?? null,
  }
  if (base.repo !== '' && base.branch !== '' && base.upstream !== '') return base
  const dir = base.repo !== '' && isDirectory(base.repo) ? base.repo : root
  const revision = base.head ?? ''
  const facts = repoFacts(dir, typeof revision === 'string' ? revision : '')
  return {
    ...base,
    repo: base.repo !== '' ? base.repo : facts.repo,
    branch: base.branch !== '' ? base.branch : facts.branch,
    upstream: base.upstream !== '' ? base.upstream : facts.upstream,
  }
}

/**
 * Record a review into one item.
 *
 * The claims, the findings and the state are the caller's. The title, the
 * subject and the provenance are kept from the item already in the queue, or
 * taken from the proposal the workspace's own artefacts make, when the item
 * is new. The repository facts the subject is missing are read from the
 * repository the work happened in.
 *
 * @param {string} root - the workspace root.
 * @param {object} request - the recording the caller made.
 * @returns {{item: object, file: string}} the item as written, and its file.
 */
export function recordReview(root, request, actor) {
  const { id, state, claims, findings, title, subject, session } = request ?? {}
  const existing = readItem(root, id)
  const proposal = existing === null ? findProposal(root, id) : null
  const requirementSet = existing?.provenance?.requirementSet ?? proposal?.requirementSet ?? ''
  const report = existing?.provenance?.report ?? proposal?.report ?? ''
  const chosen = subject ?? existing?.subject ?? {
    kind: requirementSet === '' ? 'reviewer-report' : 'requirement-set',
    path: requirementSet === '' ? report : requirementSet,
  }
  const suppliedHead = subject?.head
  if (suppliedHead != null && (typeof suppliedHead !== 'string' || !COMMIT_PATTERN.test(suppliedHead))) {
    throw new Error('swarm_review record requires a full candidate commit SHA in subject.head')
  }
  const head = typeof suppliedHead === 'string' ? suppliedHead.toLowerCase() : undefined
  const oldHead = existing?.subject?.head?.toLowerCase()
  const sameRevision = head !== undefined && head === oldHead
  if (actor?.bound && !sameRevision) {
    throw new Error('swarm_review specialist evidence requires a queue item opened at its assigned SHA')
  }
  if (state === 'accepted' && (!sameRevision || !['in-review', 'accepted'].includes(existing.state))) {
    if (sameRevision && existing.acceptanceReason) throw new Error(`swarm_review cannot accept: ${existing.acceptanceReason}`)
    throw new Error('swarm_review acceptance requires the exact full SHA of the candidate already in review')
  }
  if (state === 'accepted' && (claims !== undefined || findings !== undefined
    || existing.claims.some(({ verdict }) => verdict === 'not-met' || verdict === 'not-demonstrated')
    || existing.findings.some(({ open, severity }) => open && severity !== 'non-blocking'))) {
    if (existing.acceptanceReason) throw new Error(`swarm_review cannot accept: ${existing.acceptanceReason}`)
    throw new Error('swarm_review acceptance cannot change evidence or accept unresolved criteria or findings')
  }
  if (head === undefined && (claims?.length || findings?.length)) {
    throw new Error('swarm_review recording evidence requires the full candidate commit SHA in subject.head')
  }
  const keepEvidence = head === undefined || sameRevision
  const roleEvidence = keepEvidence ? { ...existing?.roleEvidence } : {}
  if (state === 'accepted') assertAcceptanceEvidence(root, existing.id, head, roleEvidence)
  let nextState = state
  if (actor?.role === 'reviewer' && head !== undefined && (claims !== undefined || findings !== undefined)) {
    const policy = readAcceptancePolicy(root, typeof id === 'string' ? id.trim() : id)
    if (actor.bound && !policy) throw new Error('swarm_review specialist evidence requires an acceptance policy for its item')
    assertPolicyBinding(policy, actor.policyDigest)
    if (policy) {
      const previous = roleEvidence.reviewer?.policy === policy.digest ? roleEvidence.reviewer : undefined
      roleEvidence.reviewer = captureEvidence(policy, 'reviewer', actor.id, head,
        claims ?? previous?.claims ?? [], findings ?? previous?.findings ?? [])
      if (policy.requirements && actor.bound) nextState = reviewState(assessEvidence(policy, head, roleEvidence))
    }
  }
  const merged = {
    title: title ?? existing?.title ?? proposal?.title ?? id,
    subject: state === 'accepted' || actor?.bound ? existing.subject : subjectWithFacts(root, head === undefined ? chosen : { ...chosen, head }, existing),
    state: nextState,
    claims: claims ?? (keepEvidence ? existing?.claims : undefined) ?? [],
    findings: findings ?? (keepEvidence ? existing?.findings : undefined) ?? [],
    roleEvidence,
    provenance: {
      requirementSet,
      report,
      session: actor?.bound ? actor.id : (session ?? existing?.provenance?.session ?? ''),
      updatedAt: timestamp(),
    },
  }
  const item = normalizeItem(merged, typeof id === 'string' ? id.trim() : id)
  const file = writeItem(root, item)
  return { item, file }
}

/** Establish the policy before publishing a new candidate item. Never overwrite an existing policy. */
export function openReview(root, { id, subject, title, criteria }, actor) {
  if (actor?.role !== 'coordinator' || actor.bound) throw new Error('Only the Coordinator may open a review')
  if (typeof id !== 'string' || !ID_PATTERN.test(id) || !COMMIT_PATTERN.test(subject?.head ?? '')) {
    throw new Error('Opening a review requires a valid item ID and full candidate SHA')
  }
  if (readItem(root, id)) throw new Error(`Review ${id} already exists; use a new item ID for a new policy`)
  if (!Array.isArray(criteria) || !criteria.length || criteria.some(c => typeof c?.description !== 'string' || !c.description.trim())) {
    throw new Error('Opening a review requires criteria with observable descriptions')
  }
  const directory = path.join(root, SWARM_DIR, 'requirements')
  if (!checkedEntry(directory, true)) fs.mkdirSync(directory)
  const file = path.join(directory, `${id}.acceptance.json`)
  const schema = criteria.some(c => c.checks !== undefined) ? 'swarm.acceptance/2' : 'swarm.acceptance/1'
  fs.writeFileSync(file, JSON.stringify({ schema, criteria }, null, 2) + '\n', { flag: 'wx' })
  try {
    readAcceptancePolicy(root, id)
    return recordReview(root, { id, subject, title, state: 'in-review' }, actor)
  } catch (error) {
    fs.unlinkSync(file)
    throw error
  }
}

/** A Tester submits evidence without overwriting the Reviewer's claims or findings. */
export function recordTestEvidence(root, { id, subject, claims }, actor) {
  if (actor?.role !== 'tester' || !actor.id) throw new Error('swarm_review attest requires a Swarm Tester')
  const existing = readItem(root, id)
  const head = typeof subject?.head === 'string' && COMMIT_PATTERN.test(subject.head) ? subject.head.toLowerCase() : undefined
  if (!head || existing?.subject.head?.toLowerCase() !== head) {
    throw new Error('swarm_review attest requires the exact full SHA of an existing candidate item')
  }
  if (!Array.isArray(claims) || claims.length === 0) throw new Error('swarm_review attest requires Tester claims')
  const policy = readAcceptancePolicy(root, existing.id)
  if (!policy) throw new Error(`swarm_review attest requires .agents/requirements/${existing.id}.acceptance.json`)
  assertPolicyBinding(policy, actor.policyDigest)
  const roleEvidence = { ...existing.roleEvidence, tester: captureEvidence(policy, 'tester', actor.id, head, claims) }
  const item = normalizeItem({
    ...existing,
    state: policy.requirements ? reviewState(assessEvidence(policy, head, roleEvidence))
      : existing.state === 'accepted' ? 'in-review' : existing.state,
    roleEvidence,
    provenance: { ...existing.provenance, updatedAt: timestamp() },
  }, existing.id)
  return { item, file: writeItem(root, item) }
}
