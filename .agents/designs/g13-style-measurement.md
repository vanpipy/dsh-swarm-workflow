# G13 — the style measurement

Status: design of record, 2026-12-09 (round G13, ledger row `global-design r18`).

**Amended 2026-12-09 (round G13, after the rule-table lane read the corpus): three corpus texts in §2 and §2.1 are corrected to the corpus's own words.** The table had dropped the code-span backticks and an `and` in `java#15#1`, had missed the sentence's final period in `go#15#3`, and had written a sentence of its own for `rust#15#2` that the corpus does not carry. The corpus is the text the tool anchors to, so the corpus wins in all three, and the tool's rule table (`tools/code-style/rules.mjs`) holds the corpus's words already. The decided clauses and the reasons stay as they were written.

**Amended 2026-12-10 (the user's instruction, m12990: *"collect them as tools/code-style/*"*): the three modules live in one directory.** The paths in this design are the paths the modules now stand at: `tools/code-style/rules.mjs`, `tools/code-style/detectors.mjs`, `tools/code-style/check.mjs`. The names inside the directory drop the `style-` prefix, because the directory already carries the subject — the same shape the task-graph tools follow (`tools/task-graph/derive.mjs`, `tools/task-graph/cli.mjs`). The collection moves three files and changes no line of any of them: the rule table's texts, the detectors' decisions, the command line's report and exit codes are exactly as §2, §3 and §4 wrote them. The suite keeps its own name (`test/style-check.test.mjs`), because the user named the tools directory and the suite is not a tool.

Instruction: the user's, m12240: *"remove tools/corpus-bench.mjs too, and we need a tool to
measure the code style of an implementation created by a developer/lane."*

Two things happen in this round, and they are separate pieces of work with separate files:

- **Part A — the harness is withdrawn.** `tools/corpus-bench.mjs` and everything that exists
  only to feed it go with it: the suite that held it still, the pair file, the generator that
  materialised the pairs, and the `.gitattributes` stanza that pinned the pair file byte for
  byte. The records that describe the harness are amended in place with the date; they are not
  deleted, because a record of a thing that was true stays true (the G12 precedent).
- **Part B — the style measurement is built.** A tool that takes an implementation and reports
  on its code style, measured against the corpus's own style rules.

The G11 design said the corpus is a benchmark: the harness measured *the corpus* against
clauses. This round measures *an implementation* against the corpus's *style* rules. The
benchmark is gone; the measurement replaces it.

## 1. What the measurement decides, and what it does not

The corpus's style rules are prose. Most of a rule is a judgement ("a comment explains why"),
and a judgement is not a measurement. The tool therefore decides **one clause of a rule at a
time**, says which clause it decided, and names every rule it did not decide. This is the
plugin's own rule about instruments: report counts, name what you did not measure.

Three properties hold for every decided rule:

1. **The rule is addressable.** A finding cites the corpus rule id (`python#15#1`), so a reader
   can go to `skills/swarm-engineering/languages/python.md`, section 15, bullet 1 and read the
   sentence the finding is about.
2. **The rule text is anchored.** The tool re-reads the corpus at run time and compares the
   text it recorded against the text the corpus carries. If a rule moved, the tool refuses to
   measure and exits 2. A measurement against a rule that no longer exists is a lie.
3. **The rule is decided mechanically.** The decision is made from the file's text alone, with
   no language toolchain. A rule that needs `gofmt`, `rustfmt`, `prettier`, `doclint` or a
   compiler is not decided here; the formatter's verdict is the record, and CI holds that.

The rule id form is `<language>#<section>#<ordinal>`, the same form the craft's example markers
use. The ordinal is the bullet's index inside its section, as `craft/parse-craft.mjs`
(`parseSections`) computes it.

## 2. The decided rules

The corpus text is copied verbatim from the corpus files into the tool's rule table. The
anchoring check in §3 compares that copy against the corpus at run time, so a wrong copy is
caught the first time the tool runs.

### Python — `skills/swarm-engineering/languages/python.md` §15

| id | corpus text | what the check decides | what stays open |
| --- | --- | --- | --- |
| `python#15#1` | PEP 8: `snake_case` for functions and variables, `PascalCase` for classes, `UPPER_CASE` for constants. | a `def` name is snake_case; a `class` name is PascalCase (no underscore) | the naming of variables; which module-level names are constants |
| `python#15#2` | One leading underscore marks a name as internal. Two are name mangling, and are almost never what you meant. | a `def` or `class` name that starts with two underscores and is not a dunder (`__init__`, `__enter__`, …) is flagged | how the name is used |
| `python#15#3` | A module docstring says what the module is for. A function docstring says what the caller must know — the contract, not the type, which the signature already carries. | the module carries a docstring (its first statement is a string literal); every public top-level `def` (name not starting with `_`) carries one (its first statement in the body is a string literal) | what the docstring says; methods; nested functions |

### TypeScript — `skills/swarm-engineering/languages/typescript.md` §15

| id | corpus text | what the check decides | what stays open |
| --- | --- | --- | --- |
| `typescript#15#1` | `camelCase` for values and functions, `PascalCase` for types and classes. | a `function` name and a `const`/`let`/`var` bound to a function is camelCase; a `class`, `interface`, `type` or `enum` name is PascalCase | variable naming in general |
| `typescript#15#3` | A doc comment says what the caller must know: the contract, the arguments, the return value. | an exported `function` carries a doc comment (a `/** … */` block, or a `//` line, immediately above it) | what the doc comment says |

### Java — `skills/swarm-engineering/languages/java.md` §15

| id | corpus text | what the check decides | what stays open |
| --- | --- | --- | --- |
| `java#15#1` | `camelCase` for methods and fields, `PascalCase` for types, `UPPER_SNAKE_CASE` for `static final` constants. | a method name is camelCase; a class, interface or enum name is PascalCase; a `static final` field name is `UPPER_SNAKE_CASE` | which fields are constants when the modifier is absent |
| `java#15#2` | No underscores in method or field names, except the constants. | a method or field name containing `_` is flagged; a `static final` field is exempt | nothing |
| `java#15#3` | Javadoc on the public surface: the parameters, the return value, the failure modes. | a public method or a public type carries a `/** … */` block immediately above it | what the Javadoc says; whether the parameters are documented |

### Go — `skills/swarm-engineering/languages/go.md` §15

| id | corpus text | what the check decides | what stays open |
| --- | --- | --- | --- |
| `go#15#1` | `CamelCase` exported, `camelCase` unexported; initialisms all caps: `UserID`. | an identifier holds no underscore, and an exported one starts with an uppercase letter | the initialism rule: the corpus names no list of initialisms |
| `go#15#2` | A package name is one short lowercase word, no underscore, no `util`. | the `package` clause's name is one lowercase word without an underscore, and is not `util` | how short is short |
| `go#15#3` | A doc comment starts with the name it documents: "ParseConfig reads the file.". | an exported `func`, `type`, `const` or `var` carries a doc comment whose first word is the identifier | the rest of the doc comment |
| `go#15#5` | The receiver name is the same on every method of a type, pointer or value. | within one receiver type, every method names the receiver the same way | nothing |
| `go#15#6` | Named fields over embedding: an embedded struct hides where fields came from. | a struct definition that embeds another type (a field line with no field name) is flagged | nothing |

### Rust — `skills/swarm-engineering/languages/rust.md` §15

| id | corpus text | what the check decides | what stays open |
| --- | --- | --- | --- |
| `rust#15#1` | `snake_case` for functions and variables, `CamelCase` for types and traits, `SCREAMING_SNAKE_CASE` for `const` and `static`. | an `fn` name is snake_case; a `struct`, `enum`, `trait` or `type` name is CamelCase; a `const` or `static` name is `SCREAMING_SNAKE_CASE` | variable naming in general |
| `rust#15#3` | `///` is the doc comment and the published documentation; `//!` is the module documentation. `#![warn(missing_docs)]` for a library. | a `pub` item (`fn`, `struct`, `enum`, `trait`, `const`, `static`) carries a `///` doc comment above it | whether the crate is a library, and whether it carries `#![warn(missing_docs)]` |

Fifteen decided rules.

### 2.1 The rules the tool leaves open

These are named in the report's **not measured** section, each with the reason it was not
decided. The reason is one of three: the rule asks for a judgement, the rule asks for a
language toolchain, or the rule asks about a file the corpus has no rule set for.

| id | corpus text | why it is not decided |
| --- | --- | --- |
| `shared#3#63` | Names carry intent: `total_tokens`, not `n2`. | a name's intent is not decidable from the name |
| `shared#3#64` | A comment explains why; the code says what. | the why is not decidable from the text |
| `shared#3#65` | A docstring says what the caller must know: the contract, the arguments, the return value, the failure modes. | the presence of a docstring is decided per language; what it says is not |
| `shared#3#66` | Delete commented-out code. It is a bug with a comment attached. | telling code from a comment needs the language's grammar |
| `shared#3#67` | Keep the docstring true. A stale docstring is worse than a missing one. | truth is not decidable from the text |
| `python#15#4` | Keep the docstring next to the code it describes, and keep it true. | truth is not decidable from the text |
| `typescript#15#2` | `UPPER_SNAKE_CASE` for module constants; `T`, `U`, `V` for type parameters. | which module-level bindings are constants is not decidable from the text |
| `typescript#15#4` | The types already carry the shape; the doc comment carries the failure modes. | the failure modes are not decidable from the text |
| `typescript#15#5` | A comment explains why; the code says what. Delete commented-out code. | as `shared#3#64` and `shared#3#66` |
| `typescript#15#6` | The formatter and the type-aware linter are the record: `prettier --check` runs in CI. | the formatter's verdict is CI's, not this tool's |
| `java#15#4` | `@param`, `@return`, `@throws` on the public surface; doclint must pass. | doclint's verdict is the JDK's |
| `java#15#5` | A comment explains why; the code says what. Delete commented-out code. | as `shared#3#64` and `shared#3#66` |
| `go#15#4` | A comment says why, the code says what; delete commented-out code. | as `shared#3#64` and `shared#3#66` |
| `go#15#7` | `gofmt` is the style of record — its output beats a reviewer's taste. | gofmt's verdict is CI's |
| `rust#15#2` | `rustfmt` is the format of record (`cargo fmt --check` to verify) and `clippy` the lint of record (`cargo clippy --all-targets -- -D warnings`). | the tools' verdicts are CI's |
| `rust#15#4` | A doc comment says what the caller must know: the contract, the failure modes, the panics. | the failure modes are not decidable from the text |

Every other rule of the corpus is named in the report with the reason it was not decided — the
rules that ask for a judgement ("a comment explains why"), the rules that ask for a language
toolchain (`gofmt`, `rustfmt`, `prettier`, `doclint`), and the rules whose subject is a file
the corpus has no rule set for (JavaScript).

## 3. The anchoring check

The tool loads the corpus before it measures anything:

1. For each language it parses, `skills/swarm-engineering/languages/<language>.md` with
   `parseSections` and reads the bullets of section 15.
2. For each decided rule it looks up `<language>#15#<ordinal>` and compares the bullet's text
   with the text the rule table recorded, after collapsing runs of whitespace and trimming.
3. A rule that is missing, or whose text differs, is drift. The tool prints to stderr, for each
   drifted rule, the id, the text it expected and the text the corpus carries, and exits 2
   without measuring anything.

The corpus is read from the plugin root, two levels above `tools/`. The environment variable
`STYLE_CHECK_CRAFT_DIR` points the tool at another craft directory; the gate uses it to prove
the drift path.

## 4. The tool

Three shipped modules, one reason to change each, all three under `tools/code-style/`:

| module | what it holds |
| --- | --- |
| `tools/code-style/rules.mjs` | the rule table (ids, corpus texts, the decided clause of each), the not-decided list, the language map, and the anchoring check |
| `tools/code-style/detectors.mjs` | the per-language detectors: a file's text and path in, findings out |
| `tools/code-style/check.mjs` | the command line: arguments, target discovery, the report, the exit code |

The interface between them is fixed:

```js
// tools/code-style/rules.mjs
export const RULES          // [{ id, language, text, decides }]
export const NOT_DECIDED    // [{ id, text, reason }]
export const LANGUAGES      // { python: { extensions: ['.py'], craft: 'python.md', section: 15 }, … }
export function loadCorpus(craftDir)   // -> Map<ruleId, text>
export function verifyAnchors(corpus, rules) // -> { ok: true } | { ok: false, drift: [{ id, expected, found }] }

// tools/code-style/detectors.mjs
export function detect(language, fileText, filePath) // -> [{ ruleId, line, column, message }]

// tools/code-style/check.mjs
export function main(argv, { root } = {})   // -> exit code
```

### 4.1 The command line

```
node tools/code-style/check.mjs <path> [<path>…] [options]

  <path>        a file or a directory to measure. A directory is walked; the files
                whose extension the corpus covers are measured, and the rest are
                reported as not measured.
  --json        print the report as one JSON document instead of the text report.
  --help        print the usage and exit 0.
```

Rules that hold:

- A missing path, or a path that does not exist, is one diagnostic on stderr, and the exit
  code is 2. One diagnostic per failure (the shared rule).
- The results go to stdout; the diagnostics go to stderr.
- The exit codes are a contract, and each has a documented meaning:
  - **0** — the implementation was measured and no finding was found.
  - **1** — the implementation was measured and at least one finding was found.
  - **2** — the tool refused to measure: the arguments are wrong, the corpus cannot be read,
    or a rule the tool implements has moved in the corpus.

### 4.2 The report

```
STYLE MEASUREMENT — <target>
CORPUS: skills/swarm-engineering (python, java, go, typescript, rust — section 15)

MEASURED: 2 files, 29 lines
  src/parse.py    12 lines
  src/read.go     17 lines

FINDINGS: 1
  python#15#1  PEP 8: `snake_case` for functions and variables, `PascalCase` for classes, `UPPER_CASE` for constants.
    src/parse.py:4  function 'parsePort' is not snake_case

NOT MEASURED
  src/app.js  the corpus carries no rule set for JavaScript
  go#15#7  `gofmt` is the style of record — its output beats a reviewer's taste.  (the formatter's verdict is CI's, not this tool's)
```

The report carries counts and locations. It carries no score and no grade: a count says how
many, a location says where, and a reader decides what the count means.

### 4.3 What the tool does not do

- It does not measure the plugin's own JavaScript: the corpus carries no rule set for it, and
  the tool says so in the report rather than borrowing another language's rules.
- It does not run a formatter, a linter or a compiler. A rule that needs one is named as not
  decided.
- It does not score, grade, rank or pass a threshold. It counts.
- It does not write anything. The tool writes no file, anywhere.

## 5. The gate

`test/style-check.test.mjs` holds the tool still, in the house style of the other suites:

- one fixture per decided rule that violates it, and a check that the tool's report names the
  rule id, the file and the line — fifteen red proofs, one per decided rule;
- a fixture that violates nothing, and a check that the tool exits 0 and reports no finding;
- a copy of the craft directory whose `python.md` bullet 1 is edited, and a check that the tool
  exits 2 and names `python#15#1` in its stderr;
- a file whose extension the corpus does not cover, and a check that the report names it under
  **not measured**;
- a check that the tool writes nothing: the measured tree's contents are the same before and
  after the run.

The suite names each shipped module by path, so the module-coverage gate holds the new
modules too.

## 6. What this round does not prove

- The tool measures five languages. It does not measure JavaScript, and the plugin's own
  source is JavaScript: measuring the plugin with this tool would need a JavaScript section in
  the corpus, which is a change to the craft and not this round's business.
- The decided clauses are the mechanical ones. A file can satisfy all fifteen and still be
  badly written; the tool measures the shape the corpus can be measured by, not the quality of
  the writing.
- The detectors read text, not a parse tree. They are written to be quiet on ordinary code and
  to fail on the shapes the corpus forbids; a file whose syntax the text scan cannot follow is
  reported, not guessed at.
