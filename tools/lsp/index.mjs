/**
 * The compiler-backed provider for the host's LSP seam.
 *
 * The host's seam routes a navigation question to a provider by file
 * extension. This provider answers for four languages, from four compilers,
 * through one registration:
 *
 *   - Python: the interpreter that is on the machine reads the file with the
 *     compiler's own front end — `ast` for the tree and its positions,
 *     `symtable` for the scopes the compiler resolved — so a name is bound the
 *     way the compiler binds it and not the way the next piece of text that
 *     happens to spell it happens to sit;
 *   - Java: the JDK's own compiler answers the same way, through a front end
 *     that asks javac's semantic model (`java-semantics/JavaSemantics.java`);
 *   - Go: the Go toolchain's own compiler answers the same way, through a
 *     front end that asks go/types (`go-semantics/go-semantics.go`).
 *   - TypeScript and JavaScript: the TypeScript compiler's own language
 *     service answers the same way, through a front end that asks the
 *     compiler's own model (`typescript-semantics/typescript-semantics.mjs`).
 *     That compiler is a library and not a program to run, so this one front
 *     end answers in this process, in the provider's own.
 *
 * The seam hands the provider the language id its own routing derived, so the
 * provider dispatches on that id: a `.java` question reaches the Java front
 * end, a `.go` question reaches the Go front end, a `.py` question reaches the
 * Python front end and a `.ts` question reaches the TypeScript front end,
 * through one registration.
 *
 * The seam's protocol is one JSON request in and one JSON answer out. This
 * module is the half that speaks to the compiler and hands the answer back
 * in the seam's own shape:
 *
 *   request  { operation, filePath, position: { line, character }, workspaceRoot }
 *   answer   { kind: 'locations', locations: [{ uri, range }], resolvedWorkspaceUri }
 *            { kind: 'hover', hover: { contents, range } }
 *
 * The positions are zero-based on both sides: that is the convention the seam
 * speaks, and the analyzers answer in it.
 *
 * Nothing here guesses. A machine with no Python interpreter is a named
 * failure that lists every candidate that was tried, never a silent empty
 * answer; a machine with no JDK is the same story with the JDK's name; a
 * machine with no Go toolchain is the same story with the toolchain's name,
 * and the toolchain is found even when the process's own PATH has gone stale,
 * because the machine's own PATH is read from the registry; and a file the
 * compiler cannot parse is reported as exactly that. A machine with no
 * TypeScript compiler is the same story: the setting that names it is named,
 * and every candidate that was tried is named with the reason it failed.
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as typescriptFrontEnd from './typescript-semantics/typescript-semantics.mjs'

/** The id the provider reserves on the seam. */
export const SWARM_LSP_PROVIDER_ID = 'swarm-compiler'

/**
 * The extensions the provider answers for, and the language each one names.
 *
 * The TypeScript compiler reads JavaScript as well as TypeScript, so one
 * front end answers for both, and the language id is the compiler's own name
 * for it either way.
 */
export const EXTENSION_TO_LANGUAGE = Object.freeze({
  '.py': 'python',
  '.java': 'java',
  '.go': 'go',
  '.ts': 'typescript',
  '.tsx': 'typescript',
  '.js': 'typescript',
  '.jsx': 'typescript',
  '.mjs': 'typescript',
  '.cjs': 'typescript',
})

/** The questions the provider answers. */
export const LSP_OPERATIONS = Object.freeze([
  'goToDefinition',
  'findReferences',
  'goToImplementation',
  'hover',
])

/** The analyzer that reads a Python file with the compiler's own front end. */
export const ANALYZER_SCRIPT = fileURLToPath(new URL('./python-semantics/python-semantics.py', import.meta.url))

/** The front end that reads a Java file with the JDK's own compiler. */
export const JAVA_SEMANTICS_SCRIPT = fileURLToPath(new URL('./java-semantics/JavaSemantics.java', import.meta.url))

/** The java launcher, as the machine names it. */
const JAVA_BINARY = process.platform === 'win32' ? 'java.exe' : 'java'

/** The javac launcher, as the machine names it. */
const JAVAC_BINARY = process.platform === 'win32' ? 'javac.exe' : 'javac'

/** The front end that reads a Go file with the Go compiler's own semantics. */
export const GO_SEMANTICS_SCRIPT = fileURLToPath(new URL('./go-semantics/go-semantics.go', import.meta.url))

/** The go launcher, as the machine names it. */
const GO_BINARY = process.platform === 'win32' ? 'go.exe' : 'go'

/** The TypeScript compiler the plugin ships with, as the plugin names it. */
const PLUGIN_COMPILER_LOCATION = fileURLToPath(new URL('../../node_modules/typescript', import.meta.url))

/**
 * The registry keys that hold the machine's own PATH, in the order the machine
 * builds its own PATH from them: the machine's PATH first, the user's own PATH
 * second.
 */
const REGISTRY_PATH_KEYS = Object.freeze([
  'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment',
  'HKCU\\Environment',
])

/** The name the PATH value carries inside those keys. */
const REGISTRY_PATH_VALUE = 'Path'

/** The shape reg.exe prints a value in: its name, its type, its value. */
const REGISTRY_VALUE_LINE = /^\s*(\S+)\s+(REG_[A-Z_]+)\s*(.*)$/

/** The interpreter that was found, so the search happens once per session. */
let cachedInterpreter = null

/** The java launcher that was found, so the search happens once per session. */
let cachedJavaLauncher = null

/** The go launcher that was found, so the search happens once per session. */
let cachedGoLauncher = null

/** The machine's own PATH values, read from the registry once per session. */
let cachedMachinePathValues = null

/** The TypeScript compiler that was found, so the search happens once per session. */
let cachedTypeScriptCompiler = null

/**
 * Forget the compilers this module found.
 *
 * Only the test suite needs this: a suite that runs the search twice — once
 * with a compiler and once without — must see both answers. It forgets the
 * Python interpreter and the Java launcher alike, because the suite asks both
 * front ends the same question: what happens on a machine that has none. It
 * forgets the Go launcher and the machine's own PATH the same way, because a
 * suite that asks about a machine with no Go toolchain must not see the
 * toolchain an earlier search found.
 * @returns {void}
 */
export function resetInterpreterCache() {
  cachedInterpreter = null
  cachedJavaLauncher = null
  cachedGoLauncher = null
  cachedMachinePathValues = null
  cachedTypeScriptCompiler = null
  typescriptFrontEnd.resetServiceCache()
}

/**
 * The interpreters this machine may have, in the order they are tried.
 *
 * The explicit setting comes first, because a person who set it meant it. The
 * host's own runtime comes next: the plugin is usually running beside the
 * interpreter the runtime shipped with, and that one is known to exist. The
 * runtime the DSH host installed comes next, because a plugin installed into
 * that host can find its interpreter without being told where it is. The
 * names on PATH come last, because a name on PATH is a promise the machine
 * may or may not keep.
 * @param {object} [options] - where to look.
 * @param {object} [options.env] - the environment to read.
 * @param {string} [options.execPath] - the binary this process runs under.
 * @returns {object[]} the candidates, each with the command and where it came from.
 */
