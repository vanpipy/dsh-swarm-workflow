// The registered skills must follow every file they are built from.
//
// The skill the bundle registers IS the skill file: its body, with the
// frontmatter read into the catalog line and stripped from the content. The
// host note is gone, so there is no second file for the stamp to cover: a
// change to the skill file alone must re-register the skill, and the
// registered content must be the file's body byte for byte.
//
// The bundle registers the craft files the same way it registers the skill:
// each one is a skill of its own, so the stamp has to cover them as well. A
// change to a craft file alone must re-register the skills, and the change
// shows up where the file changed: the body in the content, the frontmatter in
// the description.
//
// The shipped files are never touched by this suite. The bundle is copied into
// a sandbox directory and the COPY is exercised there: the copy of index.js
// resolves its markdown relative to itself, so it reads the sandbox's files.
// The last checks prove the edit landed in the sandbox and not in the bundle.
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ModelContext } from './lib/cordis-model.mjs'

/** The bundle root, one level above this file. */
const root = fileURLToPath(new URL('..', import.meta.url))

/**
 * The craft files the bundle ships, relative to `skills/`, with the skill name
 * each one registers under and the heading of its body.
 */
const CRAFT = [
  { path: 'swarm-engineering/shared.md', name: 'swarm-craft-shared', heading: '# The shared craft' },
  { path: 'swarm-engineering/developer.md', name: 'swarm-craft-developer', heading: "# The developer's craft" },
  { path: 'swarm-engineering/tester.md', name: 'swarm-craft-tester', heading: "# The tester's craft" },
  { path: 'swarm-engineering/reviewer.md', name: 'swarm-craft-reviewer', heading: "# The reviewer's craft" },
  { path: 'swarm-engineering/languages/python.md', name: 'swarm-craft-python', heading: '# The Python pieces' },
  { path: 'swarm-engineering/languages/java.md', name: 'swarm-craft-java', heading: '# The Java pieces' },
  { path: 'swarm-engineering/languages/go.md', name: 'swarm-craft-go', heading: '# The Go pieces' },
  { path: 'swarm-engineering/languages/typescript.md', name: 'swarm-craft-typescript', heading: '# The TypeScript pieces' },
  { path: 'swarm-engineering/languages/rust.md', name: 'swarm-craft-rust', heading: '# The Rust pieces' },
]

let failures = 0
let checks = 0

/**
 * Compare one value with what the suite expects.
 * @param {string} label - what the check proves.
 * @param {any} actual - the value under test.
 * @param {any} expected - the expected value.
 * @returns {void}
 */
