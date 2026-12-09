/**
 * The plugin measures itself: the module-coverage gate.
 *
 * Three clauses, each of which can fail, and each proved red by doing it:
 *
 *   1. every shipped module has a test reference — a file under `test/` names its
 *      repository-relative path;
 *   2. no shipped module exceeds its recorded line span;
 *   3. no module's longest function exceeds its recorded span.
 *
 * The gate reads two things: the tree, and the recorded spans in
 * `test/fixtures/health-baseline.json`. It measures the tree itself and imports
 * nothing under `tools/`, so a bug in a printer cannot make this gate green.
 * The instrument that used to print these numbers (`tools/health.mjs`) was
 * removed on 2026-12-09; the counts below are measured here, from the rules
 * this file states.
 *
 * A data fixture under `test/fixtures/` is not a reference: the baseline records
 * every shipped module's path by construction, so a fixture that names a module
 * proves nothing about the module being tested.
 *
 * A number that moves makes this gate red. The round that moved it records the
 * new number, the old number and the reason in the baseline file (`updatedBy`,
 * `updatedAt`, `previous`), in the round report and in the ledger row. A
 * re-baseline without a record is a defect.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/module-coverage.test.mjs
 * or with any Node: npm test
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/** the repository root: the parent of the directory this file lives in */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** the recorded spans: the fixture the gate compares the tree against */
const BASELINE_PATH = 'test/fixtures/health-baseline.json'

/**
 * The gate's own rule: it measures the tree itself and imports nothing under
 * `tools/`. The instrument that used to print these numbers
 * (`tools/health.mjs`) was removed on 2026-12-09; the rule stays, and the
 * numbers the instrument produced are recorded in the baseline.
 */
const TOOL_DIR = 'tools/'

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

/**
 * The text of a repository file, with CRLF normalised to LF.
 * @param {string} repoPath - the repository-relative path.
 * @returns {string} the text.
 */
const readText = (repoPath) => readFileSync(join(ROOT, repoPath), 'utf8').replace(/\r\n/g, '\n')

/**
 * The lines of a text: split on LF, one trailing empty segment dropped.
 * @param {string} text - the text.
 * @returns {string[]} the lines.
 */
const toLines = (text) => {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  if (lines[lines.length - 1] === '') lines.pop()
  return lines
}

/**
 * The shipped modules: the JavaScript files under `package.json`'s `files` list.
 *
 * The `test/` subtree is excluded: a test is not a module. The manifest stays
 * the source of truth, so a module added to the shipped set is measured here the
 * day it is added — and clause 1 asks for a test for it on that day.
 * @returns {string[]} the repository-relative paths, sorted.
 */
function shippedModules() {
  const manifest = JSON.parse(readText('package.json'))
  const found = []
  const visit = (repoPath) => {
    if (repoPath === 'test' || repoPath.startsWith('test/')) return
    if (repoPath.includes('*')) return
    const absolute = join(ROOT, repoPath)
    if (!existsSync(absolute)) return
    if (statSync(absolute).isDirectory()) {
      for (const entry of readdirSync(absolute).sort()) visit(`${repoPath}/${entry}`)
      return
    }
    if (/\.(mjs|js)$/.test(repoPath)) found.push(repoPath)
  }
  for (const entry of manifest.files ?? []) visit(String(entry).replace(/\/$/, ''))
  return [...new Set(found)].sort()
}

/**
 * The files under `test/` that can be a reference: the JavaScript files that
 * are not data fixtures.
 * @returns {string[]} the repository-relative paths, sorted.
 */
function testFiles() {
  const found = []
  const visit = (repoPath) => {
    const absolute = join(ROOT, repoPath)
    if (!existsSync(absolute)) return
    if (statSync(absolute).isDirectory()) {
      for (const entry of readdirSync(absolute).sort()) visit(`${repoPath}/${entry}`)
      return
    }
    if (/\.(mjs|js)$/.test(repoPath) && !repoPath.startsWith('test/fixtures/')) found.push(repoPath)
  }
  visit('test')
  return found
}

/** a top-level function declaration: a line at column 0 that opens a function */
const FUNCTION_DECLARATION = /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/

/**
 * The longest function in a module.
 *
 * A span runs from a top-level function declaration's line to the line before the
 * next top-level function declaration; the last one runs to the end of the file.
 * @param {string[]} lines - the module's lines.
 * @returns {{ name: string, span: number, start: number }|null} the widest span.
 */
function longestFunction(lines) {
  const starts = []
  lines.forEach((line, index) => {
    if (line.length > 0 && !/^\s/.test(line) && FUNCTION_DECLARATION.test(line)) starts.push(index)
  })
  if (starts.length === 0) return null
  let widest = null
  starts.forEach((start, position) => {
    const end = position + 1 < starts.length ? starts[position + 1] - 1 : lines.length - 1
    const span = end - start + 1
    if (widest === null || span > widest.span) {
      widest = { name: FUNCTION_DECLARATION.exec(lines[start])[1], span, start: start + 1 }
    }
  })
  return widest
}

// --- the fixture -----------------------------------------------------------------

let baseline = null
let baselineError = ''
try {
  baseline = JSON.parse(readText(BASELINE_PATH))
} catch (error) {
  baselineError = error instanceof Error ? error.message : String(error)
}
check('the recorded baseline is readable', baseline !== null, baselineError)

const modules = shippedModules()
const recorded = new Map((baseline?.modules ?? []).map((row) => [row.path, row]))
const allowlist = Array.isArray(baseline?.allowlist) ? baseline.allowlist : []

