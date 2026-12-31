import { getSpecialistAssignment, git } from '../../specialist-dispatch.js'
import { verifyBinding, verifyCheckout } from './delivery.mjs'

const actions = ['status', 'files', 'diff']
// Keep whole diffs in fewer turns without returning unbounded tool output.
const pageSize = 32000

// Only object IDs from the dispatch are used. Never interpolate a caller path,
// revision, Git option or command. Disable drivers even for tracked attributes.
async function changes(binding, action, signal) {
  const { workspace, base, sha } = binding
  if (typeof base !== 'string' || base.length !== sha.length || !/^[a-f0-9]+$/i.test(base)) {
    throw new Error('No full base commit SHA bound. Ask the Coordinator for a review with component base.')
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
    description: 'Select componentId to read your bound checkout status (including untracked files), changed files or commit diff. No shell. Follow nextOffset until null. Dirty status, missing pages and binary markers are not evidence of reviewed content.',
    parameters: { type: 'object', additionalProperties: false, required: ['action'], properties: {
      componentId: { type: 'string' }, action: { type: 'string', enum: actions }, offset: { type: 'integer', description: 'Start at 0; then use nextOffset.' },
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
        || Object.keys(args).some(key => key !== 'action' && key !== 'offset' && key !== 'componentId')) throw new Error('Invalid inspection arguments.')
      const { reviewId, criteria, components, digest } = binding
      const entry = args.componentId === undefined && components.length === 1 ? components[0] : components.find(c => c.id === args.componentId)
      if (!entry) throw new Error('Select a bound componentId')
      const { workspace, sha, base } = entry
      verifyBinding(binding)
      await verifyCheckout(entry, signal, false)
      const status = await git(workspace, ['status', '--porcelain=v1', '--untracked-files=all', '--ignore-submodules=none'], signal)
      const content = action === 'status' ? status : await changes(entry, action, signal)
      await verifyCheckout(entry, signal, false)
      verifyBinding(binding)
      if (offset > content.length) throw new Error('Offset outside inspection result.')
      const end = Math.min(offset + pageSize, content.length)
      const metadata = { reviewId, digest, componentId: entry.id, workspace, sha, base: base ?? null, clean: !status, action, offset,
        nextOffset: end < content.length ? end : null, ...(action === 'status' ? { criteria } : {}) }
      return { text: `${JSON.stringify(metadata)}\n${content.slice(offset, end)}` }
    },
  }
}
