/**
 * Behavioural suite for the skill catalog — the `swarm_skills` tool, the
 * discovery rule, and the skill candidate.
 *
 * The suite proves three things:
 *
 *   1. The tool answers the question it claims to answer. The root rule, the
 *      two project roots, the bundle and the flat shape, the precedence, the
 *      one winner/loser relation, the frontmatter the host reads, the
 *      plugin's own catalog, and the promise that the tool writes nothing.
 *   2. The prompts carry the rule and the capture: the discovery rule has one
 *      home, the role skills point at it, the lane report carries the
 *      candidate, and the coordinator's close-out decides it.
 *   3. This suite can fail. Thirteen faults are injected into a copy of the tree,
 *      and the copy's own suite has to go red on every one of them; the
 *      unmodified copy has to stay green.
 *
 * The shipped modules this suite covers:
 *   tools/skills/index.mjs
 *   tools/skills/invocation.mjs
 *
 * The fault runs are skipped when SWARM_SKILLS_FAULT_RUN=1: that is the mode
 * the copies run in, and a copy that ran the faults itself would copy itself
 * forever.
 *
 * The fixtures are throwaway trees under the system temp directory, written by
 * this suite and removed afterwards. Nothing is written inside the repository.
 */
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as bundle from '../index.js'
import { readInvocationPolicy } from '../tools/skills/invocation.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const FAULT_RUN = process.env.SWARM_SKILLS_FAULT_RUN === '1'

/**
 * The paths a fault run copies: everything the suite and the plugin read.
 */
const COPY_PATHS = [
  'index.js',
  'role-registry.js',
  'role-policy.js',
  'craft',
  'skills',
  'tools',
  'worker-prompt.md',
  'swarm-prompt.md',
  'package.json',
  join('test', 'skills.test.mjs'),
  join('test', 'lib'),
]

const checks = []
let failures = 0

/**
 * Record one check.
 * @param {string} name - what the check proves.
 * @param {boolean} ok - whether it holds.
 * @param {string} [detail] - what was seen, when the check failed.
 */
function check(name, ok, detail = '') {
  checks.push({ name, ok: Boolean(ok), detail })
  if (!ok) failures += 1
}

/**
 * The name of a project skill in a catalog, or undefined when it is not there.
 * @param {object[]} entries - the catalog entries.
 * @param {string} name - the skill name.
 * @returns {object | undefined} the entry, when the catalog holds it.
 */
function named(entries, name) {
  return (entries ?? []).find((entry) => entry.name === name)
}

/**
 * The whole tree, as text: every path and every file's content.
 *
 * The property under test is that the tool changes nothing, so the comparison
 * has to see the content and not only the names.
 * @param {string} dir - the tree to read.
 * @returns {string} the tree, as text.
 */
function treeText(dir) {
  const lines = []
  const walk = (current) => {
    const entries = readdirSync(current, { withFileTypes: true })
      .sort((left, right) => (left.name < right.name ? -1 : 1))
    for (const entry of entries) {
      const full = join(current, entry.name)
      const rel = relative(dir, full)
      if (entry.isDirectory()) {
        lines.push(`dir ${rel}`)
        walk(full)
        continue
      }
      lines.push(`file ${rel}`)
      lines.push(readFileSync(full, 'utf8'))
    }
  }
  walk(dir)
  return lines.join('\n')
}

/**
 * Write one skill file: frontmatter, then a body.
 * @param {string} file - the file to write.
 * @param {object} shape - the skill's shape.
 * @param {string} shape.name - the frontmatter name.
 * @param {string} shape.description - the frontmatter description.
 * @param {string} [shape.whenToUse] - the frontmatter whenToUse.
 * @param {string[]} [shape.extra] - extra frontmatter lines.
 * @param {string} [shape.body] - the body, which the tool must never return.
 */
function writeSkill(file, { name, description, whenToUse = '', extra = [], body = 'the body of the skill' }) {
  const front = ['---', `name: ${name}`, `description: ${description}`]
  if (whenToUse.length > 0) front.push(`whenToUse: ${whenToUse}`)
  front.push(...extra)
  front.push('---', '', `# ${name}`, '', body, '')
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, front.join('\n'), 'utf8')
}

/**
 * The fixture tree: a project with a git root, a working directory below it,
 * and the two project skill roots.
 * @param {string} base - the directory to build in.
 * @returns {{ root: string, work: string }} the project root and the working directory.
 */
