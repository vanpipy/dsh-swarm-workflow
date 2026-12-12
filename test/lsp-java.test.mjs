/**
 * The Java front end's own answers: the refusal, the crossing, the package.
 *
 * Three defects are proved here, and every check can fail:
 *
 *   1. R-FIX-5 — a file that does not compile is REFUSED, and the refusal
 *      names the compiler's own diagnostic. A tree that holds one broken file
 *      is still measured: the broken file is refused by the compiler, the
 *      language's oracle reads `mixed`, and the reason names what the
 *      compiler said about the file it refused.
 *   2. R-FIX-6 — a use site of a type that ANOTHER package declares resolves
 *      to the declaration, whether the workspace root is the source root or
 *      the tree root: the two answers are the same answer.
 *   3. R-FIX-7 — one question about a file answers the whole PACKAGE the file
 *      belongs to, so the measurement asks the compiler once per package
 *      instead of once per file.
 *
 * The fixtures are written into a temporary folder and never into the
 * repository: a test that writes into the repository is a test that fails in
 * someone else's checkout.
 *
 * The suite needs a JDK. A machine without one runs no check and says so: a
 * run that skipped an arm never reads as a run that verified it.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/lsp-java.test.mjs
 * or with any Node: node test/lsp-java.test.mjs
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import {
  askCompiler,
  createCompilerProvider,
  resolveJavaLauncher,
} from '../tools/lsp/index.mjs'
import { measureSemantics } from '../tools/code-style/semantic.mjs'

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

// --- the fixtures -------------------------------------------------------------

const workspace = mkdtempSync(join(tmpdir(), 'swarm-lsp-java-'))
const treeRoot = join(workspace, 'tree')
const sourceRoot = join(treeRoot, 'src', 'main', 'java')
const appFolder = join(sourceRoot, 'com', 'example', 'app')
const modelFolder = join(sourceRoot, 'com', 'example', 'model')
const toolsFolder = join(sourceRoot, 'com', 'example', 'tools')
const brokenFolder = join(treeRoot, 'broken')
mkdirSync(appFolder, { recursive: true })
mkdirSync(modelFolder, { recursive: true })
mkdirSync(toolsFolder, { recursive: true })
mkdirSync(brokenFolder, { recursive: true })

const mainSource = [
  'package com.example.app;',
  '',
  'import com.example.model.Greeter;',
  '',
  '/** The entry point. */',
  'public class Main {',
  '    /** The greeting. */',
  '    public static String greet() {',
  '        Greeter greeter = new Greeter();',
  '        return greeter.greet();',
  '    }',
  '}',
  '',
].join('\n')
const helperSource = [
  'package com.example.app;',
  '',
  '/** A helper. */',
  'public class Helper {',
  '    /** A value. */',
  '    public int value() {',
  '        return 1;',
  '    }',
  '}',
  '',
].join('\n')
const toolSource = [
  'package com.example.app;',
  '',
  '/** A tool. */',
  'public class Tool {',
  '    public int value() {',
  '        return 2;',
  '    }',
  '}',
  '',
].join('\n')
const greeterSource = [
  'package com.example.model;',
  '',
  '/** A greeter. */',
  'public class Greeter {',
  '    /** The greeting. */',
  '    public String greet() {',
  '        return "hello";',
  '    }',
  '}',
  '',
].join('\n')
// A file that does not compile: the method's parameter list is never closed.
const brokenSource = [
  'package broken;',
  '',
  'public class Broken {',
  '    public void oops( {',
  '    }',
  '}',
  '',
].join('\n')

// A constant another package can borrow with a static import.
const constantsSource = [
  'package com.example.model;',
  '',
  '/** The constants of the model. */',
  'public class Constants {',
  '    /** A shared greeting. */',
  '    public static final String SHARED = "hello";',
  '}',
  '',
].join('\n')
// A file that borrows a member of another package with a static import.
const borrowerSource = [
  'package com.example.tools;',
  '',
  'import static com.example.model.Constants.SHARED;',
  '',
  '/** A tool that borrows a constant. */',
  'public class Borrower {',
  '    /** The greeting. */',
  '    public String greet() {',
  '        return SHARED;',
  '    }',
  '}',
  '',
].join('\n')

