/**
 * Unit test for the host half of the review queue switch.
 *
 * The plugin owns one DSH settings field — `showReviewQueueInSidebar`, a
 * volatile boolean that is on by default — and asks the Host's settings service
 * to leave the settings page to the client half. This file proves the shape of
 * that field, the way `apply` asks the Host for the settings service, and that
 * the plugin still loads on a host that has no settings service at all.
 *
 * The host is faked the way the plugin uses it: the services it declares, the
 * `effect` it registers, and the `inject` it waits on. The host starts a
 * waiting fiber only when every service it waits for is there, so on a host
 * without the settings service the fiber never starts — and the plugin still
 * loads.
 *
 * Run it with the host's own binary as Node:
 *   $env:ELECTRON_RUN_AS_NODE="1"
 *   & "D:\software\dsh\DeepSeek Harness.exe" test/settings-config.test.mjs
 * or with any Node: npm test
 */
import {
  apply,
  Config,
  REVIEW_QUEUE_SETTINGS_FIELD,
  REVIEW_QUEUE_SETTINGS_NAMESPACE,
} from '../index.js'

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

// --- the schema the Host reads ---------------------------------------------------

check('the plugin exports a Config', Config !== undefined && Config !== null)
check('the Config is an object schema', Config?.type === 'object', `type was: ${Config?.type}`)
const fields = Object.keys(Config?.dict ?? {})
check('the Config carries exactly one field', fields.length === 1, fields.join(','))
const switchField = Config?.dict?.[REVIEW_QUEUE_SETTINGS_FIELD]
check('the Config carries the review queue switch', switchField !== undefined, fields.join(','))
check('the switch is a boolean', switchField?.type === 'boolean', `type was: ${switchField?.type}`)
check('the switch is volatile, so the Host lets it be edited live',
  switchField?.meta?.volatile === true, JSON.stringify(switchField?.meta))
check('the switch defaults to on', switchField?.meta?.default === true, JSON.stringify(switchField?.meta))

// --- the names the client half spells out -----------------------------------------

check('the namespace is the one the Host derives from the profile entry',
  REVIEW_QUEUE_SETTINGS_NAMESPACE === 'swarm-workflow', String(REVIEW_QUEUE_SETTINGS_NAMESPACE))
check('the field name is the one the client half reads and writes',
  REVIEW_QUEUE_SETTINGS_FIELD === 'showReviewQueueInSidebar', String(REVIEW_QUEUE_SETTINGS_FIELD))
check('the Config names the same field the constants publish',
  fields.join(',') === REVIEW_QUEUE_SETTINGS_FIELD, fields.join(','))

// --- the host the plugin is applied to --------------------------------------------

/**
 * A host context, faked the way the plugin uses it.
 * @param {object} services - the services this host has.
 * @returns {{ctx: object, injections: string[][], effects: Function[]}} the context, and what it was asked for.
 */
function hostCtx(services = {}) {
  const injections = []
  const effects = []
  const ctx = {
    fiber: { id: 'fiber-test' },
    skills: { register: () => () => {} },
    systemPrompt: { section: (definition) => definition },
    effect: (callback) => {
      effects.push(callback)
      callback()
      return () => {}
    },
    inject: (wanted, callback) => {
      const names = Array.isArray(wanted) ? wanted : [wanted]
      injections.push(names)
      // The host starts a waiting fiber only when every service it waits for
      // is there, so a service that never arrives never starts it.
      if (!names.every((name) => services[name] !== undefined)) return
      callback({ ...services, effect: (fn) => { effects.push(fn); fn(); return () => {} } })
    },
  }
  return { ctx, injections, effects }
}

/** The calls the plugin made to the Host's settings service. */
const configureCalls = []
/** A settings service, faked the way the Host's own behaves. */
const settingsService = {
  configure: (options, fiber) => {
    configureCalls.push({ options, fiber })
    return () => {}
  },
}

// --- a host with the settings service ---------------------------------------------

{
  const { ctx, injections } = hostCtx({ settings: settingsService })
  let thrown = undefined
  try {
    apply(ctx)
  } catch (error) {
    thrown = error
  }
  check('the plugin applies on a host that has the settings service', thrown === undefined,
    thrown === undefined ? '' : String(thrown?.message ?? thrown))
  check('the plugin asks the host for the settings service',
    injections.some((names) => names.includes('settings')), JSON.stringify(injections))
  check('the plugin configures the settings service once', configureCalls.length === 1, `calls: ${configureCalls.length}`)
  check('the plugin tells the settings service not to auto-generate a page',
    configureCalls[0]?.options?.auto === false, JSON.stringify(configureCalls[0]?.options))
  check('the plugin configures the settings service in the plugin\'s own fiber',
    configureCalls[0]?.fiber === ctx.fiber)
}

// --- a host without the settings service ------------------------------------------

{
  const { ctx, injections } = hostCtx({})
  let thrown = undefined
  try {
    apply(ctx)
  } catch (error) {
    thrown = error
  }
  check('the plugin still applies on a host without the settings service', thrown === undefined,
    thrown === undefined ? '' : String(thrown?.message ?? thrown))
  check('the plugin still asks for the settings service on that host',
    injections.some((names) => names.includes('settings')), JSON.stringify(injections))
  check('the plugin configures no settings service on that host', configureCalls.length === 1, `calls: ${configureCalls.length}`)
}

// --- the report --------------------------------------------------------------------

const failed = checks.filter((entry) => !entry.ok)
console.log(`SUITE CHECKS: ${checks.length}`)
if (failed.length > 0) {
  console.log(`FAILED ${failed.length} of ${checks.length} checks`)
  for (const entry of failed) console.log(`  FAIL ${entry.name}${entry.detail ? ` — ${entry.detail}` : ''}`)
  process.exitCode = 1
} else {
  console.log(`ALL CHECKS PASSED (${checks.length})`)
}
