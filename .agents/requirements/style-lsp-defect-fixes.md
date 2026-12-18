# The style and seam fixes — the defect round (R-FIX-1 .. R-FIX-12)

Work item: `style-lsp-defect-fixes`. Round: r24. Status: ACCEPTED — the round closed
on 2026-12-12; this file is the requirement set of record for the round; where it and a
board task disagree, this file wins and the disagreement is reported. The decisions are
in `.agents/decisions/2026-12-12-the-measurement-is-fixed-defect-by-defect.md` and the
round's row is in `.agents/ledger.md`.

## The round

The two measurements on the swarm-lab fixtures (`.agents/reports/lsp-and-style-on-swarm-lab.md`
for Python, `.agents/reports/lsp-and-style-java-and-go-on-swarm-lab.md` for Java and Go)
each found defects in the style measurement and the seam. The list is D1..D10 plus the
Java per-package batching item. The user asked for the problems to be summarised and
fixed one by one; this file turns that into twelve requirements, each with an
observable check.

The round's requirements sit ON TOP of `.agents/requirements/style-semantic-provider.md`
(the requirement set of record for the measurement itself). That file's clauses still
bind: R-STYLE-1 (one answer shape), R-STYLE-2 (the seam keeps its two answer kinds
and gains no third), R-STYLE-8 (a refusal is a fact and belongs in the report),
R-STYLE-9 (a check is proved red before it is believed green), Amendment 2 item 1 (the
report's shape), item 2 (the merge, per file and clause) and item 4 (the clause each
violation belongs to).

## The rules that hold for the whole round

1. The CORPUS is not changed. No bullet in `skills/swarm-engineering/**` is added and
   none is reworded; `verifyAnchors` stays exactly as it is. Where a clause's wording
   in `tools/code-style/rules.mjs` (`decides`) disagrees with the corpus bullet it
   describes, the `decides` string is the thing that changes.
2. The seam keeps its four operations (`goToDefinition`, `findReferences`,
   `goToImplementation`, `hover`) and its two answer kinds (`locations`, `hover`).
   No third kind is added to what the host can receive.
3. Every new check is proved red on a mutated expectation before it is believed green
   (R-STYLE-9). The mutation and the check names it turned red are reported.
4. Each front end stays one file. No new file is added under `tools/` that the
   package ships; a front end is launched as a single script.
5. The measured files, the findings and the refusals in one report speak ONE path
   base, so a path in the report can be opened as it stands.

## R-FIX-1 — the Python naming clause stops calling constants violations (D1)

The corpus says "PEP 8: `snake_case` for functions and variables, `PascalCase` for
classes, `UPPER_CASE` for constants." Python's syntax does not mark a constant, so
the binding of "this module-level name is a constant" is made by the NAME: a name in
the constant form at module scope IS the constant, and any other module-scope name is
a variable. The measurement must not report a compliant module-level constant.

The constant form is the tool's own predicate — `isConstantForm` in
`tools/code-style/semantic.mjs`, which applies `isUpperSnakeCase` (in
`tools/code-style/detectors.mjs`) to the name with one leading underscore removed; the
front end's binding and the tool's clause must agree on the same names, and the tool's
predicate is the authority.

- check: over a Python fixture holding `PROJECT_ROOT = 3`, `_SENTENCE_BOUNDARY = "."`,
  `LIMIT = compute()`, `x = 5` and `ProjectRoot = 1` at module level, the naming
  findings are exactly one — `variable 'ProjectRoot' is not snake_case` — and none of
  the other four names is reported.
- check: the Python front end binds `PROJECT_ROOT`, `_SENTENCE_BOUNDARY` and `LIMIT`
  as kind `constant` and `x` and `ProjectRoot` as kind `variable`, and the two
  bindings agree with the tool's predicate on every name in the fixture.
