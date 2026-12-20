/**
 * The seam refuses an operation it does not serve.
 *
 * The provider answers four questions — goToDefinition, findReferences,
 * goToImplementation and hover — and the seam carries their answers in two
 * kinds: `locations` and `hover`. `documentSymbols` is none of the four. The
 * front ends refuse an operation they do not serve; the seam refused nothing,
 * so a documentSymbols request came back as "there are no symbols here" for a
 * file that holds many — a false answer, where a refusal is the truth (D8, in
 * `.agents/reports/lsp-and-style-java-and-go-on-swarm-lab.md`).
 *
 * This suite proves five things, and each of them can fail:
 *
 *   1. asked through the host's own seam for `documentSymbols`, the provider
 *      REFUSES: the failure carries its own code, names the operation it does
 *      not serve, and names the four it does;
 *   2. the refusal is not an empty `locations` answer — the call fails instead
 *      of saying "there is nothing here";
 *   3. the four operations the seam carries are not refused for being outside
 *      the list, and the seam still answers them in its two kinds;
 *   4. the in-process path the style measurement uses still serves
 *      `documentSymbols`: `askCompiler` answers with the symbols.
 *   5. the seam holds the provider and the host holds the tool: the plugin
 *      registers no language-server tool of its own.
 *
 * The first three need no compiler. The fourth needs a Python interpreter; a
 * machine without one runs the other checks and reports the arm as SKIPPED.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/lsp-seam.test.mjs
 * or with any Node: npm test
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as bundle from '../index.js'
import { ModelContext } from './lib/cordis-model.mjs'
import {
  askCompiler,
  createCompilerProvider,
  LSP_OPERATIONS,
  resetInterpreterCache,
  resolvePythonInterpreter,
} from '../tools/lsp/index.mjs'
import { adoptHostRuntime } from './lib/host-interpreter.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(here, '..')

// The front end runs under an interpreter. The host ships one beside its own
// tools, and the suite adopts that payload, so the arm measures the compiler
// instead of refusing on a machine whose PATH carries no interpreter.
adoptHostRuntime()

/** The code the refusal carries: an operation the seam does not serve. */
const UNSUPPORTED = 'LSP_UNSUPPORTED_OPERATION'

/** The two kinds the seam answers with. A third kind is a defect. */
const SERVED_KINDS = ['locations', 'hover']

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
 * Assert that a call fails, and that the failure carries what it must carry.
 * @param {string} name - what the check proves.
 * @param {() => Promise<unknown>} run - the call.
 * @param {object} expected - the code the failure must carry, and the text its message must carry.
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
 * Assert that a call does not answer "there is nothing here".
 *
 * The old seam answered every operation it did not serve with an empty
 * `locations` answer, so this check is the one that fails when the refusal
 * goes back to being a false answer.
 * @param {string} name - what the check proves.
 * @param {() => Promise<unknown>} run - the call.
 * @returns {Promise<void>}
 */
async function checkRefuses(name, run) {
  let answer = null
  try {
    answer = await run()
  } catch (error) {
    check(name, true)
    return
  }
  const empty =
    answer?.kind === 'locations' &&
    Array.isArray(answer?.locations) &&
    answer.locations.length === 0
  check(name, empty === false, `the call answered ${JSON.stringify(answer)}`)
}

/**
 * Ask one question, and keep the failure instead of throwing it.
 * @param {(request: object) => Promise<unknown>} ask - the door to ask.
 * @param {object} request - the question.
 * @returns {Promise<object>} the answer, or the failure that replaced it.
 */
async function askSafely(ask, request) {
  try {
    return { answer: await ask(request), failure: null }
  } catch (error) {
    return { answer: null, failure: error }
  }
}

/**
 * The host's seam, modelled on the host's own.
 *
 * The seam routes a question by the file's extension to the provider that
 * claims it, and hands the provider the question's language with it.
 * @returns {object} the seam.
 */
