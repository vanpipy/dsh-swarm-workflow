# r25 — the lab's Go cross-package fixture, and the name inside an import statement

Status: CLOSED (2026-12-12) — R-25-1 delivered and independently verified; R-25-2 delivered
and verified; R-25-3 DECIDED (no change).
Round: r25 (2026-12-12), after the r24 defect round closed.
Board tasks: `task-94` (R-25-1), `task-92` (R-25-2), `task-93` (R-25-3 — DECIDED 2026-12-12: the rules stay as they are, no change).

## The rules of this round (inherited from r24, unchanged)

- The **corpus is not changed**. Only the tool's own reading of a bullet may move, and
  then the corpus bullet stays byte-for-byte what it was.
- The **seam keeps four operations and two answer kinds**. A refusal names the operation
  it does not serve; it is never an empty answer.
- **Every new check is proved red on a mutated expectation.** The mutation and the checks
  it reddens are named in the lane's report.
- **Each front end stays one file.**
- **One path base per report**: every path in a report is relative to the process working
  directory.

## The measured state this round starts from

The freshly installed plugin (`C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`,
2.0.0, the r24 bytes) measured over the whole swarm-lab on 2026-12-12:

```
counts {files 112, lines 34735, findings 398, notMeasuredFiles 331, openRules 14}
refused 2   (javago/go/brokenpkg/broken.go, javago/javabroken/Broken.java)
by rule  python#15#1 43 · python#15#3 286 · java#15#1 2 · java#15#2 2 · java#15#3 3
          go#15#1 2 · go#15#2 1 · go#15#3 1 · go#15#5 1 · go#15#6 1 · shared#3#66 56 · shared#3#67 0
```

Every path in that report is relative to the one base (the working directory the tool was
invoked with). The Python oracle reads `compiler`; the Go oracle refuses the broken file
with the compiler's own diagnostic; the Java oracle reads `mixed` and names the refusal.

## R-25-1 — the lab carries a Go cross-package fixture, and the plugin answers across it

**Requirement.** The swarm-lab's measurement subject must exercise the Go cross-package
path that r24 fixed (D10). The lab's probe tree holds single-package Go fixtures
(`probe`, `util`, `brokenpkg`) and no package imports another, so the cross-package
answer has only ever been proven against a synthetic fixture under `%TEMP%`, never over
the lab. Round r25 adds a Go fixture to the lab in which one package imports another and
uses the imported package's type, and proves the installed plugin answers across the
boundary.

**Check.**

1. The lab's probe tree holds a Go module with two packages, one importing the other;
   `go build ./...` inside that module exits 0; every file in it carries the Go doc
   comment the corpus asks for and every name the corpus asks for holds.
2. `goToDefinition` at the use site of the imported package's type names the declaration
   inside the imported package's file, at the declaration's own line.
3. `findReferences` at that declaration names the use site inside the importing package,
   besides the sites inside the defining package.
4. The answers in 2 and 3 are the same with the provider's root at the fixture root and
   at the module root.
5. The style tool over the fixture reports the new files as measured, with no finding the
   fixture did not intend, and every path in the report is relative to the one base.
6. A written report in the lab records the fixture, the commands, the answers and the
   findings.

**Source.** the r24 round's residual (the Go cross-package answer was proven only against
a synthetic `%TEMP%` fixture); the user's message m21536, item 1 of the three follow-up
options.

## R-25-2 — a name inside an import statement resolves to what it names

**Requirement.** A name that appears inside an import statement must resolve, through
`goToDefinition`, to what that name names, in every front end where the language makes it
decidable. r24 fixed the use site of an imported name (the definition and the reference
set); the name inside the import statement itself still answers 0 locations in the Python
front end, measured on the lab at `swarm-lab/tests/test_public_api.py` (the
`from textmetrics.core import count_words` line). Where the language leaves the name
undecidable the front end must refuse with a reason that names the operation, not answer
an empty set silently.

**Check.**

1. Python, `from pkg.mod import name`: `goToDefinition` on `name` inside the import
   statement names the declaration of `name` inside `pkg.mod` — the same file and line the
   use site answers.
2. Python, `import pkg.mod`: `goToDefinition` on the module name inside the import
   statement names that module's file.
3. Python, a relative import and an attribute form (`pkg.mod.name`): the answer is either
   the definition or a refusal that names the operation and the reason; the answer is
   never a silent empty set.
4. Go and Java: the behavior on the name inside an import statement is measured over a
   fixture and recorded; where it is wrong it is fixed, where it is right it is pinned by
   a check.
5. Every new check is proved red on a mutated expectation (the mutation and the checks it
   reddens are named).
6. The whole repository suite still prints `ALL SUITES PASSED`, and the r24 behaviours (the
   src-layout re-export, the Java cross-package answer, the Go cross-package answer, the
   seam's refusal) are unchanged.

**Source.** the residual recorded in the r24 report (the import-statement name) and the
user's message m21536, item 3 of the three follow-up options. The corpus is not changed by
this round.

## R-25-3 — the docstring rule: the user's answer (DECIDED — the rules stay as they are)

**The answer (the user, m21630, 2026-12-12): keep the rules as they are.** The tool
already decides the corpus's literal demand: `python#15#3` (the PRESENCE of a docstring —
the module, and every public top-level `def`) and `shared#3#67` (its TRUTH against the
signature — the parameters it names and the return it promises). The clause "what it says"
— `shared#3#65` and `python#15#4` — stays in the not-decided list, because a judgement of
the content is not decidable from the text.

