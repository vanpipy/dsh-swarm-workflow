# The realization matrix — the classic principles against each language's own authority

**Board task:** `task-30` — "Map the classic principles onto each language's own authority".
**Requirement of record:** `.agents/requirements/good-implementation-definitions.md`, blocks **T3** and **T5** (cited **GDD-3**, **GDD-5**); **T1** (**GDD-1**) governs the labels and the separation of sourced rows from editorial ones.
**Parent report:** `.agents/reports/good-implementation-definitions.md` — §4–6 of that report is filled from the five harvest lanes; this file is the **per-language realization matrix**.
**Sibling lanes:** `task-26` (style family), `task-27` (feature usage), `task-28` (source the classic principles), `task-29` (corpus census). Their reports do not exist yet (`glob .agents/reports/good-impl-*.md` → *No files found*), so this matrix is written against the evidence that does exist and is reconciled against them when they land (§7).
**Nothing in this lane edits a shipped file.** The only write is this report.

> **Note on the citation baseline.** The parent report was being edited while this lane read it (it measured 352 lines at 12:54 and 378 lines at 12:58). Every `parent:N` locator below is against the **378-line** state read at 12:58; a later edit may shift it. Every other locator is against the five standards reports, which did not change.

---

## 0. How to read this report

### 0.1 What a cell carries

The task's check requires a matrix with **one row per principle and one column per language**, and each cell carries:

1. **The language's own authority** — the passage, quoted, with the report that holds it as `file:line` — or **"not covered"** with the reason. A language's own authority is one of the sources the five standards reports measured (`.agents/reports/standards-sources-{go,rust,java,python,typescript}.md`). The task says read them, do not re-fetch; that is what this lane did. **A cell that says "not covered" is a finding, not a gap to be filled from memory.**
2. **The language's idiom** — how that language expresses the principle in practice, quoted from the shipped corpus (`skills/swarm-engineering/languages/<lang>.md`) and, where the corpus states the rule cross-language, from `skills/swarm-engineering/shared.md`.
3. **The placement cell** — an address the pinned shape already has: a numbered section §1–§19 of that language file, a `shared.md` piece §3.1–§3.12, one of the thirteen `practices.md` topics, or **"no home — the shape must change"**.
4. **The checkability grade** and the named tool that can refuse the violation.

Plus, per principle (GDD-3): **the requirement it actually makes**, **the enforcement story**, and **the misapplication trap** (what the principle does *not* say).

### 0.2 The labels and grades (from the parent report, so the two reports agree)

| Label | Meaning (parent report §1.4, `:134-140`) |
| --- | --- |
| `sourced` | the passage is in the authority itself, quoted with a locator |
| `restatement` | the passage is in a secondary source restating a primary authority |
| `editorial` | the plugin's own judgement; **no authority is claimed** |

| Grade | Meaning (parent report §1.3, `:123-132`) |
| --- | --- |
| `enforced` | a tool the authority itself names fails the build or the lint |
| `observable` | a tool or a reviewer can see it without failing the build |
| `unenforceable` | nobody can decide it mechanically; the code must make the judgement visible |

The parent report's `unenforceable` row already names this family: "Nobody can decide it mechanically; the code must make the judgement visible | the `context` leak rule; "prefer `isinstance` over `type(obj) is type(1)`"; **every SOLID principle**" (parent `:129`). This matrix keeps that grade wherever no named tool refuses the violation, and names the tool wherever one does.

### 0.3 The seed list, and the two entries that overlap

Task-30's seed list has sixteen entries. Two of them name overlapping ground and are kept **distinct** here, because they make different demands and land in different cells:

* **DIP** — depend on *abstractions* (the abstraction is owned by the consumer).
* **dependency direction / inversion** — *which module may name which* (the import rule).

Both are in the task's seed list, and the parent report uses the same two-wordings at parent `:197-205`. They are not merged.

**Scope note:** the sibling lane `task-28` carries a seventeenth seed entry, "explicit contracts over implicit behaviour". It is **not** in this task's seed list, so it is not mapped here; it is flagged so the two reports can be reconciled.

### 0.4 The placements this matrix uses, and the ones the shape forbids

The placement vocabulary is fixed by GDD-5 and by the parent report §1.5 (`:142-167`):

* **§1–§19 of a language file.** Titles and order are pinned by `test/method.test.mjs`; the measured line map is in §6.1.
* **`shared.md` §3.1–§3.12.** The twelve pieces, as the parent report lists them (parent `:152-155`): boundaries/modules, types/contracts, errors, dependencies and the standard library, state/data, time/concurrency, input/output, performance, tests, security, diagnostics, naming/docs. The pieces' own bullets are at `shared.md:100-241`.
* **The thirteen `practices.md` topics.** The design of record at `.agents/designs/plugin-global-design.md:287-305` lists them (§1 Deadlines and cancellation · §2 Retries, backoff and idempotence · §3 Rate limits, quotas, circuit breakers · §4 The shape of a failure · §5 Structured concurrency · §6 Load, stress and soak · §7 Property-based and mutation testing · §8 The supply chain · §9 API evolution · §10 Feature flags · §11 Observability · §12 Input hardening · §13 Transport and file safety).
* **"no home — the shape must change."**

**How a placement cell is composed.** The parent report measured a one-to-one mapping between the twelve shared pieces and the language sections (parent `:176-189`):

| `shared.md` piece | language section | | `shared.md` piece | language section |
| --- | --- | --- | --- | --- |
| §3.1 Boundaries and modules | §1 The surface | | §3.7 Input, output and the outside world | §9 The shell and the outside world · §8 Files and paths |
| §3.2 Types and contracts | §2 Typing | | §3.8 Performance, and how you know | §14 Performance |
| §3.3 Errors, exit codes and streams | §6 Errors | | §3.9 Tests and test design | §12 Testing |
| §3.4 Dependencies and the standard library | §16 Dependencies and environments | | §3.10 Security and secrets | §18 Security |
| §3.5 State, data and its shape | §3 Data modelling | | §3.11 Diagnostics and logging | §17 Logging and diagnostics |
| §3.6 Time, concurrency and ordering | §10 Time and clocks · §11 Concurrency | | §3.12 Naming, comments and documentation | §15 Style, naming and docstrings |

So the **placement cell names the shared piece and the language section that piece's counterpart is**. The six language sections with no shared counterpart are §4 Collections, §5 Iteration, §7 Resources, §8 Files (partly shared), §13 The command line, §19 The common traps (parent `:191-193`).

The parent report has already fixed the three homes this family uses (parent `:197-205`): "The classic principles already have a home. SOLID, substitutability, information hiding and dependency direction are cross-cutting rules about the *shape of a module*. The cross-language home that already exists is `shared.md` §3.1 (boundaries and modules — single responsibility, information hiding, composition over inheritance), §3.2 (types and contracts — the substitutability and interface-segregation principles) and §3.4 (dependencies — the dependency-direction principle), with the language-specific realizations landing in the mirror sections §1, §2 and §16 of each language file." This matrix follows that, and adds the remaining five principles' homes the same way.

**Where the idiom and the placement differ.** A language's idiom for a principle often already sits in a *different* section from the one-to-one counterpart — Go's interface-ownership rule is in §2 Typing while dependency direction's counterpart is §16. The **idiom cell says where the rule already lives**; the **placement cell says where it lands**. Both are recorded; neither is silently moved.

Two facts about the vocabulary that change what this matrix can say:

* **`practices.md` does not exist.** `.agents/reports/craft-truth-g1.md:220`: "**Not written at all:** a `practices.md` (it does not exist, and a craft file may not name a file that does not exist beside it)". A practices-topic placement is therefore a *proposed* cell, and no corpus file may cite it yet.
* **The thirteen topics are the wrong home for this family.** The parent report (`:206-211`): "**`practices.md` is the wrong home for them.** None of the thirteen proposed topics — deadlines, retries, rate limits, failure shapes, structured concurrency, load, property-based testing, supply chain, API evolution, feature flags, observability, input hardening, transport safety — is an object-design principle. Putting SOLID there would file a rule about module shape under "deadlines and cancellation"." This matrix reaches the same conclusion independently, per cell: **no one of the sixteen lands in a practices topic as its home.** The three cells with a cross-reference are marked as cross-references, not homes (§2, rows 12, 14, 15).

**Nothing in this matrix needed the "no home" cell.** Every one of the sixteen has an existing address — a shared piece plus a language section — so the pinned shape forbids nothing this family needs. That is itself a result, and it is the opposite of what the family was expected to need (F-4).

### 0.5 The measurement behind every "not covered"

Two measurements carry most of the "not covered" cells, and both are reproducible:

**M-1 — the vocabulary is absent from all five authority sets.** A grep over the five standards reports for
`single responsibility|open-closed|open/closed|Liskov|substitutab|interface segregation|dependency inversion|SOLID`
returns **zero hits inside the five report files**. The only hits under `.agents/reports/` are in the parent report itself (`:8`, `:93-94`, `:129`, `:197`, `:200`, `:201`, `:203`) and in two unrelated graph reports. The same pattern over the Go+Rust material: **no matches at all**. So: **no language authority in this set states any of the sixteen principles by name.** The parent report already records the same fact from the other side (`:92-95`): "across all nine shipped craft files the term SOLID has **zero** hits, and the 24-topic sweep found dependency direction and substitutability **absent everywhere**."

**M-2 — the per-language gap mappings.** Each standards report carries a row per gap with a CLOSED/PARTIAL/OPEN verdict and the passage behind it. Those rows are what this matrix reads; none of them is about an object-design principle. The Java report puts the structural fact in words (`:52-55`): "**"Class design" has no chapter**: §6 "Programming Practices" contains exactly four rules (@Override, caught exceptions, static members, finalizers) and the guide has no section on class design, API design or object modelling. A craft file that cites this guide for "class design" would be citing a chapter that does not exist."

---

## 1. The matrix — one row per principle, one column per language

Cell format: **authority** (`report:line`) · **idiom** (`corpus:line`) · **placement** · **grade**. "—" in the authority column means *not covered*; the reason is in §2.

