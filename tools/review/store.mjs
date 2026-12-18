/**
 * The queue store.
 *
 * The store owns the files: where the item files live, which ids may name
 * them, and what may be written into them. It reads and writes inside
 * `.agents/reviews/` and nowhere else.
 */

import fs from 'node:fs'
import path from 'node:path'

import { normalizeItem, STATES } from './item.mjs'
import { repoFacts } from './repo.mjs'
import { findProposal } from './scan.mjs'

/** the directory that marks a workspace root */
export const SWARM_DIR = '.agents'

/** the directory the queue items live in, under the workspace root */
export const REVIEWS_DIR = '.agents/reviews'

/** how many parents above the starting directory the walk-up may look */
export const MAX_PARENTS = 5

/** the shape an id may take: the base name of the item's own file */
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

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
  if (!fs.existsSync(file)) return null
  return readItemFile(file, path.basename(file, '.json'))
}

/**
 * Every item in the queue, ordered by id.
 *
 * @param {string} root - the workspace root.
 * @returns {object[]} the items.
 */
export function listItems(root) {
  const dir = path.resolve(root, REVIEWS_DIR)
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => readItemFile(path.join(dir, name), name.slice(0, -'.json'.length)))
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
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${JSON.stringify(item, null, 2)}\n`, 'utf8')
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
export function recordReview(root, request) {
  const { id, state, claims, findings, title, subject, session } = request ?? {}
  const existing = readItem(root, id)
  const proposal = existing === null ? findProposal(root, id) : null
  const requirementSet = existing?.provenance?.requirementSet ?? proposal?.requirementSet ?? ''
  const report = existing?.provenance?.report ?? proposal?.report ?? ''
  const chosen = subject ?? existing?.subject ?? {
    kind: requirementSet === '' ? 'reviewer-report' : 'requirement-set',
    path: requirementSet === '' ? report : requirementSet,
  }
  const merged = {
    title: title ?? existing?.title ?? proposal?.title ?? id,
    subject: subjectWithFacts(root, chosen, existing),
    state,
    claims: claims ?? existing?.claims ?? [],
    findings: findings ?? existing?.findings ?? [],
    provenance: {
      requirementSet,
      report,
      session: session ?? existing?.provenance?.session ?? '',
      updatedAt: timestamp(),
    },
  }
  const item = normalizeItem(merged, typeof id === 'string' ? id.trim() : id)
  const file = writeItem(root, item)
  return { item, file }
}