export function pythonCandidates(options = {}) {
  const env = options.env ?? process.env
  const execPath = options.execPath ?? process.execPath
  const candidates = []
  const explicit = typeof env.DSH_PYTHON === 'string' ? env.DSH_PYTHON.trim() : ''
  if (explicit.length > 0) {
    candidates.push({ command: explicit, kind: 'path', source: 'DSH_PYTHON' })
  }
  const dependencies = runtimeDependencies(execPath)
  if (dependencies !== null) {
    for (const relative of [
      ['python', 'python.exe'],
      ['python', 'python3.exe'],
      ['python', 'bin', 'python3'],
      ['python', 'bin', 'python'],
    ]) {
      candidates.push({
        command: path.join(dependencies, ...relative),
        kind: 'path',
        source: 'the host runtime',
      })
    }
  }
  candidates.push(...primaryRuntimePythonCandidates(options))
  candidates.push(...runtimePythonCandidates(options))
  for (const name of ['python3', 'python']) {
    candidates.push({ command: name, kind: 'name', source: 'PATH' })
  }
  return candidates
}

/**
 * The interpreter inside the runtime the host itself named.
 *
 * The packaged host fills `DSH_PRIMARY_RUNTIME` with the runtime payload it
 * runs its own skills under, and that payload carries the interpreter beside
 * the rest of its tools. The host knows where that payload is; a plugin
 * running inside it does not have to guess, so it asks the host's own
 * setting instead of searching a directory the host never uses.
 * @param {object} [options] - where to look.
 * @param {object} [options.env] - the environment to read.
 * @returns {object[]} the candidates.
 */
function primaryRuntimePythonCandidates(options = {}) {
  const env = options.env ?? process.env
  const root = firstNonEmpty(env.DSH_PRIMARY_RUNTIME)
  if (root === null) return []
  const python = path.join(root, 'dependencies', 'python')
  return [
    { command: path.join(python, 'python.exe'), kind: 'path', source: 'the host primary runtime' },
    { command: path.join(python, 'python3.exe'), kind: 'path', source: 'the host primary runtime' },
    { command: path.join(python, 'bin', 'python3'), kind: 'path', source: 'the host primary runtime' },
    { command: path.join(python, 'bin', 'python'), kind: 'path', source: 'the host primary runtime' },
  ]
}

/**
 * The JDKs this machine may have, in the order they are tried.
 *
 * The explicit setting comes first, because a person who set it meant it. The
 * machine's own JAVA_HOME comes next. The names on PATH come last, because a
 * name on PATH is a promise the machine may or may not keep.
 *
 * What runs the front end is the JDK's java launcher, so a candidate that
 * names a JDK home names the launcher inside it. `javac` is offered too: a
 * machine that has the compiler has the JDK, and the launcher sits beside it.
 * @param {object} [options] - where to look.
 * @param {object} [options.env] - the environment to read.
 * @returns {object[]} the candidates, each with the command and where it came from.
 */
export function javaCandidates(options = {}) {
  const env = options.env ?? process.env
  const candidates = []
  const explicit = firstNonEmpty(env.DSH_JAVA_HOME)
  if (explicit !== null) {
    candidates.push({ command: javaLauncherIn(explicit), kind: 'path', source: 'DSH_JAVA_HOME' })
  }
  const home = firstNonEmpty(env.JAVA_HOME)
  if (home !== null) {
    candidates.push({ command: javaLauncherIn(home), kind: 'path', source: 'JAVA_HOME' })
  }
  candidates.push({ command: 'java', kind: 'name', source: 'PATH' })
  candidates.push({ command: 'javac', kind: 'name', source: 'PATH' })
  return candidates
}

/**
 * The Go toolchains this machine may have, in the order they are tried.
 *
 * The explicit setting comes first, because a person who set it meant it. The
 * machine's own GOROOT comes next, because the toolchain says where it is. The
 * names on PATH come next, because a name on PATH is a promise the machine may
 * or may not keep. The machine's OWN PATH comes last, and only on Windows: a
 * process that started before the toolchain was installed cannot see it through
 * its own PATH, and the registry is where the machine says where its PATH is.
 *
 * What runs the front end is the toolchain's go launcher, so a candidate that
 * names a toolchain home names the launcher inside it.
 * @param {object} [options] - where to look.
 * @param {object} [options.env] - the environment to read.
 * @returns {object[]} the candidates, each with the command and where it came from.
 */
export function goCandidates(options = {}) {
  const env = options.env ?? process.env
  const candidates = []
  const explicit = firstNonEmpty(env.DSH_GO_HOME)
  if (explicit !== null) {
    candidates.push({ command: goLauncherIn(explicit), kind: 'path', source: 'DSH_GO_HOME' })
  }
  const goroot = firstNonEmpty(env.GOROOT)
  if (goroot !== null) {
    candidates.push({ command: goLauncherIn(goroot), kind: 'path', source: 'GOROOT' })
  }
  candidates.push({ command: 'go', kind: 'name', source: 'PATH' })
  for (const directory of machinePathDirectories(options)) {
    candidates.push({ command: path.join(directory, GO_BINARY), kind: 'path', source: 'the machine PATH' })
  }
  return candidates
}

/**
 * The TypeScript compilers this machine may have, in the order they are tried.
 *
 * The explicit setting comes first, because a person who set it meant it. The
 * workspace's own compiler comes next, because a project that has a compiler
 * installed has one that knows that project's own types. The plugin's own copy
 * comes last, because the plugin declares the compiler it needs and so ships
 * with it.
 *
 * A compiler is a directory of files and not a program on PATH, so a
 * candidate names the place the package sits in, not a command to run.
 * @param {object} [options] - where to look.
 * @param {object} [options.env] - the environment to read.
 * @param {string} [options.workspaceRoot] - the workspace the question is about.
 * @returns {object[]} the candidates, each with the location and where it came from.
 */
export function typescriptCandidates(options = {}) {
  const env = options.env ?? process.env
  const candidates = []
  const explicit = firstNonEmpty(env.DSH_TYPESCRIPT)
  if (explicit !== null) {
    candidates.push({ location: explicit, kind: 'path', source: 'DSH_TYPESCRIPT' })
  }
  const workspace = firstNonEmpty(options.workspaceRoot, env.DSH_WORKSPACE_ROOT)
  if (workspace !== null) {
    candidates.push({
      location: path.join(workspace, 'node_modules', 'typescript'),
      kind: 'path',
      source: 'the workspace',
    })
  }
  candidates.push({ location: PLUGIN_COMPILER_LOCATION, kind: 'path', source: 'the plugin' })
  return candidates
}

/**
 * The interpreters the DSH runtime shipped, when this machine has one.
 *
 * The runtime lays its tools out side by side: `dependencies/node/bin/node`
 * beside `dependencies/python`, under the user's own runtime directory. A
 * plugin installed into that host finds the interpreter by looking, so the
 * provider answers the same way whether it runs under the host's node or under
 * any other.
 * @param {object} [options] - where to look.
 * @param {object} [options.env] - the environment to read.
 * @returns {object[]} the candidates.
 */
function runtimePythonCandidates(options = {}) {
  const env = options.env ?? process.env
  const home = firstNonEmpty(env.USERPROFILE, env.HOME)
  if (home === null) return []
  const root = path.join(home, '.dsh', 'dsh-runtimes')
  let entries = []
  try {
    entries = readdirSync(root, { withFileTypes: true })
  } catch {
    return []
  }
  const candidates = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const python = path.join(root, entry.name, 'dependencies', 'python')
    candidates.push({ command: path.join(python, 'python.exe'), kind: 'path', source: 'the DSH runtime' })
    candidates.push({ command: path.join(python, 'bin', 'python3'), kind: 'path', source: 'the DSH runtime' })
  }
  return candidates
}

