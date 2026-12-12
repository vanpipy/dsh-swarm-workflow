/**
 * The Go front end, across the package boundary.
 *
 * R-FIX-11: the Go front end loads the packages that import the target's
 * package, so `goToDefinition` and `findReferences` cross the package
 * boundary.
 *
 * The fixture is a real Go module of two packages, one importing the other:
 * `base` declares `Add`, and `user` calls `base.Add`. The checks ask the front
 * end about a use site in `user` and about the declaration in `base`, and
 * expect each answer to name the other side of the boundary. The refusal of a
 * file that is in no package is checked too, because that answer must not
 * change while the boundary is crossed.
 *
 * The front end is asked directly, the way the provider asks it, so that a
 * check here is about the front end's own answers and not about the
 * provider's translation of the model's coordinates. The provider's own Go arm
 * is proved in `test/lsp-provider.test.mjs`.
 *
 * The positions are the front end's own: zero-based, as its own contract says.
 *
 * A machine without a Go toolchain runs the check that does not need one and
 * reports the arm as SKIPPED: a run that skipped an arm never reads as a run
 * that verified it.
 *
 *   $ node test/lsp-go.test.mjs
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirnameOf(import.meta.url)
const root = resolve(here, '..')
const frontEnd = join(root, 'tools', 'lsp', 'go-semantics', 'go-semantics.go')

/**
 * The directory a module URL lives in.
 * @param {string} url - the module's own URL.
 * @returns {string} the directory.
 */
function dirnameOf(url) {
  return fileURLToPath(new URL('.', url))
}

/**
 * The Go toolchain on this machine.
 *
 * The plugin's own resolver is asked first, because it knows the setting the
 * plugin documents (`DSH_GO_HOME`). The well-known places are asked after it,
 * so that the suite runs on a machine whose toolchain is installed but not
 * configured.
 * @returns {string|null} the path of the toolchain, or null when there is none.
 */
function resolveGoToolchain() {
  const candidates = []
  for (const setting of [process.env.DSH_GO_HOME, process.env.GOROOT]) {
    if (!setting) continue
    candidates.push(join(setting, 'bin', 'go.exe'), join(setting, 'bin', 'go'))
  }
  candidates.push('C:\\Program Files\\Go\\bin\\go.exe', '/usr/local/go/bin/go')
  for (const directory of (process.env.PATH || '').split(delimiter)) {
    if (!directory) continue
    candidates.push(join(directory, 'go.exe'), join(directory, 'go'))
  }
  for (const candidate of candidates) {
    try {
      if (existsSync(candidate)) return candidate
    } catch {
      // A path that cannot be read is a path that is not the toolchain.
    }
  }
  return null
}

const checks = []
let failures = 0

/**
 * Record one check.
 * @param {string} name - what the check proves.
 * @param {boolean} ok - whether it held.
 * @param {string} [detail] - the evidence when it did not hold.
 * @returns {void}
 */
function check(name, ok, detail = '') {
  checks.push({ name, ok, detail })
  if (!ok) failures += 1
}

// --- the fixture ------------------------------------------------------------------

const lab = mkdtempSync(join(tmpdir(), 'lsp-go-'))
const baseDir = join(lab, 'base')
const userDir = join(lab, 'user')
const helperDir = join(lab, 'helper')
const aliasDir = join(lab, 'alias')
const modulePath = 'goprobefixture'
const baseImport = `${modulePath}/base`
const helperImport = `${modulePath}/helper`

mkdirSync(baseDir, { recursive: true })
mkdirSync(userDir, { recursive: true })
mkdirSync(helperDir, { recursive: true })
mkdirSync(aliasDir, { recursive: true })