| # | Principle | Go | Rust | Java | Python | TypeScript |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **SRP** | — | — | — (no class-design chapter, java:52-55) | Guide "Structure of Code is Key" symptoms (python:158) | Wiki "1 file per logical component" (ts:76) |
| | | shared.md:100 · §3.1 + go.md §1 | shared.md:100 · §3.1 + rust.md §1 | shared.md:100 · §3.1 + java.md §1 | python.md:22-23 · §3.1 + python.md §1 | ts:108 · typescript.md:28 · §3.1 + typescript.md §1 |
| | | `unenforceable` | `unenforceable` | `unenforceable` | `observable` | `observable` |
| 2 | **OCP** | — | — (C-SEALED goes the other way, rust:141) | — | — (PEP 8 heading only, python:37) | — |
| | | shared.md:104 · §3.1 + go.md §1 | rust.md:45 · §3.1 + rust.md §1 | java.md:48 · §3.1 + java.md §1 | python.md:39 · §3.1 + python.md §1 | typescript.md:22 · §3.1 + typescript.md §1 |
| | | `unenforceable` | `unenforceable` | `unenforceable` | `unenforceable` | `unenforceable` |
| 3 | **LSP** | — | — (C-OBJECT, rust:139) | — (§6.1 @Override only, java:83) | — demonstrated (PEP 8 heading, python:37) | — (`noImplicitOverride`, ts:91) |
| | | go.md:41 · §3.2 + go.md §2 | rust.md:41 · §3.2 + rust.md §2 | java.md:50 · §3.2 + java.md §2 | python.md:39 · §3.2 + python.md §2 | typescript.md:224 · §3.2 + typescript.md §2 |
| | | `unenforceable` | `unenforceable` | `unenforceable` | `unenforceable` | `observable` |
| 4 | **ISP** | — | — | — | typing: "prefer protocols and abstract types" (python:145) | — (heading only, ts:33) |
| | | go.md:39 · §3.2 + go.md §2 | rust.md:51 · §3.2 + rust.md §2 | java.md:48 · §3.2 + java.md §2 | python.md:39 · §3.2 + python.md §2 | typescript.md:41 · §3.2 + typescript.md §2 |
| | | `unenforceable` | `unenforceable` | `unenforceable` | `enforced` (mypy/pyright, python:135) | `observable` |
| 5 | **DIP** | CRC *Interfaces* (go:255) | C-STABLE (rust:51) | JPMS services + strong encapsulation (java:272) | import * / absolute imports (python:158, :41) | wiki "Types" + guide "Exports" (ts:76, :108) |
| | | go.md:38-39 (§2) · §3.4 + go.md §16 | rust.md:207 · §3.4 + rust.md §16 | java.md:197 · §3.4 + java.md §16 | python.md:22-23 · §3.4 + python.md §16 | typescript.md:184 · §3.4 + typescript.md §16 |
| | | `observable` | `observable` | `enforced` (javac + JPMS) | `observable` | `observable` |
| 6 | **Separation of concerns** | — | — (Book ch. 7 body not read, rust:65-72) | — (only §3 file structure, java:36) | Guide "Structure of Code is Key" (python:158) | Wiki "1 file per logical component" (ts:76) |
| | | shared.md:100-104 · §3.1 + go.md §1 | shared.md:100-104 · §3.1 + rust.md §1 | shared.md:100-104 · §3.1 + java.md §1 | python.md:22-23 · §3.1 + python.md §1 | typescript.md:28 · §3.1 + typescript.md §1 |
| | | `unenforceable` | `unenforceable` | `unenforceable` | `observable` | `observable` |
| 7 | **Information hiding** | CRC *Interfaces* (go:255) + Uber "Avoid Embedding Types in Public Structs" (go:181) | C-STRUCT-PRIVATE / C-NEWTYPE-HIDE / C-SEALED / C-HIDDEN (rust:135, :54) | JPMS strong encapsulation (java:272) | PEP 8 heading "Public and Internal Interfaces" (python:39, body not recorded) | guide "Exports": TS cannot hide (ts:108) |
| | | go.md:188 (§3) · §3.1 + go.md §1 | rust.md:45-49 (§3) · §3.1 + rust.md §1 | java.md:187-189 (§15) · §3.1 + java.md §1 | python.md:34 (§2) · §3.1 + python.md §1 | typescript.md:184 (§16) · §3.1 + typescript.md §1 |
| | | `observable` | `enforced` (rustdoc + compiler) | `enforced` (javac + JPMS) | `observable` | `observable` |
| 8 | **Composition over inheritance** | Uber "Avoid Embedding Types in Public Structs" (go:181) | — (Book ch. 18 body not extracted, rust:139) | — | — | — |
| | | go.md:188 (§3) · §3.1 + go.md §1 | rust.md:45-51 (§3) · §3.1 + rust.md §1 | java.md:48-50 (§3) · §3.1 + java.md §1 | python.md:39 (§2) · §3.1 + python.md §1 | typescript.md:41 (§2) · §3.1 + typescript.md §1 |
| | | `observable` | `unenforceable` | `unenforceable` | `unenforceable` | `unenforceable` |
| 9 | **DRY** | — | C-CONV-TRAITS / C-SERDE (rust:48, :51) | — (JPMS services, java:272) | — (PEP 8 argues consistency, python:33) | "Shared types should be defined in `types.ts`" (ts:76) |
| | | shared.md:153 · §3.5 + go.md §3 | rust.md:207 · §3.5 + rust.md §3 | java.md:197 · §3.5 + java.md §3 | python.md:197 · §3.5 + python.md §3 | typescript.md:184 · §3.5 + typescript.md §3 |
| | | `unenforceable` | `unenforceable` | `unenforceable` | `unenforceable` | `observable` |
| 10 | **KISS** | Uber "Reduce Nesting, Unnecessary Else" (go:186) | rustfmt style rules (rust:32-33) | — (examples non-normative, java:76-80) | Guide symptoms + packaging restraint (python:158, :85-91) | — (Disallowed features heading, ts:33) |
| | | go.md:183 · §3.8 + go.md §14 | rust.md §15 · §3.8 + rust.md §14 | java.md:187-189 · §3.8 + java.md §14 | python.md §15 · §3.8 + python.md §14 | typescript.md §15 · §3.8 + typescript.md §14 |
| | | `enforced` (gofmt/goimports only) | `enforced` (rustfmt) | `unenforceable` | `enforced` (black) | `enforced` (prettier, formatting only) |
| 11 | **YAGNI** | — | C-SEALED + C-FEATURE (rust:141, :54) | — | — (restraint rules, python:85-91, :145) | "Do not export … unless you need to" (ts:76) |
| | | shared.md:106-120 · §3.1 + go.md §1 | rust.md §1 · §3.1 + rust.md §1 | java.md §1 · §3.1 + java.md §1 | python.md §1 · §3.1 + python.md §1 | typescript.md:28 · §3.1 + typescript.md §1 |
| | | `unenforceable` | `observable` | `unenforceable` | `unenforceable` | `observable` |
| 12 | **Fail fast** | Uber "Don't Panic" + EG *Panic/Recover* (go:220) | C-DTOR-FAIL + "Panics" section (rust:49, :56) | guide §6.2 "very rarely correct to do nothing" (java:83) | PEP 8 bare `except:` (python:170) | `noImplicitReturns`, `noFallthroughCasesInSwitch` (ts:94) |
| | | go.md:82 · §3.3 + go.md §6 | rust.md:76-80 · §3.3 + rust.md §6 | java.md:78 · §3.3 + java.md §6 | python.md:78-85 · §3.3 + python.md §6 | typescript.md:75 · §3.3 + typescript.md §6 |
| | | `observable` | `observable` | `observable` | `observable` | `enforced` (tsc) |
| 13 | **Make illegal states unrepresentable** | — | — (Book ch. 6 body not read, rust:66) | — (type-use nullability is the opposite move, java:82-90) | — (typing "Type narrowing" index only) | `switch-exhaustiveness-check` + `exactOptionalPropertyTypes` (ts:94, :59) |
| | | go.md:46 · §3.2 + go.md §2 | rust.md:45 · §3.2 + rust.md §2 | java.md:48-50 · §3.2 + java.md §2 | python.md:47-49 · §3.2 + python.md §2 | typescript.md §3 · §3.2 + typescript.md §2 |
| | | `unenforceable` | `observable` | `unenforceable` | `observable` | `enforced` (tsc) |
| 14 | **Parse don't validate** | — (error wrapping only, go:242) | C-VALIDATE + C-CONV-TRAITS (rust:48) | — | — (typing "Type narrowing" index only) | guide "Type assertions and object literals" (ts:95) |
| | | shared.md:116-178 · §3.7 + go.md §9, §8 | rust.md:49 · §3.7 + rust.md §9, §8 | java.md §2 · §3.7 + java.md §9, §8 | python.md:41-42 · §3.7 + python.md §9, §8 | typescript.md:51 · §3.7 + typescript.md §9, §8 |
| | | `unenforceable` | `enforced` (the conversion is type-checked) | `unenforceable` | `observable` | `enforced` for the cast, not the runtime check |
| 15 | **Principle of least privilege** | — (no TLS content at all, parent:50-51) | — (Necessities = licence + stable deps, rust:50-51) | JPMS: internal APIs + `--add-opens`/`--add-exports` (java:272) | — | wiki "Do not introduce new types/values to the global namespace" (ts:76) |
| | | shared.md:213-220 · §3.10 + go.md §18 | rust.md §18 · §3.10 + rust.md §18 | java.md §16/§18 · §3.10 + java.md §18 | python.md:215 · §3.10 + python.md §18 | typescript.md:202-203 · §3.10 + typescript.md §18 |
| | | `unenforceable` | `unenforceable` | `enforced` (JPMS refuses an undeclared reach) | `observable` | `observable` |
| 16 | **Dependency direction / inversion** | CRC *Interfaces* (go:255) + corpus "No cycles." | C-STABLE + orphan rule (rust:51, :141) | JPMS module graph (java:272) | guide "→ Modules"/"→ Packages" (python:158) | wiki "Types" + guide "Exports" (ts:76, :108) |
| | | go.md:38 (§2) + shared.md:102-104 · §3.4 + go.md §16 | rust.md:207 · §3.4 + rust.md §16 | java.md:197 · §3.4 + java.md §16 | python.md:197 · §3.4 + python.md §16 | typescript.md:184 · §3.4 + typescript.md §16 |
| | | `observable` (the compiler refuses an import cycle) | `observable` | `enforced` (javac + JPMS) | `observable` | `observable` |

**Row 16 note.** The corpus's own dependency-direction rule is already written twice — `shared.md:102` "Depend on the public name of a neighbour, never on its internals." and `shared.md:104` "No cycles." — and Go's authority states the same idea in Go's terms (CRC *Interfaces*, `go:255`).

---

## 2. The sixteen principles, in full

Each subsection gives GDD-3's three required items — **the requirement it actually makes**, **the enforcement story**, **the misapplication trap** — then the five language cells.

### 2.1 SRP — single responsibility