function buildFixture(base) {
  const root = join(base, 'project')
  mkdirSync(join(root, '.git'), { recursive: true })
  writeFileSync(join(root, '.git', 'HEAD'), 'ref: refs/heads/main\n', 'utf8')
  mkdirSync(join(root, 'work'), { recursive: true })
  // The .dsh root: a bundle, a flat file, and a name the .agents root holds too.
  writeSkill(join(root, '.dsh/skills/shared/SKILL.md'), {
    name: 'shared',
    description: 'the shared skill',
    whenToUse: 'when the shared skill applies',
    body: 'SHARED-BODY-MARKER',
  })
  writeSkill(join(root, '.dsh/skills/both/SKILL.md'), {
    name: 'both',
    description: 'the dsh copy of both',
    body: 'DSH-BOTH-BODY',
  })
  writeSkill(join(root, '.dsh/skills/only-dsh.md'), {
    name: 'only-dsh',
    description: 'a flat skill in the dsh root',
  })
  // The .agents root: the loser of the shared name, the flat file, the two
  // boolean shapes, the two skills the host would drop, a nested skill the
  // host deliberately does not discover, and a name the plugin also holds.
  writeSkill(join(root, '.agents/skills/both/SKILL.md'), {
    name: 'both',
    description: 'the agents copy of both',
    body: 'AGENTS-BOTH-BODY',
  })
  writeSkill(join(root, '.agents/skills/agents-only.md'), {
    name: 'agents-only',
    description: 'a flat skill in the agents root',
  })
  writeSkill(join(root, '.agents/skills/hidden/SKILL.md'), {
    name: 'hidden',
    description: 'a skill the model may not load',
    extra: ['disable-model-invocation: true'],
  })
  writeSkill(join(root, '.agents/skills/command/SKILL.md'), {
    name: 'command',
    description: 'a skill without the slash command',
    extra: ['user-invocable: false'],
  })
  writeSkill(join(root, '.agents/skills/broken-key/SKILL.md'), {
    name: 'broken-key',
    description: 'a skill with a key the host does not accept',
    extra: ['disable_model_invocation: true'],
  })
  writeSkill(join(root, '.agents/skills/broken-value/SKILL.md'), {
    name: 'broken-value',
    description: 'a skill with a value that is not a boolean',
    extra: ['user-invocable: perhaps'],
  })
  // The older spelling of the invocation key: the host refuses it outright,
  // so the skill is dropped whole.
  writeSkill(join(root, '.agents/skills/legacy-key/SKILL.md'), {
    name: 'legacy-key',
    description: 'a skill with the older spelling of the invocation key',
    extra: ['modelInvocable: true'],
  })
  // A quoted name and a quoted description: the host reads the frontmatter as
  // YAML, so the quotes are syntax and not part of the value.
  writeSkill(join(root, '.agents/skills/quoted/SKILL.md'), {
    name: '"quoted-name"',
    description: '"a quoted description"',
  })
  // A comment after the value, and a '#' inside a quoted value: the host
  // reads YAML, so the comment is not part of the value and the quoted '#'
  // is.
  writeSkill(join(root, '.agents/skills/commented/SKILL.md'), {
    name: 'commented',
    description: 'a description with a comment # not part of the value',
  })
  writeSkill(join(root, '.agents/skills/hash/SKILL.md'), {
    name: 'hash',
    description: '"a description with a # inside the quotes"',
  })
  // The frontmatter is YAML: an escape is decoded, a doubled apostrophe is
  // one apostrophe, and a quoted key is the property it spells.
  writeSkill(join(root, '.agents/skills/escaped-name/SKILL.md'), {
    name: '"esc\\u002dname"',
    description: 'a skill whose name carries an escape',
  })
  writeSkill(join(root, '.agents/skills/escaped-description/SKILL.md'), {
    name: 'escaped-description',
    description: '"first line\\nsecond \\"quoted\\" line\\ttab \\\\ backslash \\u00e9"',
  })
  writeSkill(join(root, '.agents/skills/apostrophe/SKILL.md'), {
    name: 'apostrophe',
    description: "'the reviewer''s note'",
  })
  // A quoted invocation key: the host reads the property the key spells, so a
  // quoted legacy key is refused like the plain one and a quoted canonical
  // key is read like the plain one.
  writeSkill(join(root, '.agents/skills/quoted-legacy/SKILL.md'), {
    name: 'quoted-legacy',
    description: 'a skill whose legacy invocation key is quoted',
    extra: ['"modelInvocable": true'],
  })
  writeSkill(join(root, '.agents/skills/quoted-canonical/SKILL.md'), {
    name: 'quoted-canonical',
    description: 'a skill whose canonical invocation key is quoted',
    extra: ['"disable-model-invocation": true'],
  })
  // A boolean the host does not trim: the value keeps the spaces it holds, so
  // it is not a boolean and the skill is dropped whole.
  writeSkill(join(root, '.agents/skills/padded-boolean/SKILL.md'), {
    name: 'padded-boolean',
    description: 'a skill whose boolean carries spaces',
    extra: ['disable-model-invocation: " true "'],
  })
  // A frontmatter the host cannot read: the skill is dropped, with the reason.
  writeSkill(join(root, '.agents/skills/unreadable/SKILL.md'), {
    name: 'unreadable',
    description: '"a description with no closing quote',
  })
  // A block scalar: the host reads it, and this reader refuses it rather than
  // report the indicator as the value.
  writeSkill(join(root, '.agents/skills/block-scalar/SKILL.md'), {
    name: 'block-scalar',
    description: '>-',
    extra: ['  first line', '  second line'],
  })
  writeSkill(join(root, '.agents/skills/nested/deep/SKILL.md'), {
    name: 'nested-deep',
    description: 'a skill two levels below the root',
  })
  writeSkill(join(root, '.agents/skills/swarm-author-skill/SKILL.md'), {
    name: 'swarm-author-skill',
    description: 'a project skill that shares a name with a plugin skill',
  })
  return { root, work: join(root, 'work') }
}