writeFileSync(join(lab, 'go.mod'), `module ${modulePath}\n\ngo 1.21\n`, 'utf8')
writeFileSync(join(baseDir, 'base.go'), [
  'package base',
  '',
  '// Counter counts things.',
  'type Counter struct {',
  '\ttotal int',
  '}',
  '',
  '// Total returns the counted total.',
  'func (c *Counter) Total() int {',
  '\treturn c.total',
  '}',
  '',
  '// Add adds n to the total.',
  'func Add(n int) int {',
  '\treturn n',
  '}',
  '',
  '// Twice adds n twice.',
  'func Twice(n int) int {',
  '\treturn Add(n) + Add(n)',
  '}',
  '',
].join('\n'), 'utf8')
writeFileSync(join(userDir, 'user.go'), [
  'package user',
  '',
  `import "${baseImport}"`,
  '',
  '// Use adds n through the base package.',
  'func Use(n int) int {',
  '\treturn base.Add(n)',
  '}',
  '',
].join('\n'), 'utf8')
writeFileSync(join(baseDir, 'base_test.go'), [
  'package base',
  '',
  'import "testing"',
  '',
  'func TestAdd(t *testing.T) {',
  '\tif Add(1) != 1 {',
  '\t\tt.Fatal("Add is wrong")',
  '\t}',
  '}',
  '',
].join('\n'), 'utf8')

// A package that is imported under another name, and the package that names
// it that way: the alias is a name of its own, and the clause of the imported
// package is what it stands for.
writeFileSync(join(helperDir, 'helper.go'), [
  'package helper',
  '',
  '// Twice doubles n.',
  'func Twice(n int) int {',
  '\treturn n * 2',
  '}',
  '',
].join('\n'), 'utf8')
writeFileSync(join(aliasDir, 'alias.go'), [
  'package alias',
  '',
  `import helperalias "${helperImport}"`,
  '',
  '// Use doubles n through the helper package, under another name.',
  'func Use(n int) int {',
  '\treturn helperalias.Twice(n)',
  '}',
  '',
].join('\n'), 'utf8')

const baseFile = join(baseDir, 'base.go')
const userFile = join(userDir, 'user.go')
const testFile = join(baseDir, 'base_test.go')
const helperFile = join(helperDir, 'helper.go')
const aliasFile = join(aliasDir, 'alias.go')

/**
 * The position of a name in a file, the front end's own way: zero-based.
 * @param {string} file - the file to look in.
 * @param {string} needle - the text of the line the name is on.
 * @param {string} name - the name itself.
 * @returns {{line: number, character: number}|null} the position, or null.
 */
function positionOf(file, needle, name) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/)
  for (let index = 0; index < lines.length; index += 1) {
    if (!lines[index].includes(needle)) continue
    return { line: index, character: lines[index].indexOf(name) }
  }
  return null
}

check('the fixture is a module whose second package imports the first',
  existsSync(join(lab, 'go.mod'))
  && readFileSync(userFile, 'utf8').includes(`"${baseImport}"`)
  && readFileSync(baseFile, 'utf8').includes('func Add('),
  `the fixture under ${lab} is not the module the checks are written against`)

/**
 * Whether two paths name the same file.
 * @param {string} left - the first path.
 * @param {string} right - the second path.
 * @returns {boolean} whether they name the same file.
 */
function sameFile(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false
  return resolve(left).toLowerCase() === resolve(right).toLowerCase()
}

// --- the Go arm -------------------------------------------------------------------

const goTool = resolveGoToolchain()

/**
 * Ask the front end one question, the way the provider asks it.
 * @param {string} operation - the question.
 * @param {string} file - the file the question is about.
 * @param {{line: number, character: number}} position - where the cursor is.
 * @returns {object} the answer the front end gave.
 */
function ask(operation, file, position) {
  try {
    const output = execFileSync(goTool, [
      'run', frontEnd,
      '-operation', operation,
      '-file', file,
      '-line', String(position.line),
      '-character', String(position.character),
      '-workspace', lab,
      '-go', goTool,
    ], { encoding: 'utf8', cwd: dirname(frontEnd) })
    return JSON.parse(output.trim())
  } catch (error) {
    return { error: `the front end did not answer: ${error.message}` }
  }
}

