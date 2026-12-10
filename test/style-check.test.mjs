/**
 * Behavioural suite for tools/code-style/check.mjs — the style measurement.
 *
 * The tool measures a tree against the style rules the corpus carries
 * (skills/swarm-engineering/languages/*.md, section 15) and reports what it
 * did not measure.  The suite proves the four things the measurement has to
 * get right:
 *
 *   1. every decided rule fires on a fixture built to break it, and fires
 *      only that rule — a detector that reports the wrong rule is a
 *      measurement that lies about its own subject;
 *   2. a clean tree measures clean, and the tool says so with exit 0;
 *   3. a rule that has moved in the corpus stops the measurement (exit 2),
 *      and so does a corpus that cannot be read;
 *   4. the tool writes nothing: the tree it measured is byte for byte the
 *      tree it was given.
 *
 * The fixtures are throwaway trees under the system temp directory, written
 * by this suite and removed afterwards.  The corpus is the repository's own:
 * the drift proof copies it, edits one bullet, and points the tool at the
 * copy through STYLE_CHECK_CRAFT_DIR.
 *
 * The shipped modules this suite covers:
 *   tools/code-style/rules.mjs
 *   tools/code-style/detectors.mjs
 *   tools/code-style/check.mjs
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/style-check.test.mjs
 * or with any Node: npm test
 */
import { spawnSync } from 'node:child_process'
import {
  mkdtempSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { LANGUAGES, NOT_DECIDED, RULES } from '../tools/code-style/rules.mjs'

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

/** the tool under test */
const CLI_PATH = fileURLToPath(new URL('../tools/code-style/check.mjs', import.meta.url))
/** the repository root, where the corpus lives */
const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))

/**
 * Run the tool as a child process, the way a user runs it.
 * @param {string[]} args - the arguments after the script name.
 * @param {object} [extraEnv] - environment the child gets on top of ours.
 * @returns {{ status: number, stdout: string, stderr: string }}
 *   the exit status and both streams.
 */
function run(args, extraEnv = {}) {
  const env = { ...process.env, ...extraEnv }
  // Under Electron-as-node the child is the host binary; without this it would
  // open the app instead of running the script.
  if (process.versions.electron !== undefined) env.ELECTRON_RUN_AS_NODE = '1'
  const result = spawnSync(process.execPath, [CLI_PATH, ...args], { encoding: 'utf8', env })
  return {
    status: result.status === null ? 1 : result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  }
}

/**
 * The report of a run, as JSON.
 * @param {string[]} args - the arguments after the script name.
 * @param {object} [extraEnv] - environment the child gets on top of ours.
 * @returns {{ status: number, stdout: string, stderr: string, report: object|null }}
 *   the run and its parsed report.
 */
function runJson(args, extraEnv = {}) {
  const result = run([...args, '--json'], extraEnv)
  let report = null
  try {
    report = JSON.parse(result.stdout)
  } catch {
    report = null
  }
  return { ...result, report }
}

/**
 * The tree under `dir`, as a text a run cannot change by reading.
 * @param {string} dir - the directory to snapshot.
 * @returns {string} the snapshot.
 */
function snapshot(dir) {
  const entries = []
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      const full = join(current, entry.name)
      if (entry.isDirectory()) {
        walk(full)
        continue
      }
      const stats = statSync(full)
      entries.push(`${relative(dir, full)}:${stats.size}:${stats.mtimeMs}`)
    }
  }
  walk(dir)
  return entries.join('\n')
}

const workspace = mkdtempSync(join(tmpdir(), 'swarm-style-check-'))
const corpusRoot = mkdtempSync(join(tmpdir(), 'swarm-style-corpus-'))

/**
 * Write one fixture file.
 * @param {string} dir - the directory, relative to the workspace.
 * @param {string} file - the file name.
 * @param {string} source - the file's text.
 * @returns {string} the directory's absolute path.
 */
function writeFixture(dir, file, source) {
  const full = join(workspace, dir)
  mkdirSync(full, { recursive: true })
  writeFileSync(join(full, file), source, 'utf8')
  return full
}

/**
 * The fixtures: one per decided rule, each breaking exactly that rule.
 *
 * `lines` are the lines the findings must point at — the measurement has to
 * point at the offending line, not merely count a violation.
 */
