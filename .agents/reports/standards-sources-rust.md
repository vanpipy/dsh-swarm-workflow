# Standards sources for the Rust craft file — verification and gap mapping

Lane: read-only research for the Rust language craft file `skills/swarm-engineering/languages/rust.md`.
Nothing was edited except this report. The five URLs were fetched live; every statement below is
backed by a passage that was read, not by recollection.

- Local inputs read: `.agents/reports/craft-gap-rust.md` (355 lines), `skills/swarm-engineering/languages/rust.md` (231 lines).
- Supporting pages fetched so the five sources could be read in depth: the Rust Book's chapter list
  (`https://raw.githubusercontent.com/rust-lang/book/main/src/SUMMARY.md`), the API Guidelines' checklist page
  (`https://rust-lang.github.io/api-guidelines/checklist.html`), and 21 published Book chapters under
  `https://doc.rust-lang.org/book/` (all HTTP 200).

## Sources

| # | URL as given | Final URL after redirects | HTTP | Title / what the page actually is | Verdict on the requester's one-line description | Version floor stated? | Enforcement tool named | Still canonical? |
|---|---|---|---|---|---|---|---|---|
| 1 | https://doc.rust-lang.org/style-guide/ | same (no redirect) | 200 | "The Rust Style Guide" — an mdBook that is the *reference* for rustfmt's default style plus non-formatting conventions | **partly accurate** — official and about formatting/code style, but it is explicitly a *reference for rustfmt*, and it also carries conventions rustfmt cannot enforce | no | `rustfmt` | yes — canonical style page, still served and referenced by rustfmt |
| 2 | https://rust-lang.github.io/api-guidelines/ | same (no redirect) | 200 | "Rust API Guidelines" — the About page of a 14-chapter book; part 1 is the guideline checklist, part 2 the topical chapters | **accurate** — API design, type safety, error handling and documentation are all chapters/items | no (no edition, no MSRV, no `rust-version`) | `cargo test` (doc examples), rustdoc; **no** cargo-audit/deny/proptest | yes — canonical for Rust API design; self-described as recommendations only |
| 3 | https://doc.rust-lang.org/book/ | same (no redirect) | 200 | "The Rust Programming Language" (Steve Klabnik, Carol Nichols, Chris Krycho) — the official book: 21 chapters + 7 appendices | **accurate** — ownership/borrowing (ch. 4), lifetimes (ch. 10), concurrency (ch. 16–17) are all chapters | **yes** — "Rust 1.98.0 (released 2026-08-20) or later with `edition = \"2024\"`" | `rustfmt`, `cargo fix`, `clippy`, `cargo test`, rustdoc, **Miri** | yes — canonical; stable alias `https://doc.rust-lang.org/stable/book/` |
| 4 | https://doc.rust-lang.org/rust-by-example/ | same (no redirect) | 200 | "Rust By Example" — 23 pages of runnable examples | **partly accurate** — the examples are idiomatic, but the page is a *collection of runnable examples*, not an idiom/style authority, and it carries no version floor | no | none named on the landing page | **arguably superseded** by the Book + rustdoc for learning; keep as secondary |
| 5 | https://doc.rust-lang.org/clippy/ | same (no redirect) | 200 | "Clippy Documentation" — the landing page of Clippy's own mdBook, ~800 lints in 10 categories | **accurate** — it is the lint/quality reference | no (not on this page) | Clippy itself | yes — canonical for Clippy; the *policy* for which lints to enable is not stated here |

### 1. https://doc.rust-lang.org/style-guide/ — "official formatting and code style"

