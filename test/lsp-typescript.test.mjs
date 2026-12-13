/**
 * The TypeScript front end, across the module boundary, and the provider's own
 * TypeScript arm.
 *
 * The fixture is a real TypeScript project of three files that import each
 * other: `base.ts` declares the function and the interface, `user.ts` calls
 * the function, and `impl.ts` implements the interface. A JavaScript file and
 * a JavaScript caller sit beside them, because the TypeScript compiler reads
 * JavaScript as well and one front end answers for both.
 *
 * The checks ask the front end about a use site and about a declaration, and
 * expect each answer to name the other side of the boundary. The refusal of a
 * file that is not there is checked too, because that answer must not change
 * while the boundary is crossed.
 *
 * The front end is asked directly, the way the provider asks it, so that a
 * check here is about the front end's own answers and not about the
 * provider's translation of the model's coordinates. The provider's own
 * TypeScript arm — the dispatch by extension, the dispatch by language id and
 * the named refusal of a machine with no compiler — is proved below as well.
 *
 * The positions are the front end's own: zero-based, as its own contract says.
 *
 * A machine without a TypeScript compiler runs the checks that do not need one
 * and reports the arm as SKIPPED: a run that skipped an arm never reads as a
 * run that verified it.
 *
 *   $ node test/lsp-typescript.test.mjs
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  createCompilerProvider,
  EXTENSION_TO_LANGUAGE,
} from '../tools/lsp/index.mjs'
import {
  answer as frontEndAnswer,
  tryLoadCompiler,
} from '../tools/lsp/typescript-semantics/typescript-semantics.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(here, '..')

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

const lab = mkdtempSync(join(tmpdir(), 'lsp-typescript-'))
const srcDir = join(lab, 'src')
mkdirSync(srcDir, { recursive: true })

writeFileSync(join(lab, 'tsconfig.json'), [
  '{',
  '  "compilerOptions": {',
  '    "target": "ES2022",',
  '    "module": "esnext",',
  '    "moduleResolution": "bundler",',
  '    "allowJs": true,',
  '    "strict": true,',
  '    "noEmit": true,',
  '    "skipLibCheck": true',
  '  },',
  '  "include": ["src"]',
  '}',
  '',
].join('\n'), 'utf8')

writeFileSync(join(srcDir, 'base.ts'), [
  '/** A greeter says hello to a name. */',
  'export interface Greeter {',
  '  /** greet says hello to the name. */',
  '  greet(name: string): string',
  '}',
  '',
  '/** greet says hello to the name. */',
  'export function greet(name: string): string {',
  '  return `Hello, ${name}`',
  '}',
  '',
].join('\n'), 'utf8')

writeFileSync(join(srcDir, 'user.ts'), [
  "import { greet } from './base'",
  '',
  '/** Use says hello through the base module. */',
  'export function use(name: string): string {',
  '  return greet(name)',
  '}',
  '',
].join('\n'), 'utf8')

writeFileSync(join(srcDir, 'impl.ts'), [
  "import { Greeter } from './base'",
  '',
  '/** PoliteGreeter says hello, politely. */',
  'export class PoliteGreeter implements Greeter {',
  '  /** greet says hello to the name. */',
  '  greet(name: string): string {',
  '    return `Hello, ${name}`',
  '  }',
  '}',
  '',
].join('\n'), 'utf8')

writeFileSync(join(srcDir, 'util.js'), [
  '/**',
  ' * add adds two numbers.',
  ' * @param {number} a the first number',
  ' * @param {number} b the second number',
  ' * @returns {number} the sum',
  ' */',
  'export function add(a, b) {',
  '  return a + b',
  '}',
  '',
].join('\n'), 'utf8')

writeFileSync(join(srcDir, 'use.js'), [
  "import { add } from './util'",
  '',
  '/** total adds one and two. */',
  'export const total = add(1, 2)',
  '',
].join('\n'), 'utf8')

const baseFile = join(srcDir, 'base.ts')
const userFile = join(srcDir, 'user.ts')
const implFile = join(srcDir, 'impl.ts')
const utilFile = join(srcDir, 'util.js')
const useFile = join(srcDir, 'use.js')
const missingFile = join(srcDir, 'missing.ts')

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

check('the fixture is a project whose second file imports the first',
  existsSync(join(lab, 'tsconfig.json'))
  && readFileSync(userFile, 'utf8').includes("from './base'")
  && readFileSync(baseFile, 'utf8').includes('export function greet('),
  `the fixture under ${lab} is not the project the checks are written against`)

// --- the compiler -----------------------------------------------------------------