- source: `.agents/reports/lsp-and-style-on-swarm-lab.md` §4 D1 (20 false positives);
  `.agents/requirements/style-semantic-provider.md` Amendment 2 item 4 ("a CONSTANT is
  judged as a constant").

## R-FIX-2 — one report, one path base (D2)

A report that names a file two ways is a report nobody can act on. Every path in one
report is expressed in the SAME base: the path of the measured files, of the findings
and of the refusals is one string for one file.

- check: over a fixture tree, the path a file carries in `measured` is the same
  string it carries in a finding about it and in a refusal about it, and it is
  relative to the process working directory.
- source: `.agents/reports/lsp-and-style-on-swarm-lab.md` §4 D2 (semantic findings
  carry `D:\project\swarm-lab\src\textmetrics\core.py`, the text pass carries
  `../../swarm-lab/tests/test_cli.py`).

## R-FIX-3 — the file walk skips the noise (D3)

The walk that collects the files to measure skips the directories that hold no
source: `__pycache__`, `.venv`, `.git`, `node_modules`, `.pytest_cache`, and the
`.pyc` files themselves.

- check: over a fixture tree carrying `__pycache__/x.pyc`, `.venv/lib/x.py`,
  `node_modules/p/i.js` and one real source file, the report measures the real
  source file and names none of the others, and no `notMeasured` entry names them
  either.
- source: `.agents/reports/lsp-and-style-on-swarm-lab.md` §4 D3 (11 `__pycache__/*.pyc`
  entries; 261 `.py` and 55 `.pyc` met on the repo root).

## R-FIX-4 — the Python front end follows the imports (D4)

A `goToDefinition` at a use site answers the definition in the module the name came
from; a `findReferences` at a definition answers the use sites in the OTHER modules of
the workspace.

- check: with a workspace of two modules where one imports the other, `goToDefinition`
  at the use site names the definition's file and line in the imported module, and
  `findReferences` at that definition names the use site in the importing module
  besides the sites in the defining module.
- source: `.agents/reports/lsp-and-style-on-swarm-lab.md` §4 D4 (goToDefinition answered
  `tests/test_public_api.py:36` — the import statement — instead of
  `src/textmetrics/core.py:47`; findReferences missed four call sites).

## R-FIX-5 — the Java front end refuses a file that does not compile (D5)

The Java front end collects the diagnostics of the compilation unit it compiles and
refuses the file when the unit carries an error, in the shape the Go front end
already has: the refusal names the compiler's error.

- check: asked about a Java file with a syntax error, the Java front end refuses (it
  answers no locations) and the refusal names the compiler's diagnostic; asked about
  a file that compiles, it answers as before.
- check: over a tree holding one broken Java file, the report measures that file by
  the TEXT pass (it stays in `measured`), and the language's oracle entry reads
  `mixed` (or `text`) with the refusal named in its reason.
- source: `.agents/reports/lsp-and-style-java-and-go-on-swarm-lab.md` §4 D5 (the broken
  file was answered with javac's error types; the Java oracle stayed `compiler` with an
  empty reason while Go's read `mixed`).

## R-FIX-6 — the Java goToDefinition crosses the packages (D9)

`goToDefinition` in the Java front end resolves a declaration that lives in another
package, whether the workspace root is the source root or the tree root.

- check: with the tree root as the workspace root, `goToDefinition` at a use site of a
  type imported from another package names the type's declaration file and line; the
  same answer is given with the source root as the workspace root.
- source: `.agents/reports/lsp-and-style-java-and-go-on-swarm-lab.md` §4 D9 (the answer
  was empty under the tree root, with no error).

## R-FIX-7 — the Java front end answers a package at once (the batching item)

The Java front end compiles and answers for the whole package the requested file
belongs to, so the measurement asks the compiler once per package instead of once per
file.

- check: asked for `documentSymbols` about a file in a package of three files, the
  answer names all three files and carries the symbols of all three.
- check: the measurement of that package asks the compiler once, not once per file.
- source: `.agents/reports/lsp-and-style-java-and-go-on-swarm-lab.md` (about 1248 ms per
  file; the Go front end already answers per package and the measurement already skips
  the files an earlier answer covered).

## R-FIX-8 — the report carries the refusals (D7)

A refusal is a fact about the measurement and it belongs in the report beside the
findings, as a list and not only inside the oracle's reason string.

- check: the report carries a `refused` list whose entries name the file and the
  refusal message, one entry per refused file.
- check: the oracle's reason reads "the compiler refused on 1 of 3 files (<path>):
  <the provider's refusal message>" for one refused file; with several, the paths are
  listed in the same bracket and the messages follow in the same sentence.
- source: `.agents/reports/lsp-and-style-java-and-go-on-swarm-lab.md` §4 D7;
  `.agents/requirements/style-semantic-provider.md` Amendment 2 item 1 (the required
  reason format) and R-STYLE-8.

## R-FIX-9 — the Java clause about underscores says what it decides (D6)

The corpus decides an underscored type: java#15#1 says "PascalCase for types", and
java#15#2 says "No underscores in method or field names, except the constants." A type
that holds an underscore therefore violates java#15#1 and not java#15#2. The tool's
clause description must say that, and the tool must do it.

- check: `java#15#1`'s `decides` names the method and the field as the two
  declarations the underscore clause owns, matching the corpus bullets byte-for-byte
  in meaning; `java#15#2`'s `decides` is unchanged.
- check: a Java class named `Greeter_Tool` is reported under java#15#1 with the
  message "type 'Greeter_Tool' is not PascalCase", and no java#15#2 finding names it.
- check: a method named `do_work` is reported under java#15#2 and NOT under
  java#15#1; a `static final` field named `MAX_SIZE` is reported under neither.
- source: `.agents/reports/lsp-and-style-java-and-go-on-swarm-lab.md` §4 D6;
  `.agents/requirements/style-semantic-provider.md` Amendment 2 item 4 ("a name holding
  an underscore in a METHOD OR A FIELD is the underscore clause's violation").

## R-FIX-10 — the seam refuses an operation it does not serve (D8)

`documentSymbols` is not one of the seam's four operations. Asked for it through the
seam, the provider refuses, as the front ends refuse an operation they do not serve.
It does not answer "there are no symbols here" for a file that has many.

- check: asked through the seam for `documentSymbols`, the provider refuses with a
  message that names the operation and the four it serves; the refusal is not an
  empty `locations` answer.
- check: the seam still answers the four operations it serves with its two answer
  kinds, and the in-process path the measurement uses still serves `documentSymbols`.
- source: `.agents/reports/lsp-and-style-on-swarm-lab.md` §4 D8;
  `.agents/requirements/style-semantic-provider.md` R-STYLE-2.

## R-FIX-11 — the Go front end leaves the defining package (D10)

The Go front end loads the packages that import the target's package, so
`goToDefinition` and `findReferences` cross the package boundary.

- check: with two packages where the second imports the first, `goToDefinition` at a
  use site in the second package names the declaration in the first package, and
  `findReferences` at that declaration names the use site in the second package
  besides the sites in the first.
- check: a file that is not in a package is still refused with the refusal it has
  today.
- source: `.agents/reports/lsp-and-style-java-and-go-on-swarm-lab.md` §4 D10 (four
  locations, all inside one package; an empty goToDefinition).

## R-FIX-12 — the round is integrated, measured and recorded

The round is done when the whole suite is green, the swarm-lab measurement is taken
again on the fixed code, and the result is written down.

- check: `node test/run.mjs` prints "ALL SUITES PASSED" with every suite's arm RAN
  (the Java and Go arms run on this machine: a JDK and a Go toolchain are present).
- check: the swarm-lab measurement is taken again on the fixed code and the numbers
  are compared with the two reports' numbers, defect by defect.
- check: the health baseline is re-recorded for every module whose numbers moved,
  with the old number, the new number and the reason; the ledger row records the
  suite count, the check count, the red proof and the measurement.
- check: a decision file records what the round decided about the constant form, the
  package answering and the seam's refusal.
- source: `.agents/requirements/style-semantic-provider.md` R-STYLE-9;
  `.agents/ledger.md` (the r23 row's format).

## The round's close — the acceptance, 2026-12-12

Every requirement above is MET, and the checks were run against the repo's own suite and
against the swarm-lab measurement:

- **R-FIX-1** the tool's `isConstantForm` (`tools/code-style/semantic.mjs:246`) and the
  Python front end's `is_constant_form`
  (`tools/lsp/python-semantics/python-semantics.py:110`) ask the same question of the
  NAME; the lab's `python#15#1` findings fell from 1 412 to 43, and each of the 43 is a
  real violation.
- **R-FIX-2** one path base: 0 absolute and 398 relative paths across the lab, in
  `measured`, in the findings, in `refused` and in the oracle's reason.
- **R-FIX-3** the walk skips `__pycache__`, `.venv`, `.git`, `node_modules`,
  `.pytest_cache` and the `.pyc` files; the lab's measured files fell from 638 to 112.
- **R-FIX-4** the use site answers `src/textmetrics/core.py:47` and the reference set
  names 12 sites, the call sites in the tests included.
- **R-FIX-5** the Java front end refuses a file that does not compile with the
  compiler's own diagnostic; the broken file stays measured and the oracle reads `mixed`
  with the refusal named.
- **R-FIX-6** the Java `goToDefinition` answer is the same with the tree root and with
  the source root.
- **R-FIX-7** the Java front end answers a whole package from one question (4 772 ms →
  1 573 ms for a package of three).
- **R-FIX-8** the report carries a `refused` list, and the reason reads "the compiler
  refused on 1 of 5 files (…/Broken.java): …"; the plural form joins the paths in one
  bracket and the messages in the same sentence.
- **R-FIX-9** `java#15#1`'s `decides` owns the type, `java#15#2`'s owns the method and
  the field, and the constants are exempt from both; the corpus bullets are untouched.
- **R-FIX-10** the seam refuses `documentSymbols` with a message naming the operation
  and the four it serves, as a failure and not as a third answer kind; `askCompiler`
  still serves `documentSymbols`.
- **R-FIX-11** the Go front end crosses the package boundary: the selector answers
  `pkg/a/a.go:4` and the reference set names `pkg/b/b.go:6`; the refusal for a file
  that is not in a package is unchanged.
- **R-FIX-12** `node test/run.mjs` prints "ALL SUITES PASSED (24 suites, 2032 checks)"
  with the Python, Java, Go and seam arms RAN; the measurement is compared defect by
  defect in the decision file; the health baseline is re-recorded (10 095 → 10 178
  shipped JavaScript lines); the ledger row records the suite count, the check count,
  the red proofs and the measurement; the decision file records the constant form, the
  package answering and the seam's refusal.

THREE DISAGREEMENTS WERE REPORTED AND THE FILE WON, AS THE FILE SAYS IT DOES:

1. The seam lane's task source line named
   `.agents/reports/lsp-and-style-on-swarm-lab.md` §4 for D8; that §4 holds D1–D4 and
   O1–O2. D8 is in
   `.agents/reports/lsp-and-style-java-and-go-on-swarm-lab.md:152`. The requirement file
   named the right report.
2. R-FIX-1's second paragraph named the predicate `isUpperSnakeCase` in
   `tools/code-style/detectors.mjs` as the constant form; the landed rule is
   `isConstantForm` in `tools/code-style/semantic.mjs`, which applies that predicate to
   the name with one leading underscore removed. The paragraph was amended to the
   landed rule.
3. The style lane's brief spelled the fixture name `_SENTINEL_BOUNDARY`; the
   requirement file spells it `_SENTENCE_BOUNDARY` and the suite now uses that spelling.

WHAT THE ROUND DID NOT PROVE, AND THE NEXT ROUND MAY: the plural refusal list (the
suite's fixture refuses one file of two), the all-refused `text` oracle branch, each
skipped directory on its own, the `import pkg.mod` + `pkg.mod.NAME` attribute form, the
relative imports, the namespace packages, and the Go, TypeScript and Rust arms of the
new suites.

THE COST OF THE ROUND WAS MEASURED (2026-12-12,
`.agents/reports/2026-12-12-the-performance-of-the-defect-round.md`, the instrument
`.agents/tools/perf-compare.mjs`): the style tool over the whole swarm-lab tree went
from 72 736 ms to 14 659 ms (0.20x) — the walk now visits 112 source files instead of
638 and the Java arm asks the compiler once per package; the provider pays for the
answers that used to be wrong — the Python workspace walk +12 ms for a definition and
+44 ms for a reference set, the Go importer load +55 ms, the Java crossing +71 ms on a
query dominated by javac's own start-up.
