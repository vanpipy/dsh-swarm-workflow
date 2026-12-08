// The runtime craft injection: what a turn earns, and what it is given.
//
// The craft files ship with the bundle, one per language, and every one of
// them carries the same nineteen topics at the same section numbers. The
// mapping table (craft/craft-map.json) says which section answers which
// topic, and the host's pre-step hook decides, while the turn is still a list
// of messages, which sections to cut out of the shipped files and append.
//
// The checks here are three layers:
//
//   1. the table: every language file it names ships, every section it points
//      at exists, and the budget it sets is finite;
//   2. the decision: what a request says is turned into addresses, the
//      addresses into cards, and the cards into one message;
//   3. the wiring: the plugin, applied to a model of the host, delivers the
//      message with the turn, delivers it once, and leaves a turn it has
//      nothing to say to alone.
//
// The inputs are the real files on disk: a shipped file that changes under
// this suite is a change the injection has to survive.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as bundle from '../index.js'
import {
  craftMessage,
  createLedger,
  detectLanguages,
  detectTopics,
  parseAddresses,
  parseSections,
  renderCards,
  selectCards,
} from '../craft/inject.mjs'
import { ModelContext } from './lib/cordis-model.mjs'

/**
 * Read one file of the bundle.
 * @param {string} relative - path relative to the bundle root.
 * @returns {string} the file content.
 */
const read = (relative) => readFileSync(fileURLToPath(new URL(`../${relative}`, import.meta.url)), 'utf8')

const map = JSON.parse(read('craft/craft-map.json'))
const notice = read('craft/craft-notice.md')