/**
 * The first value that carries something.
 * @param {...string} values - the values to read.
 * @returns {string | null} the first one that is not empty.
 */
function firstNonEmpty(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim().length > 0) return value.trim()
  }
  return null
}

/**
 * The java launcher inside a JDK.
 * @param {string} home - the JDK's own directory.
 * @returns {string} the launcher.
 */
function javaLauncherIn(home) {
  return path.join(home, 'bin', JAVA_BINARY)
}

/**
 * The go launcher inside a Go toolchain.
 *
 * A toolchain keeps its launcher in `bin`, beside the rest of the toolchain,
 * and a toolchain home is often named `go` itself, so a home is always a home.
 * A setting that names the launcher by its full file name is taken at its word,
 * because that is what it says.
 * @param {string} home - the toolchain's own directory.
 * @returns {string} the launcher.
 */
function goLauncherIn(home) {
  const trimmed = home.trim()
  const base = path.basename(trimmed).toLowerCase()
  if (base === GO_BINARY && path.extname(base) !== '') return trimmed
  return path.join(trimmed, 'bin', GO_BINARY)
}

/**
 * The directories PATH names.
 * @param {object} env - the environment to read.
 * @returns {string[]} the directories, in PATH's own order.
 */
function pathDirectories(env) {
  const raw = typeof env.PATH === 'string' ? env.PATH : ''
  return raw
    .split(path.delimiter)
    .map((entry) => entry.trim().replace(/^"|"$/g, ''))
    .filter((entry) => entry.length > 0)
}

/**
 * The directories the machine's own PATH names.
 *
 * A process that started before the machine's PATH last changed keeps the PATH
 * it was started with, and a toolchain installed after that is invisible to
 * it. The registry is where the machine's own PATH lives, so it is read there:
 * the machine's PATH first, the user's own PATH second, the way the machine
 * builds its own PATH from the two.
 *
 * The registry is read once per session: it does not change in the middle of
 * one, and asking it again for every question would cost a process per
 * question. Only Windows keeps a PATH in the registry.
 *
 * `DSH_COMPILER_PATH` replaces the registry's PATH when it is PRESENT, even
 * when it is empty. The registry's PATH cannot be taken away by an empty
 * environment — the registry is the machine's own answer, and the machine does
 * not forget its tools for one process — so a person who needs to know what the
 * provider does on a machine with no toolchain has to be able to say so. The
 * variable is a PATH-like list of directories to search INSTEAD of the
 * machine's own; it does not name a toolchain, and it says nothing about the
 * candidates beside PATH (a JDK home, a Go home, the interpreter the host
 * runtime shipped).
 * @param {object} [options] - where to look.
 * @param {object} [options.env] - the environment to read.
 * @returns {string[]} the directories, in the machine's own order.
 */
function machinePathDirectories(options = {}) {
  const env = options.env ?? process.env
  const override = env.DSH_COMPILER_PATH
  if (typeof override === 'string') {
    return pathDirectories({ PATH: override })
  }
  const directories = []
  for (const value of machinePathValues()) {
    for (const directory of registryPathEntries(value, env)) {
      directories.push(directory)
    }
  }
  return directories
}

/**
 * The PATH values the registry holds, read once per session.
 * @returns {string[]} the values, in the machine's own order.
 */
function machinePathValues() {
  if (cachedMachinePathValues !== null) return cachedMachinePathValues
  const values = []
  if (process.platform === 'win32') {
    for (const key of REGISTRY_PATH_KEYS) {
      const value = readRegistryPathValue(key)
      if (value !== null) values.push(value)
    }
  }
  cachedMachinePathValues = values
  return cachedMachinePathValues
}

/**
 * The PATH value one registry key holds.
 *
 * reg.exe prints a value as its name, its type and its value, and prints a
 * value too long for one line on a line of its own after it. Both are read
 * here, and nothing else is.
 * @param {string} key - the registry key to read.
 * @returns {string | null} the value, or null when the key holds none.
 */
function readRegistryPathValue(key) {
  const result = spawnSync(regCommand(), ['query', key, '/v', REGISTRY_PATH_VALUE], {
    encoding: 'utf8',
    windowsHide: true,
  })
  if (result === null || result.error !== undefined || result.status !== 0) return null
  return parseRegistryPathValue(typeof result.stdout === 'string' ? result.stdout : '')
}

/**
 * The PATH value reg.exe printed.
 *
 * The value is what follows the type on the Path line. A line after it that is
 * not another value is the rest of the same value, because a value too long
 * for one line is printed on a line of its own.
 * @param {string} output - what reg.exe printed.
 * @returns {string | null} the value, or null when the output names none.
 */
export function parseRegistryPathValue(output) {
  const lines = typeof output === 'string' ? output.split(/\r?\n/) : []
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    const match = REGISTRY_VALUE_LINE.exec(line)
    if (match === null) continue
    if (match[1].toLowerCase() !== REGISTRY_PATH_VALUE.toLowerCase()) continue
    const value = match[3].trim()
    const continuation = lines[index + 1]
    if (continuation === undefined) return value
    if (continuation.trim().length === 0) return value
    if (REGISTRY_VALUE_LINE.test(continuation)) return value
    return `${value} ${continuation.trim()}`.trim()
  }
  return null
}

/**
 * The reg.exe this machine has.
 *
 * The full path comes first, because a process whose PATH has gone stale may
 * not find reg.exe at all, and the registry is the answer to a stale PATH. The
 * bare name is the fallback, for a machine that keeps reg.exe on its PATH.
 * @returns {string} the command to run.
 */
function regCommand() {
  const systemRoot = typeof process.env.SystemRoot === 'string' && process.env.SystemRoot.length > 0
    ? process.env.SystemRoot
    : 'C:\\Windows'
  const full = path.join(systemRoot, 'System32', 'reg.exe')
  return existsSync(full) ? full : 'reg'
}

/**
 * The directories one PATH value names.
 *
 * The value is a list of directories separated by `;`, and it may carry the
 * machine's own variables: `%USERPROFILE%` names the user's own directory and
 * `%PATH%` names the PATH this process was started with. Both are expanded
 * here, because the registry holds the value as the machine wrote it. Every
 * other variable is left as it is: the provider does not know what the machine
 * meant by it, and a directory named `%SOMETHING%\bin` is not a directory this
 * process can look in.
 * @param {string} value - the PATH value.
 * @param {object} env - the environment to read.
 * @returns {string[]} the directories, in the value's own order.
 */
function registryPathEntries(value, env) {
  return expandRegistryVariables(value, env)
    .split(';')
    .map((entry) => entry.trim().replace(/^"|"$/g, ''))
    .filter((entry) => entry.length > 0)
}

/**
 * The variables one PATH value carries, expanded.
 * @param {string} value - the PATH value.
 * @param {object} env - the environment to read.
 * @returns {string} the value, with the variables it carries expanded.
 */
function expandRegistryVariables(value, env) {
  const profile = firstNonEmpty(env.USERPROFILE, env.HOME) ?? ''
  const processPath = typeof env.PATH === 'string' ? env.PATH : ''
  return value
    .replace(/%USERPROFILE%/gi, profile)
    .replace(/%PATH%/gi, processPath)
}

