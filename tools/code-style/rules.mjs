/**
 * The rule table of the style measurement, and the check that anchors it.
 *
 * The corpus's style rules are prose, and the corpus is the authority: every
 * text in `RULES` and `NOT_DECIDED` is copied byte for byte from the bullet
 * `craft/parse-craft.mjs` reads out of the corpus. The copy is not a claim,
 * it is a citation, and the anchoring check proves it at run time — the tool
 * re-reads the corpus and refuses to measure if a rule it implements has
 * moved. A measurement against a rule that no longer exists is a lie.
 *
 * The rule id is `<language>#<section>#<ordinal>`, the same form the craft's
 * own example markers use, so a reader can go to the corpus file, the
 * section and the bullet and read the sentence the finding is about.
 *
 * This module holds data and one check. It reads no argument, prints
 * nothing, writes nothing and decides nothing about an implementation:
 * `detectors.mjs` decides, `check.mjs` reports.
 *
 * The texts are the parser's bullet text — a bullet that the corpus wraps
 * over several lines is one bullet, and the parser joins the continuation
 * lines with a single space. `verifyAnchors` collapses whitespace on both
 * sides before it compares, so a re-wrap of the corpus is not drift.
 */

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { parseSections } from '../../craft/parse-craft.mjs'

/** The directory this module sits in: `<plugin root>/tools/code-style`. */
const HERE = dirname(fileURLToPath(import.meta.url))

/** The plugin root, two levels above `tools/code-style/`: the corpus's own directory. */
const DEFAULT_CRAFT_DIR = join(HERE, '..', '..')

/** The corpus directory's own layout, below the craft root the tool is given. */
const CRAFT_SUBPATH = ['skills', 'swarm-engineering', 'languages']

/**
 * The languages the corpus carries a rule set for.
 *
 * `extensions` are the file extensions the measurement reads; `craft` is the
 * corpus file the rules come from; `section` is the section the style rules
 * live in. The corpus carries no rule set for JavaScript, and the tool says
 * so rather than borrowing another language's rules.
 */
export const LANGUAGES = {
  python: { extensions: ['.py'], craft: 'python.md', section: 15 },
  java: { extensions: ['.java'], craft: 'java.md', section: 15 },
  go: { extensions: ['.go'], craft: 'go.md', section: 15 },
  typescript: { extensions: ['.ts', '.tsx'], craft: 'typescript.md', section: 15 },
  rust: { extensions: ['.rs'], craft: 'rust.md', section: 15 },
}

/**
 * The decided rules.
 *
 * `text` is the corpus sentence, byte for byte. `decides` names the clause
 * of the rule the check decides — the tool decides one clause of a rule at a
 * time, and the rest of the rule stays open. What stays open is the design's
 * fourth column, and it is not repeated here: the report names what was not
 * measured.
 *
 * A row also names its oracle: `compiler` when the compiler decides the row's
 * clause, `text` when the shape of the line does.
 */
