// The host's own oracle: does the installed host accept what this plugin ships?
//
// The oracle extracts the installed host's own `@deepseek-ai/dsh-tools` tree
// out of the host's `app.asar`, imports the host's OWN `assertSupportedJsonSchema`
// and `NativeToolRegistry` from that tree, and asks the host about every schema
// and every definition this plugin REGISTERS. It also asks the host's own
// `validateJsonSchemaValue` about the ANSWERS the plugin's own tool returns:
// the host validates every answer against the output schema the tool was
// registered with.
//
// The definitions are enumerated through the plugin's own `apply(ctx)`, driven
// against a capturing stub host: the definitions the plugin passes to
// `ctx.tools.register(definition)`, and the definitions the
// `ctx.tools.include(source)` source serves for a live root scope. The
// enumeration is therefore every definition the plugin registers with the
// host - including the teams switch, which no exported builder returns - and
// not the subset one builder happens to answer with.
//
// The plugin never restates the host's rule: the host's rule is
// `dsh-tools/src/json-schema.ts`, and the oracle asks the host's own code.
//
// The suite holds the host's complaints to a RECORDED BASELINE
// (test/fixtures/host-oracle.json). The baseline is a recorded set of known
// host complaints, NOT a claim that the plugin is clean. Today it records NO
// complaint: the `swarm_review` output schema's counts node declares the five
// states as five numeric properties with `additionalProperties: false`, and
// the host's own registry accepts and returns every definition the plugin
// registers.
//
// The suite goes red when a complaint appears that the baseline does not
// record, and when a recorded complaint disappears without the baseline being
// updated. Both directions are proved below, on copies of the bundle: the old
// counts node, restored in a copy, brings the host's complaint back, and a
// baseline that still records the complaint the fix removed reports it as
// disappeared.
//
// The comparison is keyed on the STABLE identifiers of a complaint - the tool,
// the schema and the offending node - and not on the host's message text: a
// host that rewords its message keeps the same complaint, and the suite must
// not go red for a rewording. The host's message stays display data.
//
// The suite also proves that it CAN go red: the injections below patch a COPY
// of the plugin's bundle in a temporary directory and ask the host about the
// copy. The repository's own files are never written to.
import { cpSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { apply, buildReviewCommands, buildSwarmToolDefinitions } from '../index.js'
import { claimAgentRole } from '../role-registry.js'
import { STATES } from '../tools/review/item.mjs'
import { execFileSync } from 'node:child_process'
import { inspectDefinitions, openHostOracle, ORACLE_ABSENT, ORACLE_OK, valueViolations } from './lib/host-oracle.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')

/** The bundle files a copy of the plugin needs to be importable. */
const BUNDLE_FILES = ['index.js', 'role-registry.js']
/** The bundle directories a copy of the plugin needs. */
const BUNDLE_DIRECTORIES = ['craft']
/**
 * The bundle files inside those directories.
 *
 * `tools/review/item.mjs` is one of them because `index.js` imports the
 * states from it at module scope: a copy without it cannot be imported at all.
 */
const BUNDLE_NESTED_FILES = [['tools', 'experiment-sessions.mjs'], ['tools', 'session-start.mjs'], ['tools', 'skills', 'invocation.mjs'], ['tools', 'review', 'package.mjs'], ['tools', 'review', 'item.mjs'], ['tools', 'review', 'commands.mjs']]
const reviewSource = directory => join(directory, 'tools', 'review', 'commands.mjs')

/** The description that precedes the repository node of the swarm_review output schema. */
const REPOSITORY_MARKER = 'The repository facts of the workspace: the directory, the branch, and the branch it is based on.'
/** The description that precedes the counts node of the swarm_review output schema. */
const COUNTS_MARKER = 'The count per state, for op=list.'
/** The description that precedes the items branch of the swarm_review output schema. */
const ITEMS_MARKER = 'Every item in the queue, for op=list.'

/**
 * The counts node of the swarm_review output schema, as the base shipped it.
 *
 * The node the host refused: its `additionalProperties` is not a boolean.
 * It is used ONLY in a copy of the bundle, to prove the host's complaint
 * comes back; the repository's own bundle never carries it.
 */
const OLD_COUNTS_NODE = [
  '            counts: {',
  "              type: 'object',",
  "              description: 'The count per state, for op=list.',",
  "              additionalProperties: { type: 'number' },",
  '            }',
].join('\n')

/**
 * The counts node with the five state names spelled out.
 *
 * The shape C2 forbids: a second literal, next to the one list the states
 * live in. It is used ONLY in a copy of the bundle, to prove the derivation
 * check can fail; the repository's own bundle never carries it.
 */