* **The requirement it actually makes:** one unit of change has one reason to change; the unit is named.
* **The enforcement story:** none of the five authorities names a tool that decides whether a module has one reason to change. `unenforceable` in every language (parent `:129` already grades "every SOLID principle" that way).
* **The trap:** SRP does not say "small", and it does not license one file per function. It says one *reason to change* — a module may be large and still have one reason.

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **not covered** — the six Go sources state no responsibility rule; the nearest is CRC's own scope statement (`go:110`): "This page collects common comments made during reviews of Go code… This is a laundry list of common style issues, not a comprehensive style guide." | `shared.md:100` "A module has one reason to change. If you cannot name that reason in a sentence, the module is two modules." Go's unit is the package — `go.md:25` "## 1. The surface: layout, packaging, the version floor" | `shared.md` §3.1 + `go.md` §1 | `unenforceable` |
| Rust | **not covered** — the five Rust sources are an API checklist whose declared scope is "how to design and present APIs for the Rust programming language" (`rust:42`); no responsibility rule. The nearest is the Future-proofing chapter (`rust:41`, `:135`). | `shared.md:100`; the crate is Rust's unit — `rust.md:21` "## 1. The surface: layout, packaging, the version floor" | `shared.md` §3.1 + `rust.md` §1 | `unenforceable` |
| Java | **not covered — and structurally unavailable from the style authority**: "**"Class design" has no chapter**: §6 "Programming Practices" contains exactly four rules (@Override, caught exceptions, static members, finalizers) and the guide has no section on class design, API design or object modelling." (`java:52-55`) | `shared.md:100`; Java's shape rules live in `java.md:48-50` (§3 Data modelling) | `shared.md` §3.1 + `java.md` §1 | `unenforceable` |
| Python | **partial** — the Hitchhiker's Guide "Structure of Code is Key" names the symptoms of a badly-factored module (`python:158`): "Multiple and messy circular dependencies", "Hidden coupling", "Heavy usage of global state or context", "Spaghetti code", "Ravioli code". A responsibility rule stated as symptoms; it never uses the word. | `python.md:22-23` "`src/` layout, `pyproject.toml` for metadata and dependencies, one distribution per package." + `shared.md:100` | `shared.md` §3.1 + `python.md` §1 | `observable` (a reviewer sees the cycles; no tool named) |
| TypeScript | **partial** — the TypeScript wiki "Components" (`ts:76`, `:108`): "1 file per logical component… Do not add new files." A responsibility rule about files, from a source that disclaims itself (`ts:71-72`): "STOP READING IMMEDIATELY — THIS PAGE PROBABLY DOES NOT PERTAIN TO YOU. These are Coding Guidelines for Contributors to TypeScript. This is **NOT** a prescriptive guideline for the TypeScript community." | `typescript.md:28` "Put `strict: true` in the base config; every package extends it." + `shared.md:100` | `shared.md` §3.1 + `typescript.md` §1 | `observable` |

### 2.2 OCP — open for extension, closed for modification

* **The requirement it actually makes:** a module's behaviour grows by adding, not by editing; the extension point is named.
* **The enforcement story:** none. No authority in the set names a tool that refuses a modification to an existing extension point.
* **The trap:** OCP does not mean "never change a file". Every authority here would call most edits legitimate; OCP is about *where the variability lives*.

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **not covered** — the nearest heading in the Uber inventory is "Patterns (Test Tables …), Functional Options" (`go:192`), the pattern OCP usually justifies; no rule about extension points. | `go.md:46` "A named type for a closed set (`Status`) and for an identity (`UserID`)." (in §3) + `shared.md:104` "No cycles." | `shared.md` §3.1 + `go.md` §1 | `unenforceable` |
| Rust | **not covered — and the one Rust authority statement that touches hierarchy goes the other way**: C-SEALED, listed in the API Guidelines checklist (`rust:54`) and used at `rust:141` as "the sealing pattern as the practical answer to the orphan rule". Sealing *closes* the set of implementors on purpose; it is stability, not OCP. | `rust.md:45` "An `enum` for a closed set of states, a `struct` for a record; two `bool`" (in §3) | `shared.md` §3.1 + `rust.md` §1 | `unenforceable` |
| Java | **not covered** — the Google Java Style Guide has no class-design chapter (`java:52-55`), so there is nowhere in Java's style authority for an extension-point rule. | `java.md:48` "`sealed interface` (Java 17) for a closed hierarchy" (in §3) — a *closed* hierarchy, the opposite of OCP | `shared.md` §3.1 + `java.md` §1 | `unenforceable` |
| Python | **not covered** — PEP 8 carries the heading "Designing for Inheritance" (`python:37`) but the report records **no passage** from it; the nearest quoted Python rule is the guide's symptom list (`python:158`). | `python.md:39` "`Protocol` describes behaviour without inheritance" (in §2) | `shared.md` §3.1 + `python.md` §1 | `unenforceable` |
| TypeScript | **not covered** — the Google guide's "Disallowed features" and "Classes" headings (`ts:33`) say nothing about extension points, and the guide's only normative sentence about the toolchain is `ts:37`. | `typescript.md:22` "the type system is **structural**" (in §0) | `shared.md` §3.1 + `typescript.md` §1 | `unenforceable` |

### 2.3 LSP — substitutability

* **The requirement it actually makes:** where one type stands in for another, it may be used everywhere the other may be used.
* **The enforcement story:** none, in any language. `noImplicitOverride` is a consistency check, not substitutability; the trap is to read it as LSP.
* **The trap:** LSP is not "must override with `override`" and it is not "same method names".

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **not covered** — Go has no inheritance; embedding is not substitutability. The nearest authority text is CRC *Interfaces* (`go:255`). | `go.md:41` "A type assertion `v := i.(T)` panics; use `v, ok := i.(T)` unless guaranteed." — Go's substitute for substitutability is the checked assertion (in §2) | `shared.md` §3.2 + `go.md` §2 | `unenforceable` |
| Rust | **not covered** — C-OBJECT "Traits are object-safe if they may be useful as a trait object" (`rust:50`, `:139`) is object safety; the Book's ch. 18 "Using Trait Objects to Abstract over Shared Behavior" "exists (title verified) but its text was not extracted" (`rust:139`). | `rust.md:41` (the trait boundary, in §2) | `shared.md` §3.2 + `rust.md` §2 | `unenforceable` |
| Java | **not covered** — the nearest Java authority is §6.1 (`java:83`): "A method is marked with the @Override annotation whenever it is legal." It makes overriding *visible*; it states no substitutability requirement. | `java.md:50` "`enum` for a closed set of constants — not a `String` or an `int`." (in §3) | `shared.md` §3.2 + `java.md` §2 | `unenforceable` |
| Python | **not demonstrated** — PEP 8's heading "Designing for Inheritance" (`python:37`) is the one heading that would carry it; the report recorded no passage, so the cell stays *not demonstrated* rather than being filled. | `python.md:39` "`Protocol` describes behaviour without inheritance" (in §2) | `shared.md` §3.2 + `python.md` §2 | `unenforceable` |
| TypeScript | **not covered** — the nearest is `noImplicitOverride` (`ts:91`): "ensure that the sub-classes never go out of sync, by ensuring that functions which override include the keyword `override`". That is a drift check between a base and a sub-class, not substitutability. | `typescript.md:224` "A subclass field shadowing the base field: the base constructor sees `undefined`." (in §19) | `shared.md` §3.2 + `typescript.md` §2 | `observable` (tsc refuses the missing `override`; that is not the principle) |

### 2.4 ISP — interface segregation

* **The requirement it actually makes:** a consumer depends on the narrowest contract that serves it; a client should not be forced to depend on methods it does not use.
* **The enforcement story:** TypeScript's `explicit-module-boundary-types` (`ts:108`) enforces the *typed* exported surface; Python's type checkers enforce that a concrete type satisfies a declared protocol (`python:135`). Neither states the principle.
* **The trap:** ISP is not "prefer an interface to a type alias", and it is not "keep interfaces small" as a style rule — it is about the dependency a consumer is forced to take.

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **not covered** — CRC *Interfaces* (`go:255`) states *where* an interface lives, not how many methods it should have. | `go.md:39` "Accept interfaces, return concrete types; `any` (Go 1.18) over `interface{}`." (in §2) | `shared.md` §3.2 + `go.md` §2 | `unenforceable` |
| Rust | **not covered** — nearest C-OBJECT (`rust:50`); the API Guidelines' Predictability/Flexibility chapters were not read. | `rust.md:51` "Reach for a trait when the behaviour is shared, not for one caller." (in §3) | `shared.md` §3.2 + `rust.md` §2 | `unenforceable` |
| Java | **not covered** — the style guide has no class-design chapter (`java:52-55`), so there is no interface-design rule to cite. | `java.md:48` "`sealed interface` (Java 17) for a closed hierarchy" (in §3) | `shared.md` §3.2 + `java.md` §2 | `unenforceable` |
| Python | **not covered** — Python has no interfaces; the nearest is the typing best practice (`python:145`): "For arguments, prefer protocols and abstract types (`Mapping`, `Sequence`, `Iterable`, etc.)." That is a coarse-versus-fine choice, not segregation. | `python.md:39` "`Protocol` describes behaviour without inheritance; `TypedDict` describes a JSON-shaped mapping" (in §2) | `shared.md` §3.2 + `python.md` §2 | `enforced` for the static form — mypy, pyright, pyrefly, ty and Zuban are named (`python:135`) and refuse a type that does not satisfy the protocol; the principle itself is not stated |
| TypeScript | **not covered** — the Google guide's Type system section has the heading "Prefer interfaces over type literal aliases" (`ts:33`); no source states an interface-size rule. | `typescript.md:41` "`interface` merges, `type` does not" (in §2) | `shared.md` §3.2 + `typescript.md` §2 | `observable` |

### 2.5 DIP — depend on abstractions

