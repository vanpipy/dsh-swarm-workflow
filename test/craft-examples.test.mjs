// The gate for the worked examples the craft files carry.
//
// A worked example is a meta line and a fenced block: the meta line names the
// rule the example demonstrates and the version floor the code needs; the block
// below it carries code and nothing else. The example names no url.
//
//   <!-- example: python#15#3 floor:3.9 -->
//   ```python
//   ...
//   ```
//
// The gate proves five things.
//
//   1. Every example a craft file carries is declared in craft/craft-map.json,
//      and every declaration is in the file it names, byte-identically.
//   2. The rule an example names exists in the section the example sits in:
//      the rule id is <language>#<section>#<ordinal>, and the ordinal is the
//      bullet's position among its section's bullets, in file order.
//   3. The corpus stays inside the caps the design sets: six examples per
//      file, fourteen code lines and twelve hundred characters per example,
//      twenty four hundred characters of examples per file, and one example
//      per rule family (one per section, one per rule).
//   4. No example carries a placeholder, a forbidden shape or a code line that
//      a reader would read as markdown.
//   5. Every example describes its API in the language's house form: a
//      docstring, a doc comment, `///`, Javadoc or TSDoc, sitting above the
//      item it documents.
//
// Two of those rules were refined on 2026-12-08, both because the corpus grew
// descriptions into it. Rule 4 no longer reads a doc comment's ` * `
// continuation lines as markdown — a Javadoc or TSDoc block is the house form
// for a multi-line description in two of the five languages, and the rule was
// forbidding the shape the corpus is meant to teach. Rule 5 now proves the
// description is ATTACHED to the item it documents (immediately above the
// declaration, or immediately under the `def` in Python) and accepts a
// declaration that is not exported, because a test's local `const` is a
// documented item too. Both refinements are baseline-neutral: the four
// described examples at the baseline are Python, Go and Rust, and neither
// refinement touches them.
//
// Rule 5 was refined once more on 2026-12-08, when the Java lane's file
// arrived. Java puts an item's annotations between its Javadoc and the item,
// the way Rust puts its attributes there, so the attachment now steps over
// `@Test` and the rest as well. And a Java description may sit above a
// METHOD, not only above a type: the rule now accepts a declaration line —
// a class, an interface, an enum, a record, or a method with its return type
// — and still rejects a statement, so `return order.get();` is not a
// declaration and a description cannot be attached to it. The refinement is
// baseline-neutral: it changes which Java line counts as a declaration, and
// the baseline had no described Java example.
//
// On 2026-12-09 the example lost its source: the meta line named the rule, the
// floor and the authority that states the rule, and the authority was a url.
// The rule and the floor are all a reader needs, and the corpus now names no
// outbound address at all. The gate says so twice over: the meta line must be
// the rule and the floor and nothing else, and the file must carry no url.
//
// The gate cannot prove that the code in an example is correct: Go and Rust
// have no runtime on this machine, so their examples cannot be executed here.
// Python 3.12 and a JDK 17 are present, so those two languages' examples CAN
// be executed — by the lanes, with probes of their own, and one of them found
// a false description this gate could not see (the gate proves shape, never
// behaviour). The corpus's own truth gate (test/craft-truth.test.mjs) covers
// the rules; the examples are bound to those rules, and this gate proves the
// binding.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  EXAMPLE_LANGUAGES,
  parseExampleAnomalies,
  parseExamples,
  parseFences,
  parseSections,
} from '../craft/parse-craft.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const read = (relative) => readFileSync(join(root, relative), 'utf8')

/** The three backticks a fence is written with. */
const FENCE = String.fromCharCode(96).repeat(3)

/**
 * The caps the design sets on the worked examples.
 *
 * Two caps moved on 2026-12-08, and both because every example now describes
 * its API: the per-file character cap 1800 -> 2400, because six described
 * examples need about 2000 characters and the five language files had only
 * 45-194 characters of headroom left; the per-example line cap 12 -> 14,
 * because the longest TypeScript example (10 lines) plus a four-line TSDoc
 * block and the three longest Go examples (12 lines) plus a two-line doc
 * comment both reach 14.
 */