const LITERAL_COUNTS_NODE = [
  '            counts: {',
  "              type: 'object',",
  "              description: 'The count per state, for op=list.',",
  '              properties: {',
  "                'needs-review': { type: 'number' },",
  "                'in-review': { type: 'number' },",
  "                'changes-requested': { type: 'number' },",
  "                accepted: { type: 'number' },",
  "                stale: { type: 'number' },",
  '              },',
  '              additionalProperties: false,',
  '            }',
].join('\n')

const checks = []
let failures = 0

/**
 * Record one check.
 *
 * @param {string} name - what the check is about.
 * @param {boolean} ok - whether the check holds.
 * @param {string} [detail] - what the check saw.
 * @returns {void}
 */
function check(name, ok, detail = '') {
  checks.push({ name, ok, detail })
  if (!ok) failures += 1
}

/**
 * Print the suite's verdict and exit with it.
 *
 * @returns {void}
 */
function report() {
  console.log(`SUITE CHECKS: ${checks.length}`)
  console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
  for (const entry of checks.filter((entry) => !entry.ok)) {
    console.log(`FAILED: ${entry.name}${entry.detail === '' ? '' : ` (${entry.detail})`}`)
  }
  process.exit(failures === 0 ? 0 : 1)
}

/**
 * Drive the plugin's own `apply(ctx)` against a capturing stub host.
 *
 * The stub records two things: the definitions the plugin registers through
 * `ctx.tools.register(definition)`, and the include sources it hands to
 * `ctx.tools.include(source)`. A source is asked for the definitions it
 * SERVES for a live root scope - the teams switch is served that way, and the
 * source is the only place that definition exists.
 *
 * @param {object} plugin - the plugin's module namespace.
 * @returns {{ registered: object[], served: object[] }} the definitions the
 *   plugin registers, and the definitions the include sources serve.
 */
function captureRegistrations(plugin) {
  const registered = []
  const sources = []
  const services = {
    agents: { list: () => [], get: () => undefined },
    skills: { register: () => () => {} },
    systemPrompt: { section: () => () => {} },
    commands: { register: () => () => {} },
    worktrees: { list: () => [], create: () => undefined },
    agentTeams: { isEnabled: () => true, setEnabled: async () => {} },
    subagents: { rootOf: (agent) => agent, list: () => [], get: () => undefined },
    tools: {
      register: (definition) => {
        registered.push(definition)
        return () => {}
      },
      include: (source) => {
        sources.push(source)
        return () => {}
      },
    },
  }
  const ctx = {
    ...services,
    fiber: {},
    on: () => {},
    effect: (run) => {
      run()
      return () => {}
    },
    inject: (wanted, provider) => {
      const keys = Array.isArray(wanted) ? [...wanted] : [wanted]
      if (!keys.every((key) => services[key] !== undefined)) return () => {}
      provider({ ...services, effect: (run) => { run(); return () => {} } })
      return () => {}
    },
  }
  plugin.apply(ctx)
  const scope = { id: 'agent-root' }
  const served = []
  for (const source of sources) {
    const list = typeof source?.getAll === 'function' ? source.getAll(scope) : []
    for (const definition of list ?? []) served.push(definition)
  }
  return { registered, served }
}

/**
 * The key a schema violation is compared by.
 *
 * The key holds the STABLE identifiers of the complaint - the tool, the
 * schema and the offending node - and NOT the host's message text: a host
 * that rewords its message keeps the same complaint, and a baseline keyed on
 * the wording would turn one complaint into "unrecorded" and "disappeared" at
 * once. The message stays display data.
 *
 * @param {object} entry - the violation.
 * @returns {string} the key.
 */
function violationKey(entry) {
  return `${entry.tool}|${entry.kind}|${entry.path}`
}

/**
 * The key a refused registration is compared by.
 *
 * The key holds the tool name - the one stable identifier the refusal
 * carries - and not the host's reason text, for the same reason the
 * violation's key does not hold the host's message.
 *
 * @param {object} entry - the refusal.
 * @returns {string} the key.
 */
function registrationKey(entry) {
  return `${entry.tool}`
}

/**
 * The names two sets hold, when both hold the same names.
 *
 * @param {string[]} left - the measured names.
 * @param {string[]} right - the recorded names.
 * @returns {boolean} whether the two sets are the same.
 */
function sameNames(left, right) {
  const a = [...left].sort()
  const b = [...right].sort()
  return a.length === b.length && a.every((name, index) => name === b[index])
}

/**
 * Compare what the host said with what the baseline records.
 *
 * @param {object} measured - the host's answer.
 * @param {object} baseline - the recorded baseline.
 * @returns {object} the complaints the baseline does not record, the recorded
 *   complaints the host no longer reports, and the same for registrations.
 */
