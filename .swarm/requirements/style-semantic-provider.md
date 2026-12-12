# Requirements — the style measurement reads the compiler (work item: `style-semantic-provider`)

## Work item

The plugin's style measurement (`tools/code-style/`) measures a tree against the
style rules the corpus carries, and it decides every rule from the file's text.
The plugin's LSP provider (`tools/lsp/`) answers a question about a file by
driving the compiler that owns that file's language — Python from the
interpreter's own front end, Java from javac's own semantic model, Go from
`go/types`.

This work item joins the two: where the compiler is there, the style
measurement asks IT what a declaration is, instead of guessing from the shape of
a line. The corpus stays the authority — every finding still answers a bullet the
corpus carries, and the anchoring check still refuses to measure a bullet that
moved. What changes is the ORACLE: the clauses that needed the compiler's model
are decided by the compiler, and the report says which oracle decided what.

The measurement does not become a taste judgement and it does not become a
linter: it counts and places. It measures more, and it says what it did not
measure.

## The facts this round rests on (measured, not assumed)

- The detectors read text and nothing else: *"The detectors read text. A rule
  that needs a parse tree is not decided by this tool, so nothing here parses a
  program: every rule below is a question about the shape of a line."*
  (`tools/code-style/detectors.mjs:11`). The measurement walks files
  (`tools/code-style/check.mjs:288`) and hands each file's text to
  `detect(language, text, path)`.
- The rule table decides ONE clause of each corpus bullet and lists the rest as
  open: `RULES` at `tools/code-style/rules.mjs:65`, `NOT_DECIDED` at
  `tools/code-style/rules.mjs:166` — 17 open clauses, each with the reason it
  is open (*"which module-level bindings are constants is not decidable from the
  text"*, *"telling code from a comment needs the language's grammar"*,
  *"doclint's verdict is the JDK's"*).
- The corpus's sentences are about TYPES and about DECLARATIONS, and the tool
  measures FILES. `go#15#5` says *"The receiver name is the same on every method
  of a type, pointer or value"* — a type's methods live in several files — while
  the tool guesses the receiver's type from the receiver's text and can only
  compare the methods of one file (`tools/code-style/detectors.mjs:614`).
- Two kinds of blindness are measurable in the detectors today:
  - Java's method is a line that carries a `{`, so an interface method and an
    abstract method are never seen at all (`tools/code-style/detectors.mjs:316`);
    Java's constant is a `static final` spelled on the line, so a field of an
    interface — implicitly `public static final` — is never seen.
  - The doc comment is the line above the declaration
    (`tools/code-style/detectors.mjs:43`), so a `@Override` between the javadoc
    and the method hides the javadoc and the measurement reports a javadoc that
    is there.
- Python's detector decides the names of `def`s and `class`es
  (`tools/code-style/detectors.mjs:130`), so `python#15#1`'s clause about
  *variables* and about *constants* — the clause the rule table lists as open —
  is never measured at all.
- The seam serves three languages: `.py` → `python`, `.java` → `java`,
  `.go` → `go` (`tools/lsp/index.mjs:51`). The corpus carries five, so two of
  them (TypeScript, Rust) keep the text measurement, and the report must say so
  per language.
- The provider shapes the front ends' answers for the host's seam and keeps only
  `contents` and `range` of a hover (`tools/lsp/index.mjs:967`), so an answer
  carries no machine-readable symbol today. The provider drives the front ends
  itself (`tools/lsp/index.mjs:724`), so a client inside the plugin needs no
  host and no seam.

## R-STYLE-1 — the compiler says what a declaration is

