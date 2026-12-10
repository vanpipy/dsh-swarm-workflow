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
 */
export const RULES = [
  {
    id: 'python#15#1',
    language: 'python',
    text: 'PEP 8: `snake_case` for functions and variables, `PascalCase` for classes, `UPPER_CASE` for constants.',
    decides: 'a `def` name is snake_case; a `class` name is PascalCase (no underscore)',
  },
  {
    id: 'python#15#2',
    language: 'python',
    text: 'One leading underscore marks a name as internal. Two are name mangling, and are almost never what you meant.',
    decides: 'a `def` or `class` name that starts with two underscores and is not a dunder (`__init__`, `__enter__`, …) is flagged',
  },
  {
    id: 'python#15#3',
    language: 'python',
    text: 'A module docstring says what the module is for. A function docstring says what the caller must know — the contract, not the type, which the signature already carries.',
    decides: 'the module carries a docstring (its first statement is a string literal); every public top-level `def` (name not starting with `_`) carries one (its first statement in the body is a string literal)',
  },
  {
    id: 'typescript#15#1',
    language: 'typescript',
    text: '`camelCase` for values and functions, `PascalCase` for types and classes.',
    decides: 'a `function` name and a `const`/`let`/`var` bound to a function is camelCase; a `class`, `interface`, `type` or `enum` name is PascalCase',
  },
  {
    id: 'typescript#15#3',
    language: 'typescript',
    text: 'A doc comment says what the caller must know: the contract, the arguments, the return value.',
    decides: 'an exported `function` carries a doc comment (a `/** … */` block, or a `//` line, immediately above it)',
  },
  {
    id: 'java#15#1',
    language: 'java',
    text: '`camelCase` for methods and fields, `PascalCase` for types, `UPPER_SNAKE_CASE` for `static final` constants.',
    decides: 'a method name is camelCase; a class, interface or enum name is PascalCase; a `static final` field name is `UPPER_SNAKE_CASE`',
  },
  {
    id: 'java#15#2',
    language: 'java',
    text: 'No underscores in method or field names, except the constants.',
    decides: 'a method or field name containing `_` is flagged; a `static final` field is exempt',
  },
  {
    id: 'java#15#3',
    language: 'java',
    text: 'Javadoc on the public surface: the parameters, the return value, the failure modes.',
    decides: 'a public method or a public type carries a `/** … */` block immediately above it',
  },
  {
    id: 'go#15#1',
    language: 'go',
    text: '`CamelCase` exported, `camelCase` unexported; initialisms all caps: `UserID`.',
    decides: 'an identifier holds no underscore, and an exported one starts with an uppercase letter',
  },
  {
    id: 'go#15#2',
    language: 'go',
    text: 'A package name is one short lowercase word, no underscore, no `util`.',
    decides: "the `package` clause's name is one lowercase word without an underscore, and is not `util`",
  },
  {
    id: 'go#15#3',
    language: 'go',
    text: 'A doc comment starts with the name it documents: "ParseConfig reads the file.".',
    decides: 'an exported `func`, `type`, `const` or `var` carries a doc comment whose first word is the identifier',
  },
  {
    id: 'go#15#5',
    language: 'go',
    text: 'The receiver name is the same on every method of a type, pointer or value.',
    decides: 'within one receiver type, every method names the receiver the same way',
  },
  {
    id: 'go#15#6',
    language: 'go',
    text: 'Named fields over embedding: an embedded struct hides where fields came from.',
    decides: 'a struct definition that embeds another type (a field line with no field name) is flagged',
  },
  {
    id: 'rust#15#1',
    language: 'rust',
    text: '`snake_case` for functions and variables, `CamelCase` for types and traits, `SCREAMING_SNAKE_CASE` for `const` and `static`.',
    decides: 'an `fn` name is snake_case; a `struct`, `enum`, `trait` or `type` name is CamelCase; a `const` or `static` name is `SCREAMING_SNAKE_CASE`',
  },
  {
    id: 'rust#15#3',
    language: 'rust',
    text: '`///` is the doc comment and the published documentation; `//!` is the module documentation. `#![warn(missing_docs)]` for a library.',
    decides: 'a `pub` item (`fn`, `struct`, `enum`, `trait`, `const`, `static`) carries a `///` doc comment above it',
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
    reason: 'the presence of a docstring is decided per language; what it says is not',
  },
  {
    id: 'shared#3#66',
    text: 'Delete commented-out code. It is a bug with a comment attached.',
    reason: "telling code from a comment needs the language's grammar",
  },
  {
    id: 'shared#3#67',
    text: 'Keep the docstring true. A stale docstring is worse than a missing one.',
    reason: 'truth is not decidable from the text',
  },
  {
    id: 'python#15#4',
    text: 'Keep the docstring next to the code it describes, and keep it true.',
    reason: 'truth is not decidable from the text',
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
    reason: 'as `shared#3#64` and `shared#3#66`',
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
    reason: 'as `shared#3#64` and `shared#3#66`',
  },
  {
    id: 'go#15#4',
    text: 'A comment says why, the code says what; delete commented-out code.',
    reason: 'as `shared#3#64` and `shared#3#66`',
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
  return corpus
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