export const RULES = [
  {
    id: 'python#15#1',
    language: 'python',
    text: 'PEP 8: `snake_case` for functions and variables, `PascalCase` for classes, `UPPER_CASE` for constants.',
    decides: 'the declarations the compiler bound are named by their kind, except at module scope, where the name decides: a function is snake_case, a class is PascalCase, and a module-scope name in the constant form is the constant and passes, while any other module-scope name is a variable and is snake_case',
    oracle: 'compiler',
  },
  {
    id: 'python#15#2',
    language: 'python',
    text: 'One leading underscore marks a name as internal. Two are name mangling, and are almost never what you meant.',
    decides: 'a `def` or `class` name that starts with two underscores and is not a dunder (`__init__`, `__enter__`, …) is flagged',
    oracle: 'text',
  },
  {
    id: 'python#15#3',
    language: 'python',
    text: 'A module docstring says what the module is for. A function docstring says what the caller must know — the contract, not the type, which the signature already carries.',
    decides: 'the module carries a docstring (its first statement is a string literal); every public top-level `def` (name not starting with `_`) carries one (its first statement in the body is a string literal)',
    oracle: 'text',
  },
  {
    id: 'typescript#15#1',
    language: 'typescript',
    text: '`camelCase` for values and functions, `PascalCase` for types and classes.',
    decides: 'a `function` name and a `const`/`let`/`var` bound to a function is camelCase; a `class`, `interface`, `type` or `enum` name is PascalCase',
    oracle: 'text',
  },
  {
    id: 'typescript#15#3',
    language: 'typescript',
    text: 'A doc comment says what the caller must know: the contract, the arguments, the return value.',
    decides: 'an exported `function` carries a doc comment (a `/** … */` block, or a `//` line, immediately above it)',
    oracle: 'text',
  },
  {
    id: 'java#15#1',
    language: 'java',
    text: '`camelCase` for methods and fields, `PascalCase` for types, `UPPER_SNAKE_CASE` for `static final` constants.',
    decides: "the declarations the compiler bound are named by their kind: a method or a field is camelCase, a type is PascalCase, a `static final` constant is `UPPER_SNAKE_CASE`; a name that holds an underscore in a method or a field is `java#15#2`'s violation and not this one's, and a type that holds an underscore is this one's violation and not `java#15#2`'s",
    oracle: 'compiler',
  },
  {
    id: 'java#15#2',
    language: 'java',
    text: 'No underscores in method or field names, except the constants.',
    decides: 'a method or a field the compiler bound holds an underscore; the constants are exempt',
    oracle: 'compiler',
  },
  {
    id: 'java#15#3',
    language: 'java',
    text: 'Javadoc on the public surface: the parameters, the return value, the failure modes.',
    decides: 'a public method or a public type carries the javadoc the compiler attributes to it, and carries none when the compiler attributes none',
    oracle: 'compiler',
  },
  {
    id: 'go#15#1',
    language: 'go',
    text: '`CamelCase` exported, `camelCase` unexported; initialisms all caps: `UserID`.',
    decides: 'the names the compiler bound hold no underscore, and an exported one starts with an uppercase letter',
    oracle: 'compiler',
  },
  {
    id: 'go#15#2',
    language: 'go',
    text: 'A package name is one short lowercase word, no underscore, no `util`.',
    decides: "the `package` clause's name is one lowercase word without an underscore, and is not `util`",
    oracle: 'text',
  },
  {
    id: 'go#15#3',
    language: 'go',
    text: 'A doc comment starts with the name it documents: "ParseConfig reads the file.".',
    decides: 'a declaration that HAS a doc comment carries one whose first word is the identifier; the corpus carries no Go clause for a declaration with no doc, so an answer that attributes no doc decides nothing here',
    oracle: 'compiler',
  },
  {
    id: 'go#15#5',
    language: 'go',
    text: 'The receiver name is the same on every method of a type, pointer or value.',
    decides: "over a type's whole method set, across the files its methods live in, the first method establishes the receiver name, a later method that differs is the one finding, and the finding names the type",
    oracle: 'compiler',
  },
  {
    id: 'go#15#6',
    language: 'go',
    text: 'Named fields over embedding: an embedded struct hides where fields came from.',
    decides: 'a struct definition that embeds another type (a field line with no field name) is flagged',
    oracle: 'text',
  },
  {
    id: 'rust#15#1',
    language: 'rust',
    text: '`snake_case` for functions and variables, `CamelCase` for types and traits, `SCREAMING_SNAKE_CASE` for `const` and `static`.',
    decides: 'an `fn` name is snake_case; a `struct`, `enum`, `trait` or `type` name is CamelCase; a `const` or `static` name is `SCREAMING_SNAKE_CASE`',
    oracle: 'text',
  },
  {
    id: 'rust#15#3',
    language: 'rust',
    text: '`///` is the doc comment and the published documentation; `//!` is the module documentation. `#![warn(missing_docs)]` for a library.',
    decides: 'a `pub` item (`fn`, `struct`, `enum`, `trait`, `const`, `static`) carries a `///` doc comment above it',
    oracle: 'text',
  },
  {
    id: 'shared#3#66',
    language: 'shared',
    text: 'Delete commented-out code. It is a bug with a comment attached.',
    decides: 'a comment whose text parses as a program of the language carries code — the compiler says so',
    oracle: 'compiler',
  },
  {
    id: 'shared#3#67',
    language: 'shared',
    text: 'Keep the docstring true. A stale docstring is worse than a missing one.',
    decides: 'the parameters a docstring names are the parameters the signature has, and the return the docstring promises is the return the signature declares',
    oracle: 'compiler',
  },
]

