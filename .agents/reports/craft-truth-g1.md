# Craft truth, round G1 — the five language files, made true, and the gate that keeps them true

**Requirement:** `task-19` (board) · **requirement of record:** `.agents/requirements/global-design.md` **T3** (it wins over the board description on any disagreement).
**Lane:** Developer, round G1. **Tree:** `D:\project\dsh-plugins\dsh-swarm-workflow`, branch `main`, base commit `d4c147b`. No commit, no push, no branch switch, no stash, no reset — the changes are left in the working tree.

---

## 0. What this round changed

| | before | after |
|---|---|---|
| wrong rules in the five language files | 6 | 0 |
| files carrying the integer-overflow rule | 1 (rust) | 5 |
| bullets in §7 / §10 / §16 | 5 / 5 / 6 per file | 8 / 8 / 9 per file |
| test suites | 11 | 12 |
| checks executed | 807 | **825** (807 + 18 new) |
| section titles changed | — | **0** (`git diff -U0` shows no changed heading line in any language file) |

Owned files written: the five `skills/swarm-engineering/languages/*.md`, `test/craft-truth.test.mjs` (new), `test/run.mjs` (one line), `README.md` (the suite count and the suite list), this report.

---

## 1. The six corrections — before and after

Every bullet was re-read in the tree after the edit (the line numbers below are the ones in the working tree).

### 1.1 `skills/swarm-engineering/languages/rust.md:38` — the `?` operator

Before (line 38):

```
* `Display` for the user, `Debug` for the programmer; `?` needs `E: Debug`.
```

After (`rust.md:38-39`):

```
* `Display` for the user, `Debug` for the programmer; `?` needs `From<E>` on the
  error type, while `unwrap` and `expect` need `E: Debug`.
```

Why: `?` converts the inner error, so it asks the error type for `From<E>`; `Debug` belongs to `unwrap` and `expect`, which *print* the error. The file already said so at its own §6 ("`?` propagates and converts: the error type must implement `From` for the inner error"), so the old bullet contradicted the file.

### 1.2 `skills/swarm-engineering/languages/rust.md:230` — the path check on Windows

Before (line 212):

```
* Normalise an outside path, then check `canonicalize` and `starts_with`.
```

After (`rust.md:230-232`):

```
* Normalise an outside path and check it stays under the root — on Windows
  `canonicalize` returns a verbatim `\\?\` path, so the root has to go through
  `canonicalize` as well before the comparison.
```

Why: `std::fs::canonicalize` returns a verbatim path (`\\?\C:\...`) on Windows, so a prefix comparison against a root that was never canonicalized fails for every legitimate path. The rule now canonicalizes **both** sides, which is true on the platform the plugin runs on, and it says why.

### 1.3 `skills/swarm-engineering/languages/go.md:65` — the sorted map

Before (line 65):

```
* Map iteration order is randomised; sort the keys when the order matters.
```

After (`go.md:65-67`):

```
* Map iteration order is randomised, so a result must not depend on it: sort the
  keys — `slices.Sorted(maps.Keys(m))` on Go 1.23+,
  `slices.Sort(maps.Keys(m))` on Go 1.21 and 1.22.
```

Why: `maps.Keys` returns a slice on Go 1.21 and an iterator on Go 1.23 (the floor the file itself states at `go.md:56`), so "sort the keys" named no implementable form. The bullet now names both forms and the floor each belongs to. `slices.Sorted` is Go 1.23+; `slices.Sort(maps.Keys(m))` is Go 1.21+.

### 1.4 `skills/swarm-engineering/languages/go.md:88` — the close error

Before (line 86):

```
* To see the close error: `defer func() { err = errors.Join(err, f.Close()) }()`.
```

After (`go.md:88-90`):

```
* To see the close error, name the result it assigns to:
  `func read() (err error) { defer func() { err = errors.Join(err, f.Close()) }(); ... }`
  — the snippet only compiles with a named `err`.
```

Why: the snippet as it stood assigned to an `err` that the bullet never declared; copied into a function it does not compile. The bullet now shows the named result, which is what makes the assignment legal, and says so.

### 1.5 `skills/swarm-engineering/languages/java.md:37` — nullness

