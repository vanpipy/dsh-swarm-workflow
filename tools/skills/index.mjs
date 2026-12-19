/**
 * The skills a session can load.
 *
 * The host loads a skill from two places: the plugin's own bundled skills and
 * the project's own skill roots. This module answers "what is there" and
 * loads nothing — it reads the files at call time and reports the names, the
 * descriptions, and the one relation that decides which of two skills that
 * share a name wins.
 *
 * The host's rules are the rules here, not an approximation of them:
 *
 * - A skill is a directory bundle `<root>/<name>/SKILL.md` or a flat file
 *   `<root>/<name>.md`, one level below a scanned root. Nested `SKILL.md`
 *   files are deliberately not discovered.
 * - The project's roots are scanned in rank order: `.dsh/skills` (100) before
 *   `.agents/skills` (200).
 * - A project entry outranks a runtime entry, so a project skill outranks the
 *   plugin's own skill of the same name.
 * - `name` and `description` are required. `disable-model-invocation: true`
 *   keeps a skill out of the model catalog and out of the loaders;
 *   `user-invocable: false` only removes the `/name` command. The host's
 *   older spellings (`disableModelInvocation`, `modelInvocable`,
 *   `userInvocable`) are refused outright, and so is a boolean the host
 *   cannot read: any of them drops the whole skill.
 * - The host ignores a frontmatter key it does not know. This plugin refuses
 *   a near-canonical spelling (`disable_model_invocation`, `modelinvocable`,
 *   `user_invocable`, ...) instead, because a skill that asks for a policy the
 *   host will not apply is a skill whose policy nobody can read. The refusal
 *   is deliberate, and it is stricter than the host.
 * - A frontmatter the plugin cannot read as YAML drops the whole skill too,
 *   and the skill is reported under `dropped` with the reason.
 *
 * The module never writes. It reads the filesystem and returns what it found.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { parseSkillFile } from '../../index.js'
import { readInvocationPolicy } from './invocation.mjs'

/**
 * The project roots the host scans, in the order the host scans them.
 *
 * The ranks are the host's own: 100 for `.dsh/skills` and 200 for
 * `.agents/skills`. The lower rank wins, so the same name under
 * `.dsh/skills` outranks the one under `.agents/skills`.
 * @type {ReadonlyArray<{ dir: string, rank: number }>}
 */
export const PROJECT_SKILL_ROOTS = [
  { dir: '.dsh/skills', rank: 100 },
  { dir: '.agents/skills', rank: 200 },
]

/** The bundle file inside a directory skill. */
const BUNDLE_FILE = 'SKILL.md'

/**
 * The skills one scanned root holds.
 *
 * One level below the root, and no deeper: a directory is a skill when it
 * holds a `SKILL.md`, and a file is a skill when it is a `.md` file. Every
 * other entry is not a skill and is not reported.
 * @param {string} rootDir - the scanned root.
 * @returns {{ found: object[], dropped: object[] }} the skills, and the ones the host would drop.
 */
function scanRoot(rootDir) {
  const found = []
  const dropped = []
  let entries
  try {
    entries = readdirSync(rootDir, { withFileTypes: true })
  } catch {
    // A root that is not there holds no skills, and a root this host will not
    // let the plugin read holds no skills either.
    return { found, dropped }
  }
  for (const name of entries.map((entry) => entry.name).sort()) {
    const full = join(rootDir, name)
    let stats
    try {
      stats = statSync(full)
    } catch {
      continue
    }
    let file = ''
    let discovery = name
    if (stats.isDirectory()) {
      const bundle = join(full, BUNDLE_FILE)
      if (!existsSync(bundle)) continue
      file = bundle
    } else if (stats.isFile() && name.endsWith('.md')) {
      file = full
      discovery = name.slice(0, -3)
    } else {
      continue
    }
    let raw = ''
    try {
      raw = readFileSync(file, 'utf8')
    } catch {
      dropped.push({ name: discovery, path: file, root: rootDir, reason: 'the file could not be read' })
      continue
    }
    // The same parser the plugin reads its own skills with: the frontmatter is
    // read once, in one place, so the two can never disagree about a shape.
    const parsed = parseSkillFile(raw, '', '')
    if (parsed.invalid !== undefined) {
      // The host would fail to read this frontmatter, and the host drops a
      // skill whose frontmatter it cannot read. The skill is dropped here
      // too, with the reason, so the missing skill is explained.
      dropped.push({ name: discovery, path: file, root: rootDir, reason: parsed.invalid.reason })
      continue
    }
    if (parsed.name.length === 0) {
      dropped.push({ name: discovery, path: file, root: rootDir, reason: 'the frontmatter has no name' })
      continue
    }
    if (parsed.description.length === 0) {
      dropped.push({ name: discovery, path: file, root: rootDir, reason: 'the frontmatter has no description' })
      continue
    }
    const invocation = readInvocationPolicy(parsed.frontmatter)
    if (invocation.policy === null) {
      dropped.push({ name: parsed.name, path: file, root: rootDir, reason: invocation.invalid })
      continue
    }
    found.push({
      name: parsed.name,
      description: parsed.description,
      whenToUse: parsed.whenToUse ?? '',
      path: file,
      root: rootDir,
      modelVisible: invocation.policy.modelInvocable,
      userInvocable: invocation.policy.userInvocable,
    })
  }
  return { found, dropped }
}