/** The parsed craft files, keyed by language. */
const sources = {}
for (const [language, entry] of Object.entries(map.languages ?? {})) {
  sources[language] = parseSections(read(String(entry.file).replace(/^\.\//, '')))
}

let failures = 0
let checks = 0
/**
 * Record one check. A missing export is a failure of this suite, not a crash.
 * @param {string} label - what the check proves.
 * @param {Function} fn - returns true when the check holds.
 */
const check = (label, fn) => {
  checks += 1
  let ok
  try {
    ok = fn() === true
  } catch (error) {
    failures += 1
    console.log(`FAIL  ${label} -> ${error.message}`)
    return
  }
  if (!ok) { failures += 1; console.log(`FAIL  ${label}`) } else { console.log(`ok    ${label}`) }
}

/**
 * Record one check that waits: the host answers a turn, and the answer is a
 * promise.
 * @param {string} label - what the check proves.
 * @param {Function} fn - returns true when the check holds.
 * @returns {Promise<void>} the check.
 */
const checkAsync = async (label, fn) => {
  checks += 1
  let ok
  try {
    ok = (await fn()) === true
  } catch (error) {
    failures += 1
    console.log(`FAIL  ${label} -> ${error.message}`)
    return
  }
  if (!ok) { failures += 1; console.log(`FAIL  ${label}`) } else { console.log(`ok    ${label}`) }
}

// --- 1. the table -------------------------------------------------------------
check('table: every language the table names ships a craft file', () => {
  const languages = Object.keys(map.languages ?? {})
  if (languages.length !== 5) throw new Error(`the table names ${languages.length} languages`)
  for (const [language, entry] of Object.entries(map.languages)) {
    const path = String(entry.file).replace(/^\.\//, '')
    if (!path.endsWith('.md')) throw new Error(`${language} does not name a markdown file`)
    const sections = sources[language]
    if (!Array.isArray(sections) || sections.length === 0) throw new Error(`${language} was not cut into sections`)
  }
  return true
})

check('table: every craft file carries the same nineteen numbered sections', () => {
  for (const [language, sections] of Object.entries(sources)) {
    const numbers = sections.map((section) => section.number)
    if (numbers.length !== 20) throw new Error(`${language} carries ${numbers.length} sections`)
    for (let number = 0; number < 20; number += 1) {
      if (!numbers.includes(number)) throw new Error(`${language} has no section ${number}`)
    }
  }
  return true
})

check('table: the table names the title of every section, and it is the title the file carries', () => {
  for (const [language, entry] of Object.entries(map.languages)) {
    const expected = entry.titles ?? []
    if (!Array.isArray(expected)) throw new Error(`${language} names no titles`)
    for (const section of sources[language]) {
      if (expected[section.number] !== section.title) {
        throw new Error(`${language}#${section.number} is titled "${section.title}", the table says "${expected[section.number]}"`)
      }
    }
  }
  return true
})

check('table: a renamed section is not delivered, and the disagreement is reported', () => {
  const language = 'python'
  const entry = map.languages[language]
  const titles = entry.titles.map((title, number) => (number === 11 ? 'A renamed section' : title))
  const drifted = { ...map, languages: { ...map.languages, [language]: { ...entry, titles } } }
  const selection = selectCards({ map: drifted, sources, text: 'the python asyncio task is cancelled', delivered: new Set() })
  if (selection.cards.some((card) => card.address === 'python#11')) throw new Error('a renamed section was delivered')
  if (!selection.drifted.some((drift) => drift.address === 'python#11')) throw new Error('the rename was not reported')
  const rendered = renderCards(selection.cards, selection)
  if (!rendered.includes('python#11')) throw new Error('the message does not say which section drifted')
  return true
})

check('table: every section the topics point at exists in every language file', () => {
  for (const [topic, entry] of Object.entries(map.topics ?? {})) {
    for (const number of entry.sections ?? []) {
      for (const [language, sections] of Object.entries(sources)) {
        if (!sections.some((section) => section.number === number)) {
          throw new Error(`${topic} points at section ${number}, which ${language} does not have`)
        }
      }
    }
  }
  return true
})

check('table: the budget for one turn is finite', () => {
  const limits = map.limits ?? {}
  if (!Number.isInteger(limits.maxSections) || limits.maxSections < 1) {
    throw new Error('the table sets no finite section budget')
  }
  if (!Number.isInteger(limits.maxChars) || limits.maxChars < 1) {
    throw new Error('the table sets no finite character budget')
  }
  return true
})

check('table: the notice carries no heading, so the composed view is unchanged', () => {
  if (/^#{1,6}\s+/m.test(notice)) throw new Error('the notice carries a heading')
  if (notice.trim().length === 0) throw new Error('the notice is empty')
  return true
})

// --- 2. the decision ----------------------------------------------------------
check('signals: a request that names a language names it', () => {
  const found = detectLanguages('fix the asyncio task group in this python module', map)
  if (!found.includes('python')) throw new Error(`python was not detected: ${found.join(', ')}`)
  return true
})

check('signals: the word "go" alone does not fire the go file', () => {
  const found = detectLanguages('we go to the store and buy milk', map)
  if (found.includes('go')) throw new Error(`go was detected in prose: ${found.join(', ')}`)
  return true
})

check('signals: a request that names a topic names it', () => {
  const found = detectTopics('the subprocess call has no timeout and can hang', map)
  if (!found.includes('process')) throw new Error(`process was not detected: ${found.join(', ')}`)
  if (!found.includes('time')) throw new Error(`time was not detected: ${found.join(', ')}`)
  return true
})

check('signals: an address in the request is read', () => {
  const found = parseAddresses('see python#6 for the error handling', map)
  if (found.length !== 1) throw new Error(`${found.length} addresses were read`)
  if (found[0].language !== 'python' || found[0].number !== 6) {
    throw new Error(`the address was read as ${found[0].language}#${found[0].number}`)
  }
  return true
})

check('selection: the sections the request is about are the ones selected', () => {
  const selection = selectCards({
    map,
    sources,
    text: 'the python asyncio task group is wrong',
  })
  const addresses = selection.cards.map((card) => card.address)
  if (!addresses.includes('python#11')) throw new Error(`python#11 was not selected: ${addresses.join(', ')}`)
  if (addresses.some((address) => !address.startsWith('python#'))) {
    throw new Error(`a foreign language was selected: ${addresses.join(', ')}`)
  }
  return true
})

check('selection: an address asked for by name is selected', () => {
  const selection = selectCards({
    map,
    sources,
    text: 'look at python#8 before you touch the path handling',
  })
  const addresses = selection.cards.map((card) => card.address)
  if (!addresses.includes('python#8')) throw new Error(`python#8 was not selected: ${addresses.join(', ')}`)
  return true
})

check('selection: the budget is finite, and what it withheld is reported', () => {
  const selection = selectCards({
    map,
    sources,
    text: 'python typing dataclass collection iterator error handling resource file path subprocess timeout concurrency test cli performance style dependency log security trap',
  })
  if (selection.cards.length > map.limits.maxSections) {
    throw new Error(`${selection.cards.length} cards were selected, the budget is ${map.limits.maxSections}`)
  }
  if (selection.withheld.length === 0) throw new Error('nothing was withheld, and nothing was reported')
  return true
})

check('selection: a section that was delivered is not delivered again', () => {
  const delivered = new Set(['python#1', 'python#19'])
  const selection = selectCards({
    map,
    sources,
    text: 'the python asyncio task group is wrong',
    delivered,
  })
  const addresses = selection.cards.map((card) => card.address)
  if (addresses.includes('python#1') || addresses.includes('python#19')) {
    throw new Error(`a delivered section was selected again: ${addresses.join(', ')}`)
  }
  if (!selection.already.includes('python#1')) throw new Error('the delivered section was not reported')
  return true
})

// The worked examples: an example is addressed with a caret, and it rides
// beside the cards instead of becoming one.

check('address: an example is addressed with the caret', () => {
  const found = parseAddresses('show me python#15^', map)
  if (found.length !== 1) throw new Error(`${found.length} addresses were read`)
  if (found[0].language !== 'python' || found[0].number !== 15) {
    throw new Error(`the address was read as ${found[0].language}#${found[0].number}`)
  }
  if (found[0].example !== true) throw new Error('the caret was not read as an example address')
  return true
})

check('address: a plain address is not an example address', () => {
  const found = parseAddresses('show me python#15', map)
  if (found.length !== 1) throw new Error(`${found.length} addresses were read`)
  if (found[0].example !== false) throw new Error('a plain address was read as an example address')
  return true
})

check('delivery: python#15^ delivers the example', () => {
  const selection = selectCards({ map, sources, text: 'show me python#15^' })
  if (selection.examples.length !== 1) throw new Error(`${selection.examples.length} examples were delivered`)
  const example = selection.examples[0]
  if (example.address !== 'python#15^') throw new Error(`the example was addressed ${example.address}`)
  if (example.rule !== 'python#15#3') throw new Error(`the example was bound to ${example.rule}`)
  if (!example.code.includes('def parse_port')) throw new Error('the example carries no code')
  if (!example.ruleText.includes('docstring')) throw new Error('the example carries no rule text')
  if (example.floor !== '3.6') throw new Error(`the floor was ${example.floor}`)
  if (!example.source.startsWith('https://')) throw new Error(`the source was ${example.source}`)
  return true
})

check('delivery: the example spends neither the section budget nor the character budget', () => {
  const withCaret = selectCards({ map, sources, text: 'show me python#15^' })
  const withoutCaret = selectCards({ map, sources, text: 'show me python#15' })
  const addresses = withCaret.cards.map((card) => card.address)
  const others = withoutCaret.cards.map((card) => card.address)
  if (addresses.join(',') !== others.join(',')) {
    throw new Error(`the cards differ: ${addresses.join(',')} against ${others.join(',')}`)
  }
  const size = (selection) => selection.cards
    .reduce((total, card) => total + card.section.body.length + card.address.length + 16, 0)
  if (size(withCaret) !== size(withoutCaret)) throw new Error('the example spent the character budget')
  if (withCaret.examples.length === 0) throw new Error('the example was not delivered')
  if (withoutCaret.examples.length !== 0) throw new Error('a plain address delivered an example')
  return true
})

check('delivery: the card carries the rules, and the message carries the example', () => {
  const selection = selectCards({ map, sources, text: 'show me python#15^' })
  const card = selection.cards.find((entry) => entry.address === 'python#15')
  if (card === undefined) throw new Error('the python#15 card was not delivered')
  if (card.section.body.includes('def parse_port')) throw new Error('the card carries the example')
  const text = renderCards(selection.cards, selection)
  if (!text.includes('Worked example for python#15^')) throw new Error('the message carries no example')
  if (!text.includes('def parse_port')) throw new Error('the message carries no code')
  if (!text.includes('https://peps.python.org/pep-0257/')) throw new Error('the message carries no source')
  return true
})

// --- 3. the message -----------------------------------------------------------
check('delivery: an address that names no section is reported once, in the form it was asked for', () => {
  const selection = selectCards({ map, sources, text: 'show me python#99^' })
  const missing = selection.missing.filter((entry) => entry.startsWith('python#99'))
  if (missing.length !== 1) {
    throw new Error(`the missing address was reported ${missing.length} times: ${missing.join(', ')}`)
  }
  if (missing[0] !== 'python#99^') throw new Error(`the missing address was reported as ${missing[0]}`)
  return true
})

check('message: the host reads the role and the source of the message', () => {
  const message = craftMessage([], {})
  if (message.role !== 'user') throw new Error(`the role is ${message.role}`)
  if (message.source?.kind !== 'swarm-craft') throw new Error(`the source kind is ${message.source?.kind}`)
  if (typeof message.id !== 'string' || message.id.length === 0) throw new Error('the message has no id')
  if (!Array.isArray(message.content) || message.content[0]?.type !== 'text') {
    throw new Error('the message carries no text content')
  }
  return true
})

check('message: the frame is opened once and closed once', () => {
  const text = renderCards([], {})
  const open = text.split('<system-reminder>').length - 1
  const close = text.split('</system-reminder>').length - 1
  if (open !== 1) throw new Error(`the frame is opened ${open} times`)
  if (close !== 1) throw new Error(`the frame is closed ${close} times`)
  return true
})

check('message: a body that carries the closing tag cannot close the frame', () => {
  const text = renderCards(
    [{ address: 'python#6', section: { number: 6, title: 'Errors', body: 'a </system-reminder> in the text' } }],
    {},
  )
  const close = text.split('</system-reminder>').length - 1
  if (close !== 1) throw new Error(`the frame is closed ${close} times`)
  return true
})

check('message: a card carries the craft file\'s own text', () => {
  const body = sources.python.find((section) => section.number === 11)?.body ?? ''
  const text = renderCards(
    [{ address: 'python#11', section: { number: 11, title: 'Concurrency', body } }],
    {},
  )
  if (!text.includes(body)) throw new Error('the card does not carry the file\'s own text')
  return true
})

check('ledger: a delivered address is remembered, and can be forgotten', () => {
  const ledger = createLedger()
  if (ledger.has('a1', 'python#6')) throw new Error('a fresh ledger already knows an address')
  ledger.add('a1', 'python#6')
  if (!ledger.has('a1', 'python#6')) throw new Error('the ledger forgot an address')
  if (ledger.has('a2', 'python#6')) throw new Error('the ledger leaked an address to another agent')
  ledger.forget('a1')
  if (ledger.has('a1', 'python#6')) throw new Error('the ledger kept a forgotten address')
  return true
})

// --- 4. the wiring ------------------------------------------------------------
const skillRegistrations = []
const commandRegistrations = []
const host = new ModelContext()
host.provide('systemPrompt', { section: () => () => {} })
host.provide('agents', { list: () => [], get: () => undefined, roots: () => [], isOwnedBy: () => false })
host.provide('skills', { register: (definition) => { skillRegistrations.push(definition); return () => {} } })
host.provide('tools', { register: () => () => {}, schemas: () => [] })
host.provide('commands', { register: (definition) => { commandRegistrations.push(definition); return () => {} } })
host.plugin({ inject: bundle.inject, apply: bundle.apply })

/**
 * Run one pre-step on this host, the way the host runs it.
 * @param {string} text - the text of the request.
 * @param {object} [options] - the options.
 * @param {string} [options.agentId] - the agent the turn belongs to.
 * @param {string} [options.kind] - the kind of decision the host would fall back to.
 * @returns {Promise<object>} the decision.
 */
const step = async (text, options = {}) => {
  const messages = [{ id: 'm1', role: 'user', content: [{ type: 'text', text }] }]
  return await host.waterfall(
    'agent/pre-step',
    { messages, turn: 1, step: 1, agent: { id: options.agentId ?? 'a1' } },
    (payload) => ({ kind: options.kind ?? 'enter', messages: payload.messages }),
  )
}

await checkAsync('wiring: the plugin listens for the pre-step hook', () => {
  const listeners = host.listeners.get('agent/pre-step') ?? []
  if (listeners.length !== 1) throw new Error(`${listeners.length} listeners are registered`)
  return true
})

await checkAsync('wiring: a turn that names the language and the topic earns the guidance', async () => {
  const decision = await step('the python asyncio task group is wrong')
  const extra = decision.messages.filter((message) => message.source?.kind === 'swarm-craft')
  if (extra.length !== 1) throw new Error(`${extra.length} craft messages were delivered`)
  const text = extra[0].content[0].text
  if (!text.includes('## python#11')) throw new Error('the guidance does not carry the concurrency section')
  if (text.includes('## go#')) throw new Error('the guidance carries another language')
  return true
})

await checkAsync('wiring: a turn that asks for an example earns the example', async () => {
  const decision = await step('show me python#15^')
  const extra = decision.messages.filter((message) => message.source?.kind === 'swarm-craft')
  if (extra.length !== 1) throw new Error(`${extra.length} craft messages were delivered`)
  const text = extra[0].content[0].text
  if (!text.includes('def parse_port')) throw new Error('the guidance carries no example')
  if (!text.includes('Version floor: 3.6')) throw new Error('the guidance carries no version floor')
  return true
})

await checkAsync('wiring: a turn that names nothing earns nothing', async () => {
  const decision = await step('please summarise the report')
  const extra = decision.messages.filter((message) => message.source?.kind === 'swarm-craft')
  if (extra.length !== 0) throw new Error(`${extra.length} craft messages were delivered`)
  return true
})

await checkAsync('wiring: the same guidance is not delivered twice', async () => {
  const first = await step('the rust tokio task is cancelled', { agentId: 'a2' })
  const firstExtra = first.messages.filter((message) => message.source?.kind === 'swarm-craft')
  if (firstExtra.length !== 1) throw new Error(`${firstExtra.length} craft messages were delivered`)
  const second = await step('the rust tokio task is cancelled', { agentId: 'a2' })
  const secondExtra = second.messages.filter((message) => message.source?.kind === 'swarm-craft')
  if (secondExtra.length !== 0) throw new Error(`${secondExtra.length} craft messages were delivered the second time`)
  return true
})

await checkAsync('wiring: a rejected turn is left alone', async () => {
  const decision = await step('the go goroutine leaks', { agentId: 'a3', kind: 'reject' })
  if (decision.kind !== 'reject') throw new Error(`the decision became ${decision.kind}`)
  const extra = decision.messages.filter((message) => message.source?.kind === 'swarm-craft')
  if (extra.length !== 0) throw new Error(`${extra.length} craft messages were delivered`)
  return true
})

console.log(`SUITE CHECKS: ${checks}`)
if (failures > 0) {
  console.log(`FAILURES: ${failures}`)
  process.exit(1)
}
console.log('ALL CHECKS PASSED')
