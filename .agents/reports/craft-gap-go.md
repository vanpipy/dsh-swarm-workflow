# Craft gap: `languages/go.md`

Read-only audit of `skills/swarm-engineering/languages/go.md` (222 lines, 140 bullets).
Question: which best-practice topics a competent Go engineer expects in a file titled
"the idioms, the version floors and the traps" are **absent, weak, or wrong** there, and
where each one would live inside the file's existing nineteen-section shape.

Evidence base: the live file (read in full, with line numbers), a keyword sweep over that
file (literal and word-boundary hit counts, plus the exact line number of every hit for
the terms cited), `shared.md` §3 (lines 92–242) and §4 (lines 243–290), and one read of
`test/method.test.mjs` to see what the shipped suite pins. Every gap row below carries the
search terms and the hit count over `go.md`; every weak rule carries `go.md:line`.

---

## Section map

`go.md` has a §0 plus nineteen numbered sections. Bullet counts are the `* ` lines per
section; the version floors are the floors the section itself names.

| § | Title (file's own wording) | Topic it covers | Bullets | Version floors it carries |
|---|---|---|---|---|
| 0 | How to use this file | how to read the file; how Go differs from the other languages in the directory | 0 (3 prose paragraphs) | none |
| 1 | The surface: layout, packaging, the version floor | one module, `go.mod`, the `go` directive, the four check commands | 5 | Go 1.21 (toolchain), `go 1.22`, Go 1.17 |
| 2 | Typing | `nil`, zero values, implicit interface satisfaction, generics, type assertions | 7 | Go 1.18 (`any`, generics) |
| 3 | Data modelling | struct over map, named types, boundary validation, value-copy semantics | 6 | none |
| 4 | Collections and the standard library | `slices`/`maps`, sort stability, nil map, `append` aliasing, `bytes.Buffer`, `sync.Map` | 6 | Go 1.21, Go 1.23 |
| 5 | Iteration and the loop variable | `range` forms, per-iteration loop var, map order, `defer` in a loop | 7 | Go 1.22 |
| 6 | Errors | error as last result, wrapping, `errors.Is`/`As`/`Join`, `panic`/`recover`, `os.Exit` | 8 | Go 1.13, Go 1.20 |
| 7 | Resources | `defer` discipline, close errors, `sync.Once`, finalizers, one `http.Client` | 6 | Go 1.21 |
| 8 | Files and paths | `os.ReadFile` family, `filepath`, path containment, `os.Root`, atomic write, `bufio.Scanner` | 7 | Go 1.16, Go 1.24 |
| 9 | The shell and the outside world | `exec`, argv vs shell, `http.NewRequestWithContext`, client timeouts | 7 | none |
| 10 | Time and clocks | monotonic clock, UTC, `time.Duration`, injected "now", timers | 7 | none |
| 11 | Concurrency | goroutine lifetime, `context`, channel ownership, one owner of state, `WaitGroup`, `errgroup`, atomics, `-race` | 9 | Go 1.19 |
| 12 | Testing | `testing` package, table-driven, `t.Helper`, `t.TempDir`/`t.Setenv`, `httptest`, `-count=1`, `t.Parallel`, fuzzing | 9 | Go 1.15, Go 1.17, "(1.18)" |
| 13 | The command line | `flag`, parsing in `main`, exit codes, `--json` | 6 | none |
| 14 | Performance | benchmarks, `pprof`, escape analysis, preallocation, `sync.Pool`, complexity, `-trimpath` | 7 | none |
| 15 | Style, naming and docstrings | casing, package names, doc comments, receiver names, embedding, `gofmt` | 7 | none |
| 16 | Dependencies and environments | stdlib first, `go.mod`/`go.sum`, `tidy`, `verify`, MVS, `go.work`/`replace` | 6 | none |
| 17 | Logging and diagnostics | `log/slog`, library-vs-program, levels, stderr/stdout split, `log.Fatal`, secrets | 7 | Go 1.21 |
| 18 | Security | `crypto/rand`, `subtle`, `html/template`, parameterised queries, `os.Root`, secrets, argv, `tls.Config` | 8 | Go 1.24 |
| 19 | The common traps | a 15-line checklist of shipped bugs | 15 | none |

**Totals.** 20 sections (§0 + 19), **140 bullets**, 222 lines. **9 of the 20 sections carry
no version floor** (§0, §3, §9, §10, §13, §14, §15, §16, §19) even though §0 promises
"the idioms, the version floors and the traps" and the file's own §1 is titled "the
version floor".

**Shape.** `test/method.test.mjs:146-167` pins go.md's twenty section titles verbatim, and
`test/method.test.mjs:716` pins the phrase "the same nineteen sections" in the shared
file. So **a new topic cannot become a new section** without changing the suite. Every gap
below is therefore assigned to an existing §; the two rows whose natural home does not
exist (encoding/JSON as its own section; signals and server lifecycle) are marked with
their fallback section and a note that the owner may instead widen the shape and update
the suite.

---

## Gap table

Columns: topic | the bug class it prevents | absence evidence (term → hits over `go.md`)
| priority | kind | target § | added bullets.

**FIRST BATCH** marks the five highest-value rows.

| # | Topic | Bug class it prevents | Absence evidence | Priority | Kind | § | Bullets |
|---|---|---|---|---|---|---|---|
| G-01 **FIRST** | The `select` statement — nil channel in a `select` blocks that case forever; a `select` with no `default` blocks when nothing is ready; `time.After` in a `select` leaks | a goroutine parked on a channel that will never fire; a shutdown path that hangs because a `select` had no `default` | `select` as a word = **0** (both substring hits are English: `selects` go.md:141, `selection` go.md:180); `default:` = 0; `case ch` = 0 | **high** — `select` is the primary Go concurrency construct and §11 never shows one | trap that has shipped + idiom | 11 | 3 |
| G-02 **FIRST** | A panic inside a goroutine terminates the whole process; a `recover` in another goroutine does not catch it | one bad record in a worker pool kills the process and every sibling job | `recover` = **1** (go.md:78, only "works only in a defer"); `panic` = 4 (go.md:41, 57, 78, 127) — none about goroutines; no "goroutine" line within 3 lines of `recover` | **high** — a panic in a goroutine is the cheapest way to take down a service, and §11's "every goroutine needs a way to stop" says nothing about crashing | trap that has shipped | 11 (cross-ref §6) | 2 |
| G-03 **FIRST** | `context.WithCancel`/`WithTimeout` without `defer cancel()` leaks the context and its timer until the parent is done | every request path leaks a timer; `go vet` lostcancel is flagged only after the fact | `WithCancel` = **1** (go.md:80, named only as a `go vet` check); `WithTimeout` = 0; `WithDeadline` = 0; `defer cancel` = 0; `context` appears on 5 lines only (80, 123, 125, 126, 197) | **high** — the file's §11 tells a lane to pass a context but never how to cancel one; `context.Background()` is banned at go.md:126 with no alternative given | idiom + trap that has shipped | 11 | 3 |
| G-04 **FIRST** | `http.Server` without `ReadHeaderTimeout`/`WriteTimeout`, and a server that is never `Shutdown()` on a signal | a slow client pins a connection forever (gosec G112); a deploy drops in-flight requests | `http.Server` = 0; `ReadHeaderTimeout` = 0; `Shutdown` = 0; `signal` = 0; `NotifyContext` = 0; `http.` = 3 lines only (go.md:89, 108, 109 — all client side) | **high** — §9 covers the *client* half of HTTP and none of the server half, in a file whose §0 promises the traps | idiom + trap that has shipped | 9 | 3 |
| G-05 **FIRST** | The result of `append` must be assigned back; `append` to a slice you do not reassign silently writes to a copy | a slice that never grows, and a "fixed" slice that silently corrupts a neighbour's array | `append` = 3 lines (go.md:58 "append may write into another slice's spare capacity", go.md:97 "append-only file", go.md:214) — **no line says the result must be used**; `append(` as a call = 0; `slices.Contains`/`slices.Delete`/`slices.Insert`/`slices.Concat`/`maps.Equal` = 0 each | **high** — the classic shipped Go bug, and §4 covers `append` without ever stating the assignment rule | trap that has shipped | 4 | 3 |
| G-06 | `errgroup.WithContext` and `errgroup.SetLimit` — the file names errgroup but gives no usage | unbounded goroutine fan-out; a worker pool with no concurrency limit | `errgroup` = **1** (go.md:129, a bare mention: "to cancel on error"); `SetLimit` = 0 | **high-med** — the mention is actionable only if the reader already knows the API | idiom | 11 | 2 |
| G-07 | JSON discipline: `json.NewDecoder` + `Decoder.DisallowUnknownFields`, `json.Marshal` returns an error that is nearly always ignored, `omitempty` semantics | a renamed field silently stops round-tripping; a marshal error dropped returns `"null"` to a client | `json` = **2** lines (go.md:152 "`--json`", go.md:221 "json.Unmarshal"); `json.Marshal` = 0; `json.Decoder` = 0; `DisallowUnknownFields` = 0; `Marshal` = 0; `omitempty` = 0 | **high-med** — every API boundary in a Go service is JSON; the file has no encoding ground at all | trap that has shipped + idiom | 9 (see shape note) | 3 |
| G-08 | A nil slice marshals to `null`, not `[]`; a nil map to `null`, not `{}` | an API that returns `null` where the client expects an array; a JSON contract that changes shape between "empty" and "absent" | `null` = **1** (go.md:22, the §0 prose "no null in the type system" — unrelated); `omitempty` = 0; `Marshal` = 0 | **med-high** — nil-vs-empty is the most common Go API contract bug | trap that has shipped | 3 | 2 |
| G-09 | `maps.Keys` returns an `iter.Seq[K]` from Go 1.23 — how to get a sorted key slice (`slices.Sorted(maps.Keys(m))`) | code that compiles on Go 1.21 and fails to build on 1.23; or a map iterated in random order | `maps.Keys` = **1** (go.md:56); `slices.Sorted` = 0; `slices.Collect` = 0; `iter.` = 0 | **med-high** — §5:65 *requires* sorting map keys but §4 gives no way to do it on a modern toolchain | version floor + idiom | 4 | 2 |
| G-10 | Range over an int (Go 1.22) and over a func / `iter.Seq` (Go 1.23) | a lane writes `for i := 0; i < n; i++` boilerplate, or cannot use a lazy sequence | `range over` = 0; `iter.` = 0; `iter.Seq` = 0 — §5:63 says "No lazy sequence, unlike a Python generator", which is now only true of slices | **med-high** — the file claims to carry version floors and stops at 1.22 for iteration | version floor + idiom | 5 (with §4) | 2 |
| G-11 | The `min`, `max` and `clear` builtins (Go 1.21) and the `cmp` package (`cmp.Compare`, `cmp.Or`) with `slices.SortFunc` | hand-rolled min/max helpers that mishandle the tie case; `clear(m)` instead of a delete loop | `min(` = 0; `max(` = 0; `clear(` = 0; `cmp.Compare` = 0; `SortFunc` = 0 | **med** — cheap, checkable, and the file already names Go 1.21 in §4 | version floor + idiom | 4 | 2 |
| G-12 | `testing/synctest` (Go 1.24, stable from Go 1.25) for deterministic concurrency tests; `b.Loop` (Go 1.24) instead of `b.ResetTimer` | a flaky concurrency test that is "fixed" with a sleep; a benchmark that the compiler optimises away | `synctest` = 0; `b.Loop` = 0; `ResetTimer` = 0; `Benchmark` = 0; `t.Cleanup` = 0; `shuffle` = 0; `golden` = 0 | **med-high** — the file's §12 stops at Go 1.18 fuzzing; shared §3.9's "no sleeps" has no Go tool to express | version floor + idiom | 12 | 3 |
| G-13 | `t.Setenv` cannot be combined with `t.Parallel` — it panics ("testing: t.Setenv called after t.Parallel") | a test that panics only under `-shuffle` or in CI where parallel is enabled | `t.Setenv` = **1** (go.md:138); `t.Parallel` = **1** (go.md:142) — both present, the incompatibility is stated nowhere | **med** — a partial match, so this is a gap in the *rule*, not in the vocabulary | trap that has shipped | 12 | 1 |
| G-14 | Never copy a struct that holds a lock; `sync.RWMutex`; `go vet`'s copylocks check | a copied mutex, two goroutines in the same critical section, silent data races | `Mutex` (the type) = **0**; `RWMutex` = 0; `copylocks` = 0; `mutex` = 1 (go.md:128, "a mutex is not an owner") | **med-high** — §3:48 already teaches the slice-copy hazard; the lock case is the same family and is missing | trap that has shipped | 11 (cross-ref §3) | 2 |
| G-15 | `time.Tick` leaks — the ticker cannot be stopped; `time.NewTicker` + `defer Stop()` | one timer per request, never released | `Ticker` = 0; `time.Tick` = 0; `NewTimer` = **1** (go.md:119, `time.After` in a loop) | **med** — go.md:119 fixes half the leak family and names only the timer half | trap that has shipped | 10 | 2 |
| G-16 | Integer overflow and `int` width: `int` is 32-bit on a 32-bit target, so a size or a timestamp must not be an `int` | a build that passes on a 64-bit CI machine and overflows on a 32-bit target | `overflow` = 0; `int64` = **1** (go.md:117, `time.Duration` only); `int32` = 0 | **med** | trap that has shipped | 2 | 2 |
| G-17 | Float equality: `==` on two floats computed differently is false; compare with an epsilon | a flaky threshold check that passes locally and fails in CI | `float` = **1** (go.md:221, "float64" inside the `map[string]any` trap); `epsilon` = 0 | **med** | trap that has shipped | 2 (or §19) | 1 |
| G-18 | `math/rand/v2` (Go 1.22) is the current floor for non-crypto randomness | `rand.Seed` deprecation noise; the old global source shared across goroutines | `math/rand` = **1** (go.md:195); `math/rand/v2` = 0 | **med** | version floor | 18 | 1 |
| G-19 | `crypto/tls`: never `InsecureSkipVerify` in anything but a test | a TLS check disabled "temporarily" and shipped | `InsecureSkipVerify` = 0; `tls` = 2 (go.md:196, 202 — `subtle`, `MinVersion`) | **med** | trap that has shipped | 18 | 1 |
| G-20 | `slog`'s context-aware API: `slog.SetDefault`, `slog.InfoContext(ctx, …)`, `slog.With` attribute groups, `slog.Default()` vs the `log` bridge | logs that cannot be correlated with a request because the context was not carried | `slog` = **2** (both on go.md:185); `SetDefault` = 0; `InfoContext` = 0; `With` (as a slog call) = 0 | **med** — §17 names the handler but never the API a lane calls | idiom | 17 | 2 |
| G-21 | `init()` must not fail, panic, log fatally or exit; `init()` order is by file name | a package that panics at import time in another service's test run | `init()` = **1** (go.md:148, "Parse in `main`, never in `init()`") — the rule covers parsing only | **med-low** — partial match | idiom + trap | 13 | 2 |
| G-22 | Build constraints by file name: `_windows.go`, `_linux.go`, `_test.go`; `GOOS`/`GOARCH` cross-compilation | platform code that only builds on the developer's machine | `_windows` = 0; `GOOS` = 0; `go:build` = **1** (go.md:31) | **med-low** — the file mentions `//go:build` but never the file-name constraint | idiom | 1 | 2 |
| G-23 | Static analysis beyond `go vet`: `staticcheck`, `golangci-lint`, `govulncheck` (Go 1.18+) | lint findings and known CVEs that no check in §1 can see | `vet` = **2** (go.md:30, 80); `staticcheck` = 0; `golangci` = 0; `govulncheck` = 0; `lint` = 0 | **med** — §1 says "these are the checks"; a lane reads that as the whole set | idiom | 1 | 2 |
| G-24 | `fmt` verbs: `%v` on a pointer prints an address, `%w` only works inside `Errorf`, `%d` on a non-integer | a log line full of `0xc000…` addresses, or an error chain that is not a chain | `Sprintf` = **1** (go.md:159); `%v` = 0; `%w` = **1** (go.md:74) | **med** | trap that has shipped | 14 (or §17) | 2 |
| G-25 | Named results + `defer` that assigns to `err`; `err` shadowed by `:=` in an inner scope | the close error silently dropped; a wrapped error lost to a shadowed `err` | `named return` = 0; `naked` = 0; `shadow` = 0 — go.md:86 uses `err =` inside a deferred closure with no signature to attach it to | **med-high** — go.md:86's snippet does not compile as printed (see W-03) | idiom + trap | 6 / 7 | 2 |
| G-26 | `os.MkdirAll` permissions (`0o755` vs `0o700`), `os.CreateTemp`, `os.UserHomeDir`/`os.UserCacheDir` | a world-writable directory holding secrets; a temp file created in a fixed path | `MkdirAll` = 0; `0o7` = 0; `Perm` = 0 | **med-low** | idiom | 8 | 2 |
| G-27 | `context.Canceled` vs a real failure; `context.Cause` (Go 1.20) to recover the cause | a cancelled job reported as a failure, or a failure reported as a cancellation | `context.Canceled` = 0; `context.Cause` = 0; `context` = 5 lines only | **med** | idiom | 6 | 2 |
| G-28 | Starting a goroutine: `go f()` / `go func() { … }()`, and the `chan` declaration and close syntax | a lane that knows the words "goroutine" and "channel" but never sees the launch form or the close form | `go func` = 0; `chan` (as the keyword) = **0** — the file uses the English "channel" 8 times and never the type; `close(` = 0 | **med** — the file's §11 is about goroutines and shows none of the syntax | idiom | 11 | 2 |
| G-29 | `exec` failure vs non-zero exit: `*exec.Error` (could not start) is not an `*exec.ExitError` | a missing binary reported as "exit code 1" | `cmd.` = 5 lines (go.md:103, 105, 106, 107 ×2) — none distinguishes a start failure | **med** | trap that has shipped | 9 | 1 |

**Shape note.** G-07 (encoding/JSON), G-08 (nil-vs-empty in the wire shape) and G-04
(server lifecycle/signals) have no natural home in the current nineteen: §9 is "the shell
& the outside world" and can hold them, but a Go engineer's file usually gives encoding
its own section. The options for the owner are (a) place them in §9 and §3 as marked
above — compliant with the pinned shape, or (b) add a §20 "Encoding and the wire" and
change `test/method.test.mjs:146-167` (which lists go.md's titles verbatim) and the
"same nineteen sections" phrase at `test/method.test.mjs:716`. Option (b) also forces the
same decision for the other four language files, so (a) is the cheaper first move.

---

## Weak or wrong rules

Each entry cites `go.md:line`, says what is wrong, and gives the corrected form.

**W-01 — `go.md:56`** "`maps.Keys` returns a slice in Go 1.21 and an iterator in Go 1.23."
Incomplete, and it contradicts §5:65. It does not say *what* the iterator is
(`iter.Seq[K]`), not that the standard-library signature **changed** (so code written for
1.21 does not build on 1.23+), and it gives no way to satisfy §5's "sort the keys when the
order matters" — `slices.Sorted(maps.Keys(m))`.
*Corrected:* "`maps.Keys` returns `[]K` in Go 1.21 and an `iter.Seq[K]` from Go 1.23; on
1.23+ use `slices.Sorted(maps.Keys(m))` for sorted keys, `slices.Collect(maps.Keys(m))`
for a slice."

**W-02 — `go.md:37`** "The zero value of every type is usable: `var b bytes.Buffer` needs no
setup." Over-broad. Every type has a *valid* zero value; not every zero value is *useful*:
`http.Client{}` has no timeout (which contradicts go.md:109), `(*sql.DB)(nil)` is not
usable, `time.Time{}` is the zero instant, and a zero `sync.Mutex` is fine but a zero
`bytes.Buffer` in a struct is not the same as an initialised one.
*Corrected:* "Every type has a valid zero value; not every zero value is useful —
`http.Client{}` has no timeout, a nil `*sql.DB` is unusable, `time.Time{}` is the zero
instant. Say in the doc which types must be built."

**W-03 — `go.md:86`** "To see the close error: `defer func() { err = errors.Join(err, f.Close()) }()`."
The snippet does not compile as printed unless the enclosing function has a **named**
result `err` — and the file never says so. A lane copying it into a function with unnamed
results gets "undefined: err", or worse, assigns to an unrelated local.
*Corrected:* "`func f() (err error) { fh, err := os.Open(p); if err != nil { return err };
defer func() { err = errors.Join(err, fh.Close()) }(); … }` — the result must be **named**
or the deferred closure cannot assign it."

**W-04 — `go.md:151`** "`os.Exit` skips the deferred functions, so close and flush before you
exit." "flush" has no referent: `bufio.Writer` and `Flush` appear **nowhere** in the file
(`bufio.` = 3 lines, all `bufio.Scanner` at go.md:99). The bullet names an action the
reader has no object for.
*Corrected:* "`os.Exit` and `log.Fatal` (go.md:190) skip the deferred functions — close the
file and call `Flush` on the `bufio.Writer` explicitly before you exit."

**W-05 — `go.md:149`** "`flag` writes the usage to stderr and exits 2 on a parse error."
True only of the default `flag.CommandLine` (`ExitOnError`). A
`flag.NewFlagSet(name, flag.ContinueOnError)` returns the error and exits nothing, so the
bullet teaches a lane to assume an exit that does not happen.
*Corrected:* "the default `flag.CommandLine` prints the error and the usage to stderr and
exits 2; with `flag.NewFlagSet(name, flag.ContinueOnError)` you get the error back and
nothing exits — check it."

**W-06 — `go.md:105** "`cmd.Run()` returns an `*exec.ExitError`: check the exit code and the
stderr." An `*exec.ExitError` comes only from a process that ran and exited non-zero; a
command that could not be started returns `*exec.Error`/`*os.PathError`. A lane that does
`errors.As(err, &exitErr)` and prints "exit code 1" for a missing binary reports the
wrong thing.
*Corrected:* "`cmd.Run()` returns `*exec.ExitError` when the process ran and exited
non-zero; a command that could not start returns `*exec.Error` — test for both before you
read an exit code (`exitErr.ExitCode()` is -1 when the process was signalled)."

**W-07 — `go.md:106** "`cmd.CombinedOutput()` gives a short command's output as one string."
Merges stderr into stdout, which contradicts the file's own rule at go.md:189 ("One
diagnostic per failure, on stderr; results go to stdout"), and buffers the whole output in
memory with no bound.
*Corrected:* "`cmd.CombinedOutput()` merges stderr into stdout and buffers it all in
memory — set `cmd.Stdout` and `cmd.Stderr` separately for a long-running command."

**W-08 — `go.md:87** "`sync.Once` for a one-time init, `sync.OnceValue` (Go 1.21) for a
return value." Omits the shipped trap: a `Do` that panics is still counted as done, so the
next caller silently receives the zero value.
*Corrected:* add "a `Once.Do` that panics still marks the once as done — the next caller
gets the zero value; keep the initialisation in a function that cannot panic."

**W-09 — `go.md:114** "`time.Now().UTC()` for a stamp that leaves the process." `.UTC()`
**strips the monotonic reading**, so a UTC time must never be the base of a `time.Since`;
§10:113 leads the reader to think the monotonic reading survives.
*Corrected:* "`time.Now().UTC()` strips the monotonic reading — use it for a stamp that
leaves the process, never as the base of a `time.Since`."

**W-10 — `go.md:38** "An interface is satisfied implicitly; keep it in the package that uses
it." Half a rule. The other half — the implementing package must **not** import the
interface's package, which is what makes the dependency one-way — is the part that
prevents the import cycle, and it is missing.
*Corrected:* "define the interface in the package that uses it; the implementing package
must not import it — that is what keeps the dependency one-way and the cycle impossible."

**W-11 — `go.md:40** "Generics (Go 1.18) for a container or an algorithm; a constraint is a
type set." Omits the two limits that make lanes write code that does not compile: a type
parameter cannot be a method receiver, and a generic function's result type does not feed
type inference.
*Corrected:* add "a type parameter cannot be a receiver; inference does not use the result
type; `slices`/`maps` already cover most containers."

**W-12 — `go.md:29** "A `go 1.22` directive turns on the per-iteration loop variable
(section 5)." It reads as if `go 1.22` exactly is the trigger, and does not say the
directive is a per-module floor (a file in the module cannot opt out).
*Corrected:* "a module whose `go` directive is 1.22 **or later** gets per-iteration loop
variables; the directive is the floor for the whole module, not per file."

**W-13 — `go.md:143** "Fuzzing: `FuzzX(f *testing.F)` with a seed corpus, run with `-fuzz`
(1.18)." The version-floor notation differs from every other bullet in the file, which
writes "(Go 1.18)". It also does not say the seed corpus is committed under `testdata/`,
nor that `-fuzz` runs one target at a time.
*Corrected:* "… run with `-fuzz` (Go 1.18); the seed corpus lives in `testdata/FuzzX` and
is committed; `-fuzz` runs one target per invocation."

**W-14 — `go.md:208** "A nil interface holding a typed nil pointer: `i != nil` is true."
Correct and important, but it states the hazard without the fix; the file gives no way to
return an error that is honestly `nil`.
*Corrected:* "… — return an untyped `nil`, or test with `v, ok := err.(*MyErr)`."

**W-15 — `go.md:160** "`sync.Pool` for buffers that churn; one buffer per goroutine, not per
call." Omits that the pool may drop any item at any garbage collection, so it must never
hold a live resource.
*Corrected:* "the pool may drop any item at any GC — put only buffers in it, never a file
handle, a request or a connection."

**W-16 — `go.md:202** "`tls.Config` with `MinVersion: tls.VersionTLS12`." Checkable but
incomplete: the far more common shipped mistake (`InsecureSkipVerify: true`) is not
mentioned anywhere in the file (`InsecureSkipVerify` = 0 hits).
*Corrected:* "… and never `InsecureSkipVerify` outside a test."

**W-17 — `go.md:136** "Table-driven: a slice of cases, one `t.Run` per case." Omits the
practice that makes the output readable — the case's name becomes the sub-test name — and
never mentions `t.Skip` for an inapplicable case.
*Corrected:* "give each case a name and pass it to `t.Run(name, …)`; `t.Skip` a case that
does not apply to the platform."

**W-18 — `go.md:96` and `go.md:199** "`os.Root` (Go 1.24) confines the access itself,
below the check." A version floor with no stated fallback: the check (go.md:95,
`filepath.Abs` + `filepath.Rel`) is a separate bullet that a reader cannot tie to the
floor, so a module on Go 1.23 is left with an unconnected rule.
*Corrected:* "below Go 1.24, contain the path with `filepath.Abs` + `filepath.Rel`; from
Go 1.24, `os.OpenRoot` confines the access itself."

