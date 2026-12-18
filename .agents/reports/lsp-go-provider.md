# The report — the Go front end for the LSP seam (round `global-design r22`)

Date: 2026-12-11
Work item: `lsp-go-provider`
Requirement set: `.agents/requirements/lsp-go-provider.md` (R-GO-1 … R-GO-10)
Decision: `.agents/decisions/2026-12-11-the-go-front-end-answers-from-go-types.md`
Design: `.agents/designs/plugin-global-design.md` (the r22 amendment)
Ledger: `.agents/ledger.md` (the `global-design r22` row)

## 1. The instruction and the choice

The instruction (m18853): *add a Go front end to the plugin's LSP provider — the
seam must answer `.go` questions from the Go compiler's own semantics, behind
the same single registration, with the compiler's absence as a named refusal, a
fixture-derived test arm, and the round's records committed and pushed.*

The choice this round made, and the one thing it did not make:

- **The Go toolchain's own type checker is the engine.** `go/types` is the model
  the Go compiler builds for itself; `golang.org/x/tools/go/packages` is a
  convenience over it and is NOT used here, because the module cache on this
  machine is empty and a dependency would have to be downloaded to answer a
  question. The front end imports nothing outside the standard library.
- **No language server.** The compiler is the front end. The seam the plugin
  talks to is unchanged, and the provider stays ONE provider: the id
  `swarm-compiler` now claims `.py` → `python`, `.java` → `java` and `.go` →
  `go`, and dispatches on the language id the seam derived.
- **A missing toolchain is a named refusal.** `LSP_COMPILER_UNAVAILABLE`, naming
  `DSH_GO_HOME` and every candidate that was tried. Never an empty answer: an
  answer with no places reads as "there is nothing here", which is a claim the
  compiler never made.

The Python and Java paths are untouched in behaviour: the same registry, the
same two front ends, the same four operations.

## 2. The machine's Go, as measured

- **The toolchain**: `go version go1.27.5 windows/amd64` at
  `C:\Program Files\Go\bin\go.exe`; `GOROOT` `C:\Program Files\Go`; `GOPATH`
  `C:\Users\leroy\go`; `GOMODCACHE` `C:\Users\leroy\go\pkg\mod`. The DSH
  process's environment holds no `GO*` variable at all.
- **The PATH gap**: the process's `PATH` names neither `C:\Program Files\Go\bin`
  nor `C:\Users\leroy\go\bin`. The machine's own registry does: HKLM's PATH ends
  `;C:\Program Files\Go\bin` and HKCU's ends `%USERPROFILE%\go\bin`. A process
  started before the toolchain was installed keeps the old PATH — which is the
  case this host is in, and the reason the provider reads the registry.
- **The module cache is EMPTY**: no `golang.org` under `pkg\mod`, and
  `pkg\mod\cache\download` holds nothing. So `go/packages` is neither present
  nor fetchable, and the front end is standard-library only by measurement, not
  by preference.
- **The repository is NOT inside a Go module**: `go env GOMOD` answers `NUL`
  and a walk up to the drive root finds no `go.mod`. So the front end has no
  `go.mod` of its own, and it runs in the toolchain's file-list mode
  (`go run <file>`), which builds into the toolchain's own build cache and
  writes nothing into the workspace.
- **The costs**: `go list -e -json -export -deps .` in the fixture's directory
  takes 148 ms / 161 ms across two runs; a warm question answers in 322 ms.
  The Java front end's question costs 1042–1232 ms on this machine, because it
  starts a JVM.
- **The toolchain is clean**: `gofmt -l go-semantics.go` prints nothing,
  `go vet go-semantics.go` exits 0, `go build` exits 0.

## 3. The front end's shape, measured on this toolchain

One file — `tools/lsp/go-semantics/go-semantics.go`, 677 lines, `package main`,
no `go.mod`, no import outside the standard library.

The engine, in the order it runs:

1. `go list -e -json -export -deps .` in the target file's directory, with the
   toolchain the provider resolved;
2. the dependency export files → `importer.ForCompiler(fset, "gc", lookup)`;
3. `parser.ParseFile` over the package's own files;
4. `types.Config{Importer: importer}.Check(...)` → `types.Info{Defs, Uses,
   Selections}`;
