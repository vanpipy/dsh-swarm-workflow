# Rust craft gap report

Target file: `skills/swarm-engineering/languages/rust.md` (231 lines, 11,269 bytes, as read).
Compared against: `skills/swarm-engineering/shared.md` §3 (lines 92–241) and §4 (lines 243–289),
and against what `test/method.test.mjs` pins about the shape.

Question answered: **which best-practice topics a competent Rust engineer would expect in a craft
file titled "the idioms, the version floors and the traps" are absent, weak or wrong in `rust.md`,
and where each one would live inside the existing nineteen-section shape.**

Verdict in one line: the file is a competent **introduction** to Rust and a poor **reference** for
it — 106 bullets over nineteen sections is roughly 5–7 bullets per topic, and the topics that need
the most rules (lifetimes, async, atomics, string indexing, Cargo features) are the ones that get
the fewest. Five gaps are worth closing first (marked **BATCH 1** below).

---

## 1. Section map

One line per section: the file's own title, the topic it covers, how many bullets it carries, and
whether it names a version floor.

| § | Title (verbatim, `rust.md` line) | Topic it covers | Bullets | Version floors |
|---|---|---|---|---|
| 0 | How to use this file (`:9`) | how the file is used; who owns the idioms | 0 (prose) | none |
| 1 | The surface: layout, packaging, the version floor (`:21`) | crate layout, workspace, `rust-version`, toolchain pinning | 7 | yes — `1.85` (`:25`), `1.56` (`:26`), edition 2021→1.56 / 2024→1.85 (`:28`) |
| 2 | Typing (`:31`) | `Option`/`Result`, numeric conversion, casts, `Display`/`Debug`, `impl Trait` vs `dyn` | 5 | none |
| 3 | Data modelling (`:42`) | enum vs struct, derives, boundary parsing, serde derives | 5 | none |
| 4 | Collections and the standard library (`:52`) | container choice, `HashMap` order, `entry`, laziness of `or_insert*`, UTF-8 | 5 | none |
| 5 | Iteration and laziness (`:62`) | lazy `Iterator`, `iter`/`iter_mut`/`into_iter`, `filter_map`, `collect::<Result<_,_>>`, clone-to-satisfy-borrow, `group_by` | 6 | none |
| 6 | Errors and the Result type (`:73`) | library errors, `?` conversion, `unwrap`/`expect`, `std::error::Error`/`thiserror` | 4 | none |
| 7 | Resources (`:84`) | `Drop`, panic unwinding, `mem::forget`/`ManuallyDrop`, the mutex-across-`await` pointer | 5 | none |
| 8 | Files and paths (`:94`) | `Path`/`PathBuf`, `canonicalize`, atomic write, newline handling | 5 | none |
| 9 | The shell and the outside world (`:105`) | `Command` argument lists, exit status, Windows `.bat`, pipe buffering, `process::exit` | 5 | none |
| 10 | Time and clocks (`:116`) | `Instant` vs `SystemTime`, passing "now" in, overflow, calendar crates | 5 | none |
| 11 | Concurrency (`:126`) | `Send`/`Sync`, `Arc`/`Mutex` vs `Rc`/`RefCell`, poisoning, `tokio::spawn`, guard-across-`await`, blocking in async | 7 | none |
| 12 | Testing (`:139`) | `cargo test` scope, `#[cfg(test)]` vs `tests/`, `tests/common/mod.rs`, `#[should_panic]`, float epsilon, `tempfile`, `--release` | 7 | none |
| 13 | The command line (`:150`) | `clap` derive, `args` vs `args_os`, `ExitCode`, stdout vs stderr | 4 | yes — `1.61` (`:156`) |
| 14 | Performance (`:160`) | release profile, `criterion`, profilers, `sort_unstable_by_key`, `clone` in a loop | 5 | none |
| 15 | Style, naming and docstrings (`:171`) | casing, `rustfmt`/`clippy` as the record, `///` vs `//!`, doc-comment content | 4 | none |
| 16 | Dependencies and environments (`:182`) | `Cargo.toml` sections, `Cargo.lock`, `rust-version` propagation, additive features | 4 | none |
| 17 | Logging and diagnostics (`:193`) | `tracing` vs `log`, structured fields, library vs binary, levels | 4 | none |
| 18 | Security (`:204`) | `unsafe` + `// SAFETY:`, `forbid`, miri, integer overflow, secrets, path containment | 5 | yes — `1.52` (`:207`) |
| 19 | The common traps (`:214`) | the shipped-bug checklist | 14 | none |

