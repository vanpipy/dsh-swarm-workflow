/**
 * The runtime craft injection: what to inject, when, and how.
 *
 * The craft files ship with the bundle, one per language, and every one of them
 * carries the same nineteen topics at the same section numbers. A request names
 * a language and a topic; this module turns that into the addresses of the
 * sections that answer it, and the sections themselves are cut from the shipped
 * files, byte for byte.
 *
 * The mapping table lives in craft-map.json. Everything here is pure: the
 * module reads no file and touches no host surface, so the whole decision can
 * be exercised without a host.
 */
import { randomUUID } from 'node:crypto'

/** The heading a numbered section carries: "## 6. Errors". */
const SECTION_HEADING = /^##\s+(\d{1,2})\.\s+(.*?)\s*$/gm

/** A keyword that carries its own regular expression. */
const REGEX_KEYWORD = /^re:(.*)$/

/** The frame the injected message owns, and the tag that closes it. */
const FRAME_OPEN = '<system-reminder>'
const FRAME_CLOSE = '</system-reminder>'

/**
 * Whether a keyword appears in a text.
 *
 * A plain keyword matches on a word boundary, so "pip" does not fire on
 * "pipeline" and "log" does not fire on "login". A keyword written as
 * `re:<source>` carries its own expression, which is how a keyword that is a
 * file name or a phrase around a word is matched.
 * @param {string} text - the text to look in.
 * @param {string} keyword - the keyword from the mapping table.
 * @returns {boolean} true when the keyword is present.
 */
function keywordMatches(text, keyword) {
  const expression = REGEX_KEYWORD.exec(keyword)
  if (expression !== null) {
    try {
      return new RegExp(expression[1], 'i').test(text)
    } catch {
      // A keyword whose expression does not compile never fires; it does not
      // take the injection down with it.
      return false
    }
  }
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^\\w])${escaped}([^\\w]|$)`, 'i').test(text)
}

/**
 * The languages a text names.
 * @param {string} text - the text to look in.
 * @param {object} map - the mapping table.
 * @returns {string[]} the language names, sorted.
 */
export function detectLanguages(text, map) {
  const found = []
  for (const [name, entry] of Object.entries(map?.languages ?? {})) {
    if ((entry.keywords ?? []).some((keyword) => keywordMatches(text, keyword))) found.push(name)
  }
  return found.sort()
}

/**
 * The topics a text names.
 * @param {string} text - the text to look in.
 * @param {object} map - the mapping table.
 * @returns {string[]} the topic names, sorted.
 */
export function detectTopics(text, map) {
  const found = []
  for (const [name, entry] of Object.entries(map?.topics ?? {})) {
    if ((entry.keywords ?? []).some((keyword) => keywordMatches(text, keyword))) found.push(name)
  }
  return found.sort()
}

/**
 * The section addresses a text asks for by name.
 *
 * The address is the language and the section number, written `python#6`. An
 * address is the one request that overrides the mapping table: the lane asked
 * for that section, so that section is what it gets.
 * @param {string} text - the text to look in.
 * @param {object} map - the mapping table.
 * @returns {{language: string, number: number}[]} the addresses, in order.
 */
export function parseAddresses(text, map) {
  const names = Object.keys(map?.languages ?? {})
  if (names.length === 0) return []
  const pattern = new RegExp(`\\b(${names.join('|')})\\s*#\\s*(\\d{1,2})\\b`, 'gi')
  const found = []
  const seen = new Set()
  for (const match of String(text ?? '').matchAll(pattern)) {
    const language = match[1].toLowerCase()
    const number = Number(match[2])
    const address = `${language}#${number}`
    if (seen.has(address)) continue
    seen.add(address)
    found.push({ language, number })
  }
  return found
}

/**
 * Split a craft file into its numbered sections.
 * @param {string} markdown - the file's text.
 * @returns {{number: number, title: string, body: string}[]} the sections, in order.
 */
export function parseSections(markdown) {
  const text = typeof markdown === 'string' ? markdown : ''
  const marks = []
  SECTION_HEADING.lastIndex = 0
  let match = SECTION_HEADING.exec(text)
  while (match !== null) {
    marks.push({ number: Number(match[1]), title: match[2], start: match.index, after: match.index + match[0].length })
    match = SECTION_HEADING.exec(text)
  }
  return marks.map((mark, index) => {
    const end = index + 1 < marks.length ? marks[index + 1].start : text.length
    return { number: mark.number, title: mark.title, body: text.slice(mark.after, end).trim() }
  })
}