5. the operation's answer, read out of that model.

The four operations and their measured answers on the fixture
(`test/fixtures/lsp/go/counter.go`, module `probefixture`):

| the cursor is on | the operation | the answer |
| --- | --- | --- |
| the field's use (13,10) | `goToDefinition` | the field's declaration (6,1) |
| the local's use (13,18) | `goToDefinition` | the local's declaration (11,1) |
| the field's declaration (6,1) | `findReferences` | three sites: (6,1), (13,10), (18,36) |
| the local's declaration (11,1) | `findReferences` | four sites: (11,1), (12,1), (12,9), (13,18) |
| the promoted member `w.Name` (34,10) | `goToDefinition` | the embedded field's declaration (23,1) |
| the promoted member `w.Name` (34,10) | `findReferences` | two sites: (23,1), (34,10) |
| the interface method `Speak` (39,1) | `goToImplementation` | the implementation (48,13) |
| the field's use (13,10) | `hover` | `field total int` |
| the local's use (13,18) | `hover` | `var total int` |

The decisive measurement is the first two rows. The word `total` occurs six
times in that file; the compiler binds it to two different objects — a field of
the struct and a local of the same name and the same type — and answers two
different declarations for two uses that sit on ONE line. A text search cannot
tell those apart. The fixture is written so that the two uses are on the same
line on purpose: the answer has to come from the compiler.

### 3.1 The seam this front end answers through

The installed `@deepseek-ai/dsh-lsp` (`lib/index.js`, SHA-256
`0F0F80159B927CB2EAF09CD11F6987A59CD2C830BE7599B82DE805A092097E5A`, 109 lines)
routes a query by the file's final extension and forwards the language id it
mapped into `provider.query({...request, languageId}, signal)`. That is what
makes one provider for three languages possible at all. The rig used in §5.5
runs a byte-identical copy of that file, not a re-implementation of it.

## 4. The code that landed

### 4.1 The analyzer — `tools/lsp/go-semantics/go-semantics.go` (new, 677 lines)

One file, standard library only. The flags are `-operation`, `-file`, `-line`,
`-character`, `-workspace` and `-go`; the answer is one JSON object on stdout,
in the four shapes the provider already reads from the Java front end:

```
{"kind":"locations","locations":[{"path":"<absolute path>","range":{...}}]}
{"kind":"hover","hover":{"contents":"<text>","range":{...}}}
{"kind":"hover","hover":null}
{"error":"<message>"}
```

Positions are zero-based on both sides (the compiler's one-based column is
converted inside the front end), and the strings are ASCII-escaped.

**Three defects were found in this file after it landed, and all three were
fixed by the coordinator** (§5.6). The third one — a struct field named as a
`var` — was reported by the lane that wrote the suite, which is the reason
this report can say the suite and the front end were written against each
other rather than one after the other.

### 4.2 The provider — `tools/lsp/index.mjs` (689 → 1 060 lines)

- **The registry**: `EXTENSION_TO_LANGUAGE` gains `.go` → `go`; the one
  registration (`swarm-compiler`) and its id are untouched.
- **The front-end table**: `FRONT_ENDS` gains `go: runGoAnalysis`, beside
  `python: runPythonAnalysis` and `java: runJavaAnalysis`.
- **The toolchain's search order**: `DSH_GO_HOME`, then `GOROOT`, then the
  names on the process's `PATH`, and then — on Windows — the machine's OWN
  PATH, read from the registry (`HKLM\SYSTEM\CurrentControlSet\Control\Session
  Manager\Environment` and `HKCU\Environment`). The registry's PATH is read
  once per session. The last candidate is there because a host whose
  environment was captured before the toolchain was installed still has the
  toolchain, and the registry is where the machine says it is.
- **The wire**: `<resolved go> run <front end file> -operation <op> -file <path>
  -line <n> -character <n> -workspace <root> -go <resolved go>`, run with the
  front end's own directory as the working directory, so the front end's own
  module context never touches the user's project. `-go` carries the toolchain
  the provider resolved, so the front end's `go list` runs the SAME compiler
  and does not depend on the toolchain being on the PATH.
