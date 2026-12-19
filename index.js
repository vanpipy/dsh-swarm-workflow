/**
 * Host half of the swarm-workflow bundle.
 *
 * Explicit Swarm presets claim roles for live Agents. The runtime selects a
 * prompt from that declaration and the Agent lineage, independent of tool
 * availability. Free sessions keep their own prompts. The plugin also loads
 * on-demand role skills, contributes host-backed primitives, and delivers
 * routed craft guidance on the request path.
 */
import { readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve as resolvePath } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SWARM_ROLES, claimedAgentRole } from './role-registry.js'
import { craftMessage, createLedger, parseSections, selectCards } from './craft/inject.mjs'
import { readInvocationPolicy } from './tools/skills/invocation.mjs'

/**
 * Services this plugin needs: prompt assembly, the live agent registry, and the
 * skill registry.
 *
 * The tool registry and the command registry are NOT declared here. Both are
 * fetched defensively (see toolService() and the commands lookup in apply()),
 * because this bundle must still load — and still ship a prompt — on a host
 * that has no command service at all. A declared service that the host lacks
 * would take the whole plugin down instead of one feature.
 *
 * The services behind the primitives — the worktrees, the agent teams and
 * the subagents service — are optional in the same way, and they are waited for
 * instead of declared: each primitive is bound to a child fiber that starts when
 * the host provides the service behind it (see registerWhenAvailable). A host
 * that provides one of them after this plugin was applied still gets the
 * primitive; a host that never provides it simply never gets that one. The
 * tool registry is waited for in the same way, and for the same reason: it is
 * read strictly, so a host that is still booting reads it as absent.
 *
 * Seven tools are built here, and they are not the same kind of thing: three of
 * them are thin pass-throughs to a host service (swarm_worktree, swarm_task,
 * swarm_child), the fourth (swarm_graph) computes a graph over the
 * workspace's own artefacts and the live board, so it needs the board for the
 * board's state and the filesystem for the rest, the fifth (swarm_lsp)
 * asks the host's LSP seam about one name in one file, the sixth (swarm_review)
 * reads the review queue the workspace keeps, and the seventh (swarm_skills)
 * reads the skill catalogs a session can load: the plugin's own and the
 * project's. The LSP tool waits for the teams service like the others, because
 * a board it cannot read is a board it must not pretend to know.
 *
 * The seam is answered by a provider this plugin registers on it: the
 * compiler-backed provider in tools/lsp/, which answers for Python, for Java,
 * for Go and for TypeScript and JavaScript from the compiler of each language.
 * The tool asks the seam and never the provider, so the seam's own routing and
 * the seam's own codes are what a lane sees.
 */
export const inject = ['systemPrompt', 'agents', 'skills']

/**
 * The namespace the Host's settings service stores this plugin's values under.
 *
 * The Host derives the namespace from the profile entry's `options.id`, and the
 * entry this plugin inserts is the row `swarm-workflow` of `cordis.patch.yml`.
 * The client half cannot import this module, so the name is published here and
 * a test holds the client's literal against it.
 */
export const REVIEW_QUEUE_SETTINGS_NAMESPACE = 'swarm-workflow'

/**
 * The field the review queue switch lives in.
 *
 * It is published for the same reason the namespace is: the client half spells
 * the name out, and the test proves the two spellings are one name.
 */
export const REVIEW_QUEUE_SETTINGS_FIELD = 'showReviewQueueInSidebar'

/**
 * The schema library this plugin's `Config` is built with.
 *
 * The plugin declares @deepseek-ai/schemastery as its own runtime dependency
 * (see package.json): the plugin lives outside the Host's node_modules, so it
 * cannot borrow the Host's copy. The library is loaded here instead of being
 * imported, because the suites copy this bundle into a sandbox and import
 * that copy, and a copy carries the craft directory but not the dependency. A
 * copy that cannot load the library still loads: it simply has no `Config`.
 * The installed plugin always has the dependency, so it always has one.
 */
function loadSchemastery() {
  try {
    const loaded = createRequire(import.meta.url)('@deepseek-ai/schemastery')
    return loaded?.default ?? loaded
  } catch {
    return undefined
  }
}

/** The schema library, or undefined in a copy that was made without it. */
const schemastery = loadSchemastery()

/**
 * The plugin's own configuration: one switch, on by default.
 *
 * The field is volatile, because the Host's settings service only lets a
 * volatile field be edited live, and because a volatile value is persisted into
 * the active profile's Cordis patch — so the switch survives a restart. The
 * default is on, so a plugin that was never configured still shows the review
 * queue in the sidebar.
 */
export const Config = schemastery === undefined
  ? undefined
  : schemastery.object({
    [REVIEW_QUEUE_SETTINGS_FIELD]: schemastery.boolean().default(true).volatile(),
  })

/** Placement of the swarm section: after the tool sections, before the deliverable references. */
const SECTION_ORDER = 8000

/** Origin label the skill registry requires on every loaded skill definition. */
const SKILL_SOURCE = 'dsh-swarm-workflow'

/**
 * The bundled markdown files, relative to this module.
 *
 * Three of them are composed into the prompts: they are the user's own text,
 * read as they are written. The craft files are the guidance the bundle
 * registers as skills; they are named, not composed.
 */
const PROMPT_OVERLAY = './prompt-overlay.md'
const DEFAULT_NOTICE = './craft/craft-notice.md'
const SWARM_BRIEF = './swarm-prompt.md'
const WORKER_HANDOFF = './worker-prompt.md'
/** Role methods are loaded on demand by the preset that needs them. */
const ROLE_SKILL_FILES = [
  './skills/roles/coordinator.md',
  './skills/roles/developer.md',
  './skills/roles/tester.md',
  './skills/roles/reviewer.md',
]
/** Plugin-owned methods for authoring and verifying reusable skills. */
const WORKFLOW_SKILL_FILES = [
  './skills/workflow/swarm-author-skill.md',
  './skills/workflow/swarm-create-verification-skill.md',
  './skills/workflow/swarm-correct.md',
  './skills/workflow/swarm-eval.md',
]
/**
 * The craft files that ship with this bundle, relative to this module.
 *
 * One file per role, one shared core, and one file per language. A brief names
 * the file and the piece that applies to the lane's role.
 */
const CRAFT_FILES = {
  shared: './skills/swarm-engineering/shared.md',
  developer: './skills/swarm-engineering/developer.md',
  tester: './skills/swarm-engineering/tester.md',
  reviewer: './skills/swarm-engineering/reviewer.md',
  python: './skills/swarm-engineering/languages/python.md',
  java: './skills/swarm-engineering/languages/java.md',
  go: './skills/swarm-engineering/languages/go.md',
  typescript: './skills/swarm-engineering/languages/typescript.md',
  rust: './skills/swarm-engineering/languages/rust.md',
}

/**
 * The mapping table of the runtime craft injection, and the notice that tells
 * a lane the craft guidance arrives with the request.
 *
 * The table is the routing: a request names a language and a topic, and the
 * table says which section of which craft file answers it. The notice is one
 * paragraph, and it carries no heading — it is composed into the prompt next
 * to the text it is about.
 */
const CRAFT_MAP = './craft/craft-map.json'
const CRAFT_NOTICE = './craft/craft-notice.md'

/** A markdown heading, with the level it carries. */
const HEADING = /^(#{1,6})\s+(.+?)\s*$/

/**
 * The number a heading may carry in front of its text.
 *
 * The shipped files number their sections ("12. ", "12.4 ", "7.0 "), and that
 * number is not part of the name a caller asks for, so it is stripped before
 * two headings are compared. A trailing letter is tolerated too ("7A. "), so a
 * file that renumbers itself keeps parsing.
 */
const HEADING_NUMBER = /^\d+(?:\.\d+)*[A-Za-z]?\.?\s+/

/** Line the plugin replaces with the live capability block. */
const CAPABILITY_MARKER = '<!-- swarm:capabilities -->'

/**
 * Trailing marker that ties one prompt bullet to the tools it talks about.
 *
 * Inside one marker, ',' separates tools that are ALL required and '|' separates
 * alternatives of which ONE is enough. A marker with no tool list requires
 * nothing. A line may carry several markers; all of them have to be satisfied.
 *
 * The pattern tolerates a hand-edited marker: the closing sequence may carry
 * whitespace before '>' and the marker name is matched case-insensitively, so
 * `<!-- swarm:requires subagent-- >` and `<!-- SWARM:REQUIRES subagent -->`
 * are gated instead of shipping raw.
 */
const REQUIRE_MARKER = /<!--\s*swarm:requires\s*([^>]*?)--\s*>/gi

/**
 * The same marker, used to strip it from the rendered text.
 *
 * The strip is deliberately looser than the parser: it also removes a marker
 * that was never closed, so a hand-edited bundle never ships a raw comment to
 * the model. A marker that spans two lines is removed whole — the pattern
 * reaches the closing '-->' across line breaks — so no fragment of it survives
 * in the text the model sees.
 */
const REQUIRE_MARKER_STRIP = /<!--\s*swarm:requires[\s\S]*?(?:--\s*>|$)/gim

/** Any text that looks like a requirement marker, well-formed or not. */
const REQUIRE_MARKER_LOOSE = /swarm:requires/gi

/**
 * The description a skill must carry, used when the bundled skill file is
 * missing or its frontmatter has none.
 *
 * The host refuses to register a skill without a description, and that refusal
 * would take the whole plugin down with it — the prompt section and the
 * `/swarm` command included.
 */
const DEFAULT_SKILL_DESCRIPTION =
  'Engineering guidance for a swarm role. Load the role skill named in your instructions.'

/** The prefix readText uses when a bundled file cannot be read. */
const FILE_ERROR_PREFIX = '> **The swarm bundle file'

/** When a craft file without its own `whenToUse` is worth loading. */
const DEFAULT_WHEN_TO_USE =
  'Use in a swarm lane that works on code: the craft guidance for the role in play.'

/**
 * The skill name a bundled file gets when its frontmatter carries none.
 *
 * The name has to be unique across the catalog, so a craft file falls back to
 * its own kind and its own base name.
 * @param {string} file - the bundled file, relative to this module.
 * @returns {string} the fallback skill name.
 */
function fallbackSkillName(file) {
  const base = file.split('/').pop()?.replace(/\.md$/, '') ?? 'craft'
  if (ROLE_SKILL_FILES.includes(file) || WORKFLOW_SKILL_FILES.includes(file)) return base.startsWith('swarm-') ? base : `swarm-${base}`
  return `swarm-craft-${base}`
}

/**
 * The host line prepended to the skill's registered description.
 *
 * The description in the skill file is the user's own text; the runtime this
 * plugin runs on is named in front of it, because the catalog line is what an
 * agent reads before it decides to load the skill.
 */
const HOST_LINE =
  'On this host the runtime is DeepSeek Harness, not Jcode: the methods are the same, and the live surfaces are the ones the capability block names. '

/** How long a probed tool list stays valid before it is probed again. */
const CAPABILITY_TTL_MS = 5000

/**
 * The surfaces the swarm workflow can use, grouped as the prompt shows them.
 * Each entry names the tool that proves the surface exists in this host.
 *
 * Every surface the swarm workflow can use is listed here, so the block either
 * reports it or names it absent. The host's wider tool inventory is not a
 * swarm surface, so it is not listed here. A surface the shipped text claims
 * in prose and the block never probes is a claim that decays silently.
 */
export const CAPABILITY_GROUPS = [
  {
    group: 'Delegation',
    items: [
      { tool: 'subagent', text: '`subagent` — a worker with its own context' },
      { tool: 'subagent_fork', text: '`subagent_fork` — a worker that inherits this conversation' },
      { tool: 'workflow', text: '`workflow` — a scripted fan-out across many workers' },
      { tool: 'spawn_teammate', text: 'native teammate (`spawn_teammate`) — durable, steerable, resumable' },
    ],
  },
  {
    group: 'Team roster',
    items: [
      { tool: 'list_agents', text: 'the lead and every teammate (`list_agents`)' },
      { tool: 'wait_agent', text: 'wait for a teammate status or message (`wait_agent`)' },
      { tool: 'send_message', text: 'message a teammate (`send_message`)' },
      { tool: 'interrupt_agent', text: 'interrupt a teammate turn (`interrupt_agent`)' },
    ],
  },
  {
    group: 'Shared board',
    items: [
      { tool: 'team_task_create', text: 'create a task (`team_task_create`)' },
      { tool: 'team_task_get', text: 'read a task (`team_task_get`)' },
      { tool: 'team_task_list', text: 'list tasks (`team_task_list`)' },
      { tool: 'team_task_update', text: 'move a task (`team_task_update`)' },
    ],
  },
  {
    group: 'Session goal',
    items: [
      { tool: 'create_goal', text: 'the objective (`create_goal`)' },
      { tool: 'get_goal', text: 'read it (`get_goal`)' },
      { tool: 'update_goal', text: 'update it (`update_goal`)' },
    ],
  },
  {
    group: 'Background jobs',
    items: [
      { tool: 'job_output', text: 'read a job (`job_output`)' },
      { tool: 'job_list', text: 'list jobs (`job_list`)' },
      { tool: 'job_kill', text: 'cancel a job (`job_kill`)' },
    ],
  },
  {
    group: 'Reminders',
    items: [
      { tool: 'schedule_create', text: 'set one (`schedule_create`)' },
      { tool: 'schedule_list', text: 'list them (`schedule_list`)' },
      { tool: 'schedule_update', text: 'move one (`schedule_update`)' },
      { tool: 'schedule_delete', text: 'drop one (`schedule_delete`)' },
    ],
  },
  {
    group: 'Coordination',
    items: [
      { tool: 'todo_write', text: 'round ledger (`todo_write`)' },
      { tool: 'ask_user_question', text: 'ask the human (`ask_user_question`)' },
    ],
  },
  {
    group: 'Model listing',
    items: [
      { tool: 'list_subagent_models', text: 'the routes a subagent may use (`list_subagent_models`)' },
    ],
  },
]
// This list holds the HOST's own surfaces only. The tools this bundle adds
// are named by the prompt bullets that mention them, and a bullet is kept
// only when its tool is registered, so the block never advertises a
// primitive that this host cannot call.

/** Cached file contents, keyed by path, invalidated by the file's mtime and size. */
const fileCache = new Map()

/** Cached tool-name lists, keyed by the scope they were probed for. */
const capabilityCache = new Map()

/**
 * Read one bundled text file relative to this module.
 *
 * The file is re-read whenever its mtime or size changed, so an edit to the
 * bundle is live in the next prompt without a bundle re-apply.
 * @param {string} relativePath - path relative to this file.
 * @returns {string} the current file content.
 */
function readText(relativePath) {
  const url = new URL(relativePath, import.meta.url)
  let stamp = 'missing'
  try {
    const info = statSync(url)
    stamp = `${info.mtimeMs}:${info.size}`
  } catch {
    return `> **The swarm bundle file \`${relativePath}\` is missing.** This prompt is incomplete, and the host cannot ship it.`
  }
  const cached = fileCache.get(relativePath)
  if (cached !== undefined && cached.stamp === stamp) return cached.text
  let text
  try {
    text = readFileSync(url, 'utf8')
  } catch (error) {
    return `> **The swarm bundle file \`${relativePath}\` could not be read** (${error.message}). This prompt is incomplete, and the host cannot ship it.`
  }
  fileCache.set(relativePath, { stamp, text })
  return text
}

/**
 * Read the mapping table of the runtime craft injection.
 *
 * The table is a JSON file beside this module, and it is re-read whenever it
 * changes on disk, so a routing rule can be corrected without a host restart.
 * A table that cannot be read is no table: the injection stays off rather than
 * routing to the wrong section.
 * @returns {object | null} the table, or null when it cannot be read.
 */
function readCraftMap() {
  try {
    return JSON.parse(readText(CRAFT_MAP))
  } catch {
    return null
  }
}

/**
 * The parsed craft sections of every language the mapping table names.
 *
 * The sections are cut from the shipped files, so a card is the file's own
 * text: the routing decides what is delivered, not what is said.
 * @param {object} map - the mapping table.
 * @returns {object} the sections, keyed by language.
 */
function craftSources(map) {
  const sources = {}
  for (const [language, entry] of Object.entries(map?.languages ?? {})) {
    if (typeof entry.file !== 'string') continue
    sources[language] = parseSections(readText(entry.file))
  }
  return sources
}

/**
 * The text of the messages a turn is about to open with.
 *
 * The claimed messages are the request itself: the words that name the
 * language and the topic are in them.
 * @param {object[]} messages - the claimed messages.
 * @returns {string} the text.
 */
function claimedText(messages) {
  if (!Array.isArray(messages)) return ''
  const parts = []
  for (const message of messages) {
    const content = message?.content
    if (typeof content === 'string') {
      parts.push(content)
      continue
    }
    if (!Array.isArray(content)) continue
    for (const item of content) {
      if (typeof item?.text === 'string') parts.push(item.text)
    }
  }
  return parts.join('\n')
}

/**
 * The craft message a turn earns, when it earns one.
 *
 * The request is read for a language and a topic, the mapping table routes
 * that to the sections of the shipped craft files, and the sections that were
 * not delivered before are cut out and sent with the turn. A turn that names
 * neither a language nor a section earns no message: the guidance is
 * delivered when it is about to be used.
 * @param {object} ledger - the ledger of what was delivered.
 * @param {object} payload - the pre-step payload.
 * @returns {object | undefined} the message, or undefined when the turn earns none.
 */
function craftMessageFor(ledger, payload) {
  const map = readCraftMap()
  if (map === null) return undefined
  const text = claimedText(payload?.messages)
  if (text.trim().length === 0) return undefined
  const agentId = payload?.agent?.id ?? 'session'
  const selection = selectCards({
    map,
    sources: craftSources(map),
    text,
    delivered: new Set(ledger.addresses(agentId)),
  })
  if (selection.drifted.length > 0) {
    reportFailedCraftInjection(new Error(
      `the table and the shipped file disagree about ${selection.drifted.map((drift) => drift.address).join(', ')}`,
    ))
  }
  if (selection.cards.length === 0) return undefined
  for (const card of selection.cards) ledger.add(agentId, card.address)
  return craftMessage(selection.cards, selection)
}

/**
 * The pre-step listener that delivers the craft guidance with the turn.
 *
 * The host runs this hook while the turn is still a list of messages, so the
 * guidance is chosen from the request and appended to the turn. A turn that
 * earns no guidance gets no message, and a rejected turn is left alone.
 * @param {object} ledger - the ledger of what was delivered.
 * @returns {Function} the listener.
 */
function craftPreStepListener(ledger) {
  return async (payload, next) => {
    const decision = await next()
    if (decision === undefined || decision === null) return decision
    if (decision.kind === 'reject') return decision
    let message
    try {
      message = craftMessageFor(ledger, payload)
    } catch (error) {
      // A guidance that cannot be cut must not break the turn: the turn goes
      // on, and the failure is reported.
      reportFailedCraftInjection(error)
      return decision
    }
    if (message === undefined) return decision
    const messages = Array.isArray(decision.messages) ? decision.messages : []
    return { ...decision, messages: [...messages, message] }
  }
}

/**
 * The characters YAML's own escapes stand for.
 * @type {Map<string, string>}
 */
const YAML_ESCAPES = new Map([
  ['"', '"'], ['\\', '\\'], ['/', '/'], ['n', '\n'], ['t', '\t'],
  ['r', '\r'], ['0', '\0'], ['b', '\b'], ['f', '\f'],
  ['a', '\x07'], ['v', '\x0b'], ['e', '\x1b'], [' ', ' '],
  ['N', '\u0085'], ['_', '\u00a0'], ['L', '\u2028'], ['P', '\u2029'],
])

/**
 * Read one escape inside a double-quoted value.
 *
 * The host reads a double-quoted value with YAML's own escapes. An escape the
 * host does not know is not a value the host can read, so it is refused here
 * too.
 * @param {string} text - the value's text.
 * @param {number} index - the index of the backslash.
 * @returns {{ value: string, error: string, next: number }} the character, why there is none, and where the value continues.
 */
function readEscape(text, index) {
  const kind = text[index + 1]
  if (kind === undefined) return { value: '', error: 'the escape ends the value', next: index + 1 }
  if (kind === 'u' || kind === 'x' || kind === 'U') {
    const length = kind === 'u' ? 4 : kind === 'x' ? 2 : 8
    const digits = text.slice(index + 2, index + 2 + length)
    if (!/^[0-9a-fA-F]+$/.test(digits) || digits.length !== length) {
      return { value: '', error: `the escape "\\${kind}${digits}" is not a code point YAML knows`, next: index + 2 }
    }
    const code = parseInt(digits, 16)
    if (!Number.isFinite(code) || code > 0x10ffff) {
      return { value: '', error: `the escape "\\${kind}${digits}" names a code point that does not exist`, next: index + 2 }
    }
    return { value: String.fromCodePoint(code), error: '', next: index + 2 + length }
  }
  const value = YAML_ESCAPES.get(kind)
  if (value === undefined) return { value: '', error: `the escape "\\${kind}" is not one YAML knows`, next: index + 2 }
  return { value, error: '', next: index + 2 }
}

/**
 * Read one plain YAML scalar.
 *
 * A plain scalar starts with a character that is not a quote, so the quotes
 * it may hold are ordinary characters. A `#` that opens the value or follows
 * a space starts a comment, and the value ends there.
 * @param {string} text - the text after the key's colon.
 * @returns {{ value: string, error: string, end: number }} the value, why there is none, and where the scalar ended.
 */
function readPlainScalar(text) {
  let cut = text.length
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (character === '#' && (index === 0 || text[index - 1] === ' ' || text[index - 1] === '\t')) {
      cut = index
      break
    }
  }
  const raw = text.slice(0, cut)
  const value = raw.trim()
  // YAML reserves these characters, so a value that starts with one is not a
  // plain scalar: it is a construct this reader does not read. The value is
  // refused rather than reported wrong.
  const first = value[0]
  if (first === '|' || first === '>') {
    return { value: '', error: 'a block scalar is not a single-line value', end: 0 }
  }
  if (first === '&' || first === '*') {
    return { value: '', error: 'an anchor or an alias is not a single-line value', end: 0 }
  }
  if (first === '{' || first === '[') {
    return { value: '', error: 'a flow collection is not a single-line value', end: 0 }
  }
  if (first === '@' || first === '`') {
    return { value: '', error: `a plain value cannot start with the reserved character ${JSON.stringify(first)}`, end: 0 }
  }
  if (first === '%' || first === '!' || first === ',' || first === ']' || first === '}') {
    return { value: '', error: `a plain value cannot start with the indicator ${JSON.stringify(first)}`, end: 0 }
  }
  if ((first === '-' || first === '?' || first === ':') && (value.length === 1 || /\s/.test(value[1]))) {
    const indicator = first === '-' ? 'block sequence' : first === '?' ? 'mapping key' : 'mapping value'
    return { value: '', error: `a plain value cannot start with the ${indicator} indicator ${JSON.stringify(first)} followed by whitespace`, end: 0 }
  }
  // A colon ends a plain scalar when whitespace follows it: the host reads
  // `warns: then fails` as a nested mapping, not as one string.
  if (/:(\s|$)/.test(value)) {
    return { value: '', error: 'a plain value cannot hold a colon followed by whitespace', end: 0 }
  }
  return { value, error: '', end: raw.trimEnd().length }
}