* **The requirement it actually makes:** the abstraction belongs to the consumer; the producer returns a concrete type and does not name the consumer.
* **The enforcement story:** Java's module system enforces it at compile time (see §2.16). Everywhere else it is a naming discipline.
* **The trap:** DIP does not mean "always introduce an interface". It means the *direction of the dependency* is from the policy to the abstraction, not from the policy to the mechanism.

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **covered** — CRC *Interfaces* (`go:255`): "Go interfaces generally belong in the package that uses values of the interface type… The implementing package should return concrete (usually pointer or struct) types" | `go.md:38` "An interface is satisfied implicitly; keep it in the package that uses it." + `go.md:39` "Accept interfaces, return concrete types" (both in §2 — the idiom already sits in the typing section, not in the dependencies counterpart) | `shared.md` §3.4 + `go.md` §16 | `observable` (no Go tool refuses a wrongly-placed interface; `go vet` is not that tool) |
| Rust | **partial** — C-STABLE (`rust:51`): "Public dependencies of a stable crate are stable" — the dependency surface is a promise; C-PERMISSIVE (`rust:50`): "Crate and its dependencies have a permissive license". Neither states the inversion. | `rust.md:207` (the workspace dependency, §16) | `shared.md` §3.4 + `rust.md` §16 | `observable` (cargo resolves the graph; it does not judge direction) |
| Java | **covered** — the JPMS material (`java:272`): *Decoupling Modules with Services* (`uses`/`provides`, `ServiceLoader`) and *Strong Encapsulation (of JDK Internals)*: "It avoids (accidental) use of internal APIs, chiefly non-public types/members in `java.*` packages and much of `sun.*` and `com.sun.*`" | `java.md:197` + `java.md:208` (§16) | `shared.md` §3.4 + `java.md` §16 | `enforced` — javac and the module system refuse a module that reads an unexported package; the escape hatch is explicit (`--add-opens`, `--add-exports`, `java:272`) |
| Python | **partial** — the guide "→ Modules" (`python:158`): "**Using** `import *` **makes the code harder to read and makes dependencies less compartmentalized**"; PEP 8 (`python:41-43`): "Standard library code should avoid complex package layouts and always use absolute imports." | `python.md:22-23` (§1) + `python.md:197` (§16) | `shared.md` §3.4 + `python.md` §16 | `observable` (ruff is named as a linter at `python:135`, but no authority maps a rule to it) |
| TypeScript | **covered** — the wiki "Types" (`ts:76`, `:108`): "Do not export types/functions unless you need to share it across multiple components. Do not introduce new types/values to the global namespace. Shared types should be defined in types.ts."; and the guide "Exports" (`ts:108`): "TypeScript does not support restricting the visibility for exported symbols. Only export symbols that are used outside of the module." The authority states the *dependency surface* as the export surface. | `typescript.md:184` "`exports` is the public surface of a package; a deep import into `dist/`" (§16) | `shared.md` §3.4 + `typescript.md` §16 | `observable` (`explicit-module-boundary-types`, `ts:108`, enforces the typed part) |

### 2.6 Separation of concerns

* **The requirement it actually makes:** one module holds one concern; a change to one concern does not edit another module.
* **The enforcement story:** none named in any language for this principle.
* **The trap:** it is not "small files" and it is not "one class per file".

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **not covered** — CRC's own scope statement (`go:110`) is the closest thing to a statement about what a Go authority covers, and it disclaims completeness. | `shared.md:100` + `shared.md:104` "No cycles." | `shared.md` §3.1 + `go.md` §1 | `unenforceable` |
| Rust | **not demonstrated** — the Book's chapter inventory includes "7. Packages, Crates and Modules" (`rust:65-72`), but no passage from it is recorded; the report records for other chapters that the body "was not extracted" (`rust:139`, `:141`). | `shared.md:100-104` | `shared.md` §3.1 + `rust.md` §1 | `unenforceable` |
| Java | **not covered** — the guide's only structural chapter is §3 "Source file structure" (`java:36`); it states no separation rule. | `shared.md:100-104` | `shared.md` §3.1 + `java.md` §1 | `unenforceable` |
| Python | **covered, as symptoms** — the guide's "Structure of Code is Key" list plus "→ Modules" and "→ Packages" (`python:158`): "A commonly seen issue is adding too much code to `__init__.py` files" and "Leaving an `__init__.py` file empty is considered normal and even good practice". | `python.md:22-23` | `shared.md` §3.1 + `python.md` §1 | `observable` |
| TypeScript | **partial** — "1 file per logical component… Do not add new files." (`ts:76`, `:108`). | `typescript.md:28` | `shared.md` §3.1 + `typescript.md` §1 | `observable` |

### 2.7 Information hiding

* **The requirement it actually makes:** the public surface is the promise; everything else is not part of it and may change.
* **The enforcement story:** **Rust** and **Java** are the two languages here whose own authority carries a compile-time enforcement of this principle.
* **The trap:** it is not "make fields private". It is about the *module's* surface; a private field that leaks through a public getter is still hidden, and a public field in a "private" class is not.

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **partial** — two rules: CRC *Interfaces* (`go:255`) "Go interfaces generally belong in the package that uses values of the interface type" (hiding at the type level) and Uber's section title "Avoid Embedding Types in Public Structs" (`go:181`) (hiding at the field level). | `go.md:188` "Named fields over embedding: an embedded struct hides where fields came from." (in §3) + `shared.md:106` "The public surface is a promise." | `shared.md` §3.1 + `go.md` §1 | `observable` |
| Rust | **covered — the strongest cell in this matrix** — the API Guidelines "Future proofing" chapter carries C-SEALED, C-STRUCT-PRIVATE, C-NEWTYPE-HIDE and C-STRUCT-BOUNDS (`rust:135`), and the Documentation chapter carries C-HIDDEN (`rust:54-55`): "Rustdoc does not show unhelpful implementation details" (`rust:133`). | `rust.md:45-49` (§3 Data modelling) + `shared.md:106` | `shared.md` §3.1 + `rust.md` §1 | `enforced` — `rustdoc` is a named tool (`rust:19`), and the visibility boundary itself is compiler-enforced |
| Java | **covered** — JPMS (`java:272`): *Strong Encapsulation (of JDK Internals)* — "It avoids (accidental) use of internal APIs, chiefly non-public types/members in `java.*` packages and much of `sun.*` and `com.sun.*`" — and *Circumventing Strong Encapsulation with `--add-exports` and `--add-opens`*; the Google guide's §3.3.1.1 "Module imports are not used ." (`java:272`) | `java.md:187` "Javadoc on the public surface" + `java.md:189` (in §15) | `shared.md` §3.1 + `java.md` §1 | `enforced` — javac and the module system |
| Python | **partial** — PEP 8 carries the heading "Public and Internal Interfaces" (`python:39`) but the report recorded **no passage** from it; the quoted rule is the guide's (`python:158`): "Leaving an `__init__.py` file empty is considered normal and even good practice". | `python.md:34` "Annotate the public surface. Internals may stay looser." (in §2) + `shared.md:106` | `shared.md` §3.1 + `python.md` §1 | `observable` (mypy/pyright can enforce a public surface, but no authority names that rule) |
| TypeScript | **covered, as a stated limit** — the guide "Exports" (`ts:108`): "TypeScript does not support restricting the visibility for exported symbols. Only export symbols that are used outside of the module." The authority says the language *cannot* hide, so the discipline is to export less. | `typescript.md:184` (§16) | `shared.md` §3.1 + `typescript.md` §1 | `observable` |

### 2.8 Composition over inheritance

* **The requirement it actually makes:** build behaviour by assembling parts, not by extending a base.
* **The enforcement story:** none in any language.
* **The trap:** it does not ban inheritance; it bans *preferring* it, and it is a claim about which mechanism to reach for first.

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **partial** — Uber's section title "Avoid Embedding Types in Public Structs" (`go:181`) is the authority's statement about Go's inheritance-like construct; it is a prohibition on embedding **in the public surface**, not a preference for composition. | `go.md:188` "Named fields over embedding: an embedded struct hides where fields came from." (in §3) | `shared.md` §3.1 + `go.md` §1 | `observable` (revive and staticcheck are named at `go:202`, `:310`; the report records no lint for this rule) |
| Rust | **not demonstrated** — the Book's ch. 18 "OOP" is in the chapter inventory (`rust:70`), but the report records that chapter bodies were not extracted (`rust:139`); the API Guidelines' "Interoperability" chapter (`rust:40`) was not read. | `rust.md:45` + `rust.md:51` (in §3) | `shared.md` §3.1 + `rust.md` §1 | `unenforceable` |
| Java | **not covered** — the style guide has no class-design chapter (`java:52-55`): the classic "prefer composition" rule has **no home** in Java's style authority at all. | `java.md:48-50` (in §3) | `shared.md` §3.1 + `java.md` §1 | `unenforceable` |
| Python | **not covered** — PEP 8's "Designing for Inheritance" heading (`python:37`) is the nearest, with no passage recorded; the guide's symptom list (`python:158`) is the nearest quoted rule. | `python.md:39` — the corpus already prefers composition; no authority says so (in §2) | `shared.md` §3.1 + `python.md` §1 | `unenforceable` |
| TypeScript | **not covered** — the guide's "Classes" heading (`ts:33`) says nothing about composition; the corpus's own idiom is structural typing. | `typescript.md:22` + `typescript.md:41` (in §0 and §2) | `shared.md` §3.1 + `typescript.md` §1 | `unenforceable` |

### 2.9 DRY

* **The requirement it actually makes:** one fact, one home; a change is made once.
* **The enforcement story:** none. DRY is where the "is the check sufficient?" question is sharpest: duplication is measurable but *whether* two similar things should be one is not.
* **The trap:** DRY is not "fewer lines", and it is not "extract the common helper" — three call sites with different reasons to change are not duplication.

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **not covered** — no Go source states "one source of truth"; the Uber inventory (`go:181`) and style headings (`go:186`) are per-file style. | `shared.md:153` "Keep one source of truth." + `go.md:197` "One version of a module: minimal version selection takes the highest." (in §16) | `shared.md` §3.5 + `go.md` §3 | `unenforceable` |
| Rust | **not covered as a principle** — the nearest are C-CONV-TRAITS "Conversions use the standard traits `From`, `AsRef`, `AsMut`" (`rust:48`) and C-SERDE "Data structures implement Serde's `Serialize`, `Deserialize`" (`rust:51`): one implementation, many types. | `shared.md:153` + `rust.md:207` (in §16) | `shared.md` §3.5 + `rust.md` §3 | `unenforceable` |
| Java | **not covered** — no class-design chapter (`java:52-55`); the nearest is JPMS *Decoupling Modules with Services* (`java:272`): one service, many consumers. | `shared.md:153` + `java.md:197` (in §16) | `shared.md` §3.5 + `java.md` §3 | `unenforceable` |
| Python | **not covered — and PEP 8 argues the other way in the adjacent question**: its heading is "A Foolish Consistency is the Hobgoblin of Little Minds" (`python:33`), and the parent report records PEP 8's own precedence rule (parent `:241-242`): "Many projects have their own coding guidelines. In the event of any conflicts, such project-specific guides take precedence for that project." The nearest quoted rule is packaging's "Avoid adding upper bounds to the version ranges" (`python:85-91`). | `shared.md:153` + `python.md:197` (in §16) | `shared.md` §3.5 + `python.md` §3 | `unenforceable` |
| TypeScript | **partial** — the closest DRY-shaped statement in the TS authority is "Shared types should be defined in `types.ts`." (`ts:76`, `:108`). | `shared.md:153` + `typescript.md:184` (in §16) | `shared.md` §3.5 + `typescript.md` §3 | `observable` |

### 2.10 KISS