function check(label, actual, expected) {
  checks += 1
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (!ok) failures += 1
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label} -> ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`)
}

/**
 * Run one check whose value is computed by a function, so a thrown error fails
 * the check instead of the whole suite.
 * @param {string} label - what the check proves.
 * @param {Function} compute - returns the value to compare.
 * @param {any} expected - the expected value.
 * @returns {void}
 */
function checkResult(label, compute, expected) {
  let actual
  try {
    actual = compute()
  } catch (error) {
    checks += 1
    failures += 1
    console.log(`FAIL ${label} -> threw: ${error.message}`)
    return
  }
  check(label, actual, expected)
}

/**
 * The frontmatter fields of a file, as the plugin reads them.
 * @param {string} path - the file.
 * @returns {object} the fields; empty when the file carries no frontmatter.
 */
function frontmatter(path) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(path, 'utf8'))
  if (match === null) return {}
  const fields = {}
  for (const line of match[1].split(/\r?\n/)) {
    const field = /^([A-Za-z]+):\s*(.*)$/.exec(line)
    if (field !== null) fields[field[1]] = field[2].trim()
  }
  return fields
}

/**
 * The body of a file: everything after the frontmatter block.  The closing
 * fence of the frontmatter and the line that ends it are the boundary, and the
 * bytes after that boundary are the body - the body the plugin registers.
 * @param {string} path - the file.
 * @returns {string} the body of the file.
 */
function bodyOf(path) {
  const raw = readFileSync(path, 'utf8')
  const fence = /\r?\n---\r?\n/.exec(raw)
  return fence === null ? raw : raw.slice(fence.index + fence[0].length)
}

const sandbox = mkdtempSync(join(tmpdir(), 'swarm-skill-stamp-'))

try {
  // --- the sandbox copy of the bundle ---------------------------------------
  copyFileSync(join(root, 'index.js'), join(sandbox, 'swarm-bundle.mjs'))
  copyFileSync(join(root, 'prompt-overlay.md'), join(sandbox, 'prompt-overlay.md'))
  copyFileSync(join(root, 'swarm-prompt.md'), join(sandbox, 'swarm-prompt.md'))
  cpSync(join(root, 'craft'), join(sandbox, 'craft'), { recursive: true })
  mkdirSync(join(sandbox, 'skills', 'swarm-engineering'), { recursive: true })
  copyFileSync(join(root, 'skills', 'swarm-engineering', 'swarm-engineering.md'), join(sandbox, 'skills', 'swarm-engineering', 'swarm-engineering.md'))
  for (const craft of CRAFT) {
    const target = join(sandbox, 'skills', craft.path)
    mkdirSync(join(target, '..'), { recursive: true })
    copyFileSync(join(root, 'skills', craft.path), target)
  }

  const bundle = await import(pathToFileURL(join(sandbox, 'swarm-bundle.mjs')).href)

  /** Every skill registration, in order. */
  const registrations = []
  /** Every registration that was disposed again. */
  const disposed = []
  /** Every prompt section the bundle added. */
  const sections = []

  const ctx = new ModelContext()
  ctx.provide('systemPrompt', { section: (definition) => { sections.push(definition); return () => {} } })
  ctx.provide('agents', { list: () => [], get: () => undefined, roots: () => [], isOwnedBy: () => false })
  ctx.provide('skills', {
    register: (definition) => {
      registrations.push(definition)
      return () => { disposed.push(definition) }
    },
  })
  ctx.provide('tools', {
    register: () => () => {},
    schemas: () => [{ name: 'subagent' }, { name: 'todo_write' }],
  })

  ctx.plugin({ inject: bundle.inject, apply: bundle.apply })

  /** Assemble a prompt, which is what drives the re-registration. */
  const render = () => sections[0].text({ agent: { id: 'a1' } })

  // --- 1. the first registration ---------------------------------------------
  // The skill of the bundle plus the craft files, one registration each.
  const skillFile = join(root, 'skills', 'swarm-engineering', 'swarm-engineering.md')
  check('the bundle registers the skill when it is applied', registrations.length, 10)
  check('the registered skills carry their names in the order they are registered',
    registrations.map((registration) => registration.name),
    ['swarm-engineering', ...CRAFT.map((craft) => craft.name)])
  check('the registered skill keeps the name from the file', registrations[0]?.name, 'swarm-engineering')
  check('the registered skill names this host in its catalog line', registrations[0]?.description.startsWith('On this host the runtime is DeepSeek Harness'), true)
  check('the catalog line keeps the user\'s own description byte for byte', registrations[0]?.description.endsWith(
    /^description:\s*(.*)$/m.exec(readFileSync(skillFile, 'utf8'))[1].trim(),
  ), true)
  check('the registered content is the skill file\'s own body, byte for byte', registrations[0]?.content, bodyOf(skillFile))
  check('the registered content carries the user\'s skill body', registrations[0]?.content.includes('A worker cites the requirement as'), true)
  check('the registered content carries no host block', registrations[0]?.content.includes('Host capabilities'), false)
  check('the registered content carries no scope marker', registrations[0]?.content.includes('<!-- swarm:'), false)
  check('the registered content is the body, not the frontmatter', /^---\r?\nname: swarm-engineering/.test(registrations[0]?.content ?? ''), false)

  for (const [at, craft] of CRAFT.entries()) {
    const fields = frontmatter(join(root, 'skills', craft.path))
    const registration = registrations[at + 1]
    check(`the ${craft.path} registration carries its own body`, registration?.content.includes(craft.heading), true)
    check(`the ${craft.path} registration is the file's own body, byte for byte`, registration?.content,
      bodyOf(join(root, 'skills', craft.path)))
    check(`the ${craft.path} registration starts with the file's first heading`, registration?.content.trimStart().startsWith(craft.heading), true)
    check(`the ${craft.path} registration names this host in its catalog line`, registration?.description.startsWith('On this host the runtime is DeepSeek Harness'), true)
    check(`the ${craft.path} catalog line keeps the file's own description byte for byte`, registration?.description.endsWith(fields.description), true)
    check(`the ${craft.path} registration carries the whenToUse from the file`, registration?.whenToUse, fields.whenToUse)
    check(`the ${craft.path} registration carries the bundle as its source`, registration?.source, 'dsh-swarm-workflow')
    checkResult(`the ${craft.path} registration does not leak its frontmatter into the content`, () => {
      const content = registration?.content ?? ''
      return !content.startsWith('---') && !content.includes('name: swarm-craft-') &&
        !content.includes('whenToUse:') && !content.includes(fields.description)
    }, true)
  }

  // --- 2. a change to the skill file alone re-registers the skills ------------
  // The skill file is the one file the stamp covers that is not a craft file.
  const SKILL_EDIT = ' (edited by the stamp test)'
  const skillPath = join(sandbox, 'skills', 'swarm-engineering', 'swarm-engineering.md')
  writeFileSync(skillPath, readFileSync(skillPath, 'utf8').replace('A worker cites the requirement as', `A worker cites the requirement as${SKILL_EDIT}`), 'utf8')
  render()
  check('a change to the skill file alone re-registers the skills', registrations.length, 20)
  check('the re-registered skill carries the changed body', registrations[10]?.content.includes(`A worker cites the requirement as${SKILL_EDIT}`), true)
  check('the re-registered skill is the edited file body, byte for byte', registrations[10]?.content, bodyOf(skillPath))
  check('the second round of registrations is disposed as well', disposed.length, 10)

  // --- 3. a change to a craft file's body re-registers the skills -------------
  // The edit goes to the heading, not to the frontmatter: the frontmatter
  // description repeats the file's name, and the registered body has its
  // frontmatter stripped.
  const CRAFT_EDIT = ' (edited by the stamp test)'
  const craftPath = join(sandbox, 'skills', 'swarm-engineering', 'shared.md')
  writeFileSync(craftPath, readFileSync(craftPath, 'utf8').replace('# The shared craft', `# The shared craft${CRAFT_EDIT}`), 'utf8')
  render()
  check('a change to a craft file alone re-registers the skills', registrations.length, 30)
  check('the re-registered craft file carries the changed body', registrations[21]?.content.includes(`# The shared craft${CRAFT_EDIT}`), true)
  check('the re-registered craft file is the edited file body, byte for byte', registrations[21]?.content, bodyOf(craftPath))
  check('the re-registered craft file keeps its name', registrations[21]?.name, 'swarm-craft-shared')
  check('the third round of registrations is disposed as well', disposed.length, 20)

  // --- 4. a change to a craft file's frontmatter changes its description ------
  // The frontmatter is the file's catalog line: changing it changes the
  // description of the registration, and leaves the body alone.
  const DESCRIPTION_EDIT = ' (edited by the stamp test)'
  const testerPath = join(sandbox, 'skills', 'swarm-engineering', 'tester.md')
  writeFileSync(testerPath, readFileSync(testerPath, 'utf8').replace("description: The tester's craft", `description: The tester's craft${DESCRIPTION_EDIT}`), 'utf8')
  render()
  check('a change to a craft file\'s frontmatter re-registers the skills', registrations.length, 40)
  check('the re-registered description carries the edited description', registrations[33]?.description.includes(`The tester's craft${DESCRIPTION_EDIT}`), true)
  check('the re-registered description still names this host', registrations[33]?.description.startsWith('On this host the runtime is DeepSeek Harness'), true)
  check('the re-registered content still carries the unedited body', registrations[33]?.content.includes("# The tester's craft"), true)
  check('the re-registered content starts with the file\'s first heading', registrations[33]?.content.startsWith("# The tester's craft"), true)
  check('the edited frontmatter does not leak into the content', registrations[33]?.content.includes(`The tester's craft${DESCRIPTION_EDIT}`), false)
  check('the fourth round of registrations is disposed as well', disposed.length, 30)

  // --- 5. a change to a file the skills do not depend on changes nothing ------
  // The policy is composed into the prompt, not read into a skill, so the stamp
  // must not cover it: a change to it re-registers nothing.
  const overlayPath = join(sandbox, 'prompt-overlay.md')
  writeFileSync(overlayPath, `${readFileSync(overlayPath, 'utf8')}\n<!-- stamp test: the overlay changed -->\n`, 'utf8')
  render()
  check('a change to the policy alone does not re-register the skills', registrations.length, 40)

  // --- 6. the shipped files were never touched --------------------------------
  check('the shipped skill file does not carry the sandbox edit', readFileSync(skillFile, 'utf8').includes(SKILL_EDIT), false)
  check('the shipped policy does not carry the sandbox edit', readFileSync(join(root, 'prompt-overlay.md'), 'utf8').includes('stamp test: the overlay changed'), false)
  check('the shipped craft file does not carry the sandbox edit', readFileSync(join(root, 'skills', 'swarm-engineering', 'shared.md'), 'utf8').includes(CRAFT_EDIT), false)
  check('the shipped tester craft file does not carry the sandbox edit', readFileSync(join(root, 'skills', 'swarm-engineering', 'tester.md'), 'utf8').includes(DESCRIPTION_EDIT), false)
  check('the shipped bundle still registers the same skills', existsSync(join(root, 'skills', 'swarm-engineering', 'swarm-engineering.md')), true)
} catch (error) {
  failures += 1
  console.log(`FAIL the stamp suite could not run -> ${error.message}`)
} finally {
  rmSync(sandbox, { recursive: true, force: true })
}

console.log(`SUITE CHECKS: ${checks}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
process.exitCode = failures === 0 ? 0 : 1