/**
 * Read one double-quoted YAML scalar.
 *
 * The closing quote is the one that is not escaped, and the escapes inside
 * the value are decoded. A `#` inside the quotes is part of the value.
 * @param {string} text - the text after the key's colon.
 * @returns {{ value: string, error: string, end: number }} the value, why there is none, and where the scalar ended.
 */
function readDoubleQuoted(text) {
  let value = ''
  let index = 1
  while (index < text.length) {
    const character = text[index]
    if (character === '\\') {
      const escape = readEscape(text, index)
      if (escape.error !== '') return { value: '', error: escape.error, end: text.length }
      value += escape.value
      index = escape.next
      continue
    }
    if (character === '"') return { value, error: '', end: index + 1 }
    value += character
    index += 1
  }
  return { value: '', error: 'the quoted value has no closing quote', end: text.length }
}

/**
 * Read one single-quoted YAML scalar.
 *
 * A doubled quote is one apostrophe, and it does not close the value.
 * @param {string} text - the text after the key's colon.
 * @returns {{ value: string, error: string, end: number }} the value, why there is none, and where the scalar ended.
 */
function readSingleQuoted(text) {
  let value = ''
  let index = 1
  while (index < text.length) {
    const character = text[index]
    if (character === "'") {
      if (text[index + 1] === "'") {
        value += "'"
        index += 2
        continue
      }
      return { value, error: '', end: index + 1 }
    }
    value += character
    index += 1
  }
  return { value: '', error: 'the quoted value has no closing quote', end: text.length }
}

/**
 * Read one single-line YAML scalar.
 *
 * The host parses the frontmatter as YAML, so a value is read by YAML's
 * rules: a plain scalar carries no quotes at all, a quoted scalar carries
 * none once the quotes are read as syntax, and an escape inside a
 * double-quoted value is decoded.
 *
 * This reader is not a YAML parser. It reads single-line scalars only: block
 * scalars (`description: >-`), multi-line values, anchors, aliases and flow
 * collections are outside it, and the type coercion YAML applies to `name`
 * and `description` is not done. A value it cannot read is refused, so the
 * skill that carries it is refused too instead of silently misread.
 * @param {string} raw - the text after the key's colon.
 * @returns {{ value: string, error: string, end: number }} the value, why there is none, and where the scalar ended.
 */
function readYamlScalar(raw) {
  const text = String(raw ?? '')
  const first = text[0]
  if (first === '"') return readDoubleQuoted(text)
  if (first === "'") return readSingleQuoted(text)
  return readPlainScalar(text)
}

/**
 * Read what follows a scalar.
 *
 * YAML allows whitespace and a comment after a scalar, and nothing else:
 * text there is not YAML the host can read.
 * @param {string} rest - the text after the scalar.
 * @returns {string} why the text is not YAML, when it is not.
 */
function readTrailer(rest) {
  const text = String(rest ?? '')
  const trimmed = text.trim()
  if (trimmed.length === 0) return ''
  if (trimmed.startsWith('#') && /^\s/.test(text)) return ''
  return `the text ${JSON.stringify(trimmed)} follows the value`
}

/**
 * Read the value of one frontmatter field.
 * @param {string} text - the text after the key's colon.
 * @returns {{ value: string, error: string }} the value, or why there is none.
 */
function readFieldValue(text) {
  const raw = String(text ?? '')
  // The space after the colon belongs to the syntax, not to the value: YAML
  // reads the value after it.
  const start = raw.length - raw.trimStart().length
  // A value that is only a comment is empty in YAML (null). Unknown keys that
  // carry one are ignored like any other unknown key.
  if (raw.slice(start).startsWith('#')) return { value: '', error: '' }
  const scalar = readYamlScalar(raw.slice(start))
  if (scalar.error !== '') return { value: '', error: scalar.error }
  const trailer = readTrailer(raw.slice(start + scalar.end))
  if (trailer !== '') return { value: '', error: trailer }
  return { value: scalar.value, error: '' }
}

/**
 * Read one frontmatter line: its key and its value.
 *
 * A key is written plainly or as a quoted YAML scalar, and the host reads
 * both as the property name. A quoted key is read by the same rules as a
 * quoted value, so `"modelInvocable"` is the property `modelInvocable` — the
 * older spelling the host refuses — and not a key nobody can read.
 * @param {string} line - the line as the file wrote it.
 * @returns {{ key: string, value: string, error: string } | null} the field, or null when the line carries no field.
 */
function readFrontmatterField(line) {
  const text = String(line ?? '')
  const first = text[0]
  if (first === '"' || first === "'") {
    const key = readYamlScalar(text)
    if (key.error !== '') return { key: '', value: '', error: `the key could not be read: ${key.error}` }
    const rest = text.slice(key.end)
    const colon = /^[ \t]*:(?=[ \t]|$)/.exec(rest)
    if (colon === null) return { key: key.value, value: '', error: `the key ${JSON.stringify(key.value)} is not followed by a colon and separation` }
    const value = readFieldValue(rest.slice(colon[0].length))
    if (value.error !== '') {
      return { key: key.value, value: '', error: `the value of ${JSON.stringify(key.value)} could not be read: ${value.error}` }
    }
    return { key: key.value, value: value.value, error: '' }
  }
  // Blank lines and comments carry no field. Anything else must be one
  // mapping entry: the colon needs separation, so `name:foo` is not a field.
  if (text.trim().length === 0 || text.trimStart().startsWith('#')) return null
  const field = /^([A-Za-z][\w-]*)[ \t]*:(?=[ \t]|$)(.*)$/.exec(text)
  if (field === null) {
    return { key: '', value: '', error: `the line ${JSON.stringify(text)} is not a mapping entry: a key must be followed by a colon and separation` }
  }
  const value = readFieldValue(field[2])
  if (value.error !== '') {
    return { key: field[1], value: '', error: `the value of ${JSON.stringify(field[1])} could not be read: ${value.error}` }
  }
  return { key: field[1], value: value.value, error: '' }
}

/**
 * Split a skill file into its frontmatter fields and its body.
 *
 * The skill file keeps the standard frontmatter shape, so its name and
 * description live in one place instead of being duplicated in this module.
 *
 * The frontmatter is read by a strict subset of YAML's single-line scalars:
 * a quoted value carries no quotes, its YAML escapes are decoded, a plain
 * value carries the quotes it holds as ordinary characters, a trailing
 * comment is not part of the value, and a quoted key is the property name it
 * spells. A line the host cannot read — an unterminated quote, an escape
 * YAML does not know, text after a closing quote, a reserved or misused plain
 * scalar indicator, a colon without separation — is reported through
 * `invalid`, and the skill that carries it is not loadable. A duplicate key
 * and a value continued on a later line are refused the same way. Block
 * scalars, multi-line values, anchors, aliases and flow collections are
 * valid YAML this reader deliberately does not read; it refuses them instead
 * of reporting part of them.
 * @param {string} raw - the raw file content.
 * @param {string} [fallbackName] - the name used when the file has no frontmatter.
 * @param {string} [fallbackDescription] - the description used when the file has none.
 * @returns {{ name: string, description: string, whenToUse: string | null, frontmatter: Array<{ key: string, value: string }>, content: string, invalid: { field: string, reason: string } | undefined }} the parsed skill, and why it cannot be read when it cannot.
 */
export function parseSkillFile(raw, fallbackName = 'swarm-role', fallbackDescription = DEFAULT_SKILL_DESCRIPTION) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw)
  if (match === null) {
    return { name: fallbackName, description: fallbackDescription, whenToUse: null, frontmatter: [], content: raw, invalid: undefined }
  }
  const fields = {}
  const frontmatter = []
  const seen = new Set()
  let invalid
  const lines = match[1].split(/\r?\n/)
  for (const [index, line] of lines.entries()) {
    const field = readFrontmatterField(line)
    if (field === null) continue
    if (field.error !== '') {
      invalid = { field: field.key, reason: `the frontmatter could not be read as YAML: ${field.error}` }
      break
    }
    // YAML refuses a mapping whose keys repeat. The decoded key is what
    // counts, so a quoted spelling of an earlier key repeats it too.
    if (seen.has(field.key)) {
      invalid = { field: field.key, reason: `the frontmatter could not be read as YAML: duplicate key ${JSON.stringify(field.key)}` }
      break
    }
    // A value that continues on the next line is not a single-line value: the
    // host folds it into one string, and this reader refuses it rather than
    // report the first line of it. Blank lines and comments between the two
    // parts do not end the value.
    let continues = false
    for (const later of lines.slice(index + 1)) {
      const text = later.trim()
      if (text.length === 0 || text.startsWith('#')) continue
      continues = /^[ \t]/.test(later)
      break
    }
    if (continues) {
      invalid = {
        field: field.key,
        reason: `the frontmatter could not be read as YAML: the value of ${JSON.stringify(field.key)} continues on the next line, which this reader does not read`,
      }
      break
    }
    seen.add(field.key)
    fields[field.key.toLowerCase()] = field.value
    // The spelling the file used is kept beside the parsed field: the host
    // reads two boolean keys, and a key it cannot spell drops the whole skill.
    frontmatter.push({ key: field.key, value: field.value })
  }
  return {
    name: fields.name ?? fallbackName,
    // A skill without a description is refused by the host, and that refusal
    // would abort the whole plugin — the prompt section included.
    description: fields.description === undefined || fields.description.length === 0
      ? fallbackDescription
      : fields.description,
    whenToUse: fields.whentouse === undefined || fields.whentouse.length === 0
      ? null
      : fields.whentouse,
    frontmatter,
    content: raw.slice(match[0].length),
    invalid,
  }
}

