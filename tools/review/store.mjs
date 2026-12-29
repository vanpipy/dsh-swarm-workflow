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

import { normalizeFinding, normalizeItem, normalizeSubject, SCHEMA, STATES } from './item.mjs'
import { ACCEPTANCE_SCHEMA, packageDigest } from './package.mjs'
import { assessEvidence, approvalDigest, compilePolicy, currentEvidence, digestOf, captureEvidence, readAcceptancePolicy } from './acceptance.mjs'

/** the directory that marks a workspace root */
export const SWARM_DIR = '.agents'

/** the directory the queue items live in, under the workspace root */
export const REVIEWS_DIR = '.agents/reviews'

/** how many parents above the starting directory the walk-up may look */
export const MAX_PARENTS = 5

/** the shape an id may take: the base name of the item's own file */
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/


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
  const policy = readAcceptancePolicy(root, id, item.subject)
  if (!policy || policy.digest !== item.policyDigest) return { ...item, state: 'stale', acceptanceReason: 'Policy changed or missing' }
  const assessment = assessEvidence(policy, item)
  if (item.state === 'accepted') {
    if (assessment.status !== 'ready-for-acceptance' || !item.approval?.session || item.approval.digest !== approvalDigest(item)) {
      return { ...item, state: 'stale', acceptanceReason: 'Acceptance evidence changed' }
    }
    return item
  }
  const details = [...assessment.failed, ...assessment.pending]
  if (assessment.findings) details.unshift('open Reviewer findings')
  return { ...item, state: reviewState(assessment), acceptanceReason: [assessment.status, ...details].join('; ') }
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

function publish(root, raw, actor) {
  const item = normalizeItem({ ...raw, provenance: { session: actor.id, updatedAt: timestamp() } }, raw.id)
  const file = writeItem(root, item)
  return { item: readItem(root, item.id), file }
}

// Reuse only passing checks whose complete inputs are unchanged. A new
// revision always revokes approval; old assignments cannot append to it.
// Only opening a review accepts blank optional strings. Stored subjects stay strict.
function optionalText(value) {
  return typeof value === 'string' && !value.trim() ? undefined : value
}

export function normalizeOpenInputs({ subject: input, previousDigest, title }) {
  const digest = optionalText(input?.digest) ?? packageDigest(input)
  const subject = normalizeSubject({ ...input, digest })
  const previous = optionalText(previousDigest)
  if (subject.revision === 1 && previous !== undefined) throw new Error('Omit previousDigest for revision 1')
  if (subject.revision > 1 && !previous) throw new Error('Supply the exact previousDigest for a revision update')
  return { subject, previousDigest: previous, title: optionalText(title) }
}

