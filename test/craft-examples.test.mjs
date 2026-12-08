// The gate for the worked examples the craft files carry.
//
// A worked example is a meta line and a fenced block: the meta line names the
// rule the example demonstrates, the version floor the code needs and the
// authority that states the rule; the block below it carries code and nothing
// else.
//
//   <!-- example: python#15#3 floor:3.9 source:https://peps.python.org/pep-0257/ -->
//   ```python
//   ...
//   ```
//
// The gate proves four things.
//
//   1. Every example a craft file carries is declared in craft/craft-map.json,
//      and every declaration is in the file it names, byte-identically.
//   2. The rule an example names exists in the section the example sits in:
//      the rule id is <language>#<section>#<ordinal>, and the ordinal is the
//      bullet's position among its section's bullets, in file order.
//   3. The corpus stays inside the caps the design sets: six examples per
//      file, twelve code lines and twelve hundred characters per example,
//      eighteen hundred characters of examples per file, and one example per
//      rule family (one per section, one per rule).
//   4. No example carries a placeholder, a forbidden shape or a code line that
//      a reader would read as markdown.
//
// The gate cannot prove that the code in an example is correct: there is no
// Python, Java, Go or Rust runtime on this machine. It proves the shape, the
// binding and the caps. The corpus's own truth gate (test/craft-truth.test.mjs)
// covers the rules; the examples are bound to those rules, and this gate
// proves the binding.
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

/** The caps the design sets on the worked examples. */
const CAPS = {
  perFile: 6,
  perExampleLines: 12,
  perExampleChars: 1200,
  perFileChars: 1800,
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
  withExample('the declaration and the meta line agree on the source', () => example.source === entry.source)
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
  withExample('the code carries no forbidden shape', () => example.code
    .every((line) => !startsWithAny(line, FORBIDDEN_SHAPES)))
  withExample('the code carries no placeholder token', () => {
    const tokens = words(example.code.join(' ')).map((word) => word.toLowerCase())
    return tokens.every((word) => !PLACEHOLDERS.includes(word) && !word.startsWith('your_'))
  })
  check(`the declared floor is a version: ${label}`, () => /^[0-9][0-9A-Za-z.+-]*$/.test(entry.floor))
  check(`the declared source is an https url: ${label}`, () => /^https:\/\/\S+$/.test(entry.source))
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

console.log(`SUITE CHECKS: ${checks}`)
if (failures > 0) {
  console.log(`FAILURES: ${failures}`)
  process.exit(1)
}
