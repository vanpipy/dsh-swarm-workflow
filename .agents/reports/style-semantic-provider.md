# The report — the style measurement reads the compiler (round `global-design r23`)

Date: 2026-12-12
Work item: `style-semantic-provider`
Requirement set: `.agents/requirements/style-semantic-provider.md` (R-STYLE-1 … R-STYLE-9, Amendment 1, Amendment 2)
Decision: `.agents/decisions/2026-12-12-the-style-measurement-reads-the-compiler.md`
Design: `.agents/designs/plugin-global-design.md` (the r23 amendment)
Ledger: `.agents/ledger.md` (the `global-design r23` row)

## 1. The instruction and the choice

The instruction (m19383): *make the code style tool go further on the semantics
provider.* The choice (m19434): run r23 in full.

The gap, stated as the corpus states it. The corpus's sentences are about
DECLARATIONS — *"a constant is judged as a constant"*, *"the receiver name is
the same on every method of a type"*, *"the docstring names the parameters the
signature has"* — and the measurement read TEXT. The text pass cannot see a
declaration, and the blindness is measurable, not rhetorical:

- an interface's method and field are never seen at all;
- an `@Override` between the javadoc and the method hides the javadoc, because
  the javadoc is found by looking upward for a `/**`;
- Python's detector decides only `def`s and classes, so a module-level
  binding's kind is guessed;
- the provider serves three of the corpus's five languages, and the tool asked
  it nothing.

What this round chose, and the one thing it did not choose:

- **THE COMPILER DECIDES THE CLAUSES THAT NEED A DECLARATION'S KIND.** The
  plugin already had a compiler-backed provider (rounds r20–r22); the style
  tool asked it nothing. Now it asks, in process, for `documentSymbols` — the
  FIFTH question, asked IN PROCESS, so the host's own seam keeps its four and
  no host operation is added.
- **TWO PASSES, ONE FINDING PER VIOLATION.** The text pass still decides the
  clauses a line's shape can decide (a count, a placement, a comment's
  literal text). Where the compiler decided a clause for a file, its verdict is
  the verdict. Where it did not, the text pass's findings stand. A violation
  both passes report at the same `(ruleId, line)` is ONE finding, and it names
  the compiler as its oracle.
- **NOT A LINTER, NOT A SCORER.** The tool still reports counts and places. No
  score, no grade, no exit-code policy of its own.
- **WHAT THIS ROUND DID NOT CHANGE.** The corpus (no bullet added, none
  reworded), the anchoring check (a bullet that moved still stops the
  measurement), the delegated authorities (gofmt, clippy, prettier, doclint —
  *"the tool's verdict is CI's"* stays open), TypeScript and Rust, and the
  host's own seam.

## 2. The seven decisions, and what the evidence changed in them