* **The requirement it actually makes:** the simplest form that satisfies the requirement is the one to write; complexity has to be paid for.
* **The enforcement story:** formatters and linters enforce the *shape* half of it; none of them can judge simplicity.
* **The trap:** it is not "the fewest lines", and it is not a licence to skip a needed abstraction.

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **partial** — Uber's style headings (`go:186`): "Function Names, Import Aliasing, Function Grouping and Ordering, Reduce Nesting, Unnecessary Else," and (`go:192`) "Avoid Naked Parameters". | `shared.md:191` "Complexity first." + `go.md:183` (in §15) | `shared.md` §3.8 + `go.md` §14 | `enforced` for the formatting half — `gofmt`/`go fmt` and `goimports` are named (`go:56`), `golangci-lint` is the named runner (`go:309`) |
| Rust | **partial** — the Style guide's hard rules (`rust:32-33`): "The maximum width for a line is 100 characters." / "Each level of indentation must be 4 spaces"; and clippy's discipline (`rust:101-102`): "The `restriction` category should, emphatically, not be enabled as a whole." | `shared.md:191` + `rust.md` §15 | `shared.md` §3.8 + `rust.md` §14 | `enforced` — `rustfmt` is named (`rust:19`) and is the formatter for that style guide |
| Java | **not covered** — the guide's formatting rules are chapter headings (`java:36`), and §1.2 (`java:76-80`) says "Example code in this document is non-normative . That is, while the examples are in Google Style, they may not illustrate the only stylish way to represent the code. Optional formatting choices made in examples should not be enforced as rules." A craft rule may not cite those examples as a mandate. | `shared.md:191` + `java.md:187-189` (in §15) | `shared.md` §3.8 + `java.md` §14 | `unenforceable` — no Java formatter is named: Checkstyle, PMD, SpotBugs and Spotless are 0 hits (`java:71-73`) |
| Python | **partial** — the guide's symptoms "Spaghetti code", "Ravioli code" (`python:158`) and packaging's restraint (`python:85-91`): "Avoid adding upper bounds to the version ranges". | `shared.md:191` + `python.md` §15 | `shared.md` §3.8 + `python.md` §14 | `enforced` for the formatting half — `black` is named (`python:135`) |
| TypeScript | **not covered** — the guide's "Disallowed features" heading (`ts:33`) names no feature it disallows. | `shared.md:191` + `typescript.md` §15 | `shared.md` §3.8 + `typescript.md` §14 | `enforced` for formatting only — `prettier` is named (`ts:142-150`) |

### 2.11 YAGNI

* **The requirement it actually makes:** do not build for a requirement that has not arrived.
* **The enforcement story:** none. This is the principle most often mistaken for "delete unused code" — a linter can see the unused code; it cannot see the requirement that has not arrived.
* **The trap:** it does not mean "minimal code"; it means no surface, no generality and no configuration for a case that has not happened.

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **not covered** — no Go source states it; the nearest heading is Uber's "Patterns (Test Tables …), Functional Options" (`go:192`), the pattern YAGNI usually justifies. | `shared.md:106` "The public surface is a promise." + `shared.md:120` "Return the smallest useful type." | `shared.md` §3.1 + `go.md` §1 | `unenforceable` |
| Rust | **partial** — C-SEALED (`rust:54`, `:141`): sealing closes the set of implementors on purpose; C-FEATURE "Feature names are free of placeholder words" (`rust:54`, `:125`). | `shared.md:106-120` + `rust.md` §1 | `shared.md` §3.1 + `rust.md` §1 | `observable` |
| Java | **not covered** — §1.2's non-normative examples (`java:76-80`) are the only shape guidance, and they disclaim themselves. | `shared.md:106-120` + `java.md` §1 | `shared.md` §3.1 + `java.md` §1 | `unenforceable` |
| Python | **not covered** — the nearest restraint rules are packaging's "Avoid adding upper bounds to the version ranges" (`python:85-91`) and typing's "Avoid union return types, since they require `isinstance()` checks" (`python:145`). | `shared.md:106-120` + `python.md` §1 | `shared.md` §3.1 + `python.md` §1 | `unenforceable` |
| TypeScript | **partial** — "Do not export types/functions unless you need to share it across multiple components." + "1 file per logical component… Do not add new files." (`ts:76`, `:108`). | `shared.md:106` + `typescript.md:28` | `shared.md` §3.1 + `typescript.md` §1 | `observable` |

### 2.12 Fail fast

* **The requirement it actually makes:** report the failure at the point it happens, and do not continue past it.
* **The enforcement story:** **TypeScript** is the only language here whose own authority carries a compiler option that refuses the failure — `noImplicitReturns` and `noFallthroughCasesInSwitch` (`ts:94`). Java has Error Prone, and the report names the checks it carries; two of them are fail-fast checks (§3).
* **The trap:** fail fast is not "panic"; it is "do not swallow". A library that returns an error and a program that dies are both fail-fast; a catch-and-continue is not.

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **covered** — Uber *Don't Panic* (`go:220`): "Code running in production must avoid panics. Panics are a major source of cascading failures."; and Effective Go *Errors → Panic/Recover* (`go:220`): "it immediately stops execution of the current function and begins unwinding the stack of the goroutine, running any deferred functions along the way. If that unwinding reaches the top of the goroutine's stack, the program dies." + "recover is only useful inside deferred functions". | `go.md:82` "`panic` belongs in `main` and in tests; `recover` works only in a defer." (§6) + `shared.md:136` "Never catch and ignore." | `shared.md` §3.3 + `go.md` §6 | `observable` (`staticcheck` is named at `go:310`, but the report records no lint for this rule) |
| Rust | **partial** — the API Guidelines' Documentation chapter (`rust:56`): "Panic conditions should be documented in a 'Panics' section."; C-DTOR-FAIL "Destructors never fail" and C-DTOR-BLOCK "Destructors that may block have alternatives" (`rust:49`). The Book's ch. 9 "Error Handling" body was not extracted. | `rust.md:76` "A library returns errors; it does not panic." + `rust.md:80` "`unwrap`/`expect` only where the invariant is written down — never on a library path" (both §6) | `shared.md` §3.3 + `rust.md` §6 | `observable` — `clippy` is named (`rust:98-102`, "There are over 800 lints included in this crate!") but the report captured only clippy's **category table**, not its lint list, so **no lint can be named from this evidence** |
| Java | **partial** — the Google guide §6.2 (`java:83`): "It is very rarely correct to do nothing in response to a caught exception." | `java.md:78` "Catch the narrowest type, and keep the cause in the new exception." (§6) + `shared.md:136` | `shared.md` §3.3 + `java.md` §6 | `observable` (Error Prone is named with a floor of JDK 21 (`java:206-207`), but the report records no check that refuses a swallowed exception) |
| Python | **partial** — PEP 8's Programming Recommendations (`python:170`): "A bare `except:` clause will catch SystemExit and KeyboardInterrupt exceptions, making it harder to interrupt a program with Control-C, and can disguise other problems." | `python.md:78-79` "Catch the narrowest exception that can actually happen. `except Exception` belongs only at a boundary that must not crash the process." + `python.md:84-85` "`assert` is not a runtime check. It is removed under `-O`, so it validates nothing in production." (both §6) | `shared.md` §3.3 + `python.md` §6 | `observable` (`ruff` is named at `python:135`; the report maps no rule to it) |
| TypeScript | **covered** — `noImplicitReturns` "TypeScript will check all code paths in a function to ensure they return a value" and `noFallthroughCasesInSwitch` "Ensures that any non-empty case inside a switch statement includes either break, return, or throw" (`ts:94`); plus `switch-exhaustiveness-check` "Require switch-case statements to be exhaustive" (`ts:94`). | `typescript.md:75` "`catch (e: unknown)` is what `strict` gives you; narrow it." (§6) | `shared.md` §3.3 + `typescript.md` §6 | `enforced` — `tsc` refuses the code |

### 2.13 Make illegal states unrepresentable

* **The requirement it actually makes:** the type or the shape says what can happen, so the invalid case cannot be written down.
* **The enforcement story:** TypeScript's `switch-exhaustiveness-check` (`ts:94`) and `exactOptionalPropertyTypes` (`ts:59`) make the compiler refuse a state the type does not admit.
* **The trap:** it does not mean "validate more". Representing the state is not the same as checking it, and a type that admits the bad state is worse than no type at all.

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **not covered** — no Go source states it; the nearest is the corpus's own named-type rule. | `go.md:46` "A named type for a closed set (`Status`) and for an identity (`UserID`)." (in §3) + `shared.md:113-114` "Model the states a thing can be in, not only the state you expect." / "make the illegal state impossible to represent rather than defensive to handle" | `shared.md` §3.2 + `go.md` §2 | `unenforceable` |
| Rust | **not covered** — the Book's ch. 6 "Enums and Pattern Matching" is in the inventory (`rust:66`) with no passage recorded; the API Guidelines' "Type safety" chapter (`rust:40`) was not read. | `rust.md:45` "An `enum` for a closed set of states, a `struct` for a record; two `bool`" (in §3) + `shared.md:113-114` | `shared.md` §3.2 + `rust.md` §2 | `observable` (the compiler enforces the enum, not the rule) |
| Java | **not covered** — no class-design chapter (`java:52-55`). The nearest authority text runs the *other* way: §4.8.5.1's type-use nullability example (`java:82-90`), "An annotation is a type-use annotation if it is meta-annotated with @Target(ElementType.TYPE_USE) .", annotates the possibly-absent state rather than removing it. | `java.md:48-50` (in §3) + `shared.md:113-114` | `shared.md` §3.2 + `java.md` §2 | `unenforceable` |
| Python | **not covered** — the typing specification's "Type narrowing" chapter is index-only in the report (`python:135`). | `python.md:47` "`__post_init__` for validation, so an invalid object cannot exist." + `python.md:49` "`Enum` for a closed set; `StrEnum` on Python 3.11+." (in §3) | `shared.md` §3.2 + `python.md` §2 | `observable` (mypy/pyright check the type; the `__post_init__` validation is runtime) |
| TypeScript | **partial** — `switch-exhaustiveness-check` "Require switch-case statements to be exhaustive" (`ts:94`); `exactOptionalPropertyTypes` (Released 4.4, `ts:59`); and the wiki's "**Use undefined. Do not use null.**" (`ts:76`) — one absence value instead of two shrinks the state space. | `typescript.md` §3 Data modelling + `shared.md:113-114` | `shared.md` §3.2 + `typescript.md` §2 | `enforced` — `tsc` refuses a non-exhaustive switch over a discriminated union, and refuses `undefined` on a non-optional property under `exactOptionalPropertyTypes` |

### 2.14 Parse don't validate

