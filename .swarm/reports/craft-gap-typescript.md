# TypeScript craft gap — what `languages/typescript.md` does not yet cover

**Lane:** read-only auditor ("TypeScript craft gap reader").
**Subject:** `skills/swarm-engineering/languages/typescript.md` (203 lines).
**Comparison file (overlap only):** `skills/swarm-engineering/shared.md` §3 and §4.
**Question answered:** which best-practice topics a competent TypeScript engineer would expect in a
craft file titled *"the idioms, the version floors and the traps"* are **absent, weak or wrong** in
`typescript.md`, and **where inside that file's existing section shape** each one belongs.

**Bottom line.** The file is a competent, well-organised primer — the section shape is right, the
idioms it does carry are real, and the trap list at §19 is genuinely useful. Its weakness is
**coverage of the bugs that TypeScript's own type system cannot catch**: the boundary between a type
and a runtime value, the seam between the compiler and the module resolver, and the places where the
runtime (not the compiler) decides the outcome. 18 candidate topics are missing (§ Gap table), 13
rules are weak or wrong (§ Weak or wrong rules), 4 bullets merely restate `shared.md` §3 with no
TypeScript-specific value, and `shared.md` §4's TypeScript/JavaScript paragraph duplicates 10 of this
file's own clauses — one of them in a way that **contradicts** this file.

Nothing was modified except this report. No git write was performed.

---

## Section map

One line per section: the file's own title, the topic it covers, the number of bullets in it, and the
version floors it carries. Line ranges are `typescript.md` line numbers.

| § | The file's own title | Topic it covers | Bullets | Lines | Version floors it carries |
|---|---|---|---|---|---|
| §0 | How to use this file | how to use the file; types are erased, typing is structural | 0 (prose) | 9–24 | none |
| §1 | The surface: layout, packaging, the version floor | `tsconfig.json`, `strict`, module system, `.d.ts` | 6 | 25–33 | TypeScript 5.x, Node 18, Node 20 |
| §2 | Typing and the compiler options | `unknown` vs `any`, narrowing, `satisfies`, `exactOptionalPropertyTypes`, structural typing | 8 | 34–44 | TypeScript 4.9+, 4.4+ |
| §3 | Data modelling | discriminated unions, `Result<T>`, exhaustiveness, `JSON.parse`, `enum` | 6 | 45–53 | **none** |
| §4 | Collections and the standard library | `Map`/`Set`, `Object.create(null)`, `Object.hasOwn`, `structuredClone`, `sort`, `reduce` | 6 | 54–62 | Node 16.9+, Node 17+, ES2019 |
| §5 | Iteration and laziness | `for...of`/`for...in`, generators, `forEach`, `find`, `noUncheckedIndexedAccess` | 6 | 63–71 | **none** |
| §6 | Errors | throwing, `cause`, custom errors, empty `catch`, `await` inside `try` | 7 | 72–81 | Node 16.9+ |
| §7 | Resources | `using`/`await using`, `Symbol.dispose`, `FileHandle`, `pipeline`, sync `fs` | 5 | 82–89 | TypeScript 5.2, Node 18.18+ |
| §8 | Files and paths | `node:path`, path-under-root check, explicit encoding, atomic write, `import.meta.dirname` | 5 | 90–97 | Node 20.11+ |
| §9 | The shell and the outside world | `execFile`/`spawn`, `stdio`, `fetch`, untrusted bodies | 5 | 98–105 | Node 18+ |
| §10 | Time and clocks | epoch vs wall clock, UTC, durations, `performance.now()`, injected clock | 5 | 106–113 | **none** |
| §11 | Concurrency | `Promise.all`/`allSettled`/`any`, floating promises, event-loop blocking, shared state | 7 | 114–123 | **none** |
| §12 | Testing | `node:test`, `mock`, assertions, determinism, `mkdtemp` | 7 | 124–133 | Node 18+, Node 18.13+ |
| §13 | The command line | `parseArgs`, exit codes, `--json`, `--help`, `bin` entry | 6 | 134–142 | Node 18.3+ |
| §14 | Performance | measure first, erased types, `Object.freeze`, algorithmic wins, hot loops | 5 | 143–150 | **none** |
| §15 | Style, naming and docstrings | casing, doc comments, comments-vs-code, formatter/linter | 6 | 151–159 | **none** |
| §16 | Dependencies and environments | runtime vs dev deps, lock file, `engines`, `@types`, duplicate copies, `skipLibCheck` | 6 | 160–168 | Node 20.6+ |
| §17 | Logging and diagnostics | logger-as-argument, levels, structured fields, correlation ids, `console.error` | 6 | 169–177 | **none** |
| §18 | Security | secrets, `crypto`, command-line injection, `eval`, prototype pollution | 6 | 178–186 | **none** |
| §19 | The common traps | the shipped-bug checklist (13 lines) | 13 | 187–203 | **none** |

