/**
 * Behavioural suite for the style tool's REPORT — the defect round's fixes.
 *
 * The suite proves five things about the report the tool prints:
 *
 *   1. the Python naming clause judges a module-scope name by the constant
 *      form, so a compliant module-level constant is not a violation;
 *   2. one report names every file in ONE path base — the path of a measured
 *      file is the path its finding carries and the path its refusal carries;
 *   3. the file walk skips the directories and the files that hold no source,
 *      and the report names none of them;
 *   4. the report carries the refusals as a list beside the findings, and the
 *      oracle's reason says how many files the compiler refused on, which
 *      files, and what it said about them;
 *   5. the Java clause about underscores says what it decides, and the tool
 *      does it: an underscored type is java#15#1's violation and not
 *      java#15#2's, an underscored method is java#15#2's and not java#15#1's,
 *      and a `static final` constant is neither's.
 *
 * The fixtures are throwaway trees under the system temp directory, written
 * by this suite and removed afterwards.  The tool is run as a child process,
 * the way a user runs it, with the working directory set to the fixtures'
 * parent so the report's path base is a relative one.
 *
 * An arm is a part of the suite that needs a compiler to answer.  The suite
 * says which arms ran and which were skipped, and why: a skipped arm proves
 * nothing, and the line says so.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/style-report.test.mjs
 * or with any Node: npm test
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { RULES } from '../tools/code-style/rules.mjs'
import { adoptHostRuntime } from './lib/host-interpreter.mjs'

const checks = []
let failures = 0

// The naming clauses are decided by a compiler. The host ships an interpreter
// beside its own tools, and the suite adopts that payload, so the arm measures
// the naming clause instead of naming a toolchain it did not find.
adoptHostRuntime()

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
 * Print one arm of the suite: whether it ran, and why.
 * @param {string} name - the arm's name.
 * @param {boolean} ran - whether the arm ran.
 * @param {string} why - why it ran, or why it did not.
 * @returns {void}
 */
function arm(name, ran, why) {
  console.log(`SUITE ARM: ${name} = ${ran ? 'RAN' : 'SKIPPED'} — ${why}`)
}

/** the tool under test */
const CLI_PATH = fileURLToPath(new URL('../tools/code-style/check.mjs', import.meta.url))

/** the throwaway trees the fixtures live in */
const workspace = mkdtempSync(join(tmpdir(), 'swarm-style-report-'))

/**
 * Run the tool as a child process, the way a user runs it.
 *
 * The working directory is the fixtures' parent, so the paths the report
 * carries are relative to it — the base the report must speak.
 *
 * @param {string[]} args - the arguments after the script name.
 * @returns {{status: number, stdout: string, stderr: string}} the run.
 */
function run(args) {
  const env = { ...process.env }
  // Under Electron-as-node the child is the host binary; without this it would
  // open the app instead of running the script.
  if (process.versions.electron !== undefined) env.ELECTRON_RUN_AS_NODE = '1'
  const result = spawnSync(process.execPath, [CLI_PATH, ...args], {
    encoding: 'utf8',
    env,
    cwd: workspace,
  })
  return {
    status: result.status === null ? 1 : result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  }
}

/**
 * The report of a run, as JSON.
 * @param {string[]} args - the arguments after the script name.
 * @returns {{status: number, stdout: string, stderr: string, report: object|null}}
 *   the run and its parsed report.
 */
function runJson(args) {
  const result = run([...args, '--json'])
  let report = null
  try {
    report = JSON.parse(result.stdout)
  } catch {
    report = null
  }
  return { ...result, report }
}

/**
 * Write one fixture file.
 * @param {string} path - the path, relative to the workspace.
 * @param {string} source - the file's text.
 * @returns {void}
 */
function write(path, source) {
  const full = join(workspace, path)
  mkdirSync(join(full, '..'), { recursive: true })
  writeFileSync(full, source, 'utf8')
}

// 1 — the Python module-scope names: a compliant constant, a variable that is
// not snake_case, and the names between them.
write(
  'names/names.py',
  [
    'PROJECT_ROOT = 3',
    '_SENTENCE_BOUNDARY = "."',
    'LIMIT = compute()',
    'x = 5',
    'ProjectRoot = 1',
    '',
  ].join('\n'),
)

// 2 — one base: a file with a finding, and a file the compiler refuses.
write('base/good.py', 'def BadName():\n    return 1\n')
write('base/broken.py', 'def parse(\n    value\n')

