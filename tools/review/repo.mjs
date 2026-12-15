/**
 * The repository facts.
 *
 * A queue item says which work it covers, and that work lives in a
 * repository: a directory, a feature branch, and the upstream branch the
 * feature branch is based on. This module reads those three facts from git,
 * so an item can record them without the caller having to remember them.
 *
 * Every git call is bounded and every failure is absorbed: a directory that
 * is not a repository yields empty facts, and a missing git yields empty
 * facts. Reading the facts never fails a review.
 */

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

/** how long one git call may take before it is given up on */
export const GIT_TIMEOUT_MS = 4000

/**
 * Run one git command in a directory and return what it said.
 *
 * @param {string} dir - the directory to run it in.
 * @param {string[]} args - the arguments after `git -C dir`.
 * @returns {string} the output, trimmed; empty when the command failed.
 */
function git(dir, args) {
  try {
    const out = execFileSync('git', ['-C', dir, ...args], {
      encoding: 'utf8',
      timeout: GIT_TIMEOUT_MS,
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true,
    })
    return String(out).trim()
  } catch {
    return ''
  }
}

/**
 * The lines of a git command's output.
 *
 * @param {string} text - the output.
 * @returns {string[]} the lines, without their blanks.
 */
function lines(text) {
  return String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
}

/**
 * The branch name behind a remote branch name: `origin/main` is `main`.
 *
 * @param {string} name - the branch name, possibly qualified by a remote.
 * @param {string[]} remotes - the remotes the repository has.
 * @returns {string} the branch name without the remote.
 */
export function stripRemote(name, remotes) {
  const text = String(name || '').trim()
  for (const remote of remotes) {
    const prefix = remote + '/'
    if (text.startsWith(prefix)) return text.slice(prefix.length)
  }
  return text
}

/**
 * The remotes the repository has, and the default branch of its first one.
 *
 * @param {string} dir - the repository directory.
 * @returns {{remotes: string[], remote: string, defaultBranch: string}} the remotes.
 */
function remoteFacts(dir) {
  const remotes = lines(git(dir, ['remote']))
  const remote = remotes[0] || ''
  const head = remote === ''
    ? ''
    : git(dir, ['symbolic-ref', '--short', `refs/remotes/${remote}/HEAD`])
  return { remotes, remote, defaultBranch: head === '' ? '' : stripRemote(head, remotes) }
}

/**
 * The branch the work is on.
 *
 * When the caller names a revision, the branch that carries it is the one
 * the work is on; otherwise the branch that is checked out is.
 *
 * @param {string} dir - the repository directory.
 * @param {string} revision - the revision the work is at, when it is known.
 * @returns {string} the branch name; empty when there is none.
 */
function branchFacts(dir, revision) {
  const current = git(dir, ['rev-parse', '--abbrev-ref', 'HEAD'])
  const branch = current === 'HEAD' ? '' : current
  const rev = String(revision || '').trim()
  if (rev === '') return branch
  if (git(dir, ['rev-parse', '--verify', '--quiet', `${rev}^{commit}`]) === '') return branch
  const local = lines(git(dir, ['branch', '--contains', rev, '--format=%(refname:short)']))
  if (local.length === 0) return branch
  if (branch !== '' && local.includes(branch)) return branch
  return local[0]
}

/**
 * The branch the work is based on.
 *
 * The tracked upstream comes first when it is a branch of its own, then the
 * default branch of the remote (`main`), then the tracked upstream again, and
 * at last the remote branch that carries the revision.
 *
 * @param {string} dir - the repository directory.
 * @param {string} branch - the branch the work is on.
 * @param {string} revision - the revision the work is at, when it is known.
 * @param {string[]} remotes - the remotes the repository has.
 * @param {string} defaultBranch - the default branch of the first remote.
 * @returns {string} the upstream branch name; empty when there is none.
 */
function upstreamFacts(dir, branch, revision, remotes, defaultBranch) {
  const tracked = branch === ''
    ? ''
    : git(dir, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', `${branch}@{u}`])
  const trackedName = tracked === '' ? '' : stripRemote(tracked, remotes)
  if (trackedName !== '' && trackedName !== branch) return trackedName
  if (defaultBranch !== '' && defaultBranch !== branch) return defaultBranch
  if (trackedName !== '') return trackedName
  const rev = String(revision || '').trim()
  if (rev !== '') {
    const remote = lines(git(dir, ['branch', '-r', '--contains', rev, '--format=%(refname:short)']))
    if (remote.length > 0) return stripRemote(remote[0], remotes)
  }
  return ''
}

/**
 * The repository facts of a directory.
 *
 * @param {string} dir - the directory the work happened in.
 * @param {string} [revision] - the revision the work is at, when it is known.
 * @returns {{repo: string, branch: string, upstream: string}} the facts.
 */
export function repoFacts(dir, revision) {
  const facts = { repo: '', branch: '', upstream: '' }
  const start = typeof dir === 'string' ? dir.trim() : ''
  if (start === '') return facts
  let stat = null
  try {
    stat = fs.statSync(start)
  } catch {
    return facts
  }
  if (!stat.isDirectory()) return facts
  const top = git(start, ['rev-parse', '--show-toplevel'])
  if (top === '') return facts
  facts.repo = top.split('\\').join('/')
  const branch = branchFacts(start, revision)
  const { remotes, defaultBranch } = remoteFacts(start)
  facts.branch = branch
  facts.upstream = upstreamFacts(start, branch, revision, remotes, defaultBranch)
  return facts
}
