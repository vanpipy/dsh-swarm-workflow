/**
 * The compiler-backed LSP provider, and the tool that asks it.
 *
 * The provider answers navigation questions from the interpreter's own front
 * end — `ast` for the tree and its positions, `symtable` for the scopes the
 * compiler resolved — so a name is bound the way the compiler binds it and not
 * the way the next piece of text that happens to spell it happens to sit.
 *
 * This suite proves seven things, and each of them can fail:
 *
 *   1. the plugin registers exactly ONE provider on the host's seam, that one
 *      registration is a registry — it claims `.py` as `python`, `.java` as
 *      `java` and `.go` as `go` — and the seam's own routing reaches the
 *      provider's `query` with the language id it derived (a fake seam, modelled
 *      on the host's `@deepseek-ai/dsh-lsp`, does the routing);
 *   2. a host WITHOUT the seam loses nothing: the other four primitives still
 *      register, and no LSP tool is registered at all;
 *   3. the tool speaks the model's coordinates — one-based in, the seam's
 *      zero-based out — and surfaces the seam's own failure codes instead of
 *      inventing a message;
 *   4. the answers come from the compiler: the fixture's shadowed name
 *      resolves to the local binding, a builtin resolves to no place in the
 *      file, and an annotation carries the call to the method it names.
 *
 *   5. the provider dispatches on the language id the seam handed it: a Java
 *      question reaches the Java front end, and a Python question still
 *      reaches the Python one — through that one registration;
 *   6. the Java front end answers from javac's own model: the shadowed name
 *      resolves to the local that shadows the field, the argument type names
 *      the overload, the inherited member is answered in the file that
 *      declares it, an interface method is answered with the implementation
 *      that overrides it and not with its declaration, the field's references
 *      are the field's own sites and not the local's, a hover names the
 *      element the compiler resolved, a position that holds no name is
 *      answered empty, and a file the front end cannot read is a NAMED
 *      failure — never an empty answer, and never a bare exception;
 *   7. the Go front end answers from the Go compiler's own model: the field a
 *      local shadows and the local that shadows it are told apart, each keeps
 *      its own set of references, a member promoted out of an embedded struct
 *      is answered where it is declared, an interface method is answered with
 *      the implementation that overrides it, and a hover names the kind, the
 *      name and the type the compiler gives the object — a struct field is a
 *      field, not a variable.
 *
 * The fourth group needs a Python interpreter, the sixth a JDK and the
 * seventh a Go toolchain. A machine without one runs every other check and
 * reports the arm as SKIPPED — a run that skipped an arm never reads as a run
 * that verified it.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/lsp-provider.test.mjs
 * or with any Node: npm test
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as bundle from '../index.js'
import { ModelContext } from './lib/cordis-model.mjs'
import {
  createCompilerProvider,
  GO_SEMANTICS_SCRIPT,
  pythonCandidates,
  resetInterpreterCache,
  resolveGoLauncher,
  resolveJavaLauncher,
  resolvePythonInterpreter,
  SWARM_LSP_PROVIDER_ID,
} from '../tools/lsp/index.mjs'
import { adoptHostRuntime } from './lib/host-interpreter.mjs'

const here = dirnameOf(import.meta.url)
const root = resolve(here, '..')
const fixture = join(here, 'fixtures', 'lsp', 'shadowing.py')
const fixtureLines = readFileSync(fixture, 'utf8').split(/\r?\n/)

// The front end runs under an interpreter. The host ships one beside its own
// tools, and the suite adopts that payload, so the arm measures the compiler
// instead of refusing on a machine whose PATH carries no interpreter.
adoptHostRuntime()

/**
 * The directory a module URL lives in.
 * @param {string} url - the module's own URL.
 * @returns {string} the directory.
 */
function dirnameOf(url) {
  return fileURLToPath(new URL('.', url))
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

/**
 * Assert that a call throws, and that the message says what it must say.
 * @param {string} name - what the check proves.
 * @param {() => Promise<unknown>} run - the call.
 * @param {string} needle - the text the error must carry.
 * @returns {Promise<void>}
 */
async function checkThrows(name, run, needle) {
  try {
    await run()
    check(name, false, 'the call resolved instead of throwing')
  } catch (error) {
    const message = String(error?.message ?? error)
    check(name, message.includes(needle), `message was: ${message}`)
  }
}

/**
 * Assert that a call rejects, and that the failure carries what it must carry.
 * @param {string} name - what the check proves.
 * @param {() => Promise<unknown>} run - the call.
 * @param {object} expected - the code the failure must carry, and text its message must carry.
 * @returns {Promise<void>}
 */
async function checkRejects(name, run, expected) {
  try {
    await run()
    check(name, false, 'the call resolved instead of failing')
  } catch (error) {
    const message = String(error?.message ?? error)
    const code = String(error?.code ?? '')
    const codeOk = expected.code === undefined ? true : code === expected.code
    const textOk = expected.needle === undefined ? true : message.includes(expected.needle)
    check(name, codeOk && textOk, `code was: ${code}; message was: ${message}`)
  }
}

/**
 * Where a token sits in the fixture, as the TEXT places it.
 *
 * The expectation is derived from the file's own bytes, never from the
 * analyzer: the fixture is written so the text is unambiguous, and the
 * compiler's answer is what is checked against it.
 * @param {string} lineText - the line the token is on.
 * @param {string} token - the token to find.
 * @param {number} [occurrence] - which line of that text to take, when the
 *   same line text appears more than once.
 * @returns {object} the zero-based position.
 */
function locate(lineText, token, occurrence = 1) {
  let seen = 0
  for (let line = 0; line < fixtureLines.length; line += 1) {
    if (fixtureLines[line] !== lineText) continue
    seen += 1
    if (seen !== occurrence) continue
    const character = fixtureLines[line].indexOf(token)
    if (character === -1) throw new Error(`the line "${lineText}" does not hold "${token}"`)
    return { line, character }
  }
  throw new Error(`the fixture does not hold the line "${lineText}" ${occurrence} time(s)`)
}

/**
 * The lines a locations answer claims.
 * @param {object} answer - the seam's answer.
 * @returns {number[]} the zero-based lines, in order.
 */
function claimedLines(answer) {
  return (answer?.locations ?? []).map((entry) => entry.range.start.line)
}

/**
 * What an answer says, for the report when a check does not hold.
 *
 * A raised failure is an answer that claims nothing, and the reason it was
 * raised is the evidence a reader needs: the check must report the failure,
 * not fall over on it.
 * @param {object} answer - the seam's answer, or the failure it raised.
 * @returns {string} the evidence.
 */
function describe(answer) {
  const failure = typeof answer?.failure === 'string' ? answer.failure : ''
  const lines = JSON.stringify(claimedLines(answer))
  return failure.length > 0 ? `${lines} — ${failure}` : lines
}

/**
 * Wait until a condition holds, or give up.
 * @param {() => boolean} condition - the condition.
 * @param {number} [timeoutMs] - how long to wait.
 * @returns {Promise<boolean>} whether it held.
 */
async function waitFor(condition, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (condition()) return true
    await new Promise((resolve_) => setTimeout(resolve_, 20))
  }
  return condition()
}

/**
 * The host's seam, modelled on the host's own.
 *
 * The model is the part the plugin's provider depends on: a provider is
 * registered by its id, the query is routed by the file's FINAL extension
 * (lowercased), the provider is handed the request plus the language id the
 * registration named, and a file nobody claims is the seam's own refusal.
 * @returns {object} the fake seam.
 */
