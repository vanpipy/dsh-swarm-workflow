# The report — the LSP provider and the code style checker, measured on the Java and Go arms, in swarm-lab (2026-12-12)

Date: 2026-12-12
Work item: the user's instruction — "check java an go in same lab workspace please" (m20355)
Subject: `D:\project\swarm-lab` — the Java and Go fixtures written into it for this measurement, under `.agents/probes/javago/` (untracked). The two tools themselves have no write path into the tree they measure.
Tools measured: the PUBLISHED package installed in the desktop profile — `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` (`dsh-swarm-workflow` 2.0.0, installed 2026-12-12 13:00). The five files this report names are byte-identical (SHA-256) with the repository working tree at `732a3af`, so every defect below is a defect in the repository, not only in the install.
Toolchains: OpenJDK 17.0.19 2026-04-21 (`C:\Program Files\OpenLogic\jdk-17.0.19.10-hotspot\bin\java.exe`), go1.27.5 windows/amd64 (`C:\Program Files\Go\bin\go.exe`).
The records: this report, the Python round's report (`.agents/reports/lsp-and-style-on-swarm-lab.md`), and the r23 decision record (`.agents/decisions/2026-12-12-the-style-measurement-reads-the-compiler.md`). No ledger row: a measurement is not a round, and the two installs set the same precedent.

## 1. What was measured, and how

The lab workspace is a Python project, so the Java and Go front ends had nothing to serve there — that is why the earlier measurement could not judge them. This round built what they need, inside the same lab workspace, under `.agents/probes/javago/`: 12 files, 3 242 bytes, in three trees.

- `java/` — four files: `Greeter.java` (757 bytes), `EchoSpeaker.java` (385), `Greeter_Tool.java` (264), `Speaker.java` (113).
- `javabroken/` — one file, `Broken.java` (71 bytes), which does not compile.
- `go/` — six files and a `go.mod`, in three packages: `probe/` (`counter.go`, `extra.go`, `shapes.go`, `words.go`), `util/` (`util.go`), `brokenpkg/` (`broken.go`, which does not parse).

Three runs of the code style checker against the installed package, each with the package's own corpus (`skills/swarm-engineering`, section 15), each `node tools\code-style\check.mjs <dir> --json`, each exit 1, stderr empty:

- the `java` tree alone, the `go` tree alone, and the whole tree (so the two arms share one report).

One scratch script under `%TEMP%` drives the LSP provider: `createCompilerProvider().query()` for the four questions the seam answers, and `askCompiler()` for `documentSymbols` — the question the style measurement asks in process. Every cursor position was read out of the fixture files themselves, so each question names a real identifier.

Two scratch modules under `%TEMP%` carry the cross-package probes, because "does the answer cross the package line" is the question neither the fixtures nor the lab workspace can answer alone: a Java tree with two packages under `src/pkg/{a,b}` and a Go module with two packages under `pkg/{a,b}`.

## 2. The code style checker, as measured

### The Java arm

| | |
|---|---|
| files measured | 4 |
| lines measured | 69 |
| findings | 5, in three rule groups |
| oracle | `java` → **compiler** (the provider answered for every file) |
| not measured (files) | 0 |
| not measured (rules) | 14 open rules, each with its reason |

**java#15#1** — "`camelCase` for methods and fields, `PascalCase` for types, `UPPER_SNAKE_CASE` for `static final` constants." — 2 locations; oracle `compiler`; paths absolute.
- `Greeter.java:27:16` — method 'CountWords' is not camelCase
- `Greeter_Tool.java:4:7` — type 'Greeter_Tool' is not PascalCase

**java#15#2** — "No underscores in method or field names, except the constants." — 2 locations; oracle `compiler`; paths absolute.
- `Greeter.java:10:20` — field 'my_field' holds an underscore
- `Greeter.java:32:17` — method 'reset_count' holds an underscore

**java#15#3** — "Javadoc on the public surface: the parameters, the return value, the failure modes." — 1 location; oracle `compiler`; path relative.
- `java/Greeter.java:27:16` — the public 'CountWords' carries no javadoc

