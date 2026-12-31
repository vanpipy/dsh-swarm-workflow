import { realpath, mkdir, lstat, writeFile, readFile } from 'node:fs/promises'
import { join, isAbsolute } from 'node:path'
import { git, readCheckoutHead, assertCleanCheckout } from '../../specialist-dispatch.js'
import { readItem } from './store.mjs'
import { readAcceptancePolicy } from './acceptance.mjs'

export async function branch(root, signal) {
  return (await git(root, ['symbolic-ref', 'HEAD'], signal)).trim()
}

const gitRoot = async (cwd, flag, signal) => realpath((await git(cwd, ['rev-parse', '--path-format=absolute', flag], signal)).replace(/\r?\n$/, ''))

// Each component belongs to a local Git repository. Only registered worktrees
// of that repository may supply checkouts; callers cannot redirect inspection
// or bind a commit from an unrelated repository.
export async function validateComponents(root, subject, signal) {
  const rootCommon = await gitRoot(root, '--git-common-dir', signal)
  const commonByRepo = new Map()
  for (const { id, repo, base, head, scope } of subject.components) {
    if (!isAbsolute(repo)) throw new Error(`Component ${id} repo must be an absolute local Git repository`)
    let repoRoot
    try {
      repoRoot = await realpath(repo)
    } catch (cause) {
      throw new Error(`Component ${id} repo does not resolve to a local Git repository`, { cause })
    }
    if (!commonByRepo.has(repoRoot)) {
      if (await gitRoot(repoRoot, '--show-toplevel', signal) !== repoRoot) {
        throw new Error(`Component ${id} repo must be a Git worktree root`)
      }
      commonByRepo.set(repoRoot, await gitRoot(repoRoot, '--git-common-dir', signal))
    }
    for (const sha of [base, head]) {
      if ((await git(repoRoot, ['rev-parse', '--verify', `${sha}^{commit}`], signal)).trim() !== sha) throw new Error('Expected a direct commit')
    }
    await git(repoRoot, ['merge-base', '--is-ancestor', base, head], signal)
    const names = await git(repoRoot, ['diff', '--no-ext-diff', '--no-textconv', '--no-renames', '--ignore-submodules=none', '--name-only', '-z', base, head, '--'], signal)
    for (const name of names.split('\0').filter(Boolean)) {
      if (!scope.some(p => p === name || (p.endsWith('/') && name.startsWith(p)))) throw new Error(`Change outside ${id} scope: ${name}`)
    }
  }
  return rootCommon
}

export async function bindCheckouts(root, subject, workspace, sha, signal) {
  if (!subject.components.some(c => c.head === sha)) throw new Error('Workspace HEAD is not a package component')
  return resolveCheckouts(root, subject, signal, workspace, sha)
}

// Before composition there is no preferred dispatch checkout. Each source
// must resolve uniquely, just as it must when dispatching on combined.
export async function resolveCheckouts(root, subject, signal, workspace, sha) {
  await validateComponents(root, subject, signal)
  const bound = []
  for (const { id, repo, head, base } of subject.components) {
    const repoRoot = await realpath(repo)
    const common = await gitRoot(repoRoot, '--git-common-dir', signal)
    const records = (await git(repoRoot, ['worktree', 'list', '--porcelain', '-z'], signal)).split('\0\0')
    const paths = records.map(row => row.split('\0')).filter(fields => fields.includes(`HEAD ${head}`))
      .map(fields => fields[0].slice('worktree '.length))
    const matches = []
    for (const path of paths) {
      const resolved = await realpath(path)
      if (resolved !== repoRoot || resolved === workspace) matches.push(resolved)
    }
    if (head !== sha && matches.length !== 1) throw new Error(`Need one registered clean checkout for ${id} at ${head}`)
    const location = head === sha ? workspace : matches[0]
    if (!matches.includes(location)) throw new Error(`Unregistered component checkout: ${id}`)
    const entry = { id, repo: repoRoot, workspace: location, sha: head, base, common }
    await verifyCheckout(entry, signal)
    bound.push(Object.freeze(entry))
  }
  return Object.freeze(bound)
}

