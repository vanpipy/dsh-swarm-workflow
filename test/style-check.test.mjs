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
 *   5. the clauses the corpus names are decided by the compiler, and the
 *      report says which oracle decided what: a violation both passes see is
 *      reported once, a compiler finding says why, and a toolchain that is
 *      missing is named.
 *
 * The fixtures are throwaway trees under the system temp directory, written
 * by this suite and removed afterwards.  The corpus is the repository's own:
 * the drift proof copies it, edits one bullet, and points the tool at the
 * copy through STYLE_CHECK_CRAFT_DIR.
 *
 * The shipped modules this suite covers:
 *   tools/code-style/rules.mjs
 *   tools/code-style/detectors.mjs
 *   tools/code-style/semantic.mjs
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
import { adoptHostRuntime } from './lib/host-interpreter.mjs'

const checks = []
let failures = 0

// The clauses the corpus names are decided by a compiler. The host ships an
// interpreter beside its own tools, and the suite adopts that payload, so the
// measurement asks the compiler instead of naming a toolchain it did not find.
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
    file: 'Server.java',
    lines: [5],
    oracle: 'compiler',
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
    file: 'Server.java',
    lines: [5],
    oracle: 'compiler',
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
    file: 'Server.java',
    lines: [1, 2],
    oracle: 'compiler',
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

  // The semantic fixtures: every one of them is a thing the TEXT pass cannot
  // see, so the only oracle that can decide them is the compiler.  The
  // `oracle` field names the oracle the report must attribute them to.

  {
    id: 'java#15#1',
    dir: 'java-interface-method',
    file: 'Probe.java',
    lines: [13],
    oracle: 'compiler',
    source: `package probe;

/**
 * The probe.
 */
public interface Probe {
    /**
     * Parse the port.
     *
     * @param text the text to parse
     * @return the parsed port
     */
    int ParsePort(String text);
}
`,
  },
  {
    id: 'java#15#1',
    dir: 'java-interface-field',
    file: 'Probe.java',
    lines: [8],
    oracle: 'compiler',
    source: `package probe;

/**
 * The probe.
 */
public interface Probe {
    /** The maximum port. */
    int maxPort = 80;
}
`,
  },
  {
    id: 'java#15#1',
    dir: 'java-two-line-signature',
    file: 'Probe.java',
    lines: [13],
    oracle: 'compiler',
    source: `package probe;

/**
 * The probe.
 */
public class Probe {
    /**
     * Parse the port.
     *
     * @param text the text to parse
     * @return the parsed port
     */
    public int ParsePort(
            String text) {
        return 0;
    }
}
`,
  },
  {
    id: 'java#15#3',
    dir: 'java-doc-other',
    file: 'Probe.java',
    lines: [13],
    oracle: 'compiler',
    source: `package probe;

/**
 * The probe.
 */
public class Probe {
    /**
     * Parse the port.
     */
    public void other() {
    }

    public void parse() {
    }
}
`,
  },
  {
    id: 'go#15#1',
    dir: 'go-parameter',
    file: 'probe.go',
    lines: [4],
    oracle: 'compiler',
    source: `package probe

// Parse parses the value.
func Parse(parse_value string) int {
\treturn 0
}
`,
  },
  {
    id: 'go#15#1',
    dir: 'go-local',
    file: 'probe.go',
    lines: [5],
    oracle: 'compiler',
    source: `package probe

// Parse parses the value.
func Parse() int {
\tlocal_value := 0
\treturn local_value
}
`,
  },
  {
    id: 'go#15#5',
    dir: 'go-receiver-files',
    file: 'write.go',
    lines: [4],
    oracle: 'compiler',
    extra: {
      'server.go': `package probe

// Server is the server.
type Server struct {
}

// Read reads the value.
func (d *Server) Read() int {
\treturn 0
}
`,
    },
    source: `package probe

// Write writes the value.
func (dog *Server) Write(value int) {
}
`,
  },
  {
    id: 'go#15#5',
    dir: 'go-receiver-one-file',
    file: 'receiver.go',
    lines: [13],
    oracle: 'compiler',
    source: `package probe

// Server is the server.
type Server struct {
}

// Read reads the value.
func (d *Server) Read() int {
\treturn 0
}

// Write writes the value.
func (dog *Server) Write() int {
\treturn 0
}
`,
  },
  // The constant half of python#15#1 has no fixture here, and that is the
  // clause's own doing: a name in the constant form IS the constant, and the
  // constant form is the tool's own `isUpperSnakeCase` -- an upper-case name --
  // so a constant is `UPPER_CASE` by construction and no constant can violate
  // the clause.  The clause is pinned from the other side instead: a compliant
  // module-level constant is not reported (see CLEAN_FIXTURES, 'a module-scope
  // name in the constant form is the constant and passes').
  {
    // A module-scope name that is not the constant form is a VARIABLE, and the
    // variable clause is snake_case: `parsePort` breaks it.
    id: 'python#15#1',
    dir: 'python-variable',
    file: 'probe.py',
    lines: [3],
    oracle: 'compiler',
    source: `"""A module."""

parsePort = DEFAULT_PORT
`,
  },
  {
    // The corpus routes the docstring's truth to `shared#3#67` and leaves
    // `python#15#4` open (its reason names the rule that decides the clause),
    // so this violation is measured under `shared#3#67`.
    id: 'shared#3#67',
    dir: 'python-docstring',
    file: 'probe.py',
    lines: [4],
    oracle: 'compiler',
    source: `"""A module."""


def parse_port(text):
    """Parse the port.

    :param value: the value to parse
    :return: the parsed port
    """
    return 1
`,
  },
  {
    id: 'shared#3#66',
    dir: 'comment-java',
    file: 'Probe.java',
    lines: [11],
    oracle: 'compiler',
    source: `package probe;

/**
 * The probe.
 */
public class Probe {
    /**
     * Parse the port.
     */
    public void parse() {
        // int x = 1;

        // TODO: fix
    }
}
`,
  },
  {
    id: 'shared#3#66',
    dir: 'comment-go',
    file: 'probe.go',
    lines: [5],
    oracle: 'compiler',
    source: `package probe

// Parse parses the value.
func Parse() int {
\t// x := 1

\t// TODO: fix
\treturn 0
}
`,
  },
  {
    id: 'shared#3#66',
    dir: 'comment-python',
    file: 'probe.py',
    lines: [6],
    oracle: 'compiler',
    source: `"""A module."""


def parse_port(text):
    """Parse the port."""
    # x = 1

    # TODO: fix
    return 1
`,
  },
]