// 3 — the noise the walk skips, and the one real source file beside it.
write('noise/real.py', 'def ok():\n    return 1\n')
write('noise/__pycache__/x.pyc', 'not python at all\n')
write('noise/.venv/lib/x.py', 'def hidden():\n    return 1\n')
write('noise/node_modules/p/i.js', 'const x = 1\n')
write('noise/.pytest_cache/c/x.py', 'def cached():\n    return 1\n')
write('noise/.git/config', '[core]\n')

// 4 — the Java naming clauses: an underscored type, an underscored method and a
// `static final` constant.  The second file is in the same package: the Java
// front end's answer names every file of the package, so the pass must report
// one declaration once.
write(
  'java/Helper.java',
  [
    '/**',
    ' * A helper.',
    ' */',
    'public class Helper {',
    '    /** The largest size. */',
    '    public static final int MAX_SIZE = 10;',
    '}',
    '',
  ].join('\n'),
)
write(
  'java/Greeter_Tool.java',
  [
    '/**',
    ' * A greeter.',
    ' */',
    'public class Greeter_Tool {',
    '    /** The largest size. */',
    '    public static final int MAX_SIZE = 10;',
    '',
    '    /**',
    '     * Do the work.',
    '     */',
    '    public void do_work() {',
    '    }',
    '}',
    '',
  ].join('\n'),
)

// --- R-FIX-1: the module-scope name is judged by the constant form.
const namesRun = runJson(['names'])
const namesReport = namesRun.report
const namesOracle = (namesReport?.oracles ?? []).find((oracle) => oracle.language === 'python')
const pythonRan = namesOracle?.oracle === 'compiler'
const pythonNaming = (namesReport?.findings ?? []).find((group) => group.ruleId === 'python#15#1')
const namingLocations = pythonNaming?.locations ?? []
if (pythonRan) {
  check(
    'a module-scope name in the constant form is not a violation, and one that is not is',
    namingLocations.length === 1,
    JSON.stringify(namingLocations),
  )
  check(
    "the one violation names the module-scope variable that is not snake_case",
    namingLocations[0]?.message === "variable 'ProjectRoot' is not snake_case",
    JSON.stringify(namingLocations),
  )
  for (const name of ['PROJECT_ROOT', '_SENTENCE_BOUNDARY', 'LIMIT', 'x']) {
    check(
      `the module-scope name '${name}' is not reported`,
      !namingLocations.some((location) => location.message.includes(`'${name}'`)),
      JSON.stringify(namingLocations),
    )
  }
}

// --- R-FIX-2: one report, one path base.
const baseRun = runJson(['base'])
const baseReport = baseRun.report
const measuredPaths = (baseReport?.measured ?? []).map((file) => file.path)
const locationPaths = (baseReport?.findings ?? [])
  .flatMap((group) => group.locations)
  .map((location) => location.path)
const refusedPaths = (baseReport?.refused ?? []).map((entry) => entry.path)
const everyPath = [...measuredPaths, ...locationPaths, ...refusedPaths]
check(
  'every path in the report is relative to the working directory',
  everyPath.length > 0 &&
    everyPath.every((path) => !/^[A-Za-z]:/.test(path) && !path.startsWith('/')),
  JSON.stringify(everyPath),
)
const goodPath = measuredPaths.find((path) => path.endsWith('good.py'))
const locationPath = locationPaths.find((path) => path.endsWith('good.py'))
check(
  'the path of a measured file is the path its finding carries',
  goodPath !== undefined && goodPath === locationPath,
  JSON.stringify({ goodPath, locationPath }),
)
if (pythonRan) {
  const brokenPath = measuredPaths.find((path) => path.endsWith('broken.py'))
  const refusalPath = refusedPaths.find((path) => path.endsWith('broken.py'))
  check(
    'the path of a refused file is the path the file carries',
    brokenPath !== undefined && brokenPath === refusalPath,
    JSON.stringify({ brokenPath, refusalPath }),
  )
}

// --- R-FIX-3: the walk skips the noise.
const noiseRun = runJson(['noise'])
const noiseReport = noiseRun.report
const noiseMeasured = (noiseReport?.measured ?? []).map((file) => file.path)
const noisePaths = [
  ...noiseMeasured,
  ...(noiseReport?.notMeasured?.files ?? []).map((file) => file.path),
  ...(noiseReport?.refused ?? []).map((entry) => entry.path),
]
check(
  'the walk measures the real source file and nothing else',
  noiseMeasured.length === 1 && noiseMeasured[0].endsWith('real.py'),
  JSON.stringify(noiseMeasured),
)
check(
  'the report names none of the noise',
  !noisePaths.some((path) =>
    /__pycache__|\.venv|node_modules|\.pytest_cache|\.git|\.pyc/.test(path),
  ),
  JSON.stringify(noisePaths),
)