// the files under test/ that name each shipped module
const references = new Map()
for (const path of modules) {
  references.set(path, testFiles().filter((file) => readText(file).includes(path)))
}

// --- clause 1: every shipped module has a test reference -------------------------

const unreferenced = modules.filter(
  (path) => references.get(path).length === 0 && !allowlist.some((entry) => entry.module === path),
)
check(
  'every shipped module has a test reference',
  unreferenced.length === 0,
  unreferenced.map((path) => `${path} is named by no file under test/`).join('; '),
)

// --- clause 2: no shipped module exceeds its recorded line span -------------------

const overLine = []
for (const path of modules) {
  const row = recorded.get(path)
  if (row === undefined) continue
  const lines = toLines(readText(path)).length
  if (lines > row.lineSpan) overLine.push(`${path}: ${lines} lines > recorded ${row.lineSpan}`)
}
check(
  'no shipped module exceeds its recorded line span',
  baseline !== null && overLine.length === 0,
  baseline === null ? 'the baseline could not be read' : overLine.join('; '),
)

// --- clause 3: no module's longest function exceeds its recorded span -------------

const overFunction = []
for (const path of modules) {
  const row = recorded.get(path)
  if (row === undefined) continue
  const longest = longestFunction(toLines(readText(path)))
  if (longest === null) {
    if (row.longestFunction !== null) {
      overFunction.push(`${path}: the recorded longest function ${row.longestFunction.name} (${row.longestFunction.span}) is gone; the module measures no function now`)
    }
    continue
  }
  if (row.longestFunction === null) {
    overFunction.push(`${path}: the module now has a longest function ${longest.name} (${longest.span}); the baseline records none`)
    continue
  }
  if (longest.span > row.longestFunction.span) {
    overFunction.push(`${path}: ${longest.name} ${longest.span} lines > recorded ${row.longestFunction.span}`)
  }
}
check(
  'no module\'s longest function exceeds its recorded span',
  baseline !== null && overFunction.length === 0,
  baseline === null ? 'the baseline could not be read' : overFunction.join('; '),
)

// --- the fixture holds still ------------------------------------------------------

const missing = modules.filter((path) => !recorded.has(path))
check(
  'every shipped module has a recorded baseline entry',
  missing.length === 0,
  missing.map((path) => `${path} is not recorded in the baseline`).join('; '),
)

const stale = [...recorded.keys()].filter((path) => !modules.includes(path))
check(
  'every recorded baseline entry names a shipped module',
  stale.length === 0,
  stale.map((path) => `${path} is recorded but is not a shipped module`).join('; '),
)

const malformed = allowlist.filter(
  (entry) =>
    typeof entry?.module !== 'string' ||
    entry.module === '' ||
    typeof entry?.reason !== 'string' ||
    entry.reason.trim() === '',
)
check(
  'every allowlist entry names a shipped module and carries a reason',
  malformed.length === 0 && allowlist.every((entry) => modules.includes(entry.module)),
  malformed
    .map((entry) => `${JSON.stringify(entry.module)} has no reason`)
    .concat(allowlist.filter((entry) => !modules.includes(entry.module)).map((entry) => `${entry.module} is not a shipped module`))
    .join('; '),
)

const unneeded = allowlist.filter((entry) => (references.get(entry.module) ?? []).length > 0)
check(
  'every allowlist entry is still needed',
  unneeded.length === 0,
  unneeded.map((entry) => `${entry.module} has a reference now; the exception is stale`).join('; '),
)

const spansAreIntegers = (baseline?.modules ?? []).every(
  (row) =>
    Number.isInteger(row.lineSpan) &&
    row.lineSpan > 0 &&
    (row.longestFunction === null ||
      (Number.isInteger(row.longestFunction.span) && row.longestFunction.span > 0)),
)
check(
  'every recorded span is a positive integer',
  spansAreIntegers,
  'the baseline holds a span that is not a positive integer',
)

check(
  'the baseline names the method its spans were measured with',
  typeof baseline?.method === 'object' &&
    baseline.method !== null &&
    typeof baseline.method.source === 'string' &&
    baseline.method.source.trim() !== '',
  'the baseline does not name the method its spans were measured with',
)

const METHOD_RULES = ['shippedSet', 'lineCount', 'functionSpan', 'reference']
check(
  'the baseline records the rules the gate applies',
  Array.isArray(baseline?.method?.appliesToTheGate) &&
    METHOD_RULES.every((rule) => baseline.method.appliesToTheGate.includes(rule)),
  `the baseline does not name every rule the gate applies: ${METHOD_RULES.join(', ')}`,
)

check(
  'the baseline records when it was updated and by whom',
  typeof baseline?.updatedBy === 'string' &&
    baseline.updatedBy.trim() !== '' &&
    typeof baseline?.updatedAt === 'string' &&
    baseline.updatedAt.trim() !== '' &&
    typeof baseline === 'object' &&
    baseline !== null &&
    'previous' in baseline,
  'the baseline lacks updatedBy, updatedAt or previous',
)

const gateSource = readFileSync(fileURLToPath(import.meta.url), 'utf8')
const importedSpecifiers = [...gateSource.matchAll(/(?:from|import)\s*['"]([^'"]+)['"]/g)].map(
  (match) => match[1],
)
const importedTools = importedSpecifiers.filter((specifier) => specifier.startsWith(TOOL_DIR))
check(
  'the gate measures the tree itself and imports no tool',
  importedTools.length === 0,
  `the gate imports ${importedTools.join(', ')}; the gate must measure the tree itself`,
)

// --- the report -------------------------------------------------------------------

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