Before (line 37):

```
* No nullness in the type system, unlike TypeScript's `strictNullChecks`.
```

After (`java.md:37-39`):

```
* Unlike TypeScript's `strictNullChecks` or Kotlin's null types, Java's type
  system carries no nullness: model the absence explicitly — `Optional` on the
  way out, a null check or a `@Nullable`/`@NonNull` annotation at the boundary.
```

Why: read as a prohibition, the old bullet banned the very tool `shared.md:272` prescribes ("Nullability is the design tool: put it in the type"). The new bullet keeps the fact — Java's type system carries no nullness — and makes it true for Java: the absence has to be modelled explicitly. It also names Kotlin, so the contrast is with the languages that *do* carry nullness.

**Open tension for G3 / the user (not mine to fix — `shared.md` is out of scope):** `shared.md:272` still sits under a **"Java and Kotlin"** heading. Java and Kotlin are not alike here — Kotlin's type system carries nullability and Java's does not. The remaining disagreement is the *heading* in the shared file, not the rule in `java.md`. A one-word retitle of that heading would close it.

### 1.6 `skills/swarm-engineering/languages/java.md:114` — the child's exit code

Before (line 106):

```
* A non-zero exit is not an exception — read `process.exitValue()`.
```

After (`java.md:114-115`):

```
* A non-zero exit is not an exception — `waitFor()` first, then `exitValue()`,
  which throws `IllegalThreadStateException` while the child still runs.
```

Why: `Process.exitValue()` throws `IllegalThreadStateException` when the child has not exited yet, so the bullet as it stood told a lane to call a method that throws in exactly the case it described.

---

## 2. The integer-overflow rule — now in all five files

Rust already carried it (`rust.md:227-228`: "Integer overflow wraps in release: use `checked_*`, or set `overflow-checks = true` in the release profile."). The other four now carry the rule in the idiom of their own language, each in §18 (Security) beside the rule it protects.

**python.md:220-222**

```
* Python's `int` is arbitrary precision, so an integer cannot overflow; the
  loss is in the `float` — 53 bits of mantissa, so a whole number above 2**53
  is rounded silently.
```

**java.md:229-231**

```
* Java's `int` and `long` wrap silently on overflow: `Math.addExact` (Java 8)
  throws `ArithmeticException` instead, and `BigInteger` carries a value that
  must grow.
```

**go.md:224-225**

```
* Go's `int` and `int64` wrap silently on overflow, and `time.Duration` is
  int64 nanoseconds — a duration past about 292 years wraps.
```

**typescript.md:204-206**

```
* `Number` is a float64: a whole number above `Number.MAX_SAFE_INTEGER` (2^53-1)
  is rounded silently — use `BigInt` (ES2020, and `target: ES2020` or later)
  when the integer must stay exact.
```

Each names the trap that is real in that language and none repeats Rust's wording. Python's is the odd one: its integers cannot overflow, so the rule is about the `float` that replaces them.

---

## 3. The three thinnest sections, deepened

At most three bullets per section per file; every bullet is language-specific, carries a version floor where it names an API, and does not restate `shared.md` §3.4 (dependencies), §3.6 (time/concurrency) or §3.7 (input/output).

### §7 Resources — three bullets per file

| file | lines | bullets |
|---|---|---|
| rust.md | 94-99 | `BufWriter` flushes on drop and swallows the error — call `flush()` · `BufReader` borrows its reader · `std::process::Child` is not reaped on drop |
| go.md | 94-98 | a `bufio.Writer` is not flushed by closing the file (`defer w.Flush()` before `defer f.Close()`) · an unread `http.Response.Body` keeps the connection out of the pool · a `time.Ticker` keeps firing until it is stopped |
| java.md | 93-98 | a close failure rides on the primary exception as a suppressed exception (`getSuppressed`) · an acquisition that may fail goes in its own `try` before the resource list · `Cleaner` (Java 9) is a fallback, not a destructor |
| python.md | 97-102 | `with open(p) as f` closes the file (`contextlib.closing(f)` for the bare form) · a generator-based context manager must yield exactly once (`RuntimeError` otherwise) · on Windows a `NamedTemporaryFile` cannot be reopened while it is open (`delete=False`) |
| typescript.md | 89-94 | `using` needs a `Symbol.dispose` method (Node 18.18+) · `await using` calls `Symbol.asyncDispose` (Node 20.5+) and falls back to the synchronous one · an `exit` handler cannot await |