/**
 * A host the plugin can be applied to.
 *
 * The seams are the ones the plugin reads: the tool registry, the skill
 * registry, the agent registry, the prompt seam, and the working directory
 * the root rule starts from.
 * @param {object} options - the host's options.
 * @param {string} options.cwd - the session working directory.
 * @param {string[]} [options.refuse] - the skills the host refuses to register.
 * @returns {{ ctx: object, registered: string[], definitions: object[] }} the host context, the names it registered, and the definitions it took.
 */
function host({ cwd, refuse = [] }) {
  const registered = []
  const definitions = []
  const ctx = {
    tools: { register: () => () => {}, getAll: () => [] },
    workingDirectory: { ensure: async () => cwd },
    agents: { list: () => [], get: () => undefined },
    skills: {
      register: (definition) => {
        if (refuse.includes(definition.name)) throw new Error('this host refuses the skill')
        registered.push(definition.name)
        definitions.push(definition)
        return () => {}
      },
    },
    systemPrompt: { section: () => () => {} },
    effect: (fn) => {
      const disposer = fn()
      return () => { if (typeof disposer === 'function') disposer() }
    },
    inject: (services, callback) => {
      if (services.every((service) => ctx[service] !== undefined)) callback(ctx)
    },
    on: () => () => {},
  }
  return { ctx, registered, definitions }
}

/**
 * The one tool of this suite, on a host that sits at a working directory.
 * @param {string} cwd - the session working directory.
 * @param {string[]} [refuse] - the skills the host refuses to register.
 * @returns {{ tool: object, registered: string[], warnings: string[] }} the tool, the skills the host took, and what the plugin reported.
 */
function skillTool(cwd, refuse = []) {
  const { ctx, registered } = host({ cwd, refuse })
  const warnings = []
  const originalWarn = console.warn
  console.warn = (...args) => { warnings.push(args.map((arg) => String(arg)).join(' ')) }
  try {
    bundle.apply(ctx)
  } finally {
    console.warn = originalWarn
  }
  const tools = bundle.buildSwarmTools(ctx)
  const tool = tools.find((entry) => entry.name === 'swarm_skills')
  return { tool, registered, warnings }
}

/**
 * Run the tool and read its result.
 * @param {object} tool - the tool definition.
 * @param {object} args - the arguments.
 * @returns {Promise<object>} the result.
 */
async function list(tool, args = {}) {
  return tool.execute({ op: 'list', ...args }, { agent: { id: 'lane-1' } })
}

// --- the tool ----------------------------------------------------------------