/**
 * The java launcher that sits beside the javac PATH names.
 *
 * A JDK's two launchers live in one directory, so the javac PATH names has the
 * java beside it — even on a machine whose PATH names only the javac.
 * @param {object} [options] - where to look.
 * @param {object} [options.env] - the environment to read.
 * @returns {string | null} the launcher, or null when PATH names no javac.
 */
function javaBesideJavac(options = {}) {
  const env = options.env ?? process.env
  for (const directory of pathDirectories(env)) {
    if (!existsSync(path.join(directory, JAVAC_BINARY))) continue
    const launcher = path.join(directory, JAVA_BINARY)
    if (existsSync(launcher)) return launcher
  }
  return null
}

/**
 * The directory that holds this runtime's interpreters, when there is one.
 *
 * The runtime lays its tools out side by side: `dependencies/node/bin/node`
 * beside `dependencies/python`. A plain Node install has no such layout, and
 * is left to PATH.
 * @param {string} execPath - the binary this process runs under.
 * @returns {string | null} the dependencies directory, or null when there is none.
 */
function runtimeDependencies(execPath) {
  if (typeof execPath !== 'string' || execPath.length === 0) return null
  const bin = path.dirname(execPath)
  const tool = path.dirname(bin)
  if (path.basename(tool).toLowerCase() !== 'node') return null
  return path.dirname(tool)
}

/**
 * The failure a machine without a compiler gets.
 *
 * It names what was tried, because "no Python" is a fact the caller can act
 * on and "no answer" is not.
 * @param {string} subject - what is missing, in the caller's words.
 * @param {string} setting - what to set, and to what.
 * @param {string[]} tried - the candidates that were tried.
 * @returns {Error} the failure.
 */
function compilerMissing(subject, setting, tried) {
  const listed = tried.length > 0 ? tried.join(', ') : 'nothing: no candidate was offered'
  const error = new Error(
    `no ${subject} was found, so no answer can come from a compiler. ${setting}. Tried: ${listed}.`
  )
  error.code = 'LSP_COMPILER_UNAVAILABLE'
  return error
}

/** The arguments that ask an interpreter whether it runs. */
const PYTHON_PROBE = Object.freeze(['-c', 'import sys'])

/** The arguments that ask a JDK whether it runs. */
const JAVA_PROBE = Object.freeze(['-version'])

/** The arguments that ask a Go toolchain whether it runs. */
const GO_PROBE = Object.freeze(['version'])

/**
 * Whether a candidate compiler runs.
 *
 * A candidate on disk that is not there is skipped without a process. A
 * candidate that is there is asked for its own version, so a launcher that
 * opens a window and exits is not mistaken for a compiler.
 * @param {object} candidate - the candidate to try.
 * @param {string[]} probe - the arguments that ask the candidate for its version.
 * @returns {Promise<boolean>} whether it runs.
 */
async function canRun(candidate, probe) {
  if (candidate.kind === 'path' && !existsSync(candidate.command)) return false
  try {
    const answer = await runProcess(candidate.command, probe, '', undefined)
    return answer.code === 0
  } catch {
    return false
  }
}

/**
 * The interpreter this machine has.
 *
 * The search happens once and the answer is kept: a navigation question is
 * asked many times in a session and the interpreter does not change in the
 * middle of one.
 *
 * A caller that already knows which interpreter to use says so, and a caller
 * that wants the search to fail on purpose says so too: `candidates` replaces
 * the list this machine offers. The suite needs that second one, because a
 * machine that has Python installed would otherwise answer the question the
 * suite asks about a machine that has none.
 * @param {object} [options] - where to look.
 * @param {string} [options.pythonPath] - an interpreter the caller already knows.
 * @param {object[]} [options.candidates] - the candidates to try, instead of the ones this machine offers.
 * @param {object} [options.env] - the environment to read.
 * @param {string} [options.execPath] - the binary this process runs under.
 * @returns {Promise<string>} the interpreter to run.
 */
export async function resolvePythonInterpreter(options = {}) {
  if (typeof options.pythonPath === 'string' && options.pythonPath.trim().length > 0) {
    return options.pythonPath.trim()
  }
  if (cachedInterpreter !== null) return cachedInterpreter
  const tried = []
  const candidates = Array.isArray(options.candidates) ? options.candidates : pythonCandidates(options)
  for (const candidate of candidates) {
    tried.push(candidate.command)
    if (await canRun(candidate, PYTHON_PROBE)) {
      cachedInterpreter = candidate.command
      return cachedInterpreter
    }
  }
  throw compilerMissing('Python interpreter', 'Set DSH_PYTHON to one', tried)
}

/**
 * The java launcher this machine has.
 *
 * The search happens once and the answer is kept: a navigation question is
 * asked many times in a session and the JDK does not change in the middle of
 * one.
 *
 * A caller that already knows which launcher to use says so, and a caller
 * that wants the search to fail on purpose says so too: `javaCandidates`
 * replaces the list this machine offers, and so does `candidates` — the same
 * list the Python path reads — so the question asked of "a machine with no
 * JDK" is asked exactly, on every machine. An explicitly offered list is
 * searched every time: it is the caller's question, and a launcher found by
 * an earlier search would answer a different one.
 * @param {object} [options] - where to look.
 * @param {string} [options.javaPath] - the launcher the caller already knows.
 * @param {object[]} [options.javaCandidates] - the candidates to try, instead of the ones this machine offers.
 * @param {object[]} [options.candidates] - the shared candidate list, used when no Java list is given.
 * @param {object} [options.env] - the environment to read.
 * @returns {Promise<string>} the launcher to run.
 */
export async function resolveJavaLauncher(options = {}) {
  if (typeof options.javaPath === 'string' && options.javaPath.trim().length > 0) {
    return options.javaPath.trim()
  }
  const offered = Array.isArray(options.javaCandidates)
    ? options.javaCandidates
    : (Array.isArray(options.candidates) ? options.candidates : null)
  if (offered !== null) return javaLauncherFrom(offered, options)
  if (cachedJavaLauncher !== null) return cachedJavaLauncher
  return javaLauncherFrom(javaCandidates(options), options)
}

/**
 * The launcher the first candidate that runs offers.
 * @param {object[]} candidates - the candidates to try.
 * @param {object} [options] - where to look.
 * @returns {Promise<string>} the launcher to run.
 */
async function javaLauncherFrom(candidates, options = {}) {
  const tried = []
  for (const candidate of candidates) {
    tried.push(candidate.command)
    if (!(await canRun(candidate, JAVA_PROBE))) continue
    // The javac is a JDK's proof, not the thing that runs the front end: the
    // launcher that runs it sits beside the javac.
    const launcher = path.basename(candidate.command).toLowerCase().startsWith('javac')
      ? javaBesideJavac(options)
      : candidate.command
    if (launcher === null) continue
    cachedJavaLauncher = launcher
    return launcher
  }
  throw compilerMissing('Java compiler', 'Set DSH_JAVA_HOME to the JDK to use', tried)
}