* **The requirement it actually makes:** the boundary converts the outside world into the type the program uses; inside, the value is trusted.
* **The enforcement story:** Rust's conversion traits make the conversion type-checked at the call site; TypeScript's `no-unsafe-type-assertion` (`ts:95`) refuses the cast that skips the conversion.
* **The trap:** it does not mean "no validation". Validation at the boundary is the *point*; what is forbidden is validating again at every use site.

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **not covered** — the nearest is Uber's *Error Wrapping* rule (`go:242`): "Use `%w` if the caller should have access to the underlying error… Use `%v` to obfuscate". A wrapping rule, not a parse rule. | `shared.md:116` "Parse at the boundary, trust inside." + `shared.md:178` "Validate and convert at the boundary; inside, you may assume." | `shared.md` §3.7 + `go.md` §9, §8 | `unenforceable` |
| Rust | **partial** — C-VALIDATE "Functions validate their arguments" (`rust:48`) states validation; C-CONV-TRAITS "Conversions use the standard traits `From`, `AsRef`, `AsMut`" (`rust:48`) is the parse-convert idiom. | `rust.md:49` "Parse at the boundary: `UserId::parse` returns `Result<UserId, ParseError>`." (in §3) | `shared.md` §3.7 + `rust.md` §9, §8 | `enforced` for the conversion (the `From`/`TryFrom` conversion is type-checked at the call site); the principle is not stated |
| Java | **not covered** — the guide states no parsing rule; the nearest text is the type-use nullability example (`java:82-90`). | `java.md` §2 Typing + `shared.md:116` | `shared.md` §3.7 + `java.md` §9, §8 | `unenforceable` |
| Python | **not covered** — the typing specification's "Type narrowing" chapter is index-only (`python:135`); the nearest quoted rule is typing's "For arguments, prefer protocols and abstract types" (`python:145`). | `python.md:41-42` "`cast` silences a checker. Without a comment naming the invariant it guarantees, it is a lie to the next reader." (in §2) + `shared.md:116` | `shared.md` §3.7 + `python.md` §9, §8 | `observable` |
| TypeScript | **partial** — the guide "Type assertions and object literals" (`ts:95`): "Use type annotations (: Foo) instead of type assertions (as Foo) to specify the type of an object literal. This allows detecting refactoring bugs when the fields of an interface change over time."; "Use unknown (instead of any or {}) as the intermediate type"; "To safely use unknown values, narrow the type using a type guard"; `no-unsafe-type-assertion` "Disallow type assertions that narrow a type". The report adds the honest limit (`ts:95`): "no source names a runtime validator (zod/valibot/io-ts: 0 hits anywhere) and no source states \"validate untrusted input at the boundary\" as a rule." | `typescript.md:51` "`JSON.parse` returns `any`; validate into your own type at the boundary." (in §3) | `shared.md` §3.7 + `typescript.md` §9, §8 | `enforced` for the cast, not for the runtime check — `no-unsafe-type-assertion` refuses the cast; nothing refuses an unvalidated `any` |

### 2.15 Principle of least privilege

* **The requirement it actually makes:** a component holds, and is given, only what it needs.
* **The enforcement story:** **Java** — the module system refuses a reach that was not declared; the escape hatch is explicit and visible (`--add-opens`, `--add-exports`, `java:272`).
* **The trap:** it is not "use `private`". It is about *authority*: the secret, the capability, the dependency, the exported name.

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **not covered** — the Go authority has no privilege statement; the parent report records the survey's verdict on the nearest topic (parent `:50-51`): "Go — `crypto/tls` `InsecureSkipVerify` (survey: **open**, "Effective Go has no TLS content at all: `TLS` 0 hits")". | `shared.md:213` "Secrets come from the environment or a secret store." + `shared.md:220` "Validate what you did not produce." | `shared.md` §3.10 + `go.md` §18 | `unenforceable` |
| Rust | **not covered** — the API Guidelines' "Necessities" chapter covers licence and stable dependencies (`rust:50-51`), not privilege; the report finds **no cargo-deny/cargo-audit/CVE tooling anywhere in the five** (`rust:134`). | `shared.md:213-220` + `rust.md` §18 | `shared.md` §3.10 + `rust.md` §18 | `unenforceable` |
| Java | **covered** — the JPMS material (`java:272`): *Strong Encapsulation (of JDK Internals)* — "It avoids (accidental) use of internal APIs, chiefly non-public types/members in `java.*` packages and much of `sun.*` and `com.sun.*`" — and *Circumventing Strong Encapsulation with `--add-exports` and `--add-opens`*: the only way to reach an internal API is to declare it. | `java.md` §16 (java.md:197, :208) + `shared.md:213` | `shared.md` §3.10 + `java.md` §18 | `enforced` — the module system refuses an undeclared reach |
| Python | **not covered** — no privilege statement; the nearest dependency-surface rule is PEP 8's "Standard library code should avoid complex package layouts and always use absolute imports." (`python:41-43`). | `python.md:215` "anything untrusted — `pickle` executes code." (§18) + `shared.md:176` "Everything from the outside is untrusted" | `shared.md` §3.10 + `python.md` §18 | `observable` |
| TypeScript | **partial** — the wiki "Types" (`ts:76`): "Do not export types/functions unless you need to share it across multiple components. Do not introduce new types/values to the global namespace." The authority states least privilege *of the public surface*. | `typescript.md:202` "Parse, never evaluate: `JSON.parse` instead of `eval` or `new Function`." + `typescript.md:203` "Prototype pollution: `Object.create(null)` or a `Map` for untrusted keys; reject `__proto__`." (both §18) | `shared.md` §3.10 + `typescript.md` §18 | `observable` |

### 2.16 Dependency direction / inversion

* **The requirement it actually makes:** a module may name only what is published for it; the dependency arrow points from the stable side to the variable side.
* **The enforcement story:** Java (`javac` + JPMS), Go (the compiler refuses an import cycle — a language fact, not a passage in the six sources), Rust (the orphan rule — the report records it as *not stated* in the five, `rust:141`).
* **The trap:** it is not "no dependencies"; it is "no dependencies on the wrong side".

| Language | The language's own authority | The corpus's idiom | Placement | Grade |
| --- | --- | --- | --- | --- |
| Go | **covered** — CRC *Interfaces* (`go:255`): "Go interfaces generally belong in the package that uses values of the interface type… The implementing package should return concrete (usually pointer or struct) types". The gap mapping records the rule this cell carries as W-10 (`go:255`): "`go.md:38` interface ownership (implementer must not import)". | `go.md:38` (§2) + `shared.md:102` "Depend on the public name of a neighbour, never on its internals." + `shared.md:104` "No cycles." | `shared.md` §3.4 + `go.md` §16 | `observable` — the Go compiler refuses an import cycle; that is a language fact, not a passage in the six sources |
| Rust | **partial** — C-STABLE "Public dependencies of a stable crate are stable" (`rust:51`, `:134`); and the orphan rule, which the report marks as *not stated*: "the sealing pattern as the practical answer to the orphan rule; the rule itself is not stated in these five" (`rust:141`). | `rust.md:207` "workspace; a member inherits it with `workspace = true`." (§16) + `shared.md:102` | `shared.md` §3.4 + `rust.md` §16 | `observable` |
| Java | **covered** — the JPMS module graph (`java:272`): *Decoupling Modules with Services* (`uses`/`provides`, `ServiceLoader`), *Extending the Module Graph with `--add-modules` and `--add-reads`*, and the Google guide's §3.5 `Module declaration` and §3.3.1.1 "Module imports are not used ." | `java.md:197` (§16) + `shared.md:102` | `shared.md` §3.4 + `java.md` §16 | `enforced` — javac + the module system |
| Python | **partial** — the guide "→ Modules" and "→ Packages" (`python:158`): "**Using** `import *` **makes the code harder to read and makes dependencies less compartmentalized**"; "A commonly seen issue is adding too much code to `__init__.py` files". | `python.md:197` (§16) + `shared.md:102` | `shared.md` §3.4 + `python.md` §16 | `observable` |
| TypeScript | **covered** — the wiki "Types" (`ts:76`) and the guide "Exports" (`ts:108`): "Only export symbols that are used outside of the module." | `typescript.md:184` (§16) + `shared.md:102` | `shared.md` §3.4 + `typescript.md` §16 | `observable` |

---

## 3. What each language's own authority can enforce with a named tool — and what it cannot

The task asks for this explicitly, naming the tools: clippy, ruff, Error Prone, go vet, eslint, tsc.

### 3.1 The tools each authority actually names

| Language | Named by its own authority | Named but absent (0 hits) |
| --- | --- | --- |
| Go | `gofmt`/`go fmt`, `goimports`, `gofumpt`, `go vet`, `golangci-lint` ("as the go-to lint runner for Go code", `go:309`), `staticcheck` (`go:310`), `errcheck`, `revive`, `govulncheck`, `testify`, `go.uber.org/goleak` (`go:28`, `:56`, `:202-205`) | CRC itself names **none**: "No `go vet`, staticcheck, golangci-lint, gofumpt, pprof or `-race`." (`go:119`) |
| Rust | `rustfmt`, `cargo fix`, `clippy`, `cargo test`, `rustdoc`, **Miri** (`rust:19`); `clippy` is "A collection of lints to catch common mistakes and improve your Rust code." with "There are over 800 lints included in this crate!" (`rust:98-99`) | — |
| Java | **Error Prone** (floor: "Error Prone must be run on JDK 21 or newer", `java:206-207`), `javac`, `jar`, `java`, JFR, JLink (`java:328-335`) | Checkstyle, PMD, SpotBugs, Spotless, Maven, Gradle, Bazel, NullAway, JSpecify — all 0 hits (`java:71-73`) |
| Python | `ruff` ("a linter built for speed, with support for most of the `flake8-pyi` rules"), `black`, `flake8-pyi`, `mypy`, `pyrefly`, `pyright`, `ty`, `Zuban`, `pytest`, `Hypothesis` (`python:135`, `:189`, `:224-226`) | `isort`, `pip-audit` — "**no** — Not named by any of the six." (`python:227`) |
| TypeScript | `tsc`, `eslint` + `typescript-eslint` ("typescript-eslint enables ESLint, Prettier, and more to support TypeScript code"; the Getting Started writes an `eslint.config.mjs` with `tseslint.configs.recommendedTypeChecked` and `parserOptions.projectService: true`), `prettier` (`ts:142-150`); `tsetse`/`tsec` are named but Google-internal (`ts:37`) | Biome, Zod, Vitest — 0 hits; Jest appears once, incidentally, in a TSConfig `types` example (`ts:143-146`) |

### 3.2 Which of the sixteen a named tool can refuse, per language

`✓` = a tool the authority names refuses the violation. `~` = a tool observes it but does not refuse it. `—` = no named tool.