/**
 * The text of a heading in a comparable shape.
 *
 * The shipped files number their sections, and a caller asks for a section by
 * name; the number is stripped on both sides so "12. Requirement Matching"
 * and "Requirement Matching" are the same section.
 * @param {string} text - the heading text.
 * @returns {string} the comparable heading text.
 */
function normalizeHeading(text) {
  if (typeof text !== 'string') return ''
  return text.replace(HEADING_NUMBER, '').trim().toLowerCase()
}

/**
 * Every heading in a markdown text, with the offset where its line starts.
 *
 * The offsets are what let a section be cut out verbatim, without the file
 * being reassembled from its parts.
 * @param {string} markdown - the markdown text.
 * @returns {{ level: number, title: string, start: number }[]} the headings, in file order.
 */
function findHeadings(markdown) {
  const lines = markdown.split('\n')
  const headings = []
  let offset = 0
  for (const line of lines) {
    const match = HEADING.exec(line)
    if (match !== null) headings.push({ level: match[1].length, title: match[2], start: offset })
    offset += line.length + 1
  }
  return headings
}

/**
 * One heading section, verbatim: the heading line plus its body, up to but
 * not including the next heading of the same or a higher level.
 * @param {string} markdown - the markdown text.
 * @param {string} title - the section to take.
 * @returns {string | null} the section, or null when no heading matches.
 */
export function extractSection(markdown, title) {
  if (typeof markdown !== 'string') return null
  const headings = findHeadings(markdown)
  const wanted = normalizeHeading(title)
  const index = headings.findIndex((heading) => normalizeHeading(heading.title) === wanted)
  if (index === -1) return null
  const heading = headings[index]
  // A subsection does not end its parent; only a heading of the same or a
  // higher level does.
  let end = markdown.length
  for (let next = index + 1; next < headings.length; next += 1) {
    if (headings[next].level <= heading.level) {
      end = headings[next].start
      break
    }
  }
  return markdown.slice(heading.start, end)
}

/**
 * Everything before the heading that matches title, verbatim.
 * @param {string} markdown - the markdown text.
 * @param {string} title - the heading to stop at.
 * @returns {string | null} the text before it, or null when no heading matches.
 */
export function extractUntil(markdown, title) {
  if (typeof markdown !== 'string') return null
  const wanted = normalizeHeading(title)
  const heading = findHeadings(markdown).find((entry) => normalizeHeading(entry.title) === wanted)
  if (heading === undefined) return null
  return markdown.slice(0, heading.start)
}

/** The path of a bundled file, as it appears in a prompt pointer. */
function bundleName(path) {
  return path.replace(/^\.\//, '')
}

/** Resolve a bundled file relative to this module. */
function bundlePath(relativePath) {
  return fileURLToPath(new URL(relativePath, import.meta.url))
}

/** Point at a bundled craft file, or name it as missing. */
function bundlePointer(relativePath) {
  try {
    statSync(new URL(relativePath, import.meta.url))
  } catch {
    return `**the file \`${bundleName(relativePath)}\` is missing from this bundle**`
  }
  return bundlePath(relativePath)
}

/**
 * The Coordinator prompt.
 *
 * The Coordinator gets the whole global execution policy and the whole
 * delegation briefing: it is the session's main agent, so nothing in the
 * bundle is withheld from it.
 * @param {{ overlay: string, brief: string, notice?: string, names?: string[], options?: object }} input - the bundle texts and the rendering options.
 * @returns {string} the Coordinator prompt.
 */
export function composeCoordinatorPrompt(input) {
  const parts = [
    input?.overlay ?? '',
    input?.brief ?? '',
    input?.notice ?? '',
  ].filter((part) => part.length > 0)
  return renderPrompt(parts.join('\n\n'), input?.names, input?.options ?? {})
}

/**
 * The worker prompt.
 *
 * A worker gets the shared execution policy and its own handoff contract.
 * It never receives the Coordinator manual or delegation briefing.
 * @param {{ overlay: string, handoff: string, notice?: string, names?: string[], options?: object }} input - the bundle texts and the rendering options.
 * @returns {string} the worker prompt.
 */
export function composeWorkerPrompt(input) {
  const parts = [
    input?.overlay ?? '',
    input?.handoff ?? '',
    input?.notice ?? '',
  ].filter((part) => part.length > 0)
  return renderPrompt(parts.join('\n\n'), input?.names, input?.options ?? {})
}

/**
 * Resolve the agent a prompt assembly belongs to.
 *
 * The assembly context carries the agent directly, and its scope is the agent
 * itself, so both are accepted.
 * @param {object} context - the prompt assembly context.
 * @returns {{ id: string } | undefined} the agent, when the context names one.
 */
function resolveAgent(context) {
  const candidate = context?.agent ?? context?.scope
  return typeof candidate?.id === 'string' ? candidate : undefined
}

/**
 * Select the prompt for an Agent explicitly declared into a Swarm preset.
 * A delegated child reusing the Coordinator composition is always a worker.
 * @param {object | undefined} agent - the Agent being rendered.
 * @returns {'coordinator' | 'developer' | 'tester' | 'reviewer' | 'worker' | undefined} its prompt role.
 */
export function promptRoleForAgent(agent) {
  const declared = claimedAgentRole(agent)
  if (!SWARM_ROLES.includes(declared)) return undefined
  if (declared === 'coordinator' && agent?.session?.header?.origin === 'subagent') return 'worker'
  return declared
}

/**
 * The host's tool registry, when this host has one.
 * @param {object} ctx - the plugin context.
 * @returns {object | undefined} the tool service.
 */
function toolService(ctx) {
  try {
    if (ctx.tools !== undefined) return ctx.tools
  } catch {
    // A missing service accessor throws in some hosts; fall through to get().
  }
  try {
    if (typeof ctx.get === 'function') return ctx.get('tools')
  } catch {
    return undefined
  }
  return undefined
}

/**
 * The tool names a registry offers in one scope.
 *
 * A host that lists the registrations it holds answers with the definitions
 * themselves; an older host answers with the schemas it renders.
 * @param {object} registry - the host's tool registry.
 * @param {object | undefined} scope - the viewing scope, when there is one.
 * @returns {string[]} the visible tool names.
 */
function visibleToolNames(registry, scope) {
  if (typeof registry.getAll === 'function') {
    const definitions = scope === undefined ? registry.getAll() : registry.getAll(scope)
    return definitions.map((definition) => definition.name)
  }
  const schemas = scope === undefined ? registry.schemas() : registry.schemas(scope)
  return schemas.map((schema) => schema.name)
}

/**
 * The names of the tools this agent can call, probed from the live registry.
 *
 * The scoped view is preferred, because a host may register a tool for one
 * agent only; the global view is the fallback when no scope resolves.
 * @param {object} ctx - the plugin context.
 * @param {object} context - the prompt assembly context.
 * @returns {string[] | undefined} the visible tool names.
 */
function probeToolNames(ctx, context) {
  const tools = toolService(ctx)
  if (tools === undefined) return undefined
  const agent = resolveAgent(context)
  const live = agent === undefined ? undefined : ctx.agents.get(agent.id)
  const scope = live ?? agent
  const key = scope === undefined ? 'global' : String(scope.id ?? 'scope')
  const cached = capabilityCache.get(key)
  const now = Date.now()
  if (cached !== undefined && now - cached.at < CAPABILITY_TTL_MS) return cached.names
  let names
  try {
    names = visibleToolNames(tools, scope)
  } catch {
    names = undefined
  }
  if (names === undefined || names.length === 0) {
    try {
      names = visibleToolNames(tools, undefined)
    } catch {
      return undefined
    }
  }
  // An empty registry is not a working registry: it means the probe found
  // nothing, and treating that as "no tool is present" would drop every gated
  // bullet and report a tool count of zero.
  if (names.length === 0) return undefined
  capabilityCache.set(key, { at: now, names })
  return names
}

/**
 * The live capability block: what this session can actually call.
 *
 * Exported so the suite can drive it with a fake registry: what the block
 * claims is a claim about the registry, so the check drives the block itself
 * instead of reading a rendering of it.
 * @param {string[] | undefined} names - the visible tool names.
 * @param {object} options - rendering options.
 * @param {boolean} options.command - whether the `/swarm` command is registered.
 * @param {string[]} options.referenced - tools named by a prompt marker.
 * @returns {string} the block.
 */
export function capabilityBlock(names, options = {}) {
  if (names === undefined) {
    return [
      '## Host capabilities — not probed',
      '',
      'The tool registry listed no tools for this agent while this prompt was assembled, so the swarm surfaces could not be probed. Nothing was filtered out: every bullet is kept, and a surface named in one of them may still be absent. Verify a surface before you plan around it.',
    ].join('\n')
  }
  const present = (tool) => names.includes(tool)
  const lines = []
  for (const { group, items } of CAPABILITY_GROUPS) {
    const available = items.filter((item) => present(item.tool)).map((item) => item.text)
    if (available.length > 0) lines.push(`- **${group}:** ${available.join(' · ')}`)
  }
  const absent = CAPABILITY_GROUPS
    .flatMap(({ items }) => items)
    .filter((item) => !present(item.tool))
    .map((item) => item.tool)
  // A tool named by a marker but missing from the registry is a silent drop
  // unless it is named here — a typo in a marker must not look like a
  // deliberate omission.
  for (const tool of options.referenced ?? []) {
    if (!present(tool) && !absent.includes(tool)) absent.push(tool)
  }
  // The absent line is only worth printing when something is actually missing;
  // a host that offers every probed surface gets the plain list.
  if (absent.length > 0) {
    lines.push(`- **Absent in this session:** ${absent.map((tool) => `\`${tool}\``).join(' · ')} — not in this agent's registry; do not plan around these.`)
  }
  if (options.command === true) {
    lines.push('- **`/swarm`** — print this block on demand, without spending a model turn')
  }
  lines.push(`- **Tools this agent's registry lists:** ${names.length} — the registry's view of this scope; a listed tool can still be refused by the host's policy`)
  return [
    '## Host capabilities — probed live',
    '',
    "Probed from this host's tool registry while this prompt was assembled. This list is the ground truth for this session: a surface that is listed is registered for this agent now, and a surface that is absent must not be planned around.",
    '',
    ...lines,
  ].join('\n')
}

/**
 * Bring a requirement marker that spans several lines onto one line.
 *
 * The gate works line by line, so a marker broken across lines would leave its
 * tail behind as if it were prose. Collapsing the marker's whitespace keeps
 * its tool list parseable — the ',' and '|' separators survive — and keeps the
 * fragment out of the rendered prompt. A marker whose tool list cannot be read
 * as tool names is then treated as unsatisfied, which drops its bullet.
 * @param {string} text - the bundled markdown.
 * @returns {string} the markdown with every marker on a single line.
 */
function collapseMarkers(text) {
  return text.replace(/<!--\s*swarm:requires[\s\S]*?--\s*>/gi, (marker) => marker.replace(/\s+/g, ' '))
}

/**
 * The tool names a prompt's markers refer to.
 * @param {string} raw - the bundled markdown.
 * @returns {string[]} the referenced tool names, in the order they appear.
 */
function referencedTools(raw) {
  const tools = []
  for (const marker of collapseMarkers(raw).matchAll(REQUIRE_MARKER)) {
    for (const group of marker[1].split(',')) {
      for (const tool of group.split('|')) {
        const name = tool.trim()
        // A name with whitespace inside it is not a tool name; it is a
        // hand-edited marker, and the absent list must not carry it.
        if (name.length === 0 || /\s/.test(name) || tools.includes(name)) continue
        tools.push(name)
      }
    }
  }
  return tools
}

/**
 * Whether one prompt line survives capability gating.
 *
 * A line may carry several `swarm:requires` markers, and every one of them has
 * to be satisfied. Within a marker, ',' separates tools that are ALL required
 * and '|' separates alternatives of which ONE is enough.
 *
 * A marker that cannot be parsed — a hand-edited one, a half-written one — is
 * treated as unsatisfied. A bullet whose requirement is unreadable is not a
 * bullet this host can vouch for.
 * @param {string} line - the markdown line.
 * @param {string[]} names - the visible tool names.
 * @returns {boolean} true when the line may stay.
 */
function isLineSatisfied(line, names) {
  const parsed = [...line.matchAll(REQUIRE_MARKER)]
  // Every marker-shaped occurrence has to be one this code understands.
  if ([...line.matchAll(REQUIRE_MARKER_LOOSE)].length > parsed.length) return false
  for (const marker of parsed) {
    const groups = marker[1]
      .split(',')
      .map((group) => group.split('|').map((tool) => tool.trim()).filter((tool) => tool.length > 0))
      .filter((group) => group.length > 0)
    // A marker without a tool list requires nothing.
    if (groups.length === 0) continue
    if (!groups.every((group) => group.some((tool) => names.includes(tool)))) return false
  }
  return true
}

/**
 * Render one bundled prompt for one agent.
 *
 * A bullet whose marker names a missing tool is dropped, so the prompt never
 * describes a surface this host does not offer, and the live capability block
 * replaces the marker line.
 * @param {string} raw - the bundled markdown.
 * @param {string[] | undefined} names - the visible tool names.
 * @param {object} options - rendering options.
 * @returns {string} the rendered prompt.
 */
export function renderPrompt(raw, names, options = {}) {
  // An empty registry is not a working registry: it means the probe found
  // nothing, so nothing can be gated on it and nothing may be reported absent.
  const probed = names === undefined || names.length === 0 ? undefined : names
  let text = raw
  if (probed !== undefined) {
    const kept = []
    for (const line of collapseMarkers(text).split('\n')) {
      if (!isLineSatisfied(line, probed)) continue
      kept.push(line)
    }
    text = kept.join('\n')
  }
  text = text.replace(REQUIRE_MARKER_STRIP, '')
  // The referenced set is every tool the shipped text names — this file and
  // the other prompt of the same bundle — so a lane is told about a surface
  // it cannot call even when the mention sits in the other prompt.
  const referenced = [...new Set([
    ...referencedTools(raw),
    ...(Array.isArray(options.referenced) ? options.referenced : []),
  ])]
  const block = capabilityBlock(probed, { ...options, referenced })
  if (text.includes(CAPABILITY_MARKER)) {
    text = text.replace(CAPABILITY_MARKER, () => block)
  } else {
    text = `${text.trimEnd()}\n\n${block}\n`
  }
  return text
}

/**
 * The names of the host-backed tools this plugin contributes.
 *
 * They are the swarm's own way into the host's primitives: the retained Git
 * worktree, the shared board, the child lanes, the language server and the
 * review queue. Every one of them asks a host service for the answer, so the
 * host keeps the behaviour and the plugin only makes it reachable from a lane.
 */
export const SWARM_TOOL_NAMES = ['swarm_worktree', 'swarm_task', 'swarm_graph', 'swarm_child', 'swarm_lsp', 'swarm_review', 'swarm_skills']

/**
 * The host service behind each swarm tool.
 *
 * A tool is registered only when the host has that service, so the prompt
 * never advertises a primitive that this host can only fail at.
 *
 * The graph and the review queue are the exceptions. Both derive themselves
 * from the workspace's own artefacts — the requirement blocks, the lane
 * reports, the decisions — and read the board only as a bonus, so they are
 * gated on the tool registry itself. Gating them on the board service would
 * have taken the whole capability away from a host that has no teams service,
 * and the board's absence is something a tool can report rather than
 * something it can be prevented from.
 * @type {Record<string, string>}
 */
export const SWARM_TOOL_SERVICES = {
  swarm_worktree: 'worktrees',
  swarm_task: 'agentTeams',
  swarm_child: 'subagents',
  swarm_graph: 'tools',
  swarm_lsp: 'lsp',
  swarm_review: 'tools',
  swarm_skills: 'tools',
}

