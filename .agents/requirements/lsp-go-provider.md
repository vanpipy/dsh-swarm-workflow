# Requirements — the Go front end for the LSP seam (work item: `lsp-go-provider`)

## Work item

The plugin's LSP provider answers a question about a file by driving the compiler
that owns that file's language. It answers Python from the interpreter's own
front end, and Java from javac's own semantic model. This work item adds the
third language: a `.go` file is answered from the Go compiler's own semantics —
`go/types`, the type checker the compiler runs for itself — behind the same
single registration, with the Go toolchain's absence a named refusal rather than
an empty answer.

The shape is the shape r21 gave the provider: one provider, one registration
(id `swarm-compiler`), one front end per language, each front end in its own
directory beside the provider that drives it. The Go front end is a third
directory, not a branch inside the provider.

## The facts this round rests on (measured, not assumed)

- The Go toolchain on this machine: `go version go1.27.5 windows/amd64`, at
  `C:\Program Files\Go\bin\go.exe`. GOROOT `C:\Program Files\Go`, GOPATH
  `C:\Users\leroy\go`. (Measured 2026-12-11.)
- The DSH process's PATH is MISSING exactly `C:\Program Files\Go\bin` and
  `C:\Users\leroy\go\bin`, while the machine's own PATH (read from the registry)
  has both. A stale PATH is a real state on a real host, so the provider may not
  depend on the process's PATH alone. (Measured 2026-12-11.)
- The module cache is EMPTY: `C:\Users\leroy\go\pkg\mod` holds no `golang.org`,
  and there is no `cache\download` at all. `golang.org/x/tools` is neither
  present nor fetchable offline, so the front end is STANDARD-LIBRARY ONLY.
  (Measured 2026-12-11.)
- `go run <file.go> <args>` works in FILE-LIST mode outside any module
  (measured: exit 0, the answer correct), so the front end ships as ONE file,
  with no `go.mod` and no build step, exactly as the Java front end ships as
  one `.java` file in the compiler's source-file mode.
- `go list -e -json -export -deps .` costs 148 ms cold and 161 ms warm; a whole
  warm question through the measured probe cost 322 ms. A Go question is
  cheaper than a Java one (1 042–1 232 ms). (Measured 2026-12-11.)
- `gofmt -l` prints nothing on a formatted file (exit 0). The front end must be
  gofmt-clean; `gofmt -l` on it must print nothing.

## R-GO-1 — one registration claims `.go`, and the seam routes to it

The provider's language table gains `.go` → `go`, and the provider's dispatch
table gains the Go front end, so a `.go` file reaches the Go front end through
the same single registration that answers Python and Java. The provider's
`extensionToLanguage` names `.go`. The Python and Java paths keep answering
exactly as they did before this work item.

- check: `provider.extensionToLanguage['.go']` is `'go'`; a question about a
  `.go` file is answered by the Go front end, and the answers for `.py` and
  `.java` are unchanged.
- source: the provider's own contract in `tools/lsp/index.mjs` — the language
  table, the dispatch table, and the single registration.

## R-GO-2 — the answers come from the compiler's semantics, not from a text search

The Go front end asks the Go compiler to type-check the package the file
belongs to, and reads the compiler's own bindings: the object the compiler bound
to the identifier under the cursor, and the objects every other identifier in
the package resolves to. Two identifiers with the same name and the same type
are two different objects when the compiler says so, and the answer follows the
compiler. A text search cannot tell a shadowed local from the field it shadows;
the compiler can, and must.

- check: on the Go fixture, the cursor on a local's use answers the LOCAL's
  declaration, and the cursor on the field's use answers the FIELD's
  declaration — the two declarations are at different places, and the field's
  answer is not the local's.
- source: r21's requirement R-JAVA-2, and the measured probe: asking for
  (14,12) answered `DECL counter.go:7:3` (the field) while asking for (14,20)
  answered `DECL counter.go:12:3` (the local).

## R-GO-3 — the four operations are answered from the compiler's model

All four of the seam's operations are answered by the Go front end:
`goToDefinition` answers the declaration of the object the compiler bound;
`findReferences` answers every site in the package that resolves to that same
object and no other; `goToImplementation` answers the method that implements
the interface method under the cursor, not the interface's own declaration;
`hover` answers the kind, the name and the type the compiler gives the object,
and the range of the name under the cursor.

- check: each of the four operations, at a position in the Go fixture, answers
  the place the compiler's own model names — the implementation for
  `goToImplementation`, the same object only for `findReferences`, and a hover
  whose contents name the object's kind and type.