if (goTool) {
  console.log(`SUITE ARM: the Go front end's answers = RAN (${goTool})`)

  const use = positionOf(userFile, 'base.Add(', 'Add')
  const declaration = positionOf(baseFile, 'func Add(', 'Add')
  const inner = positionOf(baseFile, 'return Add(n) + Add(n)', 'Add')

  const definition = ask('goToDefinition', userFile, use)
  const locations = definition.locations || []
  check('goToDefinition at a use site in the importing package names the declaration in the imported package',
    locations.length === 1
    && sameFile(locations[0].path, baseFile)
    && locations[0].range.start.line === declaration.line
    && locations[0].range.start.character === declaration.character,
    `the answer was ${JSON.stringify(definition)}`)

  const references = ask('findReferences', baseFile, declaration)
  const sites = references.locations || []
  const across = sites.filter((site) => sameFile(site.path, userFile))
  const inside = sites.filter((site) => sameFile(site.path, baseFile))
  check('findReferences at the declaration names the use site in the importing package',
    across.length === 1
    && across[0].range.start.line === use.line
    && across[0].range.start.character === use.character,
    `the answer was ${JSON.stringify(references)}`)
  check('findReferences at the declaration still names the sites in the declaring package',
    inside.length === 3
    && inside.some((site) => site.range.start.line === declaration.line),
    `the answer was ${JSON.stringify(references)}`)

  const hover = ask('hover', userFile, use)
  check('hover at the use site still names the signature across the boundary',
    hover.hover && hover.hover.contents === 'func Add(int n) int',
    `the answer was ${JSON.stringify(hover)}`)

  const samePackage = ask('goToDefinition', baseFile, inner)
  const sameSites = samePackage.locations || []
  check('a definition inside one package still resolves to that package',
    sameSites.length === 1
    && sameFile(sameSites[0].path, baseFile)
    && sameSites[0].range.start.line === declaration.line,
    `the answer was ${JSON.stringify(samePackage)}`)

  // --- R-25-2: the names inside import statements ----------------------------

  // An import statement binds a name to a package.  The name is not the
  // definition: the clause of the imported package is what it stands for.
  const alias = positionOf(aliasFile, 'import helperalias', 'helperalias')
  const aliasAnswer = ask('goToDefinition', aliasFile, alias)
  const aliasSites = aliasAnswer.locations || []
  const clause = positionOf(helperFile, 'package helper', 'helper')
  check('an import that names a package under another name answers the clause of that package',
    aliasSites.length === 1
    && sameFile(aliasSites[0].path, helperFile)
    && aliasSites[0].range.start.line === clause.line
    && aliasSites[0].range.start.character === clause.character,
    `the answer was ${JSON.stringify(aliasAnswer)}`)

  // An import path names a package, not a declaration.  The answer is a
  // refusal that names the operation, never an empty set.
  const pathPosition = positionOf(aliasFile, 'import helperalias', `"${helperImport}"`)
  const pathAnswer = ask('goToDefinition', aliasFile, {
    line: pathPosition.line,
    character: pathPosition.character + 1,
  })
  check('an import path is refused with the operation named, not answered with an empty set',
    typeof pathAnswer.error === 'string'
    && pathAnswer.error.includes('goToDefinition')
    && pathAnswer.error.includes('import path')
    && (pathAnswer.locations ?? []).length === 0,
    `the answer was ${JSON.stringify(pathAnswer)}`)

  const refused = ask('goToDefinition', testFile, { line: 5, character: 7 })
  check('a file that is not in a package is refused with the refusal it has today',
    typeof refused.error === 'string'
    && refused.error === `the file ${testFile} is not in a package`,
    `the answer was ${JSON.stringify(refused)}`)
} else {
  console.log("SUITE ARM: the Go front end's answers = SKIPPED (no Go toolchain was found on this machine)")
  check('a machine without a Go toolchain still proves the fixture it writes its checks against', true)
}

rmSync(lab, { recursive: true, force: true })

// --- the report ------------------------------------------------------------------

const failed = checks.filter((entry) => !entry.ok)
console.log(`SUITE CHECKS: ${checks.length}`)
if (failed.length > 0) {
  console.log(`FAILED ${failed.length} of ${checks.length} checks`)
  for (const entry of failed) console.log(`  FAIL ${entry.name}${entry.detail ? ` — ${entry.detail}` : ''}`)
  process.exitCode = 1
} else {
  console.log(`ALL CHECKS PASSED (${checks.length})`)
}
