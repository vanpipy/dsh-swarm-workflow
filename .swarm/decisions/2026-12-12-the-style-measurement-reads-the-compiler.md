# Decision — the style measurement asks the compiler, and the compiler decides

Date: 2026-12-12
Work item: `style-semantic-provider`
Status: decided by the coordinator on the user's instruction (m19383: *"As we have
the semantics provider, we can make the code style tool go further base on
provider, any way?"*; the user's choice m19434: *"Run r23 in full (Recommended)"*);
the implementation is in the lanes named by `task-77`, `task-78`, `task-79`,
`task-80` and `task-81`.

## The question

The style tool measures a tree against the corpus's style rules, and it decides
every rule from the FILE's text: *"The detectors read text. A rule that needs a
parse tree is not decided by this tool, so nothing here parses a program: every
rule below is a question about the shape of a line."*
(`tools/code-style/detectors.mjs:11`). The corpus's sentences are about TYPES
and DECLARATIONS — *"The receiver name is the same on every method of a type,
pointer or value"* (`go#15#5`) — while the tool measures FILES, one line at a
time. The gap is not a missing feature of the tool; it is a missing oracle.

The plugin already owns the oracles: the LSP provider drives the interpreter's
own front end, javac's own semantic model, and `go/types`. So the question is
not *can the tool reach the compiler* — it can, the provider module is in the
same tree — but *what does the measurement become when the compiler decides*.

## The decision

1. **The compiler decides the clauses that need its model.** One new front-end
   operation, `documentSymbols`, answers a whole file — and, where the compiler
   loads a package, that package's files — in ONE question. A measurement that
   asked a question per token would be a measurement nobody waits for.
2. **ONE contract, three implementations.** The three front ends answer the same
   shape themselves (`{"kind":"symbols","files","symbols","comments"}`, every
   field always present, positions zero-based), and the provider CHECKS the
   shape and passes the answer through unchanged. The tool reads one shape, not
   three; and a provider that translated three raw shapes would own a second
   copy of what the front ends already know.
3. **The client is in-process and belongs to the provider module.**
   `askCompiler` in `tools/lsp/index.mjs` dispatches through the provider's own
   front-end table, resolves the launcher the way the seam does, and returns the
   front end's answer. The tool imports the provider module and calls it: it
   never reaches a front end by path, and the provider is not forked into a
   second copy for the tool.
4. **The measurement runs in TWO passes.** The text pass stays — it decides the
   clauses that are about the shape of a line, and it is the whole measurement
   for TypeScript and Rust. The semantic pass decides the clauses the compiler
   can decide. A violation both passes see is reported ONCE, keyed by
   (ruleId, line), and the report names the oracle that decided it.
5. **A refusal is a fact about the measurement, and it goes in the report.** No
   toolchain → the seam's named refusal, reported as "not measured" with the
   reason it could not run. A language the seam does not serve → the text
   measurement, said so per language. Never a silent fallback to the weaker
   oracle: a clause that was not measured must say so.
6. **A comment that carries code is ONE rule in the three languages.** The
   comment's text is stripped of its markers, parsed in the language's program
   positions, and the comment carries code when the parse succeeds AND the
   parsed body holds at least one statement that is not a bare name and not a
   bare literal. One corpus bullet (`shared#3#66`) gets one measurement; three
   different tests would be three different measurements under one sentence.
7. **The corpus is untouched and so is the anchoring check.** No bullet is
   added, none is reworded, and a bullet that moved still stops the
   measurement. What changes is the ORACLE, not the authority.

## What it costs, stated plainly

- **A semantic question costs a compiler.** The Java front end starts a JVM per
  question (1042–1232 ms measured in the r22 round); the Go front end pays a
  `go list` (148–161 ms) before it can answer anything and about 322 ms for a
  warm question; the Python front end starts the interpreter. A tree of Java
  files therefore costs a JVM start per file unless the front end is asked once
  per package — the Go front end answers for the PACKAGE, and the other two
  answer for the file.
- **The answer is bigger than a hover.** A symbols answer carries every symbol
  the compiler bound, so the measurement holds a whole package's model in
  memory for the file it is measuring.