/**
 * The rules the tool leaves open.
 *
 * Every rule here is named in the report's not-measured section, with the
 * reason it was not decided: the rule asks for a judgement, the rule asks for
 * a language toolchain, or the rule asks about a file the corpus has no rule
 * set for. `text` is the corpus sentence, byte for byte.
 */
export const NOT_DECIDED = [
  {
    id: 'shared#3#63',
    text: 'Names carry intent: `total_tokens`, not `n2`.',
    reason: "a name's intent is not decidable from the name",
  },
  {
    id: 'shared#3#64',
    text: 'A comment explains why; the code says what.',
    reason: 'the why is not decidable from the text',
  },
  {
    id: 'shared#3#65',
    text: 'A docstring says what the caller must know: the contract, the arguments, the return value, the failure modes.',
    reason: 'the presence of a docstring is decided per language; what it says is decided under `shared#3#67`',
  },
  {
    id: 'python#15#4',
    text: 'Keep the docstring next to the code it describes, and keep it true.',
    reason: "the docstring's truth is decided under `shared#3#67`; its presence under `python#15#3`",
  },
  {
    id: 'typescript#15#2',
    text: '`UPPER_SNAKE_CASE` for module constants; `T`, `U`, `V` for type parameters.',
    reason: 'which module-level bindings are constants is not decidable from the text',
  },
  {
    id: 'typescript#15#4',
    text: 'The types already carry the shape; the doc comment carries the failure modes.',
    reason: 'the failure modes are not decidable from the text',
  },
  {
    id: 'typescript#15#5',
    text: 'A comment explains why; the code says what. Delete commented-out code.',
    reason:
      'the commented-out code is decided under `shared#3#66` for the languages the compiler serves; the why is not decidable from the text',
  },
  {
    id: 'typescript#15#6',
    text: 'The formatter and the type-aware linter are the record: `prettier --check` runs in CI.',
    reason: "the formatter's verdict is CI's, not this tool's",
  },
  {
    id: 'java#15#4',
    text: '`@param`, `@return`, `@throws` on the public surface; doclint must pass.',
    reason: "doclint's verdict is the JDK's",
  },
  {
    id: 'java#15#5',
    text: 'A comment explains why; the code says what. Delete commented-out code.',
    reason:
      'the commented-out code is decided under `shared#3#66`; the why is not decidable from the text',
  },
  {
    id: 'go#15#4',
    text: 'A comment says why, the code says what; delete commented-out code.',
    reason:
      'the commented-out code is decided under `shared#3#66`; the why is not decidable from the text',
  },
  {
    id: 'go#15#7',
    text: '`gofmt` is the style of record — its output beats a reviewer\'s taste.',
    reason: "gofmt's verdict is CI's",
  },
  {
    id: 'rust#15#2',
    text: '`rustfmt` is the format of record (`cargo fmt --check` to verify) and `clippy` the lint of record (`cargo clippy --all-targets -- -D warnings`).',
    reason: "the tools' verdicts are CI's",
  },
  {
    id: 'rust#15#4',
    text: 'A doc comment says what the caller must know: the contract, the failure modes, the panics.',
    reason: 'the failure modes are not decidable from the text',
  },
]