/**
 * The plugin's own skills, keyed by name, as the host was given them.
 *
 * The skill catalog tool reports this map, so the tool cannot drift from the
 * catalog: the entries here are the entries `ctx.skills.register` was called
 * with, and a skill the host refused is marked as not registered.
 * @type {Map<string, object>}
 */
const pluginSkillCatalog = new Map()

/**
 * One host service, when this host has it.
 *
 * The plugin declares only the services it cannot work without, so every
 * other service is fetched defensively: a host without the worktrees service
 * still loads the plugin, still ships the prompt, and reports the missing
 * service when a lane calls the tool.
 * @param {object} ctx - the plugin context.
 * @param {string} key - the service key.
 * @returns {object | undefined} the service, when the host has one.
 */
function optionalService(ctx, key) {
  try {
    if (ctx[key] !== undefined) return ctx[key]
  } catch {
    // A missing service accessor throws in some hosts; fall through to get().
  }
  try {
    if (typeof ctx.get === 'function') return ctx.get(key)
  } catch {
    return undefined
  }
  return undefined
}

/**
 * Run a registration as soon as the host exposes the services it needs — and not before.
 *
 * The services behind the swarm primitives live in their own plugins, and a
 * plugin applied while the host is still booting can find them absent for a
 * moment. Sampling availability once would drop the primitive for the rest of
 * the session, so the registration is bound to the services instead: a child
 * fiber that the host starts as soon as they all resolve, and that never
 * starts on a host that does not provide them.
 *
 * The host's tool registry is one of the services a primitive waits for, and it
 * is waited for rather than sampled. A service is read strictly: one whose
 * provider is still loading reads as absent. A cold boot that sampled the
 * registry once would therefore read it as absent, skip the whole
 * registration, and drop every primitive for the session without a word. A
 * fiber that waits for the registry registers when the registry is really
 * there.
 *
 * A host without ctx.inject keeps the older behaviour: register now when the
 * services are already there, and do nothing when they are not.
 * @param {object} ctx - the plugin context.
 * @param {string|string[]} services - the service keys to wait for.
 * @param {string} name - the name the waiting fiber carries in the host's log.
 * @param {Function} register - the registration; it is called with the context
 * that holds the services, and returns a disposer or undefined.
 * @returns {void}
 */
function registerWhenAvailable(ctx, services, name, register) {
  const wanted = Array.isArray(services) ? services : [services]
  let inject
  try {
    inject = typeof ctx.inject === 'function' ? ctx.inject : undefined
  } catch {
    inject = undefined
  }
  if (inject !== undefined) {
    const fiber = Object.defineProperty(function swarmWaitingFiber(childCtx) {
      childCtx.effect(() => register(childCtx))
    }, 'name', { value: name, configurable: true })
    inject.call(ctx, wanted, fiber)
    return
  }
  if (!wanted.every((service) => optionalService(ctx, service) !== undefined)) return
  ctx.effect(() => register(ctx))
}

/**
 * Report a primitive the host refused to register.
 *
 * The console is the one channel every host has. A refusal nobody can see is
 * a refusal that is swallowed: the primitive is missing from the session and
 * nothing says why. The refusal is reported, never hidden, and the primitive
 * it belongs to stays unregistered — a half-registered tool is worse than an
 * absent one.
 * @param {string} name - the name of the primitive.
 * @param {any} error - what the host threw.
 * @returns {void}
 */
function reportRefusedRegistration(name, error) {
  const reason = error instanceof Error ? error.message : String(error)
  console.warn(`swarm: the host refused to register the tool "${name}": ${reason}`)
}

/**
 * Report a language server provider the host refused.
 *
 * The console is the one channel every host has. A refusal nobody can see is
 * a refusal that is swallowed: the provider is missing from the seam, every
 * question about those files comes back as "no provider handles this path",
 * and nothing says why. The refusal is reported, never hidden.
 * @param {any} error - what the host threw, or what the module load failed with.
 * @returns {void}
 */
function reportRefusedProvider(error) {
  const reason = error instanceof Error ? error.message : String(error)
  console.warn(`swarm: the host refused to register the compiler-backed language server provider: ${reason}`)
}

/**
 * Report a skill the host refused to register.
 *
 * The console is the one channel every host has. A refusal nobody can see is
 * a refusal that is swallowed: the skill is missing from the catalog and
 * nothing says why. The refusal is reported, never hidden, and the skill it
 * belongs to stays unregistered — a half-registered skill is worse than an
 * absent one.
 * @param {string} name - the name of the skill.
 * @param {any} error - what the host threw.
 * @returns {void}
 */
function reportRefusedSkill(name, error) {
  const reason = error instanceof Error ? error.message : String(error)
  console.warn(`swarm: the host refused to register the skill "${name}": ${reason}`)
}

/**
 * Report a skill the plugin did not register because its own frontmatter
 * carries an invocation key the host cannot read.
 *
 * The host drops such a skill whole, so registering it would put a skill in
 * the catalog that the host refuses to load. The skill stays unregistered and
 * the reason is reported, because a skill that is missing from the catalog
 * and missing from the report is a skill that is simply gone.
 * @param {string} name - the name of the skill.
 * @param {string} reason - why the skill was not registered.
 * @returns {void}
 */
function reportUnreadableSkill(name, reason) {
  console.warn(`swarm: the skill "${name}" was not registered: ${reason}`)
}

/**
 * Report a command the host refused to register.
 *
 * The console is the one channel every host has. A refusal nobody can see is
 * a refusal that is swallowed: the command is missing from the session and
 * nothing says why. The refusal is reported, never hidden, and the command it
 * belongs to stays unregistered — a half-registered command is worse than an
 * absent one.
 * @param {string} name - the name of the command.
 * @param {any} error - what the host threw.
 * @returns {void}
 */
function reportRefusedCommand(name, error) {
  const reason = error instanceof Error ? error.message : String(error)
  console.warn(`swarm: the host refused to register the command "${name}": ${reason}`)
}

/**
 * Report a skill catalog that could not be synchronized.
 *
 * The refusal of one skill is reported by reportRefusedSkill; this is the
 * report for a synchronization that failed as a whole. Both go to the
 * console, because the console is the one channel every host has, and a
 * failure nobody can see is a failure that is swallowed.
 * @param {any} error - what failed.
 * @returns {void}
 */
function reportFailedSkillSync(error) {
  const reason = error instanceof Error ? error.message : String(error)
  console.warn(`swarm: the skills could not be synchronized: ${reason}`)
}

/**
 * Report a craft injection that could not be delivered.
 *
 * The turn goes on without the guidance, so the failure has to be visible: a
 * guidance nobody hears about is a guidance nobody gets.
 * @param {any} error - what failed.
 * @returns {void}
 */
function reportFailedCraftInjection(error) {
  const reason = error instanceof Error ? error.message : String(error)
  console.warn(`swarm: the craft guidance could not be delivered: ${reason}`)
}

/**
 * A text content block, the host's plain result form.
 * @param {string} text - the text.
 * @returns {{ type: string, text: string }} the block.
 */
function textBlock(text) {
  return { type: 'text', text }
}

/**
 * The agent a tool call belongs to.
 * @param {object} exec - the tool run context.
 * @returns {object | undefined} the agent, when the call names one.
 */
function callingAgent(exec) {
  const agent = exec?.agent
  return typeof agent?.id === 'string' ? agent : undefined
}

/** Include the Teams switch only in the exact live root's tool view. */
function includeTeamsSwitch(ctx) {
  const { tools, agentTeams, subagents } = ctx
  if (typeof tools.include !== 'function' || typeof agentTeams.setEnabled !== 'function'
    || typeof agentTeams.isEnabled !== 'function' || typeof subagents.rootOf !== 'function') return undefined

  const isLiveRoot = (agent) => {
    if (typeof agent?.id !== 'string') return false
    try {
      return subagents.rootOf(agent) === agent
    } catch {
      return false
    }
  }
  const tool = {
    name: 'enable_agent_teams',
    host: 'independent',
    description: 'Enable Agent Teams for this root session only. A fresh Swarm Coordinator session does this automatically before its first step. Call this on an existing or resumed Swarm session when the shared board is off and multiple agents need claims, ordering, or handoff. Ordinary delegation does not need it. Wait for success and use the board on the next model step.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    output: { schema: { type: 'string' }, render: (_args, value) => [textBlock(value)] },
    async execute(_args, exec) {
      const agent = callingAgent(exec)
      if (!isLiveRoot(agent)) throw new Error('Only the live root Agent can enable its own Teams session.')
      try {
        // Do not skip an already-enabled selection: the host can retry its flush without a duplicate event.
        await agentTeams.setEnabled(agent, true, exec.signal)
      } catch (error) {
        if (exec.signal?.aborted || !isLiveRoot(agent) || !agentTeams.isEnabled(agent)) throw error
        throw new Error('Agent Teams is enabled in this session, but persistence was not confirmed. Retry this tool to save the selection.', { cause: error })
      }
      if (!agentTeams.isEnabled(agent)) throw new Error('Agent Teams is not enabled now. Check the session setting before using the board.')
      return 'Agent Teams is enabled for this session tree. Use the shared task board on the next model step.'
    },
  }
  // A root-level registration would be inherited by descendants. Resolve the
  // included definition from the viewing Agent instead, including after reload.
  try {
    return tools.include({
      get: (name, scope) => name === tool.name && isLiveRoot(scope) ? tool : undefined,
      getAll: (scope) => isLiveRoot(scope) ? [tool] : [],
    })
  } catch (error) {
    reportRefusedRegistration(tool.name, error)
    return undefined
  }
}

/**
 * A text field of the host's view, or an empty string when the host leaves it
 * empty.
 *
 * A tool result may not carry an undefined value. The host rejects a result
 * that is not lossless JSON, and it rejects the WHOLE result over one field.
 * The host does not fill every field of every task — a task nobody owns has no
 * ownerName — so every projected field is read through here.
 * @param {unknown} value - the raw field.
 * @returns {string} the field as a string, never undefined.
 */
function textOrEmpty(value) {
  return typeof value === 'string' ? value : ''
}

/**
 * The role a membership carries, or an empty string when the host names none.
 * @param {object | undefined} membership - the host's membership.
 * @returns {string} the role, never undefined.
 */
function membershipRole(membership) {
  return typeof membership?.role === 'string' ? membership.role : ''
}

/**
 * Project one board task into the compact shape a lane reads.
 *
 * Every field is projected to the type the output schema declares, so a task
 * the host describes thinly — an unowned one carries no ownerName — can never
 * make the tool result a value the host refuses.
 *
 * The owner's name is published under both names. The host calls the field
 * `ownerName`, and the host's own board tools publish it under that name; a
 * short `owner` is published beside it so the compact projection keeps the
 * name it always had. A lane that reads the board with one surface and writes
 * it with the other must not have to translate the field to stay right.
 * @param {object} task - the host's task view.
 * @returns {object} the compact task.
 */
function projectTask(task) {
  return {
    id: textOrEmpty(task.id),
    revision: Number.isInteger(task.revision) ? task.revision : 0,
    subject: textOrEmpty(task.subject),
    status: textOrEmpty(task.status),
    owner: textOrEmpty(task.ownerName),
    ownerName: textOrEmpty(task.ownerName),
    ready: task.ready === true,
    blockedBy: Array.isArray(task.blockedBy) ? task.blockedBy : [],
    writeScopes: Array.isArray(task.writeScopes) ? task.writeScopes : [],
    writeScopeWarnings: Array.isArray(task.writeScopeWarnings) ? task.writeScopeWarnings : [],
    description: textOrEmpty(task.description),
  }
}

/**
 * Build every host-backed swarm tool, whatever the host currently offers.
 *
 * Each tool is a pass-through to one host service and never keeps state of its
 * own: the worktree comes from the host's worktrees service, the board from
 * the agent teams service, and the child lanes from the subagents service. The
 * calling agent is the authority for all three, so a lane acts on its own
 * behalf and never on somebody else's.
 *
 * Availability is not decided here. The caller binds each definition to the
 * service behind it, so a service the host provides later still yields its
 * tool (see registerWhenAvailable).
 * @param {object} ctx - the plugin context.
 * @returns {object[]} the tool definitions, ready for the tool registry.
 */