**W-19 — `go.md:204-222 (§19)** "A checklist, not a style guide — each line is a bug that
has shipped." Four of its fifteen lines only repeat a rule that already has a home:
go.md:209 = go.md:124, go.md:211 = go.md:57, go.md:212 = go.md:69, go.md:215 = go.md:115.
A recap is a defensible design, but it spends the section's whole budget on lines that
add nothing, while the traps that appear **nowhere else** (goroutine panic, the `append`
result, the nil interface) are not in it.
*Corrected:* keep the recap but make each line point at the section that owns it, and
spend the remaining lines on traps with no other home.

**W-20 — `go.md:11-19 (§0)** "Everything here is checkable — if a rule cannot be checked,
treat it as advice rather than guidance." The contract is right; the file does not meet it
in three places: "Store UTC, convert at the edge." (go.md:116) and "Complexity first: an
O(n^2) loop beats any constant-factor tuning." (go.md:161) are restatements of the shared
craft with nothing Go-specific to check (see Overlap), and go.md:151's "flush" names an
action with no object in the file.

---

## Overlap with the shared craft

### A. `go.md` bullets that merely restate `shared.md` §3 with no Go-specific value

`shared.md` §3 spans lines 92–242; its twelve pieces are 3.1 Boundaries (98), 3.2 Types
(111), 3.3 Errors (126), 3.4 Dependencies (140), 3.5 State (151), 3.6 Time/concurrency
(163), 3.7 Input/output (174), 3.8 Performance (186), 3.9 Tests (196), 3.10 Security
(211), 3.11 Logging (223), 3.12 Naming (234).