const FIXTURES = [
  {
    id: 'python#15#1',
    dir: 'python-names',
    file: 'names.py',
    lines: [4],
    source: `"""A module."""


def parsePort():
    """Parse the port."""
    return 1
`,
  },
  {
    id: 'python#15#2',
    dir: 'python-mangled',
    file: 'mangled.py',
    lines: [4],
    source: `"""A module."""


def __parse():
    """Parse."""
    return 1
`,
  },
  {
    id: 'python#15#3',
    dir: 'python-undocumented',
    file: 'undocumented.py',
    lines: [1],
    source: `def parse_port():
    return 1
`,
  },
  {
    id: 'typescript#15#1',
    dir: 'typescript-names',
    file: 'names.ts',
    lines: [4],
    source: `/**
 * ParseValue parses the value.
 */
export function ParseValue(): number {
  return 1
}
`,
  },
  {
    id: 'typescript#15#3',
    dir: 'typescript-undocumented',
    file: 'undocumented.ts',
    lines: [1],
    source: `export function parseValue(): number {
  return 1
}
`,
  },
  {
    id: 'java#15#1',
    dir: 'java-names',
    file: 'Names.java',
    lines: [5],
    source: `/**
 * The server.
 */
public class Server {
    public static final int maxPort = 1;
}
`,
  },
  {
    id: 'java#15#2',
    dir: 'java-underscore',
    file: 'Underscore.java',
    lines: [5],
    source: `/**
 * The server.
 */
public class Server {
    private int parse_port;
}
`,
  },
  {
    id: 'java#15#3',
    dir: 'java-unjavadoc',
    file: 'Unjavadoc.java',
    lines: [1, 2],
    source: `public class Server {
    public void parse() {
    }
}
`,
  },
  {
    id: 'go#15#1',
    dir: 'go-underscore',
    file: 'underscore.go',
    lines: [4],
    source: `package server

// parse_value reads the value.
func parse_value() int {
\treturn 0
}
`,
  },
  {
    id: 'go#15#2',
    dir: 'go-package',
    file: 'package.go',
    lines: [1],
    source: `package my_server

// Parse reads the value.
func Parse() int {
\treturn 0
}
`,
  },
  {
    id: 'go#15#3',
    dir: 'go-doc',
    file: 'doc.go',
    lines: [4],
    source: `package server

// This reads the value.
func Parse() int {
\treturn 0
}
`,
  },
  {
    id: 'go#15#5',
    dir: 'go-receiver',
    file: 'receiver.go',
    lines: [9],
    source: `package server

// Read reads the value.
func (s *Server) Read() int {
\treturn 0
}

// Write writes the value.
func (t *Server) Write() int {
\treturn 0
}
`,
  },
  {
    id: 'go#15#6',
    dir: 'go-embedded',
    file: 'embedded.go',
    lines: [5],
    source: `package server

// Server serves the requests.
type Server struct {
\tBase
}
`,
  },
  {
    id: 'rust#15#1',
    dir: 'rust-names',
    file: 'names.rs',
    lines: [2],
    source: `/// ParseValue parses the value.
pub fn ParseValue() -> i32 {
    1
}
`,
  },
  {
    id: 'rust#15#3',
    dir: 'rust-undocumented',
    file: 'undocumented.rs',
    lines: [1],
    source: `pub fn parse_value() -> i32 {
    1
}
`,
  },
]

/** The clean tree: one file per language, each free of every decided rule. */
const CLEAN = {
  'clean.py': `"""A module that breaks nothing."""


class Server:
    """A server."""

    def parse_port(self, port: int) -> int:
        """Parse the port."""
        return port


def parse_port(port: int) -> int:
    """Parse the port."""
    return port
`,
  'clean.ts': `/**
 * A server.
 */
export class Server {
  /** Parse the port. */
  parsePort(port: number): number {
    return port
  }
}

/**
 * Parse the port.
 */
export function parsePort(port: number): number {
  return port
}
`,
  'Clean.java': `/**
 * A server.
 */
public class Server {
    /** The maximum port. */
    public static final int MAX_PORT = 1;

    /**
     * Parse the port.
     */
    public int parsePort(int port) {
        return port;
    }
}
`,
  'clean.go': `package server

// Server serves the requests.
type Server struct {
\tport int
}

// Parse reads the port.
func (s *Server) Parse() int {
\treturn s.port
}

// Run starts the server.
func (s *Server) Run() error {
\treturn nil
}
`,
  'clean.rs': `/// The server configuration.
pub struct Config {
    /// The port.
    pub port: u16,
}

/// Parse the port.
pub fn parse_port(port: u16) -> u16 {
    port
}

/// The maximum port.
pub const MAX_PORT: u16 = 65535;
`,
  'skipped.js': `export function skipped() {
  return 1
}
`,
}