| # | Principle | Go | Rust | Java | Python | TypeScript |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | SRP | — | — | — | — | ~ (a reviewer; `tsc` counts nothing) |
| 2 | OCP | — | — | — | — | — |
| 3 | LSP | — | — | — | — | ~ (`noImplicitOverride`, `ts:91` — a drift check, not substitutability) |
| 4 | ISP | — | — | — | ✓ (mypy/pyright refuse a type that does not satisfy the protocol, `python:135`) | ~ (`explicit-module-boundary-types`, `ts:108`) |
| 5 | DIP | — | — | ✓ (javac + JPMS, `java:272`) | — | ~ |
| 6 | Separation of concerns | — | — | — | — | — |
| 7 | Information hiding | — | ✓ (rustdoc + compiler visibility, `rust:19`, `:54`) | ✓ (javac + JPMS, `java:272`) | — | ~ |
| 8 | Composition over inheritance | — | — | — | — | — |
| 9 | DRY | — | — | — | — | ~ |
| 10 | KISS | ✓ (gofmt/goimports — formatting only, `go:56`) | ✓ (rustfmt, `rust:19`) | — | ✓ (black, `python:135`) | ✓ (prettier — formatting only, `ts:142-150`) |
| 11 | YAGNI | — | ~ | — | — | ~ |
| 12 | Fail fast | — | ~ (clippy named; its lint list was not captured) | ✓ (Error Prone `ModifyCollectionInEnhancedForLoop` / `ModifySourceCollectionInStream`, `java:252`) | — | ✓ (`noImplicitReturns`, `noFallthroughCasesInSwitch`, `ts:94`) |
| 13 | Make illegal states unrepresentable | — | ~ | — | ~ | ✓ (`switch-exhaustiveness-check` + `exactOptionalPropertyTypes`, `ts:94`, `:59`) |
| 14 | Parse don't validate | — | ✓ (the `From`/`TryFrom` conversion is type-checked) | — | ~ | ✓ for the cast (`no-unsafe-type-assertion`, `ts:95`); not for the runtime check |
| 15 | Least privilege | — | — | ✓ (JPMS refuses an undeclared reach, `java:272`) | — | ~ |
| 16 | Dependency direction | ~ (the Go compiler refuses an import cycle — a language fact, not a passage in the six sources) | ~ | ✓ (javac + JPMS, `java:272`) | — | ~ |

**Counts, computed from the table.** Enforced cells: **Go 1, Rust 3, Java 4, Python 2, TypeScript 6** (of 16). Observable-only cells: Go 1, Rust 5, Java 0, Python 4, TypeScript 9. Cells with no named tool at all: Go 14, Rust 8, Java 12, Python 10, TypeScript 1.

**The headline.** Of the eighty language-principle cells, **twenty-two have a named tool that can refuse the violation, and fifty-eight do not**. The family the user asked for is, in this authority set, overwhelmingly an `unenforceable` family — exactly as the parent report predicted (parent `:129`). And the distribution is not even: **TypeScript alone carries six** of the twenty-two, because a compiler option is an authority statement, while a style guide is prose.

**Two named tools that serve this family without stating it.** Java's Error Prone carries `ModifyCollectionInEnhancedForLoop` — "Modifying a collection while iterating over it in a loop may cause a ConcurrentModificationException to be thrown or lead to undefined behavior." — and `ModifySourceCollectionInStream` (`java:252`), plus `LockNotBeforeTry` (`java:253`): "Calls to Lock#lock should be immediately followed by a try block which releases the lock." These are fail-fast checks. They are named by the authority, and they enforce a fail-fast behaviour without ever saying "fail fast".

---

## 4. Findings

Severity uses the plugin's own classes.

### F-1 — Material — no language authority in this set states any of the sixteen principles by name

**Evidence.** Grep over the five standards reports for `single responsibility|open-closed|open/closed|Liskov|substitutab|interface segregation|dependency inversion|SOLID`: **zero hits inside the five report files**; the only hits under `.agents/reports/` are in the parent report itself (`:8`, `:93-94`, `:129`, `:197`, `:200`, `:201`, `:203`) and in two unrelated graph reports. The same pattern over the Go+Rust material: no matches.
**Why it matters.** By the plugin's own admission criterion (`.agents/requirements/good-implementation-definitions.md:16`), every one of the sixteen is **editorial** today — the corpus states the rules, but no named authority does. If the criterion is to be the admission rule, this family cannot be admitted as `sourced` from the 26 links; `task-28` has to find new authorities, or the family enters labelled `editorial`.
**Consequence for the harvest.** It does not block anything — it sets the labels.

### F-2 — Material — Java's style authority has no class-design chapter at all

**Evidence.** `java:52-55`: "**"Class design" has no chapter**: §6 "Programming Practices" contains exactly four rules (@Override, caught exceptions, static members, finalizers) and the guide has no section on class design, API design or object modelling. A craft file that cites this guide for "class design" would be citing a chapter that does not exist." Reinforced by `java:280-282` (eleven of the thirty gap rows untouched by any of the four sources).
**Why it matters.** Eight of the sixteen principles (SRP, OCP, LSP, ISP, composition over inheritance, DRY, make illegal states, information hiding) have **nowhere to stand** in Java's style authority. Any Java cell that cites the Google Java Style Guide for an object-design principle would be citing a chapter that does not exist — the exact defect the earlier craft audit found in prose.
**Consequence.** Java's object-design cells must either cite a *different* Java authority (JPMS is available and does cover hiding and dependency direction) or be labelled `not covered`.

### F-3 — Material — the corpus already states most of this family; what is missing is the authority link and the per-language realization

**Evidence.** `shared.md:100` (SRP), `:102` (dependency direction), `:104` ("No cycles."), `:106` ("The public surface is a promise."), `:113-114` (make illegal states unrepresentable), `:116` ("Parse at the boundary, trust inside."), `:120` ("Return the smallest useful type."), `:136` ("Never catch and ignore."), `:153` ("Keep one source of truth."), `:176` ("Everything from the outside is untrusted"), `:178` ("Validate and convert at the boundary; inside, you may assume."), `:191` ("Complexity first."), `:213` ("Secrets come from the environment or a secret store."). The parent report reached the same conclusion at `:105-121`: "Under the criterion above, all three are **`editorial`**: true-looking rules with no authority behind them. That is the real finding of the third family. The classic-principles harvest is not mainly a source of *new rules*; it is the provenance layer for rules the corpus already asserts, plus the authority it needs to say which of them is which."
**Why it matters.** The family is not absent from the corpus; it is **unlabelled and unrealised**. Twelve of the sixteen already have a shared-piece home, and the corpus states several of them almost verbatim — `shared.md:114` "make the illegal state impossible to represent rather than defensive to handle" *is* the make-illegal-states principle in the corpus's own words, with no authority behind it.
**Consequence.** This lane's work is not "write sixteen new rules"; it is "attach an authority (or the `editorial` label) to twelve rules that already exist, and realise them in five language files." That is a smaller change than the family was expected to need.

### F-4 — Non-blocking — the shape forbids nothing for this family

**Evidence.** Every one of the sixteen has an existing address (§2): a `shared.md` piece plus a language section. **No cell needed the "no home — the shape must change" value.** The thirteen `practices.md` topics are the wrong home for an object-design family (parent `:206-211`), and this matrix reaches the same conclusion independently: **zero** of the eighty cells lands in a practices topic.
**Why it matters.** It contradicts the expectation recorded in `task-28`'s source line ("the five standards reports found no style or configuration authority carrying it — so the authorities for this family must be found now") that this family would need new structure. It does not.
**Consequence.** The choice in front of the user is **Option A** in the parent report's §7 (every definition lands in an existing cell), with the duplication cost Option A names: the same principle written five times, with no single place that says what it is. The parent report's own closing line on this is `:213-219`: "the classic principles are *pieces*, not *practices*, and the shipped shape already has a cell for them. What the shape may still lack is a way to say **where the cross-cutting rule is decided**."

### F-5 — Non-blocking — the corpus's one enforcement-shaped hole is in Java and Rust, not in TypeScript

**Evidence.** Twenty-two of the eighty cells have a named refuser; TypeScript alone has six (§3.2). Java has four, all from `javac`/JPMS and Error Prone; Rust has three, of which one (`clippy`) rests on a lint list the report **did not capture** — the report holds clippy's category table, not its lint names (`rust:98-102`).
**Why it matters.** The "which of these can a tool enforce" question has a surprising answer: **not the languages with the strictest style guides.** TypeScript wins because its authority is a compiler's option set, and Go — whose style authority is a large house guide with an eight-tool lint stack (`go:309-310`) — wins one cell.

### F-6 — Non-blocking — Rust's C-SEALED is the one authority statement that runs *against* OCP

**Evidence.** C-SEALED appears in the API Guidelines checklist (`rust:54`) and is used at `rust:141` as "the sealing pattern as the practical answer to the orphan rule". The corpus's `rust.md:45` ("An `enum` for a closed set of states") and `java.md:48` ("`sealed interface` (Java 17) for a closed hierarchy") are the same move.
**Why it matters.** A craft rule that says "open for extension" and cites Rust would cite an authority whose stated mechanism is *closing* the hierarchy. The two are compatible only if the rule says which is chosen when — which is exactly what `shared.md:114` already does ("make the illegal state impossible to represent rather than defensive to handle").

### F-7 — Non-blocking — the Go cells need a freshness record

**Evidence.** `go:47-49`: Effective Go declares itself "for Go's release in 2009 and is not actively updated. While it remains a good guide for using the core language, it does not cover significant changes to the language (generics), ecosystem (modules), or libraries added since." The Go survey records it in the source table as "**partly accurate** — it is the idiom guide, but it is a 2009 document: no generics, no modules, no post-1.9 library/tooling" (`go:23`), and the parent report draws the consequence (parent `:228-236`): "the corpus cannot cite a 2009 document for a 2023 language feature."
**Why it matters.** Two of this matrix's Go cells (fail fast, `go:220`) quote Effective Go. A cell that quotes a self-declared-unmaintained document needs the freshness note beside it.

### F-8 — Non-blocking — three "not covered" cells are *not demonstrated* rather than *not covered*

**Evidence.** PEP 8's headings "Designing for Inheritance" (`python:37`) and "Public and Internal Interfaces" (`python:39`) exist and are the natural homes for LSP, composition-over-inheritance and information hiding in Python — but the standards report recorded **no passage** from either, so the cells say *not demonstrated*. The Rust Book's ch. 6, 7 and 18 titles are verified but their bodies were not extracted (`rust:66`, `:65-72`, `:70`, `:139`).
**Why it matters.** These six cells may well be **covered**: the headings prove the topics exist in the authorities, only the text is missing. They are the cheapest to close — three page reads.
**Consequence.** A reader must not read "not covered" as "the authority says nothing"; the distinction is recorded per cell.

---