// --- R-FIX-8: the report carries the refusals.
if (pythonRan) {
  const refusals = baseReport?.refused ?? []
  check(
    'the report carries a refused list, one entry per refused file',
    Array.isArray(refusals) && refusals.length === 1,
    JSON.stringify(refusals),
  )
  const refusal = refusals[0]
  check(
    'the refusal names the file and the refusal message',
    typeof refusal?.path === 'string' &&
      refusal.path.endsWith('broken.py') &&
      typeof refusal?.reason === 'string' &&
      refusal.reason.length > 0,
    JSON.stringify(refusal),
  )
  const baseOracle = (baseReport?.oracles ?? []).find((oracle) => oracle.language === 'python')
  check(
    "the oracle's reason names how many files the compiler refused on, which file, and what it said",
    baseOracle?.reason === `the compiler refused on 1 of 2 files (${refusal?.path}): ${refusal?.reason}`,
    JSON.stringify(baseOracle),
  )
  const baseText = run(['base'])
  check(
    'the text report shows the refusal beside the findings',
    baseText.stdout.includes('REFUSED') &&
      baseText.stdout.includes('broken.py') &&
      typeof refusal?.reason === 'string' &&
      baseText.stdout.includes(refusal.reason),
    baseText.stdout.slice(0, 400),
  )
}

// --- R-FIX-9: the Java clause about underscores says what it decides, and the
// tool does it.
const javaRule = RULES.find((rule) => rule.id === 'java#15#1')
const underscoreRule = RULES.find((rule) => rule.id === 'java#15#2')
check(
  "java#15#1's clause names the method and the field as the declarations the underscore clause owns, and keeps the type",
  /in a method or a field is/.test(javaRule?.decides ?? '') &&
    /a type that holds an underscore is this one's/.test(javaRule?.decides ?? ''),
  javaRule?.decides,
)
check(
  "java#15#2's clause still names the method and the field, and exempts the constants",
  /a method or a field/.test(underscoreRule?.decides ?? '') &&
    /constants are exempt/.test(underscoreRule?.decides ?? ''),
  underscoreRule?.decides,
)
const javaRun = runJson(['java'])
const javaReport = javaRun.report
const javaOracle = (javaReport?.oracles ?? []).find((oracle) => oracle.language === 'java')
const javaRan = javaOracle?.oracle === 'compiler'
if (javaRan) {
  const javaGroups = new Map(
    (javaReport?.findings ?? []).map((group) => [group.ruleId, group.locations]),
  )
  const javaNaming = javaGroups.get('java#15#1') ?? []
  const javaUnderscore = javaGroups.get('java#15#2') ?? []
  check(
    "an underscored type is reported under java#15#1",
    javaNaming.some((location) => location.message === "type 'Greeter_Tool' is not PascalCase"),
    JSON.stringify(javaNaming),
  )
  check(
    'no java#15#2 finding names the underscored type',
    !javaUnderscore.some((location) => location.message.includes('Greeter_Tool')),
    JSON.stringify(javaUnderscore),
  )
  check(
    "an underscored method is reported under java#15#2",
    javaUnderscore.some((location) => location.message === "method 'do_work' holds an underscore"),
    JSON.stringify(javaUnderscore),
  )
  check(
    'no java#15#1 finding names the underscored method',
    !javaNaming.some((location) => location.message.includes('do_work')),
    JSON.stringify(javaNaming),
  )
  check(
    'a static final constant is reported under neither clause',
    !javaNaming.some((location) => location.message.includes('MAX_SIZE')) &&
      !javaUnderscore.some((location) => location.message.includes('MAX_SIZE')),
    JSON.stringify({ javaNaming, javaUnderscore }),
  )
  check(
    'a declaration the package answer covered is reported once',
    javaNaming.filter((location) => location.message.includes('Greeter_Tool')).length === 1 &&
      javaUnderscore.filter((location) => location.message.includes('do_work')).length === 1,
    JSON.stringify({ javaNaming, javaUnderscore }),
  )
}

arm(
  'python',
  pythonRan,
  pythonRan
    ? 'the compiler answered for the python fixture'
    : 'the compiler answered no python fixture, so the naming clause was not measured semantically',
)
arm(
  'java',
  javaRan,
  javaRan
    ? 'the compiler answered for the java fixture'
    : 'the compiler answered no java fixture, so the naming clauses were not measured semantically',
)

rmSync(workspace, { recursive: true, force: true })

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