/**
 * Choose the sections to deliver for one turn.
 *
 * The choice has three parts: the sections a lane asked for by address, the
 * sections the topics it named point at, and the language's core sections. The
 * address wins over the topic, and the topic wins over the core, so the budget
 * is spent on what the request was about.
 * @param {object} input - the inputs.
 * @param {object} input.map - the mapping table.
 * @param {object} input.sources - the parsed sections per language.
 * @param {string} input.text - the text of the request.
 * @param {Set<string>} [input.delivered] - the addresses already delivered.
 * @returns {object} the selection: the cards, what was asked for, what was missing and what was withheld.
 */
export function selectCards({ map, sources, text, delivered = new Set() }) {
  const limits = map?.limits ?? {}
  const maxSections = limits.maxSections ?? 5
  const maxChars = limits.maxChars ?? 6000
  const languages = detectLanguages(text, map)
  const topics = detectTopics(text, map)
  const addresses = parseAddresses(text, map)
  const asked = addresses.map((address) => `${address.language}#${address.number}`)

  // Every language the turn touches: the ones it names, and the ones it asks
  // a section of by address.
  const touched = [...new Set([...languages, ...addresses.map((address) => address.language)])].sort()
  const cards = []
  const missing = []
  const withheld = []
  const already = []
  const drifted = []

  for (const language of touched) {
    const byNumber = new Map((sources?.[language] ?? []).map((section) => [section.number, section]))
    // The table says what each number MEANS. When the shipped file renames a
    // section, the number may point at something else, so the section is not
    // delivered and the disagreement is reported.
    const expectedTitles = Array.isArray(map.languages?.[language]?.titles)
      ? map.languages[language].titles
      : null
    const usable = (section) => {
      if (expectedTitles === null) return true
      const expected = expectedTitles[section.number]
      if (typeof expected !== 'string' || expected === section.title) return true
      drifted.push({ address: `${language}#${section.number}`, expected, actual: section.title })
      return false
    }
    const wanted = new Map()
    /**
     * Ask for one section, keeping the strongest reason.
     * @param {object} section - the section.
     * @param {number} priority - the lower the number, the stronger the reason.
     * @param {string} reason - why the section was chosen.
     * @returns {void}
     */
    const want = (section, priority, reason) => {
      const existing = wanted.get(section.number)
      if (existing !== undefined && existing.priority <= priority) return
      wanted.set(section.number, { section, priority, reason })
    }
    for (const address of addresses.filter((entry) => entry.language === language)) {
      const section = byNumber.get(address.number)
      if (section === undefined) {
        missing.push(`${language}#${address.number}`)
        continue
      }
      if (!usable(section)) continue
      want(section, 0, 'asked for')
    }
    for (const topic of topics) {
      for (const number of map.topics[topic]?.sections ?? []) {
        const section = byNumber.get(number)
        if (section === undefined) continue
        if (!usable(section)) continue
        want(section, 1, topic)
      }
    }
    for (const number of map.languages?.[language]?.core ?? []) {
      const section = byNumber.get(number)
      if (section === undefined) continue
      if (!usable(section)) continue
      want(section, 2, 'core')
    }

    const chosen = [...wanted.values()].sort((left, right) => {
      if (left.priority !== right.priority) return left.priority - right.priority
      return left.section.number - right.section.number
    })
    // The section count is the budget; the ones that lose it are the weakest
    // reasons, and a section asked for by address is never one of them.
    for (const entry of chosen.slice(maxSections)) {
      withheld.push(`${language}#${entry.section.number}`)
    }
    const kept = chosen.slice(0, maxSections)
    for (const entry of kept) {
      const address = `${language}#${entry.section.number}`
      if (delivered.has(address)) {
        already.push(address)
        continue
      }
      cards.push({ ...entry, address })
    }
  }

  // The character budget is spent on the cards in the order they were chosen,
  // and a card that does not fit is reported rather than silently dropped.
  const withinBudget = []
  let spent = 0
  for (const card of cards) {
    const size = card.section.body.length + card.address.length + 16
    if (spent + size > maxChars) {
      withheld.push(card.address)
      continue
    }
    spent += size
    withinBudget.push(card)
  }

  return {
    cards: withinBudget,
    asked,
    missing,
    withheld: [...new Set(withheld)],
    already: [...new Set(already)],
    drifted,
    languages,
    topics,
  }
}