**Totals:** 19 numbered sections + §0, **122 bullets**, 20 level-2 headings.
**Version floors appear in only 9 of 19 sections**; §3, §5, §10, §11, §14, §15, §17 and §18 carry
none at all, and §19 — the section that is explicitly a list of "bugs that have shipped" — carries
none either, even though several of its lines are version-dependent (`const enum` under
`isolatedModules`, `import type`, `noUncheckedIndexedAccess`).

### Structural consequence: where a new topic may go

Checked once, read-only, in `test/method.test.mjs` (the only test file this lane opened):

* `test/method.test.mjs:171-196` pins `typescript.md`'s **20 level-2 titles verbatim** (title, order
  and count), and `:344-345` compares the file's level-2 headings against that list.
* Only **level-2** headings are counted (`:445`, `:682`). A `###` sub-heading inside an existing
  section therefore does **not** disturb the pin.
* Per-section **bullet counts are not pinned** for `typescript.md` — the "every section carries at
  least one rule" check at `:449-453` is written against the Python file only.
* Consequences: a new topic must go **inside** one of the existing nineteen sections (as bullets, or
  as a `###` sub-heading under one). Adding a twentieth `## N.` section, or renaming/reordering an
  existing title, breaks the pinned shape and would need `test/method.test.mjs` changed with it.
  Nothing in the suite pins the section titles of the five language files against *each other*
  (`:444` is Python-only; `:690` only asks the README to name the differing ones) — but the README
  cross-check at `:690-714` and the "no identical titles" check at `:715-727` are the reason the
  nineteen titles should be left alone.

---

## Gap table

Absence evidence is the literal, case-insensitive hit count over the whole 203-line file. "Kind" is
one of **trap that has shipped** / **idiom** / **version floor**. `§` is the existing section the
topic belongs in.