export function openReview(root, request, actor) {
  if (actor?.role !== 'coordinator' || actor.bound || !actor.id) throw new Error('Only the Coordinator may open a review')
  const { id, criteria } = request
  if (typeof id !== 'string' || !ID_PATTERN.test(id)) throw new Error('Invalid review ID')
  const { subject, previousDigest, title } = normalizeOpenInputs(request)
  const source = { schema: ACCEPTANCE_SCHEMA, criteria }
  const policy = compilePolicy(source, subject)
  const bytes = JSON.stringify(source, null, 2) + '\n'
  policy.digest = digestOf(bytes)
  const old = readItem(root, id)
  const item = { schema: SCHEMA, id, subject, title: title ?? old?.title, state: 'in-review',
    policyDigest: policy.digest, evidence: [], findings: [] }
  if (old) {
    if (old.subject.targetRef !== subject.targetRef) throw new Error('Delivery mode or target changed; use a new review ID')
    if (old.state === 'stale' || previousDigest !== old.subject.digest || subject.revision !== old.subject.revision + 1
      || old.policyDigest !== policy.digest) throw new Error('Revision requires previousDigest, next revision and unchanged policy; use a new ID for new policy')
    const unchanged = new Set(subject.components.filter(component => old.subject.components.some(previous =>
      JSON.stringify(previous) === JSON.stringify(component))).map(c => c.id))
    item.evidence = old.evidence.filter(e => e?.verdict === 'met' && currentEvidence(policy, subject, e)
      && e.bindings.every(b => unchanged.has(b.componentId)) && old.evidence.filter(other => other.checkId === e.checkId).length === 1)
    item.findings = old.findings
    const history = path.join(root, SWARM_DIR, 'review-history')
    if (!checkedEntry(history, true)) fs.mkdirSync(history)
    const archive = path.join(history, `${id}-${old.subject.digest}.json`)
    const snapshot = JSON.stringify(old, null, 2) + '\n'
    if (!checkedEntry(archive, false)) fs.writeFileSync(archive, snapshot, { flag: 'wx' })
    else if (fs.readFileSync(archive, 'utf8') !== snapshot) throw new Error('Conflicting revision archive')
    return publish(root, item, actor)
  }
  if (subject.revision !== 1 || previousDigest !== undefined) throw new Error('New review must start at revision 1')
  const directory = path.join(root, SWARM_DIR, 'requirements')
  if (!checkedEntry(directory, true)) fs.mkdirSync(directory)
  const file = path.join(directory, `${id}.acceptance.json`)
  fs.writeFileSync(file, bytes, { flag: 'wx' })
  try {
    return publish(root, item, actor)
  } catch (error) {
    if (!fs.existsSync(itemPath(root, id))) fs.unlinkSync(file)
    throw error
  }
}

function submit(root, request, actor, role) {
  const item = readItem(root, request.id)
  if (!item || item.state === 'stale' || request.digest !== item.subject.digest) throw new Error('Missing or stale package digest')
  if (request.state === 'accepted') {
    if (role !== 'reviewer' || actor?.role !== 'coordinator' || actor.bound || !actor.id || request.claims || request.findings) {
      throw new Error('Only Coordinator may accept; cannot change evidence')
    }
    if (item.state === 'accepted') return { item, file: itemPath(root, item.id) }
    if (item.acceptanceReason !== 'ready-for-acceptance') throw new Error(`swarm_review cannot accept: ${item.acceptanceReason}`)
    item.state = 'accepted'
    item.approval = { session: actor.id, digest: approvalDigest(item) }
    return publish(root, item, actor)
  }
  if (actor?.role !== role || !actor.bound || item.state === 'accepted') throw new Error('Expected bound specialist on open revision')
  const policy = readAcceptancePolicy(root, item.id, item.subject)
  const updates = captureEvidence(policy, actor, item.subject, request.claims)
  if (role === 'reviewer') {
    if (!Array.isArray(request.findings)) throw new Error('Reviewer must supply findings')
    // Missing findings are not resolutions. A reviewer must explicitly close
    // a prior finding by ID, including after a partial retry or revision.
    const updatesById = new Map()
    for (const raw of request.findings) {
      const finding = normalizeFinding(raw)
      if (updatesById.has(finding.id) || !finding.summary.trim()) throw new Error('Duplicate or empty finding')
      const prior = item.findings.find(f => f.id === finding.id)
      if (prior && prior.severity !== finding.severity) throw new Error('Cannot change finding severity')
      updatesById.set(finding.id, finding)
    }
    item.findings = [...item.findings.filter(f => !updatesById.has(f.id)), ...updatesById.values()]
  } else if (request.findings !== undefined) throw new Error('Tester cannot submit findings')
  item.evidence = [...item.evidence.filter(e => !updates.some(update => update.checkId === e.checkId)), ...updates]
  item.state = reviewState(assessEvidence(policy, item))
  return publish(root, item, actor)
}

export function recordReview(root, request, actor) {
  return submit(root, request, actor, 'reviewer')
}

export function recordTestEvidence(root, request, actor) {
  return submit(root, request, actor, 'tester')
}