const cleanDir = join(workspace, 'clean')
mkdirSync(cleanDir, { recursive: true })
for (const [name, source] of Object.entries(CLEAN)) {
  writeFileSync(join(cleanDir, name), source, 'utf8')
}

// 1 — every decided rule fires on a fixture built to break it
for (const fixture of FIXTURES) {
  const dir = writeFixture(fixture.dir, fixture.file, fixture.source)
  const result = runJson([dir])
  check(
    `the ${fixture.id} fixture is measured`,
    result.status === 1 && result.report !== null,
    `exit ${result.status}: ${result.stderr}`,
  )
  if (result.report === null) continue
  const ids = [...new Set(result.report.findings.map((finding) => finding.ruleId))]
  check(
    `the ${fixture.id} fixture fires only its own rule`,
    ids.length === 1 && ids[0] === fixture.id,
    ids.join(','),
  )
  const lines = [
    ...new Set(result.report.findings.flatMap((finding) => finding.locations.map((l) => l.line))),
  ].sort((a, b) => a - b)
  check(
    `the ${fixture.id} finding points at the offending line`,
    JSON.stringify(lines) === JSON.stringify(fixture.lines),
    `${JSON.stringify(lines)} against ${JSON.stringify(fixture.lines)}`,
  )
  const located = result.report.findings.every((finding) =>
    finding.locations.every(
      (location) => location.path.endsWith(fixture.file) && location.column >= 1,
    ),
  )
  check(`the ${fixture.id} finding names the file and a column`, located, 'no location')
}

// 2 — the clean tree measures clean
const cleanRun = runJson([cleanDir])
check('the clean tree measures with no findings', cleanRun.status === 0, `exit ${cleanRun.status}: ${cleanRun.stderr}`)
check('the clean tree reports no findings', cleanRun.report?.findings.length === 0, JSON.stringify(cleanRun.report?.findings))
check(
  'the clean tree measures one file per language',
  cleanRun.report?.measured.length === 5,
  `${cleanRun.report?.measured.length} files`,
)
check(
  'a file the corpus has no rule set for is not measured',
  cleanRun.report?.notMeasured.files.some((file) => file.path.endsWith('skipped.js')),
  JSON.stringify(cleanRun.report?.notMeasured.files),
)
check(
  'a file the corpus has no rule set for says why',
  cleanRun.report?.notMeasured.files.some((file) => file.reason.includes('JavaScript')),
  JSON.stringify(cleanRun.report?.notMeasured.files),
)
check(
  'the rules the tool leaves open are named in the report',
  cleanRun.report?.notMeasured.rules.length === NOT_DECIDED.length,
  `${cleanRun.report?.notMeasured.rules.length} of ${NOT_DECIDED.length}`,
)
check(
  'every rule the tool implements is a rule the corpus carries',
  RULES.every((rule) => cleanRun.report?.notMeasured.rules.every((open) => open.id !== rule.id)),
  'a decided rule is listed as open',
)

// 3 — the text report says what it did
const textRun = run([cleanDir])
for (const marker of ['STYLE MEASUREMENT', 'CORPUS:', 'MEASURED:', 'FINDINGS:', 'NOT MEASURED']) {
  check(`the text report carries '${marker}'`, textRun.stdout.includes(marker), textRun.stdout.slice(0, 200))
}
check('the text report names the skipped file', textRun.stdout.includes('skipped.js'), textRun.stdout)
check(
  'the text report names the open rules',
  NOT_DECIDED.every((rule) => textRun.stdout.includes(rule.id)),
  'an open rule is missing',
)