**Pure restatements — no Go mechanism, no Go check (12):**

| `go.md` | the bullet | restates `shared.md` |
|---|---|---|
| go.md:47 | "Validate once at the boundary and convert; inside, assume validity." | :114-116 (3.2 "Parse at the boundary, trust inside") |
| go.md:116 | "Store UTC, convert at the edge." | :168 (3.6) — near-verbatim |
| go.md:118 | "Take 'now' as an argument, so the code can be tested at a fixed moment." | :165 (3.6) |
| go.md:128 | "One owner for shared mutable state; a mutex is not an owner." | :171-172 (3.6) |
| go.md:161 | "Complexity first: an O(n^2) loop beats any constant-factor tuning." | :193 (3.8) — near-verbatim |
| go.md:169 | "A comment says why, the code says what; delete commented-out code." | :235-236, :238 (3.12) — near-verbatim |
| go.md:189 | "One diagnostic per failure, on stderr; results go to stdout." | :131 (3.3) and :231 (3.11) — near-verbatim |
| go.md:191 | "Never log a secret, a token or a whole payload." | :219 (3.10) — near-verbatim |
| go.md:200 | "A secret comes from the environment, never a default that hides a missing config." | :214-216 (3.10) |
| go.md:73 | "The error is the last return value: handle it, or say why it is safe to ignore." | :120 (3.2), :260 (4) |
| go.md:176 | "The standard library first: a dependency is a contract you did not write." | :143-144 (3.4) |
| go.md:201 | "`exec.Command` with an argument list, never a shell string." | :184 (3.7) — **and** it repeats go.md:103 inside the same file |