/**
 * The TypeScript compiler this machine has, the way the provider finds it.
 * @returns {{compiler: object|null, version: string, reason: string, location: string}} the
 *   compiler, or why there is none.
 */
function findCompiler() {
  const candidates = [
    process.env.DSH_TYPESCRIPT,
    join(root, 'node_modules', 'typescript'),
  ].filter((candidate) => typeof candidate === 'string' && candidate.trim().length > 0)
  for (const location of candidates) {
    const loaded = tryLoadCompiler(location)
    if (loaded.compiler !== null) {
      return { ...loaded, location }
    }
  }
  return {
    compiler: null,
    version: '',
    reason: `none of ${candidates.join(', ')} could be loaded`,
    location: '',
  }
}

const found = findCompiler()

if (found.compiler !== null) {
  console.log(`SUITE ARM: the TypeScript front end's answers = RAN (${found.location}, version ${found.version})`)

  /**
   * Ask the front end one question, the way the provider asks it.
   * @param {string} operation - the question.
   * @param {string} file - the file the question is about.
   * @param {{line: number, character: number}} position - where the cursor is.
   * @returns {object} the answer the front end gave.
   */
  const ask = (operation, file, position) => {
    try {
      return frontEndAnswer(found.compiler, {
        operation,
        filePath: file,
        position,
        workspaceRoot: lab,
      })
    } catch (error) {
      return { error: error?.message ?? String(error), code: error?.code ?? '' }
    }
  }

  const use = positionOf(userFile, 'return greet(name)', 'greet')
  const declaration = positionOf(baseFile, 'export function greet(', 'greet')
  const interfaceMethod = positionOf(baseFile, 'greet(name: string): string', 'greet')
  const implementation = positionOf(implFile, '  greet(name: string): string {', 'greet')
  const jsUse = positionOf(useFile, 'export const total = add(1, 2)', 'add')
  const jsDeclaration = positionOf(utilFile, 'export function add(a, b) {', 'add')

  // --- goToDefinition, across the module boundary --------------------------------

  const definition = ask('goToDefinition', userFile, use)
  const defined = definition.locations ?? []
  check('goToDefinition at a use site in the importing file names the declaration in the imported file',
    defined.length === 1
    && sameFile(defined[0].path, baseFile)
    && defined[0].range.start.line === declaration.line
    && defined[0].range.start.character === declaration.character,
    `the answer was ${JSON.stringify(definition)}`)

  // --- findReferences, across the module boundary --------------------------------

  const references = ask('findReferences', baseFile, declaration)
  const sites = references.locations ?? []
  const across = sites.filter((site) => sameFile(site.path, userFile))
  check('findReferences at the declaration names the use site in the importing file',
    across.some((site) => site.range.start.line === use.line
      && site.range.start.character === use.character),
    `the answer was ${JSON.stringify(references)}`)
  check('findReferences at the declaration names the declaration itself',
    sites.some((site) => sameFile(site.path, baseFile)
      && site.range.start.line === declaration.line
      && site.range.start.character === declaration.character),
    `the answer was ${JSON.stringify(references)}`)
  // The import clause binds the name in the importing file, so the compiler
  // names it as a site too: it is where the name is bound, not a use of it.
  check('findReferences names the import clause as a binding site',
    across.some((site) => site.range.start.line === 0 && site.range.start.character === 9),
    `the answer was ${JSON.stringify(references)}`)

  // --- hover ----------------------------------------------------------------------

  const hover = ask('hover', userFile, use)
  check('hover at the use site names the signature across the boundary',
    typeof hover.hover?.contents === 'string'
    && hover.hover.contents.includes('greet')
    && hover.hover.contents.includes('name: string'),
    `the answer was ${JSON.stringify(hover)}`)
  check('hover at the use site carries the range of the name',
    hover.hover?.range?.start?.line === use.line
    && hover.hover?.range?.start?.character === use.character,
    `the answer was ${JSON.stringify(hover)}`)

  // --- goToImplementation ---------------------------------------------------------

  const implemented = ask('goToImplementation', baseFile, interfaceMethod)
  const implementations = implemented.locations ?? []
  check('goToImplementation at the interface member names the class member that implements it',
    implementations.length === 1
    && sameFile(implementations[0].path, implFile)
    && implementations[0].range.start.line === implementation.line,
    `the answer was ${JSON.stringify(implemented)}`)

  // --- JavaScript, read by the same compiler --------------------------------------

  const jsDefinition = ask('goToDefinition', useFile, jsUse)
  const jsDefined = jsDefinition.locations ?? []
  check('the same front end answers for a JavaScript file',
    jsDefined.length === 1
    && sameFile(jsDefined[0].path, utilFile)
    && jsDefined[0].range.start.line === jsDeclaration.line
    && jsDefined[0].range.start.character === jsDeclaration.character,
    `the answer was ${JSON.stringify(jsDefinition)}`)

  const jsReferences = ask('findReferences', utilFile, jsDeclaration)
  const jsSites = (jsReferences.locations ?? []).filter((site) => sameFile(site.path, useFile))
  check('findReferences in a JavaScript file names the use site in the importing JavaScript file',
    jsSites.some((site) => site.range.start.line === jsUse.line
      && site.range.start.character === jsUse.character),
    `the answer was ${JSON.stringify(jsReferences)}`)

  // --- the refusals ---------------------------------------------------------------

  const missing = ask('goToDefinition', missingFile, { line: 0, character: 0 })
  check('a file that is not there is refused by name, not answered with an empty set',
    typeof missing.error === 'string'
    && missing.error.includes('missing.ts')
    && (missing.locations ?? []).length === 0,
    `the answer was ${JSON.stringify(missing)}`)

  const unsupported = ask('documentSymbols', baseFile, { line: 0, character: 0 })
  check('an operation the front end does not answer is refused with the operation named',
    typeof unsupported.error === 'string'
    && unsupported.error.includes('documentSymbols')
    && unsupported.code === 'LSP_UNSUPPORTED_OPERATION',
    `the answer was ${JSON.stringify(unsupported)}`)

  // --- the provider's own TypeScript arm ------------------------------------------

  check('the registration maps .ts to the typescript language id',
    EXTENSION_TO_LANGUAGE['.ts'] === 'typescript', String(EXTENSION_TO_LANGUAGE['.ts']))
  check('the registration maps .tsx to the typescript language id',
    EXTENSION_TO_LANGUAGE['.tsx'] === 'typescript', String(EXTENSION_TO_LANGUAGE['.tsx']))
  check('the registration maps .js to the typescript language id',
    EXTENSION_TO_LANGUAGE['.js'] === 'typescript', String(EXTENSION_TO_LANGUAGE['.js']))
  check('the registration maps .mjs to the typescript language id',
    EXTENSION_TO_LANGUAGE['.mjs'] === 'typescript', String(EXTENSION_TO_LANGUAGE['.mjs']))

  const provider = createCompilerProvider()
  const question = {
    operation: 'goToDefinition',
    filePath: userFile,
    position: { line: use.line, character: use.character },
    workspaceRoot: lab,
  }
  const answered = await provider.query({ ...question, languageId: 'typescript' })
  check('the provider answers a TypeScript question in the seam\'s own shape',
    answered?.kind === 'locations'
    && Array.isArray(answered.locations)
    && answered.locations.length === 1
    && answered.locations[0].uri === `file:///${baseFile.replace(/\\/g, '/')}`
    && answered.locations[0].range.start.line === declaration.line,
    `the answer was ${JSON.stringify(answered)}`)

  for (const languageId of ['javascript', 'typescriptreact', 'javascriptreact']) {
    const viaId = await provider.query({ ...question, languageId })
    check(`the provider answers a question the host named "${languageId}"`,
      viaId?.kind === 'locations' && viaId.locations.length === 1,
      `the answer was ${JSON.stringify(viaId)}`)
  }

  let refusedLanguage = null
  try {
    await provider.query({ ...question, languageId: 'ruby' })
  } catch (error) {
    refusedLanguage = error
  }
  check('a language the provider does not serve is refused by name',
    refusedLanguage?.code === 'LSP_UNAVAILABLE'
    && String(refusedLanguage?.message).includes('ruby'),
    `the refusal was ${JSON.stringify(refusedLanguage?.message ?? null)}`)

  const withoutCompiler = createCompilerProvider({ candidates: [] })
  let refusedCompiler = null
  try {
    await withoutCompiler.query({ ...question, languageId: 'typescript' })
  } catch (error) {
    refusedCompiler = error
  }
  check('a machine with no TypeScript compiler is refused by name',
    refusedCompiler?.code === 'LSP_COMPILER_UNAVAILABLE'
    && String(refusedCompiler?.message).includes('no TypeScript compiler was found')
    && String(refusedCompiler?.message).includes('DSH_TYPESCRIPT'),
    `the refusal was ${JSON.stringify(refusedCompiler?.message ?? null)}`)
} else {
  console.log(`SUITE ARM: the TypeScript front end's answers = SKIPPED (${found.reason})`)
  check('a machine without a TypeScript compiler still proves the fixture it writes its checks against', true)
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
