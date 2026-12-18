# Decision — the Go front end answers from go/types, and the toolchain is found past a stale PATH

Date: 2026-12-11
Work item: `lsp-go-provider`
Status: decided by the coordinator on the user's instruction (m18853: *add a Go
front end to the plugin's LSP provider — the seam must answer `.go` questions
from the Go compiler's own semantics, behind the same single registration, with
the compiler's absence as a named refusal*); the implementation is in the lanes
named by `task-73`, `task-74` and `task-75`.

## The question

The r21 decision (`.agents/decisions/2026-12-11-the-provider-is-a-per-language-registry.md`)
chose the shape of the provider: ONE registration, a per-language registry, each
front end asking its own compiler, and no language server anywhere. Its closing
note said: *`go/packages`, `rustc` and the TypeScript compiler API are later
rounds, and each has to earn its place against the same rule: the answer must
come from the compiler, and a missing compiler must be named.*

Go was the third language to be asked for, and it brings two questions the
Java round did not have to answer:

1. **What is the engine?** `go/packages` is the usual answer, and it is a
   dependency — and on this machine the module cache is EMPTY, so a dependency
   would have to be downloaded to answer a question. Is the front end allowed to
   answer with no dependency at all?
2. **Where is the toolchain?** On this host the process's PATH does not name
   the Go directory, and that is not an accident: the process was started before
   the toolchain was installed. The toolchain IS on the machine. Does the
   provider find it, or does it refuse?

## The decision

1. **The engine is `go/types` — the compiler's own model — and the front end
   imports nothing outside the standard library.** `go list -e -json -export
   -deps .` gives the dependency export files, `importer.ForCompiler(fset,
   "gc", lookup)` reads them, `parser.ParseFile` reads the package's own
   files, and `types.Config{...}.Check(...)` builds the model the four
   operations are answered from. `golang.org/x/tools/go/packages` is a
   convenience over exactly this, and it is not used: it would add a
   dependency, a `go.mod`, a `go.sum` and a fetch, and the module cache here is
   empty. The front end has no `go.mod` of its own and runs in the toolchain's
   file-list mode, so it also needs no build step and writes nothing.
2. **The provider finds the toolchain past a stale PATH.** The order is
   `DSH_GO_HOME`, then `GOROOT`, then the names on the process's `PATH`, and
   then — on Windows only — the machine's OWN PATH, read from the registry
   (`HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment` and
   `HKCU\Environment`), read once per session. The last candidate is there
   because a host whose environment was captured before the toolchain was
   installed still has the toolchain, and the registry is where the machine
   says it is. This is the same rule the Java round used for the JDK, and the
   same reason.
3. **The provider stays ONE provider.** The id is still `swarm-compiler`; the
   registry claims `.py` → `python`, `.java` → `java` and `.go` → `go`; the
   seam routes by the final extension and forwards the language id. No second
   seam, no second registration, no language server.
4. **A missing toolchain is a named refusal.** `LSP_COMPILER_UNAVAILABLE`,
   naming the missing toolchain, the setting to set (`DSH_GO_HOME`) and every
   candidate that was tried. Never an empty answer: an answer with no places
   reads as "there is nothing here", which is a claim the compiler never made.
5. **The wire is flags in, one JSON object out.** `flag` is the Go idiom for a
   simple binary, and a front end whose contract can be read from `--help` is a
   front end whose contract cannot drift silently. The answer travels back as
   one JSON object on stdout, in the four shapes the provider already reads
   from the Java front end, with zero-based positions on both sides.

## What it costs, stated plainly

- **A Go question costs a `go list`.** The toolchain has to load the package's
  model before it can answer anything: `go list -e -json -export -deps .`
  takes 148 ms / 161 ms across two runs, and a warm question answers in
  322 ms. The Java front end's question costs 1042–1232 ms because it starts
  a JVM, so the Go front end is the cheaper of the two — but it is not free.
- **The toolchain is the machine's, not the host's.** The DSH runtime ships
  `node`, `pnpm` and `python` — no Go toolchain — so a host without one gets a
  named refusal and no Go answer, and a `.go` question is NOT answered from a
  text search to paper over the gap.
- **The front end answers for the PACKAGE, not for the file.** The model is the
  package's, so a question about one file is answered with the package's
  semantics — which is what "the compiler's own model" means, and is also why
  a file outside a module is a named error rather than an answer.

## What this decision does not do

- It does not add a language server to this host, and it does not need one.
- It does not add a fourth language. `rustc` and the TypeScript compiler API
  remain later rounds, and each has to earn its place against the same rule.
- It does not change the Python or Java paths, their answers, or the seam's
  shape.
- It does not make the front end a general Go IDE backend. Generics, channels,
  goroutines, cgo and build tags are not exercised by the fixture; a question
  about them may answer "the compiler has nothing to say", which is the true
  empty result and not a failure.

## The evidence

- The census: `go version go1.27.5 windows/amd64` at
  `C:\Program Files\Go\bin\go.exe`; `GOROOT` `C:\Program Files\Go`; `GOPATH`
  `C:\Users\leroy\go`; no `GO*` variable in the DSH process's environment; the
  process's PATH names neither the Go directory nor the user's `go\bin`, while
  the registry's HKLM PATH ends `;C:\Program Files\Go\bin` and HKCU's ends
  `%USERPROFILE%\go\bin`; the module cache holds nothing; the repository is
  not inside a Go module (`go env GOMOD` → `NUL`).
- The probe (throwaway, in a temporary directory): the compiler binds the word
  `total` to two different objects — the field declared at 7:3 and the local
  declared at 12:3 — so the use at (14,12) answers the field and the use at
  (14,20) answers the local; the timings above.
- The seam, read for this round: the installed `@deepseek-ai/dsh-lsp`
  `lib/index.js` (109 lines, SHA-256
  `0F0F80159B927CB2EAF09CD11F6987A59CD2C830BE7599B82DE805A092097E5A`) routes
  by the file's final extension and forwards the mapped `languageId` into
  `provider.query({...request, languageId}, signal)` — which is what makes one
  provider for three languages possible at all.
- The deployed seam (a temporary rig, outside the repository): the plugin's
  real provider registered on a byte-identical copy of that file answered nine
  questions with the Go directory removed from PATH — 9 of 9 — and the seam's
  own failure taxonomy held (`LSP_UNAVAILABLE`, `LSP_CONFLICT`, and
  `LSP_UNAVAILABLE` after `dispose()`).