function fakeSeam() {
  return {
    providers: [],
    routed: [],
    registerProvider(provider) {
      const id = provider?.id
      if (typeof id !== 'string' || id.trim().length === 0) throw new Error('the provider carries no id')
      if (this.providers.some((entry) => entry.id === id)) {
        const error = new Error(`a provider with the id "${id}" is already registered`)
        error.code = 'LSP_CONFLICT'
        throw error
      }
      const extensions = Object.keys(provider?.extensionToLanguage ?? {})
      if (extensions.length === 0) throw new Error('the provider claims no extension')
      for (const extension of extensions) {
        if (!/^\.[^./\\]+$/.test(extension)) throw new Error(`"${extension}" is not an extension`)
        const language = provider.extensionToLanguage[extension]
        if (typeof language !== 'string' || language.length === 0) throw new Error(`"${extension}" names no language`)
      }
      this.providers.push(provider)
      return () => {
        this.providers = this.providers.filter((entry) => entry !== provider)
      }
    },
    async query(request, signal) {
      const extension = extname(String(request?.filePath ?? '')).toLowerCase()
      const route = this.providers.find((provider) => provider.extensionToLanguage[extension] !== undefined)
      if (route === undefined) {
        const error = new Error(`no LSP provider handles "${request.filePath}"`)
        error.code = 'LSP_UNAVAILABLE'
        throw error
      }
      const languageId = route.extensionToLanguage[extension]
      this.routed.push({ extension, provider: route, languageId, request, signal })
      return route.query({ ...request, languageId }, signal)
    },
  }
}

/**
 * The plugin mounted on a fake host.
 *
 * The host carries every service the plugin may wait for, and the LSP seam
 * only when the scenario asks for one.
 * @param {object} [options] - the scenario's options.
 * @param {object} [options.seam] - the LSP seam the host exposes.
 * @returns {object} the registered tool names and the host's context.
 */
function mountHost(options = {}) {
  const registered = []
  const ctx = new ModelContext()
  ctx.provide('systemPrompt', { section: () => () => {} })
  ctx.provide('agents', { list: () => [], get: () => undefined })
  ctx.provide('skills', { register: () => () => {} })
  ctx.provide('tools', {
    register: (definition) => {
      registered.push(definition.name)
      return () => {}
    },
    getAll: () => [],
  })
  ctx.provide('commands', { register: () => () => {} })
  ctx.provide('worktrees', { create: async () => ({}) })
  ctx.provide('agentTeams', { isEnabled: () => false })
  ctx.provide('subagents', { rootOf: (agent) => agent, listDescendants: async () => [] })
  if (options.seam !== undefined) ctx.provide('lsp', options.seam)
  ctx.plugin({ inject: bundle.inject, apply: bundle.apply })
  return { registered, ctx }
}

// --- 1. the provider is registered on the seam ---------------------------------