export function buildSwarmToolDefinitions(ctx) {
  /**
   * The host's worktrees service.
   * @returns {object} the service.
   */
  const requireWorktrees = () => {
    const service = optionalService(ctx, 'worktrees')
    if (service === undefined) {
      throw new Error('This host has no worktrees service, so no retained worktree can be created. Fall back to a plain directory or a branch in the current checkout.')
    }
    return service
  }

  /**
   * The host's agent teams service.
   * @returns {object} the service.
   */
  const requireTeams = () => {
    const service = optionalService(ctx, 'agentTeams')
    if (service === undefined) {
      throw new Error('This host has no agent teams service, so the shared board does not exist in this session.')
    }
    return service
  }

  /**
   * The host's subagents service.
   * @returns {object} the service.
   */
  const requireSubagents = () => {
    const service = optionalService(ctx, 'subagents')
    if (service === undefined) {
      throw new Error('This host has no subagents service, so this session has no child lanes to list, steer or stop.')
    }
    return service
  }

  /**
   * The child lanes of a session, from the host's subagent catalog.
   *
   * A host that lists a session's descendants answers with the whole subtree,
   * and the direct children are the rows one edge away from the session. A
   * host that lists the children directly answers with those rows.
   * @param {object} subagents - the host's subagents service.
   * @param {object} agent - the calling agent.
   * @param {AbortSignal} [signal] - cancellation.
   * @returns {Promise<object[]>} the direct child rows.
   */
  const listChildLanes = async (subagents, agent, signal) => {
    if (typeof subagents.listDescendants !== 'function') {
      return await subagents.listChildren(agent.id, signal)
    }
    const rows = await subagents.listDescendants(agent.id, signal)
    return rows.filter((row) => row?.kind === 'child' && (row.depth ?? 1) === 1)
  }

  /**
   * One child lane, in the shape the tool result declares.
   *
   * Every field the host reports is carried through, and a field the host
   * does not report is absent rather than empty: the result must not claim a
   * lane is idle when the host never said so.
   * @param {object} child - the host's row for one child.
   * @returns {object} the projected lane.
   */
  const projectChildLane = (child) => {
    const lane = {
      id: textOrEmpty(child.id),
      mode: textOrEmpty(child.mode),
      label: child.label ?? null,
    }
    if (typeof child.activity === 'string') lane.activity = child.activity
    if (typeof child.createdAt === 'number') lane.createdAt = child.createdAt
    return lane
  }

  /**
   * The graph module, loaded on demand.
   *
   * The module lives in the package (tools/task-graph/), not in the workspace,
   * because a workspace directory can be deleted with one command while a
   * shipped plugin cannot. It is imported lazily so a broken or missing module
   * costs the caller one clear message instead of the whole plugin failing to
   * load — the board, the worktrees and the child lanes keep working.
   * @returns {Promise<object>} the module.
   */
  let graphModule = null
  const loadTaskGraph = async () => {
    if (graphModule !== null) return graphModule
    try {
      graphModule = await import('./tools/task-graph/index.mjs')
    } catch (error) {
      throw new Error(`swarm_graph could not load the graph module: ${error?.message ?? String(error)}`)
    }
    return graphModule
  }

  /**
   * The skill catalog module, loaded on demand.
   *
   * The module lives in the package (tools/skills/), not in the workspace, for
   * the same reason the graph module does: a workspace directory can be
   * deleted with one command while a shipped plugin cannot. The import is
   * lazy, so a missing module costs the caller one clear message instead of
   * the whole plugin failing to load.
   * @returns {Promise<object>} the module.
   */
  let skillsModule = null
  const loadSkills = async () => {
    if (skillsModule !== null) return skillsModule
    try {
      skillsModule = await import('./tools/skills/index.mjs')
    } catch (error) {
      throw new Error(`swarm_skills could not load the skill catalog module: ${error?.message ?? String(error)}`)
    }
    return skillsModule
  }

  /**
   * The review queue module, loaded on demand.
   *
   * The queue lives in the package (tools/review/), not in the workspace, for
   * the same reason the graph module does: a workspace directory can be
   * deleted with one command while a shipped plugin cannot. The import is
   * lazy, so a missing module costs the caller one clear message instead of
   * the whole plugin failing to load.
   * @returns {Promise<object>} the module.
   */
  let reviewModule = null
  const loadReview = async () => {
    if (reviewModule !== null) return reviewModule
    try {
      reviewModule = await import('./tools/review/index.mjs')
    } catch (error) {
      throw new Error(`swarm_review could not load the review module: ${error?.message ?? String(error)}`)
    }
    return reviewModule
  }

  /**
   * The role the team root gives a member: it leads the team, or it is a
   * teammate of the root that leads it.
   * @param {object} agent - the calling agent.
   * @returns {string} the role, never undefined.
   */
  const teamRoleOf = (agent) => {
    const subagents = optionalService(ctx, 'subagents')
    if (subagents === undefined || typeof subagents.rootOf !== 'function') return ''
    try {
      return subagents.rootOf(agent) === agent ? 'lead' : 'teammate'
    } catch {
      return ''
    }
  }

  /**
   * The team this session belongs to, when it belongs to one.
   *
   * A host that keeps a membership per agent names it here. A host that
   * carries Team as a selection on the tree root answers instead: a caller
   * whose tree has Team on belongs to that team, and the role is the one the
   * tree root gives it — the root leads it, a member is a teammate of it.
   * @param {object} agent - the calling agent.
   * @returns {object | undefined} the membership.
   */
  const membershipOf = (agent) => {
    const teams = requireTeams()
    try {
      if (typeof teams.tryMembership === 'function') return teams.tryMembership(agent)
      if (teams.isEnabled(agent) !== true) return undefined
      return { role: teamRoleOf(agent) }
    } catch (error) {
      // A session without a live root has no team; every other failure is
      // the host's own and is reported rather than read as an absence.
      if (error?.code === 'UNAUTHORIZED') return undefined
      throw error
    }
  }

  /**
   * The agent that created an agent, when the host still knows it.
   *
   * The host records the creator in the child's Session header, so the lineage
   * is walked through that field: the creator is the live agent that owns
   * that Session id. A creator that is no longer live ends the walk.
   * @param {object} agent - the agent whose creator is looked for.
   * @returns {object | undefined} the creator, when one is live.
   */
  const ownerOf = (agent) => {
    const creatorId = agent?.session?.header?.parentSession
    if (typeof creatorId !== 'string' || creatorId.length === 0) return undefined
    try {
      const creator = ctx.agents.get(creatorId)
      return creator === undefined || creator === null ? undefined : creator
    } catch {
      return undefined
    }
  }

  /**
   * The board authority for a read.
   *
   * A team member reads the board as itself. A session outside the team — a
   * delegated worker with no team membership — reads it through its own
   * lineage: the nearest ancestor the team service itself recognises as a
   * member. It only reads: the board belongs to the team, and a worker that
   * is not in the team must not move it.
   * @param {object} agent - the calling agent.
   * @param {object | undefined} parent - the agent that spawned the caller.
   * @returns {{ authority: object, relayed: boolean, role: string }} the authority, whether it was relayed, and the role.
   */
  const boardAuthority = (agent, parent) => {
    const membership = membershipOf(agent)
    if (membership !== undefined) return { authority: agent, relayed: false, role: membershipRole(membership) }
    // An arbitrary root would read ANOTHER team's board and act with a
    // credential the service never granted it, which is the privilege
    // escalation path an audit must never open. So the lineage is walked,
    // and when it carries no member the read is refused, not guessed.
    const chain = []
    const seen = new Set()
    const push = (candidate) => {
      if (candidate?.id === undefined || seen.has(candidate.id)) return
      seen.add(candidate.id)
      chain.push(candidate)
    }
    // The walk starts at the CALLER, not at the parent the tool context
    // names: the host does not always fill that field in — a delegated
    // worker that called the tool with no parent in its context would
    // otherwise walk an empty chain and refuse a read it is entitled to.
    // The caller's own owner is the first ancestor either way.
    let current = agent
    while (current !== undefined) {
      push(current)
      const owner = ownerOf(current)
      if (owner === undefined || owner.id === current.id) break
      current = owner
    }
    if (parent !== undefined) push(parent)
    for (const candidate of chain) {
      const candidateMembership = membershipOf(candidate)
      if (candidateMembership !== undefined) {
        return { authority: candidate, relayed: true, role: membershipRole(candidateMembership) }
      }
    }
    throw new Error('This session is not a team member, and no ancestor of it is recognised as one, so the board cannot be read from here. Ask the Coordinator for the task text.')
  }

  const definitions = [
    {
      name: 'swarm_worktree',
      description:
        "Create this host's own retained Git worktree for a lane: a fresh branch and a clean checkout at a pinned revision, while the source checkout keeps its uncommitted files. Use it to give a lane its own files instead of editing a shared tree. The host publishes the new checkout as the calling session's working directory, so the relative paths you resolve after this call point at that checkout.",
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Branch and checkout name. It must not exist yet.' },
          from: { type: 'string', description: 'The local revision to pin the checkout at. Defaults to the current HEAD.' },
        },
        additionalProperties: false,
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            path: { type: 'string' },
            branch: { type: 'string' },
            baseCommit: { type: 'string' },
            repositoryRoot: { type: 'string' },
          },
          required: ['path', 'branch', 'baseCommit', 'repositoryRoot'],
          additionalProperties: false,
        },
        render: (args, value) => [textBlock(
          `Worktree ready\n  path: ${value.path}\n  branch: ${value.branch}\n  base: ${value.baseCommit}\n  repository: ${value.repositoryRoot}\nyour working directory is now ${value.path}`,
        )],
      },
      execute: async (args, exec) => {
        const worktrees = requireWorktrees()
        const agent = callingAgent(exec)
        if (agent === undefined) throw new Error('This call carries no agent, so the worktree cannot be attributed to a lane.')
        const request = {}
        if (typeof args?.name === 'string' && args.name.length > 0) request.name = args.name
        if (typeof args?.from === 'string' && args.from.length > 0) request.from = args.from
        let created
        try {
          created = await worktrees.create(agent, request, exec.signal)
        } catch (error) {
          throw new Error(`swarm_worktree could not create the worktree: ${error?.message ?? String(error)}`)
        }
        // The output schema declares the four fields as required strings, and a
        // tool result may not carry an undefined value. A checkout the host
        // gave no path for is no checkout at all, so it is reported as the
        // failure it is instead of as an empty success.
        if (typeof created?.path !== 'string' || created.path.length === 0) {
          throw new Error('swarm_worktree could not create the worktree: the host returned no path for the new checkout.')
        }
        return {
          path: textOrEmpty(created.path),
          branch: textOrEmpty(created.branch),
          baseCommit: textOrEmpty(created.baseCommit),
          repositoryRoot: textOrEmpty(created.repositoryRoot),
        }
      },
    },
    {
      name: 'swarm_task',
      description:
        "Read and update the shared task board of this session's team. A team member reads and updates it as itself; a session outside the team reads it read-only through the team root, because the board belongs to the team. Use it to check that your assignment and the board entry agree, to claim and complete the work you were given, and to record which tasks have to finish before another one can start.",
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['list', 'get', 'claim', 'complete', 'release', 'set_dependencies'],
            description:
              'list every task, get one task, move one task through the board, or set the tasks that have to finish before this one can be claimed.',
          },
          task_id: { type: 'string', description: 'The task to get or to move. Required for every action except list.' },
          expected_revision: {
            type: 'integer',
            description: 'The revision the task had when you read it. The board refuses a move whose revision moved under you.',
          },
          blocked_by: {
            type: 'array',
            items: { type: 'string' },
            description:
              'The ids of the tasks that have to finish before this one can be claimed. Only the "set_dependencies" action reads it. The board replaces the whole list, so an empty list clears every blocker, and it refuses a task that blocks itself, a blocker that does not exist, and a cycle.',
          },
          status: {
            type: 'string',
            enum: ['pending', 'in_progress', 'completed'],
            description: 'Only the "list" action reads it: keep the tasks with this status.',
          },
          owner: {
            type: 'string',
            description:
              'Only the "list" action reads it: keep the tasks this member owns, or — with the word "unowned" — the tasks nobody owns.',
          },
          ready: {
            type: 'boolean',
            description:
              'Only the "list" action reads it: keep the tasks that are ready (every blocker completed) or the ones that are not.',
          },
          cursor: {
            type: 'integer',
            description: 'Only the "list" action reads it: the zero-based offset into the filtered list. Defaults to 0.',
          },
          limit: {
            type: 'integer',
            description: 'Only the "list" action reads it: how many rows to return, 1 through 100. Defaults to 50.',
          },
        },
        required: ['action'],
        additionalProperties: false,
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            relayed: { type: 'boolean' },
            actor: { type: 'string' },
            authority: { type: 'string' },
            authorityRole: { type: 'string' },
            task: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                revision: { type: 'integer' },
                subject: { type: 'string' },
                status: { type: 'string' },
                owner: { type: 'string' },
                ownerName: { type: 'string' },
                ready: { type: 'boolean' },
                blockedBy: { type: 'array' },
                writeScopes: { type: 'array' },
                writeScopeWarnings: { type: 'array' },
                description: { type: 'string' },
              },
              additionalProperties: false,
            },
            tasks: { type: 'array' },
            nextCursor: { type: 'integer' },
          },
          additionalProperties: false,
        },
        render: (args, value) => {
          const actor = value.actor ? `\nacting session: ${value.actor}` : ''
          const authority = value.relayed && value.authority
            ? `\nacted as ${value.authority}${value.authorityRole ? ` (role: ${value.authorityRole})` : ''} on behalf of ${value.actor} — a read-only relay, because the board belongs to the team`
            : ''
          if (Array.isArray(value.tasks)) {
            const rows = value.tasks.map((task) => `  ${task.id} [${task.status}] rev ${task.revision} ${task.owner ? `owner ${task.owner}` : 'unowned'} — ${task.subject}`)
            const note = value.relayed ? 'Read-only relay: this session is not a team member, so the board was read through an ancestor the team service recognises and cannot be changed from here.' : ''
            const more = Number.isInteger(value.nextCursor) ? `\n  more tasks: nextCursor=${value.nextCursor}` : ''
            return [textBlock(`${value.tasks.length} task(s) on the board\n${rows.join('\n')}${more}${note ? `\n${note}` : ''}${actor}${authority}`)]
          }
          const task = value.task
          const warnings = Array.isArray(task.writeScopeWarnings) && task.writeScopeWarnings.length > 0
            ? `\n  write scope warnings: ${task.writeScopeWarnings.join(', ')}`
            : ''
          return [textBlock(`Task ${task.id} [${task.status}] rev ${task.revision}\n  subject: ${task.subject}\n  owner: ${task.owner || 'unowned'}\n  ready: ${task.ready}\n  blocked by: ${task.blockedBy.length > 0 ? task.blockedBy.join(', ') : 'nothing'}\n  write scopes: ${task.writeScopes.length > 0 ? task.writeScopes.join(', ') : 'none'}${warnings}\n  ${task.description}${actor}${authority}`)]
        },
      },
      execute: async (args, exec) => {
        const teams = requireTeams()
        const agent = callingAgent(exec)
        if (agent === undefined) throw new Error('This call carries no agent, so the board cannot be read.')
        const action = args?.action
        if (action === 'delete') {
          throw new Error('This tool refuses to delete a task. The board keeps its history, and a task that is no longer needed is released, not deleted.')
        }
        if (action === 'list') {
          const { authority, relayed, role } = boardAuthority(agent, exec?.parent)
          let tasks
          try {
            tasks = teams.listTasks(authority)
          } catch (error) {
            throw new Error(`swarm_task could not list the board: ${error?.message ?? String(error)}`)
          }
          // The same filters the host's own board tool applies, so the two
          // surfaces read the same board the same way: an exact status, an
          // owner (the word "unowned" for the tasks nobody owns), a readiness,
          // and a page. The host filters after the fact, and so does this.
          const status = args?.status
          const owner = args?.owner
          const ready = args?.ready
          const filtered = tasks.filter((task) => (
            (status === undefined || task.status === status)
            && (owner === undefined || (owner === 'unowned' ? task.ownerName === undefined : task.ownerName === owner))
            && (ready === undefined || task.ready === ready)
          ))
          const cursor = args?.cursor ?? 0
          const limit = args?.limit ?? 50
          if (!Number.isSafeInteger(cursor) || cursor < 0) {
            throw new Error('The "list" action needs cursor: a whole number of rows to skip, zero or more. Zero starts at the first task.')
          }
          if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
            throw new Error('The "list" action needs limit: a whole number of rows from 1 through 100. Fifty is the default.')
          }
          return {
            relayed,
            actor: agent.id,
            authority: textOrEmpty(authority.id),
            authorityRole: role,
            tasks: filtered.slice(cursor, cursor + limit).map(projectTask),
            ...(cursor + limit < filtered.length ? { nextCursor: cursor + limit } : {}),
          }
        }
        const taskId = args?.task_id
        if (typeof taskId !== 'string' || taskId.length === 0) {
          throw new Error(`The "${action}" action needs a task_id.`)
        }
        if (action === 'get') {
          const { authority, relayed, role } = boardAuthority(agent, exec?.parent)
          let task
          try {
            task = teams.getTask(authority, taskId)
          } catch (error) {
            throw new Error(`swarm_task could not read task ${taskId}: ${error?.message ?? String(error)}`)
          }
          return { relayed, actor: agent.id, authority: textOrEmpty(authority.id), authorityRole: role, task: projectTask(task) }
        }
        const expectedRevision = args?.expected_revision
        if (!Number.isInteger(expectedRevision)) {
          throw new Error(`The "${action}" action needs expected_revision: the revision the task had when you read it. Read the task first.`)
        }
        let blockedBy
        if (action === 'set_dependencies') {
          const blockers = args?.blocked_by
          if (!Array.isArray(blockers) || blockers.some((blocker) => typeof blocker !== 'string' || blocker.length === 0)) {
            throw new Error('The "set_dependencies" action needs blocked_by: the ids of the tasks that have to finish before this one can be claimed. An empty list clears every blocker.')
          }
          blockedBy = blockers
        }
        const membership = membershipOf(agent)
        if (membership === undefined) {
          throw new Error('This session is not a team member, so it cannot change the shared board. The board belongs to the team; report the result to the Coordinator instead.')
        }
        let updated
        try {
          const move = { taskId, expectedRevision, action }
          if (blockedBy !== undefined) move.blockedBy = blockedBy
          updated = await teams.updateTask(agent, move)
        } catch (error) {
          const what = action === 'set_dependencies' ? `set the dependencies of task ${taskId}` : `${action} task ${taskId}`
          throw new Error(`swarm_task could not ${what}: ${error?.message ?? String(error)}`)
        }
        return { relayed: false, actor: agent.id, authority: agent.id, authorityRole: membershipRole(membership), task: projectTask(updated) }
      },
    },
    {
      name: 'swarm_graph',
      description:
        "Answer a question about the task graph this session's own work already describes: the requirement blocks, the board tasks, the lane reports and the decisions. The graph is derived on every call from the artefacts under .agents/ and from the live board, so it stores nothing of its own and never goes stale. The five questions: coverage (which requirement ids no task covers, with the ids themselves), conflicts (which tasks' write scopes intersect, and which files two different lanes both claim), critical_path (the longest dependency chain and the weight behind its gate), frontier (which tasks are ready now, and which requirements have no task at all), expansion (which discoveries a lane reported and no task was ever made for). Read-only: it never writes to the board and never creates a task. A lane may read it to see what its own work covers and what waits for it; the decisions the graph feeds — the promotion of a discovery, the plan of the work — belong to the Coordinator. The board is optional: on a host without the agent teams service the tool still answers from the workspace's own artefacts and says that the board is missing. The corpus is the workspace's own .agents/, so a checkout that does not carry it (a fresh clone, a worktree) has no graph to read.",
      parameters: {
        type: 'object',
        properties: {
          op: {
            type: 'string',
            enum: ['coverage', 'conflicts', 'critical_path', 'frontier', 'expansion'],
            description: 'The question to answer.',
          },
          root: {
            type: 'string',
            description: 'The workspace root that holds .agents/. Optional: without it the tool walks up from the current directory and reports every directory it tried.',
          },
        },
        required: ['op'],
        additionalProperties: false,
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            op: { type: 'string', enum: ['coverage', 'conflicts', 'critical_path', 'frontier', 'expansion'] },
            degraded: { type: 'boolean' },
            degradedReason: { type: 'string' },
            degradationChecks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  check: { type: 'string' },
                  ok: { type: 'boolean' },
                  detail: { type: 'string' },
                },
                required: ['check', 'ok', 'detail'],
                additionalProperties: true,
              },
            },
            vocabulary: { type: 'object', additionalProperties: true },
            inputs: { type: 'object', additionalProperties: true },
            denominator: { type: 'object', additionalProperties: true },
            result: { type: 'object', additionalProperties: true },
            resultKeys: { type: 'array', items: { type: 'string' } },
            relayed: { type: 'boolean' },
            authority: { type: 'string' },
          },
          required: [
            'op',
            'degraded',
            'degradedReason',
            'degradationChecks',
            'vocabulary',
            'inputs',
            'denominator',
            'result',
            'resultKeys',
            'relayed',
            'authority',
          ],
          additionalProperties: false,
        },
        render: (args, value) => {
          const degraded = value.degraded ? `\n  degraded: ${value.degradedReason}` : ''
          const inputs = value.inputs && typeof value.inputs === 'object' ? value.inputs : {}
          const root = typeof inputs.root === 'string' ? `\n  root: ${inputs.root}` : ''
          const denominator = value.denominator && typeof value.denominator === 'object'
            ? `\n  denominator: ${Object.entries(value.denominator).map(([key, count]) => `${key}=${count}`).join(', ')}`
            : ''
          const relayed = value.relayed
            ? `\n  board read through ${value.authority}: this session is not a team member, so the board was read read-only through an ancestor the team service recognises`
            : ''
          return [textBlock(`swarm_graph ${value.op}${degraded}${root}${denominator}${relayed}\n  the full answer is in the structured result; every id it names carries the file and line it came from.`)]
        },
      },
      execute: async (args, exec) => {
        const op = args?.op
        const module = await loadTaskGraph()
        const agent = callingAgent(exec)
        const teams = optionalService(ctx, 'agentTeams')
        let board = null
        let boardReason = null
        // The board is read through the same relay the board tool uses, and the
        // answer says so: a lane that reads the graph must be able to tell
        // whether it read the board directly or through the Coordinator.
        let relayed = false
        let authorityName = ''
        if (teams === undefined) {
          boardReason = 'board unavailable: this host has no agent teams service'
        } else if (agent === undefined) {
          boardReason = 'board unavailable: this call carries no agent, so the board cannot be read'
        } else {
          try {
            const relay = boardAuthority(agent, exec?.parent)
            relayed = relay.relayed === true
            authorityName = textOrEmpty(relay.authority.id)
            const tasks = teams.listTasks(relay.authority)
            board = {
              capturedAt: new Date().toISOString(),
              capturedBy: authorityName,
              tasks: tasks.map((task) => ({
                id: textOrEmpty(task.id),
                subject: textOrEmpty(task.subject),
                description: typeof task.description === 'string' ? task.description : '',
                status: textOrEmpty(task.status),
                blockedBy: Array.isArray(task.blockedBy) ? task.blockedBy : [],
                writeScopes: Array.isArray(task.writeScopes) ? task.writeScopes : [],
              })),
            }
          } catch (error) {
            boardReason = `board unavailable: ${error?.message ?? String(error)}`
          }
        }
        const resolved = module.resolveRoot(typeof args?.root === 'string' ? args.root : undefined)
        const graph = module.deriveGraph({ root: resolved.root, board })
        const answer = module.runOp(op, graph, { board, root: resolved.root })
        const degradationChecks = Array.isArray(answer?.degradationChecks)
          ? answer.degradationChecks.slice()
          : []
        const graphDegraded = typeof graph?.meta?.degraded === 'string' ? graph.meta.degraded : null
        const noArtefacts = resolved.root === null || graphDegraded === 'no workspace artefacts'
        // Merge by check name: the envelope already carries these two checks,
        // so a plugin-side failure updates the existing entry instead of
        // appending a duplicate (audit N1). The plugin's detail is the more
        // specific one — it names the root or the board reason.
        const upsertCheck = (entry) => {
          const at = degradationChecks.findIndex((existing) => existing.check === entry.check)
          if (at >= 0) degradationChecks[at] = entry
          else degradationChecks.push(entry)
        }
        if (noArtefacts) {
          upsertCheck({
            check: 'workspace artefacts present',
            ok: false,
            detail: `no .agents/ artefacts under ${resolved.root ?? 'the workspace root'}`,
          })
        }
        if (board === null) {
          upsertCheck({ check: 'board available', ok: false, detail: boardReason ?? 'board unavailable' })
        }
        // One clause per fact: the artefacts state and the board state. The
        // module answer's own degradedReason restates these same two checks,
        // so it is not appended again (audit N1: the reason repeated each fact).
        const reasons = []
        if (graphDegraded !== null) reasons.push(graphDegraded)
        else if (noArtefacts) reasons.push('no workspace artefacts')
        if (board === null) reasons.push(boardReason ?? 'board unavailable')
        return {
          op,
          degraded: Boolean(answer?.degraded) || noArtefacts || board === null,
          degradedReason: reasons.length > 0 ? reasons.join('; ') : '',
          degradationChecks,
          vocabulary: answer?.vocabulary ?? {},
          inputs: { ...(answer?.inputs ?? {}), root: resolved.root, tried: resolved.tried },
          denominator: answer?.denominator ?? {},
          result: answer?.result ?? {},
          // The payload's own keys, so a reader knows what the result carries
          // without having to know the shape of every operation in advance.
          resultKeys: Array.isArray(answer?.resultKeys)
            ? answer.resultKeys
            : Object.keys(answer?.result ?? {}),
          // The board was read through the same relay the board tool uses, and
          // the answer says which member's authority it was read under.
          relayed,
          authority: authorityName,
        }
      },
    },
    {
      name: 'swarm_child',
      description:
        "List, steer or stop the child lanes of this session. Use it to see which children are still running, to steer a running child with a new instruction, or to stop a child that is stuck. A `subagent` child is continuable and can be steered; a one-shot or external child cannot be steered, but any live child of this session can be stopped.",
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['list', 'steer', 'stop'],
            description: 'List the child lanes, steer one with a message, or stop one.',
          },
          target: { type: 'string', description: 'The child session id. Required for steer and stop.' },
          message: { type: 'string', description: 'The message to steer into the child. Required for steer.' },
        },
        required: ['action'],
        additionalProperties: false,
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            children: { type: 'array' },
            messageId: { type: 'string' },
            target: { type: 'string' },
            stopped: { type: 'string' },
          },
          additionalProperties: false,
        },
        render: (args, value) => {
          if (Array.isArray(value.children)) {
            const rows = value.children.map((child) => `  ${child.id} [${child.mode}]${child.label ? ` ${child.label}` : ''}`)
            return [textBlock(`${value.children.length} child lane(s)\n${rows.join('\n')}`)]
          }
          if (typeof value.stopped === 'string') return [textBlock(`Stopped child ${value.stopped}. The cancel signal was issued; the child may still be finishing its current step.`)]
          return [textBlock(`Steered ${value.target}: the message was accepted into the child's inbox (${value.messageId}).`)]
        },
      },
      execute: async (args, exec) => {
        const subagents = requireSubagents()
        const agent = callingAgent(exec)
        if (agent === undefined) throw new Error('This call carries no agent, so the child lanes cannot be attributed.')
        const action = args?.action
        if (action === 'list') {
          let children
          try {
            children = await listChildLanes(subagents, agent, exec.signal)
          } catch (error) {
            throw new Error(`swarm_child could not list the child lanes: ${error?.message ?? String(error)}`)
          }
          return {
            children: children.map(projectChildLane),
          }
        }
        const target = args?.target
        if (typeof target !== 'string' || target.length === 0) {
          throw new Error(`The "${action}" action needs a target: the child session id.`)
        }
        let children
        try {
          children = await listChildLanes(subagents, agent, exec.signal)
        } catch (error) {
          throw new Error(`swarm_child could not read the child lanes: ${error?.message ?? String(error)}`)
        }
        const child = children.find((entry) => entry.id === target)
        if (child === undefined) {
          // The host treats an absent target as an accepted no-op, so this
          // must not look like a successful stop.
          throw new Error(`No running child at ${target}; nothing was interrupted. Read the lane list first — the ids are the child session ids.`)
        }
        if (action === 'steer') {
          const message = args?.message
          if (typeof message !== 'string' || message.length === 0) {
            throw new Error('The "steer" action needs a message: the instruction the child receives at its next step boundary.')
          }
          if (child.mode !== 'continuable') {
            throw new Error(`That child is a ${child.mode} child, and only a continuable child can be steered. Use "stop" to end it instead.`)
          }
          let messageId
          try {
            messageId = await subagents.sendMessage(agent, target, [textBlock(message)], { signal: exec.signal })
          } catch (error) {
            throw new Error(`swarm_child could not steer ${target}: ${error?.message ?? String(error)}`)
          }
          return { target, messageId: String(messageId) }
        }
        if (action === 'stop') {
          try {
            subagents.interrupt(target, { kind: 'ancestor', agent })
          } catch (error) {
            throw new Error(`swarm_child could not stop ${target}: ${error?.message ?? String(error)}`)
          }
          return { stopped: target }
        }
        throw new Error(`Unknown action "${action}". Use list, steer or stop.`)
      },
    },
    {
      name: 'swarm_lsp',
      description:
        "Ask the host's language server where a name in a file comes from. The answer comes from a compiler: for Python the interpreter on this machine resolves the name the way the compiler resolves it, for Java the JDK's own compiler does the same, for Go the Go toolchain's own compiler does the same, and for TypeScript and JavaScript the TypeScript compiler's own language service does the same, so a shadowed name, an alias and a builtin each answer with the place they really come from. The coordinates are one-based: the line and the character of the name itself.",
      parameters: {
        type: 'object',
        properties: {
          operation: {
            type: 'string',
            enum: ['goToDefinition', 'findReferences', 'goToImplementation', 'hover'],
            description:
              'goToDefinition: where the name under the cursor is bound. findReferences: every place that same binding is used, the declaration included. goToImplementation: the code behind the name, a class and its methods or a module. hover: what the name is.',
          },
          file_path: {
            type: 'string',
            description: 'The file to ask about. An absolute path, or a path relative to the workspace root.',
          },
          line: {
            type: 'number',
            description: 'The one-based line of the name.',
          },
          character: {
            type: 'number',
            description: 'The one-based character offset of the name on that line.',
          },
          workspace_root: {
            type: 'string',
            description:
              'The workspace the question is asked in. Optional: the session working directory is used when it is not given, and the paths in the answer belong to it.',
          },
        },
        required: ['operation', 'file_path', 'line', 'character'],
        additionalProperties: false,
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            kind: {
              type: 'string',
              enum: ['locations', 'hover'],
              description: 'Which kind of answer this is.',
            },
            locations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  uri: { type: 'string', description: 'The file the place is in, as a file: URI.' },
                  range: {
                    type: 'object',
                    properties: {
                      start: {
                        type: 'object',
                        properties: { line: { type: 'integer' }, character: { type: 'integer' } },
                        required: ['line', 'character'],
                        additionalProperties: false,
                      },
                      end: {
                        type: 'object',
                        properties: { line: { type: 'integer' }, character: { type: 'integer' } },
                        required: ['line', 'character'],
                        additionalProperties: false,
                      },
                    },
                    required: ['start', 'end'],
                    additionalProperties: false,
                  },
                },
                required: ['uri', 'range'],
                additionalProperties: false,
              },
              description: 'The places the answer names. Empty when the compiler bound the name nowhere.',
            },
            resolvedWorkspaceUri: {
              type: 'string',
              description: 'The workspace the question was asked in, as a file: URI.',
            },
            hover: {
              type: 'object',
              properties: {
                contents: {
                  type: 'string',
                  description: 'What the name is. Empty when the question was not a hover.',
                },
                range: {
                  type: 'object',
                  properties: {
                    start: {
                      type: 'object',
                      properties: { line: { type: 'integer' }, character: { type: 'integer' } },
                      required: ['line', 'character'],
                      additionalProperties: false,
                    },
                    end: {
                      type: 'object',
                      properties: { line: { type: 'integer' }, character: { type: 'integer' } },
                      required: ['line', 'character'],
                      additionalProperties: false,
                    },
                  },
                  required: ['start', 'end'],
                  additionalProperties: false,
                },
              },
              required: ['contents', 'range'],
              additionalProperties: false,
            },
          },
          required: ['kind', 'locations', 'resolvedWorkspaceUri', 'hover'],
          additionalProperties: false,
        },
        render: (args, value) => {
          const asked = `${args?.file_path ?? ''}:${args?.line ?? ''}:${args?.character ?? ''}`
          if (value?.kind === 'hover') {
            return [textBlock(`swarm_lsp hover ${asked}\n${value.hover?.contents ?? ''}`)]
          }
          const places = Array.isArray(value?.locations) ? value.locations : []
          if (places.length === 0) {
            return [textBlock(`swarm_lsp ${args?.operation ?? ''} ${asked}\n  no place: the compiler bound the name nowhere in this file.`)]
          }
          // The places are printed one-based, grouped by file, because that is
          // the coordinate system the caller used: the seam's range is
          // zero-based and the caller never saw it.
          const byFile = new Map()
          for (const place of places) {
            const uri = textOrEmpty(place?.uri)
            const line = (place?.range?.start?.line ?? 0) + 1
            const character = (place?.range?.start?.character ?? 0) + 1
            const entries = byFile.get(uri) ?? []
            entries.push(`${line}:${character}`)
            byFile.set(uri, entries)
          }
          const lines = []
          for (const [uri, entries] of byFile) {
            lines.push(`  ${uri}`, ...entries.map((entry) => `    ${entry}`))
          }
          return [textBlock(`swarm_lsp ${args?.operation ?? ''} ${asked}\n${lines.join('\n')}`)]
        },
      },
      execute: async (args, exec) => {
        const operation = typeof args?.operation === 'string' ? args.operation : ''
        if (!['goToDefinition', 'findReferences', 'goToImplementation', 'hover'].includes(operation)) {
          throw new Error(`swarm_lsp does not know the operation "${operation}". Use one of: goToDefinition, findReferences, goToImplementation, hover.`)
        }
        const filePath = typeof args?.file_path === 'string' ? args.file_path.trim() : ''
        if (filePath.length === 0) {
          throw new Error('swarm_lsp needs the file to ask about: pass file_path.')
        }
        const line = Number(args?.line)
        const character = Number(args?.character)
        if (!Number.isInteger(line) || line < 1) {
          throw new Error(`swarm_lsp needs the line of the name, and the line is one-based: the first line is 1, not 0. Got ${JSON.stringify(args?.line ?? null)}.`)
        }
        if (!Number.isInteger(character) || character < 1) {
          throw new Error(`swarm_lsp needs the character of the name, and the character is one-based: the first character is 1, not 0. Got ${JSON.stringify(args?.character ?? null)}.`)
        }
        const lsp = optionalService(ctx, 'lsp')
        if (lsp === undefined) {
          throw new Error('This host has no language server, so swarm_lsp cannot ask a compiler. Fall back to a text search, and say that is what you did.')
        }
        const workspaceRoot = await resolveWorkspaceRoot(ctx, args, exec)
        let answer = null
        try {
          answer = await lsp.query({
            operation,
            filePath,
            position: { line: line - 1, character: character - 1 },
            workspaceRoot,
          }, exec?.signal)
        } catch (error) {
          // The seam's own code is what a lane needs: LSP_UNAVAILABLE says the
          // seam has no provider for this file, and a provider's own code
          // names what the compiler could not do.
          const code = typeof error?.code === 'string' ? error.code : undefined
          throw new Error(`swarm_lsp could not answer: ${code === undefined ? '' : `${code}: `}${error?.message ?? String(error)}`)
        }
        return lspAnswer(answer, { line: line - 1, character: character - 1 })
      },
    },
    {
      name: 'swarm_review',
      description:
        'The review queue: the items a Reviewer lane records, and the proposals the workspace artefacts make. ' +
        'op=scan proposes the requirement sets and the reviewer reports that have no queue item yet, and writes nothing. ' +
        'op=list returns every item with the count per state. ' +
        'op=show returns one item with its claims and its findings. ' +
        'op=record writes the claims, the findings and the new state into that one item file under .agents/reviews/. ' +
        'A recording carries the repository facts of the work: the directory, the branch and the branch it is based on. ' +
        'The caller may name them; the ones it leaves out are read from the repository. ' +
        'The tool takes an optional root; without one it walks up from the session working directory to the workspace that holds .agents/.',
      parameters: {
        type: 'object',
        properties: {
          op: {
            type: 'string',
            enum: ['scan', 'list', 'show', 'record'],
            description: 'Which question to ask the queue.',
          },
          root: {
            type: 'string',
            description: 'The workspace root to read, as an absolute path. Without it the tool walks up from the session working directory to the first directory that holds .agents/.',
          },
          id: {
            type: 'string',
            description: 'The id of the item, which is the base name of its file under .agents/reviews/. op=show and op=record need it.',
          },
          state: {
            type: 'string',
            enum: ['needs-review', 'in-review', 'changes-requested', 'accepted', 'stale'],
            description: 'The state the item moves to. op=record needs it.',
          },
          claims: {
            type: 'array',
            description: 'The claims the reviewer makes about the criteria of the requirement set.',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', description: 'The criterion the claim is about.' },
                verdict: {
                  type: 'string',
                  enum: ['met', 'not-met', 'not-demonstrated', 'not-in-scope'],
                  description: 'What the reviewer concluded about the criterion.',
                },
                evidence: { type: 'string', description: 'The file and line, or the command and its output, that backs the verdict.' },
              },
              required: ['id', 'verdict'],
              additionalProperties: false,
            },
          },
          findings: {
            type: 'array',
            description: 'The findings the reviewer made.',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', description: 'The id of the finding.' },
                severity: {
                  type: 'string',
                  enum: ['blocking', 'material', 'non-blocking'],
                  description: 'How much the finding matters.',
                },
                summary: { type: 'string', description: 'What the finding says.' },
                open: { type: 'boolean', description: 'Whether the finding is still open.' },
              },
              required: ['id', 'severity'],
              additionalProperties: false,
            },
          },
          title: {
            type: 'string',
            description: 'The title of the item. op=record keeps the title already in the queue unless a new one is given.',
          },
          subject: {
            type: 'object',
            description: 'What the item covers.',
            properties: {
              kind: {
                type: 'string',
                enum: ['requirement-set', 'reviewer-report'],
                description: 'The kind of work the item covers.',
              },
              path: { type: 'string', description: 'The requirement set the item covers, relative to the workspace root.' },
              repo: { type: 'string', description: 'The repository the work happened in, as a directory.' },
              branch: { type: 'string', description: 'The feature branch the work is on.' },
              upstream: { type: 'string', description: 'The branch the feature branch is based on, such as main.' },
              base: { type: 'string', description: 'The base revision of the work.' },
              head: { type: 'string', description: 'The head revision of the work.' },
            },
            required: ['kind'],
            additionalProperties: false,
          },
          session: {
            type: 'string',
            description: 'The session the recording was made in. op=record keeps it in the provenance of the item.',
          },
        },
        required: ['op'],
        additionalProperties: false,
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            op: { type: 'string', description: 'Which question was asked.' },
            root: { type: 'string', description: 'The workspace root the queue was read from.' },
            proposals: {
              type: 'array',
              description: 'The items the workspace artefacts propose, for op=scan.',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string', description: 'The id the proposal would carry.' },
                  title: { type: 'string', description: 'The title the requirement set or the report gives.' },
                  requirementSet: { type: 'string', description: 'The requirement set the item would cover.' },
                  report: { type: 'string', description: 'The reviewer report the item would cover.' },
                  sources: {
                    type: 'array',
                    description: 'Every artefact the item would be built from.',
                    items: { type: 'string' },
                  },
                },
                required: ['id'],
                additionalProperties: false,
              },
            },
            items: {
              type: 'array',
              description: 'Every item in the queue, for op=list.',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  title: { type: 'string' },
                  state: { type: 'string' },
                  subject: { type: 'object' },
                  claims: { type: 'array' },
                  findings: { type: 'array' },
                  provenance: { type: 'object' },
                },
                required: ['id', 'state'],
                additionalProperties: false,
              },
            },
            item: { type: 'object', description: 'The item, for op=show and op=record.' },
            repository: {
              type: 'object',
              description: 'The repository facts of the workspace: the directory, the branch, and the branch it is based on.',
              properties: {
                repo: { type: 'string' },
                branch: { type: 'string' },
                upstream: { type: 'string' },
              },
              additionalProperties: false,
            },
            counts: {
              type: 'object',
              description: 'The count per state, for op=list.',
              additionalProperties: { type: 'number' },
            },
            total: { type: 'number', description: 'How many items the queue holds, for op=list.' },
            written: { type: 'string', description: 'The file op=record wrote, relative to the workspace root.' },
            degraded: { type: 'boolean', description: 'Whether the answer is degraded.' },
            degradedReason: { type: 'string', description: 'Why the answer is degraded.' },
          },
          required: ['op', 'root', 'degraded', 'degradedReason'],
          additionalProperties: false,
        },
        render: (args, value) => {
          const lines = [`swarm_review ${value.op} — ${value.root}`]
          if (value.op === 'scan') {
            const ids = value.proposals.map((proposal) => proposal.id)
            lines.push(`  ${value.proposals.length} proposal(s): ${ids.length === 0 ? 'none' : ids.join(', ')}`)
            if (value.repository && value.repository.repo !== '') {
              lines.push(`  repository: ${value.repository.repo} · ${value.repository.branch || 'no branch'} · ${value.repository.upstream || 'no upstream'}`)
            }
          }
          if (value.op === 'list') {
            const counts = Object.entries(value.counts).map(([state, count]) => `${state}=${count}`).join(' ')
            lines.push(`  ${value.total} item(s): ${counts}`)
            for (const item of value.items) lines.push(`  ${item.id} — ${item.state}`)
          }
          if (value.op === 'show') {
            lines.push(`  ${value.item.id} — ${value.item.state} — ${value.item.claims.length} claim(s), ${value.item.findings.length} finding(s)`)
          }
          if (value.op === 'record') {
            lines.push(`  wrote ${value.written}`)
          }
          return [textBlock(lines.join('\n'))]
        },
      },
      execute: async (args, exec) => {
        const review = await loadReview()
        const op = typeof args?.op === 'string' ? args.op : ''
        let sessionRoot = ''
        try {
          sessionRoot = await resolveWorkspaceRoot(ctx, args, exec)
        } catch {
          // A host without a working directory still gets the queue: the root
          // the caller named is enough, and the walk-up needs only a place to
          // start from.
          sessionRoot = ''
        }
        const { root } = review.resolveReviewRoot(args?.root, sessionRoot)
        if (op === 'scan') {
          const queued = review.listItems(root).map((item) => item.id)
          const proposals = review.scanProposals(root, queued)
          return { op, root, proposals, repository: review.repoFacts(root), degraded: false, degradedReason: '' }
        }
        if (op === 'list') {
          const items = review.listItems(root)
          return { op, root, items, counts: review.countByState(items), total: items.length, degraded: false, degradedReason: '' }
        }
        if (op === 'show') {
          const item = review.readItem(root, args?.id)
          if (item === null) {
            throw new Error(`swarm_review has no item with the id ${JSON.stringify(args?.id ?? '')} in ${review.REVIEWS_DIR}`)
          }
          return { op, root, item, degraded: false, degradedReason: '' }
        }
        if (op === 'record') {
          const recorded = review.recordReview(root, {
            id: args?.id,
            state: args?.state,
            claims: args?.claims,
            findings: args?.findings,
            title: args?.title,
            subject: args?.subject,
            session: args?.session,
          })
          return {
            op,
            root,
            item: recorded.item,
            written: `${review.REVIEWS_DIR}/${recorded.item.id}.json`,
            degraded: false,
            degradedReason: '',
          }
        }
        throw new Error(`swarm_review does not know the op ${JSON.stringify(op)}; use one of: scan, list, show, record.`)
      },
    },
    {
      name: 'swarm_skills',
      description:
        'The skills this session can load: the plugin\'s own skills and the project\'s own skill roots. ' +
        'op=list returns every skill name, its description, and the one relation that decides which of two skills that share a name wins. ' +
        'It reads the plugin\'s own catalog and the two project roots <root>/.dsh/skills and <root>/.agents/skills, one level below each root: a bundle <name>/SKILL.md or a flat <name>.md. Nested SKILL.md files are deliberately not discovered. ' +
        'The root is the one the caller names; without one it is the nearest ancestor of the session working directory that holds .git, or the session working directory when there is none. ' +
        'The precedence is the host\'s own: a project skill outranks the plugin\'s own skill of the same name, .dsh/skills outranks .agents/skills, and the first entry of a name wins inside a layer. ' +
        'The loser carries shadowedBy with the winner\'s path; that is the only name the winner and loser relation has. ' +
        'A plugin skill the host refused is marked registered:false, and a skill with disable-model-invocation:true is marked modelVisible:false, because the host keeps it out of the model catalog and the loaders. ' +
        'A skill whose frontmatter cannot be read, because the host would reject it or because it needs YAML beyond this deliberately small reader, is not offered as loadable: it is reported under dropped, with the reason. ' +
        'The tool writes nothing and never returns a skill body; it says which skills exist, and the skill tool loads one by its exact name. ' +
        'The filesystem is read at call time, so a new, renamed or deleted skill shows up in the next call without a restart. ' +
        'It covers the plugin\'s own skills and the project roots only; the host\'s user skill roots and its bundled skill directory are outside this tool.',
      parameters: {
        type: 'object',
        properties: {
          op: {
            type: 'string',
            enum: ['list'],
            description: 'Which question to ask the catalog.',
          },
          root: {
            type: 'string',
            description: 'The project root to read, as an absolute path. Without it the tool walks up from the session working directory to the nearest directory that holds .git, and uses the session working directory when there is none.',
          },
        },
        required: ['op'],
        additionalProperties: false,
      },
      output: {
        schema: {
          type: 'object',
          properties: {
            op: { type: 'string', description: 'Which question was asked.' },
            root: { type: 'string', description: 'The root the project roots were read from.' },
            rootRule: {
              type: 'string',
              enum: ['explicit', 'git', 'cwd'],
              description: 'The rule that chose the root.',
            },
            roots: {
              type: 'array',
              description: 'The project roots that were scanned.',
              items: { type: 'string' },
            },
            plugin: {
              type: 'array',
              description: 'The plugin\'s own skills.',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  description: { type: 'string' },
                  whenToUse: { type: 'string' },
                  source: { type: 'string' },
                  file: { type: 'string' },
                  path: { type: 'string' },
                  registered: { type: 'boolean' },
                  modelVisible: { type: 'boolean' },
                  shadowedBy: { type: 'string' },
                },
                required: ['name'],
                additionalProperties: false,
              },
            },
            project: {
              type: 'array',
              description: 'The project skills.',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  description: { type: 'string' },
                  whenToUse: { type: 'string' },
                  path: { type: 'string' },
                  root: { type: 'string' },
                  modelVisible: { type: 'boolean' },
                  userInvocable: { type: 'boolean' },
                  shadowedBy: { type: 'string' },
                },
                required: ['name'],
                additionalProperties: false,
              },
            },
            dropped: {
              type: 'array',
              description: 'The skills this tool refused, with the reason: skills the host would drop, and valid YAML this reader deliberately does not read.',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  path: { type: 'string' },
                  root: { type: 'string' },
                  source: { type: 'string', description: 'The skill source, set on a dropped plugin skill.' },
                  reason: { type: 'string' },
                },
                required: ['name'],
                additionalProperties: false,
              },
            },
            counts: {
              type: 'object',
              description: 'How many entries each list holds.',
              properties: {
                plugin: { type: 'number' },
                project: { type: 'number' },
              },
              required: ['plugin', 'project'],
              additionalProperties: false,
            },
          },
          required: ['op', 'root', 'rootRule', 'roots', 'plugin', 'project', 'dropped', 'counts'],
          additionalProperties: false,
        },
        render: (args, value) => {
          const lines = [`swarm_skills ${value.op} — ${value.root} (${value.rootRule})`]
          for (const entry of value.plugin) {
            const flags = []
            if (entry.registered !== true) flags.push('not registered')
            if (entry.modelVisible !== true) flags.push('not model-visible')
            if (entry.shadowedBy !== undefined) flags.push(`shadowed by ${entry.shadowedBy}`)
            lines.push(`  plugin ${entry.name}${flags.length === 0 ? '' : ` (${flags.join('; ')})`}`)
          }
          for (const entry of value.project) {
            const flags = []
            if (entry.modelVisible !== true) flags.push('not model-visible')
            if (entry.shadowedBy !== undefined) flags.push(`shadowed by ${entry.shadowedBy}`)
            lines.push(`  project ${entry.name} — ${entry.path}${flags.length === 0 ? '' : ` (${flags.join('; ')})`}`)
          }
          for (const entry of value.dropped) {
            lines.push(`  dropped ${entry.name} — ${entry.reason}`)
          }
          lines.push(`  ${value.counts.plugin} plugin skill(s), ${value.counts.project} project skill(s)`)
          return [textBlock(lines.join('\n'))]
        },
      },
      async execute(args, exec) {
        const op = args?.op
        if (op !== 'list') {
          throw new Error(`swarm_skills does not know the op ${JSON.stringify(op)}; use one of: list.`)
        }
        const skills = await loadSkills()
        const cwd = await sessionWorkingDirectory(ctx, exec)
        return skills.listSkills({ explicitRoot: args?.root, cwd, plugin: pluginSkillCatalog })
      },
    },
  ]

  return definitions
}

