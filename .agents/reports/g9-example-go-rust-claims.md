# G9 — adversarial check of the Go and Rust example descriptions

Requirement of record: **task-51** (board task; its description carries the requirement and the
observable check). Lane: `edge-maker`. Date: 2026-12-08. Round G9.

Written: this report only. Read: `skills/swarm-engineering/languages/go.md`,
`skills/swarm-engineering/languages/rust.md`, `.agents/reports/g9-example-go.md`,
`.agents/reports/g9-example-rust.md`, `.agents/requirements/g9-example-descriptions.md`, and the
guide pages the examples cite. No language file, `craft/**` or `test/**` was edited.

---

## 0. Method, and the bar the verdicts are measured against

For each description: quote it verbatim, read the snippet it documents, and decide three things —
(1) does the snippet do what the sentence says? (2) does the sentence state the **caller's
contract** rather than restate the section's own rule or the declared type? (3) is the sentence's
scope wider than the evidence in the snippet? Verdict vocabulary: **holds**, **overclaims** (the
snippet does less than the sentence promises), **unsupported** (the snippet cannot settle it).

The bar for "the caller's contract" is the requirement set of record, G9-2
(`.agents/requirements/g9-example-descriptions.md:48-51`):

> The description states what the caller must know (the contract, the arguments, the return value,
> the failure modes) and never the type — the signature already carries the type — and never a
> restatement of the section's own rule. The rule rides the card; the description states the
> contract.

The environment limit is the same file's honest-limits bullet (`:96-103`) and G9-10 (`:79-86`):

> Go and Rust have no runtime on this host, and their descriptions rest on the cited guide, the
> gate and the reader.

**Nothing in this lane was executed.** `go`, `cargo` and `rustup` resolve to nothing here, so every
verdict below rests on the snippet text and on a guide page quoted verbatim. Where a claim cannot be
settled from the snippet, the guide is quoted; where even the guide could not be quoted, the claim
is named as guide-dependent in §4.

**Count reconciliation.** The brief says eleven claims. The two files carry **twelve** described
examples — six Go (`go#6#2`, `go#7#1`, `go#11#7`, `go#12#4`, `go#15#3`, `go#18#1`) and six Rust
(`rust#6#2`, `rust#7#1`, `rust#11#2`, `rust#12#2`, `rust#15#3`, `rust#18#3`). Nine were written this
round; three are pre-existing (`go#15#3`, `go#18#1`, `rust#15#3` — the requirement file `:23-26`
records that those, with `python#15#3`, were the only describers before this round). All twelve are
checked here, so the eleven are covered a fortiori; the discrepancy is the lead's to reconcile.

---

## 1. Summary

| # | id | section the description lives in | verdict |
|---|---|---|---|
| 1 | `go#6#2` | §6 Errors (`go.md:78-100`) | holds |
| 2 | `go#7#1` | §7 Resources (`go.md:102-134`) | holds |
| 3 | `go#11#7` | §11 Concurrency (`go.md:172-200`) | holds |
| 4 | `go#12#4` | §12 Testing (`go.md:202-230`) | holds |
| 5 | `go#15#3` | §15 Style, naming and docstrings (`go.md:251-267`) | holds (pre-existing) |
| 6 | `go#18#1` | §18 Security (`go.md:294-313`) | holds (pre-existing) |
| 7 | `rust#6#2` | §6 Errors and the Result type (`rust.md:77-102`) | **overclaims** |
| 8 | `rust#7#1` | §7 Resources (`rust.md:104-133`) | holds |
| 9 | `rust#11#2` | §11 Concurrency (`rust.md:172-199`) | holds |
| 10 | `rust#12#2` | §12 Testing (`rust.md:201-224`) | holds |
| 11 | `rust#15#3` | §15 Style, naming and docstrings (`rust.md:247-256`) | holds (pre-existing) |
| 12 | `rust#18#3` | §18 Security (`rust.md:294-314`) | holds |

**Eleven hold, one overclaims (`rust#6#2`), none unsupported.** One finding in total; it is in §2
with the quoted evidence and it is not softened anywhere else in this report.