The decision of record is
`.agents/decisions/2026-12-12-the-style-measurement-reads-the-compiler.md`. It
carries the WHY (the gap is a missing ORACLE: the detectors read text while
the corpus's sentences are about declarations), the seven decisions, the costs
it accepts, and the evidence it rests on.

The costs, as measured rather than estimated: a JVM start per Java file
(1042–1232 ms on this machine, measured in r22), a `go list` of 148–161 ms and
~322 ms for a warm Go question, a bigger answer from every front end, and the
tool's dependence on the toolchains being present.

The implementation moved the decision in four places, and the decision record's
ADDENDUM says so where the requirement set's Amendment 2 carries the detail:

- **THE MERGE IS PER (FILE, CLAUSE).** The key stays `(ruleId, line)`, but the
  two passes no longer meet clause by clause. Where the compiler decided a
  clause for a file, its verdict wins there; where it did not, the text pass's
  findings stand. The text pass's guess about a clause the compiler decided is
  exactly the guess this round removes.
- **THE REPORT NAMES THE ORACLE PER LANGUAGE.** A file the compiler REFUSED
  was measured — by the text pass — so it stays in `measured` and does NOT go
  into `notMeasured.files` (which keeps the files NO pass measured). The
  refusal is a fact and it goes into the `oracles` entry for that language:
  `"mixed"` where some of that language's files were measured by the compiler
  and some by the text pass, `"text"` where none were, with the reason naming
  the file and the provider's refusal message.
- **A MARKER IS NOT CODE.** A statement that BINDS A NAME AND DOES NOTHING
  ELSE is a marker — in Python an annotation without a value (`TODO: fix`,
  `type: ignore`), in Go a label over a bare name (`TODO: fix`). Java's
  grammar has neither shape, so its answer does not move. Without this the
  rule would flag nearly every TODO marker in every Python and Go tree.
- **THE RECEIVER CLAUSE POINTS AT ONE PLACE.** The clause is about a TYPE, so
  a type with two offending methods is ONE violation.

## 3. The requirement set

`.agents/requirements/style-semantic-provider.md` — R-STYLE-1 … R-STYLE-9,
each with its own `- check:` and `- source:` lines, the wire between the plugin
and the front ends, and an out-of-scope section that names what this round did
not touch.

The nine requirements, in one line each:

| | requirement | the check that proves it |
| --- | --- | --- |
| R-STYLE-1 | the compiler says what a declaration is | each front end answers `documentSymbols` for its own language, in ONE shape |
| R-STYLE-2 | the measurement asks the compiler, and the compiler decides | the tool asks the provider IN PROCESS; a violation both passes see is reported once; the report names the oracle |
| R-STYLE-3 | the comment belongs to the declaration | a javadoc an annotation separates from its method is still that method's javadoc |
| R-STYLE-4 | the rule applies to what the compiler says the declaration is | an interface's method and field are judged; a constant is judged as a constant |
| R-STYLE-5 | a type is judged as a type | a type's methods in TWO files are one type, and the finding names the type |
| R-STYLE-6 | the docstring is true | a docstring naming a parameter the signature lacks is measured; one naming them all is clean |
| R-STYLE-7 | a comment that carries code | a comment that is code is measured, and a comment that is prose is clean, in each of the three languages |
| R-STYLE-8 | the measurement says what it did not measure, and why | with the Go toolchain absent the report says why, and the text measurement still runs |
| R-STYLE-9 | the suite proves it, and the check can fail | each new check fires on a fixture built to break it; a mutated expectation turns it red |

Two amendments carry what the round's own evidence forced, after the lanes had
delivered: **Amendment 1** (the report's shape after the semantic pass; the
`DSH_COMPILER_PATH` lever, because the machine's own registry PATH cannot be
taken away by an empty environment and R-STYLE-8's "no toolchain" half had no
other way to be shown; the Go PACKAGE, because a type's methods may live in
different files of one package; the comment-carries-code rule in the three
languages) and **Amendment 2** (the report's shape CORRECTED; the merge per
(file, clause); the marker carve-out; the clause each violation belongs to —
a constant is judged as a constant, a constructor is not judged by the naming
clauses, the more specific clause wins, the receiver clause points at one
place, the doc clause fires only where a doc EXISTS). A fifth item, added at
the end, records the ruling on the docstring-truth clause's RULE ID: it is
measured under `shared#3#67`, and `python#15#4` stays OPEN with a reason that
names where each of its parts is decided — the `shared#3#66` precedent, two
corpus bullets and one measurement.

## 4. The lanes

| task | lane | what it delivered | its own evidence |
| --- | --- | --- | --- |
| task-77 | developer bed-builder | the Python front end answers `documentSymbols` (`python-semantics.py`, 1231 lines) | the shape field by field; the four existing operations unchanged |
| task-78 | developer path-fixer | the Java front end answers `documentSymbols` (`JavaSemantics.java`, 1523 lines) | `javac -Xlint:all` exit 0; both wires byte-identical; 92 checks |
| task-79 | developer edge-maker | the Go front end answers `documentSymbols` (`go-semantics.go`, 1700 lines) | the fixture answers 21 symbols; a TWO-FILE probe; `gofmt -l` clean, `go vet` exit 0 |
| task-80 | developer id-reader | the tool's semantic pass (`semantic.mjs`, new) and the merge in `check.mjs` | one finding per (rule, line); a refusal keeps the file measured; the clean tree measures clean |
| task-82 | developer bed-builder | the Python front end's bare-annotation carve-out | `TODO: fix` and `type: ignore` prose; `x = 1` and `x: int = 5` code |
| task-83 | developer edge-maker | the Go front end's label carve-out | `TODO: fix` prose; a labelled CALL stays code |
| task-84 | developer id-reader | one receiver finding per type, not one per offending method | the three-receiver fixture: ONE finding, at the first method that differs |
| task-81 | tester corpus-writer | the suite's semantic checks and the health-baseline re-measure | 297 checks; 23 mutated expectations → 124 red; the suite restored byte for byte |

The lead's own work: the requirement set, the decision record and its
addendum, the design amendment, the README, the provider's client
(`tools/lsp/index.mjs` — `askCompiler` and `assertSymbolsAnswer`), the four
rulings the lanes' questions forced, the acceptance review of the tree, the
records, the commit and the push.

## 5. The measurement, as measured

The lead's own probe, on a three-language tree the lead wrote for the purpose
(one Go file, one Python file, one Java file), run through the tool's own CLI
in the tool's own JSON mode:

```
ORACLES:
  python -> compiler
  go     -> compiler
  java   -> compiler
FINDINGS:
  server.go:10:18    oracle=compiler  type Server has methods with receiver names d and s
  Server.java:2:22   oracle=compiler  constant 'maxPort' is not UPPER_SNAKE_CASE
  Server.java:4:9    oracle=compiler  method 'get_port' holds an underscore
  parse.py:1:1       oracle=text      the module carries no docstring
```

Four things this shows, each of them a clause the text pass alone could not
decide:

- the Go receiver clause is measured OVER THE TYPE, and it names the type
  (`type Server has methods with receiver names d and s`) — the text pass saw
  one file's lines and never the type's method set;
- the Java constant is judged as a CONSTANT (`constant 'maxPort' is not
  UPPER_SNAKE_CASE`), where the text pass had said `field 'MAX_PORT' is not
  camelCase` — a guess the compiler contradicts, and the round's own measured
  false positive;
- the Java method with an underscore is reported under the UNDERSCORE clause
  (`method 'get_port' holds an underscore`), not the casing clause — the more
  specific clause wins;
- the module docstring is still the TEXT pass's business (`oracle=text`), and
  it says so.

The docstring-truth clause, probed separately with a Sphinx-form docstring
naming a parameter the signature does not have:

```
parse.py:1:1  oracle=compiler  the docstring names 'port', which the signature does not have
```

And the open rules the report names, fourteen of them, unchanged in count:
`shared#3#63`, `shared#3#64`, `shared#3#65`, `python#15#4`, `typescript#15#2`,
`typescript#15#4`, `typescript#15#5`, `typescript#15#6`, `java#15#4`,
`java#15#5`, `go#15#4`, `go#15#7`, `rust#15#2`, `rust#15#4`.

## 6. The suite

`node test/style-check.test.mjs` → **297 checks, ALL CHECKS PASSED**. The
suite's own checks are unchanged: the diff is 627 insertions and 0 deletions —
every new check is an addition, and the existing proofs (the tool writes
nothing into the tree it measured; the corpus's rules are anchored; a rule
that moved stops the measurement) still hold.

**The red proof** (R-STYLE-9's own demand: a check that cannot fail is not
verification). The suite lane's script reads the suite, inverts 23 new
expectations by unique anchors, writes the mutated file, runs the suite,
restores the original and prints `RESTORED: byte for byte` — and refuses to
run, exit 2, if any anchor is missing (that guard caught one bad anchor, which
was fixed). The mutated run: **297 checks, 124 FAILED, 89 distinct red check
names**, and every new check family is in that list: the one-location merge,
the per-language oracle, the receiver naming and its line, the eight clean
fixtures, every fixture's oracle/message checks, the four toolchain-refusal
checks, the clean tree's five per-language oracle checks and the two
seam-reason checks.

**The whole plugin**, on the lead's own run of `node test/run.mjs`:

```
19 test suites, 1938 checks executed
ALL SUITES PASSED (19 suites, 1938 checks)
```

with the LSP provider's suite at 84 checks and all three arms RAN (the
compiler's answers, the Java front end's answers, the Go front end's answers),
and the module-coverage gate at 13 checks, green.

## 7. The health baseline

`test/fixtures/health-baseline.json` is the G23 record: the JavaScript shipped
set moves from **13 modules and 9 022 lines to 14 modules and 10 095 lines**.
One module is new — `tools/code-style/semantic.mjs` (747 lines; its longest
measured function is `goPass` at 84, starting at 410) — and the four modules
the round touched moved with it: `check.mjs` 373 → 456 (the report's merge per
file and clause, the oracle and message on every finding, the per-language
`oracles` array), `detectors.mjs` 775 → 831 (the Go doc clause fires only on
a declaration that HAS a doc), `rules.mjs` 319 → 378 (every rule row carries
its oracle and the clause it decides), `tools/lsp/index.mjs` 1 060 → 1 188 (the
registry searches `DSH_COMPILER_PATH` when it is present, and its refusals are
named).

Two recorded function spans moved for a reason that is NOT a bigger body: the
gate measures a span from a top-level declaration to the line before the next
one, so `check.mjs`'s `main` is now 52 (it starts at 405) and `rules.mjs`'s
longest function is no longer `loadCorpus` but `sharedBullets` at 41 (it starts
at 320). Nothing else moved: `client.js`, the three craft modules, `index.js`
and the five `tools/task-graph` modules are byte for byte as G22 recorded them.

## 8. The defects the round found, and fixed

The suite's checks are worth what they catch, and this round's caught three —
each found by a check that could fail:

- `ReferenceError: UNRESOLVED_TYPE is not defined` at `semantic.mjs:506` (the
  constant sits at `semantic.mjs:41`);
- the Java front end reported a CLASS as a method (`method 'Server' is not
  camelCase`) and a CONSTANT as a field (`field 'MAX_PORT' is not camelCase`)
  — the clean tree reported both, and it does not now;
- the Go front end flagged `// TODO: fix` as a comment that carries code.

## 9. What this round did NOT measure

Stated, not papered over:

- **R-STYLE-2's structural half.** "The front end it reaches is the one the
  provider's table names" is a fact about the tool's STRUCTURE, and a
  black-box suite can only observe the provider's ANSWER. The lead's own
  review of `tools/lsp/index.mjs` is what covers it: `askCompiler` dispatches
  on the language the provider's own table maps, and `assertSymbolsAnswer`
  checks the answer's shape before anything reads it.
- **The Go doc clause's attribution half.** The case the suite proves — "an
  annotation separates the doc from the declaration, and the doc is still that
  declaration's" — is Java-only, because the corpus's Go section carries no
  annotation analogue. The Go clause itself is covered by the pre-existing
  `go#15#3` fixture.
- **javac's attribution across a blank line.** javac attributes a doc comment
  across a blank line, and no fixture covers that case. The compiler's
  attribution is the authority (the lead's second ruling), so the measurement
  is right; the SUITE does not yet prove it.
- **The receiver suppression's reach at every method of the type.** That the
  text pass's receiver finding is suppressed at every method of the type is a
  property of the code (the loop pushes one suppression per method of the
  group), and it is not separately observable in a fixture where the compiler
  decides the clause: there, the compiler's finding and the text pass's
  finding land on the SAME line — the first method that differs — so the merge
  and the suppression coincide.
- **The lead's review did not read the front ends line by line.** The Java
  front end is 1523 lines and the Go front end is 1700; the lead read the
  provider's client, the tool's three modules, the semantic pass's merge and
  suppression logic, the requirement set and the suite, and ran the checks.
  The front ends' own work was verified by their lanes' measured probes and by
  the provider suite's 84 checks across all three arms.
- **The Go front end's stated limit** (from r23's task-79): an import path
  whose first element holds a domain (`github.com/…`) is NOT looked up, because
  asking the toolchain for it would reach for the network. Such a type stays
  empty, under the rule for a type that does not resolve. The standard library
  resolves.

## 10. The records

- the requirement set: `.agents/requirements/style-semantic-provider.md`
- the decision: `.agents/decisions/2026-12-12-the-style-measurement-reads-the-compiler.md`
- the design of record: `.agents/designs/plugin-global-design.md` (the r23 amendment)
- the README: the style row names `semantic.mjs`, the LSP row names the fifth
  question `documentSymbols`, and the Tests prose says the oracle is named on
  every finding, a violation both passes see is reported once, and a compiler
  that cannot answer is named as not measured with its reason
- the ledger: `.agents/ledger.md` (the `global-design r23` row)
- this report: `.agents/reports/style-semantic-provider.md`