/**
 * The root the project's own skills are read from.
 *
 * An explicit root wins. Without one the rule is the host's own: the nearest
 * ancestor of the session working directory that holds `.git`, and the
 * working directory itself when there is none. That is the root DSH loads
 * project skills from, so the list matches what can actually be loaded.
 * @param {{ explicitRoot?: string, cwd?: string }} options - the root the caller named, and the session working directory.
 * @returns {{ root: string, rule: 'explicit' | 'git' | 'cwd' }} the root, and the rule that chose it.
 */
export function resolveSkillRoot({ explicitRoot, cwd } = {}) {
  const explicit = typeof explicitRoot === 'string' ? explicitRoot.trim() : ''
  if (explicit.length > 0) return { root: resolve(explicit), rule: 'explicit' }
  const start = resolve(typeof cwd === 'string' && cwd.trim().length > 0 ? cwd.trim() : process.cwd())
  let current = start
  for (;;) {
    if (existsSync(join(current, '.git'))) return { root: current, rule: 'git' }
    const parent = dirname(current)
    if (parent === current) return { root: start, rule: 'cwd' }
    current = parent
  }
}

/**
 * Every skill a session can load, and the relation between the ones that
 * share a name.
 *
 * The plugin's own skills are passed in, because the host's catalog is the
 * only truth about them: a skill the host refused is marked as not
 * registered, and it is not offered as loadable.
 * @param {{ explicitRoot?: string, cwd?: string, plugin?: Map<string, object> }} options - the root to read, the session working directory, and the plugin's own catalog.
 * @returns {object} the catalog, in the shape the tool declares.
 */
export function listSkills({ explicitRoot, cwd, plugin } = {}) {
  const { root, rule } = resolveSkillRoot({ explicitRoot, cwd })
  const roots = PROJECT_SKILL_ROOTS.map((entry) => join(root, entry.dir))
  const project = []
  const dropped = []
  const winners = new Map()
  for (const rootDir of roots) {
    const scanned = scanRoot(rootDir)
    dropped.push(...scanned.dropped)
    for (const entry of scanned.found) {
      const winner = winners.get(entry.name)
      if (winner === undefined) {
        winners.set(entry.name, entry)
        project.push(entry)
        continue
      }
      // The first entry of a name wins inside the project layer, and the
      // loser says so with the one relation name.
      entry.shadowedBy = winner.path
      project.push(entry)
    }
  }
  const pluginEntries = []
  for (const entry of plugin?.values?.() ?? []) {
    // A skill the host refused, or whose frontmatter the plugin could not
    // read, is reported under `dropped` with the reason. The entry stays in
    // the plugin list as not registered and not visible to the model, so the
    // refusal is visible in both places.
    if (typeof entry.reason === 'string' && entry.reason.length > 0) {
      dropped.push({
        name: entry.name,
        source: entry.source,
        path: entry.path,
        reason: entry.reason,
      })
    }
    const item = {
      name: entry.name,
      description: entry.description,
      whenToUse: entry.whenToUse ?? '',
      source: entry.source,
      file: entry.file,
      path: entry.path,
      registered: entry.registered === true,
      // A skill the host refused is not in the host's catalog at all, so it is
      // neither registered nor offered to the model. A skill whose own
      // frontmatter keeps it out of the model catalog is registered and still
      // not offered to the model.
      modelVisible: entry.registered === true && entry.modelInvocable !== false,
    }
    // A project entry outranks a runtime entry of the same name.
    const winner = winners.get(entry.name)
    if (winner !== undefined) item.shadowedBy = winner.path
    pluginEntries.push(item)
  }
  return {
    op: 'list',
    root,
    rootRule: rule,
    roots,
    plugin: pluginEntries,
    project,
    dropped,
    counts: { plugin: pluginEntries.length, project: project.length },
  }
}
