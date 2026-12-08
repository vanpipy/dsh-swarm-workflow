/**
 * The craft files' own shape: the numbered sections, the rule bullets and the
 * worked examples.
 *
 * The corpus is markdown, and a reader that ignores fences misreads a fenced
 * block: a line inside one that starts with `## ` looks like a heading, and a
 * line that starts with `* ` looks like a rule. Every parser in this module
 * therefore knows where a fence starts and ends, and they all agree on it.
 *
 * A worked example is a meta line and a fenced block:
 *
 *   <!-- example: python#15#3 floor:3.9 source:https://peps.python.org/pep-0257/ -->
 *   ```python
 *   def parse_port(text: str) -> int:
 *       """Return the port number in `text`.
 *
 *       Raises ValueError if `text` is not a port number.
 *       """
 *       port = int(text)
 *       if not 1 <= port <= 65535:
 *           raise ValueError(f"port out of range: {port}")
 *       return port
 *   ```
 *
 * The meta line names the rule the example demonstrates — `<language>#<section>#<ordinal>`,
 * where the ordinal is the bullet's position among its section's bullets — the
 * version floor the code needs, and the authority that states the rule. The
 * block below it carries code and nothing else.
 *
 * The module is pure: it reads no file and touches no host surface, so the
 * whole shape of a craft file can be exercised without a host.
 */

/** The heading a numbered section carries: "## 6. Errors". */
const SECTION_HEADING = /^##\s+(\d{1,2})\.\s+(.*?)\s*$/

/** A fence line: three backticks and whatever follows them. */
const FENCE_LINE = /^\s*```/

/** The info string a fence line carries: the language tag of a code block. */
const FENCE_TAG = /^\s*```\s*(\S*)\s*$/

/** The line that opens a rule bullet. */
const BULLET_LINE = /^\s*[*+-]\s+(\S.*)$/

/** The language tags an example fence may carry. */
export const EXAMPLE_LANGUAGES = ['python', 'java', 'go', 'typescript', 'rust']

/** The meta line that precedes an example fence, in the one form the corpus uses. */
export const EXAMPLE_META = /^<!-- example: ([a-z]+)#(\d{1,2})#(\d{1,3}) floor:(\S+) source:(https:\/\/\S+) -->$/

/**
 * Split a text into its lines.
 * @param {string} text - the text.
 * @returns {string[]} the lines.
 */
const toLines = (text) => text.split(/\r?\n/)

/**
 * Mark the lines that sit inside a fenced block.
 *
 * A fence opens with three backticks and an info string and closes with three
 * backticks; the line that closes it carries no info string. The rule is the
 * one the shipped splitter uses (test/method.test.mjs), so the runtime and the
 * gate cannot disagree about where a fence is.
 * @param {string[]} lines - the file's lines.
 * @returns {boolean[]} true for every line inside a fence.
 */
function fenceMask(lines) {
  const inside = lines.map(() => false)
  let open = false
  for (let index = 0; index < lines.length; index += 1) {
    const isFence = FENCE_LINE.test(lines[index])
    if (open === false) {
      if (isFence) open = true
      continue
    }
    inside[index] = true
    if (isFence) open = false
  }
  return inside
}

/**
 * The numbered sections a file carries, with the line each heading sits on.
 * @param {string[]} lines - the file's lines.
 * @param {boolean[]} inside - the fence mask.
 * @returns {object[]} the headings, in file order.
 */
function sectionMarks(lines, inside) {
  const marks = []
  lines.forEach((line, index) => {
    if (inside[index]) return
    const match = SECTION_HEADING.exec(line)
    if (match === null) return
    marks.push({ number: Number(match[1]), title: match[2], line: index })
  })
  return marks
}

/**
 * The fenced blocks a file carries, whether or not they are worked examples.
 * @param {string} markdown - the file's text.
 * @returns {object[]} the blocks, in file order.
 */
export function parseFences(markdown) {
  const text = typeof markdown === 'string' ? markdown : ''
  const lines = toLines(text)
  const fences = []
  let open = null
  for (let index = 0; index < lines.length; index += 1) {
    if (!FENCE_LINE.test(lines[index])) continue
    if (open === null) {
      const tag = FENCE_TAG.exec(lines[index])
      open = { tag: tag === null ? '' : tag[1], start: index }
      continue
    }
    fences.push({ tag: open.tag, code: lines.slice(open.start + 1, index), start: open.start, close: index })
    open = null
  }
  return fences
}

/**
 * The worked examples a file carries.
 *
 * An example is a fence whose preceding line is a meta line. The meta line
 * states which rule the example demonstrates; the section the example sits in
 * is the section that owns it.
 * @param {string} markdown - the file's text.
 * @returns {object[]} the examples, in file order.
 */