- **The tool now depends on the toolchains for the clauses it can no longer
  decide by text.** A machine without a Go toolchain measures fewer Go clauses
  — and says which ones and why. That is the honest trade: the measurement is
  stronger where the compiler is there, and weaker, visibly, where it is not.

## What this decision does not do

- It does not make the tool a linter, a scorer, or a taste judgement. It counts
  and places; it does not grade, and it does not decide what code should be.
- It does not add a fifth operation to the host's `swarm_lsp` tool.
  `documentSymbols` is an in-process client of the provider module this round;
  the host's own contract is a later round's question.
- It does not touch the corpus, the anchoring check, TypeScript, Rust, or the
  delegated authorities (gofmt, clippy, prettier, doclint) — the corpus names
  them and the rule table leaves those clauses open because *"the tool's verdict
  is CI's"*. Calling them is a design change of its own.
- It does not change the seam's contract: the four operations the host's seam
  carries keep their two answer kinds, and the provider's own shape for the
  host is untouched.

## The evidence

- The detectors read text and nothing else (`tools/code-style/detectors.mjs:11`),
  and the rule table decides one clause per corpus bullet
  (`tools/code-style/rules.mjs:65`) while listing 17 open clauses with their
  reasons (`tools/code-style/rules.mjs:166`).
- Two kinds of blindness are measurable today: Java's method is a line that
  carries a `{` (`detectors.mjs:316`), so an interface's method and an abstract
  method are never seen, and a field of an interface — implicitly `public static
  final` — is never seen; the doc comment is the line above the declaration
  (`detectors.mjs:43`), so an `@Override` between the javadoc and the method
  hides the javadoc and the measurement reports a javadoc that is there.
- The corpus speaks of types while the tool measures files: `go#15#5` is about a
  type whose methods live in several files, and the text measurement guesses the
  receiver's type from the receiver's text (`detectors.mjs:614`).
- Python's detector decides only `def`s and `class`es
  (`detectors.mjs:130`), so `python#15#1`'s clause about variables and constants
  is never measured at all.
- The seam serves three languages (`.py`, `.java`, `.go` —
  `tools/lsp/index.mjs:51`) and the corpus carries five, so TypeScript and Rust
  keep the text measurement.
- The provider shapes the front ends' answers for the host and keeps only a
  hover's `contents` and `range` (`tools/lsp/index.mjs:967`), so an answer
  carries no machine-readable symbol today; and the provider drives the front
  ends itself (`tools/lsp/index.mjs:724`), so a client inside the plugin needs
  no host and no seam.
## Addendum — what the round's evidence changed (2026-12-12)

The implementation moved the decision in four places. The requirement set's
Amendment 2 carries the details and wins over the clauses above.

- **THE MERGE IS PER (FILE, CLAUSE).** Item 4 reported a violation once, keyed
  by (ruleId, line). That key stays, but the two passes no longer meet clause by
  clause: where the compiler DECIDED a clause for a file, its verdict is the
  verdict and the text pass's finding for that clause in that file is dropped
  there; where the compiler did not decide it, the text pass's findings stand.
  The text pass's guess about a clause the compiler decided is exactly the guess
  this round removes.
- **THE REPORT NAMES THE ORACLE PER LANGUAGE.** Item 5 said a refusal goes in
  the report as "not measured". A file the compiler REFUSED was measured by the
  text pass, so it stays in `measured` — it does not go into `notMeasured.files`,
  which keeps the files NO pass measured — and the refusal becomes an entry in
  the report's `oracles` list for that language: "mixed" where some of that
  language's files were measured by the compiler and some by the text pass,
  "text" where none were, with the reason naming the file and the provider's
  refusal message.
- **A MARKER IS NOT CODE.** Item 6 carved out a bare name and a bare literal.
  The round's evidence added the third: a statement that BINDS A NAME AND DOES
  NOTHING ELSE is a marker — in Python an annotation without a value (`TODO:
  fix`, `type: ignore`), in Go a label over a bare name (`TODO: fix`). Java's
  grammar has neither shape, so its answer does not move. Without this the
  rule would flag nearly every TODO marker in every Python and Go tree.
- **THE RECEIVER CLAUSE POINTS AT ONE PLACE.** The corpus's clause is about a
  TYPE, so a type with two offending methods is ONE violation: the type's first
  method establishes the receiver name, the finding points at the first method
  that differs, and the message names the type.