**Consequence.** No `rules.mjs` change, no `detectors.mjs` change, no new check, and no
red proof is owed: no behaviour moves. The corpus stays byte-for-byte. The lab's 88
test-function findings stand as real findings under the rule as it reads today; a lab that
wants them gone writes the docstrings.

**The measurement each reading would have changed, recorded for the next round.**

- (a) **No exemption — CHOSEN.** The rule matches what it matches today: the lab's 88
  test findings stay, and the lab's tests carry docstrings or keep the finding.
- (b) **Literal corpus match.** The rule covers every function the corpus names (methods,
  nested functions and private ones too), which ADDS findings, in the opposite direction
  to (a).
- (c) **Match the content.** The rule checks what a docstring SAYS against the signature,
  which is `shared#3#67`'s clause (measured: 0 findings on the lab today).

**Source.** the user's message m21536 (*"对于 docstring 我认为应该进行匹配，不过对于
docstring 的问题请再次澄清一下"*) and the answer m21630 (*"维持现状：已经按语料字面判定"*).

## The close of r25 (2026-12-12)

### R-25-1 — the fixture is in the lab, and the plugin answers across it

Delivered by the `bed-builder` lane, independently verified by the coordinator against the
host's own language server (`swarm_lsp`), not against the lane's script:

- The fixture: `swarm-lab/.agents/probes/javago/go-cross/module/` — a Go module (`module
  labcross`) with `base/base.go` (`type Counter struct { total int }`) and `app/app.go`
  (`type Runner struct { counter base.Counter }`), the module root inside the fixture root so
  check 4's two roots are different directories.
- `swarm_lsp` goToDefinition at `app/app.go:8:15` → `base/base.go:5:6`; findReferences at
  `base/base.go:5:6` → 6 locations, byte-identical with the workspace root at the module
  root and at the fixture root. The coordinator's own `go build ./...`, `go vet ./...` and
  `gofmt -l .` over the module: exit 0, exit 0, empty.
- The style tool over the fixture: 2 files, 42 lines, 0 findings, 1 not-measured file; over
  the whole `javago` probe tree: 13 files, 214 lines, 13 findings, 2 refusals, both relative.
- The written report: `swarm-lab/.agents/reports/2026-12-12-go-cross-package-fixture.md`.

### R-25-2 — the name inside an import statement resolves, or refuses by name

The Python half was written by the `graph-reviewer` lane and reviewed by the coordinator; the
Go and Java halves were stalled in that lane and were finished by the coordinator.

**What changed**

- `tools/lsp/python-semantics/python-semantics.py` — a `Refusal` exception; `_import_site`
  places an import site on the ALIAS's own line and column (the statement's line left a
  parenthesised import's alias with no place); `_across_module_definition` answers the
  imported module's own file for a plain import and raises `Refusal` instead of answering
  nothing; `_attribute_definition` is rebuilt on `_module_chain`/`_chain_module`; `answer()`
  turns a `Refusal` into `{"error": "<operation>: <reason>"}`.
- `tools/lsp/go-semantics/go-semantics.go` — the compiler remembers each imported package's
  CLAUSE (`clauses`, recorded by the source importer when it checks a package from source);
  an import that names a package under another name now answers that clause; a cursor on an
  import PATH refuses, naming the operation; the "not on an identifier" refusal now names the
  operation too.
- `tools/lsp/java-semantics/JavaSemantics.java` — a name the compiler binds nowhere refuses,
  naming the operation (`unboundNameAnswer`), and a name that names a package refuses
  (`packageNameAnswer`); a position that holds no name at all still answers the true empty
  set, which is the r24 contract and the provider suite's own check.

**The measurement (the coordinator's own, over the working tree's provider)**

- Python, the lab: the alias inside the parenthesised import (`tests/test_public_api.py:40:5`)
  → `src/textmetrics/core.py:47:5` — it was an empty set ("no place") before. The use site
  `:271:12` and the attribute `:271:39` → the same place (the r24 answers, unchanged).
  findReferences at `core.py:47:5` → 12 locations, the alias site among them.
- Go: the alias → the imported package's clause (`base.go`, the `package base` name); the
  import path → `goToDefinition: the cursor at line 2 character 18 is on an import path; an
  import path names a package, not a declaration`.
- Java: the type in an import → the declaration it names (unchanged); the package segment →
  `goToDefinition: the name at line 2 character 19 names a package, not a declaration`; the
  member of a static import → `goToDefinition: the cursor at line 2 character 40 is on nothing
  the compiler binds`.

**The checks and their red proofs**

| suite | checks | the new checks | the red proof |
| --- | --- | --- | --- |
| `test/lsp-python.test.mjs` | 37 | 8 | FAILED 8 of 37 — the expected line and file were mutated |
| `test/lsp-go.test.mjs` | 9 | 2 | FAILED 2 of 9 — the expected clause column and the expected refusal text were mutated |
| `test/lsp-java.test.mjs` | 16 | 3 | FAILED 3 of 16 — the expected declaration column and the two expected refusal texts were mutated |

**The whole suite**: `node test/run.mjs` → `24 test suites, 2045 checks executed`,
`ALL SUITES PASSED (24 suites, 2045 checks)`. The provider suite (84 checks) passes, and it
is the suite that caught the first Java change: a position holding no name must answer empty,
not refuse. That check is the r24 contract and it still holds.

**Residuals, stated as they are.** A Go package loaded from export data (not among the
sources this front end compiled) answers the refusal "whose clause is not among the sources
this front end compiled". Java's static import member is bound by javac nowhere — its use
still resolves, and the import itself now refuses by name instead of answering nothing. The
Python attribute form whose root is not an import still answers an empty set: that is the r24
behaviour, and it is not the name inside an import statement.