- source: the seam's four operations (`LSP_OPERATIONS` in `tools/lsp/index.mjs`)
  and r21's R-JAVA-3.

## R-GO-4 — the front end is standard-library only

The front end imports nothing outside the Go standard library. It has no
`go.mod`, no `go.sum`, no vendored dependency and no module cache requirement,
so it runs on any machine that has the toolchain — with no network and nothing
to fetch. This is forced by the measurement: the module cache on this machine
is empty, and a dependency would have to be downloaded to answer a question.

- check: the front end's import block names only standard-library packages, and
  the front end's directory holds one file.
- source: the measured empty module cache, and the Go craft's rule that the
  standard library comes first.

## R-GO-5 — the toolchain's absence is a named refusal, never an empty answer

When no Go toolchain is found, the call FAILS with the code
`LSP_COMPILER_UNAVAILABLE`, and the failure names what is missing (`DSH_GO_HOME`)
and every candidate that was tried. It does not return an empty answer: an
answer with no places reads as "there is nothing here", which is a claim the
compiler never made.

- check: with a candidate list that holds a command that is not there, the
  provider's Go question fails with `LSP_COMPILER_UNAVAILABLE`, and the
  message names `DSH_GO_HOME` and the candidate that was tried.
- source: the provider's own `compilerMissing` contract and r21's R-JAVA-5.

## R-GO-6 — the toolchain is found even when the process's PATH is stale

The Go toolchain is looked for in this order: `DSH_GO_HOME`, then `GOROOT`, then
the names on the process's `PATH`, and then — on Windows — the machine's OWN
PATH, read from the registry (`HKLM\SYSTEM\CurrentControlSet\Control\Session
Manager\Environment` and `HKCU\Environment`). The last of those is there
because a host whose environment was captured before the toolchain was
installed still has the toolchain, and the registry is where the machine says
it is. The registry PATH is read once per session, and only on Windows.

- check: with the process's PATH lacking the Go directory, the provider still
  resolves a Go compiler on this machine, and the resolved path is the one the
  registry names.
- source: the measured PATH gap on this host, and the provider's own rule that
  "the last of those is a promise the machine may not keep, so it is the last
  one tried" (README).

## R-GO-7 — the front end writes nothing into the workspace

The front end runs in the toolchain's file-list mode (`go run <file>`), which
builds into the toolchain's own build cache and leaves no artifact in the
plugin's directory and none in the workspace. A question must not change the
workspace: the repository is clean before and after.

- check: `git status --porcelain` is empty after a Go question; the front end's
  directory holds only its source file.
- source: r21's R-JAVA-6 (the Java front end writes nothing, in the compiler's
  source-file mode), and the measured fact that file-list mode needs no build
  step.

## R-GO-8 — the wire between the plugin and the Go front end

The provider runs the front end with the toolchain it resolved:
`<resolved go> run <front end file> -operation <op> -file <path> -line <n>
-character <n> -workspace <root> -go <resolved go>`.

The flags are the Go idiom (`flag` for a simple binary), and the seam's own
vocabulary is kept at the edges: `-character` is the seam's name for the
column, and the compiler's one-based column is converted to the seam's
zero-based character inside the front end. `-go` carries the toolchain the
provider resolved, so the front end's own `go list` runs the SAME compiler and
does not depend on the toolchain being on the PATH.

The front end answers with ONE JSON object on stdout, in the shape the provider
already reads from the Java front end:

```
{"kind":"locations","locations":[{"path":"<absolute path>","range":{"start":{"line":N,"character":N},"end":{"line":N,"character":N}}}]}
{"kind":"hover","hover":{"contents":"<text>","range":{...}}}
{"kind":"hover","hover":null}
{"error":"<message>"}
```

Positions are ZERO-BASED on both sides. An `{"error":...}` answer (exit 0) is a
semantic failure — the file is not in a package, the cursor is not on an
identifier, the package does not type-check — and the provider turns it into
`LSP_COMPILER_ERROR`. A crash or a non-zero exit is `LSP_COMPILER_FAILED`. A
malformed answer is `LSP_MALFORMED_RESPONSE`. These are the provider's codes,
unchanged.

- check: the front end's answer parses as one JSON object with one of those
  four shapes, the positions are zero-based, and the provider maps each failure
  to the code above.
- source: the provider's `toSeamResult`, `normalizeRange`, `runJavaAnalysis`
  and `runAnalysis` in `tools/lsp/index.mjs`.