Four of the five are true positives under the corpus's own clauses. The fifth is not (D6). The constant `MAX_COUNT` is correctly not flagged: the tool's `isJavaConstant` (`semantic.mjs:316-328`) rescues a `static final` field, and the camelCase field `greeting` is correctly not flagged either.

### The Go arm

| | |
|---|---|
| files measured | 6 |
| lines measured | 97 |
| findings | 6, in four rule groups |
| oracle | `go` → **mixed** — the reason names the file the compiler refused |
| not measured (files) | 1 — `go/go.mod` ("the corpus carries no rule set for this file type") |
| not measured (rules) | 14 open rules, each with its reason |

**go#15#1** — "`CamelCase` exported, `camelCase` unexported; initialisms all caps: `UserID`." — 2 locations; oracle `compiler`; paths absolute.
- `counter.go:32:6` — 'Bad_name' holds an underscore
- `extra.go:14:19` — 'Describe_' holds an underscore

**go#15#2** — "A package name is one short lowercase word, no underscore, no `util`." — 1 location; oracle `text`; path relative.
- `go/util/util.go:2:9` — package 'util' is not one lowercase word — and not 'util'

**go#15#3** — "A doc comment starts with the name it documents." — 1 location; oracle `compiler`; path relative.
- `go/probe/words.go:6:6` — the doc comment for 'CountWords' starts with 'Counts'

**go#15#5** — "The receiver name is the same on every method of a type, pointer or value." — 1 location; oracle `compiler`; path absolute.
- `extra.go:4:25` — type Counter has methods with receiver names c and counter

**go#15#6** — "Named fields over embedding: an embedded struct hides where fields came from." — 1 location; oracle `text`; path relative.
- `go/probe/counter.go:18:2` — struct 'Derived' embeds 'Base'

All six are true positives under the corpus's own clauses, and the go#15#5 finding names the type, as that clause decides.

The Go arm refuses `brokenpkg/broken.go` and says so in the report — "the file … cannot be parsed: …:3:14: expected ')', found '{' (and 1 more errors)" — which is the r23 decision's shape: a refusal is a fact about the measurement, and it goes in the report.

### The whole tree

One report over all eleven files: 11 files, 172 lines, 13 findings, 1 not measured, 14 open rules. The Java oracle stays `compiler` with an **empty reason**, while the Go oracle is `mixed` and names its refused file. The Java tree's refusal is missing because the Java front end never refuses a file that does not compile (D5) — and so `javabroken/Broken.java` is measured as if it compiled, yielding two more findings: "the public 'Broken' carries no javadoc" (1:14) and "the public 'oops' carries no javadoc" (3:17).