/**
 * The workspace a language-server question is asked in.
 *
 * The session's own working directory is used when the caller does not name
 * one: a lane that is working in a workspace means that workspace. A caller
 * that names one gets the one it named.
 * @param {object} ctx - the plugin context.
 * @param {object} args - the tool arguments.
 * @param {object} exec - the tool run context.
 * @returns {Promise<string>} the workspace root.
 */
async function resolveWorkspaceRoot(ctx, args, exec) {
  const requested = typeof args?.workspace_root === 'string' ? args.workspace_root.trim() : ''
  if (requested.length > 0) return resolvePath(requested)
  const service = optionalService(ctx, 'workingDirectory')
  if (service !== undefined && typeof service.ensure === 'function') {
    const agent = callingAgent(exec)
    if (agent !== undefined) {
      const root = await service.ensure(agent, exec?.signal)
      if (typeof root === 'string' && root.trim().length > 0) return root.trim()
    }
  }
  throw new Error('swarm_lsp needs a workspace root: pass workspace_root, or run the call from a session that has a working directory.')
}

/**
 * The session's own working directory, when the host names one.
 *
 * A lane that works in a workspace means that workspace, so the skill catalog
 * is read from the root the session is in. A host that names no working
 * directory leaves the tool to fall back to the working directory it runs in.
 * @param {object} ctx - the plugin context.
 * @param {object} exec - the tool run context.
 * @returns {Promise<string | undefined>} the working directory, when the host names one.
 */
