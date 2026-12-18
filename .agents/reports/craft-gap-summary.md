# The language craft files — what is missing, and what it would cost to add it

**Question asked (m03431):** the owner looked at `skills/swarm-engineering/languages/*` and saw
best practices missing. This is the investigation of that claim.

**Method:** five read-only lanes, one per language file, each writing
`.agents/reports/craft-gap-<lang>.md` (section map, gap table with a search anchor per row, weak or
wrong rules with `file:line`, overlap with `shared.md`, what it did not cover). The coordinator then
re-measured the shape of all five files, re-ran the cross-cutting absence sweep case-insensitively,
and verified a sample of each lane's claims in its own tree.

**Verdict: the owner's sense is right, and the gap is larger than a few topics.** 138 gap rows and 84
weak or wrong rules across the five files; 23 best-practice topics that apply to *every* language have
**zero** coverage in all five files. The files are not wrong — they are competent primers whose
blind spot is the same everywhere: the failure modes a compiler cannot catch.

---

## 1. The shape of the five files

Measured by the coordinator (bullet = a line starting with `* `; "floor" = a section naming a version
it depends on):

| file | lines | bullets | sections | sections naming a version floor | §19 traps |
|---|---|---|---|---|---|
| `python.md` | 219 | 89 | 19 + §0 | 5 | 13 |
| `java.md` | 222 | 113 | 19 + §0 | 6 | 10 |
| `go.md` | 222 | 140 | 19 + §0 | 12 | 7 |
| `typescript.md` | 203 | 121 | 19 + §0 | 8 | 13 |
| `rust.md` | 230 | 106 | 19 + §0 | 3 | 14 |

Three things follow. The thin sections are the same in every file: **§16 dependencies** (3–6
bullets), **§10 time**, **§7 resources** — while §19, the trap list, is the largest section
everywhere. The version floor is where the files are most stale: python stops at 3.11, java names
"Java 21" in six sections but "Java 16" for `record` in another (java.md:25 vs java.md:43), go stops
at 1.24, typescript names Node 18 and 20 as its floor (typescript.md:29) and rust states 1.85. The
files also disagree on how a floor is written — java writes "Java 21", the others write "1.85" — so
no one reading five files sees one policy.

## 2. The cross-cutting absences (coordinator's own sweep, case-insensitive)

23 topics that apply to any language and appear **nowhere** in any of the five files:

property-based testing · mutation testing · load/stress testing · SBOM and supply-chain provenance ·
CVE/advisory scanning · semver · backward compatibility and deprecation · API versioning · retries
with backoff and jitter · rate limiting and quotas · circuit breaker and bulkhead · **timeouts and
deadlines** · graceful shutdown (SIGTERM) · metrics and observability · error envelope · unicode
normalisation · regex backtracking (ReDoS) · symlink / TOCTOU · integer overflow · TLS and
certificate verification · feature flags · structured concurrency · pagination · batch and bulk work.

Partial coverage (present in one or two files only): cancellation (typescript only, one
`AbortSignal`), observability (rust only, the `tracing` crate), correlation ids (typescript only),
idempotency and contract testing (java only), float and money (python, rust), SQL (java, go),
schema validation (python, java, go, typescript), profiling (java, go, rust), benchmarking (rust
only), cache (python, go), transactions (all five).

Two of these zero rows are worth naming because the files actively mislead on them:

* **Timeouts.** All five files describe a call that can hang — `subprocess.run` (python.md:110-113),
  `execFile`/`spawn` (typescript.md:98-105), `cmd.Run()` (go.md:105), `http.Client` — and not one of
  them names a timeout, a deadline or a cancellation. The five lane reports agree independently.
* **"Copy at the boundary"** (`shared.md:157`) and **"Boundaries and modules"** (`shared.md:98-109`)
  are shared pieces with **no language reading in any of the five files**: no file mentions import
  cycles, and python and typescript never mention copying at all (python `copy` → 0 hits,
  typescript `copy` → 0 hits; rust mentions `clone` 6 times but never at a boundary).

## 3. The five languages — the first batch each lane recommends

Each lane listed ≥12 gaps with a search anchor; these are its first five.

**Python** (`craft-gap-python.md`, 29 rows, 15 weak rules) — tools of record (ruff/mypy: 0 hits, so
no checker is ever named); `asyncio.TaskGroup`/`ExceptionGroup` (0 hits); the multiprocessing
**spawn** start method and the `__main__` guard (`spawn` → 0 hits; the file names no platform at
all — Windows/Darwin/Linux → 0 hits); `isinstance` vs `type()` (0 hits); `list.sort()` returns
`None` (`.sort(` → 0 hits). Weak: python.md:46 `dataclass(slots=True)` with no 3.10+ floor while
python.md:159 states it; python.md:110-113 `subprocess.run` with no timeout and no `shell=True`
rule; python.md:25-26 presents `from __future__ import annotations` as the floor fix.