- **The refusal**: `compilerMissing` names the missing toolchain, the setting
  to set (`DSH_GO_HOME`) and every candidate that was tried; the provider
  raises `LSP_COMPILER_UNAVAILABLE`.
- **The coordinator's cache fix**: `goLauncherFrom(candidates, options)`
  remembers a launcher only when the candidate list was the machine's own. An
  explicitly offered list is searched every time — it is the caller's question,
  and a launcher found by an earlier search would answer a different one. The
  code now says what its own comment said.

### 4.3 The tool — `index.js` (3 lines changed)

The tool's front-end table names the Go analyzer beside the Python and Java
ones; the tool's own coordinates and the seam's failure codes are unchanged.

### 4.4 The suite and the fixture — `test/lsp-provider.test.mjs` (64 → 84 checks)

The suite gains the Go arm (§5.1) and the fixture gains a module of its own:

- `test/fixtures/lsp/go/counter.go` — 51 lines, package `probefixture`, TAB
  indented, holding the shadowed field and local, the promoted member and the
  interface method with its implementation;
- `test/fixtures/lsp/go/go.mod` — `module probefixture`, because `go list`
  refuses a directory that is not in a module.

Every position the Go arm expects is derived from the fixture's OWN BYTES: the
line is found by the text that names it (the trimmed line must start with the
marker, and it must match exactly once), and the token's column is found in
that raw line. No line number is transcribed, so a change to the fixture moves
the expectation with it.

## 5. The verification

### 5.1 The suite run

```
node test/lsp-provider.test.mjs
SUITE ARM: the compiler's answers = RAN (…dsh-primary-runtime\dependencies\python\python.exe)
SUITE ARM: the Java front end's answers = RAN (C:\Program Files\OpenLogic\jdk-17.0.19.10-hotspot\bin\java.exe)
SUITE ARM: the Go front end's answers = RAN (C:\Program Files\Go\bin\go.exe)
SUITE CHECKS: 84
ALL CHECKS PASSED (84)
```

```
node test/run.mjs
19 test suites, 1738 checks executed
ALL SUITES PASSED (19 suites, 1738 checks)
```

```
node test/style-check.test.mjs     SUITE CHECKS: 97   ALL CHECKS PASSED
node test/module-coverage.test.mjs  SUITE CHECKS: 13   ALL CHECKS PASSED
```

The Go arm RAN with the launcher the registry path names, and the suite's own
process PATH did not hold the Go directory: the arm's own run is therefore
R-GO-6's evidence, on this machine, every day the suite runs.

### 5.2 The requirement verdicts