/**
 * Render the selected cards as the text of one message.
 *
 * The frame belongs to the plugin, so a section that carries the closing tag
 * cannot close it: the tag is escaped in the body.
 * @param {object[]} cards - the selected cards.
 * @param {object} [details] - what to say about the selection.
 * @returns {string} the text.
 */
export function renderCards(cards, details = {}) {
  const lines = [FRAME_OPEN]
  lines.push('The craft guidance for the work in this turn, cut from the craft files that ship with this bundle. Read it before you write the code it is about.')
  if ((details.asked ?? []).length > 0) {
    lines.push(`Asked for: ${details.asked.join(', ')}.`)
  }
  for (const card of cards) {
    lines.push('')
    lines.push(`## ${card.address} ${card.section.title}`)
    lines.push('')
    lines.push(card.section.body.replace(new RegExp(FRAME_CLOSE, 'gi'), '< /system-reminder>'))
  }
  if ((details.missing ?? []).length > 0) {
    lines.push('')
    lines.push(`Not in the shipped file: ${details.missing.join(', ')}.`)
  }
  if ((details.withheld ?? []).length > 0) {
    lines.push('')
    lines.push(`Not delivered, because the budget for one turn is finite: ${details.withheld.join(', ')}. Ask for one of them by its address.`)
  }
  if ((details.drifted ?? []).length > 0) {
    lines.push('')
    lines.push('The table and the shipped file disagree, so these sections were not delivered:')
    for (const drift of details.drifted) {
      lines.push(`- ${drift.address} — the file says "${drift.actual}", the table expected "${drift.expected}".`)
    }
  }
  if ((details.already ?? []).length > 0) {
    lines.push('')
    lines.push(`Already delivered to this agent, and not repeated: ${details.already.join(', ')}. Ask for one of them by its address if you need it again.`)
  }
  lines.push(FRAME_CLOSE)
  return lines.join('\n')
}

/**
 * Build the message the host appends to the turn.
 * @param {object[]} cards - the selected cards.
 * @param {object} [details] - what to say about the selection.
 * @returns {object} the message.
 */
export function craftMessage(cards, details = {}) {
  return {
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text: renderCards(cards, details) }],
    source: { kind: 'swarm-craft', form: 'card' },
  }
}

/**
 * The ledger of what has already been delivered.
 *
 * A card is delivered once per agent: a session that keeps asking for the same
 * section gets it once, and a lane that needs it again asks for it by address.
 * @param {number} [limit] - the most addresses one agent may hold.
 * @returns {object} the ledger.
 */
export function createLedger(limit = 256) {
  const byAgent = new Map()
  return {
    /**
     * Whether an address has already been delivered to an agent.
     * @param {string} agentId - the agent the session belongs to.
     * @param {string} address - the address.
     * @returns {boolean} true when it was delivered.
     */
    has(agentId, address) {
      return byAgent.get(agentId)?.has(address) === true
    },
    /**
     * Record that an address was delivered.
     * @param {string} agentId - the agent the session belongs to.
     * @param {string} address - the address.
     * @returns {void}
     */
    add(agentId, address) {
      if (!byAgent.has(agentId)) byAgent.set(agentId, new Set())
      const addresses = byAgent.get(agentId)
      addresses.add(address)
      if (addresses.size > limit) {
        const oldest = addresses.values().next().value
        addresses.delete(oldest)
      }
    },
    /**
     * The addresses one agent has already been given.
     * @param {string} agentId - the agent.
     * @returns {string[]} the addresses.
     */
    addresses(agentId) {
      return [...(byAgent.get(agentId) ?? [])]
    },
    /**
     * Forget one agent's ledger.
     * @param {string} agentId - the agent.
     * @returns {void}
     */
    forget(agentId) {
      byAgent.delete(agentId)
    },
  }
}
