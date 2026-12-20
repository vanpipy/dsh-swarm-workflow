// The host's own oracle: does the installed host accept what this plugin ships?
//
// The oracle extracts the installed host's own `@deepseek-ai/dsh-tools` tree
// out of the host's `app.asar`, imports the host's OWN `assertSupportedJsonSchema`
// and `NativeToolRegistry` from that tree, and asks the host about every schema
// and every definition this plugin REGISTERS.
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
// host complaints, NOT a claim that the plugin is clean: today the host
// refuses the `swarm_review` definition, because its output schema carries an
// `additionalProperties` that is not a boolean (index.js:2497-2501). The round
// that fixes that schema updates the baseline.
//
// The suite goes red when a complaint appears that the baseline does not
// record, and when a recorded complaint disappears without the baseline being
// updated.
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

import { apply } from '../index.js'
import { inspectDefinitions, openHostOracle, ORACLE_ABSENT, ORACLE_OK } from './lib/host-oracle.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')

/** The bundle files a copy of the plugin needs to be importable. */
const BUNDLE_FILES = ['index.js', 'role-registry.js']
/** The bundle directories a copy of the plugin needs. */
const BUNDLE_DIRECTORIES = ['craft']
/** The bundle files inside those directories. */
const BUNDLE_NESTED_FILES = [['tools', 'skills', 'invocation.mjs']]

/** The description that precedes the repository node of the swarm_review output schema. */
const REPOSITORY_MARKER = 'The repository facts of the workspace: the directory, the branch, and the branch it is based on.'
/** The description that precedes the counts node of the swarm_review output schema. */
const COUNTS_MARKER = 'The count per state, for op=list.'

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

const repositoryBundle = join(root, 'index.js')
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

  // The injections: the suite proves that it can go red. The patches land in a
  // COPY of the bundle, never in the repository's own files.
  const scratch = mkdtempSync(join(tmpdir(), 'dsh-host-oracle-injection-'))
  try {
    const newComplaint = copyBundle(scratch, 'new-complaint')
    const newComplaintPatch = patchCopy(
      join(newComplaint, 'index.js'),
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

    const disappeared = copyBundle(scratch, 'disappeared-complaint')
    const disappearedPatch = patchCopy(
      join(disappeared, 'index.js'),
      COUNTS_MARKER,
      'false',
    )
    if (!disappearedPatch.ok) {
      check('a copy whose counts node carries a boolean additionalProperties makes the recorded complaint disappear',
        false,
        disappearedPatch.reason)
    } else {
      const disappearedModule = await import(pathToFileURL(join(disappeared, 'index.js')).href)
      const disappearedCaptured = captureRegistrations(disappearedModule)
      const disappearedDefinitions = [...disappearedCaptured.registered, ...disappearedCaptured.served]
      const disappearedMeasured = inspectDefinitions(oracle, disappearedDefinitions)
      check('a copy whose counts node carries a boolean additionalProperties makes the recorded complaint disappear',
        !disappearedMeasured.schemaViolations.some((entry) => entry.path === 'schema.properties.counts.additionalProperties'),
        describeViolations(disappearedMeasured.schemaViolations))
      // The complaint has to disappear from the COMPARISON too, not only from
      // the raw array: the tripwire the next round depends on is the
      // comparison's "disappeared" branch, so the branch is exercised here
      // with a non-empty result.
      const disappearedComparison = compareWithBaseline(disappearedMeasured, baseline)
      check('the comparison reports exactly one recorded complaint as disappeared',
        disappearedComparison.disappearedViolations.length === 1
        && disappearedComparison.disappearedViolations[0].path === 'schema.properties.counts.additionalProperties',
        describeViolations(disappearedComparison.disappearedViolations))
      check('the comparison reports exactly one recorded refusal as disappeared',
        disappearedComparison.disappearedRegistrations.length === 1
        && disappearedComparison.disappearedRegistrations[0].tool === 'swarm_review',
        describeRefusals(disappearedComparison.disappearedRegistrations))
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

report()