/**
 * The fixtures that must measure clean, each of them a thing the TEXT pass
 * cannot decide: a javadoc an annotation separates from its method, a
 * docstring that names the parameters the signature has, a comment that is
 * prose.  A clean verdict here is the compiler's, not the text pass's
 * silence.
 */
const CLEAN_FIXTURES = [
  {
    name: "a javadoc an annotation separates from its method is still that method's javadoc",
    id: 'java#15#3',
    dir: 'java-doc-override',
    file: 'Probe.java',
    source: `package probe;

/**
 * The probe.
 */
public class Probe {
    /**
     * Parse the port.
     */
    @Override
    public String toString() {
        return "";
    }
}
`,
  },
  {
    name: 'a docstring that names the parameters the signature has is clean',
    id: 'python#15#4',
    dir: 'python-docstring-clean',
    file: 'probe.py',
    source: `"""A module."""


def parse_port(text):
    """Parse the port.

    :param text: the text to parse
    :return: the parsed port
    """
    return 1
`,
  },
  {
    name: 'a module-scope name in the constant form is the constant and passes',
    id: 'python#15#1',
    dir: 'python-constant-clean',
    file: 'probe.py',
    source: `"""A module."""

MAX_PORT = 80
_INTERNAL_LIMIT = 1
`,
  },
  {
    name: 'a java comment that is prose is clean',
    id: 'shared#3#66',
    dir: 'comment-prose-java',
    file: 'Probe.java',
    source: `package probe;

/**
 * The probe.
 */
public class Probe {
    /**
     * Parse the port.
     */
    public void parse() {
        // TODO: fix
    }
}
`,
  },
  {
    name: 'a go comment that is prose is clean',
    id: 'shared#3#66',
    dir: 'comment-prose-go',
    file: 'probe.go',
    source: `package probe

// Parse parses the value.
func Parse() int {
\t// TODO: fix

\treturn 0
}
`,
  },
  {
    name: 'a python comment that is prose is clean',
    id: 'shared#3#66',
    dir: 'comment-prose-python',
    file: 'probe.py',
    source: `"""A module."""


def parse_port(text):
    """Parse the port."""
    # TODO: fix

    return 1
`,
  },
  {
    name: 'a python comment that is a type marker is clean',
    id: 'shared#3#66',
    dir: 'comment-prose-python-marker',
    file: 'probe.py',
    source: `"""A module."""


def parse_port(text):
    """Parse the port."""
    # type: ignore

    return 1
`,
  },
  {
    name: 'a java comment that is a type marker is clean',
    id: 'shared#3#66',
    dir: 'comment-prose-java-marker',
    file: 'Probe.java',
    source: `package probe;

/**
 * The probe.
 */
public class Probe {
    /**
     * Parse the port.
     */
    public void parse() {
        // type: ignore

        return;
    }
}
`,
  },
  {
    name: 'a go comment that is a type marker is clean',
    id: 'shared#3#66',
    dir: 'comment-prose-go-marker',
    file: 'probe.go',
    source: `package probe

// Parse parses the value.
func Parse() int {
\t// type: ignore

\treturn 0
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
  'Server.java': `/**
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
//
// The report of each fixture's run is kept, so a later check can read it
// without running the tool again.
const fixtureReports = new Map()
for (const fixture of FIXTURES) {
  const dir = writeFixture(fixture.dir, fixture.file, fixture.source)
  for (const [name, source] of Object.entries(fixture.extra ?? {})) {
    writeFileSync(join(dir, name), source, 'utf8')
  }
  const result = runJson([dir])
  fixtureReports.set(fixture.dir, result.report)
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

  // The report has to say which oracle decided each finding, and why.
  const locations = result.report.findings.flatMap((finding) => finding.locations)
  check(
    `every ${fixture.id} finding names the oracle that decided it`,
    locations.every((location) => location.oracle === 'text' || location.oracle === 'compiler'),
    JSON.stringify(locations.map((location) => location.oracle)),
  )
  check(
    `every ${fixture.id} compiler finding carries a message`,
    locations
      .filter((location) => location.oracle === 'compiler')
      .every((location) => typeof location.message === 'string' && location.message.length > 0),
    JSON.stringify(
      locations
        .filter((location) => location.oracle === 'compiler')
        .map((location) => location.message),
    ),
  )
  const measuredLanguages = [...new Set(result.report.measured.map((file) => file.language))]
  const oracles = result.report.oracles ?? []
  check(
    `the ${fixture.id} report names an oracle for every language it measured`,
    measuredLanguages.every((language) =>
      oracles.some((oracle) => oracle.language === language),
    ),
    `${JSON.stringify(oracles)} against ${JSON.stringify(measuredLanguages)}`,
  )
  if (fixture.oracle !== undefined) {
    check(
      `the ${fixture.id} fixture is decided by the ${fixture.oracle} pass`,
      locations.length > 0 && locations.every((location) => location.oracle === fixture.oracle),
      JSON.stringify(locations.map((location) => location.oracle)),
    )
  }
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

// 9 — the semantic clauses: the compiler decides, and the report says so
//
// R-STYLE-2 … R-STYLE-8: the clauses the corpus names are decided by the
// compiler's own model of the code, a violation both passes see is reported
// once, and the report names the oracle that decided each finding.

// 9.1 — a violation both passes see is reported once (R-STYLE-2)
//
// The go-underscore fixture breaks go#15#1 in a way the text pass sees (the
// name in the func line) and the compiler sees (the name it bound).  One
// violation, one finding — not one finding per pass.
const underscoreFinding = fixtureReports
  .get('go-underscore')
  ?.findings.find((finding) => finding.ruleId === 'go#15#1')
check(
  'a violation both passes see is reported once',
  underscoreFinding?.locations.length === 1,
  JSON.stringify(underscoreFinding?.locations),
)
check(
  'the violation both passes see is decided by the compiler',
  underscoreFinding?.locations[0]?.oracle === 'compiler',
  JSON.stringify(underscoreFinding?.locations),
)

// 9.2 — the report names the oracle per language (R-STYLE-2)
const goOracles = fixtureReports.get('go-underscore')?.oracles ?? []
check(
  'the report names the oracle per language',
  goOracles.length === 1 && goOracles[0].language === 'go' && goOracles[0].oracle === 'compiler',
  JSON.stringify(goOracles),
)

// 9.3 — the receiver clause names the type (R-STYLE-5)
//
// The same type, measured across two files and across one: the finding has to
// name the type whose methods disagree, and it has to point at the one method
// that differs from the others.
const receiverFinding = fixtureReports
  .get('go-receiver-files')
  ?.findings.find((finding) => finding.ruleId === 'go#15#5')
check(
  'the receiver finding names the type whose methods disagree across files',
  receiverFinding?.locations[0]?.message.includes('Server'),
  JSON.stringify(receiverFinding?.locations),
)
check(
  'the receiver finding across files points at the method that differs',
  receiverFinding?.locations[0]?.path.endsWith('write.go') &&
    receiverFinding?.locations[0]?.line === 4,
  JSON.stringify(receiverFinding?.locations),
)
const oneFileReceiver = fixtureReports
  .get('go-receiver-one-file')
  ?.findings.find((finding) => finding.ruleId === 'go#15#5')
check(
  'the receiver finding names the type when its methods share a file',
  oneFileReceiver?.locations[0]?.message.includes('Server'),
  JSON.stringify(oneFileReceiver?.locations),
)
check(
  'the receiver finding in one file points at the method that differs',
  oneFileReceiver?.locations[0]?.line === 13,
  JSON.stringify(oneFileReceiver?.locations),
)

// 9.4 — the clean semantic fixtures: the compiler looked and found nothing
for (const fixture of CLEAN_FIXTURES) {
  const dir = writeFixture(fixture.dir, fixture.file, fixture.source)
  const result = runJson([dir])
  check(
    `${fixture.name} measures clean`,
    result.status === 0 && result.report !== null,
    `exit ${result.status}: ${result.stderr}`,
  )
  check(
    `${fixture.name} reports no findings`,
    result.report?.findings.length === 0,
    JSON.stringify(result.report?.findings),
  )
  check(
    `${fixture.name} is decided by the compiler`,
    (result.report?.oracles ?? []).length > 0 &&
      result.report.oracles.every((oracle) => oracle.oracle === 'compiler'),
    JSON.stringify(result.report?.oracles),
  )
}

// 9.5 — the Go toolchain absent: the report says why, and the text pass runs
// (R-STYLE-8)
//
// The provider reads DSH_COMPILER_PATH: when the variable is present, even
// empty, it searches that list instead of the machine's own PATH.  With both
// empty the provider finds no Go toolchain and raises its named refusal.
const refused = runJson([join(workspace, 'go-underscore')], { PATH: '', DSH_COMPILER_PATH: '' })
const refusedGo = (refused.report?.oracles ?? []).find((oracle) => oracle.language === 'go')
check(
  'with the Go toolchain absent the report says why the Go clauses were not decided',
  refusedGo?.oracle === 'text' &&
    typeof refusedGo?.reason === 'string' &&
    /toolchain/i.test(refusedGo.reason),
  JSON.stringify(refusedGo),
)
check(
  'with the Go toolchain absent the file is still measured',
  (refused.report?.measured ?? []).some((file) => file.path.endsWith('underscore.go')),
  JSON.stringify(refused.report?.measured),
)
const refusedFinding = refused.report?.findings.find((finding) => finding.ruleId === 'go#15#1')
check(
  'with the Go toolchain absent the text measurement still runs',
  refusedFinding?.locations.length === 1 && refusedFinding.locations[0].oracle === 'text',
  JSON.stringify(refusedFinding?.locations),
)
check(
  'with the Go toolchain absent the file is not listed as unmeasured',
  (refused.report?.notMeasured.files ?? []).every((file) => !file.path.endsWith('underscore.go')),
  JSON.stringify(refused.report?.notMeasured.files),
)

// 9.6 — the clean tree names the oracle for every language it measured
const cleanOracles = cleanRun.report?.oracles ?? []
check(
  'the clean tree names an oracle for every language it measured',
  cleanOracles.length === 5,
  JSON.stringify(cleanOracles),
)
for (const [language, oracle] of [
  ['python', 'compiler'],
  ['typescript', 'text'],
  ['java', 'compiler'],
  ['go', 'compiler'],
  ['rust', 'text'],
]) {
  const entry = cleanOracles.find((candidate) => candidate.language === language)
  check(
    `the clean tree measures ${language} with the ${oracle} pass`,
    entry?.oracle === oracle,
    JSON.stringify(entry),
  )
}

// 9.7 — the report says why a language was not measured semantically (R-STYLE-8)
//
// TypeScript and Rust keep the text measurement because the seam does not
// serve them.  The report says so, by name, per language — an entry without a
// reason would leave the reader to guess why the compiler was not asked.
for (const language of ['typescript', 'rust']) {
  const entry = cleanOracles.find((candidate) => candidate.language === language)
  check(
    `the clean tree says why ${language} was not measured semantically`,
    typeof entry?.reason === 'string' &&
      entry.reason.length > 0 &&
      /seam/i.test(entry.reason) &&
      entry.reason.toLowerCase().includes(language),
    JSON.stringify(entry),
  )
}

rmSync(workspace, { recursive: true, force: true })
rmSync(corpusRoot, { recursive: true, force: true })
rmSync(emptyCorpus, { recursive: true, force: true })

console.log(`SUITE CHECKS: ${checks.length}`)
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
for (const entry of checks.filter((entry) => !entry.ok)) {
  console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
}
process.exit(failures === 0 ? 0 : 1)