const workdir = mkdtempSync(join(tmpdir(), 'swarm-skills-'))
try {
  const fixture = buildFixture(workdir)

  // A project without a git ancestor: the working directory is the root.
  const plain = join(workdir, 'plain', 'work')
  mkdirSync(plain, { recursive: true })
  const ancestors = []
  for (let current = plain; ; current = dirname(current)) {
    ancestors.push(current)
    if (dirname(current) === current) break
  }
  check('the plain fixture has no .git ancestor to find',
    ancestors.every((entry) => !existsSync(join(entry, '.git'))),
    ancestors.find((entry) => existsSync(join(entry, '.git'))) ?? '')

  const { tool, warnings } = skillTool(fixture.work, ['swarm-craft-python'])

  // The root rule.
  const explicit = await list(tool, { root: fixture.root })
  check('an explicit root wins', explicit.root === fixture.root && explicit.rootRule === 'explicit',
    `${explicit.root} (${explicit.rootRule})`)
  const gitRoot = await list(tool)
  check('the nearest ancestor that holds .git is the root',
    gitRoot.root === fixture.root && gitRoot.rootRule === 'git',
    `${gitRoot.root} (${gitRoot.rootRule})`)
  const plainTool = skillTool(plain).tool
  const cwdRoot = await list(plainTool)
  check('the working directory is the root when no ancestor holds .git',
    cwdRoot.root === plain && cwdRoot.rootRule === 'cwd',
    `${cwdRoot.root} (${cwdRoot.rootRule})`)

  // The two roots are the ones the host scans, in the host's order.
  check('the two project roots are read from the root',
    JSON.stringify(explicit.roots) === JSON.stringify([join(fixture.root, '.dsh/skills'), join(fixture.root, '.agents/skills')]),
    JSON.stringify(explicit.roots))

  // The shapes a skill can have.
  const shared = named(explicit.project, 'shared')
  check('a bundle skill is discovered',
    shared !== undefined && shared.path === join(fixture.root, '.dsh/skills/shared/SKILL.md'),
    JSON.stringify(shared?.path))
  const flat = named(explicit.project, 'only-dsh')
  check('a flat skill is discovered',
    flat !== undefined && flat.path === join(fixture.root, '.dsh/skills/only-dsh.md'),
    JSON.stringify(flat?.path))
  check('a skill two levels below the root is not discovered',
    named(explicit.project, 'nested-deep') === undefined,
    JSON.stringify(explicit.project.map((entry) => entry.name)))
  check('a directory without a SKILL.md is not a skill',
    named(explicit.project, 'deep') === undefined,
    JSON.stringify(explicit.project.map((entry) => entry.name)))

  // The precedence: the .dsh root wins a name the .agents root holds too.
  const winners = explicit.project.filter((entry) => entry.name === 'both')
  const winner = winners.find((entry) => entry.shadowedBy === undefined)
  const loser = winners.find((entry) => entry.shadowedBy !== undefined)
  check('the .dsh root wins a name the .agents root also holds',
    winner !== undefined && winner.path === join(fixture.root, '.dsh/skills/both/SKILL.md'),
    JSON.stringify(winners.map((entry) => entry.path)))
  check('the loser carries shadowedBy with the winner path',
    loser !== undefined && loser.shadowedBy === join(fixture.root, '.dsh/skills/both/SKILL.md'),
    JSON.stringify(loser?.shadowedBy))

  // A project skill outranks the plugin's own skill of the same name.
  const pluginAuthor = named(explicit.plugin, 'swarm-author-skill')
  check('a project skill shadows the plugin skill of the same name',
    pluginAuthor !== undefined && pluginAuthor.shadowedBy === join(fixture.root, '.agents/skills/swarm-author-skill/SKILL.md'),
    JSON.stringify(pluginAuthor?.shadowedBy))

  // The frontmatter the host reads.
  check('the frontmatter name and description are read',
    shared !== undefined && shared.description === 'the shared skill',
    JSON.stringify(shared?.description))
  check('the frontmatter whenToUse is read',
    shared !== undefined && shared.whenToUse === 'when the shared skill applies',
    JSON.stringify(shared?.whenToUse))
  const hidden = named(explicit.project, 'hidden')
  check('a skill with disable-model-invocation is not model-visible',
    hidden !== undefined && hidden.modelVisible === false,
    JSON.stringify(hidden?.modelVisible))
  const command = named(explicit.project, 'command')
  check('a skill with user-invocable false stays model-visible',
    command !== undefined && command.modelVisible === true && command.userInvocable === false,
    JSON.stringify({ modelVisible: command?.modelVisible, userInvocable: command?.userInvocable }))
  check('a skill the host would drop is not offered as loadable',
    named(explicit.project, 'broken-key') === undefined && named(explicit.project, 'broken-value') === undefined,
    JSON.stringify(explicit.project.map((entry) => entry.name)))
  check('a skill with a key the host does not accept is dropped with its reason',
    named(explicit.dropped, 'broken-key') !== undefined && String(named(explicit.dropped, 'broken-key').reason).includes('disable_model_invocation'),
    JSON.stringify(named(explicit.dropped, 'broken-key')))
  check('a skill with a value that is not a boolean is dropped with its reason',
    named(explicit.dropped, 'broken-value') !== undefined && String(named(explicit.dropped, 'broken-value').reason).includes('boolean'),
    JSON.stringify(named(explicit.dropped, 'broken-value')))

  // The older spelling of the invocation key. The host refuses it outright,
  // so the skill is dropped whole and is never offered as loadable.
  check('a skill with the legacy modelInvocable spelling is not loadable',
    named(explicit.project, 'legacy-key') === undefined,
    JSON.stringify(explicit.project.map((entry) => entry.name)))
  check('a skill with the legacy modelInvocable spelling is dropped with its reason',
    named(explicit.dropped, 'legacy-key') !== undefined
      && String(named(explicit.dropped, 'legacy-key').reason).includes('modelInvocable')
      && String(named(explicit.dropped, 'legacy-key').reason).includes('disable-model-invocation'),
    JSON.stringify(named(explicit.dropped, 'legacy-key')))

  // A quoted name and a quoted description: the host reads YAML, so the
  // quotes are syntax. The reported name is the name the host loads.
  const quoted = named(explicit.project, 'quoted-name')
  check('a quoted name is reported without its quotes',
    quoted !== undefined && quoted.name === 'quoted-name',
    JSON.stringify(explicit.project.map((entry) => entry.name)))
  check('a quoted description is reported without its quotes',
    quoted !== undefined && quoted.description === 'a quoted description',
    JSON.stringify(quoted?.description))
  // The comment after an unquoted value, and the '#' inside a quoted value:
  // the host reads YAML, so the first is not part of the value and the second
  // is. This is the one step beyond the quotes, and it is not a YAML parser.
  const commented = named(explicit.project, 'commented')
  check('a trailing comment is not part of the reported description',
    commented !== undefined && commented.description === 'a description with a comment',
    JSON.stringify(commented?.description))
  const hashed = named(explicit.project, 'hash')
  check('a quoted value keeps its own hash character',
    hashed !== undefined && hashed.description === 'a description with a # inside the quotes',
    JSON.stringify(hashed?.description))

  // The frontmatter is YAML, so the value is what YAML says it is: an escape
  // is decoded, and a doubled apostrophe is one apostrophe.
  const escaped = named(explicit.project, 'esc-name')
  check('an escaped name is reported as the host loads it',
    escaped !== undefined && escaped.name === 'esc-name',
    JSON.stringify(explicit.project.map((entry) => entry.name)))
  const escapedDescription = named(explicit.project, 'escaped-description')
  check('the escapes in a value are decoded',
    escapedDescription !== undefined
      && escapedDescription.description === 'first line\nsecond "quoted" line\ttab \\ backslash é',
    JSON.stringify(escapedDescription?.description))
  const apostrophe = named(explicit.project, 'apostrophe')
  check('a doubled apostrophe is one apostrophe',
    apostrophe !== undefined && apostrophe.description === "the reviewer's note",
    JSON.stringify(apostrophe?.description))

  // A quoted key is the property it spells: the host reads the frontmatter as
  // YAML, so a quoted legacy key is refused like the plain one.
  const quotedLegacy = named(explicit.project, 'quoted-legacy')
  const quotedLegacyDrop = named(explicit.dropped, 'quoted-legacy')
  check('a quoted legacy key is refused like the plain one',
    quotedLegacy === undefined && quotedLegacyDrop !== undefined
      && String(quotedLegacyDrop.reason).includes('modelInvocable')
      && String(quotedLegacyDrop.reason).includes('disable-model-invocation'),
    JSON.stringify(quotedLegacyDrop))
  const quotedCanonical = named(explicit.project, 'quoted-canonical')
  check('a quoted canonical key is read as the key it spells',
    quotedCanonical !== undefined && quotedCanonical.modelVisible === false,
    JSON.stringify(quotedCanonical))

  // The host compares a boolean without trimming it, so a padded value is not
  // a boolean and the skill is dropped whole.
  const padded = named(explicit.project, 'padded-boolean')
  const paddedDrop = named(explicit.dropped, 'padded-boolean')
  check('a padded boolean is not a boolean',
    padded === undefined && paddedDrop !== undefined
      && String(paddedDrop.reason).includes('boolean'),
    JSON.stringify(paddedDrop))

  // A frontmatter the host cannot read drops the skill, with the reason.
  const unreadable = named(explicit.project, 'unreadable')
  const unreadableDrop = named(explicit.dropped, 'unreadable')
  check('a frontmatter the host cannot read drops the skill with the reason',
    unreadable === undefined && unreadableDrop !== undefined
      && String(unreadableDrop.reason).includes('YAML'),
    JSON.stringify(unreadableDrop))
  const blockScalar = named(explicit.project, 'block-scalar')
  const blockScalarDrop = named(explicit.dropped, 'block-scalar')
  check('a block scalar is refused rather than misread',
    blockScalar === undefined && blockScalarDrop !== undefined
      && String(blockScalarDrop.reason).includes('block scalar'),
    JSON.stringify(blockScalarDrop))

  // The shared rule the scanner and the registration both read.
  const legacy = readInvocationPolicy([{ key: 'modelInvocable', value: 'true' }])
  check('the shared rule refuses the legacy modelInvocable spelling',
    legacy.policy === null && legacy.invalid.includes('modelInvocable')
      && legacy.invalid.includes('disable-model-invocation'),
    JSON.stringify(legacy))
  const canonical = readInvocationPolicy([{ key: 'disable-model-invocation', value: 'true' }])
  check('the shared rule reads the canonical invocation key',
    canonical.policy?.modelInvocable === false && canonical.policy?.userInvocable === true,
    JSON.stringify(canonical))

  // The plugin's own catalog, with the flag that says what the host took.
  check('the plugin list carries the host catalog',
    named(explicit.plugin, 'swarm-developer') !== undefined && named(explicit.plugin, 'swarm-craft-python') !== undefined,
    JSON.stringify(explicit.plugin.map((entry) => entry.name)))
  check('a skill the host took is marked registered',
    named(explicit.plugin, 'swarm-developer')?.registered === true,
    JSON.stringify(named(explicit.plugin, 'swarm-developer')?.registered))
  check('a skill the host refused is marked not registered',
    named(explicit.plugin, 'swarm-craft-python')?.registered === false,
    JSON.stringify(named(explicit.plugin, 'swarm-craft-python')?.registered))
  check('a skill the host refused is not offered to the model',
    named(explicit.plugin, 'swarm-craft-python')?.modelVisible === false,
    JSON.stringify(named(explicit.plugin, 'swarm-craft-python')?.modelVisible))
  check('the refusal the host reported is not hidden',
    warnings.some((line) => line.includes('swarm-craft-python') && line.includes('refused')),
    warnings.join(' | '))
  check('the counts name both lists',
    explicit.counts.plugin === explicit.plugin.length && explicit.counts.project === explicit.project.length,
    JSON.stringify(explicit.counts))

  // The tool reads and does not write.
  const before = treeText(fixture.root)
  await list(tool, { root: fixture.root })
  await list(tool)
  check('the tool changes nothing on disk', treeText(fixture.root) === before)
  check('the tool never returns a skill body',
    !JSON.stringify(explicit).includes('SHARED-BODY-MARKER') && !JSON.stringify(explicit).includes('DSH-BOTH-BODY'))

  // The op contract.
  check('the tool declares one op',
    JSON.stringify(tool.parameters?.properties?.op?.enum) === JSON.stringify(['list']),
    JSON.stringify(tool.parameters?.properties?.op?.enum))
  let refused = ''
  try {
    await tool.execute({ op: 'scan' }, { agent: { id: 'lane-1' } })
  } catch (error) {
    refused = String(error?.message ?? error)
  }
  check('an unknown op is refused with the tool name',
    refused.includes('swarm_skills') && refused.includes('scan'),
    refused)

  // --- the plugin's own skills carry their own invocation policy --------------
  //
  // The plugin registers its own skills with the invocation policy their
  // frontmatter carries. The shipped skills carry no invocation key today, so
  // the fixture is a copy of the tree whose own role skill asks to stay out of
  // the model catalog: the copy is the fixture, and the shipped files are
  // never touched.
  const policyRoot = mkdtempSync(join(tmpdir(), 'swarm-skills-policy-'))
  try {
    const copyRoot = join(policyRoot, 'tree')
    copyTree(copyRoot)
    const roleFile = join(copyRoot, 'skills', 'roles', 'tester.md')
    const roleSource = readFileSync(roleFile, 'utf8').replace(/\r\n/g, '\n')
    const patchedRole = roleSource.replace(
      'name: swarm-tester\n',
      'name: swarm-tester\ndisable-model-invocation: true\n',
    )
    check('the fixture role skill carries the invocation key', patchedRole !== roleSource, roleFile)
    writeFileSync(roleFile, patchedRole, 'utf8')
    const copy = await import(pathToFileURL(join(copyRoot, 'index.js')).href)
    const { ctx, definitions } = host({ cwd: fixture.work })
    const copyWarnings = []
    const originalWarn = console.warn
    console.warn = (...args) => { copyWarnings.push(args.map((arg) => String(arg)).join(' ')) }
    try {
      copy.apply(ctx)
    } finally {
      console.warn = originalWarn
    }
    const tester = definitions.find((entry) => entry.name === 'swarm-tester')
    check('a plugin skill that asks to stay out of the model catalog is registered with modelInvocable:false',
      tester !== undefined && tester.invocation?.modelInvocable === false,
      JSON.stringify(tester?.invocation))
    check('a plugin skill that asks to stay out of the model catalog keeps its slash command',
      tester !== undefined && tester.invocation?.userInvocable === true,
      JSON.stringify(tester?.invocation))
    const copyTools = copy.buildSwarmTools(ctx)
    const copyTool = copyTools.find((entry) => entry.name === 'swarm_skills')
    const copyList = await list(copyTool, { root: fixture.root })
    const testerEntry = named(copyList.plugin, 'swarm-tester')
    check('a plugin skill that asks to stay out of the model catalog is reported modelVisible:false',
      testerEntry !== undefined && testerEntry.registered === true && testerEntry.modelVisible === false,
      JSON.stringify(testerEntry))
    // The shipped skills carry no invocation key, so their behaviour must not
    // change: they stay model-visible and they keep their command.
    const shipped = definitions.find((entry) => entry.name === 'swarm-developer')
    check('a plugin skill without an invocation key stays model-visible',
      shipped !== undefined && shipped.invocation?.modelInvocable === true
        && shipped.invocation?.userInvocable === true,
      JSON.stringify(shipped?.invocation))
  } finally {
    rmSync(policyRoot, { recursive: true, force: true })
  }

  // --- a plugin skill the host would refuse ---------------------------------
  //
  // The refusal has to be visible in the catalog, not only in the warning: a
  // skill the host would drop is reported under `dropped` with the reason, and
  // it is offered neither as registered nor to the model. The fixture is a
  // copy of the tree whose own role skill carries the legacy spelling.
  const refusedRoot = mkdtempSync(join(tmpdir(), 'swarm-skills-refused-'))
  try {
    const copyRoot = join(refusedRoot, 'tree')
    copyTree(copyRoot)
    const roleFile = join(copyRoot, 'skills', 'roles', 'tester.md')
    const roleSource = readFileSync(roleFile, 'utf8').replace(/\r\n/g, '\n')
    const patchedRole = roleSource.replace(
      'name: swarm-tester\n',
      'name: swarm-tester\nmodelInvocable: true\n',
    )
    check('the refused fixture role skill carries the legacy spelling', patchedRole !== roleSource, roleFile)
    writeFileSync(roleFile, patchedRole, 'utf8')
    const copy = await import(pathToFileURL(join(copyRoot, 'index.js')).href)
    const { ctx, definitions } = host({ cwd: fixture.work })
    copy.apply(ctx)
    check('a plugin skill the host would refuse is not registered',
      definitions.find((entry) => entry.name === 'swarm-tester') === undefined,
      JSON.stringify(definitions.map((entry) => entry.name)))
    const copyTools = copy.buildSwarmTools(ctx)
    const copyTool = copyTools.find((entry) => entry.name === 'swarm_skills')
    const copyList = await list(copyTool, { root: fixture.root })
    const refusedDrop = named(copyList.dropped, 'swarm-tester')
    check('a plugin skill the host would refuse is reported under dropped',
      refusedDrop !== undefined && String(refusedDrop.reason).includes('modelInvocable'),
      JSON.stringify(refusedDrop))
    const refusedEntry = named(copyList.plugin, 'swarm-tester')
    check('a plugin skill the host would refuse is not model-visible',
      refusedEntry !== undefined && refusedEntry.registered === false && refusedEntry.modelVisible === false,
      JSON.stringify(refusedEntry))
  } finally {
    rmSync(refusedRoot, { recursive: true, force: true })
  }

  // --- a plugin skill whose frontmatter cannot be read ----------------------
  const unreadableRoot = mkdtempSync(join(tmpdir(), 'swarm-skills-unreadable-'))
  try {
    const copyRoot = join(unreadableRoot, 'tree')
    copyTree(copyRoot)
    const roleFile = join(copyRoot, 'skills', 'roles', 'tester.md')
    const roleSource = readFileSync(roleFile, 'utf8').replace(/\r\n/g, '\n')
    const patchedRole = roleSource.replace(/^description: .*$/m, 'description: "a description with no closing quote')
    check('the unreadable fixture role skill carries an unterminated quote', patchedRole !== roleSource, roleFile)
    writeFileSync(roleFile, patchedRole, 'utf8')
    const copy = await import(pathToFileURL(join(copyRoot, 'index.js')).href)
    const { ctx, definitions } = host({ cwd: fixture.work })
    copy.apply(ctx)
    check('a plugin skill whose frontmatter cannot be read is not registered',
      definitions.find((entry) => entry.name === 'swarm-tester') === undefined,
      JSON.stringify(definitions.map((entry) => entry.name)))
    const copyTools = copy.buildSwarmTools(ctx)
    const copyTool = copyTools.find((entry) => entry.name === 'swarm_skills')
    const copyList = await list(copyTool, { root: fixture.root })
    const unreadableDrop = named(copyList.dropped, 'swarm-tester')
    check('a plugin skill whose frontmatter cannot be read is reported under dropped',
      unreadableDrop !== undefined && String(unreadableDrop.reason).includes('YAML'),
      JSON.stringify(unreadableDrop))
    const unreadableEntry = named(copyList.plugin, 'swarm-tester')
    check('a plugin skill whose frontmatter cannot be read is not model-visible',
      unreadableEntry !== undefined && unreadableEntry.registered === false && unreadableEntry.modelVisible === false,
      JSON.stringify(unreadableEntry))
  } finally {
    rmSync(unreadableRoot, { recursive: true, force: true })
  }
} finally {
  rmSync(workdir, { recursive: true, force: true })
}