Totals: 20 headings (§0 + nineteen numbered), **106 bullets**, 231 lines.
**Version floors: 4 mentions in 3 of the 19 numbered sections** (`:25`, `:26`, `:28`, `:156`, `:207`).
Sixteen numbered sections name no version at all, including every section where a version floor is
what a lane actually needs (`async fn` in traits, `let-else`, inline format args, `OnceLock`,
`IsTerminal`, `#[expect]`).

### What breaks if a section is added (the shape argument)

`test/method.test.mjs:202-223` pins rust.md's heading list **verbatim** — 20 titles, `§0` to
`§19`. The check at `:343-347` asserts `found.length === craft.sections.length` **and** that every
title equals the pinned one. Consequences:

* Adding a `§20` to `rust.md` **fails that check** until the array at `:202-223` is extended.
* Renaming any existing section title fails it too, including `§6` — `test/method.test.mjs:483-485`
  requires the exact §0 example string `"read §6 of the rust craft before you touch the error
  handling"`, so `§6` must keep being the error section.
* A new `§20` title would also become a "differing title" that `test/method.test.mjs:690-714`
  requires the **README** to name, because rust.md's titles differ from python.md's.
* The language files are *not* covered by the README craft-index check (`:746-761` skips
  `languages/`), so the README's rust row needs the new title but no per-section index row is
  demanded.

Recommendation: **do not add a section.** Every gap below is placed inside an existing §, so only
bullets change and `test/method.test.mjs` stays green.

---

## 2. Gap table

**Absence evidence method:** `Select-String -Path skills/swarm-engineering/languages/rust.md
-Pattern <term> -SimpleMatch -AllMatches`; "hits" = number of matching **lines**; the line numbers
are given so the claim can be re-checked. Substring artefacts are flagged where a hit is not the
concept (e.g. `Stream` hits `streams` in the `Command` paragraph at `:112`).

