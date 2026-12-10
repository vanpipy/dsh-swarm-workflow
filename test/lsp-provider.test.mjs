/**
 * The compiler-backed LSP provider, and the tool that asks it.
 *
 * The provider answers navigation questions from the interpreter's own front
 * end — `ast` for the tree and its positions, `symtable` for the scopes the
 * compiler resolved — so a name is bound the way the compiler binds it and not
 * the way the next piece of text that happens to spell it happens to sit.
 *
 * This suite proves four things, and each of them can fail:
 *
 *   1. the plugin registers exactly ONE provider on the host's seam, the
 *      provider claims the extension the seam routes by, and the seam's own
 *      routing reaches the provider's `query` (a fake seam, modelled on the
 *      host's `@deepseek-ai/dsh-lsp`, does the routing);
 *   2. a host WITHOUT the seam loses nothing: the other four primitives still
 *      register, and no LSP tool is registered at all;
 *   3. the tool speaks the model's coordinates — one-based in, the seam's
 *      zero-based out — and surfaces the seam's own failure codes instead of
 *      inventing a message;
 *   4. the answers come from the compiler: the fixture's shadowed name
 *      resolves to the local binding, a builtin resolves to no place in the
 *      file, and an annotation carries the call to the method it names.
 *
 * The fourth group needs a Python interpreter. A machine without one runs
 * every other check and reports the arm as SKIPPED — a run that skipped an arm
 * never reads as a run that verified it.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/lsp-provider.test.mjs
 * or with any Node: npm test
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as bundle from '../index.js'
import { ModelContext } from './lib/cordis-model.mjs'
import {
  createCompilerProvider,
  resetInterpreterCache,
  resolvePythonInterpreter,
  SWARM_LSP_PROVIDER_ID,
} from '../tools/lsp/index.mjs'

const here = dirnameOf(import.meta.url)
const root = resolve(here, '..')
const fixture = join(here, 'fixtures', 'lsp', 'shadowing.py')
const fixtureLines = readFileSync(fixture, 'utf8').split(/\r?\n/)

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
  ctx.provide('agents', { list: () => [], get: () => undefined, roots: () => [], isOwnedBy: () => false })
  ctx.provide('skills', { register: () => () => {} })
  ctx.provide('tools', {
    register: (definition) => {
      registered.push(definition.name)
      return () => {}
    },
    schemas: () => [],
  })
  ctx.provide('commands', { register: () => () => {} })
  ctx.provide('worktrees', { create: async () => ({}) })
  ctx.provide('agentTeams', { tryMembership: () => undefined })
  ctx.provide('subagents', { listChildren: async () => [] })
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
  check('the provider claims no extension but Python',
    Object.keys(provider?.extensionToLanguage ?? {}).every((extension) => extension === '.py'),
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
      filePath: 'src/app.ts',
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
    agents: { roots: () => [], list: () => [], get: () => undefined, isOwnedBy: () => false },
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
    agents: { roots: () => [], list: () => [], get: () => undefined, isOwnedBy: () => false },
    tools: { register: () => () => {} },
    lsp: refusing,
  })
  await checkThrows('the tool surfaces the seam\'s own failure code',
    () => tool(refusingTools, 'swarm_lsp').execute({
      operation: 'hover', file_path: 'src/app.ts', line: 1, character: 1, workspace_root: root,
    }, { agent, signal }), 'LSP_UNAVAILABLE')

  const withoutSeam = bundle.buildSwarmTools({
    agents: { roots: () => [], list: () => [], get: () => undefined, isOwnedBy: () => false },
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

// --- the report -----------------------------------------------------------------

const failed = checks.filter((entry) => !entry.ok)
console.log(`SUITE CHECKS: ${checks.length}`)
if (failed.length > 0) {
  console.log(`FAILED ${failed.length} of ${checks.length} checks`)
  for (const entry of failed) console.log(`  FAIL ${entry.name}${entry.detail ? ` — ${entry.detail}` : ''}`)
  process.exitCode = 1
} else {
  console.log(`ALL CHECKS PASSED (${checks.length})`)
}