/**
 * The go launcher this machine has.
 *
 * The search happens once and the answer is kept: a navigation question is
 * asked many times in a session and the toolchain does not change in the
 * middle of one.
 *
 * A caller that already knows which launcher to use says so, and a caller
 * that wants the search to fail on purpose says so too: `goCandidates`
 * replaces the list this machine offers, and so does `candidates` — the same
 * list the Python path reads — so the question asked of "a machine with no Go
 * toolchain" is asked exactly, on every machine. An explicitly offered list is
 * searched every time: it is the caller's question, and a launcher found by an
 * earlier search would answer a different one.
 * @param {object} [options] - where to look.
 * @param {string} [options.goPath] - the launcher the caller already knows.
 * @param {object[]} [options.goCandidates] - the candidates to try, instead of the ones this machine offers.
 * @param {object[]} [options.candidates] - the shared candidate list, used when no Go list is given.
 * @param {object} [options.env] - the environment to read.
 * @returns {Promise<string>} the launcher to run.
 */
export async function resolveGoLauncher(options = {}) {
  if (typeof options.goPath === 'string' && options.goPath.trim().length > 0) {
    return options.goPath.trim()
  }
  const offered = Array.isArray(options.goCandidates)
    ? options.goCandidates
    : (Array.isArray(options.candidates) ? options.candidates : null)
  if (offered !== null) return goLauncherFrom(offered, { cache: false })
  if (cachedGoLauncher !== null) return cachedGoLauncher
  return goLauncherFrom(goCandidates(options))
}

/**
 * The launcher the first candidate that runs offers.
 *
 * An explicitly offered list is searched every time and its result is not
 * remembered: it is the caller's question, and a launcher found by an earlier
 * search would answer a different one.
 * @param {object[]} candidates - the candidates to try.
 * @param {object} [options] - how the result is kept.
 * @param {boolean} [options.cache] - whether a launcher found here is remembered for the session.
 * @returns {Promise<string>} the launcher to run.
 */
async function goLauncherFrom(candidates, options = {}) {
  const remember = options.cache !== false
  const tried = []
  for (const candidate of candidates) {
    tried.push(candidate.command)
    if (!(await canRun(candidate, GO_PROBE))) continue
    if (!remember) return candidate.command
    cachedGoLauncher = candidate.command
    return cachedGoLauncher
  }
  throw compilerMissing('Go toolchain', 'Set DSH_GO_HOME to the toolchain to use', tried)
}

/**
 * The TypeScript compiler this machine has.
 *
 * The search happens once and the answer is kept: a navigation question is
 * asked many times in a session and the compiler does not change in the
 * middle of one.
 *
 * A caller that already knows which compiler to use says so, and a caller
 * that wants the search to fail on purpose says so too: the option
 * `typescriptCandidates` replaces the list this machine offers, the same way
 * `candidates` does for the other languages, so the question asked of "a
 * machine with no TypeScript compiler" is asked exactly, on every machine. An
 * explicitly offered list is searched every time and its answer is not
 * remembered: it is the caller's question, and a compiler found by an earlier
 * search would answer a different one.
 * @param {object} [options] - where to look.
 * @param {string} [options.typescriptPath] - the compiler the caller already knows.
 * @param {object[]} [options.typescriptCandidates] - the candidates to try, instead of the ones this machine offers.
 * @param {object[]} [options.candidates] - the candidates to try, instead of the ones this machine offers.
 * @param {object} [options.env] - the environment to read.
 * @param {string} [options.workspaceRoot] - the workspace the question is about.
 * @returns {Promise<object>} the compiler, with the version it reports and the
 *   place it was found in.
 */
export async function resolveTypeScriptCompiler(options = {}) {
  if (typeof options.typescriptPath === 'string' && options.typescriptPath.trim().length > 0) {
    const loaded = typescriptFrontEnd.tryLoadCompiler(options.typescriptPath.trim())
    if (loaded.compiler === null) {
      throw compilerMissing('TypeScript compiler', 'Set DSH_TYPESCRIPT to the compiler to use', [
        `${options.typescriptPath.trim()} (${loaded.reason})`,
      ])
    }
    return { compiler: loaded.compiler, version: loaded.version, location: options.typescriptPath.trim() }
  }
  const offered = Array.isArray(options.typescriptCandidates)
    ? options.typescriptCandidates
    : (Array.isArray(options.candidates) ? options.candidates : null)
  if (offered !== null) return typeScriptCompilerFrom(offered, { cache: false })
  if (cachedTypeScriptCompiler !== null) return cachedTypeScriptCompiler
  return typeScriptCompilerFrom(typescriptCandidates(options))
}

/**
 * The compiler the first candidate that loads offers.
 *
 * @param {object[]} candidates - the candidates to try.
 * @param {object} [options] - how the result is kept.
 * @param {boolean} [options.cache] - whether a compiler found here is remembered for the session.
 * @returns {Promise<object>} the compiler, with the version it reports and the
 *   place it was found in.
 */
async function typeScriptCompilerFrom(candidates, options = {}) {
  const remember = options.cache !== false
  const tried = []
  for (const candidate of candidates) {
    const location = candidateLocation(candidate)
    if (location.length === 0) continue
    const loaded = typescriptFrontEnd.tryLoadCompiler(location)
    if (loaded.compiler === null) {
      tried.push(`${location} (${loaded.reason})`)
      continue
    }
    const found = { compiler: loaded.compiler, version: loaded.version, location }
    if (remember) cachedTypeScriptCompiler = found
    return found
  }
  throw compilerMissing('TypeScript compiler', 'Set DSH_TYPESCRIPT to the compiler to use', tried)
}

/**
 * The place a candidate names the compiler in.
 *
 * A candidate may name it as its own place, or as a command — the shape the
 * other three languages use — because the same list is read by all of them.
 * @param {object} candidate - the candidate.
 * @returns {string} the place, or an empty string when the candidate names
 *   nothing.
 */
function candidateLocation(candidate) {
  if (typeof candidate?.location === 'string' && candidate.location.trim().length > 0) {
    return candidate.location.trim()
  }
  if (typeof candidate?.command === 'string' && candidate.command.trim().length > 0) {
    return candidate.command.trim()
  }
  return ''
}

/**
 * The file the question is about, as an absolute path.
 *
 * A relative path is resolved against the workspace root the seam was given,
 * because that is the root the answer's paths are relative to as well.
 * @param {object} request - the seam's request.
 * @returns {string} the absolute path.
 */
export function resolveFilePath(request) {
  const filePath = typeof request?.filePath === 'string' ? request.filePath.trim() : ''
  if (filePath.length === 0) throw new Error('the request carries no file to ask about')
  if (path.isAbsolute(filePath)) return path.normalize(filePath)
  const root = typeof request?.workspaceRoot === 'string' ? request.workspaceRoot.trim() : ''
  if (root.length === 0) {
    throw new Error(`the request carries no workspace root, so the relative path "${filePath}" cannot be resolved`)
  }
  return path.resolve(root, filePath)
}

/**
 * Run a program, feed it one request, and read what it said.
 *
 * @param {string} command - the program to run.
 * @param {string[]} args - its arguments.
 * @param {string} payload - what to write to its standard input.
 * @param {AbortSignal} [signal] - the signal that stops it.
 * @param {object} [options] - how to run it.
 * @param {string} [options.cwd] - the directory to run it in.
 * @returns {Promise<{ code: number, stdout: string, stderr: string }>} what it said.
 */