| # | Topic | Kind | → § | +bullets | Priority | Absence evidence (keyword → hits) | Bug class it prevents / why |
|---|---|---|---|---|---|---|---|
| G1 **BATCH 1** | Lifetimes: elision, `'static` bounds, HRTB, variance, `PhantomData` | idiom | 7 (Resources) | 3–4 | **high** — every generic function a lane writes runs into it; a wrong bound compiles into a soundness bug | `lifetime` → 0; `PhantomData` → 0; `elision` → 0; `HRTB` → 0; `variance` → 0; `'static` → 1 line (`:132`, only the `tokio::spawn` requirement) | A lane returns a reference tied to the wrong input, or fakes ownership with a `PhantomData` that lies about drop semantics. Compiles, then misbehaves. |
| G2 **BATCH 1** | Async cancellation safety and task lifecycle | trap that has shipped | 11 | 3–4 | **high** — every `select!`/`timeout` loses work at random; a lost write is silent | `cancel` → 0; `select!` → 0; `abort` → 0; `JoinHandle` → 0; `JoinError` → 0; `timeout` → 0 | A `tokio::select!` branch that was half-written loses the request when another branch wins; an aborted task leaves a partial file. |
| G3 **BATCH 1** | Bounded concurrency and backpressure | idiom | 11 | 2–3 | **high** — bites in every server; the failure is a memory blow-up, not an exception | `Semaphore` → 0; `mpsc` → 0; `backpressure` → 0 | An unbounded queue accepts work faster than it drains it → OOM or a thundering herd on a downstream. |
| G4 **BATCH 1** | Atomics and memory ordering | trap that has shipped | 11 | 2–3 | **high** — the bug is a lost update that never shows up in a test | `AtomicUsize` → 0; `Ordering` → 0; `Relaxed` → 0; `SeqCst` → 0; `Atomic` → 1 line (`:101`, the word "atomically", not the type) | A counter used as a publication flag with `Relaxed` ordering → lost updates and a torn view of the data. |
| G5 **BATCH 1** | String/slice indexing and UTF-8 boundaries | trap that has shipped | 4 + 19 | 2 + 1 | **high** — panics on user input, i.e. a crash in production | `.get(` → 0; `slice` → 0; `index` → 0; `char boundary` → 0; `truncate` → 1 line (`:227`, "truncates" in the `as`-cast trap, not `String::truncate`) | `&s[..n]` panics when `n` is not on a char boundary; `v[0]` panics on an empty `Vec`. The file names the byte-vs-character trap (`:60`) but stops one step short of the indexing trap. |
| G6 | Panic strategy: `panic = "abort"`, unwinding, `catch_unwind` | trap | 7 + 19 | 2 | medium-high — a release build configured by one line silently changes cleanup semantics | `panic =` → 0; `catch_unwind` → 0; `abort` → 0; `panic` → 10 lines (75, 87, 89, 122, 130, 145, 154, 180, 219, 229) | With `panic = "abort"` no `Drop` runs: a file stays half-written and a lock is never released. §7 (`:86-89`) promises cleanup "including on ... a panic" without the condition. |
| G7 | Thread panics and `JoinHandle` results | trap | 11 | 1–2 | medium — a panicking worker is silently ignored | `JoinHandle` → 0; `JoinError` → 0; `catch_unwind` → 0; `thread` → 3 lines (`:128`, `:129`, `:220`) | A `std::thread::spawn` handle is dropped; the thread panics; the job never completes and nothing reports it. |
| G8 | `collect` into a `HashMap` drops duplicate keys | trap that has shipped | 4 | 1 | medium-high — silent data loss, no error, no panic | `duplicate` → 0; `HashMap` → 4 lines (`:47`, `:54`, `:56`, `:226`); `collect` → 1 line (`:68`, the `collect::<Result<Vec<_>,_>>` form) | Two rows with the same key collapse to one — the last wins — and the count silently shrinks. |
| G9 | Cargo features, `default-features`, the resolver | idiom | 16 | 2 | medium — the pull-in is invisible in `Cargo.toml` and shows up as an unexpected dependency | `default-features` → 0; `resolver` → 0; `workspace.dependencies` → 0; `feature` → 3 lines (`:152` "the `derive` feature", `:190`, `:191`); `workspace` → 1 line (`:24`) | A dependency's default features cannot be switched off → an unwanted (or vulnerable) transitive dependency arrives. §16 states the additive rule but not the mechanism that a lane needs. |
| G10 | Serde wire-format details | idiom | 3 | 2–3 | medium — the wire format is the contract with every other service | `Deserialize` → 0; `Serialize` → 0; `serde_json` → 0; `rename_all` → 0; `skip_serializing` → 0; `serde` → 1 line (`:49`) | A wire type serialises under the wrong field names, or silently drops an `Option::None` field the other side requires. |
| G11 | Config parsing and environment variables | idiom | 16 | 3 | medium — the file's own title says "environments" and it never says how to read one | `env::var` → 0; `var_os` → 0; `dotenv` → 0; `toml` → 3 lines (`:25`, `:27`, `:184` — all Cargo/rust-toolchain manifests, none a program config) | A config file or env var is read with `unwrap` → the program crashes at startup with no diagnosis. |
| G12 | Test tooling: async tests, property tests, compile-fail, coverage | idiom | 12 | 3–4 | medium — an async code path is never exercised at all | `tokio::test` → 0; `proptest` → 0; `nextest` → 0; `trybuild` → 0; `assert_cmd` → 0; `mockall` → 0; `coverage` → 0; `llvm-cov` → 0; `fuzz` → 0; `deterministic` → 0; `seed` → 0 | An `async fn` under test needs `#[tokio::test]`; without it the function is never called, and a flaky test usually means an unseeded RNG or a wall-clock read. |
| G13 | `#[must_use]`, `#[non_exhaustive]`, `#[expect]` | idiom | 15 (+2) | 2 | medium-high — `must_use` is the only compile-time guard against a dropped error | `must_use` → 0; `non_exhaustive` → 0; `[expect]` → 0; `deny(` → 0; `allow(` → 0 | A caller ignores a returned `Result` and the compiler stays silent; `#[expect]`/`#[allow]` noise hides a lint that now has a fix. |
| G14 | Windows paths: verbatim prefixes, `OsStr`/`OsString`, batch escaping | trap that has shipped | 8 + 9 + 18 | 3 | high on Windows — the file's own §18 rule (`:212`) is wrong there | `OsStr` → 0; `OsString` → 0; `canonicalize` → 2 lines (`:99`, `:212`); `batch` → 0 | `fs::canonicalize` returns `\\?\C:\…` on Windows, so `Path::starts_with(root)` is **false** for a path under the root → the containment check at `:212` misfires. Plus `Command` on a `.bat` changed argument escaping in Rust 1.77. |
| G15 | `async fn` in traits / `impl Future` in traits (Rust 1.75) | version floor + idiom | 11 (+2) | 2–3 | medium — the version floor is what makes the idiom available at all | `1.75` → 0; `async fn` → 0; `AFIT` → 0; `Pin<` → 0; `futures` → 0; `Stream` → 1 line (`:112`, "streams" in the `Command` paragraph — not the trait) | A lane needs an async trait and hand-rolls a boxed-future trait, or writes a `Pin` projection that unsoundly moves the pointee. |
| G16 | `let … else` (Rust 1.65), `if let`/`while let` chains, match exhaustiveness | version floor + idiom | 5 (+2) | 2 | low-medium — ergonomics, but the exhaustiveness half protects against a later enum variant | `let else` → 0; `let-else` → 0; `if let` → 0; `while let` → 0; `match ` → 0 | Nested `match` pyramids hide the "no other variant" decision; a new enum variant breaks every site at once. |
| G17 | `Debug` leaking secrets | trap | 18 | 2 | medium — a token printed by `{:?}` into a log | `zeroize` → 0; `secrecy` → 0; `Debug` → 4 lines (`:38`, `:46`, `:47` and the derive list); `secret` → 1 line (`:211`) | `#[derive(Debug)]` on a struct holding a token prints the token; the log is the leak. |
| G18 | Supply-chain and licence hygiene | idiom | 16 | 2 | medium — a yanked or vulnerable crate enters the lock file | `cargo deny` → 0; `cargo audit` → 0; `rustsec` → 0; `license` → 0 | A known-CVE crate is pulled in by a transitive dependency and nobody checks until CI is red in someone else's project. |
| G19 | API stability and compile-fail checks | version floor + idiom | 16 (+12) | 2 | medium for a library, low for an internal crate | `semver` → 0; `cargo publish` → 0; `rustdoc` → 0; `cargo doc` → 0; `cargo fix` → 0; `edition` → 1 line (`:28`) | A public API change breaks downstream consumers silently; a rename that stops compiling is only found by a user. |
| G20 | Build scripts and `OUT_DIR` | idiom | 1 | 2 | low-medium — the failure is a build that only fails on the CI machine | `build.rs` → 0; "build script" → 0 | A `build.rs` writes into the source tree instead of `OUT_DIR`, or needs the network at build time → the build is not reproducible. |
| G21 | Conditional compilation and per-platform code | idiom | 1 | 2 | medium — platform code that compiles everywhere is worse than none | `cfg(` → 1 line (`:142`, `#[cfg(test)]` only); `target_os` → 0; "cross" → 5 lines, all the word "across" (`:92`, `:129`, `:133`, `:220`, `:221`) | A Windows-only path is compiled on Linux too, so the bug survives review and only fires on one platform. |
| G22 | Release profile: size, `lto`, `codegen-units`, `strip`, `panic` | idiom | 14 (+1) | 2 | low-medium — a 40 MB binary where 8 MB would do; long CI compiles | `lto` → 0; `opt-level` → 0; `strip` → 0; `panic =` → 0 | Shipping an unstripped, unoptimised-for-size binary makes every download and every CI run pay for it. |
| G23 | Monomorphisation vs `dyn` (code size, compile time) | idiom | 14 | 2 | low-medium — generic-heavy code compiles slowly and duplicates code | `monomorph` → 0; `#[inline]` → 0; `generic` → 1 line (`:13`, "not generic") | A generic over every message type is duplicated for each instantiation → binary bloat and a slow build, with no measurement to justify it. |
| G24 | `no_std` and embedded targets | idiom | 1 | 1 | low — only if the repository is embedded | `no_std` → 0 | A lane adds `std::` to a crate that must build without it; the failure is a build error far from the change. |
| G25 | Trait coherence, orphan rule, object safety | idiom | 2 (+3) | 2 | low-medium — compile errors, but they cost a lane a full edit cycle | `orphan` → 0; `coherence` → 0; `object safe` → 0 | A lane implements `Display` for a type from another crate → the orphan rule rejects it; a `dyn Trait` that is not object-safe → the trait object does not compile. |
| G26 | `Vec::with_capacity` and preallocation | idiom | 14 | 1 | low — a constant-factor cost, no correctness impact | `with_capacity` → 0; `alloc` → 1 line (`:168`, "allocates no buffer") | Repeated reallocation in a hot loop; the profile names it only if someone looked. |
| G27 | `format!` vs `write!` in hot paths | idiom | 14 | 1 | low | `format!` → 1 line (`:97`, the anti-pattern the file warns about — the macro itself is never discussed); `write!` → 0 | A formatting allocation per row in a loop. |
| G28 | `anyhow` for binaries vs `thiserror` for libraries | idiom | 6 (+16) | 1–2 | medium — the wrong one leaks a library-specific error type into a public API | `anyhow` → 0; `thiserror` → 1 line (`:82`) | A library returns `anyhow::Error` → every consumer must depend on `anyhow` and the error type is no longer matchable. |