**Java** (`craft-gap-java.md`, 22 rows, 22 weak rules) — `BigDecimal`/money (`double`, `float`,
`money` → 0 hits each; the file never even mentions a float); `Locale.ROOT` (0 hits);
`ConcurrentModificationException` (0 hits); executor shutdown and a bounded queue (`shutdown`,
`BlockingQueue` → 0 hits, `ExecutorService` named once); `CompletionException` vs
`ExecutionException` (0 hits). Weak: java.md:106 `process.exitValue()` without `waitFor` first;
java.md:141 asserting the message; java.md:33 raw `List` "the compiler warns" (a note unless
`-Xlint:rawtypes`); java.md:25 vs java.md:43 records floored as 17 and 16.

**Go** (`craft-gap-go.md`, 29 rows, 20 weak rules) — the `select` statement (0 hits); a panic in a
goroutine (recover does not cross goroutines); context **cancel** (`defer cancel` → 0 hits — the file
says "pass a context", never "cancel it"); `http.Server` timeouts and `Shutdown` (0 hits — only the
client half of HTTP); the `append` result must be assigned. Weak: go.md:56 contradicts go.md:65
(`maps.Keys` is an iterator from 1.23, so §5's "sort the keys" has no way to happen);
go.md:86's close-error snippet needs a *named* result; go.md:149 `flag` exits 2 only for the default
`FlagSet`; go.md:114 `.UTC()` strips the monotonic clock.

**TypeScript** (`craft-gap-typescript.md`, 30 rows, 13 weak rules) — module resolution (`nodenext`,
`verbatimModuleSyntax` → 0 hits: `tsc` is green and the program throws `ERR_MODULE_NOT_FOUND`);
`??` and `?.` (0 hits — §19 warns that truthiness eats `0` and names no remedy); runtime validation
at the boundary (the file says types are erased in its own §0 and then treats a cast as validation);
date parsing and time zones (`new Date('2026-01-01')` is UTC, `new Date('2026-01-01T00:00')` is
local); the async race across an `await`. Weak: typescript.md:29 names Node 18 and 20 as the floor
(the lane's EOL dates come from its own knowledge, **not** from a live source — re-check before
publishing); typescript.md:158 calls a linter "the record" without naming one (`eslint` → 0,
`biome` → 0); typescript.md:36 bans `any` and then hands it back three ways.

**Rust** (`craft-gap-rust.md`, 28 rows, 14 weak rules) — lifetimes: elision, `'static`, HRTB,
variance, `PhantomData` (`lifetime` → 0 hits, `for<` → 0 hits); async cancellation safety;
bounded concurrency and backpressure (0 hits); atomics and memory ordering (`Ordering::` → 0,
`Relaxed` → 0); UTF-8 string and slice indexing (`&s[..n]` panics on user input — the file says
`str::len()` counts bytes at rust.md:59 and never mentions a character boundary). Weak: rust.md:38
"`?` needs `E: Debug`" is wrong (it needs `From<E>` for `F`) and contradicts rust.md:78;
rust.md:70 says `group_by` "needs the input sorted by the key first" (that is `itertools`, not
`std::slice::group_by`); rust.md:211's `canonicalize` + `starts_with` path check is **false on
Windows**, where `canonicalize` returns a `\\?\` verbatim path — this repo runs on Windows; rust.md:189
omits `default-features` and the resolver; rust.md:145 calls a float equality assert "flaky".

## 4. Five structural findings that shape any fix

**S1 — the shape is pinned, the bullets are not.** `test/method.test.mjs:343-347` compares each
craft file's level-2 headings with a pinned list (count, order, exact titles): python.md:87-110,
java.md:115-142, go.md:146-167, typescript.md:171-196, rust.md:202-223. A new topic therefore has
to go **inside** an existing section, as bullets or a `###` sub-heading; adding a twentieth section
breaks the suite. No check pins bullet counts, and the README states none, so **adding bullets
requires no README change and no suite change**. What a new section title *would* require:
`test/method.test.mjs:690-714` (the README must name every language file whose title differs from
python's), `:715-727` (the README may not claim identical titles) and `:746-761` (the README's own
craft index must name every section of the four non-language craft files). The README currently says
"the same nineteen topics" (README.md:209) and names the differing titles at README.md:216-219.

**S2 — `shared.md` duplicates the language files and contradicts one of them.** The coordinator
measured the §4 stack paragraphs: shared.md:251-258 (TypeScript), :260-264 (Go), :266-270 (Rust),
:272-275 (Java and Kotlin) each restate rules that are already in that language's own file — the Go
paragraph's eight sentences are all in `go.md`, the Rust paragraph all in `rust.md`, and the one rule
the Rust paragraph carries that `rust.md` lacks is "`&str` until you need to own the value" (`&str` →
0 hits in rust.md). §4 also has **no Python paragraph**, so the first language gets no summary.
Worse, shared.md:272 "Nullability is the design tool: put it in the type" contradicts java.md:37 "No
nullness in the type system" — it is a Kotlin rule filed under a Java-and-Kotlin heading.

**S3 — the plugin's language files are the canonical craft text.** The upstream source is
`D:\project\lazible-jcode\config\skills\swarm-craft-<lang>\SKILL.md` (committed in the
`lazible-jcode` repo, last touched by `1ad9417`). A normalised diff of plugin vs canonical leaves
9–18 differing lines per file, and every difference is the frontmatter merge plus one §0 sentence
("the `swarm-craft-shared` Skill owns the shared pieces" instead of "`../shared.md` owns"). **The
missing best practices are missing from the canonical craft too** — this is not a port defect.
`.agents/decisions/2026-11-26-dsh-policy-adaptation.md:85-87` states that the craft files stay
byte-identical to the canonical because they are host-neutral; the guard that used to enforce that
(`tools/check-policy.mjs` + `docs/host-adaptation.json`) was deleted with the `docs/` tree, so the
invariant is documentary only now — and it is already not literally true.

**S4 — the craft files are constrained, and the constraints are cheap to respect.** A craft file may
not name a `.md` file the bundle does not ship relative to itself, may not name a host surface
(`test/method.test.mjs:546-569`), may not carry an absolute drive path, and may not use the token
`force` (the Jcode token list at `test/method.test.mjs:505-517` includes `/\bforce\b/`, along with
`scratch/`, `details`, `root session`, `todo lane`). A new rule that says "force an error" or
"scratch file" fails the suite. The five lane reports were written without knowing this; it is the
main thing a writer needs to know.

**S5 — the version floors are sparse and inconsistently written.** Five, six, twelve, eight and three
sections respectively name a floor, and the form differs ("Java 21" against "1.85"). The sections
without a floor are exactly the ones where a floor would matter most: §10 time, §11 concurrency,
§14 performance, §17 logging, §18 security, §19 traps.

## 5. What a fix costs — three routes, and what each one obliges

| route | what changes | what it obliges |
|---|---|---|
| **A. enrich the canonical, re-port** | `D:\project\lazible-jcode\config\skills\swarm-craft-<lang>\SKILL.md` grows; the plugin copies are re-derived from it | a commit in the `lazible-jcode` repo; the plugin's §0/frontmatter adaptation is re-applied; the byte-identical decision (S3) stays true |
| **B. enrich the plugin's copies only** | the plugin's five files grow | the byte-identical decision must be amended (the plugin diverges from the canonical); the other host's craft stays thin; the plugin's copies are no longer the upstream text |
| **C. both** | canonical first, plugin follows | A plus B's decisions; the most work, the least drift |

Any route adds bullets, not sections (S1), so the suite stays green, the README needs no count
update, and the plugin reaches the host on the next restart (the installed profile is a junction to
this repository, so the disk state is the loaded state — but the running host process still holds the
old module).

## 6. Verification — what the coordinator checked itself

Verified in this tree, by measurement: the five files' line, bullet, section and floor counts
(§1); the 23 cross-cutting absences and the partial-coverage rows (§2, case-insensitive sweep over
all five files); the absence anchors behind the first batch of every lane — python `ruff`/`mypy`/
`TaskGroup`/`isinstance`/`.sort(`/Windows = 0, java `BigDecimal`/`Locale`/`shutdown`/`double`/
`float` = 0, go `select`/`http.Server`/`Shutdown`/`SetLimit`/`copylocks` = 0, rust `lifetime`/
`Ordering::`/`must_use`/`catch_unwind`/`default-features`/`&str` = 0, typescript `eslint`/`biome`/
`zod`/`vitest`/`timeout`/`SIGTERM`/`otel` = 0; the weak rules quoted with line numbers in §3
(rust.md:38, :70, :134, :145, :189, :211; go.md:56 vs :65, :86, :105, :114, :149, :151; java.md:25,
:33, :37, :53, :141; python.md:25-26, :46, :110-113, :159; typescript.md:29, :158); the S2
duplication and the java/shared.md conflict; the S1 pinning mechanism in
`test/method.test.mjs:343-347`, :473-497, :505-517, :546-569, :690-727, :746-761; the canonical
location and its git state.

**Not verified, and marked as such above:** the lanes' language facts come from knowledge, not from
a compiler — no Python, JVM, Go, Node or Rust toolchain was run in any lane, and no lane reproduced
a bug. The TypeScript lane's Node EOL dates are the clearest case: it flagged them itself as
unverified because it could not reach a live source. The exact pinned title arrays were read by only
the TypeScript and Go lanes; the coordinator confirmed the mechanism, not each array.

## 7. What this investigation did not cover

Whether the gaps are wrong *for this repository* (no lane read the plugin's own code — the craft is
a general document, so this is the main open question); the role files (`developer.md`, `tester.md`,
`reviewer.md`) and `shared.md` §§1, 2 and 5 beyond what the overlap check needed; the skill core
(`swarm-engineering.md`); a bullet-by-bullet audit of all 569 bullets; the CI and pre-commit
surfaces; the non-standard-library ecosystem beyond each language's tools of record; and whether the
owner's sense of "many missing" came from a specific incident, which would set the priority order
better than a gap table can.