| # | Topic | Bug class it prevents | Absence evidence (search → hits) | Priority | Kind | § | +bullets |
|---|---|---|---|---|---|---|---|
| G1 | Nullish coalescing and optional chaining (`??`, `?.`) | `port ?? 8080` vs `port \|\| 8080` silently replaces a legitimate `0`; the §19 truthiness trap names no remedy | `??` → 0, `?.` → 0, `nullish` → 0, `\|\|` → 0 | **High** | trap that has shipped | §2 (+ a trap line in §19) | 2 |
| G2 | `override` keyword / `noImplicitOverride` | a subclass silently changes the base method's signature; the base constructor calls it with the old contract | `override` → 0, `noimplicitoverride` → 0 | Medium-high | idiom | §2 | 2 |
| G3 | Module resolution: `moduleResolution`, `nodenext`, explicit extensions on relative ESM imports, `verbatimModuleSyntax` | an ESM relative import without the extension throws `ERR_MODULE_NOT_FOUND` at runtime although `tsc` type-checks clean; a type-only import left as a value import drags a runtime dependency in | `moduleresolution` → 0, `nodenext` → 0, `verbatimsyntax` → 0 | **High** | trap that has shipped | §1 | 4 |
| G4 | Package surface: `package.json` `exports` + `types` condition, `peerDependencies`, workspaces | a consumer deep-imports an internal path that the next release moves — the package breaks for its users, not for the repo; the `types` condition must come first in the `exports` map or the published types disappear | `"exports"` → 0, `peerdependencies` → 0, `workspace` → 0 | Medium | idiom | §16 | 3 |
| G5 | `noImplicitReturns`, switch fall-through, exhaustiveness of a *function's* return | a function returns a value on one branch and `undefined` on another; the caller gets `undefined` at runtime with a clean compile | `noimplicitreturns` → 0, `switch` → 0, `exhaustive` → 0 | Medium-high | trap that has shipped | §2 | 2 |
| G6 | Runtime validation of untrusted input (a runtime schema/decoder), not just a cast | the "validated" value is still attacker-shaped: `as Foo` compiles for any input, so the boundary check is not a check | `schema` → 0, `runtime validation` → 0 (matched: `JSON.parse` only, at `:51` and `:104`) | **High** | idiom | §2 (and §3) | 3 |
| G7 | `JSON.stringify` semantics | a payload silently loses every `undefined` field; serialisation throws on a `BigInt` or a circular graph; a `Date` becomes a string while the type still says `Date` | `json.stringify` → 0 (matched: `JSON.parse` at `:51`, `:104`; `structuredClone` at `:59`) | **High** | trap that has shipped | §4 | 2 |
| G8 | Date parsing and time zones | `new Date('2026-01-01')` (date only) parses as **UTC**, `new Date('2026-01-01T00:00')` (no offset) parses as **local** — an off-by-one-day bug for every user west of UTC; non-ISO strings are implementation-defined | `timezone` → 0 (matched: `:108-112` covers epoch vs wall clock, not parsing) | **High** | trap that has shipped | §10 | 3 |
| G9 | CRLF, BOM and newline normalisation on read and write | reading a file authored on Windows leaves a trailing `\r` on every line; a per-line parse or a content hash then fails on a file that looks identical in an editor | `crlf` → 0, `bom` → 0, `split(` → 0 (matched: `:94` says "explicit encoding" only) | **High** | trap that has shipped | §8 | 2 |
| G10 | `spawn` with a pipe: the parent must read or resume the child's stdout | the child blocks forever writing into a full pipe buffer while the parent waits for its exit — a hang, not an error | `backpressure` → 0 (matched: `stdio` → 1, at `:102`, which only warns about buffering) | **High** | trap that has shipped | §9 | 2 |
| G11 | `AbortController` + a deadline on every outbound call | one hung request holds the process open forever; a retry loop multiplies the hang | `abortcontroller` → 0 (matched: `abortsignal` → 1, at `:103`, "pass an AbortSignal" — the controller, the deadline and the timeout helper are never named) | **High** | idiom | §9 | 2 |
| G12 | Concurrency limiting for `Promise.all(items.map(fn))` | ten thousand items open ten thousand sockets at once — EMFILE, or an outbound rate limit | `semaphore` → 0, `backpressure` → 0, `limit` → 0 (matched: `:120` names "unbounded" but offers no bound) | Medium-high | idiom | §11 | 2 |
| G13 | The async race across an `await` (check-then-act) | two callers both pass the "not present yet" check and both write — a duplicated job | `toctou` → 0, `race` → 0 | **High** | trap that has shipped | §11 | 2 |
| G14 | Idempotency / single-flight for a retried write | a retry after a timeout writes twice; `shared.md` §3.6 (`:172`) says "be idempotent" but the TypeScript file never says how | `idempot` → 0, `single-flight` → 0, `dedupe` → 0 | Medium | idiom | §11 | 2 |
| G15 | Read `process.env` once and validate it into typed configuration | `process.env.PORT` is `string \| undefined`; `undefined` flows into arithmetic as `NaN`, and a missing required variable fails deep inside the run instead of at start-up | `process.env` → 1 (only `:180`, as the source of secrets) | **High** | idiom | §16 | 3 |
| G16 | Graceful shutdown: `SIGINT`/`SIGTERM`, drain in-flight work, then exit | the tool is killed mid-write and leaves a truncated output file, or drops a queued job | `sigint` → 0, `sigterm` → 0, `graceful` → 0, `uncaughtexception` → 0, `unhandledrejection` → 0 | Medium-high | idiom | §13 | 3 |
| G17 | Type-level tests (the type *is* the contract, so test the type) | a signature is widened by accident and no runtime test notices; §0 (`:21-22`) says types are erased, yet nothing says to test them | `type-level` → 0, `expecttypeof` → 0, `tsd` → 0 | Medium-high | idiom | §12 | 2 |
| G18 | A deterministic clock mock in tests | the file forbids a sleep (`:202`) but offers no deterministic replacement, so the test is slow and flaky | `mock.timers` → 0, `fake timer` → 0 (matched: `settimeout` → 1, at `:202` only) | Medium | idiom | §12 | 2 |
| G19 | Module boundaries and import cycles in ESM + TypeScript | a **value** cycle yields `undefined` at module-evaluation time with no error; a `import type` cycle is erased and safe — the file cannot tell the two apart | `cycle` → 0, `barrel` → 0 (matched: `shared.md:104` "No cycles." has no TypeScript form) | Medium-high | idiom | §1 | 3 |
| G20 | Symlink bypass of the path-under-root check | the check at `:93` passes for a path whose *parent* is a symlink pointing outside the root | `realpath` → 0, `symlink` → 0 | Medium-high | trap that has shipped | §8 | 2 |
| G21 | Catastrophic regex backtracking (ReDoS) | one user-supplied pattern runs for minutes and blocks the single event loop — a denial of service from one request | `regex` → 0, `backtrack` → 0, `redos` → 0 | Medium-high | trap that has shipped | §18 | 2 |
| G22 | Number coercion and precision: `Number('')` is `0`, `parseInt('12px')` is `12`, `MAX_SAFE_INTEGER`, `BigInt` | a silent numeric coercion, or a summed total that is off by a cent | `precision` → 0, `max_safe_integer` → 0, `parseint` → 0, `radix` → 0, `bigint` → 0 | Medium | trap that has shipped | §4 | 2 |
| G23 | `Object.keys`/`Object.entries` lose the key type; index signatures and `Record<K, V>` | a lookup keyed by a literal union degrades to `string`, and the compiler stops checking the key | `object.keys` → 1 (`:66`, about `for...in`), `object.entries` → 0, `index signature` → 0, `record<` → 0 | Medium | idiom | §4 | 2 |
| G24 | `sort()` orders by UTF-16 code unit, not by locale | a user-facing list sorts accented and upper-case names wrongly | `localecompare` → 0 (matched: `sort` → `:60`, about stability only) | Medium-low | idiom | §4 | 1 |
| G25 | A pending timer keeps the event loop alive (`setInterval` leaks, `unref`) | the tool finishes its work and never exits because a timer is still pending | `setinterval` → 0, `unref` → 0 (matched: `settimeout` → 1, at `:202`) | Medium-high | idiom | §10 | 2 |
| G26 | Source maps for production stack traces | a stack trace points at compiled `.js` line numbers; the report is unreadable | `sourcemap` → 0, `source map` → 0 | Low-medium | idiom | §16 | 1 |
| G27 | Reproducible installs: `npm ci`, the lock file as the install input, a pinned toolchain | CI resolves different versions than the lock file, so the build is not the tested build | `npm ci` → 0, `lockfile` → 0 (matched: `lock file` → 1, at `:163`) | Medium | idiom | §16 | 2 |
| G28 | The linter that would enforce §2 and §19 is never named | `any`, floating promises and an unused `catch` are banned in prose but nothing in the toolchain says so, so a lane writes them and no gate complains | `eslint` → 0, `biome` → 0, `no-explicit-any` → 0, `no-unsafe` → 0 (matched: `type-aware` → 1, at `:158`) | Medium-high | idiom | §15 | 2 |
| G29 | `worker_threads` for CPU-bound work | `:121` says a CPU loop blocks every promise but offers no way out; the only answer is to move it to another thread | `worker_threads` → 0 | Medium | idiom | §11 | 2 |
| G30 | `AsyncLocalStorage` for request-scoped context | a correlation id or a transaction handle is carried by a parameter chain that every call site has to thread through | `asynclocalstorage` → 0 | Medium | idiom | §11 | 2 |

