/**
 * The Python front end of the semantic provider.
 *
 * Run: node test/lsp-python.test.mjs
 *
 * Two things the seam's own suite cannot see are proved here:
 *
 *   - a module scope name is bound by its FORM.  A constant is a constant
 *     because of how it is spelled, not because of what it holds: `LIMIT =
 *     compute()` is a constant, and `ProjectRoot = 1` is a variable.
 *   - an imported name is answered in the module it came from.  A definition
 *     site in one module of a workspace answers with the use sites in the
 *     module that imports it, and a use site answers with the definition.
 *   - a module is named the way Python names it, and a name a package
 *     re-exports is answered in the module that defines it.  A project whose
 *     package sits under `src`, whose `__init__.py` re-exports what a
 *     submodule defines and whose test imports the name from the package, is
 *     answered in the defining module -- and the use sites of that definition
 *     are found through the re-export.
 *   - a name inside an import statement is answered where it is defined, and a
 *     name the compiler cannot place is a refusal that names the operation.
 *
 * The fixtures are throwaway directories, so the suite needs nothing from the
 * repository but the front end itself.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  askCompiler,
  createCompilerProvider,
  resetInterpreterCache,
  resolvePythonInterpreter,
} from '../tools/lsp/index.mjs'
import { isUpperSnakeCase } from '../tools/code-style/detectors.mjs'
import { adoptHostRuntime } from './lib/host-interpreter.mjs'

// --- the report -------------------------------------------------------------------

// The front end runs under an interpreter. The host ships one beside its own
// tools, and the suite adopts that payload, so the arm measures the compiler
// instead of refusing on a machine whose PATH carries no interpreter.
adoptHostRuntime()

const checks = []
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: Boolean(ok), detail })
  return Boolean(ok)
}

// The constant form the tool judges by (tools/code-style/semantic.mjs,
// isConstantForm): one leading underscore marks a name as internal and comes
// off before the name is judged, and what is left must be the tool's own
// isUpperSnakeCase.
const constantForm = (name) => isUpperSnakeCase(name.replace(/^_/, ''))

// --- the fixture ------------------------------------------------------------------

const workspace = mkdtempSync(join(tmpdir(), 'dsh-python-lsp-'))
const write = (name, lines) => writeFileSync(join(workspace, name), `${lines.join('\n')}\n`)

write('constants.py', [
  '"""The module scope names the constant form is judged by."""',
  'PROJECT_ROOT = 3',
  '_SENTENCE_BOUNDARY = "."',
  'LIMIT = compute()',
  'x = 5',
  'ProjectRoot = 1',
])
write('defs.py', [
  '"""The definitions the other module imports."""',
  'VALUE = 1',
])
write('use.py', [
  'from defs import VALUE',
  '',
  'print(VALUE)',
])

const constantsPath = join(workspace, 'constants.py')
const defsPath = join(workspace, 'defs.py')
const usePath = join(workspace, 'use.py')

// The second fixture: a project whose package sits under `src`, whose package
// re-exports what a submodule defines, and whose test imports the name from
// the package.  The lines are the ones the checks name.
const project = mkdtempSync(join(tmpdir(), 'dsh-python-src-'))
const writeProject = (relative, lines) => {
  const path = join(project, ...relative.split('/'))
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${lines.join('\n')}\n`)
  return path
}

writeProject('pyproject.toml', ['[project]', 'name = "pkg"'])
const corePath = writeProject('src/pkg/core.py', [
  '"""The definitions the package re-exports."""',
  '',
  '',
  'def count_words(text):',
  '    """How many words the text holds."""',
  '    return len(text.split())',
])
const initPath = writeProject('src/pkg/__init__.py', [
  '"""The package: it re-exports what its core module defines."""',
  '',
  'from pkg.core import count_words',
])
const testUsePath = writeProject('tests/test_use.py', [
  '"""A use of the name the package re-exports."""',
  '',
  'from pkg import count_words',
  '',
  '',
  'def sample():',
  '    """A sample text."""',
  '    return count_words("a b c")',
])
const testOtherPath = writeProject('tests/test_other.py', [
  '"""A module that imports a sibling the way the test root does."""',
  '',
  'from test_use import sample',
])
const srcRoot = join(project, 'src')

// The forms the import checks below ask about: an import that opens its list
// over several lines, a plain import that names a module by its dotted path,
// a relative import, and an import of a name the module does not define.
const parenthesisedPath = writeProject('tests/test_parenthesised.py', [
  '"""A module that opens its import over several lines."""',
  '',
  'from pkg.core import (',
  '    count_words,',
  ')',
  '',
  '',
  'def words(text):',
  '    """How many words the text holds."""',
  '    return count_words(text)',
])
const plainPath = writeProject('tests/test_plain.py', [
  '"""A module that imports a submodule by its dotted name."""',
  '',
  'import pkg.core',
  '',
  '',
  'def words(text):',
  '    """How many words the text holds."""',
  '    return pkg.core.count_words(text)',
])
const relativePath = writeProject('src/pkg/relative.py', [
  '"""A module that names a sibling the way Python does."""',
  '',
  'from .core import count_words',
])
const missingPath = writeProject('tests/test_missing.py', [
  '"""A module that imports a name its module does not define."""',
  '',
  'from pkg.core import missing_name',
])

// --- the helpers -----------------------------------------------------------------

const locationPath = (entry) => {
  const uri = String(entry?.uri ?? '')
  return decodeURIComponent(uri.replace(/^file:\/\//, '')).replace(/^\/([A-Za-z]:)/, '$1')
}
const locationLine = (entry) => (typeof entry?.range?.start?.line === 'number' ? entry.range.start.line : null)
const endsWith = (entry, name) => locationPath(entry).replace(/\\/g, '/').endsWith(`/${name}`)
const symbolNamed = (answer, name) => (answer?.symbols ?? []).find((entry) => entry?.symbol?.name === name)
const named = (locations) => (locations ?? []).map((entry) => `${locationPath(entry)}:${locationLine(entry)}`)

// --- the arm ----------------------------------------------------------------------

resetInterpreterCache()
let interpreter = ''
try {
  interpreter = await resolvePythonInterpreter()
} catch {
  interpreter = ''
}

if (!interpreter) {
  console.log("SUITE ARM: the compiler's answers = SKIPPED (no Python interpreter was found on this machine)")
} else {
  console.log(`SUITE ARM: the compiler's answers = RAN (${interpreter})`)
  await runSuite()
}

// --- the suite --------------------------------------------------------------------

async function runSuite() {
  const provider = createCompilerProvider()
  const askIn = async (operation, filePath, position, root) => {
    try {
      return await provider.query({ operation, filePath, position, workspaceRoot: root })
    } catch (error) {
      return { __error: error?.message ?? String(error) }
    }
  }
  const ask = (operation, filePath, position) => askIn(operation, filePath, position, workspace)
  const askFront = async (operation, filePath) => {
    try {
      return await askCompiler({ operation, filePath, workspaceRoot: workspace })
    } catch (error) {
      return { __error: error?.message ?? String(error) }
    }
  }

  // --- the constant form ------------------------------------------------------

  const symbols = await askFront('documentSymbols', constantsPath)
  check('the symbols answer arrives', !symbols?.__error, symbols?.__error ?? '')
  check('the answer is a symbols answer', symbols?.kind === 'symbols', `kind: ${symbols?.kind}`)
  check('the answer names the files it covered', Array.isArray(symbols?.files) && symbols.files.length === 1,
    `files: ${JSON.stringify(symbols?.files)}`)

  const expected = [
    ['PROJECT_ROOT', 'constant'],
    ['_SENTENCE_BOUNDARY', 'constant'],
    ['LIMIT', 'constant'],
    ['x', 'variable'],
    ['ProjectRoot', 'variable'],
  ]
  for (const [name, kind] of expected) {
    const symbol = symbolNamed(symbols, name)
    check(`the module scope name ${name} is bound as ${kind}`,
      symbol?.symbol?.kind === kind,
      `kind: ${symbol?.symbol?.kind} (expected ${kind})`)
  }

  const verdicts = expected.map(([name]) => {
    const symbol = symbolNamed(symbols, name)
    return `${name}: the tool's constant form ${constantForm(name) ? 'accepts' : 'rejects'}, the front end binds it a ${symbol?.symbol?.kind}`
  }).join('; ')
  check('the front end binds every name in the fixture the way the tool\'s constant form decides',
    expected.every(([name]) => {
      const symbol = symbolNamed(symbols, name)
      return symbol?.symbol?.kind === (constantForm(name) ? 'constant' : 'variable')
    }),
    verdicts)

  const constant = symbolNamed(symbols, 'PROJECT_ROOT')
  const variable = symbolNamed(symbols, 'x')
  check('a constant carries the constant flag', constant?.symbol?.flags?.includes('constant'),
    `flags: ${JSON.stringify(constant?.symbol?.flags)}`)
  check('a variable carries no constant flag', !variable?.symbol?.flags?.includes('constant'),
    `flags: ${JSON.stringify(variable?.symbol?.flags)}`)
  check('a module scope name is scoped to the module', constant?.symbol?.scope === 'module',
    `scope: ${constant?.symbol?.scope}`)

  // --- the imports ------------------------------------------------------------

  const definition = await ask('goToDefinition', usePath, { line: 2, character: 6 })
  check('a goToDefinition at a use site answers', Array.isArray(definition?.locations) && definition.locations.length === 1,
    JSON.stringify(definition?.locations ?? definition))
  check('the answer names the file the definition is in', endsWith(definition?.locations?.[0], 'defs.py'),
    `path: ${locationPath(definition?.locations?.[0])}`)
  check('the answer names the line the definition is on', locationLine(definition?.locations?.[0]) === 1,
    `line: ${locationLine(definition?.locations?.[0])} (expected 1)`)

  const references = await ask('findReferences', defsPath, { line: 1, character: 0 })
  const locations = references?.locations ?? []
  const inDefs = locations.filter((entry) => endsWith(entry, 'defs.py'))
  const inUse = locations.filter((entry) => endsWith(entry, 'use.py'))
  check('the references name the definition itself', inDefs.some((entry) => locationLine(entry) === 1),
    JSON.stringify(locations.map((entry) => `${locationPath(entry)}:${locationLine(entry)}`)))
  check('the references name the import in the importing module', inUse.some((entry) => locationLine(entry) === 0),
    JSON.stringify(locations.map((entry) => `${locationPath(entry)}:${locationLine(entry)}`)))
  check('the references name the use site in the importing module', inUse.some((entry) => locationLine(entry) === 2),
    JSON.stringify(locations.map((entry) => `${locationPath(entry)}:${locationLine(entry)}`)))

  const local = await ask('findReferences', constantsPath, { line: 4, character: 0 })
  const localLocations = local?.locations ?? []
  check('a name no other module imports is answered from its own module only',
    localLocations.length > 0 && localLocations.every((entry) => endsWith(entry, 'constants.py')),
    JSON.stringify(localLocations.map((entry) => `${locationPath(entry)}:${locationLine(entry)}`)))

  // --- a src layout with a re-export ---------------------------------------------

  // The places the checks ask about, in the fixture of the second project.
  const useSite = { line: 7, character: 11 }           // count_words("a b c") in tests/test_use.py
  const definitionSite = { line: 3, character: 4 }      // def count_words(text): in src/pkg/core.py
  const reexportSite = { line: 2, character: 21 }       // from pkg.core import count_words
  const packageImportSite = { line: 2, character: 16 }  // from pkg import count_words
  const siblingImportSite = { line: 2, character: 21 }  // from test_use import sample

  const useDefinition = await askIn('goToDefinition', testUsePath, useSite, project)
  check('a use of a re-exported name is answered in the module that defines it',
    useDefinition?.locations?.length === 1 && endsWith(useDefinition.locations[0], 'core.py'),
    named(useDefinition?.locations).join(', ') || JSON.stringify(useDefinition))
  check('the answer names the line the definition is on',
    locationLine(useDefinition?.locations?.[0]) === 3,
    `line: ${locationLine(useDefinition?.locations?.[0])} (expected 3)`)

  const useReferences = await askIn('findReferences', corePath, definitionSite, project)
  const referenceLocations = useReferences?.locations ?? []
  check('the references of a re-exported definition name the use site in the test',
    referenceLocations.some((entry) => endsWith(entry, 'test_use.py') && locationLine(entry) === 7),
    named(referenceLocations).join(', '))
  check('the references of a re-exported definition name the re-export itself',
    referenceLocations.some((entry) => endsWith(entry, '__init__.py') && locationLine(entry) === 2),
    named(referenceLocations).join(', '))
  check('the references of a re-exported definition name the definition itself',
    referenceLocations.some((entry) => endsWith(entry, 'core.py') && locationLine(entry) === 3),
    named(referenceLocations).join(', '))

  const srcDefinition = await askIn('goToDefinition', testUsePath, useSite, srcRoot)
  check('the same definition is answered with the workspace root at src',
    srcDefinition?.locations?.length === 1 && endsWith(srcDefinition.locations[0], 'core.py')
      && locationLine(srcDefinition.locations[0]) === 3,
    named(srcDefinition?.locations).join(', ') || JSON.stringify(srcDefinition))

  const srcReferences = await askIn('findReferences', corePath, definitionSite, srcRoot)
  const srcReferenceLocations = srcReferences?.locations ?? []
  check('the use site in the test is found with the workspace root at src',
    srcReferenceLocations.some((entry) => endsWith(entry, 'test_use.py') && locationLine(entry) === 7),
    named(srcReferenceLocations).join(', '))

  const reexportDefinition = await askIn('goToDefinition', initPath, reexportSite, project)
  check('the submodule is resolved by the name Python gives it, not by the path under the root',
    reexportDefinition?.locations?.length === 1 && endsWith(reexportDefinition.locations[0], 'core.py'),
    named(reexportDefinition?.locations).join(', ') || JSON.stringify(reexportDefinition))

  const packageDefinition = await askIn('goToDefinition', testUsePath, packageImportSite, project)
  check('the package is resolved by the name Python gives it',
    packageDefinition?.locations?.length === 1 && endsWith(packageDefinition.locations[0], 'core.py'),
    named(packageDefinition?.locations).join(', ') || JSON.stringify(packageDefinition))

  const siblingDefinition = await askIn('goToDefinition', testOtherPath, siblingImportSite, project)
  check('a module outside a package is known by its own name',
    siblingDefinition?.locations?.length === 1 && endsWith(siblingDefinition.locations[0], 'test_use.py'),
    named(siblingDefinition?.locations).join(', ') || JSON.stringify(siblingDefinition))

  // --- the names inside import statements ---------------------------------------

  // A name an import statement writes is a name like any other: the cursor on
  // it asks where it is defined, and the answer is the definition in the
  // module the statement names.
  const parenthesisedDefinition = await askIn('goToDefinition', parenthesisedPath, { line: 3, character: 6 }, project)
  check('a name inside an import that opens over several lines is answered in the module it names',
    parenthesisedDefinition?.locations?.length === 1 && endsWith(parenthesisedDefinition.locations[0], 'core.py'),
    named(parenthesisedDefinition?.locations).join(', ') || JSON.stringify(parenthesisedDefinition))
  check('the answer names the line the definition is on',
    locationLine(parenthesisedDefinition?.locations?.[0]) === 3,
    `line: ${locationLine(parenthesisedDefinition?.locations?.[0])} (expected 3)`)

  const parenthesisedUse = await askIn('goToDefinition', parenthesisedPath, { line: 9, character: 11 }, project)
  check('the name in the import statement and the name at the use site are answered at the same place',
    named(parenthesisedDefinition?.locations).join('|') === named(parenthesisedUse?.locations).join('|'),
    `${named(parenthesisedDefinition?.locations).join(', ')} vs ${named(parenthesisedUse?.locations).join(', ')}`)

  // A plain import names the module it imports, and the module has a file.
  const plainDefinition = await askIn('goToDefinition', plainPath, { line: 2, character: 8 }, project)
  check('a plain import names the file of the module it imports',
    plainDefinition?.locations?.length === 1 && endsWith(plainDefinition.locations[0], 'core.py'),
    named(plainDefinition?.locations).join(', ') || JSON.stringify(plainDefinition))
  check('the file of the module is named at the place the module starts',
    locationLine(plainDefinition?.locations?.[0]) === 0,
    `line: ${locationLine(plainDefinition?.locations?.[0])} (expected 0)`)

  // A relative import names the module the way the file's own package does.
  const relativeDefinition = await askIn('goToDefinition', relativePath, { line: 2, character: 22 }, project)
  check('a relative import is resolved against the package the file stands in',
    relativeDefinition?.locations?.length === 1 && endsWith(relativeDefinition.locations[0], 'core.py')
      && locationLine(relativeDefinition.locations[0]) === 3,
    named(relativeDefinition?.locations).join(', ') || JSON.stringify(relativeDefinition))

  // An attribute of an imported module is defined in that module.
  const attributeDefinition = await askIn('goToDefinition', plainPath, { line: 7, character: 22 }, project)
  check('an attribute of an imported module is answered in the module that defines it',
    attributeDefinition?.locations?.length === 1 && endsWith(attributeDefinition.locations[0], 'core.py')
      && locationLine(attributeDefinition.locations[0]) === 3,
    named(attributeDefinition?.locations).join(', ') || JSON.stringify(attributeDefinition))

  // A name the compiler cannot place is a refusal that names the operation --
  // never an empty answer.
  const missingDefinition = await askIn('goToDefinition', missingPath, { line: 2, character: 26 }, project)
  check('a name the module does not define is refused with the operation named',
    String(missingDefinition?.__error ?? '').includes('goToDefinition')
      && String(missingDefinition?.__error ?? '').includes('missing_name'),
    JSON.stringify(missingDefinition))
}

// --- the report -------------------------------------------------------------------

const failed = checks.filter((entry) => !entry.ok)
console.log(`SUITE CHECKS: ${checks.length}`)
if (failed.length > 0) {
  console.log(`FAILED ${failed.length} of ${checks.length} checks`)
  for (const entry of failed) console.log(`  FAIL ${entry.name}${entry.detail ? ` — ${entry.detail}` : ''}`)
  process.exitCode = 1
} else {
  console.log(`ALL CHECKS PASSED (${checks.length})`)
}

rmSync(workspace, { recursive: true, force: true })
rmSync(project, { recursive: true, force: true })