function compareWithBaseline(measured, baseline) {
  const measuredViolations = new Set(measured.schemaViolations.map(violationKey))
  const recordedViolations = new Set(baseline.schemaViolations.map(violationKey))
  const measuredRegistrations = new Set(measured.refusedRegistrations.map(registrationKey))
  const recordedRegistrations = new Set(baseline.refusedRegistrations.map(registrationKey))
  return {
    unrecordedViolations: measured.schemaViolations.filter((entry) => !recordedViolations.has(violationKey(entry))),
    disappearedViolations: baseline.schemaViolations.filter((entry) => !measuredViolations.has(violationKey(entry))),
    unrecordedRegistrations: measured.refusedRegistrations.filter((entry) => !recordedRegistrations.has(registrationKey(entry))),
    disappearedRegistrations: baseline.refusedRegistrations.filter((entry) => !measuredRegistrations.has(registrationKey(entry))),
  }
}

/**
 * What the host said about a schema violation.
 *
 * @param {object[]} entries - the violations.
 * @returns {string} the host's own messages.
 */
function describeViolations(entries) {
  return entries.map((entry) => `${entry.tool} ${entry.kind} ${entry.path}: ${entry.message}`).join(' ; ')
}

/**
 * What the host said about a refused registration.
 *
 * @param {object[]} entries - the refusals.
 * @returns {string} the host's own reasons.
 */
function describeRefusals(entries) {
  return entries.map((entry) => `${entry.tool}: ${entry.reason}`).join(' ; ')
}

/**
 * Copy the plugin's bundle into a scratch directory.
 *
 * The copy holds the files the bundle imports at module scope, so the copy is
 * importable on its own.
 *
 * @param {string} scratch - the scratch directory.
 * @param {string} name - the name of the copy.
 * @returns {string} the copy's directory.
 */
function copyBundle(scratch, name) {
  const destination = join(scratch, name)
  mkdirSync(destination, { recursive: true })
  for (const file of BUNDLE_FILES) {
    copyFileSync(join(root, file), join(destination, file))
  }
  for (const directory of BUNDLE_DIRECTORIES) {
    cpSync(join(root, directory), join(destination, directory), { recursive: true })
  }
  for (const parts of BUNDLE_NESTED_FILES) {
    const target = join(destination, ...parts)
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(join(root, ...parts), target)
  }
  return destination
}

/**
 * Patch the `additionalProperties` node that follows a marker in the copy.
 *
 * The node is found by its KEY, not by its value: the value of the node is
 * what the patch writes, so a patch that names the value it replaces would
 * stop applying the moment the value changes - which is exactly what the
 * round that fixes the `swarm_review` schema does.
 *
 * @param {string} file - the copy's `index.js`.
 * @param {string} marker - the text the node follows.
 * @param {string} to - the value the node is given.
 * @returns {{ ok: boolean, reason: string }} whether the patch was applied, and
 *   why it was not when it was not.
 */
function patchCopy(file, marker, to) {
  const text = readFileSync(file, 'utf8')
  const at = text.indexOf(marker)
  if (at === -1) return { ok: false, reason: `the injection marker is not in the bundle: ${marker}` }
  if (text.indexOf(marker, at + 1) !== -1) {
    return { ok: false, reason: `the injection marker is not unique in the bundle: ${marker}` }
  }
  const key = text.indexOf('additionalProperties:', at + marker.length)
  if (key === -1) {
    return { ok: false, reason: `the marker is not followed by an additionalProperties node: ${marker}` }
  }
  let start = key + 'additionalProperties:'.length
  while (start < text.length && (text[start] === ' ' || text[start] === '\n')) start += 1
  let end = start
  if (text[start] === '{') {
    let depth = 0
    for (; end < text.length; end += 1) {
      if (text[end] === '{') depth += 1
      else if (text[end] === '}') {
        depth -= 1
        if (depth === 0) {
          end += 1
          break
        }
      }
    }
    if (depth !== 0) return { ok: false, reason: 'the additionalProperties node is not closed' }
  } else {
    end = text.indexOf(',', start)
    if (end === -1) return { ok: false, reason: 'the additionalProperties node has no value' }
  }
  writeFileSync(file, text.slice(0, start) + to + text.slice(end), 'utf8')
  return { ok: true, reason: '' }
}

/**
 * The source of the counts node of the swarm_review output schema.
 *
 * The node is found by its description and read to its matching brace, so the
 * check reads what the bundle SAYS and not only what the bundle builds: a
 * second literal is a defect of the SOURCE, and only the source can show it.
 *
 * @param {string} text - a bundle's text.
 * @returns {string | null} the node's source, or null when the node is not there.
 */
function countsNodeSource(text) {
  const marker = text.indexOf(COUNTS_MARKER)
  if (marker === -1) return null
  const start = text.lastIndexOf('counts: {', marker)
  if (start === -1) return null
  const open = text.indexOf('{', start)
  let depth = 0
  for (let at = open; at < text.length; at += 1) {
    if (text[at] === '{') depth += 1
    else if (text[at] === '}') {
      depth -= 1
      if (depth === 0) return text.slice(start, at + 1)
    }
  }
  return null
}

