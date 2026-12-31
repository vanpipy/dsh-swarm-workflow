import { mkdtemp, realpath } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { git, readCheckoutHead, assertCleanCheckout } from '../../specialist-dispatch.js'
import { packageDigest } from './package.mjs'
import { branch, resolveCheckouts, validateComponents } from './delivery.mjs'

// Compose before publication. Never touch the destination index or resolve conflicts here.
export async function compose(root, input, signal, publish) {
  const sources = [...input.components].sort((a, b) => a.id < b.id ? -1 : 1)
  const base = await readCheckoutHead(root, signal)
  const targetRef = await branch(root, signal)
  if (sources.length < 2 || sources.some(c => c.id === 'combined' || c.base !== base || c.head === base)
    || new Set(sources.map(c => c.head)).size !== sources.length) {
    throw new Error('Composition needs distinct changed heads based on current HEAD; combined is reserved')
  }
  await validateComponents(root, input, signal)
  for (const source of sources) {
    if (await realpath(source.repo) !== root) {
      throw new Error('Composition only supports sources in the Coordinator repository; use a manifest-only multi-repository package')
    }
  }
  await resolveCheckouts(root, input, signal)
  let head = sources[0].head
  for (const next of sources.slice(1)) {
    let tree
    try {
      tree = (await git(root, ['merge-tree', '--write-tree', head, next.head], signal)).trim()
    } catch (error) {
      if (error.cause?.code !== 1) throw error
      throw new Error(`Composition conflict adding ${next.id}: ${error.cause.stdout}`, { cause: error })
    }
    head = (await git(root, ['-c', 'user.name=Swarm', '-c', 'user.email=swarm@example.invalid',
      'commit-tree', tree, '-p', head, '-p', next.head, '-m', `Compose ${next.id} into reviewed candidate`], signal)).trim()
  }
  const combined = { id: 'combined', repo: root, base, head, scope: [...new Set(sources.flatMap(c => c.scope))] }
  const subject = { revision: input.revision, components: [...sources, combined], targetRef }
  subject.digest = packageDigest(subject)
  await validateComponents(root, subject, signal)
  const workspace = await realpath(await mkdtemp(join(dirname(root), 'swarm-combined-')))
  await git(root, ['worktree', 'add', '--detach', workspace, head], signal)
  try {
    await assertCleanCheckout(workspace, signal)
    if (await readCheckoutHead(root, signal) !== base || await branch(root, signal) !== targetRef
      || await readCheckoutHead(workspace, signal) !== head) throw new Error('Composition checkout drift')
    return { ...publish(subject), workspace }
  } catch (error) {
    // No force: preserve any concurrent edits.
    await git(root, ['worktree', 'remove', workspace]).catch(() => {})
    throw error
  }
}