The page is **partly accurate** for the description, and the wording of the requester hides the important
distinction: the style guide is the *reference* rustfmt implements, not an independent style authority you can
apply by hand. The page says so in its own words: "Tools such as `rustfmt` use the style guide as a reference for
the default style." Real top-level headings: *Motivation - why use a formatting tool?* / *The default Rust style* /
*Bugs* / *Formatting conventions* (sub: Indentation and line width, Block indent, Trailing commas, Blank lines,
Trailing whitespace, Sorting) / *Module-level items* / *Statements* / *Expressions* / *Types* / *Comments* (incl.
Doc comments) / *Attributes* / *small items* / *Non-formatting conventions* / *Cargo.toml conventions* /
*Principles used for deciding these guidelines*. Concrete rules read: "The maximum width for a line is 100
characters."; "Each level of indentation must be 4 spaces"; "Prefer line comments (`//`) to block comments";
"Put doc comments before attributes." No edition, MSRV or `rust-version` is stated anywhere on it. It names
`rustfmt` and no other tool — no cargo-audit, cargo-deny, proptest or quickcheck.

### 2. https://rust-lang.github.io/api-guidelines/ — "API design, type safety, error handling, documentation"

**Accurate.** The real inventory is 14 chapters: 1 About, 2 Checklist, 3 Naming, 4 Interoperability, 5 Macros,
6 Documentation, 7 Predictability, 8 Flexibility, 9 Type safety, 10 Dependability, 11 Debuggability,
12 Future proofing, 13 Necessities, 14 External links. The About page states the scope: "This is a set of
recommendations on how to design and present APIs for the Rust programming language." and the two-part structure:
"This book is organized in two parts: the concise checklist of all individual guidelines, suitable for quick
scanning during crate reviews; and topical chapters containing explanations of the guidelines in detail." — that
sentence is the **public-API review step** the gap report asks about. It also says these are "only guidelines", so
the source is advisory, not a stability contract. Checklist items that matter here: C-GOOD-ERR "Error types are
meaningful and well-behaved"; C-QUESTION-MARK "Examples use `?`, not `try!`, not `unwrap`"; C-CONV-TRAITS
"Conversions use the standard traits `From`, `AsRef`, `AsMut`"; C-VALIDATE "Functions validate their arguments";
C-DTOR-FAIL "Destructors never fail"; C-DTOR-BLOCK "Destructors that may block have alternatives"; C-OBJECT
"Traits are object-safe if they may be useful as a trait object"; C-PERMISSIVE "Crate and its dependencies have a
permissive license"; C-STABLE "Public dependencies of a stable crate are stable"; C-SERDE "Data structures
implement Serde's `Serialize`, `Deserialize`"; C-METADATA "Cargo.toml includes all common metadata — authors,
description, license, homepage, documentation, repository, keywords, categories"; C-FEATURE "Feature names are
free of placeholder words"; C-SEALED; C-DEBUG / C-DEBUG-NONEMPTY; C-HIDDEN "Rustdoc does not show unhelpful
implementation details". The Documentation chapter adds: "Error conditions should be documented in an 'Errors'
section.", "Panic conditions should be documented in a 'Panics' section." and "Breaking changes (as defined in RFC
1105) should be clearly identified in the changelog". No version floor, no edition, no MSRV is stated. The only
tools named are rustdoc and `cargo test` ("All items have a rustdoc example (C-EXAMPLE)" — examples "are compiled
by cargo test").

### 3. https://doc.rust-lang.org/book/ — "ownership, borrowing, lifetimes, concurrency"

**Accurate**, with the caveat that it is a *teaching* book, not a reference manual, and that concurrency is split
across ch. 16 (threads) and ch. 17 (async). Because the top level is a chapter inventory, the chapter list is
the inventory: 1 Getting Started · 2 Programming a Guessing Game · 3 Common Programming Concepts · 4 Understanding
Ownership · 5 Using Structs · 6 Enums and Pattern Matching · 7 Packages, Crates and Modules · 8 Common Collections ·
9 Error Handling · 10 Generic Types, Traits, and Lifetimes · 11 Writing Automated Tests · 12 An I/O Project ·
13 Functional Language Features · 14 More about Cargo and Crates.io · 15 Smart Pointers · 16 Fearless Concurrency ·
17 Fundamentals of Asynchronous Programming · 18 OOP · 19 Patterns and Matching · 20 Advanced Features ·
21 Final Project: Multithreaded Web Server · Appendices A Keywords, B Operators and Symbols, C Derivable Traits,
D Useful Development Tools, E Editions, F Translations, G How Rust is Made and Nightly Rust. (Chapter titles taken
from the book's own `SUMMARY.md`; the published index page links the same chapter files.)

It is the **only one of the five that states a version floor**: "This version of the text assumes you're using
Rust 1.98.0 (released 2026-08-20) or later with `edition = \"2024\"` in the Cargo.toml file of all projects to
configure them to use Rust 2024 Edition idioms." Appendix E adds: "At the time of this writing, four Rust editions
are available: Rust 2015, Rust 2018, Rust 2021, and Rust 2024. This book is written using Rust 2024 edition".
Tools named: Appendix D "Useful Development Tools" covers rustfmt ("Rust installations include rustfmt"),
`cargo fix`, Clippy ("The Clippy tool is a collection of lints to analyze your code so that you can catch common
mistakes and improve your Rust code. Clippy is included with Rust installations."), rustdoc, `cargo test`;
ch. 20 covers Miri ("One of the best ways to do that is to use Miri"; "Using Miri requires a nightly build of
Rust").

### 4. https://doc.rust-lang.org/rust-by-example/ — "idiomatic code examples"

**Partly accurate.** The page is "Rust by Example (RBE) is a collection of runnable examples that illustrate
various Rust concepts and standard libraries." Its top-level inventory is 23 example pages: Hello World,
Primitives, Custom Types, Variable Bindings, Types, Conversion, Expressions, Flow of Control, Functions, Modules,
Crates, Cargo, Attributes, Generics, Scoping rules, Traits, Macros, Error handling, Std library types, Std misc,
Testing, Unsafe Operations, Compatibility, Meta. It is a *learning* companion that overlaps the Book's scope; it
states **no version floor** and names **no enforcement tool** (no rustfmt, no clippy, no cargo-audit on the page).
Its own "Error handling" page is worth a look for the `?` idiom, but for craft rules it is secondary to the Book
and to rustdoc. Treat as **superseded for authority purposes**: the Book is the maintained text, and the Book
carries an edition/version statement that RBE does not.

### 5. https://doc.rust-lang.org/clippy/ — "lint and code quality checking"

**Accurate.** The landing page is "A collection of lints to catch common mistakes and improve your Rust code."
and states "There are over 800 lints included in this crate!". The top-level content is a category table with
default levels — `clippy::all` warn/deny, `correctness` deny, `suspicious` warn, `style` warn, `complexity` warn,
`perf` warn, `pedantic` allow, `restriction` allow, `nursery` allow, `cargo` allow — with the warning
"The `restriction` category should, emphatically, not be enabled as a whole." and worked examples
(`clippy::else_if_without_else`, `clippy::todo`, `clippy::unwrap_used`, `clippy::float_arithmetic`). The next
chapter is `installation.html`. **No version floor** appears on this page; the only tool named is Clippy itself.
It is canonical for Clippy, but it is a *lint catalogue*: it does not say which lints a project should enforce,
so the "lint of record" decision in `rust.md` §15 still has to cite something else (rustfmt's own defaults, the
style guide, or the project's CI).

## Gap mapping

Every gap row of `.agents/reports/craft-gap-rust.md` is listed. "Coverage" means *this source supplies a passage
that states the rule*, not that it mentions the words. Section numbers are the 19 sections of the current
`rust.md` (titles as they exist today); the gap report's own target section is given where it differs.

| GAP ROW (topic as written in the gap report) | Covered? | Concrete passage / topic inside the source | Lands in rust.md § | New material the gap report did not already list |
|---|---|---|---|---|
| G1 lifetimes (elision, `'static`, HRTB, variance, PhantomData) | **partial** | Book ch. 10 "Validating References with Lifetimes" → "Lifetime Elision": "The elision rules don't provide full inference. If there is still ambiguity" / "There are two input lifetimes, so Rust applies the first lifetime elision rule"; and "One special lifetime we need to discuss is 'static, which denotes that the affected reference can live for the entire duration of the program." | §7 Resources (gap-report target); also §2 Typing | The three elision rules as a *named* mechanism, and the "one elision rule per signature" framing. HRTB, variance and PhantomData are **not** covered (0 hits) — those parts of the row stay open. |
| G2 async cancellation safety (cancel/select!/abort/JoinHandle/timeout) | **no** (timeout only) | Book ch. 17 "Working With Any Number of Futures" builds a timeout by hand (Listings 17-18…17-20, `timeout` over `select` and `sleep`): "you can use this same approach to combine timeouts with retries, and in turn use those with operations such as network calls" | §11 Concurrency | The composition argument for timeout+retry; **no** cancellation-safety rule (0 hits for `cancel`/`abort`/`select!` in every chapter fetched). |
| G3 bounded concurrency and backpressure | **no** | Book ch. 17 "Applying Concurrency with Async" states the opposite case: "we don't await the send call, because it doesn't block. It doesn't need to, because the channel we're sending it into is unbounded." (0 hits for `sync_channel`, `Semaphore`, `backpressure`) | §11 Concurrency | Nothing to add; the row stays open. |
| G4 atomics and memory ordering (`Ordering::`, SeqCst, Relaxed) | **no** | Book ch. 16 "Shared-State Concurrency" mentions atomics once, about `Arc`: "The a stands for atomic, meaning it's an atomically reference-counted type. Atomics are an additional kind of concurrency" (0 hits for Ordering/SeqCst/Relaxed/Acquire/Release) | §11 Concurrency | Nothing to add; the row stays open. |
| G5 string/slice indexing and UTF-8 character boundaries | **yes** | Book ch. 8 "Storing UTF-8 Encoded Text with Strings": "If you were asked how long the string is, you might say 12. In fact, Rust's answer is 24: That's the number of bytes it takes to encode "Здравствуйте" in UTF-8, because each Unicode scalar value in that string takes 2 bytes of storage. Therefore, an index into the string's bytes will not always correlate to a valid Unicode scalar value." + the runtime failure "end byte index 1 is not a char boundary; it is inside 'З' (bytes 0..2 of string)" + "You should use caution when creating string slices with ranges, because doing so can crash your program." | §4 Collections and the standard library; §19 The common traps | An authoritative worked example (12 vs 24) and the exact panic text; `rust.md` §4:60 and §19:225 state the rule without either. |
| G6 panic strategy (`panic = "abort"`, `catch_unwind`) | **no** | Book ch. 14 "Customizing Builds with Release Profiles" as published covers only `opt-level` (0 hits for panic/abort/lto/strip/codegen-units). The panic chapter is ch. 9 "Unrecoverable Errors with `panic!`" / "To panic! or Not to panic!" — **not fetched** (see Not verified). | §7 Resources; §19 The common traps | Nothing verified; the row stays open. |
| G7 thread panics / `JoinHandle` | **partial** | Book ch. 16 "Using Threads to Run Code Simultaneously": "The return type of `thread::spawn` is `JoinHandle<T>`. A `JoinHandle<T>` is an owned value that, when we call the `join` method on it, will wait for its thread to finish." | §11 Concurrency | The `join()`-waits semantics; the "join returns Err on thread panic" detail was not in the lines read. |
| G8 `collect` into `HashMap` drops duplicate keys | **no** | Book ch. 8 "Hash Maps" exists — **not fetched**; no statement located in any of the five. | §4 | Nothing verified. |
| G9 Cargo features / `default-features` / resolver | **partial** | API Guidelines Naming, C-FEATURE "Feature names are free of placeholder words", with the Cargo example `[features] default = ["std"]` / `std = []`; the Book's ch. 14 uses "features" only as crates.io discovery metadata and for workspaces ("Cargo offers a feature called workspaces") | §16 Dependencies and environments | A naming rule for Cargo features (no placeholder words) — the *design* of feature flags is not covered. |
| G10 serde wire format | **partial** | API Guidelines Interoperability, C-SERDE "Data structures implement Serde's `Serialize`, `Deserialize`" | §3 Data modelling | A design rule (implement Serde), not a wire-format rule; the actual format rules live in Serde's docs. |
| G11 config parsing and environment variables | **partial** | Book ch. 12 "Working with Environment Variables": `use std::env;` … `env::var("IGNORE_CASE").is_ok()`; API Guidelines C-VALIDATE "Functions validate their arguments" | §16 | The `std::env` API surface and the Unicode caveat for env values. |
| G12 test tooling (tokio::test, proptest, nextest, trybuild, assert_cmd, mockall, coverage, fuzz) | **partial** | Book ch. 11 "How to Write Tests": `#[test]`, `assert_eq!`, "tests with the `cargo test`", `RUST_TEST_THREADS=1`; API Guidelines Documentation: doc examples "are compiled by cargo test". (0 hits for proptest/quickcheck/nextest/trybuild/mockall/coverage/fuzz) | §12 Testing | Doc-tests-run-by-`cargo-test` as a test kind; the whole third-party tooling half of the row stays open. |
| G13 `#[must_use]` / `#[non_exhaustive]` / `#[expect]` | **no** | Not stated in any of the five (the Style Guide's "Attributes" chapter is about formatting attributes). | §15 Style, naming and docstrings | Nothing verified. |
| G14 Windows paths (verbatim prefix, `OsStr`/`OsString`, `.bat` escaping 1.77) | **no** | Not addressed — all five sources are OS-neutral/Linux-flavoured examples. | §8 Files and paths; §9 The shell and the outside world; §18 Security | Nothing verified. |
| G15 `async fn` in traits (1.75) | **no** | Book ch. 17 has a chapter "A Closer Look at the Traits for Async, Futures, Tasks, and Threads" — **not fetched**. | §11 Concurrency | Nothing verified. |
| G16 `let…else` (1.65) | **yes** | Book ch. 6 "Concise Control Flow with `if let` and `let...else`", with the H2 "Staying on the 'Happy Path' with `let...else`" | §5 Iteration and laziness | The book's framing (let…else = the diverging else branch), which the gap report only had as a version number. |
| G17 `Debug` leaking secrets | **partial** | API Guidelines Debuggability (C-DEBUG, C-DEBUG-NONEMPTY) and Documentation C-HIDDEN "Rustdoc does not show unhelpful implementation details" | §18 Security | A "keep the public surface honest" rule; no rule about secret material inside `Debug` output. |
| G18 supply-chain and licence hygiene (cargo-deny / cargo-audit) | **partial** | API Guidelines Necessities: C-PERMISSIVE "Crate and its dependencies have a permissive license" and C-STABLE "Public dependencies of a stable crate are stable" | §16 | The licence half of the row, with an authority; **no** cargo-deny/cargo-audit/CVE tooling anywhere in the five. |
| G19 API stability / semver / `cargo publish` | **yes** | Book ch. 14 "Publishing a Crate to Crates.io": "Use the Semantic Versioning rules to decide what an appropriate next version number is, based on the kinds of changes you've made."; API Guidelines Documentation: "Breaking changes (as defined in RFC 1105) should be clearly identified in the changelog"; API Guidelines Future proofing (C-SEALED, C-STRUCT-PRIVATE, C-NEWTYPE-HIDE, C-STRUCT-BOUNDS) | §16 Dependencies and environments (+ §12) | A concrete semver sentence to cite, the "changelog identifies breaking changes" rule, and the sealed-trait/struct-private pattern as the *mechanism* for stability. |
| G20 build scripts / `OUT_DIR` | **no** | Book ch. 14 "Extending Cargo with Custom Commands" exists — **not fetched**. | §1 The surface: layout, packaging, the version floor | Nothing verified. |
| G21 `cfg()` / `target_os` per-platform code | **no** | Not stated in any of the five. | §1 | Nothing verified. |
| G22 release profile (`lto`, `opt-level`, `strip`, `panic`) | **partial** | Book ch. 14 "Customizing Builds with Release Profiles": "Cargo has two main profiles: the `dev` profile Cargo uses when you run `cargo build`, and the `release` profile Cargo uses when you run `cargo build --release`"; `[profile.dev] opt-level = 0`, `[profile.release] opt-level = 3`, and a custom profile at `opt-level = 1`. **0 hits for `lto`, `strip`, `codegen-units`, `panic`, `overflow-checks` on the published page.** | §14 Performance | The two-profile model and the three opt-level defaults; the rest of the row (lto/strip/panic) stays open. |
| G23 monomorphisation vs `dyn` | **partial** | API Guidelines C-OBJECT "Traits are object-safe if they may be useful as a trait object" and C-GENERIC; Book ch. 18 "Using Trait Objects to Abstract over Shared Behavior" exists (title verified) but its text was not extracted | §14 | The object-safety rule; no cost model. |
| G24 `no_std` | **no** | Not stated in any of the five. | §1 | Nothing verified. |
| G25 trait coherence / orphan rule / object safety | **partial** | API Guidelines C-OBJECT (object safety), C-SEALED (sealing as the coherence workaround); Book ch. 20 "Advanced Traits" exists but was **not fetched** | §2 Typing | The sealing pattern as the practical answer to the orphan rule; the rule itself is not stated in these five. |
| G26 `Vec::with_capacity` | **no** | Not stated in any of the five. | §14 Performance | Nothing verified. |
| G27 `format!` vs `write!` | **no** | Not stated in any of the five (Book ch. 13 "Performance in Loops vs Iterators" exists but was **not fetched**). | §14 Performance | Nothing verified. |
| G28 `anyhow` vs `thiserror` | **partial** | API Guidelines C-GOOD-ERR "Error types are meaningful and well-behaved"; Documentation: "Error conditions should be documented in an 'Errors' section." and "Panic conditions should be documented in a 'Panics' section." | §6 Errors and the Result type (+ §16) | The *shape* of a good error type (meaningful, documented, with an Errors section); no crate choice — anyhow/thiserror are ecosystem crates that none of the five mentions. |

## Cross-language topics these sources cover

Of the 22 topics the gap report lists as "zero hits in all five languages", these sources cover **three**, and only
three:

- **timeout/deadline — covered, Book ch. 17 "Working With Any Number of Futures"**: "With that, we have a working
  timeout built out of two other async helpers." and "you can use this same approach to combine timeouts with
  retries, and in turn use those with operations such as network calls". This also partially covers **backoff/retry**
  (retry composition only; **no** backoff/jitter/exponential rule — 0 hits for `backoff`, `rate limit`,
  `circuit breaker`, `throttle`).
- **graceful shutdown — covered, Book ch. 21 "Graceful Shutdown and Cleanup"**: "When we use the less elegant
  ctrl-C method to halt the main thread, all other threads are stopped immediately as well, even if they're in the
  middle of serving a request. Next, then, we'll implement the `Drop` trait to call `join` on each of the threads
  in the pool so that they can finish the requests they're working on before closing." and the failure case "panic
  and go into an ungraceful shutdown."
- **integer overflow — covered, Book ch. 3 "Data Types" → "Integer Overflow"**: "When you're compiling in debug
  mode, Rust includes checks for integer overflow" / "if overflow occurs, Rust performs two's complement wrapping"
  / "Relying on integer overflow's wrapping behavior is considered an error." / "Return the `None` value if there is
  overflow with the `checked_*` methods."

Partially touched:
- **feature flags — partial** (API Guidelines C-FEATURE: naming only, no flag-design rules).
- **semver — covered** (Book ch. 14 "Use the Semantic Versioning rules…"; API Guidelines "Breaking changes (as
  defined in RFC 1105) should be clearly identified in the changelog").
- **deprecation policy — partial** (Book ch. 14 "Deprecating Versions from Crates.io": "Although you can't remove
  previous versions of a crate, you can prevent any future projects from adding them as a new dependency. …
  Cargo supports yanking a crate version." — a crates.io deprecation mechanism, not an API deprecation policy).
- **error envelope — partial** (API Guidelines C-GOOD-ERR + the "Errors"/"Panics" documentation sections).
- **structured concurrency — partial** (Book ch. 21's thread-pool `Drop`+`join` shutdown is the closest; `thread::scope`
  was not found).

**Not covered by any of the five** (searched, 0 hits): property-based testing, mutation testing, rate limiting,
circuit breaker, pagination, batching, metrics/observability/telemetry, SBOM, CVE scanning, supply-chain
auditing, unicode normalisation, ReDoS, symlink/TOCTOU, TLS verification, API versioning policy.

## Tools these sources name

| Tool | Named by | Where |
|---|---|---|
| `rustfmt` | Style Guide; Book | Style Guide motivation ("Tools such as `rustfmt` use the style guide as a reference for the default style."); Book Appendix D "Automatic Formatting with rustfmt" ("Rust installations include rustfmt") |
| `clippy` | Clippy docs; Book | Clippy landing page (category table); Book Appendix D "More Lints with Clippy" |
| `cargo fix` | Book | Appendix D ("tool by running the command `cargo fix`") |
| `rustdoc` / doc tests | API Guidelines; Book | API Guidelines Documentation (C-CRATE-DOC, C-EXAMPLE, C-HIDDEN; examples "are compiled by cargo test"); Book ch. 11 |
| `cargo test` | Book; API Guidelines | Book ch. 11 "How to Write Tests"; API Guidelines Documentation |
| **Miri** | Book | ch. 20 "Using Miri to Check Unsafe Code" ("Using Miri requires a nightly build of Rust") |
| public-API review step | API Guidelines | About page ("suitable for quick scanning during crate reviews") + chapter 2 "Checklist" — **this is the crate-review pass** the gap report asked about |
| `cargo-audit` | **nobody** | not in any of the five |
| `cargo-deny` | **nobody** | not in any of the five |
| `proptest` / `quickcheck` | **nobody** | not in any of the five |
| `cargo-semver-checks` | **nobody** | the semver *rules* are named (Book ch. 14), the *checker tool* is not |

## Rust-specific gap rows

**Lifetimes — partly covered.** Book ch. 10 "Validating References with Lifetimes" is the authority for the
elision rules and for `'static`: "One special lifetime we need to discuss is 'static, which denotes that the
affected reference can live for the entire duration of the program. All string literals have the 'static
lifetime"; "The elision rules don't provide full inference. If there is still ambiguity". It is a **teaching**
chapter, not a variance/HRTB reference: 0 hits for HRTB, higher-ranked, PhantomData, variance, covariant,
invariant across every chapter fetched. So G1 can be closed for elision + `'static` only.

**Async cancellation safety — not covered.** No chapter fetched contains `cancel`, `abort`, or `select!`. The
nearest material is ch. 17's hand-built timeout ("Defining timeout with select and sleep"), which demonstrates
*selecting* over futures but says nothing about what happens to a future that loses the race. G2 stays open.

**Bounded concurrency and backpressure — not covered.** The only relevant sentence is ch. 17's admission that the
example channel is unbounded ("It doesn't need to, because the channel we're sending it into is unbounded."), and
`mpsc::channel()` in ch. 16 is the unbounded form. 0 hits for `sync_channel`, `Semaphore`, `backpressure`. G3 stays
open.

**Atomics and memory ordering — not covered.** ch. 16 "Shared-State Concurrency" is about `Mutex`, `RwLock` and
`Arc`; it mentions atomics only to explain `Arc`'s `a` ("The a stands for atomic, meaning it's an atomically
reference-counted type."). 0 hits for `Ordering`, `SeqCst`, `Relaxed`, `Acquire`, `Release`. G4 stays open.

**UTF-8 character boundaries — covered.** ch. 8 "Storing UTF-8 Encoded Text with Strings" is the authority:
"Rust's answer is 24: That's the number of bytes it takes to encode "Здравствуйте" in UTF-8, because each Unicode
scalar value in that string takes 2 bytes of storage. Therefore, an index into the string's bytes will not always
correlate to a valid Unicode scalar value." and the failure mode "end byte index 1 is not a char boundary; it is
inside 'З' (bytes 0..2 of string)". This is the citation `rust.md` §4:60 / §19:225 currently lacks.

## The `?` operator bound

**The gap report is right: `?` needs a `From` conversion, not `E: Debug`.** The Rust Book states the conversion
bound narratively rather than as a trait-bound formula, in ch. 9 "Recoverable Errors with `Result`"
(`https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html`):

> "If we also define `impl From<io::Error> for OurError` to construct an instance of `OurError` from an
> `io::Error`, then the `?` operator calls in the body of `read_username_from_file` will call `from` and convert
> the error types without needing to add any more code to the function."

and the compatibility rule:

> "The `?` operator can only be used in functions whose return type is compatible with the value the `?` is used
> on. This is because the `?` operator is defined to perform an early return of a value out of the function, in the
> same manner as the `match` expression we defined in Listing 9-6."

The API Guidelines corroborate the trait, from a different direction — Interoperability, C-CONV-TRAITS: "Conversions
use the standard traits `From`, `AsRef`, `AsMut`", and Documentation, C-QUESTION-MARK: "Examples use `?`, not
`try!`, not `unwrap`".

None of the five states the `Debug` bound for `unwrap`/`expect` in the passages read (the `unwrap` discussion in
ch. 9 is about `unwrap_or_else`, not about `E: Debug`), so the second half of the corrected wording —
"`unwrap`/`expect` need `E: Debug`" — is **not** sourced from these five; it is standard-library behaviour and
should be cited as such (or left as the existing craft's claim) rather than attributed to the Book.

Recommended wording for `rust.md` §6 (the current bullet at rust.md:38 says "`?` needs `E: Debug`"):
"`Display` for the user, `Debug` for the programmer; `?` needs `From<E> for F` (the `?` operator calls `From::from`
to convert the error — Rust Book, ch. 9), `unwrap`/`expect` need `E: Debug`." The file already contradicts itself
at rust.md:78 ("the error type must implement `From` for the inner error"), so this is a one-line correction, not
a new rule.

## Not verified

- Book ch. 9's other two chapters ("Unrecoverable Errors with `panic!`" and "To panic! or Not to panic!") were
  **not fetched** — the panic-strategy row G6 is therefore unresolved from the Book, and ch. 9's third chapter may
  hold the `panic`/`catch_unwind` guidance.
- Book ch. 8's "Hash Maps" chapter was not fetched → G8 not checked.
- Book ch. 10 "Defining Shared Behavior with Traits", ch. 17's "Streams", "A Closer Look at the Traits for Async,
  Futures, Tasks, and Threads" and "Tasks and Threads", ch. 13 "Performance in Loops vs Iterators", ch. 14
  "Extending Cargo with Custom Commands", ch. 18's body text and ch. 20 "Advanced Traits" were **not fetched** →
  G15, G20, G23, G25, G27 not checked from the Book.
- The published Book may be built from a tagged release rather than `main`. I verified the published index page's
  version string (1.98.0) and that the published chapter set matches `SUMMARY.md`'s chapter list; the two were
  **not** diffed byte-for-byte.
- The API Guidelines checklist page was read once through the web fetcher and not grepped locally, so the "no
  semver item / no cargo-audit item" claim rests on the complete item list read there, not on a keyword search of
  that page.
- Absence claims for the Style Guide, API Guidelines landing page, Rust by Example and the Clippy landing page
  concern the **landing pages only**; their deeper chapters were not all read.
- The Style Guide's, API Guidelines' and Clippy's currency was judged from the pages themselves; I did not check
  each project's repository for archive status, release dates or open maintenance issues.
- `rust.md` was read in full, but the gap report's per-row "absence evidence" (its own grep counts) was **not
  re-run** against the current file; the section targets quoted in the mapping table are the gap report's, not a
  fresh audit.

## Tool calls

Research phase: **19 tool calls** — 2 file reads (gap report, `rust.md`), 9 web fetches (the 5 requested URLs
plus the Book index/foreword/TOC-probe, the API Guidelines checklist, and the book's `SUMMARY.md`), and 8 shell
calls (1 batch download of 21 published Book chapters, 7 tag-strip + keyword greps over them). One additional
`https://doc.rust-lang.org/book/toc.js` fetch returned 404 and is counted among the 9.
Work, not investigation: writing this report (1) and the message to the parent agent (1).
**Total tool calls in the session: 21.**