export function parseExamples(markdown) {
  const text = typeof markdown === 'string' ? markdown : ''
  const lines = toLines(text)
  const inside = fenceMask(lines)
  const marks = sectionMarks(lines, inside)
  const examples = []
  for (const fence of parseFences(text)) {
    const metaIndex = fence.start - 1
    if (metaIndex < 0) continue
    const meta = EXAMPLE_META.exec(lines[metaIndex] ?? '')
    if (meta === null) continue
    let section = 0
    for (const mark of marks) {
      if (mark.line < fence.start) section = mark.number
    }
    examples.push({
      rule: `${meta[1]}#${meta[2]}#${meta[3]}`,
      language: meta[1],
      section,
      ordinal: Number(meta[3]),
      floor: meta[4],
      source: meta[5],
      tag: fence.tag,
      code: fence.code,
      meta: meta[0],
      metaIndex,
      start: fence.start,
      close: fence.close,
    })
  }
  return examples
}

/**
 * The meta lines a file carries that do not open a well-formed example.
 * @param {string} markdown - the file's text.
 * @returns {object[]} the offending lines, with the line each sits on.
 */
export function parseExampleAnomalies(markdown) {
  const text = typeof markdown === 'string' ? markdown : ''
  const lines = toLines(text)
  const known = new Set(parseExamples(text).map((example) => example.metaIndex))
  const anomalies = []
  lines.forEach((line, index) => {
    if (!/^<!--\s*example:/i.test(line)) return
    if (known.has(index)) return
    anomalies.push({ line: index + 1, text: line })
  })
  return anomalies
}

/**
 * The rule bullets a section carries, with their ordinals.
 *
 * The ordinal is the bullet's position among its section's bullets, in file
 * order, and it is what a worked example is bound to.
 * @param {object[]} bodyLines - the section's lines, each with its fence mark.
 * @returns {object[]} the bullets, in file order.
 */
function sectionBullets(bodyLines) {
  const bullets = []
  let current = null
  for (const entry of bodyLines) {
    if (entry.inside) continue
    const match = BULLET_LINE.exec(entry.line)
    if (match !== null) {
      current = { ordinal: bullets.length + 1, text: match[1] }
      bullets.push(current)
      continue
    }
    if (current === null) continue
    if (entry.line.trim() === '') {
      current = null
      continue
    }
    if (/^\s+\S/.test(entry.line)) {
      current.text += ` ${entry.line.trim()}`
      continue
    }
    current = null
  }
  return bullets
}

/**
 * The lines an example takes out of a file: its meta line, its fence and its
 * code, and the blank line that separated it from what came before it.
 * @param {string[]} lines - the file's lines.
 * @param {object[]} examples - the file's examples.
 * @returns {Set<number>} the line numbers to drop.
 */
function droppedLines(lines, examples) {
  const dropped = new Set()
  for (const example of examples) {
    for (let index = example.metaIndex; index <= example.close; index += 1) dropped.add(index)
    if (example.metaIndex > 0 && lines[example.metaIndex - 1].trim() === '') dropped.add(example.metaIndex - 1)
  }
  return dropped
}

/**
 * Split a craft file into its numbered sections.
 *
 * A section carries its rules, its bullets and its worked examples, and its
 * body is the rule set: the examples are not part of it, because the card a
 * lane receives is the rules and the example arrives when it is asked for.
 * @param {string} markdown - the file's text.
 * @returns {object[]} the sections, in order.
 */
export function parseSections(markdown) {
  const text = typeof markdown === 'string' ? markdown : ''
  const lines = toLines(text)
  const inside = fenceMask(lines)
  const marks = sectionMarks(lines, inside)
  const examples = parseExamples(text)
  const dropped = droppedLines(lines, examples)
  return marks.map((mark, position) => {
    const end = position + 1 < marks.length ? marks[position + 1].line : lines.length
    const bodyLines = []
    for (let index = mark.line + 1; index < end; index += 1) {
      if (dropped.has(index)) continue
      bodyLines.push({ line: lines[index], inside: inside[index] })
    }
    return {
      number: mark.number,
      title: mark.title,
      body: bodyLines.map((entry) => entry.line).join('\n').trim(),
      bullets: sectionBullets(bodyLines),
      examples: examples.filter((example) => example.metaIndex > mark.line && example.metaIndex < end),
    }
  })
}

/**
 * The text of a file with its worked examples taken out.
 *
 * The examples are not rules: this is the text a card is cut from, and it is
 * what the file says once the examples are removed.
 * @param {string} markdown - the file's text.
 * @returns {string} the text without the example blocks.
 */
export function stripExamples(markdown) {
  const text = typeof markdown === 'string' ? markdown : ''
  const lines = toLines(text)
  const dropped = droppedLines(lines, parseExamples(text))
  return lines.filter((line, index) => !dropped.has(index)).join('\n')
}