// --- the prompts -------------------------------------------------------------

/**
 * Read one file of the bundle.
 * @param {string} relative - the path relative to the bundle root.
 * @returns {string} the file content.
 */
function readBundle(relative) {
  return readFileSync(join(ROOT, relative), 'utf8')
}

const workerPrompt = readBundle('worker-prompt.md')
const coordinatorPrompt = readBundle('swarm-prompt.md')
const roleFiles = ['coordinator.md', 'developer.md', 'reviewer.md', 'tester.md']
const rolePrompts = roleFiles.map((file) => ({ file, text: readBundle(join('skills/roles', file)) }))

check('the worker prompt names the tool and its op',
  workerPrompt.includes('swarm_skills') && workerPrompt.includes('op=list'))
check('the worker prompt names the four workflow skills',
  ['swarm-author-skill', 'swarm-correct', 'swarm-create-verification-skill', 'swarm-eval']
    .every((name) => workerPrompt.includes(name)))
for (const role of rolePrompts) {
  check(`the ${role.file} points at the discovery rule instead of repeating it`,
    role.text.includes("worker handoff's skill discovery rule") && !role.text.includes('op=list'),
    role.file)
  check(`the ${role.file} names the skill candidate in its report`,
    role.text.includes('skill candidate') && role.text.includes('`none`'),
    role.file)
}
check('the lane report contract carries the skill candidate',
  workerPrompt.includes('The skill candidate') && workerPrompt.includes('`none`'))