### §10 Time and clocks — three bullets per file

| file | lines | bullets |
|---|---|---|
| rust.md | 132-136 | `SystemTime` is not monotonic · `Duration::since(UNIX_EPOCH)` turns a wall clock into a timestamp · a `NaiveDateTime` names no zone |
| go.md | 129-134 | `time.Parse` returns an error for a layout mismatch; `time.ParseInLocation` reads a zone-less value in the zone you name · `Unix()` vs `UnixNano()` and the 1678/2262 range · `time.Sleep` waits a duration, not a deadline |
| java.md | 133-138 | `Instant` vs `OffsetDateTime` vs `ZonedDateTime` · `Duration.between` throws `ArithmeticException` on extreme instants · `LocalDate.parse` accepts ISO-8601 and nothing else |
| python.md | 128-133 | `datetime.fromisoformat` before 3.11 vs 3.11+ · an aware and a naive `datetime` cannot be compared (`TypeError`) · `datetime.utcnow()` is deprecated since 3.12 |
| typescript.md | 119-124 | a date-only ISO string is UTC, a date-time without an offset is local · `Date.parse` returns `NaN` for a string it cannot read · `Intl.DateTimeFormat` with an explicit `timeZone` (Node 13+) |

### §16 Dependencies and environments — three bullets per file

| file | lines | bullets |
|---|---|---|
| rust.md | 204-209 | `cargo add` writes the dependency and its floor, `cargo update` moves the lock file · `[workspace.dependencies]` (Cargo 1.64) and `workspace = true` · `[patch]` overrides a dependency for the whole workspace and never leaves it |
| go.md | 197-202 | a module at v2 or later carries the major version in its path (`/v2`) · `replace` is local and never ships · `GOFLAGS=-mod=readonly` (Go 1.16) turns a missing `go.sum` entry into an error |
| java.md | 202-207 | Maven `provided` vs `runtime` scope · Gradle `implementation` vs `api` · `maven-enforcer-plugin` pins the build, `dependency:tree` shows what a transitive pull-in brought |
| python.md | 192-197 | the standard library ships no lock file — the installer writes one and that file is the one you commit · `requires-python` is the floor the installer enforces · a `py.typed` marker (PEP 561) exports the inline types |
| typescript.md | 180-185 | `npm ci` installs exactly the lock file, `npm install` rewrites it · `peerDependencies` state a host contract · `exports` is the public surface; a deep import into `dist/` bypasses it |

### 3.1 What I deliberately skipped, and why

Every skipped candidate was either not checkable as one true sentence with a floor, or not language-specific:

- **Tooling as advice** — `cargo audit`/`cargo deny`, `npm audit`, `pip-audit`, `mvn dependency:go-offline`, `go mod tidy`/`verify`, `jbang`/`jshell`. These name a command, not a rule that changes the code a lane writes; the file's own §0 contract says a rule that cannot be checked is advice, not guidance.
- **Environment facts a lane cannot check** — `CGO_ENABLED`, a virtualenv per project, `lockfileVersion`, the `PATH`. True, but not a rule.
- **Supply-chain facts with no floor** — a `build.rs` runs arbitrary code, a Maven plugin downloads code. True, but the fix is a policy, not an idiom.
- **Shared ground already covered** — anything that only restated `shared.md` §3.4/§3.6/§3.7 (dependency pinning, clock discipline, input validation) was left to the shared file; the bullets I added are the language-specific form of it.
- **Already in the file** — Rust's `SystemTime` monotonicity caveat, Java's `System.nanoTime()`, Go's `time.After` leak: adding a second statement would have been duplication, so the section got a different true bullet instead.

**Not written at all:** a `practices.md` (it does not exist, and a craft file may not name a file that does not exist beside it) and any edit to `shared.md` (out of scope).

---

## 4. The gate — `test/craft-truth.test.mjs` (new, 18 checks)