The front ends answer a new operation, `documentSymbols`, with the symbols the
compiler bound and the comments the compiler saw. One question answers a whole
file (and, where the compiler loads a package, that package's files), because a
measurement that asks a question per token would be a measurement nobody waits
for.

The answer is ONE shape for the three languages — one contract, three
implementations — so the tool reads one shape and not three:

```
{"kind":"symbols",
 "files":["<absolute path>", ...],
 "symbols":[{"path":"<absolute path>",
             "range":{"start":{"line":N,"character":N},"end":{"line":N,"character":N}},
             "symbol":{"kind":"...","name":"...","type":"...","signature":"...",
                       "doc":"...","scope":"...","flags":["..."],"receiver":{...}}}],
 "comments":[{"path":"<absolute path>","range":{...},"text":"...","code":true}]}
```

The symbol's fields, and the rule that keeps them machine-readable:

- `kind` — one of: `function`, `method`, `interface-method`, `class`,
  `interface`, `enum`, `struct`, `field`, `constant`, `variable`, `local`,
  `parameter`, `type`, `module`, `import`, `comment`.
- `name` — the name the compiler bound.
- `type` — the type of that name, or `""`.
- `signature` — the signature as the compiler spells it, or `""`.
- `doc` — the doc comment or docstring THE COMPILER ATTRIBUTES to the
  declaration, or `""`. Not the text above the line: the compiler's attribution
  is the point.
- `scope` — one of: `module`, `class`, `function`, `block`, `package`,
  `unknown`.
- `flags` — a subset of: `public`, `private`, `protected`, `static`, `final`,
  `abstract`, `exported`, `constant`, `interface-method`, `embedded`,
  `promoted`, `receiver`, `local`, `parameter`, `field`, `method`, `comment`,
  `code`. The flags are the compiler's own modifiers and facts, spelled the same
  way in the three languages:
  - a name the language exposes outside its unit carries `exported` (Go: the
    name's first rune is upper-case; Python: the name does not start with `_`;
    Java: the element is `public`);
  - a name the language hides carries `private` (Python: the name starts with
    `_`; Java: the element is `private` or `protected`);
  - a modifier a language has carries its own flag (Java: `static`, `final`,
    `abstract`; Go and Python: none);
  - a constant carries `constant`; an interface's method carries
    `interface-method`; a member the language embeds carries `embedded`; a
    member the compiler reports as promoted from a supertype carries `promoted`;
  - a method carries `method` and `receiver`, and its `receiver` field is
    non-null;
  - a symbol's flags MIRROR its kind when the kind is one of `local`,
    `parameter`, `field`, `method`, `interface-method`, `constant`, `comment` —
    so a reader can filter on the flags alone;
  - a comment carries `comment`, and a comment that carries code carries `code`.
- `receiver` — for a method: `{"type":"Dog","name":"d","pointer":false}`; for
  anything else `null`.

Every field is always present. A field that does not apply is `""`, `[]` or
`null` — never absent, so a reader never has to ask whether a key is missing.

A comment carries its text and `code`: whether the comment's text PARSES as a
program of that language. The compilers have the grammars; the corpus's clause
that needs one is `shared#3#66`.

- check: each front end answers `documentSymbols` for its own language, the
  answer parses as ONE JSON object in the shape above, every symbol carries
  every field, the positions are zero-based, and the answer names the files it
  covered.
- source: `tools/lsp/index.mjs` (`FRONT_ENDS`, `toSeamResult`), the three front
  ends' own models (Python's `ast` and `symtable`, javac's `Element` and
  `DocTrees`, go/types' `Object` and `NamedType`), and the corpus's open
  clauses in `NOT_DECIDED`.

## R-STYLE-2 — the measurement asks the compiler, and the compiler decides

The style tool measures a tree in two passes. The text pass stays — it decides
the clauses that are about the shape of a line, and it is the measurement for
the two languages the seam does not serve. The SEMANTIC pass runs for a
language the seam serves and the compiler answered, and it decides the clauses
that need the compiler's model.

A violation both passes see is reported ONCE, and the report names the compiler
as its oracle: two measurements of one violation are one finding, not two. A
violation only the semantic pass sees is new — that is the point of the round.

The semantic pass asks the compiler through the provider module, in process:
the tool is a client of the provider, not a second path to the front ends. The
provider's shape for the host's seam is untouched — the four operations the
seam carries today keep their two answer kinds, and this round adds no third
kind to what the host can receive.

- check: the tool asks the provider (in process, through `tools/lsp/index.mjs`)
  and the front end it reaches is the one the provider's table names; a finding
  both passes see is reported once; the report names the oracle per language.
- source: `tools/code-style/check.mjs` (`measureFiles`, `buildReport`),
  `tools/code-style/detectors.mjs` (`detect`), and the provider's own table.

## R-STYLE-3 — the comment belongs to the declaration

A doc comment is the one the compiler attributes to the declaration. A comment
that is not attached to any declaration is not that declaration's, whatever sits
between the two.

This decides the clause `java#15#3` and `go#15#3` leave to the position of the
text, and it removes a false positive that is measurable today: a javadoc
followed by `@Override` is a javadoc, and the text measurement cannot see it.

- check: on a fixture where an annotation sits between the javadoc and the
  method, the javadoc is found and no finding is raised; on a fixture where the
  comment is separated from the declaration, the comment is not the
  declaration's.
- source: `java#15#3` ("Javadoc on the public surface: every public method and
  every public type carries a `/** … */` block"), `go#15#3` ("A doc comment
  starts with the name of what it documents"), and `detectors.mjs`'s
  `commentAbove`.

## R-STYLE-4 — the rule applies to what the compiler says the declaration is

The naming rules apply to the declarations the compiler bound, and to those
only:

- `java#15#1` and `java#15#2` — a method, a field, a constant and a type are
  what the compiler says they are: an interface method is a method, an
  interface's field is a constant, a method whose signature runs over two lines
  is a method.
- `go#15#1` — the clause the text measurement cannot reach: a PARAMETER, a
  LOCAL and an interface's method name are names too, and the compiler says
  what each of them is.
- `python#15#1` — the clause the rule table lists as open: a module-level
  binding whose value the compiler shows as a literal is a CONSTANT and takes
  `UPPER_CASE`; the other module-level bindings are variables and take
  `snake_case`.

- check: on a fixture with an interface method, an interface field, a
  two-line method signature, a Go parameter with an underscore and a Python
  module-level constant, the measurement reports each of them under the rule
  the corpus names, and reports none of them twice.
- source: `java#15#1`, `java#15#2`, `go#15#1`, `python#15#1`, and the
  `NOT_DECIDED` rows that name these clauses.

## R-STYLE-5 — a type is judged as a type

`go#15#5` — *"The receiver name is the same on every method of a type, pointer
or value"* — is decided over the type's whole method set, across the files the
type's methods live in. The compiler's method set is the type's; the text
measurement can only compare one file's lines.

- check: a fixture whose type has two methods in TWO files, one naming the
  receiver `d` and the other `dog`, is measured as one type and the finding
  names the type; the same fixture in one file is measured the same way.
- source: `go#15#5` and `detectors.mjs`'s `goReceiverFindings`.

## R-STYLE-6 — the docstring is true

`python#15#4` and `shared#3#67` — *"Keep the docstring next to the code it
describes, and keep it true"* — have one clause the compiler decides: the
parameters the docstring names are the parameters the signature has, and the
return the docstring promises is the return the signature declares. The
compiler's answer carries the signature and the docstring in one place, so the
comparison is between two facts of the same model.

- check: a fixture whose docstring names a parameter the function does not have
  is measured, and a fixture whose docstring names them all is measured clean.
- source: `shared#3#65`, `shared#3#67`, and the Python front
  end's `_describe` (which already carries the signature and the docstring).

## R-STYLE-7 — a comment that carries code

`shared#3#66` — *"Delete commented-out code. It is a bug with a comment
attached."* — is open today because *"telling code from a comment needs the
language's grammar"*. The grammar is in the compilers, and the front ends have
it. A comment whose text parses as a program of that language is flagged; a
comment that prose is not.

The judgement is ONE rule in the three languages, or the tool would measure
three different things under one corpus bullet:

- the comment's text is stripped of its markers and put into the program
  positions the language has — a file's body, a class's body, a function's
  body — and parsed there;
- the comment carries code when the parse succeeds AND the parsed body holds
  at least one statement that is NOT a bare name, NOT a bare literal and NOT a
  bare MARKER (a statement that binds a name and does nothing else — a Python
  annotation without a value, a Go label over a bare name);
- so `x = 1` and `return null` are code, and `hello`, `TODO`, `TODO: fix` and
  `e.g. the value` are prose — a word alone is a word, not a program.

A comment that mixes prose and code is prose: the parse of the whole text
fails, and a comment that is not one program is not one program.

- check: a fixture with a comment that is code is measured, and a fixture with
  a comment that is prose is measured clean, in each of the three languages.
- source: `shared#3#66` and the `NOT_DECIDED` row that names the grammar as
  the blocker.

## R-STYLE-8 — the measurement says what it did not measure, and why

The report names the oracle per language and the reason a language was not
measured semantically: the seam does not serve it (TypeScript, Rust), or the
compiler refused — the seam's named refusal, with the toolchain it could not
find, not a silent fallback to the text measurement.

A refusal is a fact about the measurement and belongs in the report next to the
findings.

- check: with the Go toolchain absent, the measurement of a Go file says why
  the Go clauses were not decided, and the text measurement still runs; with
  the toolchain present, the report names the compiler as the oracle.
- source: the provider's `compilerMissing` and `LSP_COMPILER_UNAVAILABLE`, and
  the report's own not-measured section.

## R-STYLE-9 — the suite proves it, and the check can fail

The style suite gains the checks for the clauses above, with fixtures built so
that a measurement that is wrong goes red. The house rule holds here too: a
check that cannot fail is not verification. Every new check is proved red on a
mutated expectation before it is believed green.

- check: each new check fires on a fixture built to break it and fires only
  that rule; a mutated expectation turns the check red; the whole suite stays
  green; the tool writes nothing into the tree it measured.
- source: `test/style-check.test.mjs` (its four proofs and its throwaway
  fixtures).

## The wire between the plugin and the front ends

- The front ends' files are unchanged: `tools/lsp/python-semantics/python-semantics.py`,
  `tools/lsp/java-semantics/JavaSemantics.java`,
  `tools/lsp/go-semantics/go-semantics.go`.
- The operation is `documentSymbols`. The provider's runner passes it to the
  front end with the same flags the other four operations use (`-operation`,
  `-file`, `-line`, `-character`, `-workspace`, and the toolchain's own flag);
  for `documentSymbols` the line and character are not meaningful and may be
  `0`.
- The front end answers in the shape in R-STYLE-1 ITSELF — one contract, three
  implementations — and the provider passes that answer through unchanged
  after checking it is the shape. The provider's client entry point is the one
  the tool calls; the tool never reads a front end's answer on its own, and no
  front end's own JSON leaks past the provider.
- The client's entry point belongs to the provider module too: the tool must
  not reach a front end by path, and the provider must not be forked into a
  second copy for the tool.
- Positions are zero-based on both sides, as everywhere else in the seam.
- The seam's own contract is untouched: the four operations the host's seam
  carries keep their two answer kinds. `documentSymbols` is an in-process
  client of the provider module, and the host's tool does not gain an
  operation this round.

## Out of scope for this work item

- The corpus. No bullet is added, none is reworded, and the anchoring check
  stays exactly as it is: a bullet that moved still stops the measurement.
- TypeScript and Rust. The seam does not serve them, so they keep the text
  measurement, and the report says so.
- A taste judgement. The measurement counts and places; it does not score, does
  not grade, and does not decide what code should be.
- The host's `swarm_lsp` tool. It keeps its four operations; a fifth is a
  later round, with the host's own contract as the thing to read first.
- The delegated authorities — gofmt, clippy, prettier, doclint. The corpus
  names them and the rule table leaves those clauses open because *"the
  tool's verdict is CI's"*. Calling them is a design change of its own, and it
  is not this round's.

## Amendment 1 — the decisions taken after this set was written (2026-12-12)

These four decisions were taken while the lanes ran, because the lanes asked
or because the round's own evidence forced them. Where an amendment and an
earlier clause of this file differ, THIS amendment wins.

1. **THE REPORT'S SHAPE AFTER THE SEMANTIC PASS.** The report keeps every key
   it has today and gains two: every finding carries `oracle` (`"text"` or
   `"compiler"`) and `message` (a string — a text finding's message may be
   empty, a compiler finding's message must not be, because it is the reason
   the compiler gives); and the report gains `oracles`, one entry per language
   the measurement covered — `{"language": "java", "oracle": "compiler" | "text" | "mixed"}`
   — with a `reason` on that entry when the compiler could not answer for that
   language. `measured` and `notMeasured` keep their shape; a file the compiler
   could not answer for goes into `notMeasured.files` with the provider's
   refusal message as its reason, and the rules it would have decided go into
   `notMeasured.rules` with the same reason. The merge key stays
   `(ruleId, line)`: a violation both passes see is reported once, and the
   merged finding names the compiler as its oracle.
   - reason: R-STYLE-5 asks the `go#15#5` finding to NAME the type, and the
     finding shape had no text at all; R-STYLE-2 asks the report to name the
     compiler as its oracle, and nothing carried that.
   - source: the suite lane's question about the report's shape (2026-12-12)
     and the provider's own `toSeamResult` discipline — a field that is
     dropped on the floor is a field nobody may rely on.

2. **THE TOOLCHAIN LEVER.** When the environment carries `DSH_COMPILER_PATH`
   — PRESENT, even when it is an empty string — the provider searches THAT
   PATH-like list for the toolchain instead of reading the machine's own PATH
   from the registry. It replaces the registry's PATH only; it says nothing
   about the candidates beside PATH (a JDK home, a Go home, the interpreter the
   host runtime shipped). The style tool calls the provider in-process, so the
   provider reads the tool process's own environment: a run started with
   `PATH: ''` and `DSH_COMPILER_PATH: ''` finds no toolchain, and the provider
   raises its named refusal.
   - reason: the registry's PATH is the machine's own answer, and an empty
     environment cannot take it away, so R-STYLE-8's "no toolchain" half had
     no way to be shown without a lever that lies about the machine. This lever
     does not lie: it says which list to search.
   - source: `tools/lsp/index.mjs` (`machinePathDirectories`, the registry
     read, and `compilerMissing`).

3. **THE GO PACKAGE.** A Go file's declarations come from its PACKAGE — the
   `.go` files in its own directory (the non-test files the build would
   include), with the `go.mod` sibling when there is one. The answer names
   every file it covered in `files`, and each symbol carries its own `path`. A
   file that stands alone is answered for alone. The answer comes from the Go
   toolchain's own parser and its own documentation tool; a type that does not
   resolve leaves the `type` field empty (the contract allows an empty string)
   rather than failing the answer, and only a file that cannot be parsed at all
   is the named failure. The package's files are found by reading the
   directory, not by asking the module to list them: this repository is not
   inside a Go module, so a load that depends on the module fails here for a
   reason that has nothing to do with the operation.
   - reason: go#15#5 — *"The receiver name is the same on every method of a
     type, pointer or value"* — is about a TYPE, and a type's methods may live
     in different files of one package. A measurement that saw one file at a
     time could not judge that clause at all, which is R-STYLE-5's whole point.
   - source: `skills/swarm-engineering/languages/go.md` §15 and the Go front
     end's own package loader.

4. **THE COMMENT-CARRIES-CODE RULE, IN THE THREE LANGUAGES.** A comment's
   `text` is its content without its markers. The comment carries code when
   that text parses as a program of the language in the language's program
   positions — a file's body, a class's body, a function's body — AND the
   parsed body holds at least one statement that is neither a bare name nor a
   bare literal. So `x = 1` and `return null` are code; `hello`, `TODO` and
   `e.g. the value` are prose; a text that mixes prose and code does not
   parse, so it is prose.
   - reason: shared#3#66 says *"delete commented-out code"*, and "code" has to
     mean the same thing in Python, Java and Go or the clause measures three
     different things.
   - source: `skills/swarm-engineering/shared.md` §3 and the three front ends'
     own grammars.


## Amendment 2 — the decisions the round's evidence forced (2026-12-12)

These four decisions were taken after the three front-end lanes delivered and the
tool lane's first output was measured on the suite's own fixtures. Where an
amendment and an earlier clause of this file differ, THIS amendment wins; it
wins over Amendment 1 too.

1. **THE REPORT'S SHAPE, CORRECTED.** `notMeasured.files` keeps its meaning:
   the files NO pass measured (`skipped.js`, with the reason naming
   JavaScript). `notMeasured.rules` keeps the corpus's OPEN rules, and its count
   does not move. A file the COMPILER refused is still measured — by the text
   pass — so it stays in `measured` and it does NOT go into `notMeasured.files`;
   the clauses the compiler could not decide do NOT go into
   `notMeasured.rules`. The refusal is a fact and it goes into the `oracles`
   entry for that language: `{"language":"java","oracle":"text"|"mixed",
   "reason":"the compiler refused on 1 of 3 files (<path>): <the provider's
   refusal message>"}`; "mixed" means some of that language's files were
   measured by the compiler and some by the text pass, "text" means none were.
   - reason: R-STYLE-8 asks the report to say what it did not measure and why,
     and a file the text pass measured WAS measured — putting it in
     `notMeasured` would say the opposite. The suite's check on the count of
     the open rules (exactly `NOT_DECIDED.length`) is the corpus's contract
     about the OPEN rules, and a compiler's refusal does not open a corpus
     rule.
   - source: Amendment 1 item 1 (which this item corrects), the suite's checks
     "the rules the tool leaves open are named in the report" and "a file the
     corpus has no rule set for is not measured", and the provider's
     `compilerMissing`.

2. **THE MERGE, PER (FILE, CLAUSE).** Where the compiler DECIDED a clause for
   a file, its verdict is the verdict: the text pass's finding for that clause
   in that file is dropped there, and the compiler's finding stands. Where the
   compiler did NOT decide the clause — it could not answer the file, or the
   clause is not one a compiler's answer can judge (the comment clauses, the
   corpus's own wording) — the text pass's findings stand. A violation both
   passes report at the same `(ruleId, line)` is ONE finding, its oracle is
   `"compiler"`, and its message is the compiler's.
   - reason: R-STYLE-2's "the compiler decides" has to say what happens where
     the compiler disagrees with the text — and the corpus's authority is the
     compiler's model wherever the compiler has one. The text pass's guess about
     a clause the compiler decided is exactly the guess this round removes;
     dropping it is the removal, not a loss of coverage.
   - source: R-STYLE-2, the tool's own two passes, and the round's measured
     false positive `field 'MAX_PORT' is not camelCase` — a text pass's guess
     the compiler contradicts.

3. **THE COMMENT-CARRIES-CODE CARVE-OUT.** A statement that BINDS A NAME AND
   DOES NOTHING ELSE is a MARKER, not code: a comment whose text is only that
   is prose. The shape is the language's own, and each front end carves out
   its own:
   - in PYTHON a statement that ANNOTATES a name without assigning a value
     (`TODO: fix`, `type: ignore` — Python's grammar reads both as an
     annotation);
   - in GO a statement that LABELS a name over a bare name (`TODO: fix` — Go's
     grammar reads it as a label and an expression statement, which is not a
     call and binds nothing);
   - in JAVA neither shape parses at all, so the text is prose by the parse.
   So `TODO: fix` and `type: ignore` are prose in all three languages, while
   `x = 1`, `return null`, `x: int = 5` and `int x;` are code.
   - reason: `# TODO: fix` and `# type: ignore` are among the commonest comment
     shapes a Python tree carries, and `// TODO: fix` is among the commonest
     shapes a Go tree carries; each language's grammar reads its own marker as
     a statement that binds a name and does nothing, so the rule without this
     carve-out flags nearly every TODO marker in every Python and Go codebase.
     The clause is about commented-out CODE; a marker is not code. Only a
     statement that BINDS NOTHING is carved out: a Java declaration without a
     value (`int x;`) is code and is still flagged, and a Go statement that
     calls something is code and is still flagged.
   - source: the Python lane's own flag (2026-12-12) that `"TODO: fix"` is
     code in Python and prose in Java, the Go lane's measured finding
     (2026-12-12) that Go's grammar parses `TODO: fix` as a label over a bare
     name, `shared#3#66` ("delete commented-out code"), and the three grammars'
     own rules for an annotation and for a labeled statement.
4. **THE CLAUSE EACH VIOLATION BELONGS TO.** The corpus's clauses are read as
   follows, and the measurement reads them the same way:
   - a CONSTANT is judged as a constant: a symbol the compiler calls a constant
     takes the constant's case (Java: `UPPER_SNAKE_CASE`; Python: `UPPER_CASE`)
     and never a field's or a method's case;
   - a CONSTRUCTOR is not judged by the naming clauses: in Java a method whose
     name equals its receiver's type name is a constructor, its name is the
     type's name by the language's own rule, and the naming clauses cannot
     apply to it (in Go a method may legally share its type's name and is NOT
     a constructor, so the reading is language-scoped);
   - the MORE SPECIFIC clause wins: a name holding an underscore in a method or
     a field is the underscore clause's violation (`java#15#2`) and not the
     casing clause's (`java#15#1`), and the constants are the exception the
     corpus names;
   - the RECEIVER clause points at ONE place: the type's first method
     establishes the type's receiver name, and the finding points at the one
     method that differs — not at every method of the type — and it names the
     type;
   - the DOC clause fires only on a declaration that HAS a doc: a declaration
     with no doc belongs to the corpus's other doc clause, where the corpus
     carries one, with its own rule id.
   - reason: these are readings of the corpus's own sentences, not new clauses,
     and the round's evidence forced each one — a constant judged by the field's
     case (`field 'MAX_PORT' is not camelCase`), a constructor judged by the
     camelCase clause (`method 'Server' is not camelCase`), a fixture that
     fires two clauses where the corpus names one, a receiver finding that
     points at every method of the type, and a doc clause that fired on a
     declaration with no doc.
   - source: `skills/swarm-engineering/languages/java.md` §15, `go.md` §15,
     `python.md` §15, R-STYLE-3, R-STYLE-4 and R-STYLE-5, and the measured
     output of the tool lane's first pass (2026-12-12).

5. **THE DOCSTRING-TRUTH CLAUSE''S RULE ID.** The clause the compiler decides —
   the docstring names the parameters the signature has — is measured under
   `shared#3#67` (*"Keep the docstring true. A stale docstring is worse than a
   missing one."*), and `python#15#4` (*"Keep the docstring next to the code it
   describes, and keep it true."*) STAYS OPEN, with a reason that names where
   each of its parts is decided: its truth under `shared#3#67`, its presence
   under `python#15#3`. The corpus's two sentences overlap, and one measurement
   must not be counted twice under two ids.
   - reason: the tool''s rule table is the measurement''s own map from the
     corpus''s ids to the clauses, and a clause that is measured under one id
     cannot also be measured under another — the report would carry the same
     violation twice under two names. This is the `shared#3#66` precedent: two
     corpus bullets, one measurement, and the open bullet says where the
     decided one lives.
   - source: the corpus''s own `skills/swarm-engineering/languages/python.md`
     §15 and `skills/swarm-engineering/shared.md` §3, and the rule table in
     `tools/code-style/rules.mjs`.