check('the coordinator prompt closes the loop over the candidates',
  coordinatorPrompt.includes('skill candidate')
  && coordinatorPrompt.includes('swarm-author-skill')
  && coordinatorPrompt.includes('publish')
  && coordinatorPrompt.includes('reject'))
check('the coordinator prompt states the final report owes every candidate',
  /final report states every skill candidate/i.test(coordinatorPrompt))

// --- the proof that this suite can fail --------------------------------------

/**
 * The faults: one wrong line each, and the check that has to notice.
 */
const FAULTS = [
  {
    name: 'the project roots are scanned in the wrong order',
    file: 'tools/skills/index.mjs',
    from: "  { dir: '.dsh/skills', rank: 100 },\n  { dir: '.agents/skills', rank: 200 },",
    to: "  { dir: '.agents/skills', rank: 200 },\n  { dir: '.dsh/skills', rank: 100 },",
    fails: 'the .dsh root wins a name the .agents root also holds',
  },
  {
    name: 'the root rule answers with the working directory instead of the git ancestor',
    file: 'tools/skills/index.mjs',
    from: "if (existsSync(join(current, '.git'))) return { root: current, rule: 'git' }",
    to: "if (existsSync(join(current, '.git'))) return { root: start, rule: 'cwd' }",
    fails: 'the nearest ancestor that holds .git is the root',
  },
  {
    name: 'only the flat skills are found',
    file: 'tools/skills/index.mjs',
    from: '      if (!existsSync(bundle)) continue\n      file = bundle',
    to: '      if (existsSync(bundle)) continue\n      file = bundle',
    fails: 'a bundle skill is discovered',
  },
  {
    name: 'the legacy modelInvocable spelling is accepted',
    file: 'tools/skills/invocation.mjs',
    from: "  ['modelinvocable', 'disable-model-invocation'],\n",
    to: '',
    fails: 'a skill with the legacy modelInvocable spelling is not loadable',
  },
  {
    name: 'the plugin registers its own skills with no invocation policy',
    file: 'index.js',
    from: '        invocation: invocation.policy ?? undefined,\n',
    to: '',
    fails: 'a plugin skill that asks to stay out of the model catalog is registered with modelInvocable:false',
  },
  {
    name: 'the reported name keeps the quotes it was written with',
    file: 'index.js',
    from: `  if (first === '"') return readDoubleQuoted(text)`,
    to: `  if (first === '"') return readPlainScalar(text)`,
    fails: 'a quoted name is reported without its quotes',
  },
  {
    name: 'the escaped value is reported as it was written',
    file: 'index.js',
    from: '      value += escape.value\n',
    to: '      value += text.slice(index, index + 2)\n',
    fails: 'the escapes in a value are decoded',
  },
  {
    name: 'the doubled apostrophe is kept',
    file: 'index.js',
    from: `        value += "'"\n`,
    to: `        value += "''"\n`,
    fails: 'a doubled apostrophe is one apostrophe',
  },
  {
    name: 'the quoted key is not read',
    file: 'index.js',
    from: `  if (first === '"' || first === "'") {\n`,
    to: '  if (false) {\n',
    fails: 'a quoted legacy key is refused like the plain one',
  },
  {
    name: 'the frontmatter that cannot be read is reported as readable',
    file: 'index.js',
    from: "  return { value: '', error: 'the quoted value has no closing quote', end: text.length }",
    to: "  return { value, error: '', end: text.length }",
    fails: 'a frontmatter the host cannot read drops the skill with the reason',
  },
  {
    name: 'the padded boolean is trimmed',
    file: 'tools/skills/invocation.mjs',
    from: "    const value = BOOLEAN_VALUES.get(String(field?.value ?? '').toLowerCase())",
    to: "    const value = BOOLEAN_VALUES.get(String(field?.value ?? '').trim().toLowerCase())",
    fails: 'a padded boolean is not a boolean',
  },
  {
    name: 'the plugin refusal is not reported under dropped',
    file: 'tools/skills/index.mjs',
    from: "    if (typeof entry.reason === 'string' && entry.reason.length > 0) {",
    to: '    if (false) {',
    fails: 'a plugin skill the host would refuse is reported under dropped',
  },
]