**Partial — a shared rule with a Go mechanism attached (4):**

| `go.md` | what the Go part adds |
|---|---|
| go.md:156 | "Measure first" is shared.md:189; the Go part is the benchmark command |
| go.md:186 | "A library logs and a program prints" is shared.md:230; the Go part is `fmt.Println` taking the terminal |
| go.md:150 | the exit-code contract is shared.md:132-133; the Go part is go.md:149's `flag` exit 2 |
| go.md:180 | "One version of a module" is shared.md:148; the Go part is minimal version selection |

**Kept — Go-specific and worth its line (checked, not restatements):** go.md:48, :49
(slice copy and comparability), go.md:57 (nil map), go.md:58 (`append` aliasing), :64
(per-iteration loop variable), :65 (map order), :68 (nil channel), :74-77 (`%w`,
`errors.Is`/`As`, `errors.Join`), :79-80 (`os.Exit`, `lostcancel`), :84-86 (`defer`
discipline), :87 (`sync.OnceValue`), :95 (`filepath.Abs`+`Rel`), :96 (`os.Root`), :99
(`bufio.Scanner` 64 KiB), :103-109 (`exec`/`http` client), :113-119 (monotonic clock,
`time.Duration`, timers), :123-131 (goroutines, channels, `atomic.Int64`), :135-143
(`t.Helper`, `t.TempDir`, `httptest`, `-count=1`), :147-152 (`flag`, exit 2), :156-162
(`pprof`, `-benchmem`, `sync.Pool`, `-trimpath`), :166-172 (`gofmt`, receiver names),
:177-181 (`go.sum`, MVS, `go.work`), :185 (`log/slog`), :195-202 (`crypto/rand`,
`subtle`, `html/template`, `os.Root`, `tls.Config`).