export async function verifyCheckout(entry, signal, clean = true) {
  const { workspace, sha, common } = entry
  if (await realpath(workspace) !== workspace || await gitRoot(workspace, '--show-toplevel', signal) !== workspace
    || await gitRoot(workspace, '--git-common-dir', signal) !== common || await readCheckoutHead(workspace, signal) !== sha) {
    throw new Error(`Component ${entry.id} checkout or candidate SHA changed`)
  }
  if (clean) await assertCleanCheckout(workspace, signal, undefined, entry)
}

export function verifyBinding(binding) {
  const item = readItem(binding.queueRoot, binding.reviewId)
  if (!item || !['in-review', 'changes-requested'].includes(item.state) || item.subject.digest !== binding.digest
    || item.policyDigest !== binding.policyDigest) throw new Error('Review binding changed; request a fresh dispatch')
}

export async function deliver(ctx, parent, id, digest, signal) {
  const cwd = await ctx.workingDirectory.ensure(parent, signal)
  const root = await realpath(cwd)
  if (await gitRoot(root, '--show-toplevel', signal) !== root) throw new Error('Integrate from the Coordinator Git worktree root')
  const item = readItem(root, id)
  if (item?.state !== 'accepted' || item.subject.digest !== digest) throw new Error('Integration requires a currently accepted package digest')
  const policy = readAcceptancePolicy(root, id, item.subject)
  await validateComponents(root, item.subject, signal)
  const directory = join(root, '.agents', 'integrations')
  await mkdir(directory).catch(error => { if (error.code !== 'EEXIST') throw error })
  const stat = await lstat(directory)
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Integration receipt directory must be a real directory')
  const file = join(directory, `${item.id}-${digest}.json`)
  const prior = await lstat(file).catch(error => { if (error.code !== 'ENOENT') throw error })
  const { components, targetRef } = item.subject
  const target = targetRef ? components.find(c => c.id === 'combined') : components.length === 1 && await realpath(components[0].repo) === root ? components[0] : undefined
  const previousHead = await readCheckoutHead(root, signal)
  const head = target?.head ?? previousHead
  const status = target ? 'integrated' : 'manifest-only'
  if (targetRef && (await branch(root, signal) !== targetRef || ![target.base, head].includes(previousHead))) throw new Error('Composition target drift')
  const receipt = { id, digest, previousHead: targetRef ? target.base : previousHead, head, status, policyDigest: policy.digest }
  if (prior) {
    if (!prior.isFile() || prior.isSymbolicLink()) throw new Error('Invalid receipt path')
    const saved = JSON.parse(await readFile(file, 'utf8'))
    if (saved.item?.approval?.digest !== item.approval.digest || saved.receipt?.head !== previousHead
      || saved.receipt.digest !== digest || saved.receipt.status !== status || previousHead !== head) throw new Error('Receipt or checkout drift')
    return saved.receipt
  }
  if (target) {
    if (await git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=no'], signal)) throw new Error('Integration requires a clean tracked index and worktree')
    await git(root, ['merge-base', '--is-ancestor', previousHead, head], signal)
  }
  if (ctx.workingDirectory.get(parent.session) !== cwd || await readCheckoutHead(root, signal) !== previousHead
    || JSON.stringify(readItem(root, id)) !== JSON.stringify(item)) throw new Error('Review or checkout changed during integration')
  if (targetRef && await branch(root, signal) !== targetRef) throw new Error('Composition target drift')
  if (target && previousHead !== head) await git(root, ['merge', '--ff-only', '--no-overwrite-ignore', head], signal)
  if (await readCheckoutHead(root, signal) !== head || (targetRef && await branch(root, signal) !== targetRef)) throw new Error('Unexpected integration HEAD')
  try {
    await writeFile(file, JSON.stringify({ receipt, item, policy, session: parent.id, integratedAt: new Date().toISOString() }, null, 2) + '\n', { flag: 'wx' })
  } catch (cause) {
    throw new Error(`HEAD is ${head}, but receipt write failed: ${cause.message}`, { cause })
  }
  return receipt
}