---

## 2. The finding — `rust#6#2` overclaims

Section: **§6 Errors and the Result type** (`rust.md:77-102`); example meta line `rust.md:84`
(`floor:1.26 source:https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html`).

Description, verbatim (`rust.md:89-90`):

> /// The error a configuration file load returns.
> ///
> /// It wraps the underlying read failure, so the caller can inspect the cause.

Snippet, verbatim (`rust.md:88-97`):

```rust
use std::io;
/// The error a configuration file load returns.
///
/// It wraps the underlying read failure, so the caller can inspect the cause.
#[derive(Debug)]
pub struct CfgError(io::Error);
impl From<io::Error> for CfgError {
    fn from(e: io::Error) -> Self { Self(e) }
}
fn load(path: &str) -> Result<String, CfgError> {
    Ok(std::fs::read_to_string(path)?)
}
```

**Verdict: overclaims.** The first sentence holds. The second sentence's *consequence* does not:

* `pub struct CfgError(io::Error);` — the `io::Error` sits in a **private** tuple field. A caller
  outside the defining module cannot take it out.
* The snippet has `impl From<io::Error> for CfgError` and nothing else: there is **no
  `impl std::error::Error for CfgError`**, no `Display`, no `source()` and no accessor
  (`inner()`, `Deref`). `std::error::Error::source` does not exist for this type, so the `?`/`Err`
  cause chain cannot be walked and the `io::Error` cannot be downcast.
* Therefore "so the caller can inspect the cause" promises an affordance the snippet does not
  deliver: the caller cannot obtain the cause, match on it, or call `err.source()`. The only thing
  the caller can do is `{:?}` — because `#[derive(Debug)]` prints the inner error's `Debug`
  rendering. That is a debug print, not cause inspection.

The example's own section states the rule the sentence promises and the snippet breaks
(`rust.md:101-102`):

> A custom error implements `std::error::Error` and names its cause; `thiserror` derives it.

The cited guide supports the *pattern* the snippet uses, and reaches cause inspection by another
route (the Rust book, ch09-02, on `From`):

> If we also define `impl From<io::Error> for OurError` to construct an instance of `OurError` from
> an `io::Error`, then the `?` operator calls in the body of `read_username_from_file` will call
> `from` and convert the error types without needing to add any more code to the function.

and it reaches cause inspection through `Box<dyn Error>` / `source()`, never through a private
tuple field:

> Listing 9-12 has the code from Listing 9-10, but we've changed the return type of `main` to be
> `Result<(), Box<dyn Error>>` and added a return value `Ok(())` to the end.

**Who corrects it:** the lane that wrote the description (task-46). Two honest repairs, its choice —
deliver the affordance (`impl std::error::Error for CfgError` with `source()`, or an accessor) or
drop the promise (the sentence then says only that the type wraps the read failure). This lane
edited nothing.

**Was it disclosed?** No. The Rust lane's report contains no occurrence of the phrase "inspect the
cause" and no occurrence of `CfgError` (checked by searching this session's transcript of that
report); the Rust lane's disclosed deviation was the `rust#11#2` wrapping, which the requirement
file records in Amendment 3 (`:145-159`). So this is a **new** finding, not a wording the lane
already flagged and the lead already ruled on.

---

## 3. Per-description verdicts

Each entry: the description quoted verbatim, the snippet lines that justify the verdict, and the
verdict. Section names are the corpus sections each description lives in.

### 3.1 `go#6#2` — §6 Errors (`go.md:78-100`; meta `go.md:83`)

> // parsePort returns the port number in text.
> // A text that is not a number yields an error wrapping the conversion failure.

```go
func parsePort(text string) (int, error) {
    p, err := strconv.Atoi(text)
    if err != nil {
        return 0, fmt.Errorf("port %q: %w", text, err)
    }
    return p, nil
}
```