/**
 * Read the corpus's style rules.
 *
 * The corpus is read from the plugin root, two levels above `tools/`, unless
 * another craft directory is named: `STYLE_CHECK_CRAFT_DIR` points the tool
 * at a copy, and the gate uses it to prove the drift path. An explicit
 * argument wins over the environment, so a caller that resolves the variable
 * itself and one that does not both get the same corpus.
 *
 * @param {string} [craftDir] - the plugin root that holds `skills/`.
 * @returns {Map<string, string>} the corpus's section-15 bullets, keyed
 *   `<language>#15#<ordinal>`.
 */
export function loadCorpus(craftDir = process.env.STYLE_CHECK_CRAFT_DIR ?? DEFAULT_CRAFT_DIR) {
  const corpus = new Map()
  for (const [language, spec] of Object.entries(LANGUAGES)) {
    const path = join(craftDir, ...CRAFT_SUBPATH, spec.craft)
    let markdown
    try {
      markdown = readFileSync(path, 'utf8')
    } catch (error) {
      throw new Error(`the corpus cannot be read: ${path} (${error.message})`)
    }
    const section = parseSections(markdown).find((entry) => entry.number === spec.section)
    if (section === undefined) continue
    for (const bullet of section.bullets) {
      corpus.set(`${language}#${spec.section}#${bullet.ordinal}`, bullet.text)
    }
  }
  for (const bullet of sharedBullets(craftDir)) {
    corpus.set(`shared#3#${bullet.ordinal}`, bullet.text)
  }
  return corpus
}

/**
 * The shared craft file's bullets — the clauses that hold in every language.
 *
 * The shared file is read from the corpus under test when that corpus carries
 * one.  A corpus that carries only the language rule sets keeps the tool's own
 * shared clauses, so a copy of the corpus still measures; a shared clause that
 * moved in a corpus that carries the file is still drift.
 *
 * @param {string} craftDir - the plugin root that holds `skills/`.
 * @returns {object[]} the section's bullets.
 */
function sharedBullets(craftDir) {
  let markdown
  try {
    markdown = readFileSync(join(craftDir, 'skills', 'swarm-engineering', 'shared.md'), 'utf8')
  } catch {
    try {
      markdown = readFileSync(
        join(DEFAULT_CRAFT_DIR, 'skills', 'swarm-engineering', 'shared.md'),
        'utf8',
      )
    } catch {
      return []
    }
  }
  // the shared file's section 3 — the pieces that hold in every language
  const section = parseSections(markdown).find((entry) => entry.number === 3)
  if (section === undefined) return []
  return section.bullets
}

/**
 * Collapse a text the way the anchoring check compares two texts.
 * @param {string} text - the text.
 * @returns {string} the text with runs of whitespace collapsed and trimmed.
 */
const collapse = (text) => String(text ?? '').replace(/\s+/g, ' ').trim()

/**
 * Prove that every rule the tool implements is still the corpus's rule.
 *
 * A rule that is missing from the corpus, or whose text differs, is drift:
 * the corpus has moved and the tool must refuse to measure. Drift is a
 * report, not an exception — the caller prints it and exits 2.
 *
 * @param {Map<string, string>|object} corpus - the corpus, as `loadCorpus`
 *   returns it.
 * @param {object[]} [rules] - the rules to check; `RULES` by default.
 * @returns {{ok: true}|{ok: false, drift: {id: string, expected: string, found: string|null}[]}}
 *   the verdict, and the drifted rules when there are any. `found` is null
 *   for a rule the corpus does not carry at all.
 */
export function verifyAnchors(corpus, rules = RULES) {
  const lookup = corpus instanceof Map
    ? (id) => corpus.get(id)
    : (id) => (corpus === null || corpus === undefined ? undefined : corpus[id])
  const drift = []
  for (const rule of rules) {
    const found = lookup(rule.id)
    if (found === undefined) {
      drift.push({ id: rule.id, expected: rule.text, found: null })
      continue
    }
    if (collapse(rule.text) !== collapse(found)) {
      drift.push({ id: rule.id, expected: rule.text, found })
    }
  }
  if (drift.length === 0) return { ok: true }
  return { ok: false, drift }
}