{
  const seam = fakeSeam()
  const { registered } = mountHost({ seam })
  const arrived = await waitFor(() => seam.providers.length > 0)

  check('the provider is registered on the seam', arrived, 'no provider was registered')
  check('exactly one provider is registered', seam.providers.length === 1, `got ${seam.providers.length}`)
  const provider = seam.providers[0]
  check('the provider carries a non-empty id',
    typeof provider?.id === 'string' && provider.id.trim().length > 0, JSON.stringify(provider?.id))
  check('the provider claims the extension the seam routes by',
    provider?.extensionToLanguage?.['.py'] !== undefined, JSON.stringify(provider?.extensionToLanguage))
  check('the provider names the language the seam hands it',
    provider?.extensionToLanguage?.['.py'] === 'python', JSON.stringify(provider?.extensionToLanguage?.['.py']))
  // The registration is a registry of languages, not of one file type: it
  // claims the extensions the seam routes to a front end by, and nothing else
  // (R-JAVA-1, R-GO-1, R-TS-1).
  const claimed = ['.py', '.java', '.go', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']
  check('the provider claims no extension but Python, Java, Go and TypeScript',
    Object.keys(provider?.extensionToLanguage ?? {}).every((extension) => claimed.includes(extension)),
    JSON.stringify(Object.keys(provider?.extensionToLanguage ?? {})))
  check('the provider reserves an id of its own', provider?.id === SWARM_LSP_PROVIDER_ID, String(provider?.id))
  check('the LSP tool is registered alongside the provider', registered.includes('swarm_lsp'), registered.join(','))

  // The seam's own routing: a question about a Python file reaches the
  // provider, with the language id the registration named.
  try {
    await seam.query({
      operation: 'hover',
      filePath: 'test/fixtures/lsp/shadowing.py',
      position: { line: 0, character: 0 },
      workspaceRoot: root,
    })
  } catch (error) {
    // The compiler may be absent on this machine. The ROUTING is what this
    // check is about, and the routing happens before the answer.
  }
  check('the seam routes a Python question to the registered provider',
    seam.routed.length === 1 && seam.routed[0].provider === provider, JSON.stringify(seam.routed.map((entry) => entry.provider?.id)))
  check('the seam derives the language id from the registration',
    seam.routed[0]?.languageId === 'python', String(seam.routed[0]?.languageId))
  check('the seam hands the request to the provider whole',
    seam.routed[0]?.request?.operation === 'hover' && seam.routed[0]?.request?.filePath === 'test/fixtures/lsp/shadowing.py',
    JSON.stringify(seam.routed[0]?.request))

  // A file nobody claims is the seam's refusal, not the plugin's guess.
  await checkRejects('a question about a file nobody claims is the seam\'s refusal',
    () => seam.query({
      operation: 'hover',
      filePath: 'src/app.rs',
      position: { line: 0, character: 0 },
      workspaceRoot: root,
    }),
    { code: 'LSP_UNAVAILABLE' })
}

// --- 2. a host without the seam loses nothing ----------------------------------

{
  const { registered } = mountHost()
  await waitFor(() => registered.length > 0)
  check('a host without the seam still registers the other four primitives',
    ['swarm_child', 'swarm_graph', 'swarm_task', 'swarm_worktree'].every((name) => registered.includes(name)),
    registered.join(','))
  check('a host without the seam registers no LSP tool', registered.includes('swarm_lsp') === false, registered.join(','))
}

// --- 3. the tool speaks the model's coordinates and the seam's failures --------

const agent = { id: 'session-lead' }
const signal = new AbortController().signal

/**
 * A tool by name.
 * @param {object[]} tools - the built tools.
 * @param {string} name - the tool name.
 * @returns {object} the tool definition.
 */
function tool(tools, name) {
  const found = tools.find((entry) => entry.name === name)
  if (found === undefined) throw new Error(`no tool named ${name}`)
  return found
}

{
  const calls = []
  const seam = {
    async query(request, querySignal) {
      calls.push({ request, signal: querySignal })
      return { kind: 'locations', locations: [], resolvedWorkspaceUri: '' }
    },
  }
  const tools = bundle.buildSwarmTools({
    agents: { list: () => [], get: () => undefined },
    tools: { register: () => () => {} },
    lsp: seam,
  })
  check('a host with the seam builds the LSP tool', tools.some((entry) => entry.name === 'swarm_lsp'), tools.map((entry) => entry.name).join(','))
  const lsp = tool(tools, 'swarm_lsp')

  const answer = await lsp.execute({
    operation: 'goToDefinition',
    file_path: 'test/fixtures/lsp/shadowing.py',
    line: 18,
    character: 12,
    workspace_root: root,
  }, { agent, signal })
  check('the tool asks the seam with the model\'s own operation', calls[0]?.request?.operation === 'goToDefinition', JSON.stringify(calls[0]?.request))
  check('the tool converts the one-based line into the seam\'s zero-based line',
    calls[0]?.request?.position?.line === 17, JSON.stringify(calls[0]?.request?.position))
  check('the tool converts the one-based character into the seam\'s zero-based character',
    calls[0]?.request?.position?.character === 11, JSON.stringify(calls[0]?.request?.position))
  check('the tool passes the workspace root the seam resolves against',
    calls[0]?.request?.workspaceRoot === root, String(calls[0]?.request?.workspaceRoot))
  check('the tool forwards the cancellation signal', calls[0]?.signal === signal)
  check('the tool returns the seam\'s answer shape', answer?.kind === 'locations' && Array.isArray(answer?.locations), JSON.stringify(answer))

  await checkThrows('the tool refuses an operation it does not know',
    () => lsp.execute({ operation: 'rename', file_path: 'a.py', line: 1, character: 1 }, { agent, signal }), 'does not know the operation')
  await checkThrows('the tool refuses a call without a file',
    () => lsp.execute({ operation: 'hover', file_path: '  ', line: 1, character: 1 }, { agent, signal }), 'needs the file')
  await checkThrows('the tool refuses a zero line',
    () => lsp.execute({ operation: 'hover', file_path: 'a.py', line: 0, character: 1 }, { agent, signal }), 'one-based')
  await checkThrows('the tool refuses a zero character',
    () => lsp.execute({ operation: 'hover', file_path: 'a.py', line: 1, character: 0 }, { agent, signal }), 'one-based')

  // The seam's own failure carries a code, and the tool surfaces that code
  // instead of inventing a message of its own.
  const refusing = {
    async query() {
      const error = new Error('no LSP provider handles "src/app.ts"')
      error.code = 'LSP_UNAVAILABLE'
      throw error
    },
  }
  const refusingTools = bundle.buildSwarmTools({
    agents: { list: () => [], get: () => undefined },
    tools: { register: () => () => {} },
    lsp: refusing,
  })
  await checkThrows('the tool surfaces the seam\'s own failure code',
    () => tool(refusingTools, 'swarm_lsp').execute({
      operation: 'hover', file_path: 'src/app.ts', line: 1, character: 1, workspace_root: root,
    }, { agent, signal }), 'LSP_UNAVAILABLE')

  const withoutSeam = bundle.buildSwarmTools({
    agents: { list: () => [], get: () => undefined },
    tools: { register: () => {} },
  })
  check('a host without the seam builds no LSP tool', withoutSeam.some((entry) => entry.name === 'swarm_lsp') === false,
    withoutSeam.map((entry) => entry.name).join(','))
}

// --- 4. the provider never guesses ---------------------------------------------

{
  // A machine with no interpreter is a NAMED failure, never an empty answer
  // that reads like "nothing is there".
  resetInterpreterCache()
  const provider = createCompilerProvider({ candidates: [] })
  await checkRejects('a provider with no compiler fails instead of answering',
    () => provider.query({
      operation: 'goToDefinition',
      filePath: 'test/fixtures/lsp/shadowing.py',
      position: { line: 0, character: 0 },
      workspaceRoot: root,
    }),
    { code: 'LSP_COMPILER_UNAVAILABLE', needle: 'no Python interpreter was found' })
  await checkRejects('the failure names what is missing and what to do',
    () => provider.query({
      operation: 'goToDefinition',
      filePath: 'test/fixtures/lsp/shadowing.py',
      position: { line: 0, character: 0 },
      workspaceRoot: root,
    }),
    { needle: 'DSH_PYTHON' })
}

// --- 4b. the interpreter the host itself named --------------------------------------

{
  // The packaged host tells the processes it runs where its own runtime
  // payload is, and that payload carries the interpreter. A plugin that runs
  // inside the host reads that setting instead of searching for a directory
  // the host never uses.
  const named = pythonCandidates({
    env: { DSH_PRIMARY_RUNTIME: 'C:\\host\\runtime' },
    execPath: 'C:\\host\\DeepSeek Harness.exe',
  })
  const primary = named.find((entry) => entry.source === 'the host primary runtime')
  check('the runtime the host names is searched for its interpreter',
    primary !== undefined && primary.command === 'C:\\host\\runtime\\dependencies\\python\\python.exe',
    primary === undefined ? 'no primary runtime candidate' : primary.command)
  check('the interpreter of the named runtime is offered for every layout',
    named.filter((entry) => entry.source === 'the host primary runtime').length === 4,
    named.filter((entry) => entry.source === 'the host primary runtime').map((entry) => entry.command).join(','))

  const unnamed = pythonCandidates({
    env: { DSH_PRIMARY_RUNTIME: '   ' },
    execPath: 'C:\\host\\DeepSeek Harness.exe',
  })
  check('a host that names no runtime offers no primary runtime candidate',
    unnamed.some((entry) => entry.source === 'the host primary runtime') === false,
    unnamed.map((entry) => entry.source).join(','))

  const explicit = pythonCandidates({
    env: { DSH_PYTHON: 'D:\\chosen\\python.exe', DSH_PRIMARY_RUNTIME: 'C:\\host\\runtime' },
    execPath: 'C:\\host\\DeepSeek Harness.exe',
  })
  check('a person who chose an interpreter is still asked first',
    explicit[0] !== undefined && explicit[0].command === 'D:\\chosen\\python.exe' && explicit[0].source === 'DSH_PYTHON',
    explicit[0] === undefined ? 'no candidate' : `${explicit[0].source}:${explicit[0].command}`)
}

// --- 5. the answers come from the compiler --------------------------------------

const shadowedUse = locate('    return value', 'value', 1)
const moduleUse = locate('    return value', 'value', 2)
const localBinding = locate('    value = 2', 'value')
const moduleBinding = locate('value = 1', 'value')
const builtinUse = locate('    return len(names)', 'len')
const methodCall = locate('    return shape.area()', 'area')
const methodDefinition = locate('    def area(self):', 'area')
const importName = locate('import helper', 'helper')

check('the fixture is the one the checks are written against',
  localBinding.line < shadowedUse.line && moduleBinding.line < moduleUse.line,
  `local ${localBinding.line}, shadowed use ${shadowedUse.line}`)

resetInterpreterCache()
let interpreter = null
try {
  interpreter = await resolvePythonInterpreter()
} catch {
  interpreter = null
}

if (interpreter === null) {
  console.log('SUITE ARM: the compiler\'s answers = SKIPPED (no Python interpreter was found on this machine)')
} else {
  console.log(`SUITE ARM: the compiler's answers = RAN (${interpreter})`)
  const provider = createCompilerProvider()

  /**
   * Ask the provider one question about the fixture.
   *
   * A raised failure comes back as an answer that claims nothing, with the
   * reason attached: a check must report a failure, not fall over on it.
   * @param {string} operation - the operation.
   * @param {object} position - the zero-based position.
   * @param {string} [filePath] - the file to ask about.
   * @param {string} [workspaceRoot] - the root the answer's paths hang on.
   * @returns {Promise<object>} the seam's answer.
   */
  async function ask(operation, position, filePath = 'test/fixtures/lsp/shadowing.py', workspaceRoot = root) {
    try {
      return await provider.query({ operation, filePath, position, workspaceRoot })
    } catch (error) {
      return { kind: 'locations', locations: [], failure: String(error?.message ?? error) }
    }
  }

  // The shadowed name: the compiler binds the use inside `shadow()` to the
  // LOCAL `value`, and a text search would answer with the module one.
  const shadowed = await ask('goToDefinition', shadowedUse)
  check('the shadowed name resolves to the binding the compiler made',
    claimedLines(shadowed).includes(localBinding.line), describe(shadowed))
  check('the shadowed name does NOT resolve to the enclosing binding',
    claimedLines(shadowed).includes(moduleBinding.line) === false, describe(shadowed))

  const localReferences = await ask('findReferences', localBinding)
  const localLines = claimedLines(localReferences).sort((a, b) => a - b)
  check('the references of a shadowed name are the local ones alone',
    JSON.stringify(localLines) === JSON.stringify([localBinding.line, shadowedUse.line]),
    describe(localReferences))

  const moduleReferences = await ask('findReferences', moduleBinding)
  const moduleLines = claimedLines(moduleReferences).sort((a, b) => a - b)
  check('the references of the module name are the module ones alone',
    JSON.stringify(moduleLines) === JSON.stringify([moduleBinding.line, moduleUse.line]),
    describe(moduleReferences))

  // A builtin has no place in the file, and the compiler says so rather than
  // pointing at the text.
  const builtin = await ask('goToDefinition', builtinUse)
  check('a builtin claims no location in the file', claimedLines(builtin).length === 0, describe(builtin))
  const builtinHover = await ask('hover', builtinUse)
  check('the hover of a builtin names it a builtin',
    String(builtinHover?.hover?.contents ?? '').includes('builtin len'), describe(builtinHover))

  // The annotation carries the call to the method it names.
  const method = await ask('goToDefinition', methodCall)
  check('an annotated call resolves to the method the annotation names',
    claimedLines(method).includes(methodDefinition.line), describe(method))

  // An import names the module it imported, and the module has a file.
  const implementation = await ask('goToImplementation', importName)
  const otherFile = (implementation?.locations ?? []).filter((entry) => !String(entry.uri ?? '').endsWith('shadowing.py'))
  check('an import names the file of the module it imported',
    otherFile.length > 0 && String(otherFile[0].uri).endsWith('helper.py'),
    JSON.stringify((implementation?.locations ?? []).map((entry) => entry.uri)))

  // A file an editor saved with a byte-order mark is ordinary Python, and the
  // answer for it is the answer for the same file without the mark.
  const bomDir = mkdtempSync(join(tmpdir(), 'swarm-lsp-bom-'))
  const bomFile = join(bomDir, 'shadowing-bom.py')
  writeFileSync(bomFile, Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), readFileSync(fixture)]))
  try {
    const bomAnswer = await ask('goToDefinition', shadowedUse, bomFile, bomDir)
    check('a file with a byte-order mark is read the way the compiler reads it',
      claimedLines(bomAnswer).includes(localBinding.line), describe(bomAnswer))
  } finally {
    rmSync(bomDir, { recursive: true, force: true })
  }
}