function runProcess(command, args, payload, signal, options = {}) {
  return new Promise((resolve, reject) => {
    const cwd = typeof options.cwd === 'string' && options.cwd.length > 0 ? options.cwd : undefined
    const child = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, cwd })
    let stdout = ''
    let stderr = ''
    let settled = false
    const finish = (outcome) => {
      if (settled) return
      settled = true
      outcome()
    }
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk) => { stdout += chunk })
    child.stderr.on('data', (chunk) => { stderr += chunk })
    child.on('error', (error) => finish(() => reject(error)))
    child.on('close', (code) => finish(() => resolve({ code: code === null ? 1 : code, stdout, stderr })))
    if (signal !== undefined && signal !== null) {
      const stop = () => {
        child.kill()
        const error = new Error('the question was cancelled before the compiler answered')
        error.name = 'AbortError'
        finish(() => reject(error))
      }
      if (signal.aborted) {
        stop()
        return
      }
      signal.addEventListener('abort', stop, { once: true })
    }
    // The interpreter may be gone before it reads the request; the error it
    // raises on the way out is not the failure the caller needs to hear.
    child.stdin.on('error', () => {})
    child.stdin.end(payload)
  })
}

/**
 * Ask the compiler one question.
 *
 * @param {object} request - the seam's request.
 * @param {object} [options] - how to ask.
 * @param {string} [options.pythonPath] - the interpreter to run.
 * @param {string} [options.analyzerPath] - the analyzer to run.
 * @param {AbortSignal} [options.signal] - the signal that stops the question.
 * @returns {Promise<object>} the analyzer's answer, as JSON.
 */
export async function runAnalysis(request, options = {}) {
  const interpreter = await resolvePythonInterpreter(options)
  const script = typeof options.analyzerPath === 'string' ? options.analyzerPath : ANALYZER_SCRIPT
  const position = request?.position ?? {}
  const payload = JSON.stringify({
    operation: typeof request?.operation === 'string' ? request.operation : '',
    filePath: resolveFilePath(request),
    position: {
      line: Number.isInteger(position.line) ? position.line : 0,
      character: Number.isInteger(position.character) ? position.character : 0,
    },
    workspaceRoot: typeof request?.workspaceRoot === 'string' ? request.workspaceRoot : '',
  })
  const answer = await runProcess(interpreter, [script], payload, options.signal)
  if (answer.code !== 0) {
    const reason = answer.stderr.trim().length > 0 ? answer.stderr.trim() : `the interpreter exited with ${answer.code}`
    const error = new Error(`the Python compiler could not answer: ${reason}`)
    error.code = 'LSP_COMPILER_FAILED'
    throw error
  }
  let parsed = null
  try {
    parsed = JSON.parse(answer.stdout)
  } catch (error) {
    const failure = new Error(`the Python compiler answered with something that is not JSON: ${error?.message ?? String(error)}`)
    failure.code = 'LSP_MALFORMED_RESPONSE'
    throw failure
  }
  if (parsed !== null && typeof parsed === 'object' && typeof parsed.error === 'string') {
    // The analyzer named the failure itself: a file it cannot parse, a file it
    // cannot read. The name is carried on, and nothing is guessed in its place.
    const failure = new Error(parsed.error)
    failure.code = 'LSP_COMPILER_ERROR'
    throw failure
  }
  return parsed
}

/**
 * Ask the Java compiler one question.
 *
 * The front end runs in source-file mode — `java <JavaSemantics.java> <args>`
 * — so the JVM compiles it in memory and runs it, and nothing is written to
 * disk. The request travels in the arguments, because Java has no JSON reader
 * in its standard library, and the answer comes back as one JSON object on
 * stdout, in the same shape the Python front end answers in.
 *
 * The positions are the seam's own: zero-based, exactly as the Python front
 * end receives them. The one-based line map inside javac is the front end's
 * own business, and not this module's.
 *
 * @param {object} request - the seam's request.
 * @param {object} [options] - how to ask.
 * @param {string} [options.javaPath] - the launcher to run.
 * @param {string} [options.javaScriptPath] - the front end to run.
 * @param {AbortSignal} [options.signal] - the signal that stops the question.
 * @returns {Promise<object>} the front end's answer, as JSON.
 */
export async function runJavaAnalysis(request, options = {}) {
  const launcher = await resolveJavaLauncher(options)
  const script = typeof options.javaScriptPath === 'string' ? options.javaScriptPath : JAVA_SEMANTICS_SCRIPT
  const position = request?.position ?? {}
  const args = [
    script,
    typeof request?.operation === 'string' ? request.operation : '',
    resolveFilePath(request),
    String(Number.isInteger(position.line) ? position.line : 0),
    String(Number.isInteger(position.character) ? position.character : 0),
    typeof request?.workspaceRoot === 'string' ? request.workspaceRoot : '',
  ]
  const answer = await runProcess(launcher, args, '', options.signal)
  if (answer.code !== 0) {
    const reason = answer.stderr.trim().length > 0 ? answer.stderr.trim() : `the JVM exited with ${answer.code}`
    const error = new Error(`the Java compiler could not answer: ${reason}`)
    error.code = 'LSP_COMPILER_FAILED'
    throw error
  }
  let parsed = null
  try {
    parsed = JSON.parse(answer.stdout)
  } catch (error) {
    const failure = new Error(`the Java compiler answered with something that is not JSON: ${error?.message ?? String(error)}`)
    failure.code = 'LSP_MALFORMED_RESPONSE'
    throw failure
  }
  if (parsed !== null && typeof parsed === 'object' && typeof parsed.error === 'string') {
    // The front end named the failure itself: a file it cannot parse, a file
    // it cannot read. The name is carried on, and nothing is guessed in its
    // place.
    const failure = new Error(parsed.error)
    failure.code = 'LSP_COMPILER_ERROR'
    throw failure
  }
  return parsed
}

/**
 * Ask the Go compiler one question.
 *
 * The front end runs in the toolchain's file-list mode — `go run <file> <flags>`
 * — so the toolchain compiles it and runs it, and nothing is written into the
 * workspace. The request travels in the flags, because the Go idiom for a
 * simple program is `flag`, and the answer comes back as one JSON object on
 * stdout, in the same shape the Java front end answers in.
 *
 * The front end runs in its own directory, so the module context it works in
 * is its own and never the user's project. A front end that is not installed
 * has no directory of its own, and the question runs in the provider's own
 * directory instead: the toolchain then names the front end it could not find,
 * which is the failure the caller needs to hear.
 *
 * @param {object} request - the seam's request.
 * @param {object} [options] - how to ask.
 * @param {string} [options.goPath] - the toolchain to run.
 * @param {string} [options.goScriptPath] - the front end to run.
 * @param {AbortSignal} [options.signal] - the signal that stops the question.
 * @returns {Promise<object>} the front end's answer, as JSON.
 */
export async function runGoAnalysis(request, options = {}) {
  const launcher = await resolveGoLauncher(options)
  const script = typeof options.goScriptPath === 'string' ? options.goScriptPath : GO_SEMANTICS_SCRIPT
  const position = request?.position ?? {}
  const args = [
    'run',
    script,
    '-operation', typeof request?.operation === 'string' ? request.operation : '',
    '-file', resolveFilePath(request),
    '-line', String(Number.isInteger(position.line) ? position.line : 0),
    '-character', String(Number.isInteger(position.character) ? position.character : 0),
    '-workspace', typeof request?.workspaceRoot === 'string' ? request.workspaceRoot : '',
    '-go', launcher,
  ]
  const answer = await runProcess(launcher, args, '', options.signal, { cwd: goWorkingDirectory(script) })
  if (answer.code !== 0) {
    const reason = answer.stderr.trim().length > 0 ? answer.stderr.trim() : `the toolchain exited with ${answer.code}`
    const error = new Error(`the Go compiler could not answer: ${reason}`)
    error.code = 'LSP_COMPILER_FAILED'
    throw error
  }
  let parsed = null
  try {
    parsed = JSON.parse(answer.stdout)
  } catch (error) {
    const failure = new Error(`the Go compiler answered with something that is not JSON: ${error?.message ?? String(error)}`)
    failure.code = 'LSP_MALFORMED_RESPONSE'
    throw failure
  }
  if (parsed !== null && typeof parsed === 'object' && typeof parsed.error === 'string') {
    // The front end named the failure itself: a file that is not in a module,
    // a file it cannot read. The name is carried on, and nothing is guessed in
    // its place.
    const failure = new Error(parsed.error)
    failure.code = 'LSP_COMPILER_ERROR'
    throw failure
  }
  return parsed
}