**Recommended first batch (5):** G1 (lifetimes), G2 (async cancellation), G3 (backpressure),
G4 (atomics/ordering), G5 (UTF-8 indexing). Reason: these five are the ones where the file is
currently *silently* incomplete — a lane reading §7 or §11 gets no signal that there is a rule
missing, and all five produce bugs that compile.

---

## 3. Weak or wrong rules

Rules that are inaccurate, incomplete, or that would lead a lane to write bad code. Each cites
`rust.md:line`.

**W1 — `rust.md:38` — the `?` operator's bound is wrong, and the file contradicts itself.**
> "`Display` for the user, `Debug` for the programmer; `?` needs `E: Debug`."

`?` needs `From<E> for F` — the conversion — not `Debug`. `E: Debug` is the bound `unwrap()` and
`expect()` require. The file states the correct rule itself 40 lines later at `:78` ("the error type
must implement `From` for the inner error, or `?` will not compile"), so `:38` contradicts `:78`.
A lane that believes `:38` writes `Box<dyn Error>` conversions by hand and is confused when `?`
fails to compile with a `From` error.
*Corrected:* "`Display` for the user, `Debug` for the programmer; `?` needs `From<E> for F`, `unwrap`/`expect` need `E: Debug`."

**W2 — `rust.md:99` + `:212` — the path-containment rule is wrong on Windows.**
> `:99` "…`fs::canonicalize` resolves symlinks and fails if the path does not exist."
> `:212` "Normalise an outside path, then check `canonicalize` and `starts_with`."

On Windows `fs::canonicalize` returns a **verbatim** path (`\\?\C:\…`). `Path::starts_with`
compares components, and the first component of `\\?\C:\root\file` is `\\?\C:`, which is not `C:` —
so `starts_with("C:\\root")` is **false** for a file that is genuinely under the root. The two rules
are each true in isolation and produce a broken security check together. A lane that copies
`:212` into a path-traversal guard gets a check that fails open (or fails closed, rejecting every
legitimate path) depending on how it is written.
*Corrected:* "canonicalize the root as well and compare the two canonical forms — on Windows
`canonicalize` returns a `\\?\` verbatim path, so a raw `starts_with` against an un-canonicalised
root is false."

**W3 — `rust.md:86-89` — cleanup on panic is promised without its condition.**
> ":86-89" "`Drop` is the cleanup: a `File`, a `MutexGuard`, a socket all release on scope exit, including on an early return or a panic."

True only for a panic that **unwinds**. With `panic = "abort"` in the release profile, with
`std::process::abort`, or on a foreign abort, no destructor runs. The file itself recommends
touching the release profile at `:209-210` (`overflow-checks = true in the release profile`) without
noting that the same profile carries the panic strategy.
*Corrected:* add "…or a panic that unwinds; with `panic = \"abort\"` no `Drop` runs at all."

**W4 — `rust.md:207` — the version attribution is at best wrong.**
> "`#![forbid(unsafe_code)]` where it is not needed (Rust 1.52)."

`forbid` is an original lint level, not a 1.52 milestone; the 1.52 milestone in this area is the
`unsafe_op_in_unsafe_fn` lint (warn by default). The bullet also never says what `forbid` buys over
`deny` — `forbid` cannot be overridden by an inner `allow`, `deny` can — which is the whole reason
a lane picks one over the other.
*Corrected:* "`#![forbid(unsafe_code)]` where it is not needed — `forbid` cannot be undone by an inner `allow`; `deny` can. (Rust 1.52 is the `unsafe_op_in_unsafe_fn` milestone.)"

**W5 — `rust.md:25-28` — the "floor" is a constant, not a promise.**
> ":25" "Declare the floor in `Cargo.toml` as `rust-version = \"1.85\"`."
> ":26" "Cargo 1.56 and later read it; CI runs the suite on that toolchain."

1.85 is edition 2024's floor, not a library's floor — a crate that builds on 1.70 should say
1.70, and `rust-version` does not select the edition (`edition = "…"` does). ":26" also asserts a
CI fact ("CI runs the suite on that toolchain") that the craft file cannot check and that is false
for most repositories by default.
*Corrected:* "Set `edition = \"2024\"` and `rust-version = \"1.85\"` in `Cargo.toml`; the floor is the oldest toolchain you actually build and test on, so lower it if you do not use the newer edition's features."

**W6 — `rust.md:71` — `group_by` is described as if it needed a sort.**
> "`group_by` needs the input sorted by the key first — the `groupby` trap."

`group_by` groups **consecutive** elements; the key only has to be constant *within a run*. The
input need not be sorted. A lane that believes the bullet re-sorts a large input to satisfy a rule
that does not exist; a lane that believes the opposite (unsorted is fine) groups non-adjacent
rows together and silently loses rows.
*Corrected:* "`group_by` groups *consecutive* elements with the same key — sort by the key when the groups are not already adjacent."

**W7 — `rust.md:190-191` — the feature rule is half a rule.**
> "Features are additive: a dependent cannot switch one off. `cargo tree -e features` shows what is enabled."

The part a lane needs is missing: a **direct** dependency's default features *can* be turned off
with `default-features = false`; what cannot be undone is a feature another crate in the same graph
already enabled. The mechanism words (`default-features` → 0 hits, `resolver` → 0 hits) and the
resolver version (2 by default from edition 2021, which unifies dev/build/target features
separately) are absent.
*Corrected:* "Features are additive across a build: `default-features = false` stops the default features of a direct dependency, but a feature another crate in the graph already enabled cannot be switched off. Resolver 2 (edition 2021) unifies dev, build and target features separately."

**W8 — `rust.md:156-157` — the `Result` form of `main` is described without its output.**
> "`main` returns `ExitCode` (Rust 1.61 and later) or `Result<(), Box<dyn Error>>`; `std::process::exit` skips the destructors."

`main` returning `Result` prints the error's **`Debug`** (as `Error: {:?}`) and exits with code 1 —
for `Box<dyn Error>` that is the `Debug` of the boxed error, not a message a user can read, and
not the cause chain. The bullet gives the two shapes with no hint that their output differs.
*Corrected:* "…or `Result<(), Box<dyn Error>>`, which prints the error's `Debug` and exits 1; use `ExitCode` plus your own stderr message when the output matters."

**W9 — `rust.md:135` — the clippy invocation does not fail a build.**
> "`cargo clippy -- -W clippy::await_holding_lock` reports that guard."

`-W` is a warning; the file's own §15 (`:176`) says clippy is run with `-D warnings`. The lint also
covers `std::sync::MutexGuard`; `tokio::sync::MutexGuard` is `Send` and its deadlock mode is
different.
*Corrected:* "`cargo clippy --all-targets -- -D clippy::await_holding_lock` — as a warning it reports the guard; as an error it fails the build."

**W10 — `rust.md:146` — the float rule calls a certain failure "flaky".**
> "Compare floats with an explicit epsilon; `a == b` on `f64` is a flaky assert."

`a == b` on `f64` is false for almost every pair of values — that is a false failure, not a flake
— and the bullet never says whether the tolerance is absolute or relative, which is the decision
that makes the test meaningful.
*Corrected:* "…`a == b` on `f64` is false for most inputs; compare with an explicit absolute tolerance (`(a - b).abs() < EPS`) and say what `EPS` means for the quantity under test."

**W11 — `rust.md:162-163` vs `:209-210` — the two overflow rules read as contradictions.**
> ":162-163" "`cargo build --release` before you measure: the debug profile keeps `debug_assertions` and `overflow-checks` on."
> ":209-210" "Integer overflow wraps in release: use `checked_*`, or set `overflow-checks = true` in the release profile."

§14 says the debug profile keeps the checks on (true) and leaves the impression the release
profile drops them; §18 then tells the lane to set `overflow-checks = true` **in the release
profile** — so the release build a lane measures is not the release build a lane ships.
*Corrected:* in §14, "…the dev profile keeps `debug_assertions` and `overflow-checks` on; the release profile drops them unless the profile sets `overflow-checks = true` (§18) — measure the profile you ship."

**W12 — `rust.md:131` — poisoning is named without its consequence.**
> "`Mutex::lock` returns a `Result` because of poisoning."

The bullet never says what poisoning means (a panic happened while the lock was held) or what to
do with the `Err`, and it does not say that `tokio::sync::Mutex` does not poison at all — a lane
that learns "lock returns a Result" will write `lock().unwrap()` (the file's own trap) or copy the
pattern into an async mutex where it is wrong.
*Corrected:* "`Mutex::lock` returns a `Result` because of poisoning: another thread panicked while holding the lock. Decide whether to recover or propagate; `tokio::sync::Mutex` does not poison."

**W13 — `rust.md:114`, `:157`, `:228` — one rule stated three times.**
`std::process::exit` skipping every `Drop` appears in §9 (`:114`), again in §13 (`:157`), and a
third time in the trap list (`:228`). Two of the three carry no new information, and the §13
occurrence is the only one that sits in the CLI section where the exit-code contract belongs.
*Corrected:* keep the rule once in §13 with the exit-code contract ("return an `ExitCode`; `process::exit` skips the destructors") and let §9 and §19 point at it.

**W14 — `rust.md:164` — the baseline is named but not made checkable.**
> "`cargo bench` with `criterion` for a number you can compare; a benchmark with no baseline is an anecdote."

The file's own rule is "everything here is checkable" (`:18-19`), but nothing here is: `baseline`
appears once (`:164`) with no mechanism, no stored artefact and no comparison command.
*Corrected:* "save a baseline (`cargo bench -- --save-baseline current`) and compare against it (`--baseline current`); the baseline file is what ships with the benchmark."

---

## 4. Overlap with the shared craft

### 4a. Bullets in `rust.md` that only restate `shared.md` §3

| `rust.md` | The bullet | The shared rule it restates | Rust-specific value |
|---|---|---|---|
| `:158` | "Results go to stdout, diagnostics to stderr, one diagnostic per failure." | `shared.md:133` "One diagnostic per failure, on stderr. Results go to stdout." | **none** — no `println!`/`eprintln!`, no `ExitCode`, no mention of `std::io::stderr()` |
| `:201-202` | "Levels mean something: `error` — someone must act; `warn` — a tolerated surprise; `info` — the milestones; `debug` — the noise." | `shared.md:227-228` — **the same four clauses, the same order** | **none** — the `tracing` level names were already in `:195` |
| `:199-200` | "A library logs; a binary prints. `println!` in a library takes over the caller's terminal." | `shared.md:229-230` "A library logs; a program prints. A library that prints takes over the caller's terminal." | **none** beyond the word `println!` |
| `:120-121` | "Take 'now' as an argument to make the code testable." | `shared.md:165-166` "Read the clock once and pass the value in. A function that reads the time itself cannot be tested." | the `Instant`/`SystemTime` half of the bullet is Rust-specific; the testability half is a restatement |
| `:211` | "Secrets come from the environment, never a default value" | `shared.md:213-214` "Secrets come from the environment or a secret store. Never from source, and never as a default value that hides a missing configuration." | the `OsRng` half is Rust-specific; the first clause is a restatement |
| `:212` | "Normalise an outside path, then check `canonicalize` and `starts_with`." | `shared.md:217-218` "Normalise a path that came from outside and check that the result stays under the root." | the Rust APIs are named — but the rule as written is **wrong on Windows** (see W2) |
| `:167` | "Profile before you change … Optimise what the profile names." | `shared.md:188-189` "Measure before you change. … Optimise what the profile names, not what worries about." | the tool names (`cargo flamegraph`, `perf`, `samply`) are the Rust-specific part; "Optimise what the profile names" is verbatim shared wording |

Seven bullets. The first three carry no language-specific content at all; the other four carry it
in one half of a two-half bullet.

### 4b. `shared.md` §4's Rust paragraph duplicating `rust.md`'s own sections

`shared.md:266-270` (the **Rust** paragraph of §4 "The same piece in another stack") restates seven
rules that `rust.md` already owns:

| `shared.md:266-270` | Duplicates |
|---|---|
| "The borrow checker is a design tool: restructure before you clone." | `rust.md:69-70`, `rust.md:223` |
| "`Result` and `Option` instead of panics" | `rust.md:33-34`, `rust.md:75-76`, `rust.md:218-219` |
| "`?` to propagate" | `rust.md:77-78` |
| "`unwrap` and `expect` only where the invariant is stated in the message" | `rust.md:79-80`, `rust.md:218` |
| "No `unwrap` in a library" | `rust.md:75-76`, `rust.md:218` |
| "`clippy` and `rustfmt` are the check of record" | `rust.md:175-176` |
| "Errors implement `std::error::Error`" | `rust.md:81-82` |

**The asymmetry worth reporting:** the one sentence in that paragraph that `rust.md` does **not**
carry is "`&str` until you need to own the value" — the search for `&str` over `rust.md` returns
**0 lines**. The shared summary knows a Rust rule the language file does not, while the language
file's §4 (collections) never says which of `&str`/`String` a function should take. The
duplication runs from the thin file to the summary, not the other way round: §4 of `shared.md` is
where the Rust summary should be *shorter* than the file, and it is currently longer.

---

## 5. Not covered

Stated explicitly, with the reason:

1. **The other four language files** — out of scope by the assignment. Every "compared with
   python.md" statement in this report comes from `test/method.test.mjs:688-714` (which uses
   python.md as the reference), not from reading python.md itself.
2. **`test/method.test.mjs` beyond the two regions I read** (`:195-254` and `:678-767`) and the
   grep of it. I did not read `:255-677` or `:768-1041`, so I cannot say whether another check
   pins something about `rust.md`'s content (as opposed to its shape).
3. **The other test files** (`test/verbatim.test.mjs`, `test/render-prompt.test.mjs`,
   `test/gating.test.mjs`) — out of scope; I did not read them.
4. **Every other file in the repository** — `index.js`, `README.md`, `package.json`, the role craft
   files, `.agents/` — out of scope by the assignment; nothing in this report depends on them
   except the two `test/method.test.mjs` regions named above.
5. **Whether the gaps are *wrong* for this repository** — I did not read the repository's own Rust
   code (there may be none), so I cannot say which gaps are live here and which are general
   knowledge. Every gap is stated as "a competent Rust engineer would expect this topic".
6. **Empirical verification of the Rust claims I make** — the Rust facts (Windows verbatim paths,
   `?`'s `From` bound, `main`'s `Result` behaviour, `group_by` semantics, edition floors, the
   1.75/1.65/1.81 stabilisations) are stated from knowledge; I did not compile or run Rust on this
   machine, and no Rust toolchain was invoked.
7. **Whether the existing rules *fire*** — I did not test whether a lane reading `rust.md` today
   would in fact write the wrong code for any specific rule; the weak-rule list is a reading of the
   text, not an experiment.
8. **The nine other craft files' coverage** — whether the same gaps exist in the other language
   files is unknown here.

---

## 6. Method (tool calls used)

**10 tool calls** in the investigation phase (budget 22, hard ceiling; the ceiling was not reached —
the stop condition was *"section map and gap table complete and every gap carries its search
anchor"*, and that was met with 12 calls' worth of margin).

| # | Call | Purpose |
|---|---|---|
| 1 | `skill swarm-craft-rust` | the shipped Rust craft, to have the topic list in mind before reading the file |
| 2 | `skill swarm-craft-shared` | the shared craft, for the §3/§4 ground truth |
| 3 | read `skills/swarm-engineering/languages/rust.md` (all 231 lines) | the audited file, with line numbers |
| 4 | read `skills/swarm-engineering/shared.md:40-219` | shared §3 pieces 3.1–3.10 |
| 5 | read `skills/swarm-engineering/shared.md:219-302` | shared §3.11–3.12 and §4 (the Rust paragraph) |
| 6 | `pwsh` — 97 keywords over `rust.md`, section bullet counts, version mentions, line/byte totals | the first wave of search anchors; section map; the four version-floor mentions |
| 7 | `pwsh` — 200 keywords over `rust.md` (lifetimes, closures, async, serde, Cargo, tooling, Windows, testing) | the second wave of anchors, including the terms the first wave missed |
| 8 | `grep` in `test/method.test.mjs` | what the suite pins about the craft shape |
| 9 | read `test/method.test.mjs:195-254` | the pinned rust.md section-title array |
| 10 | read `test/method.test.mjs:678-767` | the README checks that depend on a language file's titles |

**Search-anchor method (repeated for every gap row):** `Select-String -Path
skills\swarm-engineering\languages\rust.md -Pattern <term> -SimpleMatch -AllMatches`; the reported
"hits" are the number of matching **lines**, and the line numbers are given in the table so any
claim can be re-checked. Where a hit is a substring artefact rather than the concept (e.g.
`Stream` → "streams" at `:112`, `Atomic` → "atomically" at `:101`, `cross` → "across" at `:92`,
`:129`, `:133`, `:220`, `:221`, `CI` → "implicit"/"dependencies"), the artefact is flagged inline.
**No gap is asserted as absent where a partial match exists** — `baseline` (`:164`, `:165`),
`criterion` (`:164`), `truncate` (`:227`), `publish` (`:177`), `cfg(` (`:142`), `edition` (`:28`),
`workspace` (`:24`), `feature` (`:152`, `:190`, `:191`), `toml` (`:25`, `:27`, `:184`),
`static` (`:132`, `:174`), `checked_` (`:122`, `:209`), `miri` (`:208`), `tempfile` (`:147`),
`serde` (`:49`), `Cow` (`:169`), `mem::` (`:91`, `:223`), `Mutex`/`poison` (`:131`), `thread`
(`:128`, `:129`, `:220`) are all reported with their hits rather than as absences.

**Files written:** this report only. `rust.md`, `shared.md` and `test/method.test.mjs` were read
and not modified; no git command was run.