### B. `shared.md` §4 Go paragraphs that duplicate this file's own sections

`shared.md:260-264` is a nine-sentence Go summary. **All nine sentences duplicate a rule
that `go.md` already carries:**

| `shared.md` | duplicate of |
|---|---|
| :260 "The error is the last return value; handle it or say why it is ignored." | go.md:73 |
| :261 "`fmt.Errorf("...: %w", err)` keeps the chain" | go.md:74 |
| :261-262 "`errors.Is` and `errors.As` test it" | go.md:75 |
| :262 "`context.Context` is the first parameter." | go.md:125 |
| :262-263 "A goroutine needs a way to stop." | go.md:123 |
| :263 "`defer` the unlock." | go.md:84 |
| :263 "`panic` belongs in `main` and in tests, nowhere else." | go.md:78 |
| :264 "`go test -race` in the pipeline." | go.md:131 |
| :264 "Table-driven tests." | go.md:136 |

The duplication is deliberate in one direction — `shared.md:246-249` says the language's
own file holds the pieces and §4 is a brief — but it is a **second copy** that will drift,
and it has already drifted: `shared.md:263` says "`panic` belongs in `main` and in tests,
**nowhere else**" while go.md:78 says "`panic` belongs in `main` and in tests" without the
restriction, and go.md:126 adds a restriction the shared paragraph does not have
("a library must not call `context.Background()`"). A second copy of the same nine rules is
nine more sentences to keep in step; either `shared.md` §4 should point at
`languages/go.md` by §number, or the Go paragraph should go and the other five languages'
paragraphs should get the same treatment.