/**
 * Ask the TypeScript compiler one question.
 *
 * The compiler is a library and not a program to run, so the front end that
 * asks it lives in this process and answers in the same shape the other three
 * front ends answer in. The positions are the seam's own: zero-based, exactly
 * as the other front ends receive them.
 *
 * The compiler's own failures carry the seam's own codes, so a failure that
 * named itself is carried on unchanged. A failure the compiler raised without
 * saying what it was is named here, and nothing is guessed in its place.
 *
 * @param {object} request - the seam's request.
 * @param {object} [options] - how to ask.
 * @param {string} [options.typescriptPath] - the compiler to use.
 * @param {object[]} [options.candidates] - the candidates to try, instead of the ones this machine offers.
 * @param {object} [options.env] - the environment to read.
 * @param {string} [options.workspaceRoot] - the workspace the question is about.
 * @returns {Promise<object>} the front end's answer.
 */
export async function runTypeScriptAnalysis(request, options = {}) {
  const found = await resolveTypeScriptCompiler(options)
  const position = request?.position ?? {}
  try {
    return typescriptFrontEnd.answer(found.compiler, {
      operation: typeof request?.operation === 'string' ? request.operation : '',
      filePath: resolveFilePath(request),
      position: {
        line: Number.isInteger(position.line) ? position.line : 0,
        character: Number.isInteger(position.character) ? position.character : 0,
      },
      workspaceRoot: typeof request?.workspaceRoot === 'string' ? request.workspaceRoot : '',
    })
  } catch (error) {
    if (error !== null && typeof error === 'object' && typeof error.code === 'string') throw error
    const failure = new Error(
      `the TypeScript compiler could not answer: ${error?.message ?? String(error)}`,
    )
    failure.code = 'LSP_COMPILER_FAILED'
    throw failure
  }
}

/**
 * The directory the Go front end runs in.
 *
 * The front end runs in its own directory, so the module context it works in
 * is its own and never the user's project. A front end that is not installed
 * has no directory of its own, and the question runs in the provider's own
 * directory instead: the toolchain then names the front end it could not find.
 * @param {string} script - the front end's own file.
 * @returns {string} the directory to run it in.
 */
function goWorkingDirectory(script) {
  const directory = path.dirname(script)
  if (existsSync(directory)) return directory
  return path.dirname(fileURLToPath(import.meta.url))
}

/**
 * A range the way the seam carries one.
 * @param {object} range - the analyzer's range.
 * @returns {object} the range.
 */
function normalizeRange(range) {
  const start = range?.start ?? {}
  const end = range?.end ?? {}
  return {
    start: { line: Number(start.line) || 0, character: Number(start.character) || 0 },
    end: { line: Number(end.line) || 0, character: Number(end.character) || 0 },
  }
}

/**
 * The seam's shape for the analyzer's answer.
 *
 * The two branches of the seam's answer are kept apart, because the seam's
 * consumer reads them apart: a locations answer carries the workspace it was
 * read in, and a hover answer carries the text of the thing under the cursor.
 * @param {object} answer - the analyzer's answer.
 * @param {object} request - the seam's request.
 * @returns {object} the answer in the seam's shape.
 */
export function toSeamResult(answer, request) {
  if (answer?.kind === 'hover') {
    const hover = answer.hover === null || answer.hover === undefined
      ? null
      : {
          contents: String(answer.hover.contents ?? ''),
          ...(answer.hover.range === undefined ? {} : { range: normalizeRange(answer.hover.range) }),
        }
    return { kind: 'hover', hover }
  }
  const fallback = resolveFilePath(request)
  const locations = Array.isArray(answer?.locations) ? answer.locations : []
  return {
    kind: 'locations',
    locations: locations.map((entry) => {
      const target = typeof entry?.path === 'string' && entry.path.length > 0 ? entry.path : fallback
      return { uri: pathToFileURL(path.resolve(target)).href, range: normalizeRange(entry?.range) }
    }),
    resolvedWorkspaceUri: workspaceUri(request),
  }
}

/**
 * The workspace the answer was read in, as the seam carries it.
 * @param {object} request - the seam's request.
 * @returns {string} the URI, or an empty string when there is no workspace.
 */
function workspaceUri(request) {
  const root = typeof request?.workspaceRoot === 'string' ? request.workspaceRoot.trim() : ''
  if (root.length === 0) return ''
  return pathToFileURL(path.resolve(root)).href
}

/**
 * The language a question is about.
 *
 * The seam routes by extension and hands the provider the language id that
 * routing derived, so the id is the answer. A caller that asks the provider
 * directly names no language, and then the file's own extension says which
 * one it is: the same table the seam routes by. A file this provider does not
 * claim falls to Python, which is the only path it had before Java, so the
 * old behaviour is kept exactly.
 * @param {object} request - the seam's request.
 * @returns {string} the language id.
 */
function languageFor(request) {
  const languageId = typeof request?.languageId === 'string' ? request.languageId.trim() : ''
  if (languageId.length > 0) return normalizeLanguage(languageId)
  const filePath = typeof request?.filePath === 'string' ? request.filePath.trim() : ''
  const extension = path.extname(filePath).toLowerCase()
  return EXTENSION_TO_LANGUAGE[extension] ?? 'python'
}

/**
 * The front end a language id names.
 *
 * The TypeScript compiler reads JavaScript as well as TypeScript, so the
 * ids a host may derive for the two — `typescript`, `typescriptreact`,
 * `javascript` and `javascriptreact` — all name the same front end and the
 * same compiler. An id this provider does not know is carried on unchanged,
 * and the door refuses it by name.
 *
 * @param {string} languageId - the id the host derived.
 * @returns {string} the id the dispatch table knows.
 */
function normalizeLanguage(languageId) {
  const lowered = languageId.toLowerCase()
  if (lowered.startsWith('typescript') || lowered.startsWith('javascript')) return 'typescript'
  return languageId
}

/**
 * The front end that answers each language.
 *
 * The table is the dispatch: one registration, one answer per language, and
 * the front ends are the same shape — a question in, an answer out.
 */
const FRONT_ENDS = Object.freeze({
  python: runAnalysis,
  java: runJavaAnalysis,
  go: runGoAnalysis,
  typescript: runTypeScriptAnalysis,
})

/**
 * The languages whose front end answers the symbol question.
 *
 * The style measurement asks a compiler for the symbols of a file, and the
 * Python, Java and Go front ends answer that question. The TypeScript front
 * end answers the seam's four navigation questions — where a name is bound,
 * where it is used, what implements it and what it is — and not this one, so
 * TypeScript is not in this table: the style measurement keeps its text pass
 * for those files and says, per language, why the compiler was not asked.
 */