const CAPS = {
  perFile: 6,
  perExampleLines: 14,
  perExampleChars: 1200,
  perFileChars: 2400,
}

/** The tokens an example must not carry. */
const PLACEHOLDERS = ['todo', 'fixme', 'foo', 'bar']

/** The prefixes a code line must not start with: a reader would read them as markdown. */
const FORBIDDEN_SHAPES = ['- ', '* ', '## ']

const map = JSON.parse(read('craft/craft-map.json'))
const declarations = map.examples ?? {}
const languageFiles = Object.entries(map.languages).map(([language, entry]) => ({
  language,
  file: String(entry.file).replace('./', ''),
}))
const craftFiles = [
  'skills/swarm-engineering/shared.md',
  'skills/swarm-engineering/developer.md',
  'skills/swarm-engineering/tester.md',
  'skills/swarm-engineering/reviewer.md',
  ...languageFiles.map((entry) => entry.file),
]

/** Every declaration, with the language it was declared under. */
const declared = []
for (const [language, entries] of Object.entries(declarations)) {
  for (const entry of entries) declared.push({ language, ...entry })
}

/** The text of every craft file, read once. */
const texts = new Map()
for (const file of craftFiles) texts.set(file, read(file))

let checks = 0
let failures = 0
const check = (label, fn) => {
  checks += 1
  let ok = false
  try {
    ok = fn() === true
  } catch (error) {
    failures += 1
    console.log(`FAIL  ${label} -> ${error.message}`)
    return
  }
  if (!ok) {
    failures += 1
    console.log(`FAIL  ${label}`)
  } else {
    console.log(`ok    ${label}`)
  }
}

/** The words of a text, so a token can be found as a word and not as a fragment. */
const words = (text) => text.split(/[^A-Za-z0-9_]+/).filter((part) => part !== '')

/** True when a line starts with one of the given prefixes. */
const startsWithAny = (line, prefixes) => {
  const text = line.trimStart()
  return prefixes.some((prefix) => text.startsWith(prefix))
}

/** The example block of an example, as the file carries it. */
const blockOf = (example) => [
  example.meta,
  `${FENCE}${example.tag}`,
  ...example.code,
  FENCE,
].join('\n')

// --- 1. the map declares the examples ----------------------------------------

check('the map declares an examples block', () => declarations !== null && typeof declarations === 'object')

check('every declared language is one the corpus knows', () => Object.keys(declarations)
  .every((language) => EXAMPLE_LANGUAGES.includes(language)))

check('every declaration names the file its language owns', () => declared.every((entry) => {
  const owned = languageFiles.find((candidate) => candidate.language === entry.language)
  return owned !== undefined && owned.file === entry.file
}))