## R-GO-9 — the Go fixture, and the suite's expectations are derived from it

The Go fixture is a Go MODULE of its own (it needs a `go.mod`, because
`go list` refuses a directory that is not in a module), holding at least the
cases a text search cannot answer:

- a field shadowed by a local of the same name and the same type;
- a member PROMOTED from an embedded struct (Go's inheritance), so the
  definition answer crosses the embedding;
- an interface method and the method that implements it, so
  `goToImplementation` has something to answer;
- two packages? no — one package is enough for the four operations, and the
  suite's expectations are DERIVED FROM THE FIXTURE'S OWN TEXT (the position of
  a token is found by searching the file's bytes, never by asking the
  implementation), so a change to the fixture moves the expectations with it.

- check: the suite's Go arm derives every position from the fixture's text, and
  the arm's expectations are the compiler's answers, not the fixture's
  appearance.
- source: r21's R-JAVA-4 and the suite's existing helper that finds a token's
  position "as the TEXT places it".

## R-GO-10 — the suite's Go arm, and the arm that skips

The suite gains a sixth arm: the Go front end's answers. It skips, with a
named line, when the machine has no Go toolchain — the same shape the Python
and Java arms have — so a machine without Go runs the suite green and says why
the Go arm did not run. The arm's checks cover R-GO-1, R-GO-2, R-GO-3, R-GO-5
and R-GO-8, and the suite's header names the arm.

- check: with the Go toolchain present the arm runs its checks; with it absent
  the suite prints the skip line and exits 0.
- source: the suite's existing arms (`SUITE ARM: the Java front end's answers =
  SKIPPED (no JDK was found on this machine)`).

## The wire between the plugin and the Go front end

- The front end's file: `tools/lsp/go-semantics/go-semantics.go`, package
  `main`, one file, no `go.mod`.
- The provider's constant for it: `GO_SEMANTICS_SCRIPT` →
  `./go-semantics/go-semantics.go`, beside `ANALYZER_SCRIPT` and
  `JAVA_SEMANTICS_SCRIPT`.
- The command: `<resolved go> run <front end file> -operation <op> -file <path>
  -line <n> -character <n> -workspace <root> -go <resolved go>`, run with the
  front end's own directory as the working directory (the target file's
  directory is where the front end runs `go list`, so the front end's own
  module context never touches the user's project).
- The answer: one JSON object on stdout, the four shapes above, zero-based
  positions, ASCII-escaped strings (every character above the ASCII range is
  escaped, as the Java front end escapes them).

## The amendments to this file

- **Amendment 1 (2026-12-11, the coordinator) — the front end's flags, and why
  they are flags.** The Java front end takes positional arguments; the Go one
  takes flags, because the Go craft's rule for a simple binary is `flag`, and a
  front end whose contract can be read from `--help` is a front end whose
  contract cannot drift silently. The provider builds the argument list either
  way, so nothing else changes.

- **Amendment 2 (2026-12-11, the coordinator) — the arm's number, and the
  field's kind.** Two words in this file were loose, and both are corrected
  here rather than in the code:

  1. R-GO-10 calls the Go arm "a sixth arm". In the suite that landed, the
     groups are numbered 1 to 7, the Python arm is the fourth, the Java arm the
     sixth and the Go arm the SEVENTH. The number was a slip in the counting;
     the substance is unchanged and met — the suite has a Go arm, it runs its
     checks when the toolchain is there, and it skips with a named line when it
     is not.
  2. R-GO-3 asks a hover to name "the kind, the name and the type the compiler
     gives the object". For a struct field the compiler's kind is `field`, not
     `var` — `go/types` prints `field total int` for an object with the field
     flag set, and the Java front end says `field` too. The front end named it
     `var` until it was fixed, and the suite pins the compiler's own wording
     now.

## Out of scope for this work item

- A language server. The provider ships none and this round adds none: the
  compiler is the front end.
- Any language other than Go. Python and Java keep their paths exactly as they
  are.
- Generics, channels, goroutines, cgo and build tags: the front end's answers
  are read from the compiler's model, and these are not exercised by the
  fixture. A question about them may answer "the compiler has nothing to say",
  which is the true empty result, not a failure.
- A `.go` file that is not in a module, or a `_test.go` file: `go list` refuses
  the first and does not list the second, so the front end reports a named
  error. That is the answer, not a bug to fix here.
- Advertising the capability in the prompt or changing the profile.