// --- 6. the provider is a per-language registry (R-JAVA-1) ----------------------

{
  const seam = fakeSeam()
  mountHost({ seam })
  await waitFor(() => seam.providers.length > 0)
  const provider = seam.providers[0]
  const claims = provider?.extensionToLanguage ?? {}

  // ONE registration, and that one registration IS the registry: the map is
  // the whole of it, and the seam routes by it.
  check('the plugin registers exactly one provider on the seam',
    seam.providers.length === 1, `got ${seam.providers.length}`)
  check('the one registration claims the Python, Java, Go and TypeScript extensions, and nothing else',
    JSON.stringify(Object.keys(claims).sort()) === JSON.stringify(['.cjs', '.go', '.java', '.js', '.jsx', '.mjs', '.py', '.ts', '.tsx']),
    JSON.stringify(Object.keys(claims)))
  check('the registration maps .py to the python language id',
    claims['.py'] === 'python', String(claims['.py']))
  check('the registration maps .java to the java language id',
    claims['.java'] === 'java', String(claims['.java']))
  check('the registration maps .ts to the typescript language id',
    claims['.ts'] === 'typescript', String(claims['.ts']))
  check('the registration maps .js to the typescript language id',
    claims['.js'] === 'typescript', String(claims['.js']))

  // What the provider is HANDED is observed through the provider's own
  // `query`: the seam's routing record says which route it took, and the
  // provider's argument says what the provider received.
  const handed = []
  const query = provider.query.bind(provider)
  provider.query = (request, signal) => {
    handed.push(request)
    return query(request, signal)
  }

  /**
   * What the provider was handed for a file.
   * @param {string} filePath - the file the question was about.
   * @returns {object|undefined} the request the provider received.
   */
  function handedFor(filePath) {
    return handed.find((request) => request?.filePath === filePath)
  }

  // A Java question: the seam routes it by the file's final extension and
  // hands the provider the language id that routing derived.
  try {
    await seam.query({
      operation: 'hover',
      filePath: 'test/fixtures/lsp/Shadowing.java',
      position: { line: 0, character: 0 },
      workspaceRoot: root,
    })
  } catch {
    // The Java front end may be absent on this machine. The ROUTING is what
    // this check is about, and the routing happens before the answer.
  }
  const javaRoute = seam.routed.find((entry) => entry.extension === '.java')
  check('the seam routes a Java question to the one registration',
    javaRoute?.provider === provider, JSON.stringify(seam.routed.map((entry) => entry.extension)))
  check('the seam derives the java language id for a Java question',
    javaRoute?.languageId === 'java', String(javaRoute?.languageId))
  check('the provider is handed the java language id the seam derived',
    handedFor('test/fixtures/lsp/Shadowing.java')?.languageId === 'java',
    JSON.stringify(handedFor('test/fixtures/lsp/Shadowing.java')))

  // A Python question takes the same road, through the same one registration.
  try {
    await seam.query({
      operation: 'hover',
      filePath: 'test/fixtures/lsp/shadowing.py',
      position: { line: 0, character: 0 },
      workspaceRoot: root,
    })
  } catch {
    // The Python front end may be absent on this machine. The ROUTING is what
    // this check is about, and the routing happens before the answer.
  }
  const pythonRoute = seam.routed.find((entry) => entry.extension === '.py')
  check('a Python question still reaches the one registration',
    pythonRoute?.provider === provider, JSON.stringify(seam.routed.map((entry) => entry.extension)))
  check('the seam derives the python language id for a Python question',
    pythonRoute?.languageId === 'python', String(pythonRoute?.languageId))
  check('the provider is handed the python language id the seam derived',
    handedFor('test/fixtures/lsp/shadowing.py')?.languageId === 'python',
    JSON.stringify(handedFor('test/fixtures/lsp/shadowing.py')))

  // A TypeScript question takes that road too: the seam routes it by the
  // file's extension and hands the provider the language id the routing
  // derived.
  try {
    await seam.query({
      operation: 'hover',
      filePath: 'test/fixtures/lsp/ts/user.ts',
      position: { line: 0, character: 0 },
      workspaceRoot: root,
    })
  } catch {
    // The TypeScript front end may be absent on this machine. The ROUTING is
    // what this check is about, and the routing happens before the answer.
  }
  const typescriptRoute = seam.routed.find((entry) => entry.extension === '.ts')
  check('a TypeScript question reaches the one registration',
    typescriptRoute?.provider === provider, JSON.stringify(seam.routed.map((entry) => entry.extension)))
  check('the seam derives the typescript language id for a TypeScript question',
    typescriptRoute?.languageId === 'typescript', String(typescriptRoute?.languageId))
  check('the provider is handed the typescript language id the seam derived',
    handedFor('test/fixtures/lsp/ts/user.ts')?.languageId === 'typescript',
    JSON.stringify(handedFor('test/fixtures/lsp/ts/user.ts')))

  // The provider dispatches on that id: a machine with no compiler at all
  // refuses, and the refusal names the compiler the question asked for — the
  // Java front end for a Java question, the Python front end for a Python
  // one. The question carries the id the seam would have handed it.
  resetInterpreterCache()
  const withoutCompilers = createCompilerProvider({ candidates: [] })
  await checkRejects('a Java question reaches the Java front end',
    () => withoutCompilers.query({
      operation: 'hover',
      filePath: 'test/fixtures/lsp/Shadowing.java',
      position: { line: 0, character: 0 },
      workspaceRoot: root,
      languageId: 'java',
    }),
    { code: 'LSP_COMPILER_UNAVAILABLE', needle: 'no Java compiler was found' })
  await checkRejects('a Python question still reaches the Python front end',
    () => withoutCompilers.query({
      operation: 'hover',
      filePath: 'test/fixtures/lsp/shadowing.py',
      position: { line: 0, character: 0 },
      workspaceRoot: root,
      languageId: 'python',
    }),
    { code: 'LSP_COMPILER_UNAVAILABLE', needle: 'no Python interpreter was found' })
  await checkRejects('a TypeScript question reaches the TypeScript front end',
    () => withoutCompilers.query({
      operation: 'hover',
      filePath: 'test/fixtures/lsp/ts/user.ts',
      position: { line: 0, character: 0 },
      workspaceRoot: root,
      languageId: 'typescript',
    }),
    { code: 'LSP_COMPILER_UNAVAILABLE', needle: 'no TypeScript compiler was found' })
}

// --- 7. the Java front end answers from the compiler (R-JAVA-2, R-JAVA-3) ---------

const javaFixture = join(here, 'fixtures', 'lsp', 'Shadowing.java')
const helperFixture = join(here, 'fixtures', 'lsp', 'Helper.java')
const javaLines = readFileSync(javaFixture, 'utf8').split(/\r?\n/)
const helperLines = readFileSync(helperFixture, 'utf8').split(/\r?\n/)

/**
 * Where a name sits in a Java fixture, as the TEXT places it.
 *
 * The expectation is derived from the fixture's own bytes, never from a
 * hard-coded line number: the fixture is written so the text is unambiguous,
 * and the compiler's answer is what is checked against it.
 * @param {string[]} lines - the fixture's lines.
 * @param {string} lineText - the exact text of the line the name is on.
 * @param {string} name - the name to find.
 * @param {number} [nth] - which appearance of the name on that line.
 * @param {number} [lineNo] - which line of that text to take.
 * @returns {object} the zero-based position.
 */
