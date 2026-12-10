/**
 * The compiler-backed provider for the host's LSP seam.
 *
 * The host's seam routes a navigation question to a provider by file
 * extension. This provider answers for Python by asking the interpreter that
 * is on the machine: `tools/lsp/python-semantics.py` reads the file with the
 * compiler's own front end — `ast` for the tree and its positions,
 * `symtable` for the scopes the compiler resolved — so a name is bound the way
 * the compiler binds it and not the way the next piece of text that happens
 * to spell it happens to sit.
 *
 * The seam's protocol is one JSON request in and one JSON answer out. This
 * module is the half that speaks to the interpreter and hands the answer back
 * in the seam's own shape:
 *
 *   request  { operation, filePath, position: { line, character }, workspaceRoot }
 *   answer   { kind: 'locations', locations: [{ uri, range }], resolvedWorkspaceUri }
 *            { kind: 'hover', hover: { contents, range } }
 *
 * The positions are zero-based on both sides: that is the convention the seam
 * speaks, and the analyzer answers in it.
 *
 * Nothing here guesses. A machine with no Python interpreter is a named
 * failure that lists every candidate that was tried, never a silent empty
 * answer, and a file the compiler cannot parse is reported as exactly that.
 */
import { spawn } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/** The id the provider reserves on the seam. */
export const SWARM_LSP_PROVIDER_ID = 'swarm-compiler-python'

/** The extensions the provider answers for, and the language each one names. */
export const PYTHON_EXTENSIONS = Object.freeze({ '.py': 'python' })

/** The questions the provider answers. */
export const LSP_OPERATIONS = Object.freeze([
  'goToDefinition',
  'findReferences',
  'goToImplementation',
  'hover',
])

/** The analyzer that reads a file with the compiler's own front end. */
export const ANALYZER_SCRIPT = fileURLToPath(new URL('./python-semantics.py', import.meta.url))

/** The interpreter that was found, so the search happens once per session. */
let cachedInterpreter = null

/**
 * Forget the interpreter this module found.
 *
 * Only the test suite needs this: a suite that runs the search twice — once
 * with an interpreter and once without — must see both answers.
 * @returns {void}
 */
export function resetInterpreterCache() {
  cachedInterpreter = null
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
  candidates.push(...runtimePythonCandidates(options))
  for (const name of ['python3', 'python']) {
    candidates.push({ command: name, kind: 'name', source: 'PATH' })
  }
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
 * The failure a machine without an interpreter gets.
 *
 * It names what was tried, because "no Python" is a fact the caller can act
 * on and "no answer" is not.
 * @param {string[]} tried - the candidates that were tried.
 * @returns {Error} the failure.
 */
function interpreterMissing(tried) {
  const listed = tried.length > 0 ? tried.join(', ') : 'nothing: no candidate was offered'
  const error = new Error(
    `no Python interpreter was found, so no answer can come from a compiler. Set DSH_PYTHON to one. Tried: ${listed}.`
  )
  error.code = 'LSP_COMPILER_UNAVAILABLE'
  return error
}

/**
 * Whether a candidate interpreter runs.
 *
 * A candidate on disk that is not there is skipped without a process. A
 * candidate that is there is asked for its own version, so a launcher that
 * opens a window and exits is not mistaken for an interpreter.
 * @param {object} candidate - the candidate to try.
 * @returns {Promise<boolean>} whether it runs.
 */
async function canRun(candidate) {
  if (candidate.kind === 'path' && !existsSync(candidate.command)) return false
  try {
    const answer = await runProcess(candidate.command, ['-c', 'import sys'], '', undefined)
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
    if (await canRun(candidate)) {
      cachedInterpreter = candidate.command
      return cachedInterpreter
    }
  }
  throw interpreterMissing(tried)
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
 * @returns {Promise<{ code: number, stdout: string, stderr: string }>} what it said.
 */
function runProcess(command, args, payload, signal) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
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
 * The provider the plugin registers on the seam.
 *
 * The seam routes by extension, so the provider answers for Python and for
 * nothing else. A question about a file this provider does not handle is the
 * seam's to refuse, not this one's.
 * @param {object} [options] - how to ask the compiler.
 * @returns {object} the provider.
 */
export function createCompilerProvider(options = {}) {
  return {
    id: SWARM_LSP_PROVIDER_ID,
    extensionToLanguage: { ...PYTHON_EXTENSIONS },
    async query(request, signal) {
      const answer = await runAnalysis(request, { ...options, signal: signal ?? options.signal })
      return toSeamResult(answer, request)
    },
  }
}