| the requirement | the verdict | the evidence |
| --- | --- | --- |
| **R-GO-1** — one registration claims `.go`, the seam routes to it, Python and Java unchanged | met | the arm's checks 2–4: `EXTENSION_TO_LANGUAGE['.go'] === 'go'`, the fake seam's route for `.go` reaches that one provider with the language id `go`; the suite's other arms are green and unchanged |
| **R-GO-2** — the answers come from the compiler's semantics, not a text search | met | the field's use answers the field's declaration and the local's use — on the same line — answers the local's; each object keeps its own reference set; the promoted member answers where it is declared |
| **R-GO-3** — the four operations answered from the compiler's model | met | `goToDefinition` (three cases), `findReferences` (three cases, same object only), `goToImplementation` (the implementation at (48,13), not the interface's own declaration), `hover` (the kind, the name and the type — a struct field is a `field`, a local is a `var`) |
| **R-GO-4** — the front end is standard-library only | met | the front end's import block names only standard-library packages; its directory holds one file and no `go.mod`; it runs on this machine with an EMPTY module cache and no network |
| **R-GO-5** — the toolchain's absence is a named refusal | met | with a candidate list holding a command that is not there, the Go question fails with `LSP_COMPILER_UNAVAILABLE` and the message names `no Go toolchain was found`, `DSH_GO_HOME` and the candidate that was tried |
| **R-GO-6** — the toolchain is found even when the process's PATH is stale | met | the suite's own run resolved `C:\Program Files\Go\bin\go.exe` from a PATH that does not name it; the deployed-seam run (§5.5) did the same with the Go directory removed from PATH |
| **R-GO-7** — the front end writes nothing into the workspace | met | the fixture directory is byte-identical (hashes and modification times) before and after a Go question, and `git status` is unchanged by a run |
| **R-GO-8** — the wire between the plugin and the front end | met | the front end answers one JSON object in one of the four shapes, zero-based on both sides; `{"error":...}` becomes `LSP_COMPILER_ERROR`, a crash becomes `LSP_COMPILER_FAILED`, and a malformed answer becomes `LSP_MALFORMED_RESPONSE` |
| **R-GO-9** — the fixture is a module of its own, and the expectations are derived from it | met | every position comes from the fixture's bytes through `goAt`; the red proof (§5.3) shows the expectations fail when they are wrong |
| **R-GO-10** — the suite's Go arm, and the arm that skips | met | with the toolchain the arm runs its checks; the skip branch prints `SUITE ARM: the Go front end's answers = SKIPPED (no Go toolchain was found on this machine)` and the suite exits 0 with the other 68 checks green. The suite's header names the arm. (The requirement's "sixth arm" is the suite's SEVENTH group — see Amendment 2 in the requirement set.) |

### 5.3 The check that can fail

A green suite proves nothing until a check is shown to go red when the world is
wrong. Three red proofs, each reverted:

1. **The suite lane's discrimination proof** — the local's expected range was
   pointed at the field's declaration and the local's site was added to the
   expected field sites: `FAILED 2 of 80 checks`, exit 1, and exactly the two
   mutated checks failed.
2. **The suite lane's skip proof** — the arm's launcher was pointed at a
   command that is not there: the arm printed its SKIPPED line, `SUITE CHECKS:
   68`, `ALL CHECKS PASSED (68)`, exit 0. The skip is a branch, not a failure.
3. **The coordinator's proof of the two checks added afterwards** — a copy of
   the suite with the field's expected hover type changed to `float64` and the
   local's expected reference set changed to the field's use: `FAILED 2 of 84
   checks`, exit 1, and exactly those two checks failed — the local's reference
   set and the hover's kind. The copy was deleted afterwards; the tree holds no
   copy.

### 5.4 The records that moved

- **`test/fixtures/health-baseline.json`** — re-recorded for the module-coverage
  gate: `tools/lsp/index.mjs` 689 → 1 060 lines, its longest function
  `runJavaAnalysis` at a span of 60 (start 827), and the shipped set 13
  modules and 8 651 → 13 modules and 9 022 JavaScript lines. The Go front end
  is a `.go` file and the gate does not measure it. The previous record is kept
  as `previous`, with a note saying what moved and why.
- **`README.md`** — the `swarm_lsp` section gained the Go paragraph and the Go
  refusal paragraph; the file tree names the Go analyzer and the three
  front ends; the test paragraph names the three claimed extensions and the
  refusal's setting.
- **`.agents/designs/plugin-global-design.md`** — the r22 amendment: what Go
  joins, the measured facts behind it, and what does not change because of it.
- **`.agents/requirements/lsp-go-provider.md`** — the requirement set, with two
  amendments.
- **`.agents/ledger.md`** — the `global-design r22` row.

### 5.5 The deployed seam exercised

The rig (in a temporary directory, outside the repository) registers the
plugin's REAL provider on a byte-identical copy of the installed seam and asks
nine questions through `lsp.query`, with the Go directory removed from the
process's PATH:

- the field's use → the field's declaration; the local's use → the local's
  declaration;
- the field's references → three sites; the local's references → four sites;
- the promoted member → the embedded field's declaration;
- the interface method → `Dog.Speak`; the interface type → `Dog.Speak`;
- the two hovers → `field total int` and `var total int`.

All nine pass, and the seam's own failure taxonomy holds: an extension nobody
claims is `LSP_UNAVAILABLE`, a second registration of the same id is
`LSP_CONFLICT`, and after `dispose()` the provider is gone (`LSP_UNAVAILABLE`).

### 5.6 The three defects the coordinator found and fixed

1. **`goToImplementation` fell back to the declaration.** The front end told
   an interface method from a concrete one by asking whether the signature had
   a receiver. In `go/types` an INTERFACE METHOD CARRIES A RECEIVER — the
   interface itself is the receiver — so every interface method was rejected
   and sent to the fallback. A throwaway program loaded the fixture exactly as
   the front end does and printed the decisive fact (the object is
   `func (probefixture.Speaker).Speak() string`, its signature's receiver is
   `var probefixture.Speaker`, and the interface's method set holds that very
   object). The guard was replaced: the DECLARING INTERFACE tells an interface
   method from a concrete one, and the implementation is found through the
   method set of the package's own concrete types, matched on the name and on
   the signature with the receiver stripped.
2. **The hover's JSON was missing a brace.** `hoverAnswer` closed the end, the
   range and the hover, and never the outer object, so every hover answer was
   `LSP_MALFORMED_RESPONSE` — "Expected ',' or '}' after property value in JSON
   at position 130". The seam proved it before the fix: two of the nine
   questions failed on the malformed answer, not on the answer.
3. **A struct field was named a `var`.** The hover answered `var total int` for
   a field of a struct and `var Name string` for a promoted field, while
   `go/types` names an object with the field flag set a `field`. The front end
   now asks the object whether it is a field. The suite lane found this by
   reading the answers, and deliberately did not assert the field's kind until
   it was fixed — the suite stayed green either way, and the fix is now pinned
   by two checks.

## 6. What this round does not prove

- **No machine without Go was involved.** The skip branch was proved by
  pointing the launcher lookup at a command that is not there, which exercises
  the same catch branch — but no real machine without a Go toolchain ran this
  suite.
- **The front end's internals were verified through its answers, not line by
  line.** The coordinator read the file and fixed three defects in it; a
  branch of the type-checker's error handling that no fixture reaches was not
  exercised.
- **The Go toolchain is the machine's, not the host's.** A host without Go
  gets the named refusal and no Go answer, and a `.go` question is NOT answered
  from a text search to paper over the gap.
- **The fixture's answers are the fixture's.** The fixture is a module of its
  own and the repository is not inside a Go module; a question about a
  `.go` file outside a module is a named error, and a `_test.go` file is not
  listed by `go list`.
- **Generics, channels, goroutines, cgo and build tags are not exercised** by
  the fixture. They are out of scope by the requirement set, not because they
  are hard.
- **No independent lane reviewed this round.** The coordinator reviewed the
  tree, which is the review this report names; the independent review of the
  LSP provider that r20 left open is still owed on `task-67`, and it is the
  user's to start.

## 7. The review

### 7.1 The coordinator's own review of the tree

- The whole diff was read, and the front end's file was read in full.
- Three defects in the front end were found by MEASURING it (the
  `goToImplementation` fallback, the malformed hover JSON, the field named a
  `var`) and fixed in the coordinator's own tree, with the re-test after each.
- The suite lane's first draft was read before it was trusted, and two of its
  checks were found to promise more than they proved: the check named "the
  compiler binds the local's use to the local's declaration" tested the FIELD's
  answer, and the check on the field's reference set expected the LOCAL's use
  among the field's sites. Both were corrected against the compiler's measured
  answers — the field has three reference sites and the local has four — and
  the suite now checks both sets, so the shadowing case is proved in both
  directions.
- The provider's lookup was reviewed for the one thing that could make it
  answer a different question than the one asked: a cached launcher found by an
  earlier search. The explicit-list path no longer caches.
- The health baseline was re-recorded against the gate's own failure messages,
  not against a number written by hand.

### 7.2 The lanes, and what the coordinator did not check

- **The front end and the fixture lane** landed `go-semantics.go` and the two
  fixture files and did not report to the lead; its work was found in the
  tree, measured, and three defects were fixed in it.
- **The provider's registry lane** landed the `.go` claim, the Go front end's
  place in the front-end table, the candidate order and the machine's-registry
  PATH lookup, and reported in full.
- **The suite lane** landed the Go arm with every position derived from the
  fixture's own text, the skip line, the refusal checks and two red proofs,
  and reported in full; it also found the third defect in the front end and
  said so instead of quietly widening the suite's expectations.
- **Not checked by the coordinator**: the front end's every branch (only its
  answers were measured), the Java and Python paths' internals (only their
  suites were run), and a machine without a Go toolchain (only the skip branch
  was exercised).