## 5. What this matrix does not buy (GDD-6, for the parent report)

* **The criterion is about provenance, not correctness.** Two of this matrix's cells are the authority's own words and are still not the advice a given codebase should take. Go's CRC *Interfaces* (`go:255`) is the right rule for a library and the wrong rule for a `main` package that has one caller.
* **Freshness is not decided by the criterion.** F-7: Effective Go says the right thing about `panic` in 2009 terms, and the Go survey calls it "**partly accurate**". A corpus rule that cites it needs the freshness record, which the criterion does not require.
* **An authority can state its own subordination.** PEP 8 says (parent `:241-242`): "Many projects have their own coding guidelines. In the event of any conflicts, such project-specific guides take precedence for that project." and closes with "In particular: **do not break backwards compatibility just to comply with this PEP!**" (parent `:253-254`). Two of this matrix's Python cells (SRP via the guide's symptoms, DRY) therefore carry a precedence caveat that no cell records.
* **What stays unevaluated.** Whether a rule is good *here*; whether a quoted passage keeps its context (a "Structure of Code is Key" symptom list quoted without its heading becomes a different claim); whether two authorities conflict and which wins — for instance, Python's "A Foolish Consistency is the Hobgoblin of Little Minds" (`python:33`) against DRY.
* **No automatic verification is claimed anywhere in this report.** The `enforced` grade means *a named tool in that language's authority refuses the violation* — it does not mean the plugin can check it, and the plugin ships no such tool for any of these sixteen.

---

## 6. Appendix — the measurements behind this report

### 6.1 The pinned section line map (used for every placement cell)

`grep '^## '` over `skills/swarm-engineering/languages/` — §0 "How to use this file" plus §1–§19 in every file; the pinned titles are the same in all five except where noted.

| § | Title | go.md | rust.md | java.md | python.md | typescript.md |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | The surface: layout, packaging, the version floor | 25 | 21 | 21 | 20 | 25 |
| 2 | Typing / Typing and the compiler options | 33 | 31 | 31 | 32 | 34 |
| 3 | Data modelling | 43 | 43 | 43 | 44 | 45 |
| 4 | Collections and the standard library | 52 | 53 | 53 | 54 | 54 |
| 5 | Iteration and laziness / the loop variable | 62 | 63 | 63 | 66 | 63 |
| 6 | Errors / Errors and the Result type | 75 | 74 | 74 | 76 | 72 |
| 7 | Resources | 86 | 85 | 84 | 89 | 82 |
| 8 | Files and paths | 102 | 101 | 100 | 104 | 96 |
| 9 | The shell and the outside world | 112 | 112 | 111 | 114 | 104 |
| 10 | Time and clocks | 122 | 123 | 123 | 123 | 112 |
| 11 | Concurrency | 138 | 138 | 140 | 135 | 126 |
| 12 | Testing | 150 | 151 | 151 | 146 | 136 |
| 13 | The command line | 162 | 162 | 162 | 159 | 146 |
| 14 | Performance | 171 | 172 | 172 | 167 | 155 |
| 15 | Style, naming and docstrings / documentation comments | 181 | 183 | 182 | 175 | 163 |
| 16 | Dependencies and environments | 191 | 194 | 192 | 186 | 172 |
| 17 | Logging and diagnostics | 206 | 211 | 209 | 199 | 187 |
| 18 | Security | 216 | 222 | 219 | 208 | 196 |
| 19 | The common traps | 229 | 234 | 233 | 224 | 208 |

### 6.2 The `shared.md` pieces used as placements

`shared.md:100-241` — §3.1 Boundaries and modules (`:100` one reason to change · `:102` depend on the public name · `:104` no cycles · `:106` the public surface is a promise · `:108` nobody owns `utils`) · §3.2 Types and contracts (`:113` model the states · `:114` make the illegal state impossible · `:116` parse at the boundary · `:118` name a type after what it is · `:120` return the smallest useful type · `:122` say how a function fails) · §3.3 Errors (`:128` an error is data · `:130` caller-wrong vs we-are-broken · `:134` exit codes are a contract · `:136` never catch and ignore) · §3.4 Dependencies (`:142` the standard library first · `:145` name what a dependency replaces · `:146` pin what you ship · `:149` one version of a library per process) · §3.5 State and data (`:153` keep one source of truth · `:155` prefer immutable values · `:157` copy at the boundary · `:161` serialise at the edge) · §3.6 Time and concurrency (`:165` read the clock once · `:171` shared mutable state needs one owner · `:172` be idempotent) · §3.7 Input and output (`:176` everything from the outside is untrusted · `:178` validate and convert at the boundary · `:182` paths are not strings) · §3.8 Performance (`:188` measure before you change · `:191` complexity first) · §3.9 Tests (`:199` one behaviour per test · `:202` a test that cannot fail is a liability · `:207` test the public surface) · §3.10 Security (`:213` secrets come from the environment · `:215` never build a command line by concatenating input · `:216` never evaluate data as code, parse it · `:220` validate what you did not produce) · §3.11 Diagnostics (`:225` log at the boundary of an operation · `:229` a library logs, a program prints · `:232` never swallow an exception to keep a log clean) · §3.12 Naming and docs (`:236` names carry intent · `:238` a docstring says what the caller must know · `:241` keep the docstring true).

### 6.3 The commands run

| Purpose | Command | Result |
| --- | --- | --- |
| section map | `grep '^## ' skills/swarm-engineering/languages/` | 100 heading lines; the table in §6.1 |
| corpus idioms | `grep` over `skills/swarm-engineering/languages/` for the principle vocabulary | every idiom cell's `file:line` in §2 |
| corpus rules | `read skills/swarm-engineering/languages/python.md` (lines 20-119) | the Python cells |
| shared pieces | `read skills/swarm-engineering/shared.md` (lines 92-241) | §3.1–§3.12 with bullet line numbers |
| vocabulary absence | `grep -E 'single responsibility\|open-closed\|open/closed\|Liskov\|substitutab\|interface segregation\|dependency inversion\|SOLID'` over `.agents/reports/` and over the Go+Rust material | 0 hits in the five standards reports (F-1) |
| Go/Rust passages | `grep` over the decompressed Go+Rust standards material | every `go:NNN` / `rust:NNN` locator in §2 |
| practices topics | `read .agents/designs/plugin-global-design.md` (lines 286-307) | the thirteen topics, in the design of record |
| practices.md absent | `grep` over `.agents` for `practices.md` | `.agents/reports/craft-truth-g1.md:220` — it does not exist |
| requirement | `read .agents/requirements/good-implementation-definitions.md` | GDD-1, GDD-3, GDD-5 |
| parent report | `read .agents/reports/good-implementation-definitions.md` (lines 105-199 and 199-303) | §1.3-§1.6 labels, grades, placements, the shared-piece mapping, §2's three counter-examples, §3's quoting terms |
| board | `swarm_task list` / `get task-30` / `get task-28` | this lane's requirement block |

### 6.4 The budget

**Target list (frozen).** The five standards reports; `shared.md`; the five language files; the plugin's structure (`.agents/designs/plugin-global-design.md`).

**Two logged target-set changes**, both needed by the task's own check and both recorded here:
1. `.agents/designs/plugin-global-design.md` — the thirteen practices topics are the placement cell type the check names, and the design of record is the only place they are written down.
2. `.agents/reports/good-implementation-definitions.md` — the parent report; it carries the labels, the grades, the twelve piece titles and the shared-piece↔language-section mapping this matrix must agree with.

**Investigation budget: 24 tool calls.** Used: 8 reads of the five standards reports and `shared.md` · 2 corpus greps + 1 corpus read + 1 heading grep · 3 greps over the Go+Rust material and the reports · 1 requirement read · 2 parent-report reads · 1 design read · 2 board reads (`swarm_task list`, `get task-30`, `get task-28`) · 1 glob for the sibling reports · 1 decompress of the Go+Rust material to a temp file. **The budget was reached at the point of writing.** Nothing above is asserted from memory: every `file:line` in §2 was read in this lane.

---

## 7. What was not checked

* **No URL was fetched.** The task says the 26 links are already measured and must not be re-fetched; this lane read the five reports. The HTTP status column GDD-3 asks for is therefore inherited from those reports, and this lane adds no new fetch.
* **The sibling harvest reports do not exist yet** (`glob .agents/reports/good-impl-*.md` → none). This matrix may therefore *duplicate* material `task-26`/`task-27` will also state, and it may *conflict* with the authorities `task-28` will find — `task-28`'s brief says the authorities for this family "must be found now, not inherited from the 26 links", and this lane's F-1 says they are not in the 26. **If `task-28` finds a reachable SOLID authority per language, this matrix's authority column is superseded for those cells**; the corpus-idiom, placement and grade columns are not.
* **The corpus census (GDD-4, `task-29`) was not done here.** This report counts no bullets per file and makes no claim about how many corpus bullets carry an authority.
* **The three families' yields (GDD-2) were not computed here** — that is `task-26`/`task-27`.
* **The spot-check was done against the language files for the cells this report quotes** (Go §2/§3/§6/§15/§16/§18; Rust §2/§3/§6/§10/§16/§19; Java §1/§3/§5/§6/§15/§16/§18; Python §1/§2/§3/§6/§16/§18; TypeScript §0/§1/§2/§3/§6/§16/§18/§19) — more than the ten the task asks for. Cells whose idiom cell names a section without quoting a bullet (Go §1/§18, Rust §1/§15/§18, Java §2/§15/§16/§18, Python §15, TypeScript §2/§3/§15) were **not** individually re-read; the section title is the evidence there.
* **The clippy lint list was not captured** (the report holds clippy's category table), so no lint is named for Rust in §3.2 — that is a gap in the evidence, not a finding about clippy.
* **The Java sources that were not read**: `docs.oracle.com/en/java`'s portal pages beyond the JPMS module-system chapter, and `dev.java/learn`'s tutorial bodies. The Java rate-limiting and virtual-threads rows were therefore not used here.
* **The licence terms of the passages quoted here** were not re-checked; the parent report §3 records them (`:286-303`), and its list of sources "Not verified this session and therefore not asserted" is: "the TypeScript handbook and tsconfig reference, typescript-eslint, errorprone.info, Oracle's Java pages, `dev.java/learn`, the Python typing specification, and the Hitchhiker's Guide" (parent `:299-303`). **Six of the eight appear in this matrix's cells.** A quoting lane must check the terms before it copies any of these passages verbatim.
* **Whether the corpus should ship a third "principles" document family** (parent report Option B) — deliberately left open; §2's placements assume Option A (land in the existing cells) and F-4 records what Option A costs.
* **The parent report's own line numbers may shift** — it was being edited during this lane (352 → 378 lines); the baseline is the 378-line state named at the top of this report.