---

## Not covered

Explicitly **not** reached or **not** verified by this lane:

1. **The other four language files** (`python.md`, `java.md`, `typescript.md`, `rust.md`) —
   out of scope by the brief; no comparison of how deep each is against Go.
2. **Every other file in the repo** — `index.js`, `README.md`, `package.json`,
   `docs/`, `skills/swarm-engineering/{developer,tester,reviewer}.md`, `.agents/` — out of
   scope by the brief; I did not check whether the plugin's shipped text elsewhere already
   covers any of the 29 gaps (e.g. a README paragraph on `http.Server` timeouts would
   reduce the value of G-04).
3. **`test/method.test.mjs` beyond one read** — I read lines 140-171 (go.md's pinned
   section titles) and grepped it for `nineteen|go.md|languages/`. I did **not** read the
   checks at :444, :688-760 or :748, so I state only what the grep showed: the go.md title
   list is pinned verbatim at :146-167 and the phrase "the same nineteen sections" is
   pinned at :716. Whether adding bullets (as opposed to sections) trips any other check
   is **unverified**.
4. **Whether the shipped suite would accept the changes** — I did not run
   `node test/run.mjs` or `node test/method.test.mjs` (read-only lane, no writes) and did
   not verify that a bullet-count or bullet-content change to go.md stays green.