The suite follows the house shape (`test/craft-inject.test.mjs`): `readFileSync` + `fileURLToPath`, a `check(label, fn)` helper, `SUITE CHECKS: N`, `ALL CHECKS PASSED`, exit 1 on a failure.

What it holds:

1. **Twelve checks — one negative and one positive per corrected rule.** The negative names the *specific wrong phrase* (not a vague pattern that would also match the corrected text):
   - "`?` needs `E: Debug`" absent / "`?` needs `From<E>`" present in `rust.md`
   - "check `canonicalize` and `starts_with`" absent / "returns a verbatim" present in `rust.md`
   - "sort the keys when the order matters" absent / "slices.Sorted(maps.Keys(m))" present in `go.md`
   - "To see the close error: \`defer" absent / "To see the close error, name the result it assigns to" present in `go.md`
   - "No nullness in the type system, unlike TypeScript's \`strictNullChecks\`" absent / "carries no nullness" present in `java.md`
   - "read \`process.exitValue()\`" absent / "\`waitFor()\` first" present in `java.md`
2. **Five checks — the integer-overflow rule in each language file** (`arbitrary precision` in `python.md`, `Math.addExact` in `java.md`, "`int64` wrap silently" in `go.md`, `MAX_SAFE_INTEGER` in `typescript.md`, `checked_*` in `rust.md`).
3. **One check — the six wrong phrases are absent from all nine craft files**, so a wrong rule cannot simply move to another file (the nine: `shared.md`, `developer.md`, `tester.md`, `reviewer.md` and the five language files).

Registered in `test/run.mjs` (one line, `craft-truth.test.mjs` after `craft-inject.test.mjs`). `README.md` changed in exactly two places: the suite count `(11 suites, N checks)` → `(12 suites, N checks)`, and one clause in the suite list for the new suite. The craft index table and the delivery table are untouched.

---

## 5. The red proof — the gate fails on the old text

The old wording was restored **in a copy** of the craft files, outside the repository, so the tree was never in a wrong state. The tree was `D:\project\.tmp-craft-truth-red` (the nine craft files + the suite, laid out so the suite's `../skills/...` paths resolve); a scratch script `D:\project\.tmp-craft-truth-revert.mjs` put the six old bullets back (Node's `readFileSync`/`writeFileSync` in UTF-8 — no `Set-Content`, so no character was corrupted). **Both were deleted afterwards.**

**Command 1 — the suite against the untouched copy (the harness works):**

```
PS> node D:\project\.tmp-craft-truth-red\test\craft-truth.test.mjs
ok    rust-question-mark: the wrong text is gone from rust.md
ok    rust-question-mark: the true text is in rust.md
...
ok    every craft file is free of the six wrong rules
SUITE CHECKS: 18
ALL CHECKS PASSED
EXIT CODE: 0
```

**Command 2 — the six wrong rules restored in the copy, and the suite run again:**