/**
 * Copy the tree a fault run works on.
 * @param {string} target - the directory to copy into.
 */
function copyTree(target) {
  mkdirSync(target, { recursive: true })
  for (const entry of COPY_PATHS) {
    const from = join(ROOT, entry)
    if (!existsSync(from)) continue
    cpSync(from, join(target, entry), { recursive: true })
  }
}

/**
 * Run the suite in a copy of the tree.
 * @param {string} copyRoot - the copy to run in.
 * @returns {{ status: number, output: string }} what the run said.
 */
function runCopy(copyRoot) {
  const result = spawnSync(process.execPath, [join(copyRoot, 'test', 'skills.test.mjs')], {
    cwd: copyRoot,
    env: { ...process.env, SWARM_SKILLS_FAULT_RUN: '1' },
    encoding: 'utf8',
  })
  return {
    status: result.status === null ? 1 : result.status,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
  }
}

if (!FAULT_RUN) {
  const proof = mkdtempSync(join(tmpdir(), 'swarm-skills-faults-'))
  try {
    const controlRoot = join(proof, 'control')
    copyTree(controlRoot)
    const control = runCopy(controlRoot)
    check('the unmodified copy passes the suite', control.status === 0,
      control.output.split('\n').filter((line) => line.includes('FAIL')).join(' | '))

    for (const fault of FAULTS) {
      const copyRoot = join(proof, fault.name.replace(/[^a-z0-9]+/gi, '-'))
      copyTree(copyRoot)
      const file = join(copyRoot, fault.file)
      // The checkout may carry CRLF (git autocrlf); the faults are written
      // against LF, so the copy is normalised before the line is replaced.
      const source = readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
      if (!source.includes(fault.from)) {
        check(`the fault is applied: ${fault.name}`, false, `the line was not found in ${fault.file}`)
        continue
      }
      writeFileSync(file, source.replace(fault.from, fault.to), 'utf8')
      const run = runCopy(copyRoot)
      check(`the suite goes red on ${fault.name}`,
        run.status !== 0 && run.output.includes(`FAIL ${fault.fails}`),
        `exit ${run.status}; ${run.output.split('\n').filter((line) => line.includes('FAIL')).join(' | ')}`)
    }
  } finally {
    rmSync(proof, { recursive: true, force: true })
  }
}

// --- the report --------------------------------------------------------------

console.log(`SUITE CHECKS: ${checks.length}`)
if (failures > 0) {
  console.log(`FAILED ${failures} of ${checks.length} checks`)
  for (const entry of checks) {
    if (entry.ok) continue
    console.log(`  FAIL ${entry.name}${entry.detail ? ` — ${entry.detail}` : ''}`)
  }
  process.exitCode = 1
} else {
  console.log(`ALL CHECKS PASSED (${checks.length})`)
}