async function sessionWorkingDirectory(ctx, exec) {
  const service = optionalService(ctx, 'workingDirectory')
  if (service === undefined || typeof service.ensure !== 'function') return undefined
  const agent = callingAgent(exec)
  if (agent === undefined) return undefined
  const root = await service.ensure(agent, exec?.signal)
  return typeof root === 'string' && root.trim().length > 0 ? root.trim() : undefined
}

/**
 * The language server's answer in the shape the tool declares.
 *
 * The seam answers in two branches. Both are carried, so the result is
 * lossless JSON and the shape does not change with the question: `kind` says
 * which branch carries the answer, and the other branch is empty.
 * @param {object} answer - the seam's answer.
 * @param {object} position - the zero-based position the question was asked at.
 * @returns {object} the answer in the declared shape.
 */
function lspAnswer(answer, position) {
  const at = {
    start: { line: position.line, character: position.character },
    end: { line: position.line, character: position.character },
  }
  if (answer?.kind === 'hover') {
    const hover = answer.hover ?? null
    return {
      kind: 'hover',
      locations: [],
      resolvedWorkspaceUri: textOrEmpty(answer.resolvedWorkspaceUri),
      hover: {
        contents: textOrEmpty(hover?.contents),
        range: hover?.range ?? at,
      },
    }
  }
  const locations = Array.isArray(answer?.locations) ? answer.locations : []
  return {
    kind: 'locations',
    locations: locations.map((place) => ({
      uri: textOrEmpty(place?.uri),
      range: place?.range ?? at,
    })),
    resolvedWorkspaceUri: textOrEmpty(answer?.resolvedWorkspaceUri),
    hover: { contents: '', range: at },
  }
}