writeFileSync(join(appFolder, 'Main.java'), mainSource)
writeFileSync(join(appFolder, 'Helper.java'), helperSource)
writeFileSync(join(appFolder, 'Tool.java'), toolSource)
writeFileSync(join(modelFolder, 'Greeter.java'), greeterSource)
writeFileSync(join(modelFolder, 'Constants.java'), constantsSource)
writeFileSync(join(toolsFolder, 'Borrower.java'), borrowerSource)
writeFileSync(join(brokenFolder, 'Broken.java'), brokenSource)

const mainFile = join(appFolder, 'Main.java')
const helperFile = join(appFolder, 'Helper.java')
const toolFile = join(appFolder, 'Tool.java')
const greeterFile = join(modelFolder, 'Greeter.java')
const constantsFile = join(modelFolder, 'Constants.java')
const borrowerFile = join(toolsFolder, 'Borrower.java')
const brokenFile = join(brokenFolder, 'Broken.java')
const packageFiles = [mainFile, helperFile, toolFile]

/**
 * Where a token sits in a fixture, as the TEXT places it.
 *
 * The expectation is derived from the file's own bytes, never from the front
 * end: the fixture is written so the text is unambiguous, and the compiler's
 * answer is what is checked against it.
 * @param {string} source - the fixture's text.
 * @param {string} lineText - the line the token is on.
 * @param {string} token - the token to find.
 * @returns {object} the zero-based position.
 */
function locate(source, lineText, token) {
  const lines = source.split('\n')
  for (let index = 0; index < lines.length; index += 1) {
    if (!lines[index].includes(lineText)) continue
    const character = lines[index].indexOf(token)
    if (character < 0) continue
    return { line: index, character }
  }
  throw new Error(`the fixture has no line "${lineText}" that holds "${token}"`)
}

/**
 * The measured shape of one file, as the style measurement carries it.
 * @param {string} absolutePath - the file's own path.
 * @returns {object} the measured file.
 */
function measuredFile(absolutePath) {
  return {
    path: relative(treeRoot, absolutePath).split('\\').join('/'),
    absolutePath,
    language: 'java',
  }
}

// --- the arm ------------------------------------------------------------------

const javaLauncher = await resolveJavaLauncher().catch(() => null)