function fakeSeam() {
  return {
    providers: [],
    registerProvider(provider) {
      this.providers.push(provider)
      return () => {
        this.providers = this.providers.filter((entry) => entry !== provider)
      }
    },
    async query(request, signal) {
      const extension = extname(String(request?.filePath ?? '')).toLowerCase()
      const route = this.providers.find(
        (provider) => provider.extensionToLanguage[extension] !== undefined
      )
      if (route === undefined) {
        const failure = new Error(`no LSP provider handles "${request?.filePath}"`)
        failure.code = 'LSP_UNAVAILABLE'
        throw failure
      }
      const languageId = route.extensionToLanguage[extension]
      return route.query({ ...request, languageId }, signal)
    },
  }
}

/**
 * The plugin mounted on a fake host.
 * @param {object} [options] - the scenario's options.
 * @param {object} [options.seam] - the LSP seam the host exposes.
 * @returns {object} the host's context and the tools it registered.
 */
function mountHost(options = {}) {
  const registered = []
  const ctx = new ModelContext()
  ctx.provide('systemPrompt', { section: () => () => {} })
  ctx.provide('agents', {
    list: () => [],
    get: () => undefined,
  })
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

/**
 * Wait for a condition to come true.
 * @param {() => boolean} condition - the condition.
 * @param {number} [timeoutMs] - how long to wait.
 * @returns {Promise<boolean>} whether it came true.
 */
async function waitFor(condition, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (condition()) return true
    await new Promise((resolveWait) => setTimeout(resolveWait, 25))
  }
  return condition()
}

// --- 1. the host's own seam refuses an operation it does not serve --------------------

console.log("SUITE ARM: the seam's refusal = RAN (the refusal needs no compiler)")

const workspace = mkdtempSync(join(tmpdir(), 'lsp-seam-'))
const sampleFile = join(workspace, 'sample.py')
const sampleLines = ['def add(a, b):', '    """Add two numbers."""', '    return a + b', '', 'total = add(1, 2)', '']
writeFileSync(sampleFile, sampleLines.join('\n'))

/** Where `add` is defined, and where it is used. */
const definition = { line: 0, character: sampleLines[0].indexOf('add') }
const use = { line: 4, character: sampleLines[4].indexOf('add') }

/** The question the seam must refuse. */
const symbolsQuestion = {
  operation: 'documentSymbols',
  filePath: sampleFile,
  position: definition,
  workspaceRoot: workspace,
}

const seam = fakeSeam()
const { registered } = mountHost({ seam })
const arrived = await waitFor(() => seam.providers.length > 0)
check(
  'the plugin registers one provider on the host\'s seam',
  arrived && seam.providers.length === 1,
  `providers: ${seam.providers.length}`
)
check(
  'the plugin registers no language-server tool of its own: the seam holds the provider, the host holds the tool',
  registered.filter((name) => /lsp/i.test(name)).length === 0,
  `tools: ${registered.join(', ')}`
)

await checkRejects(
  'the host\'s seam refuses documentSymbols instead of answering',
  () => seam.query(symbolsQuestion),
  { code: UNSUPPORTED }
)
await checkRejects(
  'the refusal names the operation it does not serve',
  () => seam.query(symbolsQuestion),
  { needle: 'documentSymbols' }
)
for (const operation of LSP_OPERATIONS) {
  await checkRejects(
    `the refusal names ${operation}, which the seam does serve`,
    () => seam.query(symbolsQuestion),
    { needle: operation }
  )
}
await checkRefuses(
  'the refusal is not an empty locations answer',
  () => seam.query(symbolsQuestion)
)

const provider = createCompilerProvider()
await checkRejects(
  'the provider refuses documentSymbols on its own door',
  () => provider.query(symbolsQuestion),
  { code: UNSUPPORTED }
)
await checkRefuses(
  'the provider\'s own door does not answer an empty locations either',
  () => provider.query(symbolsQuestion)
)

for (const operation of LSP_OPERATIONS) {
  const result = await askSafely((request) => provider.query(request), { ...symbolsQuestion, operation, position: definition })
  const code = result.failure === null ? '' : String(result.failure?.code ?? '')
  check(
    `the seam does not refuse ${operation} as unsupported`,
    code !== UNSUPPORTED,
    `code was: ${code}; message was: ${String(result.failure?.message ?? '')}`
  )
}

// --- 2. the compiler still answers the four, and the measurement's path -------------