/**
 * Build the swarm tools this host offers right now.
 *
 * A tool whose backing service the host does not expose is left out. The
 * plugin itself does not use this snapshot: it binds each definition to its
 * service and waits for that service (see registerWhenAvailable). This filter
 * answers the question "what would this host take right now", which is what a
 * probe or a test wants.
 * @param {object} ctx - the plugin context.
 * @returns {object[]} the tool definitions whose backing service is present.
 */
export function buildSwarmTools(ctx) {
  return buildSwarmToolDefinitions(ctx).filter((definition) => {
    const service = SWARM_TOOL_SERVICES[definition.name]
    return service === undefined || optionalService(ctx, service) !== undefined
  })
}

/**
 * Apply the swarm workflow to the host.
 * @param {object} ctx - the plugin context.
 */
export function apply(ctx) {
  let skillStamp = null
  let skillDisposers = []
  let commandRegistered = false
  // The context the command was registered in, and whether the host refused it.
  // A refusal is worth another try: a host that was busy is not a host that
  // will never accept the command.
  let commandContext = null
  let commandRefused = false
  // The skills the host refused to register, and the failures already reported.
  // A host that refuses one skill must not lose the others, and a failure that
  // keeps happening is one failure: it is reported once, not once per render.
  const pendingSkills = new Map()
  const reportedFailures = new Map()

  /**
   * Report a failure, once per distinct failure.
   *
   * The catalog is synchronized on every prompt, so a failure that keeps
   * happening would print on every render and bury the report in noise. The
   * reason is part of what is compared: the same reason is the same failure,
   * and a different reason is a different failure worth hearing about.
   * @param {string} key - what failed.
   * @param {any} error - what the host threw.
   * @param {Function} report - prints the failure.
   * @returns {void}
   */
  const reportOnce = (key, error, report) => {
    const reason = error instanceof Error ? error.message : String(error)
    if (reportedFailures.get(key) === reason) return
    reportedFailures.set(key, reason)
    report(error)
  }

  /**
   * Register one skill with the host.
   *
   * A host that refuses a skill must not skip the others: the others still
   * register. This one is abandoned whole — the registration threw, so nothing
   * of it is half-applied — and the refusal is reported, because a refusal
   * nobody can see is a refusal that is swallowed.
   * @param {object} definition - the skill to register.
   * @param {object} [entry] - the catalog entry the skill catalog tool reports.
   * @returns {void}
   */
  const registerSkill = (definition, entry) => {
    try {
      const disposer = ctx.skills.register(definition)
      if (typeof disposer === 'function') skillDisposers.push(disposer)
      pendingSkills.delete(definition.name)
      if (entry !== undefined) {
        entry.registered = true
        // The skill is in the catalog now, so an earlier refusal is no longer
        // the truth about it.
        entry.reason = ''
      }
      // The skill is in the catalog now. A refusal that comes back later is a
      // new failure, not the one already reported.
      reportedFailures.delete(definition.name)
    } catch (error) {
      if (entry !== undefined) {
        entry.registered = false
        // The host's refusal is a reason the skill catalog tool reports: the
        // skill is not in the host's catalog, and the refusal says why.
        entry.reason = `the host refused to register this skill: ${error instanceof Error ? error.message : String(error)}`
      }
      pendingSkills.set(definition.name, { definition, entry })
      reportOnce(definition.name, error, (thrown) => reportRefusedSkill(definition.name, thrown))
    }
  }

  /**
   * Try again the skills the host refused to register.
   *
   * A host that refuses a skill may have been busy, not unwilling. The
   * catalog is rebuilt on every prompt, so the refusal is worth another try —
   * and the refusal that repeats is still one refusal, so it is reported once.
   * @returns {void}
   */
  const retryPendingSkills = () => {
    for (const pending of [...pendingSkills.values()]) registerSkill(pending.definition, pending.entry)
  }

  /**
   * Register the skills, and re-register them when their files changed on disk.
   *
   * The bundle ships role methods, the skill-workflow methods, and craft
   * guidance. They are registered the same way: the catalog is
   * what an agent reads before it decides to load one, and a lane that can
   * load the developer's craft does not need a path in its brief.
   * @returns {void}
   */
  const syncSkills = () => {
    const files = [...ROLE_SKILL_FILES, ...WORKFLOW_SKILL_FILES, ...Object.values(CRAFT_FILES)]
    // Every file is read before the stamp is built: the stamp comes from the
    // file cache, so a file that was not read yet would stamp as "missing" and
    // the next pass would read as a change that never happened.
    const bodies = files.map((file) => readText(file))
    // The registered content is the file body, so the stamp has to cover every
    // file: a change to any one of them changes what a lane reads.
    const stamp = files.map((file) => `${file}:${fileCache.get(file)?.stamp ?? 'missing'}`).join('|')
    if (stamp === skillStamp) {
      // The files did not change, so the catalog holds what it holds. A skill
      // the host refused is worth another try: a host that was busy is not a
      // host that will never accept it.
      retryPendingSkills()
      return
    }
    skillStamp = stamp
    for (const disposer of skillDisposers) disposer()
    skillDisposers = []
    pendingSkills.clear()
    pluginSkillCatalog.clear()
    for (const [index, file] of files.entries()) {
      const parsed = parseSkillFile(bodies[index], fallbackSkillName(file), DEFAULT_SKILL_DESCRIPTION)
      // The host reads the invocation policy from the skill's own frontmatter,
      // so the plugin registers the skill with that policy and not with the
      // host's default: a skill that asks to stay out of the model catalog
      // has to stay out of it.
      // A frontmatter the host could not read leaves the skill with no policy
      // at all: the host would drop it whole, and the reason is the one the
      // frontmatter carries.
      const invocation = parsed.invalid === undefined
        ? readInvocationPolicy(parsed.frontmatter)
        : { policy: null, invalid: parsed.invalid.reason }
      const definition = {
        name: parsed.name,
        // The description in the file is the file's own text and stays byte for
        // byte; the runtime this plugin runs on is named in front of it,
        // because the catalog line is what an agent reads before it decides to
        // load the skill.
        description: HOST_LINE + parsed.description,
        content: parsed.content,
        source: SKILL_SOURCE,
        whenToUse: parsed.whenToUse ?? DEFAULT_WHEN_TO_USE,
        invocation: invocation.policy ?? undefined,
      }
      // The catalog entry is the skill the host was given, kept so the skill
      // catalog tool reports the host's own catalog and cannot drift from it.
      const entry = {
        name: definition.name,
        description: definition.description,
        whenToUse: definition.whenToUse,
        source: definition.source,
        file: file.replace(/^\.\//, ''),
        path: fileURLToPath(new URL(file, import.meta.url)),
        registered: false,
        // What the host was told about this skill's own policy, so the skill
        // catalog tool can report it without reading the file again.
        modelInvocable: invocation.policy?.modelInvocable ?? false,
        // The reason the host would refuse this skill, when it would: the
        // skill catalog tool reports it under `dropped` with the reason.
        reason: invocation.invalid,
      }
      pluginSkillCatalog.set(definition.name, entry)
      if (invocation.policy === null) {
        // The host would drop this skill whole: its frontmatter names an
        // invocation key the host cannot read. It is not registered, and the
        // reason is reported, so the missing skill is explained.
        reportUnreadableSkill(definition.name, invocation.invalid)
        continue
      }
      registerSkill(definition, entry)
    }
  }

  ctx.effect(() => {
    syncSkills()
    return () => {
      for (const disposer of skillDisposers) disposer()
      skillDisposers = []
    }
  })

  // The host-backed swarm primitives. They are registered globally, so every
  // lane — the Coordinator, a native teammate, a delegated worker — reaches
  // the host's own worktree, board and child lanes through one call.
  //
  // Each primitive waits for the tool registry and for the service behind it
  // instead of sampling availability once: a host that provides either of them
  // after this plugin was applied still registers the tool, and a host that
  // never provides them never registers it at all.
  //
  // The registry is waited for, not sampled. A service whose provider is still
  // loading reads as absent, so a cold boot that read the registry once would
  // drop every primitive for the whole session, silently. The registry is read
  // from the waiting fiber's own context, which holds it by then.
  for (const definition of buildSwarmToolDefinitions(ctx)) {
    const service = SWARM_TOOL_SERVICES[definition.name]
    if (service === undefined) continue
    // The registry is always waited for. A tool whose own service IS the
    // registry — the graph, which needs the workspace and not a board service —
    // waits for it once, not twice.
    const wanted = service === 'tools' ? ['tools'] : ['tools', service]
    registerWhenAvailable(ctx, wanted, definition.name, (childCtx) => {
      const tools = optionalService(childCtx, 'tools')
      if (tools === undefined) return undefined
      try {
        const disposer = tools.register(definition)
        return typeof disposer === 'function' ? disposer : undefined
      } catch (error) {
        // One host that refuses a tool must not skip the others: the others
        // still register. This one is abandoned whole — the registration
        // threw, so nothing of it is half-applied — and the refusal is
        // reported, because a refusal nobody can see is a refusal that is
        // swallowed.
        reportRefusedRegistration(definition.name, error)
        return undefined
      }
    })
  }

  registerWhenAvailable(ctx, ['tools', 'agentTeams', 'subagents'], 'enable_agent_teams', includeTeamsSwitch)

  // The compiler-backed language server, registered on the host's seam.
  //
  // The provider is not a tool: the seam routes a question to the provider
  // that handles the file's extension, and the tool above asks the seam. A
  // host that has no seam never registers the provider, and never offers the
  // tool either — the tool is only built when the seam is there.
  //
  // The module is loaded lazily. A provider that cannot load costs the caller
  // one reported refusal; a static import would cost the whole plugin its
  // other four tools.
  registerWhenAvailable(ctx, ['lsp'], 'swarm-compiler-provider', (childCtx) => {
    const lsp = optionalService(childCtx, 'lsp')
    if (lsp === undefined) return undefined
    let disposer = undefined
    let abandoned = false
    const loading = (async () => {
      try {
        const providerModule = await import('./tools/lsp/index.mjs')
        // The effect can be disposed while the module is still loading. A
        // provider registered after that would outlive the plugin.
        if (abandoned) return
        const registered = lsp.registerProvider(providerModule.createCompilerProvider())
        disposer = typeof registered === 'function' ? registered : undefined
      } catch (error) {
        if (!abandoned) reportRefusedProvider(error)
      }
    })()
    // The loader never rejects — the catch above takes every failure — but a
    // floating promise is a promise nobody is waiting for, so it is named and
    // held here.
    void loading
    return () => {
      abandoned = true
      if (typeof disposer === 'function') disposer()
    }
  })

  // The craft guidance, delivered with the request instead of loaded by name.
  //
  // A lane that needs the craft for the language it is working in should not
  // have to know which file carries it, and a lane that already has it should
  // not be handed it again. The host's pre-step hook runs while the turn is
  // still a list of messages, so the sections are chosen there and appended to
  // the turn as one message. A host that has no pre-step hook keeps the
  // prompt passage and the skills: the delivery is an addition, not a
  // replacement.
  const craftLedger = createLedger()
  if (typeof ctx.on === 'function') {
    ctx.on('agent/pre-step', craftPreStepListener(craftLedger))
  }

  ctx.effect(() => ctx.systemPrompt.section({
    name: 'swarm-workflow:swarm',
    order: SECTION_ORDER,
    interpolate: false,
    text: (context) => {
      try {
        syncSkills()
      } catch (error) {
        // A skill that cannot be re-registered must not break the prompt, and
        // it must not vanish either: the failure is reported.
        reportOnce('the skill catalog', error, reportFailedSkillSync)
      }
      // A command the host refused is worth another try: the prompt is
      // composed on every render, so this is where a host that was busy gets
      // its second chance. The refusal is still one refusal.
      if (commandRefused) registerCommand(commandContext)
      const names = probeToolNames(ctx, context)
      const options = { command: commandRegistered }
      const agent = resolveAgent(context)
      const role = promptRoleForAgent(agent)
      if (role === undefined) return ''
      if (role === 'coordinator') {
        return composeCoordinatorPrompt({
          overlay: readText(PROMPT_OVERLAY),
          brief: readText(SWARM_BRIEF),
          notice: readText(CRAFT_NOTICE),
          names,
          options,
        })
      }
      return composeWorkerPrompt({
        overlay: readText(PROMPT_OVERLAY),
        handoff: readText(WORKER_HANDOFF),
        notice: readText(DEFAULT_NOTICE),
        names,
        options,
      })
    },
  }))

  // The `/swarm` command prints the live block on demand. It waits for the
  // host's command registry the same way the primitives wait for their
  // services, so a host that provides the registry later still gets the
  // command — and the prompt only advertises `/swarm` once it is registered.
  // The registration is a declaration, not a constant, because the prompt
  // asks for it again when the host refused it: a host that was busy is not a
  // host that will never accept the command.
  function registerCommand(childCtx) {
    const commands = optionalService(childCtx, 'commands')
    if (commands === undefined) return undefined
    try {
      const disposer = commands.register({
        name: 'swarm',
        description: "Report what the swarm workflow can do in this session: the live delegation and coordination surfaces, and how to run a swarm.",
        input: { hint: 'swarm' },
        handler: (invocation) => {
          const names = probeToolNames(ctx, { agent: invocation.agent })
          if (names === undefined) {
            return { kind: 'error', text: 'The swarm workflow is active, but this host exposes no tool registry to probe.' }
          }
          // The command is registered by definition here, so the block it
          // prints is the block the prompt shows — including the `/swarm` line.
          const block = capabilityBlock(names, { command: true })
          return {
            kind: 'success',
            text: `${block}\n\nThe Coordinator owns the task and delegates bounded work to a Developer, Tester, or Reviewer. Each role loads its own skill: ${ROLE_SKILL_FILES.map((file) => bundlePointer(file)).join(', ')}. Reusable workflow guidance is loaded on demand: ${WORKFLOW_SKILL_FILES.map((file) => bundlePointer(file)).join(', ')}. Language and craft guidance is loaded only when relevant: ${Object.values(CRAFT_FILES).map((file) => bundlePointer(file)).join(', ')}.`,
          }
        },
      })
      commandRegistered = true
      // The command is there: there is nothing to retry, and a second
      // registration would be a second copy of a command that already works.
      commandRefused = false
      return typeof disposer === 'function' ? disposer : undefined
    } catch (error) {
      // A host that refuses the command must not break the prompt, and the
      // refusal must not disappear either: it is reported, and the command
      // stays unregistered — a half-registered command is worse than an
      // absent one.
      commandRegistered = false
      commandContext = childCtx
      commandRefused = true
      reportOnce('swarm', error, (thrown) => reportRefusedCommand('swarm', thrown))
      return undefined
    }
  }
  registerWhenAvailable(ctx, 'commands', 'swarm-command', registerCommand)

  // The plugin owns its own settings page: the client half registers a
  // `settings.section` for it, so the Host must not auto-generate a second
  // page for this Config.
  //
  // The settings service is optional. A host without it loads this plugin
  // anyway — the switch is simply not there to read — so the service is asked
  // for, never required.
  if (typeof ctx.inject === 'function') {
    ctx.inject(['settings'], (child) => {
      if (child?.settings?.configure === undefined) return
      child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
    })
  }
}