function javaAt(lines, lineText, name, nth = 1, lineNo = 1) {
  let seen = 0
  for (let line = 0; line < lines.length; line += 1) {
    if (lines[line] !== lineText) continue
    seen += 1
    if (seen !== lineNo) continue
    let character = -1
    let from = 0
    for (let count = 0; count < nth; count += 1) {
      character = lines[line].indexOf(name, from)
      if (character === -1) throw new Error(`the line "${lineText}" does not hold "${name}" ${nth} time(s)`)
      from = character + name.length
    }
    return { line, character }
  }
  throw new Error(`the fixture does not hold the line "${lineText}" ${lineNo} time(s)`)
}

/**
 * The range a declared name occupies, as the seam carries a range.
 * @param {string} name - the declared name.
 * @param {object} at - where the name sits.
 * @returns {object} the zero-based range.
 */
function nameRange(name, at) {
  return {
    start: { line: at.line, character: at.character },
    end: { line: at.line, character: at.character + name.length },
  }
}

/**
 * Whether a range is the range a name occupies.
 * @param {object} range - the range the answer carries.
 * @param {object} expected - the range the text puts the name at.
 * @returns {boolean} whether they are the same range.
 */
function sameRange(range, expected) {
  return range?.start?.line === expected.start.line
    && range?.start?.character === expected.start.character
    && range?.end?.line === expected.end.line
    && range?.end?.character === expected.end.character
}

/**
 * What an answer claims, for the report when a check does not hold.
 * @param {object} answer - the answer, or the failure it raised.
 * @returns {string} the evidence.
 */
function answerEvidence(answer) {
  const failure = typeof answer?.failure === 'string' ? answer.failure : ''
  const claimed = JSON.stringify((answer?.locations ?? []).map((entry) => ({ uri: entry.uri, range: entry.range })))
  return failure.length > 0 ? `${claimed} — ${failure}` : claimed
}

// The names the fixture was written for, each located by its own text: the
// field the local shadows, the local, the two overloads, and the member the
// superclass declares.
const javaField = javaAt(javaLines, '    private int counter = 7;', 'counter')
const javaLocal = javaAt(javaLines, '        int counter = 3;', 'counter')
const javaLocalUse = javaAt(javaLines, '        counter = counter + 1;', 'counter', 2)
const javaIntCall = javaAt(javaLines, '        int a = helper(1);', 'helper')
const javaIntOverload = javaAt(javaLines, '    public int helper(int value) {', 'helper')
const javaStringOverload = javaAt(javaLines, '    public String helper(String label) {', 'helper')
const javaInheritedUse = javaAt(javaLines, '        return total;', 'total')
const javaInheritedField = javaAt(helperLines, '    protected int total = 0;', 'total')
const javaNoName = javaAt(javaLines, '        return a + b.length();', 'return')
// The statically imported name, the line that imports it, and the use that
// the compiler resolves it to. The use is where the hover is asked: javac
// keeps the symbol of an imported member on the enclosing select, so a name
// inside the import itself resolves to nothing.
const javaStaticImport = javaAt(javaLines, 'import static java.lang.Math.PI;', 'PI')
const javaStaticImportUse = javaAt(javaLines, '        return PI * total;', 'PI')
// The three lines that read "counter": the local's read comes first in the
// file, then the field's two. The order in the file is what tells them
// apart, so the premise check below holds it.
const javaLocalRead = javaAt(javaLines, '        return counter;', 'counter', 1, 1)
const javaFieldRead = javaAt(javaLines, '        return counter;', 'counter', 1, 2)
const javaFieldReadInDescribe = javaAt(javaLines, '        return counter;', 'counter', 1, 3)
// The interface method, declared in the superclass, and the implementation
// that answers it in the subclass.
const javaInterfaceMethod = javaAt(helperLines, '        int describe();', 'describe')
const javaImplementation = javaAt(javaLines, '    public int describe() {', 'describe')

check('the Java fixture is the one the checks are written against',
  javaField.line < javaLocal.line
    && javaLocal.line < javaLocalUse.line
    && javaLocalUse.line < javaLocalRead.line
    && javaLocalRead.line < javaFieldRead.line
    && javaFieldRead.line < javaFieldReadInDescribe.line
    && javaStaticImport.line < javaStaticImportUse.line,
  `field ${javaField.line}, local ${javaLocal.line}, use ${javaLocalUse.line}, local read ${javaLocalRead.line}, field reads ${javaFieldRead.line} and ${javaFieldReadInDescribe.line}`)

resetInterpreterCache()
let javaLauncher = null
try {
  javaLauncher = await resolveJavaLauncher()
} catch {
  javaLauncher = null
}

