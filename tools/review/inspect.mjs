import { realpath } from 'node:fs/promises'
import { getSpecialistAssignment, git, readCheckoutHead } from '../../specialist-dispatch.js'
import { readItem } from './store.mjs'
import { readAcceptancePolicy } from './acceptance.mjs'

const actions = ['status', 'files', 'diff']
const pageSize = 12000

async function verify(binding, signal) {
  const { workspace, sha, queueRoot, reviewId, base, policyDigest } = binding
  if (await realpath(workspace) !== workspace || await readCheckoutHead(workspace, signal) !== sha) {
    throw new Error('Assigned checkout or candidate SHA changed; stop and notify the Coordinator.')
  }
  const item = readItem(queueRoot, reviewId)
  if (item?.subject.head?.toLowerCase() !== sha || item.subject.base !== base
    || readAcceptancePolicy(queueRoot, reviewId)?.digest !== policyDigest) {
    throw new Error('Review binding changed; request a fresh dispatch.')
  }
}

// Only object IDs from the dispatch are used. Never interpolate a caller path,
// revision, Git option or command. Disable drivers even for tracked attributes.
async function changes(binding, action, signal) {
  const { workspace, base, sha } = binding
  if (typeof base !== 'string' || base.length !== sha.length || !/^[a-f0-9]+$/i.test(base)) {
    throw new Error('No full base commit SHA bound. Ask the Coordinator for a review with subject.base.')
  }
  const commit = await git(workspace, ['rev-parse', '--verify', `${base}^{commit}`], signal)
  if (commit.trim() !== base.toLowerCase()) throw new Error('Review base must identify a commit directly.')
  return git(workspace, ['-c', 'core.quotePath=true', 'diff', '--no-ext-diff', '--no-textconv', '--no-color',
    '--ignore-submodules=none', '--no-renames', '--submodule=short', action === 'files' ? '--name-status' : '--patch',
    base, sha, '--'], signal)
}

export function inspectionTool(binding) {
  return {
    name: 'swarm_review_inspect',
    description: 'Read your bound checkout status (including untracked files), changed files or commit diff. No shell. Follow nextOffset until null. Dirty status, missing pages and binary markers are not evidence of reviewed content.',
    parameters: { type: 'object', additionalProperties: false, required: ['action'], properties: {
      action: { type: 'string', enum: actions }, offset: { type: 'integer', description: 'Start at 0; then use nextOffset.' },
    } },
    output: {
      schema: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' } } },
      render: (_args, { text }) => [{ type: 'text', text }],
    },
    async execute(args, { agent, signal }) {
      if (!binding?.reviewId || !['reviewer', 'tester'].includes(binding.role) || getSpecialistAssignment(agent) !== binding) {
        throw new Error('Inspection requires the original bound Reviewer or Tester.')
      }
      const { action, offset = 0 } = args
      if (!actions.includes(action) || !Number.isSafeInteger(offset) || offset < 0
        || Object.keys(args).some(key => key !== 'action' && key !== 'offset')) throw new Error('Invalid inspection arguments.')
      await verify(binding, signal)
      const { workspace, sha, base, reviewId, criteria } = binding
      const status = await git(workspace, ['status', '--porcelain=v1', '--untracked-files=all', '--ignore-submodules=none'], signal)
      const content = action === 'status' ? status : await changes(binding, action, signal)
      await verify(binding, signal)
      if (offset > content.length) throw new Error('Offset outside inspection result.')
      const end = Math.min(offset + pageSize, content.length)
      const metadata = { reviewId, workspace, sha, base: base ?? null, clean: !status, action, offset,
        nextOffset: end < content.length ? end : null, ...(action === 'status' ? { criteria } : {}) }
      return { text: `${JSON.stringify(metadata)}\n${content.slice(offset, end)}` }
    },
  }
}