```
PS> node D:\project\.tmp-craft-truth-revert.mjs
REVERTED rust.md: * `Display` for the user, `Debug` for the programmer; `?` needs `E: Debug`.
REVERTED rust.md: * Normalise an outside path, then check `canonicalize` and `starts_with`.
REVERTED go.md: * Map iteration order is randomised; sort the keys when the order matters.
REVERTED go.md: * To see the close error: `defer func() { err = errors.Join(err, f.Close()) }()`.
REVERTED java.md: * No nullness in the type system, unlike TypeScript's `strictNullChecks`.
REVERTED java.md: * A non-zero exit is not an exception — read `process.exitValue()`.

PS> node D:\project\.tmp-craft-truth-red\test\craft-truth.test.mjs
FAIL  rust-question-mark: the wrong text is gone from rust.md -> the file still carries "`?` needs `E: Debug`"
FAIL  rust-question-mark: the true text is in rust.md -> the file does not carry "`?` needs `From<E>`"
FAIL  rust-windows-path: the wrong text is gone from rust.md -> the file still carries "check `canonicalize` and `starts_with`"
FAIL  rust-windows-path: the true text is in rust.md -> the file does not carry "returns a verbatim"
FAIL  go-map-order: the wrong text is gone from go.md -> the file still carries "sort the keys when the order matters"
FAIL  go-map-order: the true text is in go.md -> the file does not carry "slices.Sorted(maps.Keys(m))"
FAIL  go-close-error: the wrong text is gone from go.md -> the file still carries "To see the close error: `defer"
FAIL  go-close-error: the true text is in go.md -> the file does not carry "To see the close error, name the result it assigns to"
FAIL  java-nullability: the wrong text is gone from java.md -> the file still carries "No nullness in the type system, unlike TypeScript's `strictNullChecks`"
FAIL  java-nullability: the true text is in java.md -> the file does not carry "carries no nullness"
FAIL  java-exit-value: the wrong text is gone from java.md -> the file still carries "read `process.exitValue()`"
FAIL  java-exit-value: the true text is in java.md -> the file does not carry "`waitFor()` first"
ok    overflow: python.md names the overflow that bites
ok    overflow: java.md names the overflow that bites
ok    overflow: go.md names the overflow that bites
ok    overflow: typescript.md names the overflow that bites
ok    overflow: rust.md names the overflow that bites
FAIL  every craft file is free of the six wrong rules -> skills/swarm-engineering/languages/java.md carries "No nullness in the type system, unlike TypeScript's `strictNullChecks`"
SUITE CHECKS: 18
FAILURES: 13
EXIT CODE: 1
```

Thirteen of the eighteen checks fail on the old text — every negative, every positive, and the cross-file check — and the five overflow checks still pass, because they depend on nothing that was reverted. The five overflow checks are separately discriminating: the four new bullets carry words that had **0 hits** anywhere in the craft tree before this round (`Math.addExact`, `BigInt`, "arbitrary precision"), so a file that lost its overflow bullet fails its check.

---

## 6. The check counts

```
PS> node test/run.mjs
=== the size of this run ===
  render-prompt.test.mjs   92 checks
  method.test.mjs          172 checks
  swarm-tools.test.mjs     107 checks
  swarm-graph.test.mjs      99 checks
  gating.test.mjs          110 checks
  verbatim.test.mjs         61 checks
  skill-stamp.test.mjs     104 checks
  encoding.test.mjs          5 checks
  capability-probe.test.mjs 22 checks
  client-registration.test.mjs 10 checks
  craft-inject.test.mjs    25 checks
  craft-truth.test.mjs     18 checks
  12 test suites, 825 checks executed

ALL SUITES PASSED (12 suites, 825 checks)
```

Before: **11 suites, 807 checks**. After: **12 suites, 825 checks** = 807 + 18. The eleven pre-existing suites still sum to exactly 807 — no existing suite lost a check, and `method.test.mjs` (172 checks) is the suite that pins the nineteen section titles, the shared-craft shape and the README claims; it is green.

---

## 7. `git status --porcelain`

```
 M README.md
 M skills/swarm-engineering/languages/go.md
 M skills/swarm-engineering/languages/java.md
 M skills/swarm-engineering/languages/python.md
 M skills/swarm-engineering/languages/rust.md
 M skills/swarm-engineering/languages/typescript.md
 M test/run.mjs
 M tools/task-graph/cli.mjs
?? test/craft-truth.test.mjs
?? test/task-graph-build.test.mjs
?? test/task-graph-cli.test.mjs
```

```
 README.md                                        |  7 +-
 skills/swarm-engineering/languages/go.md        | 27 +++++++-
 skills/swarm-engineering/languages/java.md      | 28 +++++++-
 skills/swarm-engineering/languages/python.md    | 21 ++++++
 skills/swarm-engineering/languages/rust.md      | 24 ++++++-
 skills/swarm-engineering/languages/typescript.md | 21 ++++++
 test/run.mjs                                     |  1 +
 tools/task-graph/cli.mjs                         | 84 +++++++++++++++++++++---
 8 files changed, 195 insertions(+), 18 deletions(-)