/**
 * Replace the counts node of a bundle's text.
 *
 * @param {string} text - the bundle's text.
 * @param {string} replacement - the node's new source.
 * @returns {string | null} the new text, or null when the node is not there.
 */
function replaceCountsNode(text, replacement) {
  const source = countsNodeSource(text)
  if (source === null) return null
  const at = text.indexOf(source)
  return text.slice(0, at) + replacement + text.slice(at + source.length)
}

/**
 * The items branch of the swarm_review output schema, without the `schema` key.
 *
 * The shape the host refuses: the queue item always carries its `schema` key,
 * and a branch that does not declare it refuses the answer the tool returns.
 * It is used ONLY in a copy of the bundle, to prove the host's own value
 * check can refuse the answer; the repository's own bundle never carries it.
 *
 * @param {string} text - a bundle's text.
 * @returns {string | null} the new text, or null when the branch is not there.
 */
function removeItemsSchemaDeclaration(text) {
  const at = text.indexOf(ITEMS_MARKER)
  if (at === -1) return null
  if (text.indexOf(ITEMS_MARKER, at + 1) !== -1) return null
  const end = text.indexOf('required:', at)
  if (end === -1) return null
  const declaration = "schema: { type: 'string' },"
  const found = text.indexOf(declaration, at)
  if (found === -1 || found > end) return null
  // The whole LINE goes: the declaration sits on a line of its own, and a
  // half-removed line would leave the branch with a property nobody declared.
  const lineStart = text.lastIndexOf('\n', found) + 1
  const lineEnd = text.indexOf('\n', found)
  if (lineEnd === -1) return null
  return text.slice(0, lineStart) + text.slice(lineEnd + 1)
}

/**
 * The counts node of a tool definition's output schema.
 *
 * @param {object} definition - the tool definition.
 * @returns {object | null} the counts schema.
 */
function countsSchema(definition) {
  return definition?.output?.schema?.properties?.counts ?? null
}

/**
 * Whether the counts schema declares exactly the states, each one a number.
 *
 * @param {object} schema - the counts schema.
 * @param {string[]} states - the states the queue knows.
 * @returns {boolean} whether the schema holds the states and nothing else.
 */
function declaresTheStates(schema, states) {
  const properties = schema?.properties
  if (properties === undefined || properties === null) return false
  const names = Object.keys(properties)
  return sameNames(names, states)
    && names.every((name) => properties[name]?.type === 'number')
}

/**
 * Whether the counts node derives its names from the one list of states.
 *
 * The node must name STATES and must not spell a state name out: a literal
 * next to the list is the drift this check exists to catch.
 *
 * @param {string | null} source - the node's source.
 * @param {string[]} states - the states the queue knows.
 * @returns {boolean} whether the node derives its names.
 */
function derivesTheStates(source, states) {
  if (source === null) return false
  if (!source.includes('STATES')) return false
  return !states.some((state) => source.includes(state))
}

const baseline = JSON.parse(readFileSync(join(root, 'test', 'fixtures', 'host-oracle.json'), 'utf8'))
const captured = captureRegistrations({ apply })
const definitions = [...captured.registered, ...captured.served]
const definitionNames = definitions.map((entry) => String(entry?.name ?? '(unnamed)'))

const opened = await openHostOracle()
if (opened.status === ORACLE_ABSENT) {
  // The ONE skip the requirement allows: no host container was found on this
  // machine, so nothing was measured. The run says so and stops green.
  console.log(`SUITE ARM: host oracle = SKIPPED (${opened.reason})`)
  console.log('SUITE CHECKS: 0')
  process.exit(0)
}
if (opened.status !== ORACLE_OK) {
  // A host that WAS found and could NOT be measured is a FAILURE, never a
  // skip: the suite could not measure, and a suite that could not measure
  // must never read as a suite that measured. The arm names the status (the
  // oracle's own two failure statuses) and the reason; it never reads as a
  // skip.
  check('the host oracle could measure the installed host', false, opened.reason)
  console.log(`SUITE ARM: host oracle = ${opened.status.toUpperCase()} (${opened.reason})`)
  report()
}
const oracle = opened

const repositoryBundle = reviewSource(root)
const repositoryBytesBefore = readFileSync(repositoryBundle)