5. **Go toolchain verification** — no Go toolchain was run. The version floors I assert as
   fact are the ones the file itself already carries (1.13, 1.15, 1.16, 1.17, 1.18, 1.19,
   1.20, 1.21, 1.22, 1.23, 1.24). The floors I *propose* that the file does not carry —
   `math/rand/v2` (1.22), `iter`/range-over-func (1.23), `b.Loop` (1.24),
   `testing/synctest` (1.24 experimental, stable from 1.25), `sync.WaitGroup.Go` (1.25) —
   are from my own knowledge and are **unverified against a toolchain** in this lane; the
   owner should check them against the Go version the plugin targets.
6. **The `select`/goroutine-syntax claims as *bugs*** — I did not write or run a Go
   program, so G-01, G-02, G-03, G-04, G-14, G-15 are code-reading findings, not
   reproductions.
7. **`shared.md` beyond §3 and §4** — §1, §2 and §5 were not read except through the
   section-header grep.
8. **The plugin's own claim about "a lot of best practice missing"** — I audited Go
   only; the same measurement for the other four languages is out of scope and not done.

---

## Method (tool calls used)

**10 tool calls in the investigation phase** (budget 22; the investigation ended on the
"target exhausted / verdict established" threshold, not the budget):

| # | Call | Purpose | Result used for |
|---|---|---|---|
| 1 | `skill swarm-craft-go` | load the plugin's own Go craft (methodology) | framing only |
| 2 | `skill swarm-craft-shared` | load the shared craft | framing only |
| 3 | `read go.md` (full, 222 lines) | the file, with line numbers | the section map, every weak rule, every bullet count |
| 4 | `grep '^#{1,3} ' shared.md` | the line anchors of shared §3 and §4 | the overlap table |
| 5 | `read shared.md:243-292` | §4's Go paragraph, verbatim | overlap kind B, and the drift example |
| 6 | `grep 'nineteen\|go\.md\|languages/' test/method.test.mjs` | what the suite pins | the shape constraint |
| 7 | `pwsh` — keyword sweep over go.md | literal + word-boundary hit counts for ~170 terms | every gap row's absence evidence |
| 8 | `read test/method.test.mjs:140-171` | go.md's pinned section titles | the shape constraint |
| 9 | `grep 'select\|json\|null\|context\|append\|copy\|Mutex\|…' go.md` | locate the ambiguous hits | disambiguating "select"/"null"/"json" |
| 10 | `pwsh` — line-number locator for 28 terms | exact line of every hit of the cited terms | every `go.md:line` anchor in this report |

**Reproduction of the evidence.** The sweep was
`([regex]::Matches($t,[regex]::Escape($term))).Count` for the literal count and
`([regex]::Matches($t,'(?<![A-Za-z0-9_])'+[regex]::Escape($term)+'(?![A-Za-z0-9_])')).Count`
for the word-boundary count, over `Get-Content -Raw` of go.md; the locator loop printed
the line numbers of every literal occurrence of each term. Both were run against the file
as it stands on disk at the time of the audit; re-running them re-derives every hit count
in this report. Every "= 0" claim in the gap table is a word-boundary or literal count of
**zero** for the stated term — no absence was asserted from memory.

**Counts derived by hand, not by tool:** the bullet counts per section and the total
(140) were counted from the line-numbered read (call 3); the "9 of 20 sections carry no
version floor" figure is the count of sections whose lines contain no `Go 1.x` /
`go 1.x` floor, read off the same listing.