if (javaLauncher === null) {
  console.log('SUITE ARM: the Java front end\'s answers = SKIPPED (no JDK was found on this machine)')
} else {
  console.log(`SUITE ARM: the Java front end's answers = RAN (${javaLauncher})`)
  const javaProvider = createCompilerProvider()

  /**
   * Ask the Java front end one question about a Java file.
   *
   * A raised failure comes back as an answer that claims nothing, with the
   * reason and its NAME attached: a check must report a failure, not fall
   * over on it, and a named failure is the thing R-JAVA-3 asks for.
   * @param {string} operation - the operation.
   * @param {object} position - the zero-based position.
   * @param {string} [filePath] - the file the question is about.
   * @returns {Promise<object>} the seam's answer.
   */
  async function askJava(operation, position, filePath = 'test/fixtures/lsp/Shadowing.java') {
    try {
      return await javaProvider.query({
        operation,
        filePath,
        position,
        workspaceRoot: root,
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

  // The compiler's answer, asked the way a caller asks: through the tool, in
  // the model's own one-based coordinates. The shadowed name resolves to the
  // local that shadows the field — the answer a text search cannot give.
  const javaSeam = fakeSeam()
  mountHost({ seam: javaSeam })
  await waitFor(() => javaSeam.providers.length > 0)
  const javaTools = bundle.buildSwarmTools({
    agents: { list: () => [], get: () => undefined },
    tools: { register: () => () => {} },
    lsp: javaSeam,
  })
  const javaTool = tool(javaTools, 'swarm_lsp')
  let shadowedAnswer = null
  let shadowedFailure = ''
  try {
    shadowedAnswer = await javaTool.execute({
      operation: 'goToDefinition',
      file_path: 'test/fixtures/lsp/Shadowing.java',
      line: javaLocalUse.line + 1,
      character: javaLocalUse.character + 1,
      workspace_root: root,
    }, { agent, signal })
  } catch (error) {
    shadowedFailure = String(error?.message ?? error)
  }
  const shadowedLocations = shadowedAnswer?.locations ?? []
  check('the compiler binds the shadowed name to the local, not to the field',
    shadowedFailure.length === 0
      && shadowedLocations.length === 1
      && String(shadowedLocations[0].uri).endsWith('Shadowing.java')
      && sameRange(shadowedLocations[0].range, nameRange('counter', javaLocal))
      && claimedLines(shadowedAnswer).includes(javaField.line) === false,
    shadowedFailure || answerEvidence(shadowedAnswer))

  // The argument type names the overload: the compiler binds the call to the
  // one that takes an int, and a text search cannot tell the two apart.
  const overload = await askJava('goToDefinition', javaIntCall)
  const overloadLocations = overload?.locations ?? []
  check('the compiler picks the overload the argument type names',
    overloadLocations.length === 1
      && String(overloadLocations[0].uri).endsWith('Shadowing.java')
      && sameRange(overloadLocations[0].range, nameRange('helper', javaIntOverload))
      && claimedLines(overload).includes(javaStringOverload.line) === false,
    answerEvidence(overload))

  // The inherited member is answered where it is DECLARED, in the other file.
  const inherited = await askJava('goToDefinition', javaInheritedUse)
  const inheritedLocations = inherited?.locations ?? []
  check('the compiler answers an inherited member in the file that declares it',
    inheritedLocations.length === 1
      && String(inheritedLocations[0].uri).endsWith('Helper.java')
      && sameRange(inheritedLocations[0].range, nameRange('total', javaInheritedField)),
    answerEvidence(inherited))

  // A position that holds no name is answered empty — not an error, and not a
  // guess at the nearest name.
  const empty = await askJava('goToDefinition', javaNoName)
  check('a position the compiler cannot resolve claims no location',
    empty?.kind === 'locations'
      && (empty?.locations ?? []).length === 0
      && typeof empty?.failure !== 'string',
    answerEvidence(empty))

  // The hover names the element the compiler resolved: the field the static
  // import brings in. The words are javac's own — the kind, the type and the
  // name of the element — and the range is where the name sits in the file.
  // The cursor is on the USE, not on the import: javac keeps the symbol of an
  // imported member on the enclosing select, so a name inside the import
  // itself resolves to nothing.
  const hover = await askJava('hover', javaStaticImportUse)
  const hovered = hover?.hover ?? null
  check('the hover names the field the static import brings in',
    hover?.kind === 'hover'
      && hovered !== null
      && /field\s+double\s+PI\b/.test(String(hovered.contents))
      && sameRange(hovered.range, nameRange('PI', javaStaticImportUse)),
    `kind=${hover?.kind} hover=${JSON.stringify(hovered)} `
      + `failure=${hover?.failure ?? ''} code=${hover?.failureCode ?? ''}`)

  // A file the front end cannot read is a NAMED failure: the front end says
  // what it could not read and the provider carries the name on. It is never
  // an empty answer, and never a bare exception.
  const unreadable = await askJava('goToDefinition', { line: 0, character: 0 }, 'test/fixtures/lsp/DoesNotExist.java')
  check('a Java file the front end cannot read is a named failure, not an empty answer',
    unreadable.failureCode === 'LSP_COMPILER_ERROR'
      && String(unreadable.failure).includes('NoSuchFileException'),
    `code=${unreadable.failureCode} failure=${unreadable.failure}`)

  // Every site the compiler resolves to the field: its declaration and the
  // two reads that mean the field. The local's uses resolve to the local, and
  // a text search cannot tell the two apart.
  const references = await askJava('findReferences', javaField)
  const referenceLocations = references?.locations ?? []
  const referenceLines = referenceLocations.map((entry) => entry.range?.start?.line ?? -1).sort((a, b) => a - b)
  const expectedLines = [javaField.line, javaFieldRead.line, javaFieldReadInDescribe.line]
  check('every reference the compiler resolves to the field, and none to the local',
    referenceLocations.length === expectedLines.length
      && referenceLocations.every((entry) => String(entry.uri).endsWith('Shadowing.java'))
      && referenceLines.join(',') === expectedLines.join(',')
      && sameRange(
        referenceLocations.find((entry) => entry.range?.start?.line === javaField.line)?.range,
        nameRange('counter', javaField),
      ),
    answerEvidence(references))

  // The interface method resolves to the IMPLEMENTATION, in the other file —
  // and to nothing else. A text search would claim the declaration too.
  const implementation = await askJava('goToImplementation', javaInterfaceMethod, 'test/fixtures/lsp/Helper.java')
  const implementationLocations = implementation?.locations ?? []
  check('the compiler answers an interface method with the implementation, not the declaration',
    implementationLocations.length === 1
      && String(implementationLocations[0].uri).endsWith('Shadowing.java')
      && sameRange(implementationLocations[0].range, nameRange('describe', javaImplementation))
      && claimedLines(implementation).includes(javaInterfaceMethod.line) === false,
    answerEvidence(implementation))
}

// --- 8. the tool's coordinates are the Java file's own (R-JAVA-3) -----------------

{
  // The conversion has one home, and it is the tool's: the seam's wire is
  // zero-based, whatever language the file is written in.
  const calls = []
  const seam = {
    async query(request, querySignal) {
      calls.push({ request, signal: querySignal })
      return { kind: 'locations', locations: [], resolvedWorkspaceUri: '' }
    },
  }
  const tools = bundle.buildSwarmTools({
    agents: { list: () => [], get: () => undefined },
    tools: { register: () => () => {} },
    lsp: seam,
  })
  const lsp = tool(tools, 'swarm_lsp')
  await lsp.execute({
    operation: 'goToDefinition',
    file_path: 'test/fixtures/lsp/Shadowing.java',
    line: javaLocalUse.line + 1,
    character: javaLocalUse.character + 1,
    workspace_root: root,
  }, { agent, signal })
  check('the tool hands the seam a zero-based position for a Java file',
    calls[0]?.request?.position?.line === javaLocalUse.line
      && calls[0]?.request?.position?.character === javaLocalUse.character,
    JSON.stringify(calls[0]?.request?.position))
}

// --- 9. the compiler's absence is a named failure (R-JAVA-4) ---------------------

{
  // A machine with no JDK is a NAMED failure, and the name says what to do
  // and what was tried. The candidate list is offered on purpose, so the
  // question is asked exactly the same way on every machine: a host that has
  // a JDK cannot pass this by being a host that has a JDK.
  resetInterpreterCache()
  const withoutCompiler = createCompilerProvider({
    javaCandidates: [{ command: 'swarm-lsp-no-such-jdk', kind: 'path', source: 'the suite' }],
  })
  const javaQuestion = {
    operation: 'goToDefinition',
    filePath: 'test/fixtures/lsp/Shadowing.java',
    position: { line: 0, character: 0 },
    workspaceRoot: root,
  }
  await checkRejects('a Java question with no JDK fails instead of answering',
    () => withoutCompiler.query(javaQuestion),
    { code: 'LSP_COMPILER_UNAVAILABLE', needle: 'no Java compiler was found' })
  await checkRejects('the failure names the setting to change',
    () => withoutCompiler.query(javaQuestion),
    { needle: 'DSH_JAVA_HOME' })
  await checkRejects('the failure names what was tried, and the list is never empty',
    () => withoutCompiler.query(javaQuestion),
    { needle: 'swarm-lsp-no-such-jdk' })
}

// --- 10. the Go front end answers from the compiler (R-GO-1, R-GO-2, R-GO-3) ----

const goFixture = join(here, 'fixtures', 'lsp', 'go', 'counter.go')
const goLines = readFileSync(goFixture, 'utf8').split(/\r?\n/)

/**
 * Where a name sits in the Go fixture, as the TEXT places it.
 *
 * The expectation is derived from the file's own bytes, never from the front
 * end: the line is found by the text that names it, and the name is found in
 * that line, so a change to the fixture moves the expectation with it. The
 * line is matched on its trimmed text, so the indentation is never written
 * out and never has to be guessed.
 * @param {string} marker - the text that names the line.
 * @param {string} name - the name to find on that line.
 * @param {number} [nth] - which appearance of the name on that line.
 * @returns {object} the zero-based position.
 */
function goAt(marker, name, nth = 1) {
  const hits = []
  for (let line = 0; line < goLines.length; line += 1) {
    if (goLines[line].trim().startsWith(marker)) hits.push(line)
  }
  if (hits.length !== 1) {
    throw new Error(`the fixture holds a line starting with "${marker}" ${hits.length} time(s); it must hold it once`)
  }
  const line = hits[0]
  let character = -1
  let from = 0
  for (let count = 0; count < nth; count += 1) {
    character = goLines[line].indexOf(name, from)
    if (character === -1) throw new Error(`the line "${goLines[line]}" does not hold "${name}" ${nth} time(s)`)
    from = character + name.length
  }
  return { line, character }
}

/**
 * The type the fixture writes after a name, so the hover's words are derived
 * from the fixture's own bytes too.
 * @param {string} marker - the text that names the line.
 * @param {string} name - the name the type follows.
 * @returns {string} the type.
 */
function goTypeAfter(marker, name) {
  const at = goAt(marker, name)
  return goLines[at.line].slice(at.character + name.length).trim()
}

/**
 * A position as the suite names it, so two positions can be compared.
 * @param {object} at - the zero-based position.
 * @returns {string} the position.
 */
function site(at) {
  return `${at.line}:${at.character}`
}

// The names the fixture was written for, each located by its own text: the
// field the local shadows, the local, the two uses of the same name on one
// line, the field's other use, the promoted member with the declaration it
// comes from, and the interface method with the implementation that answers
// it.
const goFieldDecl = goAt('total int', 'total')
const goLocalDecl = goAt('total := n', 'total')
const goFieldUse = goAt('return c.total + total', 'total', 1)
const goLocalUse = goAt('return c.total + total', 'total', 2)
const goFieldUseInDescribe = goAt('return fmt.Sprintf("counter %d", c.total)', 'total')
const goPromotedDecl = goAt('Name string', 'Name')
const goPromotedUse = goAt('return w.Name', 'Name')
const goInterfaceMethod = goAt('Speak() string', 'Speak')
const goImplementation = goAt('func (d Dog) Speak() string {', 'Speak')
const goLocalAssignLeft = goAt('total = total + 1', 'total', 1)
const goLocalAssignRight = goAt('total = total + 1', 'total', 2)

check('the Go fixture is the one the checks are written against',
  goFieldDecl.line < goLocalDecl.line
    && goLocalDecl.line < goFieldUse.line
    && goFieldUse.line === goLocalUse.line
    && goFieldUse.character < goLocalUse.character
    && goFieldUseInDescribe.line > goFieldUse.line
    && goPromotedDecl.line < goPromotedUse.line
    && goInterfaceMethod.line < goImplementation.line,
  `field ${goFieldDecl.line}, local ${goLocalDecl.line}, uses ${goFieldUse.line} and ${goLocalUse.line}, promoted ${goPromotedDecl.line}, interface ${goInterfaceMethod.line}, implementation ${goImplementation.line}`)

resetInterpreterCache()
let goLauncher = null
try {
  goLauncher = await resolveGoLauncher()
} catch {
  goLauncher = null
}

if (goLauncher === null) {
  console.log('SUITE ARM: the Go front end\'s answers = SKIPPED (no Go toolchain was found on this machine)')
} else {
  console.log(`SUITE ARM: the Go front end's answers = RAN (${goLauncher})`)
  const goProvider = createCompilerProvider()

  /**
   * Ask the Go front end one question about the Go fixture.
   *
   * A raised failure comes back as an answer that claims nothing, with the
   * reason and its NAME attached: a check reports a failure, it does not fall
   * over on one.
   * @param {string} operation - the operation.
   * @param {object} position - the zero-based position.
   * @param {string} [filePath] - the file to ask about.
   * @returns {Promise<object>} the seam's answer.
   */
  async function askGo(operation, position, filePath = 'test/fixtures/lsp/go/counter.go') {
    try {
      return await goProvider.query({
        operation,
        filePath,
        position,
        workspaceRoot: root,
        languageId: 'go',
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

  // The ROUTING: the seam routes a `.go` file to the one registration, and
  // the registration hands the provider the language id the seam derived.
  const goSeam = fakeSeam()
  mountHost({ seam: goSeam })
  await waitFor(() => goSeam.providers.length > 0)
  const goRegistered = goSeam.providers[0]
  check('the one registration maps .go to the go language id',
    goRegistered?.extensionToLanguage?.['.go'] === 'go',
    JSON.stringify(goRegistered?.extensionToLanguage))
  try {
    await goSeam.query({
      operation: 'hover',
      filePath: 'test/fixtures/lsp/go/counter.go',
      position: { line: 0, character: 0 },
      workspaceRoot: root,
    })
  } catch {
    // The Go front end may be absent on this machine. The ROUTING is what
    // this check is about, and the routing happens before the answer.
  }
  const goRoute = goSeam.routed.find((entry) => entry.extension === '.go')
  check('the seam routes a Go question to the one registration',
    goRoute?.provider === goRegistered,
    JSON.stringify(goSeam.routed.map((entry) => entry.extension)))
  check('the seam derives the go language id for a Go question',
    goRoute?.languageId === 'go', String(goRoute?.languageId))

  // The front end the provider runs is the Go file beside the provider:
  // `tools/lsp/go-semantics/go-semantics.go`.
  check('the Go front end the provider runs is the Go file beside the provider',
    existsSync(GO_SEMANTICS_SCRIPT) && GO_SEMANTICS_SCRIPT.endsWith('go-semantics.go'),
    GO_SEMANTICS_SCRIPT)

  // The compiler binds the FIELD's use to the field's declaration, and the
  // LOCAL's use — on the very same line — to the local's declaration. A text
  // search cannot tell the two apart; the compiler can, and does.
  const fieldAnswer = await askGo('goToDefinition', goFieldUse)
  check('the compiler binds the field\'s use to the field\'s declaration',
    fieldAnswer?.kind === 'locations'
      && (fieldAnswer?.locations ?? []).length === 1
      && String(fieldAnswer.locations[0].uri).endsWith('counter.go')
      && sameRange(fieldAnswer.locations[0].range, nameRange('total', goFieldDecl)),
    answerEvidence(fieldAnswer))

  const localAnswer = await askGo('goToDefinition', goLocalUse)
  check('the compiler binds the local\'s use to the local\'s declaration',
    localAnswer?.kind === 'locations'
      && (localAnswer?.locations ?? []).length === 1
      && String(localAnswer.locations[0].uri).endsWith('counter.go')
      && sameRange(localAnswer.locations[0].range, nameRange('total', goLocalDecl))
      && claimedLines(localAnswer).includes(goFieldDecl.line) === false,
    answerEvidence(localAnswer))

  // The promoted member: `w.Name` is a field of the EMBEDDED struct, so the
  // answer crosses the embedding and names the place the field is declared.
  const promoted = await askGo('goToDefinition', goPromotedUse)
  check('the compiler answers a promoted member where it is declared',
    (promoted?.locations ?? []).length === 1
      && String(promoted.locations[0].uri).endsWith('counter.go')
      && sameRange(promoted.locations[0].range, nameRange('Name', goPromotedDecl)),
    answerEvidence(promoted))

  // The references are the FIELD's own sites and not the local's. The two
  // names share a line, so every site is compared as a line AND a character.
  const fieldReferences = await askGo('findReferences', goFieldDecl)
  const observedFieldSites = (fieldReferences?.locations ?? []).map((entry) => site({
    line: entry.range?.start?.line ?? -1,
    character: entry.range?.start?.character ?? -1,
  })).sort()
  const expectedFieldSites = [site(goFieldDecl), site(goFieldUse), site(goFieldUseInDescribe)].sort()
  check('every reference the compiler resolves to the field, and none to the local',
    (fieldReferences?.locations ?? []).length === expectedFieldSites.length
      && (fieldReferences?.locations ?? []).every((entry) => String(entry.uri).endsWith('counter.go'))
      && JSON.stringify(observedFieldSites) === JSON.stringify(expectedFieldSites),
    answerEvidence(fieldReferences))

  // The LOCAL keeps its own sites: the declaration, the two sides of the
  // assignment and the read on the return. The field's declaration is not one
  // of them — the two names are two objects, and each has its own set.
  const localReferences = await askGo('findReferences', goLocalDecl)
  const observedLocalSites = (localReferences?.locations ?? []).map((entry) => site({
    line: entry.range?.start?.line ?? -1,
    character: entry.range?.start?.character ?? -1,
  })).sort()
  const expectedLocalSites = [
    site(goLocalDecl),
    site(goLocalAssignLeft),
    site(goLocalAssignRight),
    site(goLocalUse),
  ].sort()
  check('the references of the local are the local\'s own sites, and the field\'s are not among them',
    (localReferences?.locations ?? []).length === expectedLocalSites.length
      && (localReferences?.locations ?? []).every((entry) => String(entry.uri).endsWith('counter.go'))
      && JSON.stringify(observedLocalSites) === JSON.stringify(expectedLocalSites)
      && claimedLines(localReferences).includes(goFieldDecl.line) === false,
    answerEvidence(localReferences))

  // The promoted member is the EMBEDDED struct\'s field, so its own sites are
  // the declaration it comes from and the use that reached it through the
  // embedding.
  const promotedReferences = await askGo('findReferences', goPromotedUse)
  const observedPromotedSites = (promotedReferences?.locations ?? []).map((entry) => site({
    line: entry.range?.start?.line ?? -1,
    character: entry.range?.start?.character ?? -1,
  })).sort()
  const expectedPromotedSites = [site(goPromotedDecl), site(goPromotedUse)].sort()
  check('the references of a promoted member are the field it was promoted from',
    (promotedReferences?.locations ?? []).length === expectedPromotedSites.length
      && (promotedReferences?.locations ?? []).every((entry) => String(entry.uri).endsWith('counter.go'))
      && JSON.stringify(observedPromotedSites) === JSON.stringify(expectedPromotedSites),
    answerEvidence(promotedReferences))

  // The interface method resolves to the IMPLEMENTATION, and to nothing else.
  const implementation = await askGo('goToImplementation', goInterfaceMethod)
  check('the compiler answers an interface method with the implementation, not the declaration',
    (implementation?.locations ?? []).length === 1
      && String(implementation.locations[0].uri).endsWith('counter.go')
      && sameRange(implementation.locations[0].range, nameRange('Speak', goImplementation))
      && claimedLines(implementation).includes(goInterfaceMethod.line) === false,
    answerEvidence(implementation))

  // The hover names the kind, the name and the type the compiler resolved.
  const hover = await askGo('hover', goLocalUse)
  const hovered = hover?.hover ?? null
  check('the hover names the kind, the name and the type the compiler resolved',
    hover?.kind === 'hover'
      && hovered !== null
      && /\bvar\b/.test(String(hovered.contents))
      && String(hovered.contents).includes('total')
      && String(hovered.contents).includes('int')
      && sameRange(hovered.range, nameRange('total', goLocalUse)),
    `kind=${hover?.kind} hover=${JSON.stringify(hovered)} failure=${hover?.failure ?? ''} code=${hover?.failureCode ?? ''}`)

  // The kind is the one the COMPILER gives the object: a struct field is a
  // field, not a variable, and the local that shadows its name is a var. The
  // type comes from the fixture\'s own line.
  const fieldHover = await askGo('hover', goFieldUse)
  const fieldHovered = fieldHover?.hover ?? null
  check('the hover names a struct field a field, the way the compiler does',
    fieldHover?.kind === 'hover'
      && fieldHovered !== null
      && String(fieldHovered.contents) === `field total ${goTypeAfter('total int', 'total')}`
      && sameRange(fieldHovered.range, nameRange('total', goFieldUse)),
    `kind=${fieldHover?.kind} hover=${JSON.stringify(fieldHovered)} failure=${fieldHover?.failure ?? ''} code=${fieldHover?.failureCode ?? ''}`)

  const promotedHover = await askGo('hover', goPromotedUse)
  const promotedHovered = promotedHover?.hover ?? null
  check('the hover names a promoted member by the field it came from',
    promotedHover?.kind === 'hover'
      && promotedHovered !== null
      && String(promotedHovered.contents) === `field Name ${goTypeAfter('Name string', 'Name')}`
      && sameRange(promotedHovered.range, nameRange('Name', goPromotedUse)),
    `kind=${promotedHover?.kind} hover=${JSON.stringify(promotedHovered)} failure=${promotedHover?.failure ?? ''} code=${promotedHover?.failureCode ?? ''}`)

  // The answer's shape: the seam's own shape, not the front end's JSON.
  check('a locations answer carries the seam\'s own shape',
    fieldAnswer?.kind === 'locations'
      && Array.isArray(fieldAnswer?.locations)
      && String(fieldAnswer.locations[0]?.uri).startsWith('file://')
      && String(fieldAnswer.locations[0]?.uri).endsWith('/counter.go')
      && fieldAnswer.locations[0]?.range?.start?.line === goFieldDecl.line
      && typeof fieldAnswer.resolvedWorkspaceUri === 'string',
    JSON.stringify(fieldAnswer))
  check('a hover answer carries the seam\'s own shape',
    hover?.kind === 'hover'
      && hovered !== null
      && typeof hovered.contents === 'string'
      && hovered.range?.start?.line === goLocalUse.line,
    JSON.stringify(hover))
}

// --- 11. the Go toolchain's absence is a named refusal (R-GO-5) -----------------

{
  // A machine with no Go toolchain is a NAMED failure, and the name says what
  // to change and what was tried. The candidate list is offered on purpose, so
  // the question is asked exactly the same way on every machine: a host that
  // HAS a toolchain cannot pass this by being a host that has a toolchain.
  resetInterpreterCache()
  const withoutToolchain = createCompilerProvider({
    goCandidates: [{ command: 'swarm-lsp-no-such-go', kind: 'path', source: 'the suite' }],
  })
  const goQuestion = {
    operation: 'goToDefinition',
    filePath: 'test/fixtures/lsp/go/counter.go',
    position: { line: 0, character: 0 },
    workspaceRoot: root,
    languageId: 'go',
  }
  await checkRejects('a Go question with no toolchain fails instead of answering',
    () => withoutToolchain.query(goQuestion),
    { code: 'LSP_COMPILER_UNAVAILABLE', needle: 'no Go toolchain was found' })
  await checkRejects('the Go failure names the setting to change',
    () => withoutToolchain.query(goQuestion),
    { needle: 'DSH_GO_HOME' })
  await checkRejects('the Go failure names what was tried, and the list is never empty',
    () => withoutToolchain.query(goQuestion),
    { needle: 'swarm-lsp-no-such-go' })
}

// --- the report -----------------------------------------------------------------

// --- 12. the TypeScript arm answers from the compiler's language service --------

{
  const tsRoot = join(here, 'fixtures', 'lsp', 'ts')
  const tsFixture = join(tsRoot, 'user.ts')
  const tsBase = join(tsRoot, 'base.ts')

  /**
   * Where a name sits in a TypeScript fixture, the front end's own way:
   * zero-based, as its own contract says.
   * @param {string} file - the file to look in.
   * @param {string} needle - the text of the line the name is on.
   * @param {string} name - the name itself.
   * @returns {{line: number, character: number}} the position.
   */
  function tsAt(file, needle, name) {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/)
    const index = lines.findIndex((line) => line.includes(needle))
    return { line: index, character: lines[index].indexOf(name) }
  }

  const seam = fakeSeam()
  mountHost({ seam })
  await waitFor(() => seam.providers.length > 0)

  const use = tsAt(tsFixture, 'return greet(name)', 'greet')
  const declaration = tsAt(tsBase, 'export function greet(', 'greet')

  // The seam routes the question by the file's extension, the provider answers
  // in the seam's own shape, and the answer names the file the name is bound
  // in — across the module boundary, from the compiler's own language service.
  const answer = await seam.query({
    operation: 'goToDefinition',
    filePath: tsFixture,
    position: use,
    workspaceRoot: tsRoot,
  })
  check('the provider answers a TypeScript question with the seam\'s own shape',
    answer?.kind === 'locations'
      && Array.isArray(answer.locations)
      && answer.locations.length === 1,
    `the answer was ${JSON.stringify(answer)}`)
  check('the answer names the file the name is bound in, across the module boundary',
    String(answer?.locations?.[0]?.uri ?? '').endsWith('/ts/base.ts')
      && answer.locations[0].range.start.line === declaration.line
      && answer.locations[0].range.start.character === declaration.character,
    `the answer was ${JSON.stringify(answer)}`)

  // A machine with no TypeScript compiler is a NAMED failure, and the name says
  // what to change and what was tried — the same shape the Java and Go arms
  // have. The candidate list is offered on purpose, so the question is asked
  // exactly the same way on every machine.
  resetInterpreterCache()
  const withoutCompiler = createCompilerProvider({
    typescriptCandidates: [{ location: 'swarm-lsp-no-such-typescript', kind: 'path', source: 'the suite' }],
  })
  const tsQuestion = {
    operation: 'goToDefinition',
    filePath: tsFixture,
    position: use,
    workspaceRoot: tsRoot,
    languageId: 'typescript',
  }
  await checkRejects('a TypeScript question with no compiler fails instead of answering',
    () => withoutCompiler.query(tsQuestion),
    { code: 'LSP_COMPILER_UNAVAILABLE', needle: 'no TypeScript compiler was found' })
  await checkRejects('the TypeScript failure names the setting to change',
    () => withoutCompiler.query(tsQuestion),
    { needle: 'DSH_TYPESCRIPT' })
  await checkRejects('the TypeScript failure names what was tried, and the list is never empty',
    () => withoutCompiler.query(tsQuestion),
    { needle: 'swarm-lsp-no-such-typescript' })
}

const failed = checks.filter((entry) => !entry.ok)
console.log(`SUITE CHECKS: ${checks.length}`)
if (failed.length > 0) {
  console.log(`FAILED ${failed.length} of ${checks.length} checks`)
  for (const entry of failed) console.log(`  FAIL ${entry.name}${entry.detail ? ` — ${entry.detail}` : ''}`)
  process.exitCode = 1
} else {
  console.log(`ALL CHECKS PASSED (${checks.length})`)
}