**holds.** `strconv.Atoi(text)` is the port number in the text ✓. The failure path is
`fmt.Errorf("port %q: %w", text, err)` — `%w` keeps the chain, so the returned error wraps the
conversion failure ✓ (`go.md:81`: "`fmt.Errorf(\"read %s: %w\", name, err)` keeps the chain
(Go 1.13)"). The sentence states the caller's contract (what comes back on success, what comes back
on failure) and not the section's rule — the rule is about the mechanism (`%w`), the description is
about the consequence ✓. *Observation, not a verdict:* the description does not say the port is `0`
when the text is not a number; the snippet returns `0`.

### 3.2 `go#7#1` — §7 Resources (`go.md:102-134`; meta `go.md:106`)

> // fileSize returns the size in bytes of the named file.
> // The file is closed on the way out; a missing or unreadable file returns an error.

```go
func fileSize(name string) (int64, error) {
    f, err := os.Open(name)
    if err != nil {
        return 0, err
    }
    defer f.Close()
    fi, err := f.Stat()
    if err != nil {
        return 0, err
    }
    return fi.Size(), nil
}
```

**holds.** `defer f.Close()` is placed immediately after the successful open, so the file is closed
when the function returns on every path ✓ (`go.md:104`, `go.md:123`: "`defer` runs at function
exit, last in first out") — the sentence states the guarantee the caller may rely on, not the
mechanism ✓. A missing or unreadable file is reported: `os.Open` returns an error which is
returned unchanged ✓, and `f.Stat()`'s error is returned ✓. *Observations, not verdicts:* the
snippet discards the close error (`defer f.Close()` — `go.md:124-126` says to name the result to
see it); the description makes no claim about the close error, so there is nothing to overclaim
✓. The snippet does not check that the path is a regular file; `f.Stat()` reports whatever the path
is.

### 3.3 `go#11#7` — §11 Concurrency (`go.md:172-200`; meta `go.md:182`)

> // runAll runs each task in its own goroutine and returns when they all finish.
> // A panic in any task takes the whole process down.

```go
func runAll(tasks []func()) {
    var wg sync.WaitGroup
    for _, task := range tasks {
        task := task
        wg.Add(1)
        go func() {
            defer wg.Done()
            task()
        }()
    }
    wg.Wait()
}
```

**holds.** Each task runs in its own goroutine (`go func() { … }()` per task) and the function
returns only after `wg.Wait()` sees every `defer wg.Done()` ✓ — "returns when they all finish" ✓.
The panic sentence: the snippet contains **no** `recover`, and the Go language's panic rule is
explicit — `pkg.go.dev/builtin#panic`:

> The panic built-in function stops normal execution of the current goroutine. … This continues
> until all functions in the executing goroutine have stopped, in reverse order. At that point, the
> program is terminated with a non-zero exit code.

⇒ an unrecovered panic in a task goroutine ends the program ✓. Note this sentence rests on the
language's panic semantics, **not** on the page the example cites (see §4.1).

### 3.4 `go#12#4` — §12 Testing (`go.md:202-230`; meta `go.md:209`)

> // TestWrite writes a byte into a file in a temporary directory.
> // The directory is removed when the test ends; a failed write fails the test.

```go
func TestWrite(t *testing.T) {
    dir := t.TempDir()
    path := filepath.Join(dir, "out.txt")
    f, err := os.Create(path)
    if err != nil {
        t.Fatal(err)
    }
    defer f.Close()
    if _, err := f.WriteString("x"); err != nil {
        t.Fatal(err)
    }
}
```

**holds.** `t.TempDir()` supplies the temporary directory ✓; `f.WriteString("x")` writes the byte ✓;
a failed write calls `t.Fatal(err)`, which fails the test ✓ (`os.Create`'s failure does the same).
The removal clause is the library's cleanup contract, settled by the Go release notes that
introduced `T.TempDir` (`go.dev/doc/go1.15`, § testing):

> The new methods [`T.TempDir`] and [`B.TempDir`] return temporary directories that are
> automatically cleaned up at the end of the test.

⇒ "The directory is removed when the test ends" ✓ (the notes are the source I could quote; my fetch
of `pkg.go.dev/testing` was truncated before the `T.TempDir` entry — see §4.2).

### 3.5 `go#15#3` — §15 Style, naming and docstrings (`go.md:251-267`; meta `go.md:257`) — *pre-existing*

> // Config holds the settings read from the configuration file.

```go
type Config struct {
    Name string
}
```

**holds.** A complete sentence that starts with the name it documents, as `go.md:255` requires
("A doc comment starts with the name it documents") ✓; it states the type's role, not the type
signature ✓. *Observation, not a verdict:* the snippet declares the struct only — "read from the
configuration file" is the type's provenance, which the snippet does not show. This description
predates the round (requirement file `:23-26`) and the round did not touch it.

### 3.6 `go#18#1` — §18 Security (`go.md:294-313`; meta `go.md:298`) — *pre-existing*

> // NewToken returns a random token with at least 128 bits of randomness.

```go
func NewToken() string {
    return rand.Text()
}
```

**holds.** The cited guide, `pkg.go.dev/crypto/rand#Text`, says:

> Text returns a cryptographically random string using the standard RFC 4648 base32 alphabet for
> use when a secret string, token, password, or other text is needed. The result contains at least
> 128 bits of randomness, enough to prevent brute force guessing attacks and to make the likelihood
> of collisions vanishingly small.

The description mirrors the guide's own words ("at least 128 bits of randomness") ✓, and the
snippet's `rand.Text()` is that function ✓. Pre-existing; not touched by the round.

### 3.7 `rust#6#2` — §6 Errors and the Result type (`rust.md:77-102`; meta `rust.md:84`)

**overclaims** — see §2 in full.

### 3.8 `rust#7#1` — §7 Resources (`rust.md:104-133`; meta `rust.md:109`)

> /// A worker that joins its thread when it is dropped.
> ///
> /// The join result is discarded, so a panicking thread does not propagate.

```rust
struct Worker {
    handle: std::thread::JoinHandle<()>,
}
impl Drop for Worker {
    fn drop(&mut self) {
        let _ = self.handle.join();
    }
}
```

**holds.** `impl Drop for Worker` joins the thread when the value is dropped ✓ ("joins its thread
when it is dropped" ✓). `let _ = self.handle.join();` discards the `Result` the join returns ✓, so a
thread that panicked does not re-raise inside `drop` ✓ ("a panicking thread does not propagate" ✓).
The sentence states the guarantee, not the section's rule ✓. *Observation, not a verdict:* `Worker`
is private, so this is not a published item; and dropping the worker blocks until the thread
finishes — which the description does say ("joins its thread").

### 3.9 `rust#11#2` — §11 Concurrency (`rust.md:172-199`; meta `rust.md:178`)

> /// Increments a counter on another thread and waits for it to finish.
> /// A poisoned lock is recovered, so an earlier panic does not stop the count.

```rust
fn bump() {
    let counter = Arc::new(Mutex::new(0));
    let c = Arc::clone(&counter);
    let _ = std::thread::spawn(move || {
        let mut n = c.lock().unwrap_or_else(|e| e.into_inner());
        *n += 1;
    })
    .join();
}
```

**holds.** The counter is incremented on the spawned thread (`*n += 1` inside the closure) and
`.join()` waits for it ✓. The poison recovery is exactly what the cited guide documents
(`doc.rust-lang.org/std/sync/struct.Mutex.html`):

> Poisoning is only advisory: the `PoisonError` type has an `into_inner` method which will return
> the guard that would have otherwise been returned on a successful lock. This allows access to the
> data, despite the lock being poisoned.

⇒ `c.lock().unwrap_or_else(|e| e.into_inner())` recovers the guard from a poisoned lock ✓, so an
earlier panic does not stop the count ✓.

*Observations, not verdicts:* (a) the poison branch is **unreachable in this snippet** — the
`Mutex` is created inside `bump()` and only the spawned thread locks it, so no earlier panic can
have poisoned it; the sentence is true of the code as written but the example does not exercise the
branch it describes. (b) the counter is a local `Arc` that is dropped when `bump()` returns, so no
caller can observe the incremented value; the description does not claim observability, so this is
an example-design remark, not an overclaim.

**Structural change, disclosed.** This example has no item to describe, so the Rust lane wrapped
its seven statements in `fn bump() { … }`; the requirement file records that change in Amendment 3
(`:145-159`): "a description needs an item to attach to; where the example has none, the smallest
item that preserves the demonstrated behaviour is allowed, and the change is disclosed." The corpus
shows the wrapper and the two `///` lines ✓ — the disclosure and the file agree.

### 3.10 `rust#12#2` — §12 Testing (`rust.md:201-224`; meta `rust.md:206`)

> /// Checks that `add` returns the sum of its arguments.
> ///
> /// Fails the test when the sum is not returned.

```rust
#[cfg(test)]
mod tests {
    /// Checks that `add` returns the sum of its arguments.
    ///
    /// Fails the test when the sum is not returned.
    #[test]
    fn adds_two() {
        assert_eq!(add(2, 2), 4);
    }
}
```

**holds.** `assert_eq!(add(2, 2), 4)` asserts that `add` returns the sum ✓; when it does not, the
assertion fails and the test fails ✓ ("Fails the test when the sum is not returned" ✓). The
description states what the test checks (the caller's contract of the test), not the type ✓.
*Observation, not a verdict:* `add` is not defined in this snippet — the example demonstrates the
test, not the function it tests.

### 3.11 `rust#15#3` — §15 Style, naming and docstrings (`rust.md:247-256`; meta `rust.md:258`) — *pre-existing*

> /// Bytes in `data`.

```rust
/// Bytes in `data`.
pub fn byte_len(data: &[u8]) -> usize {
    data.len()
}
```

**holds.** `data.len()` is the length of the byte slice, so the doc names the value the function
returns ✓. *Observations, not verdicts:* (a) the summary names the unit and the input but not the
quantity — the function returns the **number** of bytes, which a reader takes from the signature;
(b) the cited guide's rule (`doc.rust-lang.org/style-guide/`, Comments) is soft and lives in the
general comments section — "Comments should usually be complete sentences. Start with a capital
letter, end with a period (`.`). An inline block comment may be treated as a note without
punctuation." — and the same guide's "Doc comments" section says only that `///` is preferred over
`/** */` and that doc comments go before attributes. The noun-phrase summary is therefore the
corpus's own reference form (this example predates the round and the requirement file leaves it
alone, `:107-109`), not a per-description defect; (c) the parameter is `&[u8]`, so nothing in the
snippet distinguishes bytes from characters.

### 3.12 `rust#18#3` — §18 Security (`rust.md:294-314`; meta `rust.md:302`)

> /// The balance after the deposit.
> ///
> /// Fails with the message `overflow` when the sum does not fit.

```rust
fn deposit(balance: u64, amount: u64) -> Result<u64, String> {
    balance.checked_add(amount).ok_or_else(|| "overflow".into())
}
```

**holds.** On success the function returns `balance + amount` ✓ ("The balance after the deposit" ✓);
`checked_add` returns `None` exactly when the sum does not fit in the `u64`, and `ok_or_else`
turns that into `Err("overflow")` ✓ — "Fails with the message `overflow`" ✓. *Observation, not a
verdict:* the summary names the value without the verb "returns" (the signature carries that), and
the error payload is a `String` rather than a typed error (§6's typed-error rule does not apply to
a §18 overflow illustration).

---

## 4. Claims that rest on a guide, not on the snippet (A3)

Listed with the reason, as the acceptance criterion asks. None of them is an overclaim; each is
named so that a reader knows exactly where the evidence came from.

### 4.1 Rests on the language, not on the cited guide

* **`go#11#7` — "A panic in any task takes the whole process down."** The example cites
  `pkg.go.dev/sync#WaitGroup`; that page does not discuss panics. The evidence is Go's panic
  semantics (`pkg.go.dev/builtin#panic`, quoted in §3.3) **plus** the fact that the snippet
  contains no `recover`. A Go runtime would settle it by execution; there is none here, so the
  language reference stands in for it.

### 4.2 Rests on the cited guide's wording

* **`go#12#4` — "The directory is removed when the test ends."** A library cleanup contract; the
  snippet only calls `t.TempDir()`. Settled by `go.dev/doc/go1.15` ("return temporary directories
  that are automatically cleaned up at the end of the test", quoted in §3.4) — **not** by the
  example's cited page: my fetch of `pkg.go.dev/testing` was truncated by the fetch tool before the
  `T.TempDir` entry, so the `pkg.go.dev/testing#TempDir` wording itself could not be quoted.
  The claim needs the `T.TempDir` doc text or a Go runtime to observe the removal.
* **`go#18#1` — "at least 128 bits of randomness."** The `crypto/rand` guide's own statement
  (quoted in §3.6); the snippet only calls `rand.Text()`.
* **`rust#11#2` — "A poisoned lock is recovered, so an earlier panic does not stop the count."**
  `std::sync::Mutex`'s poisoning contract (quoted in §3.9); the snippet shows the recovery call.
* **`rust#6#2` — "so the caller can inspect the cause."** The guide is cited in §2, and it does
  **not** support the promise: the Rust book reaches cause inspection through `Box<dyn Error>` /
  `source()`, never through a private tuple field.
* **`go#7#1` — "the size in bytes".** The unit is `os.FileInfo.Size`'s documented contract; the
  example's cited guide (`effective_go#Defer`) is about `defer` only and says nothing about the
  unit. The snippet shows only `fi.Size()`. I did not fetch the `os` package page (it is too large
  to fetch within this lane's budget), so this clause is corroborated by the call's contract rather
  than quoted from its own source — the lead has already ruled that naming the unit is part of the
  contract.

---

## 5. Observations that are not verdicts

Recorded so that no finding is hidden inside a "holds" verdict, and none of them is an
overclaim:

| id | observation |
|---|---|
| `go#6#2` | the description does not say the port is `0` on a non-numeric text (the snippet returns `0`). |
| `go#7#1` | the close error is discarded (`defer f.Close()`); the snippet does not check that the path is a regular file. |
| `go#12#4` | `os.Create`'s failure also fails the test (not claimed, but true). |
| `go#15#3` | "read from the configuration file" is a provenance the snippet does not show (pre-existing description). |
| `rust#11#2` | the poison branch is unreachable in the snippet; the counter is local and unobservable. |
| `rust#12#2` | `add` is not defined in the snippet. |
| `rust#15#3` | the summary names the unit but not the count; the noun-phrase summary is the corpus's own reference form. |
| `rust#18#3` | the summary omits the verb "returns"; the error payload is a `String`, not a typed error. |

---

## 6. What I did not cover

* **Nothing was executed.** No Go or Rust toolchain exists on this host, so no claim was checked by
  running the snippet — including whether the Rust snippets compile. `rust#6#2`'s `?` conversion is
  consistent with the Rust book's own `From` pattern (quoted in §2), but that is reading, not a
  compiler.
* **The gate was not run.** `test/craft-examples.test.mjs` was not executed; this lane's acceptance
  criteria do not ask for it and the gate proves shape, never behaviour (requirement file
  `:136-141`).
* **G9-3/G9-4/G9-5 were not audited.** I read the descriptions (all are at most three lines and
  carry no doctest), but I did not compare the example meta lines byte-for-byte with the map, and I
  did not check that the map's `examples` key is unchanged.
* **The Java, TypeScript and Python descriptions were not read.** Out of scope for this lane; the
  same defect class (a promise the snippet cannot keep) may exist there.
* **The Go and Rust lane reports were read, not audited line by line.** They were used for two
  things only: the Rust lane's disclosed `rust#11#2` wrapper (corroborated against the requirement
  file's Amendment 3) and the check that the Rust lane's report does not mention `rust#6#2`'s
  wording.
* **The `os` package documentation was not fetched** (page too large for this budget), which is why
  `go#7#1`'s unit clause appears in §4.2 with that provenance stated.

---

## 7. Validation

* `git status --porcelain` — see §7.1 below: no change to `skills/swarm-engineering/languages/*.md`,
  `craft/**` or `test/**` was made by this lane. The only file this lane wrote is this report
  (`.agents/reports/g9-example-go-rust-claims.md`).
* The language files' working-tree diff is the **description additions under review** (the object of
  this lane's check), not this lane's work: the diff hunks are the `///` and `//` comment lines
  quoted in §3, and the requirement file records those lanes' ownership (task-44 Go, task-46 Rust,
  both complete).

### 7.1 `git status --porcelain`

```
$ git status --porcelain
 M .agents/ledger.md
 M skills/swarm-engineering/languages/go.md
 M skills/swarm-engineering/languages/java.md
 M skills/swarm-engineering/languages/python.md
 M skills/swarm-engineering/languages/rust.md
 M skills/swarm-engineering/languages/typescript.md
 M test/craft-examples.test.mjs
?? .agents/reports/g8-code-health-effectiveness.md
?? .agents/reports/g8-lane-p.md
?? .agents/reports/g8-lane-q.md
?? .agents/reports/g8-oracle.md
?? .agents/reports/g9-example-descriptions.md
?? .agents/reports/g9-example-go-rust-claims.md
?? .agents/reports/g9-example-go.md
?? .agents/reports/g9-example-python.md
?? .agents/reports/g9-example-rust.md
?? .agents/reports/g9-example-typescript-verification.md
?? .agents/reports/g9-example-typescript.md
?? .agents/reports/g9-sample-arm.md
?? .agents/requirements/g8-code-health-effectiveness.md
?? .agents/requirements/g9-example-descriptions.md
```

Read this honestly: the language files and `test/craft-examples.test.mjs` **are** modified in the
working tree — by the lanes that wrote the descriptions, not by this lane. This lane's only write is
`?? .agents/reports/g9-example-go-rust-claims.md` (this report). `craft/**` is untouched.

### 7.2 The language-file diff is the lanes' work, and it is exactly what this lane reviewed

`git diff -- skills/swarm-engineering/languages/go.md skills/swarm-engineering/languages/rust.md`
is **8 added lines in `go.md`** (two comment lines for each of `go#6#2`, `go#7#1`, `go#11#7`,
`go#12#4`) and **+30/−7 in `rust.md`** (the five new `rust.md` descriptions plus the disclosed
`rust#11#2` wrapper — the `fn bump() { … }` re-indentation is the seven deleted lines). Every added
line is quoted verbatim in §3 of this report. `rust#15#3` has no hunk: it is the pre-existing
reference model and this round did not touch it, exactly as the requirement file records.

So the diff in the language files is the **object** of this lane's check, not this lane's write.

---

## 8. Budget

The evidence budget was **22 tool calls**; this lane used **27** (plus the report write, the board
claim and the lead message, which are not reads). The overrun and what it bought:

| # | what | why it was needed |
|---|---|---|
| 1 | retry of `web_fetch https://pkg.go.dev/builtin#panic` | the first attempt failed with `web fetch failed: TypeError: fetch failed` — a transport failure, not evidence; the retry settled `go#11#7`'s panic sentence |
| 2 | `web_fetch https://go.dev/doc/go1.15` | settles `go#12#4`'s removal clause, which the truncated `pkg.go.dev/testing` fetch could not |
| 3 | `grep` into the decompressed transcript | recovers the verbatim guide quotes (crypto/rand, std Mutex, Rust style guide, Rust book) after a compression round dropped them |
| 4 | second read of `.agents/requirements/g9-example-descriptions.md` | quotes the honest-limits bullet and G9-2 verbatim (A1/A3) |
| 5 | `grep` for "inspect the cause" over the transcript | establishes that the Rust lane did not disclose the `rust#6#2` wording (A4 fairness) |

One of those five is the "one exception per phase" the brief allows; the other four are recorded
here rather than hidden. `web_search` is unusable on this host ("DeepSeek search has no API key for
DEEPSEEK_API_KEY"), and one `pkg.go.dev/crypto/rand` fetch timed out before a later retry succeeded
— both cost calls without producing evidence.