// 4 — the tool writes nothing
const before = snapshot(cleanDir)
run([cleanDir])
check('the measured tree is unchanged by the run', snapshot(cleanDir) === before, 'the tree moved')
const redDir = join(workspace, 'go-underscore')
const beforeRed = snapshot(redDir)
const redRun = run([redDir])
check('a run that finds still writes nothing', snapshot(redDir) === beforeRed, 'the tree moved')
check('a run that finds exits 1', redRun.status === 1, `exit ${redRun.status}`)

// 5 — the refusals
const missing = run([join(workspace, 'no-such-tree')])
check('a missing path exits 2', missing.status === 2, `exit ${missing.status}`)
check('a missing path says which path', missing.stderr.includes('no such path'), missing.stderr)
check('a missing path prints no report', missing.stdout.trim() === '', missing.stdout)

const noArgs = run([])
check('no path exits 2', noArgs.status === 2, `exit ${noArgs.status}`)
check('no path says so', noArgs.stderr.includes('no path to measure'), noArgs.stderr)

const badOption = run(['--nonsense'])
check('an unknown option exits 2', badOption.status === 2, `exit ${badOption.status}`)
check('an unknown option names the option', badOption.stderr.includes('unknown option'), badOption.stderr)

const help = run(['--help'])
check('--help exits 0', help.status === 0, `exit ${help.status}`)
check('--help prints the usage', help.stderr.includes('usage:'), help.stderr)

// 6 — the corpus that cannot be read refuses the measurement
const emptyCorpus = mkdtempSync(join(tmpdir(), 'swarm-style-empty-'))
const unreadable = run([cleanDir], { STYLE_CHECK_CRAFT_DIR: emptyCorpus })
check('an unreadable corpus exits 2', unreadable.status === 2, `exit ${unreadable.status}`)
check(
  'an unreadable corpus says why',
  unreadable.stderr.includes('the corpus cannot be read'),
  unreadable.stderr,
)
check('an unreadable corpus prints no report', unreadable.stdout.trim() === '', unreadable.stdout)

// 7 — the corpus that moved refuses the measurement
const languagesDir = join(corpusRoot, 'skills', 'swarm-engineering', 'languages')
mkdirSync(languagesDir, { recursive: true })
for (const spec of Object.values(LANGUAGES)) {
  const source = join(REPO_ROOT, 'skills', 'swarm-engineering', 'languages', spec.craft)
  writeFileSync(join(languagesDir, spec.craft), readFileSync(source, 'utf8'), 'utf8')
}
const pythonCorpus = join(languagesDir, 'python.md')
const corpusText = readFileSync(pythonCorpus, 'utf8')

// 8 — the corpus that is whole measures
const whole = run([cleanDir], { STYLE_CHECK_CRAFT_DIR: corpusRoot })
check('the corpus copy measures when it is whole', whole.status === 0, `exit ${whole.status}: ${whole.stderr}`)

// 7 — the corpus that moved refuses the measurement
const sectionStart = corpusText.indexOf('## 15.')
check('the corpus carries the style section', sectionStart !== -1, 'section 15 not found')
const beforeSection = corpusText.slice(0, sectionStart)
const sectionText = corpusText.slice(sectionStart)
const editedSection = sectionText.replace('PEP 8:', 'PEP 8 edited:')
check(
  'the corpus copy carries an edited bullet',
  editedSection !== sectionText && editedSection.includes('PEP 8 edited:'),
  'the bullet was not edited',
)
writeFileSync(pythonCorpus, `${beforeSection}${editedSection}`, 'utf8')
const drifted = run([cleanDir], { STYLE_CHECK_CRAFT_DIR: corpusRoot })
check('a rule that moved exits 2', drifted.status === 2, `exit ${drifted.status}`)
check('a rule that moved is named', drifted.stderr.includes('drift: python#15#1'), drifted.stderr)
check('a rule that moved says what it expected', drifted.stderr.includes('expected:'), drifted.stderr)
check(
  'a rule that moved says nothing was measured',
  drifted.stderr.includes('the rules moved; nothing was measured'),
  drifted.stderr,
)
check('a rule that moved prints no report', drifted.stdout.trim() === '', drifted.stdout)

rmSync(workspace, { recursive: true, force: true })
rmSync(corpusRoot, { recursive: true, force: true })
rmSync(emptyCorpus, { recursive: true, force: true })

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