### Recommended first batch

The five that should land first, with the reason each outranks the others. Every one of them is a
**bug class the compiler cannot catch** — which is exactly what a lane reading this file before it
edits code needs.

1. **G3 — module resolution (Node's ESM resolver, not the compiler's).** `tsc` is green and the
   program throws `ERR_MODULE_NOT_FOUND` at start-up. A lane that reads only this file today has no
   way to know the extension rule exists. *§1, 4 bullets.*
2. **G1 — `??` and `?.`.** §19 already warns that a truthiness test eats `0`, `""` and `NaN`
   (`:199`) — and then names no remedy, which is the definition of an uncheckable rule. *§2 plus one
   trap line in §19, 2 bullets.*
3. **G6 — real runtime validation at the boundary.** The file says "types are erased at runtime" in
   its own §0 (`:21-22`) and then treats a cast as validation. *§2, 3 bullets.*
4. **G8 — Date parsing and time zones.** The most expensive silent bug in the file's own subject
   matter: a date that is one day off for half the world, with no error anywhere. *§10, 3 bullets.*
5. **G13 — the async race across an `await`.** Cheap to state, and the cause of duplicated jobs and
   double writes that the owner has already had to chase in other stacks. *§11, 2 bullets.*

Honourable mention (same tier, slightly cheaper to write): **G10** (drain the child's pipe) and
**G11** (a deadline on every call) — both are one-line rules that prevent a hang.

---

## Weak or wrong rules

Rules in `typescript.md` that are inaccurate, incomplete, or would lead a lane to write bad code.
Every one cites a line in `typescript.md`.

| # | Line | What is wrong | Corrected form |
|---|---|---|---|
| W1 | `:29` | "Floors: TypeScript 5.x, Node 18, Node 20 for `import.meta.dirname`." names an **end-of-life** runtime as the floor. On the Node release schedule the Node 18 maintenance window closed in April 2025 and the Node 20 window closed in April 2026; the file therefore points a lane at a runtime that receives no security fixes. *(The EOL dates come from the Node release schedule as this lane knows it — a live source could not be reached from this machine, so treat the dates as unverified and re-check them before publishing.)* | "Floors: TypeScript 5.x, Node 22 (the current LTS line). Some APIs need more: `import.meta.dirname` needs Node 20.11+." Keep the per-feature notes, move the floor up to a supported line. |
| W2 | `:27` | "`tsc --noEmit` is the check of record, `tsc -p` the build" names two commands and **no gate**: nothing says the check runs in CI, and nothing says what the build must emit. `outdir` → 0, `rootdir` → 0, `emitdeclarationonly` → 0, `sourcemap` → 0 hits in the file. A lane that reads this may ship a package with no `outDir`, a stray `tsconfig.tsbuildinfo` in the tree, or no declaration output. | "The check of record is `tsc --noEmit`, and it runs in CI on every change. The build is `tsc -p`, with `outDir` and `rootDir` set explicitly and `declaration: true` when the package ships types." |
| W3 | `:29` (section §1) | The compiler options that decide *which standard-library API type-checks* are never named: `target` → 0 hits; `lib` → 5 hits, all inside the word "library". The file's own `:58` recommends `Object.hasOwn`, which needs `lib: ES2022` to compile — so a lane following it under an older `lib` gets a compile error and learns the wrong lesson. | "Set `target` and `lib` explicitly. `Object.hasOwn` needs `lib: ES2022`; `Array.prototype.at` needs `lib: ES2022`." |
| W4 | `:36` | "`unknown` at a boundary, `any` nowhere" is a prohibition with **no enforcement and no named escape hatch** — while the file itself hands `any` back three ways: `as` (`:39`), `JSON.parse` (`:51`), `res.json()` (`:104`). `no-explicit-any` → 0 hits, so nothing says which of those is allowed. | "`any` nowhere, and the only sanctioned way to get a typed value out of untrusted input is a validator that returns your type. `as` does not validate: it silences the compiler." |
| W5 | `:77` | "A custom error extends `Error` and sets `this.name`; compare `name`, not `instanceof`" is **wrong as a rule of comparison**. `name` is an ordinary writable string property: any object with `name: 'NotFound'` matches, so the comparison succeeds against the wrong failure; and `instanceof` fails for the opposite reason — two copies of the same package in the tree (`:166`) have different identities. The file names one trap and creates another. | "Give the error class a discriminant field — `code: 'NOT_FOUND'` — and compare that. `instanceof` is reliable only within one module instance; `name` alone is not a discriminant." |
| W6 | `:52`, `:195` | The `const enum` trap is stated with **no remedy and no floor**: `isolatedModules` → 2 hits, both in the trap, and its version (TypeScript 3.8+) is never given, although `:39` and `:40` give floors for their flags. A lane that reads only this ends up deleting the enum rather than replacing it. | "`const enum` is an error under `isolatedModules` (TypeScript 3.8+). Replace it with a plain object plus a union of literal types — the pattern below." |
| W7 | `:70`, `:194` | `noUncheckedIndexedAccess` is named twice with **no version floor**, while `:39` (`satisfies`, 4.9+) and `:40` (`exactOptionalPropertyTypes`, 4.4+) carry theirs. The flag arrived in TypeScript 4.1. | "`noUncheckedIndexedAccess` (TypeScript 4.1+) makes `arr[i]` a `T \| undefined`." |
| W8 | `:136` | "`parseArgs` from `node:util` (Node 18.3+), not `process.argv[2]` slicing" is correct but **incomplete about the contract change**: `parseArgs` is strict by default, so an unknown option *throws* where manual slicing silently ignored it, and it does not bundle short options. A lane swapping in `parseArgs` changes its CLI's behaviour without being told. | "`parseArgs` (Node 18.3+) replaces `process.argv[2]` slicing. It is strict by default: an unknown option throws — decide whether that is what the tool wants, and catch it to print the usage." |
| W9 | `:109` | "`toLocaleString()` for display" is **incomplete**: the output depends on the host's locale and on the ICU data the runtime was built with, so a golden-file test of it is machine-dependent, and a machine without full ICU changes the output. | "For output that is compared or stored, pass the locale and the time zone explicitly — `toLocaleString('en-GB', { timeZone: 'UTC' })` — or use `toISOString()`." |
| W10 | `:48` | "`Result<T> = { ok: true; value: T } \| { ok: false; error: Error }` beats null fields" carries the **base** `Error` in the failure arm, so the union cannot be narrowed to a particular failure, and `Error` does not survive `JSON.stringify` (message and stack only) — which contradicts `shared.md` §3.5 (`:161`), "Serialise at the edge". | "Parameterise the failure arm: `Result<T, E = Error>`. Keep the error as data (`{ code, message }`) when the result crosses a process boundary." |
| W11 | `:118` | "`no-floating-promises` is the check" names a **rule without the tool that provides it**, and never says the rule needs type information. `eslint` → 0, `no-unsafe` → 0 hits; the "type-aware linter" is mentioned once, at `:158`, in a different section. A lane cannot act on a check it cannot locate. | Name the rule set and say what it needs: "The type-aware lint rules (`no-floating-promises`, `no-unsafe-argument`, `no-explicit-any`) need type information; they are the check of record for this section." |
| W12 | `:31` | "One module system per package: `\"type\": \"module\"` or CommonJS" never says **which extension decides** the module system, and never says that `require()` of an ESM module fails. That is the exact confusion a lane hits when a `.js` file in a `"type": \"module\"` package is treated as CommonJS. | "In a `\"type\": \"module\"` package a `.js` file is ESM; `.cjs` is CommonJS and `.mjs` is always ESM. `require()` of an ESM module fails; use a dynamic `import()` instead." |
| W13 | `:87` | "`pipeline` from `node:stream/promises` closes both ends and forwards the error" is true but **does not say why not to use `pipe()`** — the missing half of the rule. `pipe()` does not close the source when the destination errors, which is the classic stream leak. | "Use `pipeline`, not `pipe`: `pipe` does not close the source when the destination fails, so the file handle and the socket stay open." |

---

## Overlap with the shared craft

### (a) Bullets that merely restate `shared.md` §3 with no TypeScript-specific value

These four carry the same ground as the shared piece with nothing added for this language — they
would be better in `shared.md` only, or replaced here by the TypeScript form of the rule.

| Line in `typescript.md` | The bullet | The shared rule it restates | Why it is weak here |
|---|---|---|---|
| `:112` | "Take \"now\" as an argument, so the code can be tested at a fixed moment." | `shared.md:165-166` — "Read the clock once and pass the value in." | The only addition is a testing consequence that `shared.md` §2.3 already implies. No TypeScript idiom (`Date` vs `performance.now()` vs an injectable clock) is named, even though `:111` mentions `performance.now()` one line earlier. |
| `:172` | "Levels mean something: error — someone must act; warn — a tolerated surprise." | `shared.md:227-228` — the same rule with **four** levels | It is a *lossy* duplicate: it drops `info` and `debug`, so a lane following this file only knows two levels. Either restore the four or point at the shared rule. |
| `:175` | "Never swallow an exception to keep a log clean." | `shared.md:232` — verbatim | No addition at all — and the same rule already appears twice more in this file (`:78` and `:201`), so the file says it three times and never says what to do instead. |
| `:157` | "A comment explains why; the code says what. Delete commented-out code." | `shared.md:237` and `shared.md:240` | Two shared bullets merged with no TypeScript-specific addition. |

**Borderline (listed, not counted as weak):** `:137` ≈ `shared.md:133-135` (exit codes — the
TypeScript form is `process.exitCode`, which is the next bullet, `:138`); `:166` ≈ `shared.md:149`
(adds "two copies in the tree", which is npm-specific); `:78` ≈ `shared.md:136-137` (adds the
`catch {}` syntax, which is TypeScript-specific); `:145` ≈ `shared.md:188-189` (adds
`performance.now()`).

**Shared rules with no TypeScript form anywhere in the file** — the mirror image of the gap table,
and worth a look when the owner edits: `shared.md:104` "No cycles." (→ G19), `shared.md:161`
"Serialise at the edge." (→ G7), `shared.md:172` "Be idempotent" (→ G14), `shared.md:180-181` the
newline rule (→ G9), `shared.md:203` "Cover the boundaries: empty, one, many, negative, huge,
unicode, malformed" (no TypeScript boundary list), `shared.md:207-208` "Test the public surface"
(no TypeScript form).

### (b) The second kind of duplication — `shared.md` §4's TypeScript/JavaScript paragraph

`shared.md:251-258` restates ten clauses that `typescript.md` already owns. The paragraph is
introduced as a summary for stacks that have no file of their own (`:245-249`), so some overlap is
by design; but a lane that reads `shared.md` first and `typescript.md` second reads everything twice.

| `shared.md:251-258` clause | Duplicates `typescript.md` |
|---|---|
| "`strict` on" | `:28` (and `:36`) |
| "`unknown` at a boundary, narrowed immediately; `any` is a hole" | `:36`, `:38` |
| "`===`, never `==`" | `:198` |
| "A truthiness test treats `0` and `\"\"` as absent — test explicitly" | `:199` |
| "An `await` inside a `try` catches rejection; a promise that is never awaited does not" | `:79`, `:117`, `:193` |
| "`Promise.allSettled` when partial failure is acceptable" | `:116` |
| "The event loop blocks on synchronous work, so keep it off the hot path" | `:121`, `:88` |
| "`structuredClone` for a deep copy" | `:59` |
| "`node:test` plus `node:assert` keeps the test surface free of dependencies" | `:126` |
| "A formatter and a linter are the record, not a reviewer's taste" | `:158` |

**One contradiction, not just a duplication.** `shared.md:251-252` says "`strict` on, and **no escape
hatch without a reason**" — a conditional rule. `typescript.md:36` says "`unknown` at a boundary,
**`any` nowhere**" — an absolute one, and `escape hatch` → 0 hits in `typescript.md`, so the file
never reconciles the two. A lane that reads both cannot tell whether a documented `any` is allowed.
This lane's recommendation is the conditional form (the shared one): an escape hatch is allowed when
it is named and justified; `:37`'s "One `any` erases the types of the whole call" already argues for
it.

---

## Not covered

Explicit list of what this lane did **not** reach. Nothing below was read, and nothing below is
claimed.

* **The other four language files** (`python.md`, `java.md`, `go.md`, `rust.md`) — out of scope by the
  brief. No claim is made here about whether the gaps below are TypeScript-specific or shared across
  the five files; that comparison was not performed and would change some priority ratings.
* **`README.md`** — out of scope. It is referenced by the suite (`test/method.test.mjs:608`, `:690-714`,
  `:715-727`, `:746-761`) but was not read. In particular this lane did **not** check whether the
  README still contains the phrase pinned at `test/method.test.mjs:716` (`/the same nineteen
  sections/i`).
* **`index.js`, `runtime-note.md`, `prompt-overlay.md`, `swarm-prompt.md`**, and every other file in
  the repository.
* **The rest of `test/method.test.mjs`** — lines `:1-84`, `:85-164`, `:205-439`, `:500-679` and
  `:765-1041` were not read. What *is* claimed about the pins comes from the lines quoted above
  (`:171-196`, `:330`, `:344-345`, `:385`, `:438`, `:443-453`, `:466-497`, `:546`, `:608`, `:682`,
  `:690-727`, `:746-761`). No other test file was opened.
* **The live Node release schedule** — `web_search` failed on this machine
  (`DeepSeek search has no API key for "DEEPSEEK_API_KEY"`), so the EOL dates in W1 are from the
  model's own knowledge and are flagged as unverified.
* **Runtime behaviour.** Nothing was executed. Every absence claim is a static text search over the
  203-line file; every "bug class" is a statement about the language's semantics, not a reproduction.
  The truth of each trap was checked against the documented semantics of the language, not measured.
* **The plugin's own code** — whether the bundle's own TypeScript would have caught these gaps.
* **Which of the gaps the owner actually wants.** The priorities here are this lane's judgement
  ("how often it bites, how expensive the mistake is"); the owner may rank them differently, and the
  brief for a lane says to recommend, not to decide.

---

## Method (tool calls used)

**12 investigation tool calls** of the 22-call budget, plus this report write. No other file was
created, modified or deleted; no git write was performed.

| # | Call | What it answered |
|---|---|---|
| 1 | `skill swarm-craft-typescript` | the shipped craft body (byte-identical to the on-disk file — no extra evidence) |
| 2 | `skill swarm-craft-shared` | the shared craft body, used as the §3/§4 comparison baseline |
| 3 | `read typescript.md` (full, 203 lines) | the section map, the bullet inventory, every anchor cited above |
| 4 | `grep '^#{1,3} '` on `typescript.md` | the 20 level-2 headings and their line numbers |
| 5 | `read shared.md` (full, 302 lines) | §3's twelve pieces and §4's TypeScript/JavaScript paragraph, with line anchors |
| 6 | `pwsh` keyword census #1 (~165 literal terms) | the hit counts that back the gap table's absence claims |
| 7 | `pwsh` keyword census #2 (~120 further terms) | the second half of the census, including the near-miss terms (`lib`, `target`, `escape hatch`, `cycle`, `stdio`, `settimeout`, …) |
| 8 | `grep` in `test/method.test.mjs` | where the nineteen-section shape and the craft inventory are pinned |
| 9 | `web_search` (Node release schedule) | **failed** — no API key on this machine; W1's dates are unverified |
| 10 | `read test/method.test.mjs:165-204` | the pinned title list for `typescript.md` |
| 11 | `read test/method.test.mjs:440-499` | the Python-only section checks and the §0 shape check for all five language files |
| 12 | `read test/method.test.mjs:680-764` | the README cross-checks that depend on the section titles |
| 13 | `grep CRAFT_FILES` in `test/method.test.mjs` | every place the craft inventory is compared |

The census was run as literal, case-insensitive substring counts over the whole file (`[regex]::Matches`
with `[regex]::Escape`), so a hit count is a hit count and not a word-boundary guess. Terms that
matched something (for example `object.keys` → 1 at `:66`, `lib` → 5, all inside the word "library")
are reported in the gap table as *what matched*, never as absence.

**Threshold that ended the investigation:** the target set was exhausted — the section map and every
gap row carry their search anchor, and the remaining questions were answered from the two in-scope
files plus the single permitted test-file check. The budget was not exhausted (10 calls remained).