resetInterpreterCache()
let interpreter = null
try {
  interpreter = await resolvePythonInterpreter()
} catch {
  interpreter = null
}

if (interpreter === null) {
  console.log(
    'SUITE ARM: the compiler\'s answers = SKIPPED (no Python interpreter was found on this machine)'
  )
} else {
  console.log(`SUITE ARM: the compiler's answers = RAN (${interpreter})`)

  const kinds = new Set()

  const hover = await askSafely((request) => provider.query(request), { ...symbolsQuestion, operation: 'hover', position: definition })
  kinds.add(hover.answer?.kind)
  check(
    'the seam answers hover with the hover kind',
    hover.answer?.kind === 'hover',
    hover.failure === null ? JSON.stringify(hover.answer) : String(hover.failure?.message ?? '')
  )

  const goToDefinition = await askSafely((request) => provider.query(request), {
    ...symbolsQuestion,
    operation: 'goToDefinition',
    position: use,
  })
  kinds.add(goToDefinition.answer?.kind)
  check(
    'the seam answers goToDefinition with the locations kind',
    goToDefinition.answer?.kind === 'locations',
    goToDefinition.failure === null
      ? JSON.stringify(goToDefinition.answer)
      : String(goToDefinition.failure?.message ?? '')
  )
  check(
    'the seam answers goToDefinition with the place it found',
    (goToDefinition.answer?.locations ?? []).length >= 1,
    goToDefinition.failure === null
      ? JSON.stringify(goToDefinition.answer)
      : String(goToDefinition.failure?.message ?? '')
  )

  const findReferences = await askSafely((request) => provider.query(request), {
    ...symbolsQuestion,
    operation: 'findReferences',
    position: definition,
  })
  kinds.add(findReferences.answer?.kind)
  check(
    'the seam answers findReferences with the locations kind',
    findReferences.answer?.kind === 'locations',
    findReferences.failure === null
      ? JSON.stringify(findReferences.answer)
      : String(findReferences.failure?.message ?? '')
  )
  check(
    'the seam answers findReferences with the sites it found',
    (findReferences.answer?.locations ?? []).length >= 1,
    findReferences.failure === null
      ? JSON.stringify(findReferences.answer)
      : String(findReferences.failure?.message ?? '')
  )

  const goToImplementation = await askSafely((request) => provider.query(request), {
    ...symbolsQuestion,
    operation: 'goToImplementation',
    position: definition,
  })
  kinds.add(goToImplementation.answer?.kind)
  check(
    'the seam answers goToImplementation with the locations kind',
    goToImplementation.answer?.kind === 'locations',
    goToImplementation.failure === null
      ? JSON.stringify(goToImplementation.answer)
      : String(goToImplementation.failure?.message ?? '')
  )

  check(
    'the seam answers with no third kind',
    [...kinds].every((kind) => SERVED_KINDS.includes(kind)),
    `kinds: ${[...kinds].join(', ')}`
  )

  const symbols = await askSafely(askCompiler, {
    filePath: sampleFile,
    language: 'python',
    operation: 'documentSymbols',
    workspaceRoot: workspace,
  })
  check(
    'the in-process path still serves documentSymbols',
    symbols.answer?.kind === 'symbols',
    symbols.failure === null ? JSON.stringify(symbols.answer?.kind) : String(symbols.failure?.message ?? '')
  )
  check(
    'the in-process path still serves the symbols the file holds',
    (symbols.answer?.symbols ?? []).some((entry) => entry?.symbol?.name === 'add'),
    symbols.failure === null
      ? JSON.stringify((symbols.answer?.symbols ?? []).map((entry) => entry?.symbol?.name))
      : String(symbols.failure?.message ?? '')
  )
}

rmSync(workspace, { recursive: true, force: true })

// --- the report ------------------------------------------------------------------------

console.log(`SUITE CHECKS: ${checks.length}`)
if (failures > 0) {
  console.log(`FAILED ${failures} of ${checks.length} checks`)
  for (const entry of checks.filter((one) => !one.ok)) {
    console.log(`  FAIL ${entry.name}${entry.detail ? ` — ${entry.detail}` : ''}`)
  }
  process.exitCode = 1
} else {
  console.log(`ALL CHECKS PASSED (${checks.length})`)
}