The path bases split again in every run (the Python round's D2): the compiler-oracle findings carry absolute paths, the text-oracle findings and the whole `measured` list carry paths relative to the process's working directory. The same report names the same file two ways.

## 3. The LSP provider, as measured

### The Java arm

| question | position | answer |
|---|---|---|
| hover | the class name in its declaration | "class Greeter", the range of the whole class |
| hover | `greet` | "method java.lang.String greet(java.lang.String name)" |
| hover | `MAX_COUNT` | "field int MAX_COUNT" — the flags carry `exported`, `static`, `final`, `field` |
| goToDefinition | the `greet(name)` call in `Greeter_Tool.java` | `Greeter.java:22` |
| findReferences | `greet` | 2 locations: `Greeter.java:22`, `Greeter_Tool.java:8` |
| goToImplementation | the interface method `speak` | `EchoSpeaker.java:13` |
| findReferences | the Go type `Counter` | 6 locations, across `counter.go` and `extra.go` |
| documentSymbols | any file | `{kind:'locations', locations:[]}` — empty, where the in-process answer carries the symbols (D8) |
| unknown operation | `rename` | refused: `LSP_COMPILER_ERROR`, "unknown operation: rename" |
| a file that does not compile | `Broken.java` | **not refused** — "method void oops(<any> <error>)" (D5) |
| hover on a blank line | — | the enclosing class, "class Greeter" |
| hover on the keyword `public` | — | null |
| hover on a comment | — | null |

### The Go arm

| question | position | answer |
|---|---|---|
| hover | the type `Counter` | "type Counter" |
| hover | `Add` | "func Add(int n)" |
| hover | `Square.Area` | "func Area() float64" |
| goToDefinition | the `Describe_` call | `extra.go:13` |
| findReferences | `Describe_` | 2 locations |
| goToImplementation | the interface method `Area` | `shapes.go:14` |
| documentSymbols | any file | `{kind:'locations', locations:[]}` (D8) |
| unknown operation | `rename` | refused: `LSP_COMPILER_ERROR`, `unknown operation "rename"` |
| a blank line | — | refused: "the cursor at line 2 character 0 is not on an identifier" |
| a comment | — | refused: "the cursor at line 5 character 11 is not on an identifier" |
| a file that does not parse | `brokenpkg/broken.go` | refused: "the file … cannot be parsed: …:3:14: expected ')', found '{' (and 1 more errors)"; a hover there refuses with "the file … is not in a package" |
| a file outside a module | — | refused: "go list failed in <dir>: exit status 1: go: go.mod file not found in current directory or any parent directory; see 'go help modules'" |

The Go refusals are specific and actionable, and each one names the file or the position it is about.

### The cross-package probes

This is the decisive test for a navigation provider, and the two arms answer it differently.

| arm | question | answer |
|---|---|---|
| Java | goToDefinition on `A.compute`, used in package `pkg.b` — workspace root **is** the source root | 1 location: `pkg/a/A.java:6` |
| Java | the same question — workspace root is the **tree root** (sources under `src/`) | `locations:[]` — empty |
| Java | findReferences on `A.compute` | 3 locations: `A.java:6`, `C.java:5`, `B.java:7` — it crosses packages and files |
| Go | findReferences on the `Counter` declaration, in package `pkg/a` | 4 locations, **all in `a/a.go`** (the declaration, the receiver, `Make`'s return type, the composite literal) — the use in `pkg/b` is absent |
| Go | findReferences **at** the cross-package use site | 1 location: that use site only — not the declaration |
| Go | goToDefinition at the cross-package use sites | `locations:[]` — empty, for both `a.Counter` and `c.Add(1)` |
| Go | hover at the same cross-package use site | "type Counter" — the type is known there, through the export data |

So the Go arm's hover crosses the package boundary and its definition and references do not; and the Java arm's findReferences crosses it while its goToDefinition answers empty unless the caller passes the source root as the workspace root.

## 4. The defects the measurement found

**D5 — the Java front end never refuses a file that does not compile.** `JavaSemantics.answer()` (`tools/lsp/java-semantics/JavaSemantics.java:118-133`) reads the source, gets the system compiler, and hands the file to the Analyzer. The compilation of the file under question uses a **null diagnostic listener** (`:289-290`), and the `DiagnosticCollector` at `:1047` serves only `snippetHoldsCode` (`:1043-1062`) — the comment-code probe. So the file's own compile diagnostics are never read. A broken Java file is answered with javac's error types ("method void oops(<any> <error>)") where the Go front end refuses with a parse error. The consequence reaches the checker: `javabroken/Broken.java` is measured as if it compiled and yields two findings, and the report's Java oracle stays `compiler` with no reason while Go's is `mixed` and names its refused file. The fix belongs in the Java front end: collect the diagnostics of the compilation unit and refuse when the file has errors, in the shape the Go front end already has.

**D6 — the Java style pass applies the underscore clause to methods and fields only, so a type holding an underscore lands on java#15#1.** `javaPass` (`tools/code-style/semantic.mjs:344-394`) checks the underscore clause in the method and field branches (`:355`, `:361`) and not in the class/interface/enum branch (`:375-378`), so `Greeter_Tool` is reported as java#15#1 "type 'Greeter_Tool' is not PascalCase". The corpus disagrees with itself here: java#15#1's `decides` says "a name that holds an underscore is `java#15#2`'s violation and not this one's" (rules.mjs:105-110), and java#15#2's `decides` says "a method or a field the compiler bound holds an underscore; the constants are exempt" (rules.mjs:112-117) — a type is in neither, so the corpus has no clause that decides `Greeter_Tool`, and the tool reports it under the one clause that disclaims it. The fix belongs in the corpus first (a clause for an underscored type, or java#15#1's `decides` narrowed to what it decides), and in the tool's Java branch to match.

**D7 — the report drops the per-file refusal list.** `askLanguage` collects the failures as `{file, reason}` (`semantic.mjs:660-706`), `measureSemantics` returns them as `refused` (`:746`), and `check.mjs` never passes `semantic.refused` into `buildReport` — the string "refused" appears in `check.mjs` only in the help text (`:15`, `:86`). A refused file survives in the report only inside the oracle's joined reason string, so a consumer has no structured field to read. The r23 decision asks for the refusal to be in the report; it is in prose, and it should be in the report as a list too. The fix belongs in `check.mjs`.

**D8 — the seam's two answer kinds cannot carry documentSymbols.** `LSP_OPERATIONS` (`tools/lsp/index.mjs:54`) names four operations, and `documentSymbols` is not one of them; but `toSeamResult` (`:981-1001`) maps a hover answer to `{kind:'hover'}` and **everything else** to `{kind:'locations'}` with `locations: []` when the answer carries none. A documentSymbols request through the seam therefore answers "there are no symbols here" for a file that has many, where the in-process answer carries the symbols and their kinds, the docs and the comments. An operation the seam does not serve should be refused, as the front ends refuse an operation they do not serve. The fix belongs in `index.mjs`.

**D9 — the Java arm's goToDefinition answers empty for a declaration in another package, unless the workspace root is the source root.** `candidateFiles` (`JavaSemantics.java:1301-1308`) returns candidates only for findReferences and goToImplementation (`:1305-1307`); for goToDefinition the compilation units are the requested file alone (`:278-286`), and the imported type is resolved only through `-sourcepath` (`:288`), which `sourcePath()` (`:1252-1262`) builds as the file's own directory plus the workspace root. With the source root as the workspace root the import resolves and the answer is `pkg/a/A.java:6`; with the tree root it does not, and the answer is empty — with no error to say so. findReferences crosses the packages under either root, because it compiles the files it finds by text search. The fix belongs in the Java front end's candidate handling: goToDefinition needs the candidate files too.

**D10 — the Go arm's goToDefinition and findReferences never leave the defining package.** `loadCompiler` (`tools/lsp/go-semantics/go-semantics.go:194-251`) type-checks only the package holding the target file: `listPackages` (`:151-153`) runs `go list -e -json -export -deps .` with `command.Dir` set to the target's own directory (`:447-470`), `findPackage` (`:156-174`) picks that package or refuses ("the file %s is not in a package"), and `compiler.owned` (`:229`, `:250`) holds only that package's files — so `definition()` (`:607-620`) refuses a position in a file it does not own, and `references()` (`:623-644`) scans only the loaded package's `Defs` and `Uses`. The measured answers follow: four locations all inside `a.go`, one location at a cross-package use site, and an empty goToDefinition — where hover crosses the boundary through the export data. The fix belongs in the Go front end's loader: the packages that import the target's package have to be loaded for a workspace-level answer.

**O3 — an observation, not a defect.** The three front ends answer "the cursor is not on an identifier" three different ways: the Java arm answers the enclosing class (and null on a keyword or a comment), the Go arm refuses with "the cursor at line N character M is not on an identifier", and the Python arm answers null. The seam has one contract for three arms, and a consumer cannot rely on one convention.

## 5. What this measurement did not cover

- **The subject's own corpus.** The measurement used the corpus the package ships (`skills/swarm-engineering`, section 15). The lab carries its own corpus under `D:\project\swarm-lab\.agents`, and `STYLE_CHECK_CRAFT_DIR` points the tool at it; that run was not made.
- **The corpus's open rules.** 14 rules are undecided for every language, and this measurement says nothing about them — the fixtures were built to exercise the decided clauses.
- **Rust and TypeScript.** Only the Java and Go arms were measured; the other two front ends had nothing to serve the lab either.
- **The subject's own suite.** `pytest` was not run; the report says what the tools found, not whether the subject passes.
- **The published package's own suite.** It was measured in the install round and is recorded in the install's decision record.
- **The fixtures' own suite.** The Java and Go fixtures are measurement inputs, not a test suite; no test asserts them.

## 6. The records

- This report: `.agents/reports/lsp-and-style-java-and-go-on-swarm-lab.md`.
- The Python round's report: `.agents/reports/lsp-and-style-on-swarm-lab.md` — the same two tools on the lab's Python tree (D1–D4, O1–O2, and the scores 73 and 81).
- The r23 decision record: `.agents/decisions/2026-12-12-the-style-measurement-reads-the-compiler.md` — item 5 is the rule the Go arm's refusal follows and the Java arm's missing one breaks.
- No ledger row: a measurement is not a round, and the two installs set the same precedent.

## 7. The scores

The two tools scored out of 100 on the evidence of this measurement alone — their Java and Go arms. The weights are the Python round's: correctness 30, coverage 20, usability 20, robustness 15, speed 15. Every deduction names the defect that would recover the points, so the weights can be argued with.

### The code style checker, on its Java and Go arms — 70/100

| dimension | weight | score | the deduction |
|---|---|---|---|
| correctness | 30 | 22 | one of the five Java findings is false — a type with an underscore reported under the clause that disclaims underscored names (D6); two more findings rest on a file that does not compile (D5) |
| coverage | 20 | 15 | every decided clause of both languages fired on the fixtures, but java#15#2's clause is only half applied (D6), and the corpus leaves 14 rules open for every language |
| usability | 20 | 13 | one report carries two path bases (D2 again); the per-file refusal list is dropped (D7); the Go oracle's reason joins a relative path and an absolute path in one sentence |
| robustness | 15 | 9 | the Go arm refuses a file that does not parse and keeps measuring, as the r23 decision asks; the Java arm has no refusal path at all for a broken file (D5) |
| speed | 15 | 11 | 4 992 ms for 4 Java files (≈ 1 250 ms a file: a JVM start per file); 981 ms for 6 Go files (≈ 163 ms a file) |

What earns the rest: all six Go findings are true positives, and the clauses discriminate rather than fire — the camelCase field `greeting` and the constant `MAX_COUNT` are not flagged; the open rules are named with their reasons; the corpus, the measured set and the oracle are stated in the report.

With D5, D6 and D7 fixed the score rises to about 81; what is left is the per-file process cost and the rules the corpus has not decided.

### The LSP provider, on its Java and Go arms — 63/100

| dimension | weight | score | the deduction |
|---|---|---|---|
| correctness | 30 | 19 | Go's definition and references stop at the package line, and a cross-package use site answers one location that is not the declaration (D10); Java's goToDefinition answers empty across a package unless the workspace root is the source root (D9); a file that does not compile is answered with javac's error types instead of refused (D5) |
| coverage | 20 | 12 | the Go arm's answers stop at the package line, which is the common case in a multi-package module (D10) |
| usability | 20 | 12 | documentSymbols through the seam answers an empty locations list, which reads as "there are no symbols here" (D8); the three front ends disagree on a position that is not on an identifier (O3) |
| robustness | 15 | 10 | the refusals carry codes and name the file or the position they are about; the Java arm has no refusal path for a broken file (D5) |
| speed | 15 | 10 | 1 141–1 441 ms a question in Java (a JVM start each), 176–413 ms in Go |

What earns the rest: the hover answers carry the signature and the kind, and the Go arm's hover crosses the package boundary through the export data; findReferences crosses files and packages in Java and in Go's own package; the unknown operation is refused in both arms with a code.

With D5, D8, D9 and D10 fixed the score rises to about 83.

### The limits of these scores

- These are the Java and Go arms only. The Python arm carries its own measurement — 73 for the checker and 81 for the provider — with its own defects (D1–D4). The arms are independent; a reader should not average the two, and the navigation defects (D9, D10) are the Java and Go arms' own.
- The corpus measured was the package's shipped one (section 15), not the lab's own corpus under `D:\project\swarm-lab\.agents`.
- The fixtures were written for this measurement, so they are inputs shaped to exercise the decided clauses; a finding's truth is judged against the corpus's clause, not against the fixture's intent.
- These are a judgment on one measurement. The weights are stated so that a different weighting can be applied to the same evidence.
