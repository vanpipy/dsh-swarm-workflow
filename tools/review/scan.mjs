/**
 * The scan.
 *
 * The scan reads the workspace's own artefacts: the requirement sets a lane
 * worked from, and the reviewer reports it wrote. It proposes the items that
 * have no queue item yet.
 *
 * It writes nothing, ever: it holds no write call at all.
 */

import fs from 'node:fs'
import path from 'node:path'

/** the directory the requirement sets live in, under the workspace root */
export const REQUIREMENTS_DIR = '.agents/requirements'

/** the directory the lane reports live in, under the workspace root */
export const REPORTS_DIR = '.agents/reports'

/**
 * A directory of the workspace, as an absolute path.
 *
 * @param {string} root - the workspace root.
 * @param {string} relative - the directory, relative to the root.
 * @returns {string} the absolute path.
 */
function absolute(root, relative) {
  return path.join(root, ...relative.split('/'))
}

/**
 * The id a source file proposes.
 *
 * A requirement set named `<work>-review.md` and the reviewer report named
 * `<work>-review-reviewer.md` are one piece of work, and one queue item; the
 * suffix that names the kind of file is not part of the work's name.
 *
 * @param {string} base - the file's base name, without its extension.
 * @returns {string} the id the file proposes.
 */
export function deriveId(base) {
  let id = typeof base === 'string' ? base : ''
  if (id.endsWith('-reviewer')) id = id.slice(0, -'-reviewer'.length)
  if (id.endsWith('-review')) id = id.slice(0, -'-review'.length)
  return id
}

/**
 * The first heading of a markdown file, cut at the dash that starts its
 * subtitle.
 *
 * @param {string} file - the file to read.
 * @returns {string} the heading, or the empty string when there is none.
 */
function firstHeading(file) {
  let text = ''
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    return ''
  }
  const match = text.match(/^#\s+(.+)$/m)
  if (match === null) return ''
  const heading = match[1].trim()
  const dash = heading.indexOf('—')
  return (dash === -1 ? heading : heading.slice(0, dash)).trim()
}

/**
 * The requirement sets the workspace holds.
 *
 * @param {string} root - the workspace root.
 * @returns {object[]} the requirement sets, with the id each one proposes.
 */
export function scanRequirementSets(root) {
  const dir = absolute(root, REQUIREMENTS_DIR)
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .sort()
    .map((name) => ({
      id: deriveId(name.slice(0, -'.md'.length)),
      path: `${REQUIREMENTS_DIR}/${name}`,
      file: path.join(dir, name),
      title: firstHeading(path.join(dir, name)),
    }))
}

/**
 * The reviewer reports the workspace holds.
 *
 * A report is a reviewer report when its name says so, or when it reviews a
 * requirement set the workspace holds. The other reports are lane reports,
 * and a queue item is not proposed for them.
 *
 * @param {string} root - the workspace root.
 * @param {string[]} requirementIds - the ids the requirement sets propose.
 * @returns {object[]} the reviewer reports, with the id each one proposes.
 */
export function scanReviewerReports(root, requirementIds = []) {
  const dir = absolute(root, REPORTS_DIR)
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.md'))
    .sort()
    .map((name) => {
      const base = name.slice(0, -'.md'.length)
      const id = deriveId(base)
      const says = base.endsWith('-review') || base.endsWith('-reviewer')
      return {
        id,
        path: `${REPORTS_DIR}/${name}`,
        file: path.join(dir, name),
        title: firstHeading(path.join(dir, name)),
        isReviewerReport: says || requirementIds.includes(id),
      }
    })
    .filter((report) => report.isReviewerReport)
}

/**
 * The items the workspace's artefacts propose.
 *
 * A requirement set and the reviewer report that reviews it are one item:
 * the set says what the review is about, the report says what the reviewer
 * found. An item that already has a queue item is not proposed again.
 *
 * @param {string} root - the workspace root.
 * @param {string[]} [queuedIds] - the ids the queue already holds.
 * @returns {object[]} the proposals, ordered by id.
 */
export function scanProposals(root, queuedIds = []) {
  const queued = new Set(Array.isArray(queuedIds) ? queuedIds : [])
  const requirementSets = scanRequirementSets(root)
  const requirementIds = requirementSets.map((set) => set.id)
  const reports = scanReviewerReports(root, requirementIds)
  const proposals = new Map()
  for (const set of requirementSets) {
    proposals.set(set.id, {
      id: set.id,
      title: set.title,
      requirementSet: set.path,
      report: '',
      sources: [set.path],
    })
  }
  for (const report of reports) {
    const proposal = proposals.get(report.id)
    if (proposal === undefined) {
      proposals.set(report.id, {
        id: report.id,
        title: report.title,
        requirementSet: '',
        report: report.path,
        sources: [report.path],
      })
      continue
    }
    if (proposal.report === '') {
      proposal.report = report.path
      proposal.sources.push(report.path)
    }
    if (proposal.title === '') proposal.title = report.title
  }
  return [...proposals.values()]
    .filter((proposal) => !queued.has(proposal.id))
    .sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0))
}

/**
 * The proposal a single id names, whether or not the queue holds it yet.
 *
 * @param {string} root - the workspace root.
 * @param {string} id - the item's id.
 * @returns {object | null} the proposal, or null when nothing proposes it.
 */
export function findProposal(root, id) {
  const wanted = typeof id === 'string' ? id.trim() : ''
  if (wanted === '') return null
  return scanProposals(root, []).find((proposal) => proposal.id === wanted) ?? null
}