if (javaLauncher === null) {
  console.log('SUITE ARM: the Java front end\'s answers = SKIPPED (no JDK was found on this machine)')
} else {
  console.log(`SUITE ARM: the Java front end's answers = RAN (${javaLauncher})`)
  const javaProvider = createCompilerProvider()

  /**
   * Ask the Java front end one question, through the seam.
   *
   * A raised failure comes back as an answer that claims nothing, with the
   * reason and its NAME attached: a check must report a failure, not fall
   * over on it, and a named failure is the thing R-FIX-5 asks for.
   * @param {string} operation - the operation.
   * @param {object} position - the zero-based position.
   * @param {string} filePath - the file the question is about.
   * @param {string} workspaceRoot - the workspace the file lives in.
   * @returns {Promise<object>} the seam's answer.
   */
  async function askJava(operation, position, filePath, workspaceRoot) {
    try {
      return await javaProvider.query({
        operation,
        filePath,
        position,
        workspaceRoot,
        languageId: 'java',
      })
    } catch (error) {
      return {
        kind: 'locations',
        locations: [],
        failure: String(error?.message ?? error),
        failureCode: String(error?.code ?? ''),
      }
    }
  }

  /**
   * Ask the Java front end for the symbols, in process.
   *
   * The symbols answer is the style measurement's question, and it is not one
   * of the seam's two answer kinds: it travels on the provider's own path.
   * @param {string} filePath - the file the question is about.
   * @param {string} workspaceRoot - the workspace the file lives in.
   * @returns {Promise<object>} the symbols answer.
   */
  async function askSymbols(filePath, workspaceRoot) {
    try {
      return await askCompiler({
        filePath,
        language: 'java',
        operation: 'documentSymbols',
        workspaceRoot,
      })
    } catch (error) {
      return {
        kind: 'symbols',
        files: [],
        symbols: [],
        comments: [],
        failure: String(error?.message ?? error),
        failureCode: String(error?.code ?? ''),
      }
    }
  }

  // --- R-FIX-5: the refusal ---------------------------------------------------

  const brokenAnswer = await askSymbols(brokenFile, treeRoot)
  check('a Java file that does not compile is refused, and the refusal names the compiler\'s error',
    brokenAnswer.failureCode === 'LSP_COMPILER_ERROR'
      && /Broken\.java/.test(String(brokenAnswer.failure))
      && /illegal start of type/.test(String(brokenAnswer.failure)),
    `code=${brokenAnswer.failureCode} failure=${brokenAnswer.failure}`)

  const compilingAnswer = await askSymbols(mainFile, treeRoot)
  check('a Java file that compiles is answered, and not refused',
    compilingAnswer.kind === 'symbols'
      && Array.isArray(compilingAnswer.symbols)
      && compilingAnswer.symbols.length > 0
      && typeof compilingAnswer.failure !== 'string',
    `kind=${compilingAnswer.kind} symbols=${compilingAnswer.symbols?.length ?? 0} failure=${compilingAnswer.failure ?? ''}`)

  // The tree the measurement sees: three files in one package, one file in
  // another package and one file that does not compile.
  const treeFiles = [...packageFiles, greeterFile, brokenFile]
  const measurement = await measureSemantics(treeFiles.map(measuredFile), { workspaceRoot: treeRoot })
  const javaOracle = (measurement.oracles ?? []).find((entry) => entry.language === 'java')
  check('a tree that holds one broken file is measured with a mixed oracle',
    javaOracle?.oracle === 'mixed',
    `oracle=${JSON.stringify(javaOracle)}`)
  check('the oracle\'s reason names the file the compiler refused and what it said about it',
    /Broken\.java/.test(String(javaOracle?.reason ?? ''))
      && /illegal start of type/.test(String(javaOracle?.reason ?? '')),
    `reason=${javaOracle?.reason}`)
  check('the refusal travels with the file it belongs to',
    (measurement.refused ?? []).length === 1
      && /Broken\.java/.test(String(measurement.refused[0].path))
      && /illegal start of type/.test(String(measurement.refused[0].reason)),
    JSON.stringify(measurement.refused))
  check('the files that compile are still measured by the compiler',
    (measurement.findings ?? []).some((finding) => /Tool\.java/.test(String(finding.path ?? '')))
      && !measurement.findings.some((finding) => /Broken\.java/.test(String(finding.path ?? ''))),
    `findings=${JSON.stringify((measurement.findings ?? []).map((finding) => finding.path))}`)

  // --- R-FIX-6: the crossing ---------------------------------------------------

  const useSite = locate(mainSource, 'Greeter greeter = new Greeter();', 'Greeter')
  const declaration = locate(greeterSource, 'public class Greeter {', 'Greeter')
  const treeCrossing = await askJava('goToDefinition', useSite, mainFile, treeRoot)
  const sourceCrossing = await askJava('goToDefinition', useSite, mainFile, sourceRoot)
  const treeLocations = treeCrossing.locations ?? []
  check('a type imported from another package resolves to its declaration, with the tree root as the workspace root',
    treeLocations.length === 1
      && String(treeLocations[0].uri).endsWith('Greeter.java')
      && treeLocations[0].range?.start?.line === declaration.line
      && treeLocations[0].range?.start?.character === declaration.character,
    JSON.stringify(treeCrossing))
  check('the same answer is given with the source root as the workspace root',
    JSON.stringify(sourceCrossing.locations ?? []) === JSON.stringify(treeLocations),
    JSON.stringify(sourceCrossing))

  // The other three answers still answer: the package change touches only
  // the measurement's question.
  const hover = await askJava('hover', locate(mainSource, 'public static String greet()', 'greet'), mainFile, treeRoot)
  check('the hover still names the method the compiler resolved',
    hover?.kind === 'hover'
      && hover?.hover !== null
      && /greet/.test(String(hover?.hover?.contents))
      && typeof hover?.failure !== 'string',
    JSON.stringify(hover))
  const references = await askJava('findReferences', locate(greeterSource, 'public class Greeter', 'Greeter'), greeterFile, treeRoot)
  check('the references still answer with the sites the compiler resolved',
    (references.locations ?? []).length >= 1
      && typeof references.failure !== 'string',
    JSON.stringify(references))

  // --- R-FIX-7: the package ----------------------------------------------------

  const packageAnswer = await askSymbols(mainFile, treeRoot)
  const namedFiles = (packageAnswer.files ?? []).map((file) => String(file).split('\\').pop())
  check('one question about a file answers the whole package the file belongs to',
    namedFiles.length === 3
      && ['Helper.java', 'Main.java', 'Tool.java'].every((name) => namedFiles.includes(name)),
    `files=${JSON.stringify(namedFiles)}`)
  const symbolFiles = new Set((packageAnswer.symbols ?? []).map((entry) => String(entry.path).split('\\').pop()))
  const declaredClasses = (packageAnswer.symbols ?? [])
    .filter((entry) => entry.symbol?.kind === 'class')
    .map((entry) => entry.symbol.name)
    .sort()
  check('the answer carries the symbols of every file in the package',
    ['Helper.java', 'Main.java', 'Tool.java'].every((name) => symbolFiles.has(name))
      && ['Helper', 'Main', 'Tool'].every((name) => declaredClasses.includes(name)),
    `symbol files=${JSON.stringify([...symbolFiles])} classes=${JSON.stringify(declaredClasses)}`)

  // The measurement asks the compiler once per package, not once per file.
  // The two measurements below differ in one thing only: the number of files
  // of the same package. The old front end answered once per file, so it took
  // about three times as long.
  const oneStart = Date.now()
  await measureSemantics([measuredFile(mainFile)], { workspaceRoot: treeRoot })
  const oneFileMs = Date.now() - oneStart
  const packageStart = Date.now()
  await measureSemantics(packageFiles.map(measuredFile), { workspaceRoot: treeRoot })
  const packageMs = Date.now() - packageStart
  check('the measurement of a package asks the compiler once, not once per file',
    packageMs < oneFileMs * 2,
    `one file took ${oneFileMs}ms, the package took ${packageMs}ms`)

  // --- R-25-2: the names inside import statements --------------------------------

  // A type an import statement names is a declaration like any other: the
  // cursor on it asks where it is declared.
  const importType = locate(mainSource, 'import com.example.model.Greeter;', 'Greeter')
  const importTypeAnswer = await askJava('goToDefinition', importType, mainFile, treeRoot)
  check('a type named in an import statement resolves to the declaration it names',
    (importTypeAnswer.locations ?? []).length === 1
      && String(importTypeAnswer.locations[0].uri).endsWith('Greeter.java')
      && importTypeAnswer.locations[0].range?.start?.line === declaration.line
      && importTypeAnswer.locations[0].range?.start?.character === declaration.character,
    JSON.stringify(importTypeAnswer))

  // A package in an import statement is not a declaration this provider
  // answers: the answer is a refusal that names the operation.
  const importPackage = locate(mainSource, 'import com.example.model.Greeter;', 'model')
  const importPackageAnswer = await askJava('goToDefinition', importPackage, mainFile, treeRoot)
  check('a package named in an import statement is refused with the operation named',
    String(importPackageAnswer.failure ?? '').includes('goToDefinition')
      && String(importPackageAnswer.failure ?? '').includes('names a package'),
    JSON.stringify(importPackageAnswer))

  // A member of a static import is bound nowhere the compiler can place: the
  // answer is a refusal that names the operation, never an empty set.
  const staticMember = locate(borrowerSource, 'import static com.example.model.Constants.SHARED;', 'SHARED')
  const staticAnswer = await askJava('goToDefinition', staticMember, borrowerFile, treeRoot)
  check('a member of a static import is refused with the operation named, not answered with an empty set',
    String(staticAnswer.failure ?? '').includes('goToDefinition')
      && String(staticAnswer.failure ?? '').includes('nothing the compiler binds'),
    JSON.stringify(staticAnswer))
}

rmSync(workspace, { recursive: true, force: true })

// --- the report ----------------------------------------------------------------

const failed = checks.filter((entry) => !entry.ok)
console.log(`SUITE CHECKS: ${checks.length}`)
if (failed.length > 0) {
  console.log(`FAILED ${failed.length} of ${checks.length} checks`)
  for (const entry of failed) console.log(`  FAIL ${entry.name}${entry.detail ? ` — ${entry.detail}` : ''}`)
  process.exitCode = 1
} else if (checks.length === 0) {
  console.log('NO CHECKS RAN — the Java front end\'s answers were not verified on this machine')
} else {
  console.log(`ALL CHECKS PASSED (${checks.length})`)
}