export const DOCUMENT_SYMBOL_LANGUAGES = Object.freeze(['python', 'java', 'go'])

/**
 * The operations the provider answers, as one sentence names them.
 *
 * A refusal the caller reads has to say what the caller MAY ask, so the four
 * names travel with it: a refusal that only says "no" teaches nothing.
 * @returns {string} the four operations, named.
 */
function servedOperations() {
  const names = [...LSP_OPERATIONS]
  const last = names.pop()
  return `${names.join(', ')} and ${last}`
}

/**
 * The provider the plugin registers on the seam.
 *
 * The seam routes by extension, so the provider answers for the languages its
 * own table names — Python, Java, Go and TypeScript, the last of which reads
 * JavaScript as well — and for nothing else. A question about a file this
 * provider does not handle is the seam's to refuse, not this one's.
 *
 * The candidate list is the one the question's own language reads: a Python
 * question reads it as interpreters, a Java question reads it as JDKs, a Go
 * question reads it as toolchains.
 * @param {object} [options] - how to ask the compiler.
 * @returns {object} the provider.
 */
export function createCompilerProvider(options = {}) {
  return {
    id: SWARM_LSP_PROVIDER_ID,
    extensionToLanguage: { ...EXTENSION_TO_LANGUAGE },
    async query(request, signal) {
      const language = languageFor(request)
      const frontEnd = FRONT_ENDS[language]
      if (frontEnd === undefined) {
        const failure = new Error(
          `this provider answers for ${Object.keys(FRONT_ENDS).join(' and ')}, not for "${language}".`
        )
        failure.code = 'LSP_UNAVAILABLE'
        throw failure
      }
      // The seam carries four operations, and a question outside them is
      // REFUSED, not answered: an empty locations answer would say "there is
      // nothing here" for a file that holds much. The front ends refuse an
      // operation they do not serve, and so does this door (D8).
      const operation = typeof request?.operation === 'string' ? request.operation.trim() : ''
      if (!LSP_OPERATIONS.includes(operation)) {
        const asked = operation.length > 0 ? `"${operation}"` : 'an unnamed operation'
        const failure = new Error(
          `this provider does not answer ${asked}; it answers ${servedOperations()}.`
        )
        failure.code = 'LSP_UNSUPPORTED_OPERATION'
        throw failure
      }
      const answer = await frontEnd(request, { ...options, signal: signal ?? options.signal })
      return toSeamResult(answer, request)
    },
  }
}

/**
 * Ask the compiler what a file holds, in process.
 *
 * The style measurement is a client of this module, not a second path to the
 * front ends: the same table, the same launchers, the same refusals. The
 * answer comes back as the front end's own — the seam's two answer kinds are
 * the host's business, and the symbols answer is not one of them.
 *
 * @param {object} request - what to ask about.
 * @param {string} request.filePath - the file to ask about.
 * @param {string} [request.language] - the language the file is in.
 * @param {string} [request.workspaceRoot] - the workspace the file lives in.
 * @param {string} [request.operation] - the operation to ask.
 * @param {object} [options] - how to ask the compiler.
 * @returns {Promise<object>} the front end's answer.
 */
export async function askCompiler(request, options = {}) {
  const language = typeof request?.language === 'string' && request.language.trim().length > 0
    ? request.language.trim()
    : languageFor(request)
  const frontEnd = FRONT_ENDS[language]
  if (frontEnd === undefined) {
    const failure = new Error(
      `this provider answers for ${Object.keys(FRONT_ENDS).join(' and ')}, not for "${language}".`
    )
    failure.code = 'LSP_UNAVAILABLE'
    throw failure
  }
  const operation = typeof request?.operation === 'string' && request.operation.trim().length > 0
    ? request.operation.trim()
    : 'documentSymbols'
  const position = request?.position ?? {}
  const answer = await frontEnd({
    operation,
    languageId: language,
    filePath: request?.filePath,
    position: {
      line: Number.isInteger(position.line) ? position.line : 0,
      character: Number.isInteger(position.character) ? position.character : 0,
    },
    workspaceRoot: typeof request?.workspaceRoot === 'string' ? request.workspaceRoot : '',
  }, { ...options, signal: options.signal })
  return operation === 'documentSymbols' ? assertSymbolsAnswer(answer) : answer
}

/**
 * The symbols answer, checked.
 *
 * The front ends answer in one shape, and this module promises the tool that
 * shape: every field is present, every position is zero-based, and a comment
 * says whether it carries code. A front end that breaks the promise is named,
 * and nothing is guessed in its place.
 * @param {object} answer - the front end's answer.
 * @returns {object} the answer, unchanged.
 */
export function assertSymbolsAnswer(answer) {
  const failure = (reason) => {
    const error = new Error(`the compiler's symbols answer is not the shape this module promises: ${reason}`)
    error.code = 'LSP_MALFORMED_RESPONSE'
    throw error
  }
  if (answer === null || typeof answer !== 'object') failure('it is not an object')
  if (answer.kind !== 'symbols') failure(`its kind is ${JSON.stringify(answer.kind ?? null)}, not "symbols"`)
  if (!Array.isArray(answer.files)) failure('it carries no files')
  if (!Array.isArray(answer.symbols)) failure('it carries no symbols')
  if (!Array.isArray(answer.comments)) failure('it carries no comments')
  for (const symbol of answer.symbols) {
    if (symbol === null || typeof symbol !== 'object') failure('a symbol is not an object')
    if (typeof symbol.path !== 'string') failure('a symbol carries no path')
    checkRange(symbol.range, failure, 'a symbol')
    const body = symbol.symbol
    if (body === null || typeof body !== 'object') failure('a symbol carries no body')
    for (const field of ['kind', 'name', 'type', 'signature', 'doc', 'scope']) {
      if (typeof body[field] !== 'string') failure(`a symbol carries no ${field}`)
    }
    if (!Array.isArray(body.flags)) failure('a symbol carries no flags')
    if (!('receiver' in body)) failure('a symbol carries no receiver')
    const receiver = body.receiver
    if (receiver !== null && (
      typeof receiver !== 'object'
      || typeof receiver.type !== 'string'
      || typeof receiver.name !== 'string'
      || typeof receiver.pointer !== 'boolean'
    )) {
      failure('a symbol carries a receiver that is not a receiver')
    }
  }
  for (const comment of answer.comments) {
    if (comment === null || typeof comment !== 'object') failure('a comment is not an object')
    if (typeof comment.path !== 'string') failure('a comment carries no path')
    if (typeof comment.text !== 'string') failure('a comment carries no text')
    if (typeof comment.code !== 'boolean') failure('a comment does not say whether it carries code')
    checkRange(comment.range, failure, 'a comment')
  }
  return answer
}

/**
 * A range, checked.
 * @param {object} range - the range to check.
 * @param {Function} failure - what to do when it is not one.
 * @param {string} what - what the range belongs to.
 */
function checkRange(range, failure, what) {
  if (range === null || typeof range !== 'object') failure(`${what} carries no range`)
  for (const edge of ['start', 'end']) {
    const point = range[edge]
    if (point === null || typeof point !== 'object') failure(`${what} carries no ${edge}`)
    if (!Number.isInteger(point.line) || !Number.isInteger(point.character)) {
      failure(`${what} carries no ${edge} position`)
    }
  }
}