let measured
try {
  measured = inspectDefinitions(oracle, definitions)

  // The oracle has to be able to answer both ways, or a green run would only
  // say that the oracle never said anything.
  let acceptsValid = true
  try {
    oracle.assertSupportedJsonSchema({
      type: 'object',
      properties: { name: { type: 'string' } },
      additionalProperties: false,
    })
  } catch {
    acceptsValid = false
  }
  check('the host\'s own check accepts a schema the host accepts', acceptsValid)

  let refusesBad = ''
  try {
    oracle.assertSupportedJsonSchema({ type: 'object', additionalProperties: { type: 'number' } })
  } catch (error) {
    refusesBad = String(error?.message ?? error)
  }
  check('the host\'s own check refuses a schema whose additionalProperties is not a boolean',
    refusesBad.includes('additionalProperties must be a boolean'),
    refusesBad)

  // C-1: the host accepts the swarm_review definition and registers it.
  const reviewDefinition = definitions.find((entry) => entry?.name === 'swarm_review')
  let acceptsReviewSchema = true
  let acceptsReviewReason = 'the host accepted the swarm_review output schema'
  try {
    oracle.assertSupportedJsonSchema(reviewDefinition?.output?.schema)
  } catch (error) {
    acceptsReviewSchema = false
    acceptsReviewReason = String(error?.message ?? error)
  }
  check('the host\'s own check accepts the swarm_review output schema', acceptsReviewSchema, acceptsReviewReason)

  let registersReview = true
  let registersReviewReason = 'the host\'s own registry registered the swarm_review definition'
  const reviewRegistry = new oracle.NativeToolRegistry('dsh-swarm-workflow oracle')
  try {
    reviewRegistry.register(reviewDefinition)
  } catch (error) {
    registersReview = false
    registersReviewReason = String(error?.message ?? error)
  }
  check('the host\'s own registry registers the swarm_review definition', registersReview, registersReviewReason)
  const registryNames = reviewRegistry.getAll().map((entry) => String(entry?.name ?? entry?.tool?.name ?? '(unnamed)'))
  check('the host\'s own registry returns the swarm_review tool',
    registryNames.includes('swarm_review'), registryNames.join(', '))

  // C-2: the five property names ARE the states, and the node derives them
  // from the one list the states live in.
  const reviewCounts = countsSchema(reviewDefinition)
  check('the counts schema declares exactly the states, each one a number',
    declaresTheStates(reviewCounts, STATES),
    JSON.stringify(Object.keys(reviewCounts?.properties ?? {})))
  check('the counts schema refuses properties beyond the states',
    reviewCounts?.additionalProperties === false,
    String(reviewCounts?.additionalProperties))
  const repositoryCountsSource = countsNodeSource(readFileSync(repositoryBundle, 'utf8'))
  // C-7: the host validates the ANSWERS as well as the schema. A schema that
  // passes the host's schema check can still refuse the value the tool
  // returns, so the plugin's own answers - the ones the tool really returns -
  // are asked of the host's own value validator, with the schema the plugin
  // registered.
  const answerRoot = mkdtempSync(join(tmpdir(), 'dsh-swarm-review-answers-'))
  let nonEmptyQueueAnswer = null
  try {
    mkdirSync(join(answerRoot, '.agents', 'requirements'), { recursive: true })
    mkdirSync(join(answerRoot, '.agents', 'reports'), { recursive: true })
    writeFileSync(join(answerRoot, '.agents', 'requirements', 'oracle-review.md'), '# The oracle requirement set\n')
    writeFileSync(join(answerRoot, '.agents', 'reports', 'oracle-review-reviewer.md'), '# The oracle reviewer report\n')
    const reviewSchema = reviewDefinition?.output?.schema
    const answers = []
    if (typeof reviewDefinition?.execute !== 'function') {
      check('the swarm_review definition carries the execute the answers come from', false,
        'the definition the plugin registers carries no execute')
    } else {
      const emptyQueue = await reviewDefinition.execute({ op: 'list', root: answerRoot }, {})
      const scanAnswer = await reviewDefinition.execute({ op: 'scan', root: answerRoot }, {})
      const actor = { id: 'oracle-review-session' }
      const release = claimAgentRole(actor, 'coordinator')
      const writableReview = buildReviewCommands({
        workingDirectory: { ensure: async () => answerRoot },
      }, 'coordinator').find(({ name }) => name === 'swarm_review_open')
      const git = (...args) => execFileSync('git', args, { cwd: answerRoot, encoding: 'utf8' }).trim()
      git('init', '-q')
      git('-c', 'user.name=Oracle', '-c', 'user.email=test@example.invalid', 'commit', '--allow-empty', '-qm', 'baseline')
      const head = git('rev-parse', 'HEAD')
      const recorded = await writableReview.execute({
        id: 'oracle-item',
        title: 'The oracle item',
        subject: { revision: 1, components: [{ id: 'app', repo: answerRoot, base: head, head, scope: ['app'] }] },
        criteria: [{ id: 'oracle-claim', description: 'Check oracle evidence', roles: ['reviewer'],
          checks: [{ id: 'inspect', role: 'reviewer', description: 'Inspect app', components: ['app'] }] }],
      }, { agent: actor })
      release()
      nonEmptyQueueAnswer = await reviewDefinition.execute({ op: 'list', root: answerRoot }, {})
      answers.push(['the empty queue', emptyQueue])
      answers.push(['the queue that holds one item', nonEmptyQueueAnswer])
      answers.push(['the scan', scanAnswer])
      answers.push(['the record', recorded])
    }
    for (const [name, answer] of answers) {
      const violations = valueViolations(oracle, reviewSchema, answer)
      check(`the host's own value check accepts the answer of ${name}`, violations.length === 0, violations.join('; '))
    }
    check('the queue that holds one item really holds the recorded item',
      Array.isArray(nonEmptyQueueAnswer?.items) && nonEmptyQueueAnswer.items.length === 1,
      JSON.stringify(nonEmptyQueueAnswer?.items?.map((item) => item?.id) ?? []))
    check('the recorded item carries the schema key the items branch declares',
      typeof nonEmptyQueueAnswer?.items?.[0]?.schema === 'string',
      String(nonEmptyQueueAnswer?.items?.[0]?.schema))
  } finally {
    rmSync(answerRoot, { recursive: true, force: true })
  }
  check('the counts node derives its names from STATES instead of spelling them out',
    derivesTheStates(repositoryCountsSource, STATES),
    repositoryCountsSource ?? 'the counts node was not found in the bundle')

  // The injections: the suite proves that it can go red. The patches land in a
  // COPY of the bundle, never in the repository's own files.
  const scratch = mkdtempSync(join(tmpdir(), 'dsh-host-oracle-injection-'))
  try {
    const newComplaint = copyBundle(scratch, 'new-complaint')
    const newComplaintPatch = patchCopy(
      reviewSource(newComplaint),
      REPOSITORY_MARKER,
      '{ type: \'number\' }',
    )
    if (!newComplaintPatch.ok) {
      check('a copy whose swarm_review output schema carries an additionalProperties that is not a boolean is refused by the host',
        false,
        newComplaintPatch.reason)
    } else {
      const newComplaintModule = await import(pathToFileURL(join(newComplaint, 'index.js')).href)
      const newComplaintCaptured = captureRegistrations(newComplaintModule)
      const newComplaintDefinitions = [...newComplaintCaptured.registered, ...newComplaintCaptured.served]
      const newComplaintMeasured = inspectDefinitions(oracle, newComplaintDefinitions)
      const newComplaintComparison = compareWithBaseline(newComplaintMeasured, baseline)
      check('a copy whose swarm_review output schema carries an additionalProperties that is not a boolean is refused by the host',
        newComplaintComparison.unrecordedViolations.some((entry) => entry.path === 'schema.properties.repository.additionalProperties'),
        describeViolations(newComplaintComparison.unrecordedViolations))
      check('the injected copy registers the same definitions the repository bundle registers',
        sameNames(definitionNames, newComplaintDefinitions.map((entry) => String(entry?.name ?? '(unnamed)'))),
        newComplaintDefinitions.map((entry) => String(entry?.name ?? '(unnamed)')).join(', '))
    }

    // C-4: the old shape, restored in a COPY of the bundle, brings the host's
    // complaint back - and the comparison reports it as unrecorded, because
    // the baseline records no complaint today.
    const oldShape = copyBundle(scratch, 'old-shape')
    const oldShapeFile = reviewSource(oldShape)
    const oldShapePatched = replaceCountsNode(readFileSync(oldShapeFile, 'utf8'), OLD_COUNTS_NODE)
    if (oldShapePatched === null) {
      check('a copy whose counts node carries the old shape is refused by the host',
        false,
        'the counts node was not found in the copy')
      check('the host\'s own registry refuses a copy whose counts node carries the old shape',
        false,
        'the counts node was not found in the copy')
      check('the comparison reports the old shape\'s complaint as unrecorded',
        false,
        'the counts node was not found in the copy')
      check('the comparison reports the old shape\'s refusal as unrecorded',
        false,
        'the counts node was not found in the copy')
    } else {
      writeFileSync(oldShapeFile, oldShapePatched, 'utf8')
      const oldShapeModule = await import(pathToFileURL(join(oldShape, 'index.js')).href)
      const oldShapeCaptured = captureRegistrations(oldShapeModule)
      const oldShapeDefinitions = [...oldShapeCaptured.registered, ...oldShapeCaptured.served]
      const oldShapeMeasured = inspectDefinitions(oracle, oldShapeDefinitions)
      check('a copy whose counts node carries the old shape is refused by the host',
        oldShapeMeasured.schemaViolations.some((entry) => entry.path === 'schema.properties.counts.additionalProperties'),
        describeViolations(oldShapeMeasured.schemaViolations))
      check('the host\'s own registry refuses a copy whose counts node carries the old shape',
        oldShapeMeasured.refusedRegistrations.some((entry) => entry.tool === 'swarm_review'),
        describeRefusals(oldShapeMeasured.refusedRegistrations))
      const oldShapeComparison = compareWithBaseline(oldShapeMeasured, baseline)
      check('the comparison reports the old shape\'s complaint as unrecorded',
        oldShapeComparison.unrecordedViolations.length === 1
        && oldShapeComparison.unrecordedViolations[0].path === 'schema.properties.counts.additionalProperties',
        describeViolations(oldShapeComparison.unrecordedViolations))
      check('the comparison reports the old shape\'s refusal as unrecorded',
        oldShapeComparison.unrecordedRegistrations.length === 1
        && oldShapeComparison.unrecordedRegistrations[0].tool === 'swarm_review',
        describeRefusals(oldShapeComparison.unrecordedRegistrations))
    }

    // C-7: the old items branch, restored in a COPY of the bundle, refuses the
    // answer the tool really returns. The answer is the one the shipped tool
    // produced - the same value for both schemas - and the only difference is
    // the branch's missing `schema` declaration.
    const oldItems = copyBundle(scratch, 'old-items')
    const oldItemsFile = reviewSource(oldItems)
    const oldItemsPatched = removeItemsSchemaDeclaration(readFileSync(oldItemsFile, 'utf8'))
    if (oldItemsPatched === null) {
      check('a copy whose items branch does not declare the schema key is refused the answer the tool returns',
        false,
        'the items branch was not found in the copy')
    } else {
      writeFileSync(oldItemsFile, oldItemsPatched, 'utf8')
      const oldItemsModule = await import(pathToFileURL(join(oldItems, 'index.js')).href)
      const oldItemsCaptured = captureRegistrations(oldItemsModule)
      const oldItemsDefinitions = [...oldItemsCaptured.registered, ...oldItemsCaptured.served]
      const oldItemsDefinition = oldItemsDefinitions.find((entry) => entry?.name === 'swarm_review')
      const refused = valueViolations(oracle, oldItemsDefinition?.output?.schema, nonEmptyQueueAnswer)
      check('a copy whose items branch does not declare the schema key is refused the answer the tool returns',
        refused.some((entry) => entry.includes('items[0].schema')),
        refused.join('; '))
      const accepted = valueViolations(oracle, reviewDefinition?.output?.schema, nonEmptyQueueAnswer)
      check('the shipped items branch accepts the same answer the copy refuses',
        accepted.length === 0,
        accepted.join('; '))
    }

    // C-2: the derivation checks can fail. A copy whose counts node spells
    // the state names out is caught by the SOURCE check, and a copy whose
    // list of states grew while the schema kept the old names is caught by
    // the NAMES check.
    const literal = copyBundle(scratch, 'literal-counts')
    const literalIndex = reviewSource(literal)
    const literalPatched = replaceCountsNode(readFileSync(literalIndex, 'utf8'), LITERAL_COUNTS_NODE)
    if (literalPatched === null) {
      check('a copy whose counts node spells the state names out is caught by the source check',
        false,
        'the counts node was not found in the copy')
      check('a copy whose counts node spells the state names out still declares the right names',
        false,
        'the counts node was not found in the copy')
    } else {
      writeFileSync(literalIndex, literalPatched, 'utf8')
      const literalModule = await import(pathToFileURL(join(literal, 'index.js')).href)
      const literalCaptured = captureRegistrations(literalModule)
      const literalDefinitions = [...literalCaptured.registered, ...literalCaptured.served]
      const literalDefinition = literalDefinitions.find((entry) => entry?.name === 'swarm_review')
      check('a copy whose counts node spells the state names out is caught by the source check',
        !derivesTheStates(countsNodeSource(readFileSync(literalIndex, 'utf8')), STATES),
        'the node names a state outright')
      check('a copy whose counts node spells the state names out still declares the right names',
        declaresTheStates(countsSchema(literalDefinition), STATES),
        JSON.stringify(Object.keys(countsSchema(literalDefinition)?.properties ?? {})))
    }

    const grown = copyBundle(scratch, 'grown-states')
    const grownIndex = reviewSource(grown)
    const grownItem = join(grown, 'tools', 'review', 'item.mjs')
    const grownIndexPatched = replaceCountsNode(readFileSync(grownIndex, 'utf8'), LITERAL_COUNTS_NODE)
    const grownItemText = readFileSync(grownItem, 'utf8')
    const grownItemPatched = grownItemText.replace(
      /export const STATES = \[([^\]]*)\]/,
      (whole, names) => `export const STATES = [${names}, 'archived']`,
    )
    if (grownIndexPatched === null || grownItemPatched === grownItemText) {
      check('a copy whose list of states grew while the schema kept the old names is caught by the names check',
        false,
        'the copy could not be patched')
    } else {
      writeFileSync(grownIndex, grownIndexPatched, 'utf8')
      writeFileSync(grownItem, grownItemPatched, 'utf8')
      const grownModule = await import(pathToFileURL(join(grown, 'index.js')).href)
      const grownStates = (await import(pathToFileURL(grownItem).href)).STATES
      const grownCaptured = captureRegistrations(grownModule)
      const grownDefinitions = [...grownCaptured.registered, ...grownCaptured.served]
      const grownDefinition = grownDefinitions.find((entry) => entry?.name === 'swarm_review')
      check('the copy\'s list of states really grew',
        grownStates.length === STATES.length + 1,
        grownStates.join(', '))
      check('a copy whose list of states grew while the schema kept the old names is caught by the names check',
        !declaresTheStates(countsSchema(grownDefinition), grownStates),
        `schema: ${JSON.stringify(Object.keys(countsSchema(grownDefinition)?.properties ?? {}))} ; states: ${grownStates.join(', ')}`)
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
} finally {
  oracle.close()
}

check('the repository bundle is byte-identical after the injections',
  readFileSync(repositoryBundle).equals(repositoryBytesBefore),
  `${repositoryBytesBefore.length} bytes`)

check('the oracle measured the installed host', oracle.closure.names.includes('dsh-tools'),
  `${oracle.closure.names.length} packages`)
check('the measured runtime closure is the recorded closure',
  sameNames(oracle.closure.names, baseline.runtimeClosure),
  oracle.closure.names.join(', '))
check('the unscoped specifiers the closure names are the recorded ones',
  sameNames(oracle.foreign, baseline.foreignSpecifiers),
  oracle.foreign.join(', '))
check('the coverage reaches every definition the plugin registers',
  sameNames(definitionNames, baseline.coverage.definitions),
  `registered: ${definitionNames.join(', ')} ; recorded: ${baseline.coverage.definitions.join(', ')}`)
check('the teams switch is among the definitions the plugin registers',
  definitionNames.includes('enable_agent_teams'),
  definitionNames.join(', '))
check('the definitions come from the plugin\'s own registrations, not from one builder',
  captured.registered.length > 0
  && captured.served.length > 0
  && baseline.coverage.registeredWithToolsRegister.every((name) => captured.registered.some((entry) => entry.name === name))
  && baseline.coverage.servedByTheIncludeSource.every((name) => captured.served.some((entry) => entry.name === name)),
  `registered: ${captured.registered.map((entry) => entry.name).join(', ')} ; served: ${captured.served.map((entry) => entry.name).join(', ')}`)
check('every shipped definition carries a schema the oracle checked',
  definitions.length > 0 && definitions.every((entry) => entry.parameters !== undefined && entry.output?.schema !== undefined),
  definitionNames.join(', '))

const comparison = compareWithBaseline(measured, baseline)
check('every schema violation the host reports is recorded in the baseline',
  comparison.unrecordedViolations.length === 0,
  describeViolations(comparison.unrecordedViolations))
check('every recorded schema violation is still reported by the host',
  comparison.disappearedViolations.length === 0,
  describeViolations(comparison.disappearedViolations))

check('every refused registration the host reports is recorded in the baseline',
  comparison.unrecordedRegistrations.length === 0,
  describeRefusals(comparison.unrecordedRegistrations))
check('every recorded refused registration is still refused by the host',
  comparison.disappearedRegistrations.length === 0,
  describeRefusals(comparison.disappearedRegistrations))

// C-3: the baseline records no complaint today, so the "a recorded complaint
// disappeared" tripwire is proved with a baseline that still records the
// complaint the fix removed.
const staleBaseline = {
  ...baseline,
  schemaViolations: [{
    tool: 'swarm_review',
    kind: 'output.schema',
    path: 'schema.properties.counts.additionalProperties',
    message: 'schema.properties.counts.additionalProperties must be a boolean',
  }],
  refusedRegistrations: [{
    tool: 'swarm_review',
    reason: 'unsupported JSON schema: schema.properties.counts.additionalProperties must be a boolean',
  }],
}
const staleComparison = compareWithBaseline(measured, staleBaseline)
check('the comparison reports a recorded complaint the host no longer makes as disappeared',
  staleComparison.disappearedViolations.length === 1
  && staleComparison.disappearedViolations[0].path === 'schema.properties.counts.additionalProperties',
  describeViolations(staleComparison.disappearedViolations))
check('the comparison reports a recorded refusal the host no longer makes as disappeared',
  staleComparison.disappearedRegistrations.length === 1
  && staleComparison.disappearedRegistrations[0].tool === 'swarm_review',
  describeRefusals(staleComparison.disappearedRegistrations))

report()