```

**Three of those entries are not mine.** `tools/task-graph/cli.mjs` (modified) and the two untracked files `test/task-graph-build.test.mjs` and `test/task-graph-cli.test.mjs` belong to another lane working in the same workspace. I did not open, edit or register them; they are not in `test/run.mjs`, so they did not run in my suite. My own files are the five language files, `test/craft-truth.test.mjs`, `test/run.mjs` (one line) and `README.md`.

`git diff -U0 -- skills/swarm-engineering/languages | grep '^[-+]#'` is **empty**: no section title was renamed, moved, added or removed, and no §0 contract paragraph was touched.

Encoding: the five language files, `README.md` and the new suite are LF with no BOM; `test/run.mjs` was already CRLF in the working tree and its one inserted line kept it (the diff shows one changed line, so the endings were not rewritten).

---

## 8. Acceptance criteria

| # | criterion | verdict | evidence |
|---|---|---|---|
| 1 | the six wrong rules corrected, each by a true bullet, in the file that carried it | **met** | §1 above, each re-read in the tree (`rust.md:38`, `rust.md:230`, `go.md:65`, `go.md:88`, `java.md:37`, `java.md:114`) |
| 2 | the integer-overflow rule exists in all five language files | **met** | `rust.md:227` (pre-existing), `python.md:220`, `java.md:229`, `go.md:224`, `typescript.md:204`; five checks in the new suite |
| 3 | `test/craft-truth.test.mjs` exists with the negative + positive assertions, registered in `test/run.mjs` | **met** | `test/craft-truth.test.mjs` (18 checks: 6 negative, 6 positive, 5 overflow, 1 cross-file); `test/run.mjs:39` `'craft-truth.test.mjs',` |
| 4 | red proof: the suite shown to FAIL against the pre-fix text, commands and output recorded | **met** | §5 — 13 failures, exit 1, on a copy with the old wording; the same copy passes before the revert (exit 0) |
| 5 | `node test/run.mjs` green; 807 + the new checks; no existing suite down; shape, titles, craft index and delivery table untouched | **met** | §6 — 12 suites, 825 checks, all green; the eleven old suites still sum to 807; `git diff -U0` shows no changed heading; the README diff touches only the count and the suite list |
| 6 | every corrected bullet re-read in the tree after the edit | **met** | §1 and the `git diff -U0` numbering, which reads the working tree, not the edit tool's report |

---

## 9. What I did not do, and what I did not verify

**Not done (out of scope, by the brief):** no edit to `shared.md` (including the "Java and Kotlin" heading at `shared.md:272`, which I flag above for G3/the user); no edit to `developer.md`, `tester.md`, `reviewer.md`, `swarm-engineering.md`, `prompt-overlay.md`, `swarm-prompt.md`, `craft/**`, `index.js`, `tools/**`, `package.json`, `.gitattributes`; no commit, no push, no branch switch, no stash, no reset; no new craft file; no language-neutral practice document (that is a later round); the `force` token and every other JCODE token stay out of the craft files.

**Not verified:**

1. **No runtime behaviour was executed.** Every bullet was checked by reading and by the suite's text assertions; none of the six corrections was compiled or run. In particular the Go snippet at `go.md:89` was reasoned about against the Go spec (a named result is what makes the assignment to `err` legal), not compiled by a Go toolchain — no Go toolchain is present on this host.
2. **No version-floor was checked against a release schedule.** The floors I wrote (Cargo 1.64, Go 1.21/1.23/1.16, Java 8/9, Node 13/18.18/20.5, Python 3.11/3.12, ES2020) come from the files' own stated floors and from the language's documented history; I did not consult the live release schedules, and `web_search` was not available in this session.
3. **`@Nullable`/`@NonNull` are named as annotations for static analysis**, not as a library the standard library ships — the bullet says "at the boundary" and does not name a tool, but a reader may expect a specific one; the choice of tool (JSR-305, JSpecify, NullAway) is a project decision I did not make.
4. **The two untracked test files and the modified `tools/task-graph/cli.mjs`** belong to another lane; I did not read them, so I cannot say whether their in-flight work changes anything I asserted. They are not registered in `test/run.mjs`, so they did not run.
5. **`test/run.mjs` is CRLF in the working tree** (pre-existing). I did not convert it, because the conversion would touch every line of a file whose only owned change is one line.
6. The §0 contract paragraphs of the five language files were read and left alone; I did not audit them for truth in this round — T3 covers the rules inside the sections.