check('every declaration names a rule id of the form <language>#<section>#<ordinal>', () => declared
  .every((entry) => typeof entry.rule === 'string' && /^[^#]+#[0-9]+#[0-9]+$/.test(entry.rule)))

// --- 2. every declaration is in the file it names ----------------------------

for (const entry of declared) {
  const label = entry.rule ?? 'an unnamed declaration'
  const text = texts.get(entry.file)
  const examples = text === undefined ? [] : parseExamples(text)
  const sections = text === undefined ? [] : parseSections(text)
  const example = examples.find((item) => item.rule === entry.rule && item.section === entry.section)

  check(`the file the declaration names is a shipped craft file: ${label}`, () => craftFiles.includes(entry.file))
  check(`the declaration names a file that exists: ${label}`, () => text !== undefined)
  check(`the example the declaration names is in the file: ${label}`, () => example !== undefined)
  // A check that reads the example reports its own failure, so one broken
  // example does not bury the reason it is broken under a hundred others.
  const withExample = (name, fn) => check(`${name}: ${label}`, () => {
    if (example === undefined) return false
    return fn() === true
  })
  withExample('the example is in the file byte-identically', () => text.includes(blockOf(example)))
  withExample('the declaration and the meta line agree on the language', () => example.language === entry.language)
  withExample('the declaration and the meta line agree on the rule', () => example.rule === entry.rule)
  withExample('the declaration and the meta line agree on the floor', () => example.floor === entry.floor)
  withExample('the meta line names the rule and the floor and nothing else', () => example.meta === `<!-- example: ${entry.rule} floor:${entry.floor} -->`)
  withExample('the example sits in the section the declaration names', () => example.section === entry.section)
  withExample('the fence carries the language tag', () => example.tag === entry.language
    && EXAMPLE_LANGUAGES.includes(example.tag))
  check(`the rule the example names exists in its section: ${label}`, () => {
    const section = sections.find((candidate) => candidate.number === entry.section)
    if (section === undefined) return false
    const ordinal = Number(entry.rule.split('#')[2])
    const bullet = section.bullets.find((candidate) => candidate.ordinal === ordinal)
    return bullet !== undefined && bullet.text.trim() !== ''
  })
  // A doc comment may use the ` * ` continuation lines its language's house
  // form uses, and a reader reads those as the comment they are. Outside a
  // comment the rule stands, because there a `* ` line really would read as
  // the document's own bullet.
  withExample('the code carries no forbidden shape', () => {
    let inComment = false
    return example.code.every((line) => {
      const text = line.trimStart()
      const opens = text.startsWith('/*')
      const closes = text.includes('*/')
      const inside = inComment || opens
      if (opens && !closes) inComment = true
      else if (closes) inComment = false
      return inside || !startsWithAny(line, FORBIDDEN_SHAPES)
    })
  })
  withExample('the code carries no placeholder token', () => {
    const tokens = words(example.code.join(' ')).map((word) => word.toLowerCase())
    return tokens.every((word) => !PLACEHOLDERS.includes(word) && !word.startsWith('your_'))
  })
  check(`the declared floor is a version: ${label}`, () => /^[0-9][0-9A-Za-z.+-]*$/.test(entry.floor))
  check(`the declaration carries no source: ${label}`, () => entry.source === undefined)
  withExample('the example stays inside the line cap', () => example.code.length <= CAPS.perExampleLines)
  withExample('the example stays inside the character cap', () => blockOf(example).length <= CAPS.perExampleChars)
}

// --- 3. every craft file stays inside the caps -------------------------------

for (const file of craftFiles) {
  const text = texts.get(file)
  const examples = parseExamples(text)
  const declaredHere = declared.filter((entry) => entry.file === file)

  check(`the file carries at most ${CAPS.perFile} examples: ${file}`, () => examples.length <= CAPS.perFile)
  check(`the file's examples stay inside the character cap: ${file}`, () => examples
    .reduce((total, example) => total + blockOf(example).length, 0) <= CAPS.perFileChars)
  check(`the file's examples sit in different sections: ${file}`, () => {
    const sections = examples.map((example) => example.section)
    return new Set(sections).size === sections.length
  })
  check(`the file's examples name different rules: ${file}`, () => {
    const rules = examples.map((example) => example.rule)
    return new Set(rules).size === rules.length
  })
  check(`the file carries no undeclared block: ${file}`, () => {
    if (parseFences(text).length !== parseExamples(text).length) return false
    return examples.every((example) => declaredHere.some((entry) => entry.rule === example.rule
      && entry.section === example.section))
  })
  check(`the file carries no malformed example meta line: ${file}`, () => parseExampleAnomalies(text).length === 0)
  // The example carries no url: the meta line names the rule and the floor and
  // nothing else, and the file itself names no outbound address. A rule that
  // can fail is worth more than a rule that cannot.
  check(`the file carries no outbound url: ${file}`, () => !/https?:\/\//.test(text))
}

// --- 4. the corpus and the declarations agree --------------------------------

check('every example in the corpus is declared', () => {
  for (const file of craftFiles) {
    for (const example of parseExamples(texts.get(file))) {
      const found = declared.some((entry) => entry.file === file
        && entry.rule === example.rule
        && entry.section === example.section)
      if (!found) return false
    }
  }
  return true
})

check('every declaration has an example', () => declared.every((entry) => {
  const text = texts.get(entry.file)
  if (text === undefined) return false
  return parseExamples(text).some((example) => example.rule === entry.rule
    && example.section === entry.section)
}))

check('the corpus carries at least one worked example', () => declared.length > 0)

// --- 5. every example describes its API --------------------------------------

/**
 * How each language says what the caller must know: the marker that opens the
 * description, the line that continues the comment it belongs to, and the
 * declaration the description has to be attached to.
 *
 * The attachment is checked, not assumed. A doc comment sits immediately above
 * its declaration; a Python docstring sits immediately under its `def` or
 * `class`, or at the head of the block when the block is a module. Every
 * description in an example has to be attached to something — a description
 * that floats at the top of a block documents nothing.
 *
 * Two languages need a little care. Python's docstring opens and closes with
 * the same delimiter, so the descriptions are the blocks between the pairs.
 * Rust puts an item's attributes between its doc comment and its `fn`, so the
 * attributes are stepped over.
 */
const DESCRIBES = {
  python: {
    opens: /^\s*"""/,
    comment: null,
    python: true,
    above: /^\s*(async\s+)?(def|class)\b/,
  },
  go: {
    opens: /^\s*\/\/[^\/]/,
    comment: /^\s*\/\//,
    above: /^\s*(func|type|var|const)\b/,
  },
  rust: {
    opens: /^\s*\/\/\/\s*\S/,
    comment: /^\s*\/\/\//,
    above: /^\s*(pub |fn |struct |enum |trait |impl )/,
  },
  java: {
    opens: /^\s*\/\*\*/,
    comment: /^\s*\*/,
    above: /^\s*(?:(?:public|private|protected|static|final|abstract|synchronized|native|default|strictfp|sealed|non-sealed)\s+)*(?:(?:class|interface|enum|record|@interface)\s+\w+|(?:[A-Z]\w*|\w+)\s+\w+\s*\()/,
  },
  typescript: {
    opens: /^\s*\/\*\*/,
    comment: /^\s*\*/,
    above: /^\s*(export\s+)?(const|let|var|function|class|async|type|interface|enum)\b/,
  },
}

/** The indexes of the code lines where a description starts. */
const descriptionStarts = (code, shape) => {
  if (shape.python !== true) {
    return code
      .map((line, index) => (shape.opens.test(line) ? index : -1))
      .filter((index) => index !== -1)
  }
  // Python's docstring opens and closes with the same delimiter, so the
  // descriptions are the blocks between the pairs.
  const found = []
  let open = -1
  code.forEach((line, index) => {
    const count = (line.match(/"""/g) ?? []).length
    if (count === 0) return
    if (count >= 2) {
      found.push(index)
      return
    }
    if (open === -1) open = index
    else {
      found.push(open)
      open = -1
    }
  })
  if (open !== -1) found.push(open)
  return found
}

/** The line a doc comment's description sits above: the one below the comment. */
const attachedBelow = (code, opens, shape) => {
  let end = opens
  while (end + 1 < code.length && shape.comment.test(code[end + 1])) end += 1
  let next = end + 1
  // Rust puts an item's attributes between its doc comment and the item, and
  // Java puts an item's annotations there. Both are modifiers of the item
  // below them, so the description above them documents that item.
  while (next < code.length && (/^\s*#\[/.test(code[next]) || /^\s*@\w/.test(code[next]))) next += 1
  return code[next] ?? ''
}

for (const entry of declared) {
  const label = entry.rule ?? 'an unnamed declaration'
  const text = texts.get(entry.file)
  const shape = DESCRIBES[entry.language]
  check(`the example describes its api: ${label}`, () => {
    if (shape === undefined || text === undefined) return false
    const example = parseExamples(text)
      .find((item) => item.rule === entry.rule && item.section === entry.section)
    if (example === undefined) return false
    const described = descriptionStarts(example.code, shape)
    if (described.length === 0) return false
    return described.every((opens) => {
      if (shape.comment === null) {
        // Python: under the def or class it documents, or at the head of the
        // block when the block is a module.
        if (opens === 0) return true
        return shape.above.test(example.code[opens - 1] ?? '')
      }
      return shape.above.test(attachedBelow(example.code, opens, shape))
    })
  })
}

console.log(`SUITE CHECKS: ${checks}`)
if (failures > 0) {
  console.log(`FAILURES: ${failures}`)
  process.exit(1)
}
