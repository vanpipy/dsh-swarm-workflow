# Where "a good implementation" is defined — the criterion, and the harvest

## The short version

*What was asked*: a criterion for what counts as "a good implementation" in the
plugin's craft, plus a harvest of definitions and examples from three families —
code style, feature usage, and the classic development principles — with no
craft file edited until a choice is made.

*What the criterion is*: **a named authority states it.** The authority, the
passage, the family, the checkability grade and the placement cell are recorded
with the definition. A definition with no authority is admitted only as
`editorial`, and is labelled as such. Checkability is **reported beside** the
definition, never the filter — because "is the check sufficient?" has no answer
that can be derived from the artifact (§1).

*What the harvest found*: **169 definitions** across the three families, and a
corpus that is thinner than it looks.

| Family | Harvested | What the corpus already carries | What it does not carry |
| --- | --- | --- | --- |
| Classic principles | 16 | 8 — and **all eight as `editorial`**, with no authority behind them | 8, two of which have nowhere to stand at all |
| Code style | 59 | 10 in full, 12 partly | 37 — the corpus states **no numeric style of any kind** |
| Feature usage | 94 | 8 in full, 32 partly | 54, and **60 of the 94 name no tool**, so a reader judges them |

*What the criterion does not buy*: three sourced counter-examples — Effective Go
is a self-declared-unmaintained 2009 document; PEP 8 states the limits of its
own authority; the Rust Book's floor is wrong for a crate that declares
`rust-version = "1.56"` (§2).

*The choice left open*: four shapes, A to D (§7), with the harvest's evidence
attached to each. And one measured finding that cuts across all of them: the
corpus already states most of what the principles family would add — so that
family's job is **provenance, not new ideas**.

## 0. What this report is

The request (m05175): the criterion "can it be checked" drags in "is the check
sufficient", which is very hard to evaluate; so go back to the **code itself** and
harvest definitions and examples from three authorities — **code style**, **feature
usage**, and **classic software-development principles** (SOLID and neighbours).
The previously recommended guideline links should yield many good definitions or
examples. Do the thorough investigation first; no craft file is edited until a
choice is made.

This report is the investigation. It has four parts:

| § | What it settles |
| --- | --- |
| 1 | The admission criterion, stated so that it does not depend on an unevaluable question |
| 2 | What the criterion does **not** buy, with three sourced counter-examples |
| 3 | What we may quote, and under which terms |
| 4–6 | The harvested inventory: the three families, the corpus as it stands, the per-language realization |

The requirement of record for this work is
`.agents/requirements/good-implementation-definitions.md`; the six requirement
blocks there are cited as **GDD-1 … GDD-6**.

---

## 1. The criterion

### 1.1 Why "can it be checked" cannot be the filter

The user's objection is the whole argument, and it is right: a filter whose
question is "is this check sufficient?" has no answer that can be derived from
the artifact. "Sufficient" is relative to a codebase, a reviewer and a toolchain,
none of which the filter can see. A filter that cannot fail is not a filter.

The evidence in hand shows the cost of that filter concretely. The five
standards surveys (`.agents/reports/standards-sources-{python,rust,typescript,go,java}.md`)
measured which authority supports which rule in the corpus's own gap rows, and
found that the style/config authorities close only **3** (python), **3** (rust),
**6** (typescript), **15** (go) and **6 of 23 topics** (java) of them. The rows
they leave open are not trivia; they are rules such as:

* Go — `context.WithCancel`/`WithTimeout` without `defer cancel()` leaks (the Go
  Code Review Comments carry the *signature* rule, "Most functions that use a
  Context should accept it as their first parameter"; the *leak* rule is
  nowhere in the six Go sources, and the survey marks it **open**).
* Go — `maps.Keys` returns `iter.Seq[K]` from Go 1.23 (survey: **open**,
  "Nothing. Measured 0 hits for `maps.Keys` … in both captured texts").
* Go — `crypto/tls` `InsecureSkipVerify` (survey: **open**, "Effective Go has no
  TLS content at all: `TLS` 0 hits").
* Go — integer overflow and `int` width (survey: **open**).
* Python — a bare `except:` clause, a wildcard import, `type(obj) is type(1)`.

Every one of those is a rule a good implementation needs, and **every one of them
is unenforceable in the mechanical sense**: no linter decides whether
`context.WithCancel` was cancelled, no tool decides whether `maps.Keys` was
ordered, and "prefer `isinstance`" is a judgement call at the boundary. Under a
checkability filter they would all be dropped. Under the criterion below they are
admitted, because *a specific authority states them* — the Go Code Review
Comments, the Go language specification, PEP 8.

So checkability is not a filter; it is **information about a definition**, and it
is reported beside the definition instead of gating it.

### 1.2 The admission rule

> **A definition enters the corpus when a named authority states it. The
> authority, the passage, the family, the checkability grade and the placement
> cell are recorded with it. A definition with no authority is admitted only as
> `editorial`, and is labelled as such.**

An *authority* is one of:

1. **The language's own specification or official reference** — the Python
   language reference and typing spec, the JLS, the Go specification and memory
   model, the TypeScript handbook and the tc39 proposals, the Rust reference and
   the Rust Book.
2. **The community's maintained style guide for that language** — PEP 8 and PEP
   257, Effective Go and the Go Code Review Comments, the Google Java/Go/
   TypeScript guides, Uber's Go guide, the Rust style guide (rustfmt's reference)
   and the Rust API Guidelines.
3. **The classic-principles family — but only through an authority that can be
   reached and cited.** A principle may not enter from memory. When only a
   restatement is reachable, the row records the restatement *as* the source and
   marks the primary authority as unreached; that is a finding, not a licence to
   fill in from memory.
4. **The plugin's own judgement** — recorded as `editorial`, never presented as
   an authority, and counted separately from the sourced rows.

Family 3 is not optional decoration, and it is not empty either — and the
distinction matters.

**The vocabulary is absent.** A grep of the whole shipped craft directory
(`skills/swarm-engineering`, nine craft files) for `SOLID`, "single
responsibility", "open/closed", "dependency inversion", "substitutab*", "depend on
abstractions", "interface segregation" and "composition over inheritance"
returns **zero** matches. The five standards surveys measured the same gap from
the other side: **no** language authority carries the classic-principles family
either, so the corpus has no source to cite for it.

**The substance is present, unsourced.** The ideas are already in the corpus as
the reviewer's own judgement:

* `skills/swarm-engineering/shared.md:102` — "Depend on the public name of a
  neighbour, never on its internals." That is the dependency-direction
  principle, in the corpus's own words, sitting in §3.1 *Boundaries and
  modules*.
* `skills/swarm-engineering/shared.md:207` — "Test the public surface. A test
  that breaks on a private rename is a test of …" — the substitutability /
  interface-segregation instinct, in §3.9 *Tests and test design*.
* `skills/swarm-engineering/swarm-engineering.md:216,275,482` — the reviewer's
  craft asks whether a change adds "direction, coupling, or circularity" and
  whether it introduces "unjustified complexity or coupling".

Under the criterion above, all three are **`editorial`**: true-looking rules
with no authority behind them. That is the real finding of the third family. The
classic-principles harvest is not mainly a source of *new rules*; it is the
provenance layer for rules the corpus already asserts, plus the authority it
needs to say which of them is which. Without it, the corpus's strongest
structural rules are the ones with the weakest standing.

### 1.3 The checkability grades — reported, never a filter

| Grade | Meaning | Example from the survey |
| --- | --- | --- |
| `enforced` | A tool the authority itself names fails the build or the lint | `gofmt`/`go fmt` (Effective Go, *Formatting*; CodeReviewComments, *Gofmt*), `rustfmt`, `clippy` (~800 lints), `tsc` (the Google TS guide's named compiler) |
| `observable` | A tool or a reviewer can see it without failing the build | `go vet`; clippy's advisory lints; the TS guide's `tsc` strictness flags; the naming conventions in PEP 8 |
| `unenforceable` | Nobody can decide it mechanically; the code must make the judgement visible | the `context` leak rule; "prefer `isinstance` over `type(obj) is type(1)`"; every SOLID principle |

The grade is what the corpus owes the reader: it tells the worker *how* a rule
will be met — by a tool, by a reviewer, or by the shape of the code.

### 1.4 The provenance labels

| Label | Meaning |
| --- | --- |
| `sourced` | The passage is in the authority itself, quoted or faithfully paraphrased with a locator |
| `restatement` | The passage is in a secondary source that restates a primary authority; the primary is named, and whether it was reached is recorded |
| `editorial` | The plugin's own judgement; no authority is claimed |

### 1.5 The placement cells

A harvested definition has to land somewhere the shipped shape allows. The cells
are known and bounded:

* **A numbered section §1…§19 of one of the five language files.** The titles
  and order are pinned by `test/method.test.mjs`, so a definition lands in the
  section whose *topic* it is about. Measured thinness in the corpus: §16
  dependencies, §10 time and §7 resources are the thin sections everywhere;
  §19 traps is the largest.
* **A shared piece §3.1…§3.12 of `skills/swarm-engineering/shared.md`** — the
  twelve pieces that hold in every language (boundaries/modules, types/contracts,
  errors, dependencies and the standard library, state/data, time/concurrency,
  input/output, performance, tests, security, diagnostics, naming/docs).
* **One of the thirteen topics of the proposed `skills/swarm-engineering/practices.md`**
  (deadlines and cancellation; retries/backoff/idempotence; rate limits/quotas/
  circuit breakers; the shape of a failure; structured concurrency; load/stress/
  soak; property-based and mutation testing; the supply chain; API evolution;
  feature flags; observability; input hardening; transport and file safety).
* **A worked-example slot.** The corpus currently ships **no fenced code blocks
  at all** — every snippet is an inline one-liner inside a bullet. The design of
  record (§3.6, G7) proposes a third layer of worked examples; the harvest
  decides what that layer would carry.
* **`no home`** — the definition is real but the shipped shape has no cell for
  it. That is a finding about the shape, and the reason a cell may be created,
  not a reason to drop the definition.

### 1.6 The corpus's twelve pieces already map one-to-one onto the language sections

This matters for placement, so it is measured here rather than assumed. The
twelve shared pieces of `shared.md` §3 and the nineteen numbered sections of each
language file line up as follows (the language titles are pinned by
`test/method.test.mjs`; the table is read off the shipped files):

| `shared.md` piece | language section (same topic, that language's terms) |
| --- | --- |
| §3.1 Boundaries and modules | §1 The surface: layout, packaging, the version floor |
| §3.2 Types and contracts | §2 Typing |
| §3.3 Errors, exit codes and streams | §6 Errors |
| §3.4 Dependencies and the standard library | §16 Dependencies and environments |
| §3.5 State, data and its shape | §3 Data modelling |
| §3.6 Time, concurrency and ordering | §10 Time and clocks · §11 Concurrency |
| §3.7 Input, output and the outside world | §9 The shell and the outside world · §8 Files and paths |
| §3.8 Performance, and how you know | §14 Performance |
| §3.9 Tests and test design | §12 Testing |
| §3.10 Security and secrets | §18 Security |
| §3.11 Diagnostics and logging | §17 Logging and diagnostics |
| §3.12 Naming, comments and documentation | §15 Style, naming and docstrings |

The six language sections with **no** shared counterpart are language-specific:
§4 Collections and the standard library, §5 Iteration and laziness, §7 Resources,
§8 Files and paths (partly shared), §13 The command line, §19 The common traps.

Two consequences follow, and they change where the classic principles go.

1. **The classic principles already have a home.** SOLID, substitutability,
   information hiding and dependency direction are cross-cutting rules about the
   *shape of a module*. The cross-language home that already exists is
   `shared.md` §3.1 (boundaries and modules — single responsibility,
   information hiding, composition over inheritance), §3.2 (types and contracts —
   the substitutability and interface-segregation principles) and §3.4
   (dependencies — the dependency-direction principle), with the language-specific
   realizations landing in the mirror sections §1, §2 and §16 of each language
   file.
2. **`practices.md` is the wrong home for them.** None of the thirteen proposed
   topics — deadlines, retries, rate limits, failure shapes, structured
   concurrency, load, property-based testing, supply chain, API evolution,
   feature flags, observability, input hardening, transport safety — is an
   object-design principle. Putting SOLID there would file a rule about module
   shape under "deadlines and cancellation".

This is the corpus's own architecture answering the question: the classic
principles are *pieces*, not *practices*, and the shipped shape already has a
cell for them. What the shape may still lack is a way to say **where the
cross-cutting rule is decided** — one place that names the principle and points
at the per-language realization, rather than the same rule restated five times.
That is a delivery question, and §3.3 of the design of record (the craft-map
family) and G3 (one policy, one source) already anticipate it.

---

### 1.7 What an admitted definition looks like

A criterion is only useful if a reader can see the shape of a definition it
admits. Three specimens from this harvest, one per provenance label:

**`sourced`** — the authority states it in its own words, and something can
refuse the violation:

> **Make illegal states unrepresentable.** *Authority:* the Rust API
> Guidelines — the checklist and the type-safety chapter (fetched 200).
> *Provenance:* `sourced`, and it is **primary** (the Rust project itself).
> *Grade:* enforced — a type checker refuses the violation. *Placement:*
> `shared.md` §3.2, realised per language. *Requirement:* encode the invariant
> in the type, so an invalid state cannot be written down — not "check for it
> at runtime". *Counter-idiom (the corpus's own):* a `bool` flag that says
> whether the value is valid, checked by hand at every use.

**`restatement`** — a secondary source states it; the primary could not be
reached:

> **Single responsibility.** *Authority:* Wikipedia, *SOLID* (fetched 200),
> resting on Robert C. Martin's 2000 paper — whose own article URLs return a
> 404, a refused connection and an archive timeout. *Provenance:*
> `restatement` — the rule is admissible, and the shipped rule must name the
> primary it restates. *Grade:* unenforceable — no tool refuses a module with
> two reasons to change. *Placement:* `shared.md` §3.1, where the corpus
> already says it: `:100`, "A module has one reason to change." *Requirement:*
> a module has one reason to change. *Counter-idiom (the corpus's own):* a
> `utils` module that collects what does not fit anywhere else.

**`editorial`** — the plugin's own judgement, admitted and labelled as such:

> **The public surface is a promise.** *Authority:* none — this is the
> corpus's own sentence at `shared.md:106`. *Provenance:* `editorial`, and the
> rule says so. *Grade:* unenforceable. *Placement:* `shared.md` §3.1.
> *Requirement:* changing a public name breaks its callers, and the plugin
> treats that as a cost rather than a detail. *Counter-idiom (the corpus's
> own):* renaming an exported symbol because the module happens to be private
> anyway.

The three specimens are the whole criterion in miniature: an authority, a
passage, a family, a grade and a placement cell, carried together — and a rule
with no authority admitted, labelled, rather than dropped or invented.
## 2. What the criterion does not buy

Three concrete cases, each with the authority's own words, where "the authority
says so" is not the end of the matter.

**(a) An authority can be outdated.** Effective Go is the canonical Go idiom
guide and it declares itself unmaintained: the Go survey records it as "the 2009
core-language idiom guide; self-declared as not actively updated" and "**partly
accurate** — it is the idiom guide, but it is a 2009 document: no generics, no
modules, no post-1.9 library/tooling". The same survey records the consequence
as a **negative authority**: "the 2009 guide cannot be cited for generics; the
Go spec is the only source here". An authority-backed criterion must therefore
also carry a *freshness* record; the corpus cannot cite a 2009 document for a
2023 language feature.

**(b) An authority can state the limits of its own authority.** PEP 8 does, in
its own text:

> "Many projects have their own coding guidelines. In the event of any
> conflicts, such project-specific guides take precedence for that project."

and

> "However, know when to be inconsistent -- sometimes style guide
> recommendations just aren't applicable. When in doubt, use your best
> judgment. … don't hesitate to ask!"

It then lists four reasons to ignore a guideline, among them "When applying the
guideline would make the code less readable" and "When the code needs to remain
compatible with older versions of Python that don't support the feature
recommended by the style guide" — and closes with "In particular: **do not break
backwards compatibility just to comply with this PEP!**" The authority is the
first to say that the project's own rules win. A criterion that treats an
authority as the last word misreads its source.

**(c) An authority can be right in general and wrong for the artifact.** The Rust
Book is the one Rust source with a version floor: "Rust 1.98.0 (released
2026-08-20) or later with edition = \"2024\"". But the Rust toolchain's own
reference says the floor of a given package is the package's own declaration:
"the `rust-version` field is an optional key that tells cargo what version of
the Rust toolchain you support for your package" — with the example
`rust-version = "1.56"`. A crate that deliberately supports Rust 1.56 is
correct, and the Book's floor is wrong for it. The authority states the
default; the artifact states the truth.

### 2.1 What stays unevaluated under this criterion

* Whether a rule is **good for a particular codebase** — the criterion says who
  states it, not whether it fits here.
* Whether a quoted passage **keeps its context** — a rule quoted out of its
  "know when to be inconsistent" paragraph is a different rule.
* Whether a named tool's **default configuration** enforces what the prose
  says (the Google TypeScript guide names `tsc` and Google's internal
  `tsetse`/`tsec`, and names no ESLint, Prettier, Biome or Zod; the Java
  ecosystem's Checkstyle, PMD and SpotBugs are named by the survey as absent).
* Whether two authorities **conflict**, and which wins. The corpus will need a
  precedence rule; PEP 8's own model — project rules first, then the language
  community's guide, then the language's specification — is the obvious
  candidate, and the Go family shows why it matters: Effective Go and the Go
  specification disagree by two decades of drift.

### 2.2 What the criterion establishes, in the plugin's own evidence grades

The grades are the plugin's own (`prompt-overlay.md` §7.3), applied to the
criterion itself and not to any rule it admits:

| Grade | What the criterion establishes here | What it leaves unknown |
| --- | --- | --- |
| **measured** | The corpus census (§4): 809 rules, of which 108 carry a nameable authority (13.3%) and 701 are editorial (86.6%); 529 carry a worked example. The realization matrix (§5): 80 language-principle cells, 22 with a named tool that can refuse the violation and 58 without one. The sourcing (§5.2): sixteen principles, sixteen with a fetched HTTP status, three primaries and thirteen restatements. | — |
| **observed** | That the corpus already states most of the classic family in its own prose and unsourced (`shared.md:100-122`, `:176`, `:191`), and that the vocabulary of the principles — `SOLID`, "single responsibility", "Liskov" — appears nowhere in the nine craft files. | Whether those unsourced sentences were written from these authorities, from other books, or from experience. The census measures provenance, not truth: all eight rules the gate already pins were correctly classified and still wrong. |
| **inferred** | That the style and configuration authorities close only a part of the corpus's gap rows, and that the rows they leave open are the ones no tool can decide — a `context.WithCancel` without `defer cancel()`, a `maps.Keys` iteration order, an `InsecureSkipVerify`, a bare `except:`. | Whether every remaining gap row is a "good implementation" definition at all, or merely a fact about the language. |
| **unknown** | — | Whether a rule is good for a particular codebase; whether a quoted passage keeps its context; whether a named tool's default configuration enforces what the prose says; whether two authorities conflict and which wins (§2.1). |

Two properties of the plugin's own method survive the change unchanged:

* **The second check still applies to a sourced rule.** "Re-derive every number a
  second way" does not stop at the corpus. A rule that carries an authority is
  still a *claim*, and a lane that cites PEP 8's prohibition of a bare `except:`
  must still re-derive it against the code in front of it. The authority supplies
  the passage; the lane supplies the reading — and §2(b) is the case where the
  authority itself says the reading is a judgement.
* **Nothing here claims automatic verification.** No rule admitted under this
  criterion becomes checkable by being admitted. The checkability grade of §1.3 is
  reported, never earned: a rule graded `unenforceable` is unenforceable whatever
  its provenance, and a rule graded `enforced` is enforced only by the named tool,
  in the named configuration, on the named platform.

---

## 3. Quoting: what we may copy

The harvest needs examples, and examples are text. The terms below were read
from the sources themselves this session, not assumed.

| Source | Terms | What we must do |
| --- | --- | --- |
| PEP 8 (`peps.python.org/pep-0008`) | Public domain — the PEP's own closing statement: "This document has been placed in the public domain." | Quote freely; courtesy attribution is good practice, not a licence condition |
| PEP 257 (`peps.python.org/pep-0257`) | Public domain — same statement: "This document has been placed in the public domain." | Same |
| Google style guides (Java, Go, TypeScript) | Creative Commons Attribution 3.0 Unported (`raw.githubusercontent.com/google/styleguide/gh-pages/LICENSE`) | Attribution required, licence notice required, changes must be indicated |
| The Rust Book (`doc.rust-lang.org/book`) | MIT — "Copyright (c) 2010 The Rust Project Developers" | Keep the copyright notice and the permission notice |
| The Go documentation site (`go.dev`, incl. Effective Go) | BSD-3-Clause — "Copyright 2009 The Go Authors" | Keep the notice and the disclaimer; do not use Google LLC's or the contributors' names to endorse or promote |

Not verified this session and therefore not asserted: the TypeScript handbook and
tsconfig reference, typescript-eslint, errorprone.info, Oracle's Java pages,
`dev.java/learn`, the Python typing specification, and the Hitchhiker's Guide.
Each has one file to check, and each lane that quotes from them must check it
before quoting.

### 3.1 One harvesting bonus worth recording

PEP 8's source is reStructuredText, and its examples are machine-readable:
every example is a `.. code-block::` with a `:class: good`, `:class: bad` or
`:class: maybe` marker. The PEP therefore ships a **labelled good/bad example
corpus** — the exact artifact the request asks for ("good definitions **or
examples**") — that can be extracted mechanically rather than retyped by hand,
and it is public domain. The same trick applies elsewhere only where a source
publishes its examples in a marked form; it is not assumed.

---

## 4. The corpus today — the "before" column

The census that produced this section is
[good-impl-census.md](.agents/reports/good-impl-census.md) (377 lines). Its
method is printed in full — the counting unit, the family precedence, the
three provenance regexes and ten hand-counted sections — so a second reader can
repeat the run. It measures the nine shipped craft files and nothing else.

**The counting unit is the gap summary's**, one rule = one bullet, and it
reproduces that summary's published numbers exactly at the commit the summary
measured: 89/113/140/121/106 = 569 at `20eded5`, and 618 at HEAD, the +49
being commit `593eee6` ("the craft text becomes true, and a gate holds it").
The four shared/role files are unchanged between the two revisions.

### 4.1 The counts

| file | rules | style | feature | classic | neither | authority | floor | editorial | worked | snippet |
|---|---|---|---|---|---|---|---|---|---|---|
| `shared.md` | 72 | 7 | 6 | 31 | 28 | 1 | 0 | 71 | 8 | 2 |
| `developer.md` | 45 | 6 | 3 | 9 | 27 | 1 | 0 | 44 | 3 | 1 |
| `tester.md` | 38 | 1 | 1 | 4 | 32 | 0 | 0 | 38 | 2 | 1 |
| `reviewer.md` | 36 | 0 | 0 | 3 | 33 | 0 | 0 | 36 | 1 | 1 |
| `python.md` | 99 | 6 | 74 | 6 | 13 | 6 | 4 | 89 | 78 | 23 |
| `java.md` | 123 | 7 | 94 | 5 | 17 | 10 | 10 | 103 | 95 | 26 |
| `go.md` | 150 | 8 | 115 | 6 | 21 | 15 | 16 | 119 | 121 | 33 |
| `typescript.md` | 131 | 7 | 109 | 4 | 11 | 14 | 13 | 104 | 112 | 32 |
| `rust.md` | 115 | 4 | 108 | 0 | 3 | 13 | 5 | 97 | 109 | 37 |
| **total** | **809** | **46** | **510** | **68** | **185** | **60** | **48** | **701** | **529** | **156** |

| group | rules | style | feature | classic | neither | sourced | editorial | worked | snippet |
|---|---|---|---|---|---|---|---|---|---|
| shared + role (4 files) | 191 | 14 (7.3 %) | 10 (5.2 %) | 47 (24.6 %) | 120 (62.8 %) | **2 (1.0 %)** | 189 (99.0 %) | 14 (7.3 %) | 5 (2.6 %) |
| five language files | 618 | 32 (5.2 %) | 500 (80.9 %) | 21 (3.4 %) | 65 (10.5 %) | **106 (17.2 %)** | 512 (82.8 %) | 515 (83.3 %) | 151 (24.4 %) |

### 4.2 The three facts that decide the design

**One — the corpus is 86.6 % editorial.** 701 of 809 rules name no source; only
108 do (60 an authority, 48 a version floor), and on a strict reading of the
authority table it is 98, because 10 of the 60 match on the phrase "the standard
library" alone and nothing else. A provenance criterion applied to the corpus as
it stands would empty 87 of every 100 rules. That is not a verdict on the
corpus — it is the reason the criterion needs its second label: the existing
rules stay editorial and stay labelled as such, and the **new** definitions
arrive sourced. The criterion is a rule about what enters next, not a verdict on
what is already here.

**Two — the two layers are mirror images.** The shared/role layer carries the
principles (47 of the corpus's 68 classic rules, 31 of them in `shared.md`
alone) and cites almost nothing (2 of 191 sourced, zero floors); the language
layer carries the citations (106 of 618) and almost no principles (21 of 618,
and **zero** in `rust.md`). The layer that states what a good implementation is
in general is the layer that says where it comes from least.

**Three — the classic layer is thin and concentrated.** 68 rules corpus-wide
(8.4 %), 43 % of them in one file. `reviewer.md` is the most process-shaped
file in the corpus: 0 style, 0 feature, 33 of 36 neither (91.7 %), 0 sourced.

### 4.3 Where the evidence sits, and where it does not

529 rules (65.4 %) carry a worked example and 156 (19.3 %) a snippet — but the
split is the finding: 83.3 % of language rules carry a worked example against
**7.3 %** of shared/role rules. The corpus's evidence base sits where the rules
are most mechanical, and the classic principles — the rules with the least
mechanical evidence to give — are the least evidenced.

**The corpus ships no fenced code blocks at all.** Every example today is an
inline one-liner inside a bullet. That is the raw material Option C would turn
into the third craft layer, and it is why the harvest's example corpus matters
more than its rule corpus: today the "good/bad pair" form exists nowhere in the
craft.

### 4.4 The eight rules the gate already holds

`test/craft-truth.test.mjs` holds eight wrong phrases out of all nine craft
files, each held twice (the wrong text is gone, the true text is there), plus a
corpus-wide sweep so a wrong rule cannot simply move to the next file, plus the
integer-overflow trap once per language file.

| # | gate | wrong text | true text | file |
|---|---|---|---|---|
| 1 | `craft-truth.test.mjs:52-58` | "`?` needs `E: Debug`" | "`?` needs `From<E>`" | `rust.md` |
| 2 | `craft-truth.test.mjs:59-65` | "check `canonicalize` and `starts_with`" | "returns a verbatim" | `rust.md` |
| 3 | `craft-truth.test.mjs:66-72` | "sort the keys when the order matters" | "`slices.Sorted(maps.Keys(m))`" | `go.md` |
| 4 | `craft-truth.test.mjs:73-79` | "To see the close error: `defer`" | "To see the close error, name the result it assigns to" | `go.md` |
| 5 | header `:12` | "the type system carries no nullness, so absence is modelled" | not read by the census lane | `java.md` |
| 6 | header `:13` | "`exitValue()` throws while the child still runs" | not read by the census lane | `java.md` |
| 7 | header `:14` | "`maps.Keys` is standard from Go 1.23 and returns an iterator" | not read by the census lane | `go.md` |
| 8 | header `:15` | "a wall-clock timestamp is `SystemTime::duration_since`" | not read by the census lane | `rust.md` |

**The distribution is the point: rust 3, go 3, java 2, and nothing in
`shared.md` or the role files.** The gate holds the layer where something is
stated about a language, and does not touch the layer where the principles
live. Two of the eight are Go map-iteration rules (`slices.Sorted(maps.Keys(m))`
and the `maps.Keys` iterator floor) — a good illustration that the eight were
found by *running* rules on the ground, not by classifying them.

The census's own caveat, and the most important sentence in this section:
**the census measures provenance, not truth.** All eight of those rules were
correctly classified and still wrong. A rule can name an authority and be
false, which is why the criterion admits on provenance but the gate still has to
hold the text.

### 4.5 What this section does not measure

* **Truth** — no rule was executed, compiled or checked against a toolchain;
  the craft-truth suite was not run.
* **Prose** — `shared.md` §1, §2 (the three checks) and §4 (the seven stack
  paragraphs) are prose, not bullets, and are not counted. The shared layer's
  191 is its bullet count only, so its real content is understated here.
* **The "neither" bucket** — 185 rules are classified by what they are *not*.
  Some are process rules; some are classic principles wearing a trap's clothes
  ("A mutable default argument", `python.md:226`; "A resource opened inside a
  try body", `java.md:246`). A census of provenance cannot tell them apart.
* **The "worked example" quality** — a backticked name counts as worked even
  where the rule needs no demonstration.
* **Known bias** — the artefact rule counts *any* backticked token, so a prose
  pointer to a skill name is counted as feature usage; this inflates the
  feature column slightly in the shared/role group.

---

## 5. The classic principles against each language's own authority

**Family:** classic development principles — the third of the three

families, and the only one with no style-guide or configuration
authority behind it. Every row in this section belongs to this family;
§6 carries the other two.

The full matrix — sixteen principles × five languages, every cell carrying the
language's own authority (quoted, with its locator), the corpus's own idiom,
the placement cell and the checkability grade — is
[good-impl-realization.md](.agents/reports/good-impl-realization.md) (564
lines). This section carries its findings, because the findings are what change
the design.

### 5.1 The matrix in one table

Sixteen principles, five languages. `C` = the language's own authority states
it; `P` = a partial or indirect statement; `–` = not covered.

| # | Principle | Go | Rust | Java | Python | TypeScript | Placement |
|---|---|---|---|---|---|---|---|
| 1 | Single responsibility | – | – | – | P | P | `shared.md` §3.1 |
| 2 | Open/closed | – | – | – | – | – | `shared.md` §3.1 |
| 3 | Substitutability (LSP) | – | – | – | – | – | `shared.md` §3.2 |
| 4 | Interface segregation | – | – | – | – | – | `shared.md` §3.2 |
| 5 | Depend on abstractions (DIP) | C | P | C | P | C | `shared.md` §3.4 + §2/§16 |
| 6 | Separation of concerns | – | – | – | C | P | `shared.md` §3.1 |
| 7 | Information hiding | P | C | C | P | C | `shared.md` §3.1 |
| 8 | Composition over inheritance | P | – | – | – | – | language file §3 |
| 9 | DRY | – | – | – | – | P | `shared.md` §3.1 |
| 10 | KISS | P | P | – | P | – | **no home — the shape must change** |
| 11 | YAGNI | – | P | – | – | P | **no home — the shape must change** |
| 12 | Fail fast | C | P | P | P | C | `shared.md` §3.3 |
| 13 | Make illegal states unrepresentable | – | – | – | – | P | `shared.md` §3.2 |
| 14 | Parse, don't validate | – | P | – | – | P | `shared.md` §3.2 + §3.7 |
| 15 | Least privilege | – | – | C | – | P | `shared.md` §3.10 |
| 16 | Dependency direction | C | P | C | P | C | `shared.md` §3.4 + §2/§16 |

**Counting the matrix's own §2 verdicts: 12 covered, 26 partial, 42 not
covered.** And every one of the twelve "covered" cells is covered by an
authority stating something *adjacent* to the principle rather than the
principle itself: Go's Code Review Comments says where an interface belongs,
not that the dependency is inverted; the TypeScript guide says the language
*cannot* restrict visibility, which is why it says export less. That is the
matrix's central fact, and it is F-1 below.

(The KISS and YAGNI placement cells are corrected in §5.5 — the realization
matrix first placed them in `shared.md` §3.8 and §3.1, and that placement is
withdrawn.)

### 5.2 F-1, answered — the family has no *language* authority, and its own authorities are three primaries and thirteen restatements

The grep over the five standards reports for
`single responsibility|open-closed|open/closed|Liskov|substitutab|interface
segregation|dependency inversion|SOLID` returns **zero hits inside the five
report files**. The only hits under `.agents/reports/` are in this report and in
two unrelated graph reports.

So the family was unsourced **from the 26 links**. The principles lane then
went outside them, fetched **55 distinct URLs**, and came back with a fetched
status for **16 of 16** principles:

| # | Principle | Authority | HTTP | Primary or restatement | Grade | Placement |
|---|---|---|---|---|---|---|
| 1 | Single responsibility (SRP) | Wikipedia *SOLID* | 200 | restatement | B | `shared.md` §3.1 |
| 2 | Open–closed (OCP) | Wikipedia *SOLID*; *Open–closed principle* | 200 / 200 | restatement | B | `shared.md` §3.1 |
| 3 | Liskov substitution (LSP) | Wikipedia *Liskov substitution principle* | 200 | primary wording carried | A/B | `shared.md` §3.2 |
| 4 | Interface segregation (ISP) | Wikipedia *SOLID* | 200 | restatement | B | `shared.md` §3.2 |
| 5 | Dependency inversion (DIP) | Wikipedia *SOLID* | 200 | restatement | B | `shared.md` §3.1 |
| 6 | Separation of concerns | Wikipedia *Separation of concerns*; the EWD archive index | 200 / 200 | restatement; the manuscript 404s | C | `shared.md` §3.1 |
| 7 | Information hiding | Wikipedia *Information hiding* | 200 | restatement (Parnas 403) | B | `shared.md` §3.1 |
| 8 | Composition over inheritance | Wikipedia *Composition over inheritance* | 200 | restatement | C | language file §3 (all five) |
| 9 | DRY | Wikipedia *Don't repeat yourself*; the Pragmatic Programmer's publisher page | 200 / 200 | restatement | B | `shared.md` §3.1 |
| 10 | KISS | Wikipedia *KISS principle* | 200 | restatement | C | **no home — the shape must change** |
| 11 | YAGNI | Wikipedia *You aren't gonna need it* | 200 | restatement | C | **no home — the shape must change** |
| 12 | Fail fast | Wikipedia *Fail-fast system* | 200 | restatement | B | `shared.md` §3.3 |
| 13 | Make illegal states unrepresentable | Rust API Guidelines | 200 / 200 | **primary** (the Rust project) | A | `shared.md` §3.2 |
| 14 | Parse, don't validate | OWASP *Input Validation Cheat Sheet* | 200 | **primary** (OWASP) | A | `shared.md` §3.2 + §3.7 |
| 15 | Principle of least privilege | Wikipedia; NIST SP 800-53 Rev. 5 (PDF) | 200 / 200 | restatement; the PDF is unquotable | A | `shared.md` §3.10 |
| 16 | Explicit contracts over implicit behaviour | PEP 20; Wikipedia *Design by contract*; the Pragmatic Programmer | 200 / 200 / 200 | restatements | A/B | `shared.md` §3.2 |

**Three primaries; thirteen restatements.** The primaries that were *not*
reached, with the status that proves it: Uncle Bob's and Martin's SOLID
articles (`blog.cleancoder.com` 404, `butunclebob.com` connection refused then
404, the archive copy timed out), Dijkstra's EWD447 (four 404s, while the
archive's own index confirms the manuscript exists and its title), Parnas 1972
(ACM 403), Meyer's *Object-Oriented Software Construction* (1988, a book),
*Design Patterns* (1994, a book), *The Pragmatic Programmer* (a book), and the
canonical fail-fast blog post (connection closed).

**This is exactly what the `restatement` label in §1.4 was invented for.** A
Wikipedia article that states a rule *is* a source that states it — so the rule
is admissible — but it is not the authority the rule came from, and a craft
rule citing it cites a tertiary source. The honest provenance for thirteen of
the sixteen is `restatement`, and a shipped rule has to say which primary it
is restating.

### 5.3 The canon is not stable, and the sources say so themselves

This is the part that changes how a rule must be written:

* **SOLID is a later label on older rules.** "Software engineer and instructor
  Robert C. Martin introduced the basic principles of SOLID design in his 2000
  paper ... The SOLID acronym was coined around 2004 by Michael Feathers." A
  craft rule that cites "SOLID" without saying whose wording it is cites an
  acronym, not an authority — and the acronym's five letters map onto articles
  this lane could not reach.
* **OCP has two owners, and the source says they disagree.** Meyer originated
  the term for *modules* ("A module will be said to be open if it is still
  available for extension."); the SOLID set uses Martin's *software entities*
  sense. The page says outright that the two "goals, techniques, and results
  are different".
* **Separation of concerns has three authors, not one** — Dijkstra coined it,
  Ghezzi made it the primary way to handle inherited complexity, Kruchten made
  it a set of architectural views.
* **KISS's origin is reported, and the wording differs.** "The acronym 'Keep it
  simple, stupid' was reportedly coined by Kelly Johnson… However, the variant
  'Keep it Short and Simple' is attested from a 1938 issue of the Minneapolis
  Star." Johnson "transcribed it simply as 'Keep it simple stupid' (no comma)".
* **YAGNI is a dependent rule.** Its own source says it is "meant to be used in
  combination with several other practices" and that without them it "could
  lead to disorganized code and massive rework, known as technical debt."
* **LSP's slogan is weaker than its paper.** The one-liner circulates; the
  paper's rule also constrains preconditions and postconditions.

**The rule this produces:** a principle is cited by its *author and its text*,
never by its acronym. "SOLID" is not an authority; "Meyer's module sense of
open/closed" is a citable position; "Dijkstra's separation of concerns" is
citable and dated.

### 5.4 The family's own enforcement split — and the plugin's blindness

The lane graded each principle by what can refuse a violation:

* **A — machine-refusable in a hosted project (5):** make illegal states
  unrepresentable, parse don't validate, least privilege, explicit contracts,
  and LSP's type-level half.
* **B — a signal only (7):** SRP, OCP, ISP, DIP, information hiding, DRY, fail
  fast.
* **C — judgement only (4):** separation of concerns, composition over
  inheritance, KISS, YAGNI.

**And the plugin has no instrument for any of the sixteen.** The design of
record says so itself: no lint, type check or CI (`:233`), and the gate cannot
see prose content (`:234`). The only instrument is a lane reading the rule.

This is the second measured answer to the checkability question, and it agrees
with §5.8: the family is overwhelmingly a judgement the code must make visible.

### 5.5 Two principles have no home — and the two lanes disagreed about it

The principles lane placed every principle except two:

| Principle | Placement | Already in the plugin? |
|---|---|---|
| SRP | `shared.md` §3.1 | yes — `shared.md:100-101`, unsourced |
| SoC | `shared.md` §3.1 | partly (`shared.md:108-109`, "A module called `utils`, `helpers` or `common` is a module nobody owns.") |
| DIP | `shared.md` §3.1 | partly (`shared.md:102-105`, public names and no cycles), no abstraction rule |
| Information hiding | `shared.md` §3.1 | partly (`shared.md:102-103`) |
| LSP / ISP / Explicit contracts | `shared.md` §3.2 | contracts partly (`shared.md:122-124`); LSP and ISP absent |
| Make illegal states unrepresentable | `shared.md` §3.2 | yes — `shared.md:113-115`, unsourced |
| Parse don't validate | `shared.md` §3.2 + §3.7 | yes — `shared.md:116-117`, unsourced, and missing the OWASP ordering |
| Fail fast | `shared.md` §3.3 | absent |
| Least privilege | `shared.md` §3.10 | partly (`shared.md:220-221`, "Validate what you did not produce") |
| DRY | `shared.md` §3.1 | absent as a rule; present as a *defect* in `shared.md` §4 |
| Composition over inheritance | language file §3 (all five) | absent |
| **KISS** | **no home — the shape must change** | absent |
| **YAGNI** | **no home — the shape must change** | absent |

**The conflict.** The realization matrix (§5.1) put KISS in `shared.md` §3.8
("Performance, and how you know") and YAGNI in §3.1 + §1 — it found an address
for all sixteen, and reported that the shape forbids nothing. The principles
lane says there is no address, and its reason is stronger: the plugin's craft
has **no scope surface**. `shared.md`'s twelve pieces are structural, the
nineteen language sections are mechanics, and the thirteen proposed
`practices.md` topics are all operational reliability. And the design's own rule
for a practices section is that it "carries the language-neutral rule, the check
that proves it (the craft's own §2.1), and nothing else" (design `:307-309`) —
while neither KISS nor YAGNI has a check.

**Resolution: the principles lane is right, and F-4 below is corrected.**
Putting KISS under "Performance, and how you know" is a convenience, not an
address. The honest verdict is the design's own vocabulary — **"no home — the
shape must change"** — for two of sixteen. That is a real finding about the
plugin's shape, and it is the one place where this family asks for something
the current structure does not have: a surface for *how much to build*.

### 5.6 The negative results, which are as useful as the positive ones

* **Google's SRE book and the AWS Builders' Library are not authorities for
  fail fast.** The chapters *Handling Overload* and *Cascading Failures* and
  the AWS timeouts/retries page all return 200 and contain **no occurrence of
  "fail fast"**. A search that stops at "the page loaded" would have cited
  them.
* **OWASP's authority is stronger than the slogan.** Its section is titled
  "Parse Safely, Then Validate", and it says "A schema check after parsing
  cannot protect a parser that has already exhausted resources." That is a
  better sentence for the craft than "parse, don't validate".
* **NIST SP 800-53 Rev. 5 AC-6** fetched 200 but is a binary PDF and the
  glossary page is JS-only, so it is not quotable here; the least-privilege
  rule rests on its restatement.

### 5.7 F-2 (material) — Java's style authority has no class-design chapter

The Google Java Style Guide's table of contents (`java:52-55`) has no
class-design chapter, so eight of the sixteen principles have nowhere to stand
in Java's style authority. That is a fact about the authority, not about the
principle: the Java realization of this family cannot be sourced from the style
guide and must come from elsewhere — JPMS already carries three of them
(dependency direction, information hiding and least privilege).

### 5.8 F-3 (material) — the corpus already states most of the family; what is missing is the authority column, not more prose

Twelve of the sixteen already have a home in `shared.md`, and several are
stated almost verbatim:

* `shared.md:100` — "A module has one reason to change. If you cannot name that reason in a sentence, the module is two modules." (single responsibility)
* `shared.md:102` — "Depend on the public name of a neighbour, never on its internals." (dependency direction)
* `shared.md:104` — "No cycles."
* `shared.md:106` — "The public surface is a promise." (information hiding)
* `shared.md:114` — "make the illegal state impossible to represent rather than defensive to handle" (make illegal states unrepresentable — the corpus's own words, with no authority behind it)
* `shared.md:116` — "Parse at the boundary, trust inside."
* `shared.md:120` — "Return the smallest useful type." (YAGNI)
* `shared.md:136` — "Never catch and ignore." (fail fast)
* `shared.md:153` — "Keep one source of truth." (DRY)
* `shared.md:176` — "Everything from the outside is untrusted." (least privilege)
* `shared.md:178` — "Validate and convert at the boundary; inside, you may assume."
* `shared.md:191` — "Complexity first." (KISS)

**So this family's work is not "write sixteen new rules".** It is: attach an
authority — with its `restatement` label where that is the honest one — to
twelve rules that already exist, and realise them in five language files. That
is a far smaller change than the family was expected to need, and it is the
most useful thing this investigation has found so far.

The lane put it more bluntly: "a restatement without its authority is the same
failure mode as a wrong rule: a lane cannot check it, cannot cite it, and
cannot notice when it drifts. The family therefore needs an **authority
column**, not more prose."

### 5.9 The enforcement reality — the family's own answer to "can it be checked"

Of the eighty language-principle cells, **22 have a named tool that can refuse
the violation and 58 do not**. Enforced cells: Go 1, Rust 3, Java 4, Python 2,
TypeScript 6. Cells with no named tool at all: Go 14, Rust 8, Java 12, Python
10, TypeScript 1.

The distribution is the finding: **TypeScript alone carries six of the
twenty-two**, because a compiler option *is* an authority statement, while a
style guide is prose. The languages with the strictest style guides do not win
this family.

Two named tools serve the family without stating it — Java's Error Prone
carries `ModifyCollectionInEnhancedForLoop` ("Modifying a collection while
iterating over it in a loop may cause a ConcurrentModificationException to be
thrown or lead to undefined behavior.") and `LockNotBeforeTry` ("Calls to
Lock#lock should be immediately followed by a try block which releases the
lock."). Both are fail-fast checks, and neither says "fail fast".

**This is the checkability question answered by measurement rather than by
opinion.** The family the request named is, in this authority set,
overwhelmingly `unenforceable` — and no cell anywhere claims the plugin can
check it. Under the criterion of §1.3 that is not a defect: the grade is
*reported* beside the definition, never used to exclude it.

### 5.10 F-4, corrected — the shape forbids almost nothing for this family

Fourteen of the sixteen principles fit the shipped shape: a `shared.md` piece
plus a language section. **Two do not** — KISS and YAGNI, and §5.5 gives the
reason: the plugin has no scope surface, and the design's own practices rule
demands "the check that proves it", which neither has.

**This bears directly on the choice in §7: the harvest does not force Option
B.** The principles fit the existing cells, with two exceptions that are about
*scope* rather than about *shape*. Option A's cost — the same principle written
five times — is the thing left to decide, and it is a cost about duplication,
not about shape.

### 5.11 Three findings that are not material but are worth carrying

* **F-6 — Rust's C-SEALED runs against open/closed.** A craft rule that says
  "open for extension" and cites Rust would cite an authority whose stated
  mechanism is *closing* the hierarchy. The two are compatible only if the rule
  says which is chosen when — which is what `shared.md:114` already does.
* **F-7 — the Go cells need a freshness record.** Two Go cells quote Effective
  Go, a document that declares itself "for Go's release in 2009 and is not
  actively updated" and that the Go survey calls "**partly accurate**".
* **F-8 — six "not covered" cells are *not demonstrated*, not *not covered*.**
  PEP 8's headings "Designing for Inheritance" and "Public and Internal
  Interfaces" are the natural homes for three Python cells; the Rust Book's
  chapters 6, 7 and 18 have verified titles and no extracted body. These are
  the cheapest cells to close — three page reads.

## 6. The three families and their yields

The three families are harvested separately (GDD-2), and this section reports each
one's yield as a number, computed from the rows behind it — not estimated.

### 6.1 The yield table

| Family | Definitions harvested | Already in the corpus | Missing from the corpus | Distinctive contribution |
| --- | --- | --- | --- | --- |
| **Classic development principles** | **16** principles (§5.2), each with an authority, a passage, a grade and a placement | **8 of 16** carry corpus text — 3 whole (SRP, make illegal states, parse-don't-validate) and 5 partial (separation of concerns, dependency inversion, information hiding, explicit contracts, least privilege); **all 8 are `editorial`** | **8 of 16**: LSP, ISP, OCP, fail fast, DRY, composition over inheritance, KISS, YAGNI | The only family with **no style-guide or configuration authority behind it**: no lint, compiler option or CI job can refuse any of the sixteen (§5.4). Its authorities are cross-language — three primaries (the Rust API Guidelines, OWASP, Liskov's 1994 wording) and thirteen restatements — and the canon is not stable (§5.3) |
| **Code style** | **59** definitions (§6.3) from thirteen fetched authorities across the five languages | **10 carried in full** (17%) and **12 partial** (20%); the ten the corpus carries are stated in the plugin's own words, with the passage behind them absent (Python's §15 names PEP 8; the other four name no authority at all) | **37 not carried at all** (63%) | The only family whose authorities state **numbers** — and they disagree per language on purpose: 79 columns for Python code and 72 for its prose, 100 for Java, 100 for Rust, a soft 99 at Uber, and **no limit at all** in Go's own review guide. Seven rows are `enforced` by a tool the authority names, three are `unenforceable`, the rest `observable`. It also carries the only two rules about the plugin's **own** writing — and the Rust "every rule has a rustdoc example" has **no home** today |
| **Feature usage** | **94** definitions (§6.4) from twenty fetched authority pages across the five languages | **8 carried** (8.5%) and **32 partial** (34%) | **54 missing** (57%) | The only family with a **version floor** per rule (16 rows state one) and the only one that names **the counter-idiom the authority itself names** (70 of 94 rows). It is also the family the corpus is thinnest in, and the only one whose rules mostly name no tool at all: 60 of 94 rows leave the check to a reader. Its rows fit the pinned shape completely — none needs a new numbered section, none reads "no home" |

### 6.2 The classic-principles family — what the corpus already says

Row by row, the corpus's own verdict on each of the sixteen: whether the shipped
craft already carries the rule, and under what provenance.

| Principle | Placement cell | In the corpus today? | Provenance of that text |
| --- | --- | --- | --- |
| SRP | `shared.md` §3.1 | yes — `shared.md:100-101` ("A module has one reason to change.") | `editorial` |
| OCP | `shared.md` §3.1 | **absent** — no bullet states "open for extension"; the realization matrix records "not covered" in all five languages | — |
| Separation of concerns | `shared.md` §3.1 | partly — `shared.md:108-109` ("A module called `utils`, `helpers` or `common` is a module nobody owns.") | `editorial` |
| Dependency inversion | `shared.md` §3.1 | partly — `shared.md:102-105` (public names, no cycles); no abstraction rule | `editorial` |
| Information hiding | `shared.md` §3.1 | partly — `shared.md:102-103` | `editorial` |
| LSP | `shared.md` §3.2 | **absent** | — |
| ISP | `shared.md` §3.2 | **absent** | — |
| Explicit contracts | `shared.md` §3.2 | partly — `shared.md:122-124` | `editorial` |
| Make illegal states unrepresentable | `shared.md` §3.2 | yes — `shared.md:113-115` | `editorial` |
| Parse, don't validate | `shared.md` §3.2 + §3.7 | yes — `shared.md:116-117`, and missing the OWASP ordering | `editorial` |
| Fail fast | `shared.md` §3.3 | **absent** | — |
| Least privilege | `shared.md` §3.10 | partly — `shared.md:220-221` ("Validate what you did not produce") | `editorial` |
| DRY | `shared.md` §3.1 (+ worked-example slot) | **absent** as a rule; present as a *defect* in `shared.md` §4 | — |
| Composition over inheritance | the language files' §3 (all five) | **absent** | — |
| KISS | **no home — the shape must change** | **absent** | — |
| YAGNI | **no home — the shape must change** | **absent** | — |

**The provenance column is the result.** Every one of the eight corpus statements
is `editorial` — the corpus says the right thing and cannot say where it came
from. That is the whole work of this family: an authority column, not more prose.

**A gap in the harvest itself, recorded.** The principles lane's placement table
omits OCP altogether; the row above is filled from the realization matrix (§5.1),
which records OCP as "not covered" in all five languages. The gap is in the
lane's table, not in the corpus, and it is left in the report rather than
patched quietly.

### 6.3 The code-style family — what a style authority states, and where the corpus is silent

Thirteen style authorities across the five languages, every one fetched with its
status recorded: PEP 8, PEP 257, the Google Java, Go and TypeScript guides, Go
Code Review Comments, Effective Go, the Uber Go guide, the Microsoft TypeScript
wiki, typescript-eslint, the Rust Style Guide, the Rust API Guidelines and
Clippy. The full table — 59 rows, each with the quoted passage, the source's own
example, the tool the source names, the placement cell, the grade and the corpus
verdict — is in `.agents/reports/good-impl-style.md`.

**The yield.**

| | Count | Share |
| --- | --- | --- |
| Rows harvested | 59 | 100% |
| Already carried in full by the shipped corpus | 10 | 17% |
| Partially carried — a related bullet exists, the harvested rule does not | 12 | 20% |
| **Not carried at all** | **37** | **63%** |
| Rows that carry something the corpus does not already carry (partial + missing) | 49 | 83% |

By language: Python 10 rows (2 carried, 8 missing) · Java 11 (2 carried, 2
partial, 7 missing) · Go 13 (2 carried, 3 partial, 8 missing) · TypeScript 14
(3 carried, 5 partial, 6 missing) · Rust 11 (1 carried, 2 partial, 8 missing).

**The enforcement split.** Seven rows are `enforced` — a tool the authority itself
names refuses the violation: `gofmt` (G1), `goimports` (G10), `tsc` (T1),
ESLint/Prettier via typescript-eslint (T14), `rustfmt` twice over (R1, R2) and
`clippy` as the lint of record (R10). Three rows are `unenforceable`: Go's
line-length judgement (G7), Uber's soft 99-character limit (G9) and the
descriptive-name rule (T6). The other 49 are `observable` — a reviewer can see
them, a tool could be pointed at them, and nothing in the authority fails a build
over them.

**What the corpus already has, and what it never says.** The corpus is not short
of style: it has the naming conventions, the comment rule, the formatter-of-record
line and the doc-comment rule in all five languages, and `shared.md` §3.12 carries
the cross-language form. What it does not have is **the passage** behind any of it
— and it has **no numeric style at all**: no line length, no indentation width,
no quote form, no import grouping, no tag order, no column limit.

**Six things this family contributes that the other two do not.**

1. **Numbers, and the proof that the numbers are per language.** 79 columns for
   Python code and 72 for its prose (P1), 100 for Java (J6), 100 for Rust (R1), a
   soft 99 at Uber (G9) — and *no limit at all* in Go's own review guide: "There
   is no rigid line length limit in Go code, but avoid uncomfortably long lines"
   (G7). A plugin that wrote one global number into `shared.md` would be wrong in
   at least one language. The corpus writes none, which is safe and leaves every
   worker guessing.
2. **The authorities disagree about names, and the disagreement is the finding.**
   Go: "ServeHTTP not ServeHttp" (G2). TypeScript: "use loadHttpUrl, not
   loadHTTPURL" (T7). Rust: an acronym is one word and is lower-cased in
   snake_case — `Uuid`, `is_xid_start` (R7). The corpus's §15 in each language
   states the result (`UserID`, `PascalCase`) without saying which authority
   decides it, so a worker cannot tell whether `userId` or `UserID` is the house
   style in TypeScript — two reputable authorities disagree and the corpus cites
   neither.
3. **The family where the plugin's own enforcement story can be grounded.** Seven
   of the 59 rows are enforced by a tool the authority names, and five of those
   tools (`gofmt`, `rustfmt`, `clippy`, `tsc`, `prettier`) are *already* named in
   the shipped corpus — the corpus names the right tools with no authority behind
   them. This family turns "run `gofmt -l .`" from a preference into a citation.
4. **Two rules about the plugin's own writing, not about a language.** The Google
   Java guide states that its examples are non-normative: "Optional formatting
   choices made in examples should not be enforced as rules" (J11). The Rust API
   Guidelines state that a definition without an example is not finished: "All
   items have a rustdoc example (C-EXAMPLE)" (R11). R11's placement cell is
   **"no home — the shape must change"**: the corpus ships zero fenced code
   blocks, so a rule that demands an example has nowhere to land.
5. **The authorities disagree about the form of a documentation comment.** Go:
   "Comments documenting declarations should be full sentences"; Rust: "Start with
   a capital letter, end with a period (.)"; Java says the opposite about its own
   summary line — "This is a fragment—a noun phrase or verb phrase, not a
   complete sentence." (J10); PEP 257 says a docstring is "a phrase ending in a
   period" that prescribes the effect as a command (P10). Two authorities want a
   sentence and two want a phrase, and each means it for its own language —
   which is why each language's §15 must carry its own wording rather than one
   shared sentence.
6. **The only family whose authorities grade their own examples.** Java says its
   examples are non-normative (J11); Rust says every rule has one (R11); Go's
   review comments carry a "Bad/Good" pair per rule and the Uber guide four. A
   family that grades examples is a family that can tell the plugin what a worked
   example in *our* text owes the reader.

**The lane's evidence, and its overrun.** Every URL in the style family was
fetched in the harvest, with the HTTP status in the report's authority table;
two fetch notes are recorded — the Uber guide must be read at its raw URL,
because the GitHub blob page renders chrome only, and `go.dev/doc/effective_go`
needs a browser user agent. The lane then script-checked all **114** quoted
fragments against the fetched pages: **0 unmatched**. The first run found ten
real defects — four quotes reconstructed from memory or from table rendering,
six quotations of a paraphrase — and all ten were replaced with the source's own
wording. That is the standard this harvest should be held to, and it is why the
style family's passages can be quoted verbatim in the shipped craft.

The lane also disclosed an overrun: **41 investigation calls against a 26-call
budget — fifteen over**, itemised in the report's "Method: tool calls used". The
work is sound; the overrun is recorded here rather than negotiated away, because
those fifteen calls bought the quote verification, which is the part of the
harvest that makes the passages safe to ship.

**Where no style rule was placed.** `practices.md`: its thirteen topics are
operational, not stylistic, so no row went there. Behaviour, concurrency, error
semantics and API shape belong to the feature family (§6.4).
### 6.4 The feature-usage family — what an authority says about using a feature

The feature family asks a different question from the other two: not "what does
the finished file look like" and not "how do the parts relate", but **"what does
the authority say about using this feature, what is the wrong use it names, from
which version, and which tool refuses it?"** The lane harvested it from twenty
authority pages across the five languages — the Python typing specification and
its best practices, the packaging guide, the tutorial and the Hitchhiker's
Guide; Java's Error Prone home and bug-patterns pages, `dev.java`'s virtual
threads and modules material, and the Google Java guide; Effective Go, the Go
memory model and the Uber Go guide; the TypeScript handbook's modules and
ESM/CJS-interop pages, the `tsconfig` reference and typescript-eslint's rules;
the Rust Book, the Rust API Guidelines' checklist and documentation chapters,
and Clippy. Every passage was fetched by the lane and confirmed present on the
page as fetched; a needle that was absent produced `none stated` or
`none named`, never a remembered quote.

**94 definitions**, counted by a scripted pass over the finished table:

| Language | Rows | enforced | observable | unenforceable | unengraded | carried | partial | missing |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Python | 16 | 3 | 13 | 0 | 0 | 0 | 4 | 12 |
| Java | 24 | 2 | 21 | 1 | 0 | 1 | 4 | 19 |
| Go | 20 | 3 | 15 | 1 | 1 | 3 | 8 | 9 |
| TypeScript | 18 | 13 | 4 | 1 | 0 | 3 | 5 | 10 |
| Rust | 16 | 3 | 12 | 1 | 0 | 1 | 11 | 4 |
| **Total** | **94** | **24** | **65** | **4** | **1** | **8** | **32** | **54** |

The row that is neither enforced nor observable nor unenforceable is **G20**: the
Uber topic was confirmed only as a section title in the fetched table of
contents, so its passage was never fetched and its content cannot be graded.

#### What this family adds that the other two do not

* **The clock.** Neither the style family nor the principles family says "this
  exists from version X, and before X the rule did not exist". Sixteen rows
  here carry a floor the authority states itself — Python 3.7 / 3.12 / 3.13 /
  3.14, Java 21 (with 20 as preview), Go 1.26, TypeScript 1.8 / 2.3 / 4.1 /
  4.3 / 4.4 / 5.0, Node v22 and v22.12.0, Rust 1.98.0. The craft files carry
  floors too, but a floor with no authority behind each number is an assertion;
  this family supplies the citation that makes the number checkable against a
  document.
* **The misuse, from the same sentence as the rule.** 70 of 94 rows carry the
  counter-idiom *the source itself names* — `from module import *`, `new
  BigDecimal(double)`, `Object.wait()` outside a loop, modifying a collection
  while iterating it, `Optional.of()` followed by a presence check, `len(s) == 0`
  versus `nil`, requiring a true ES module before Node v22, slicing a string at
  a byte offset that is not a character boundary. A rule **and** its wrong use,
  from one sentence of one document, is the strongest pairing in the whole
  harvest: a rule without its misuse is the sentence a reviewer writes anyway.
* **The tool the user already runs.** 34 rows name the tool that can refuse the
  violation — `tsc` (13), ESLint and its three rules (4), `cargo clippy` (2),
  `go build -race` (2), Error Prone (2), `go vet`, `rustc`, the Python type
  checkers, Hypothesis, `rustdoc`. The plugin need not run any of them: it can
  name a tool the project already runs. That is a different claim from "the
  plugin verifies this", and the report keeps the two apart.
* **The thinness.** This is the family the corpus is thinnest in: 54 of 94
  rules missing outright, 32 more only partially carried, against 8 the shipped
  craft already says. Style and principle text is comparatively well covered;
  the language-specific **mechanism** — the actual tool, the actual floor, the
  actual misuse — is not.

**The floor disagreement, recorded and not merged.** The Rust Book says its text
assumes Rust 1.98.0 (released 2026-08-20) with edition 2024, while
`skills/swarm-engineering/languages/rust.md` §1 declares `rust-version =
"1.85"`. The admission criterion is satisfied by both authorities. Row R1 records
the book and flags the disagreement; it does not resolve it, because the two are
about different artifacts — the book's examples against a crate's MSRV — and no
form of the criterion can tell them apart.

#### Where these 94 rows would land

Every row's placement is an address that exists in the pinned shape. The rows
touch **34 distinct language-file cells** (Python 6, Java 8, Go 7, TypeScript 5,
Rust 8 — the Go count includes one cell that points at two sections, `go.md §4 ·
§11`), plus `shared.md` §3.1 and §3.2, plus five `practices.md` topics (§1, §2,
§3, §7, §8). **No row needed a new numbered section, and no row reads "no home
— the shape must change."** That is a real contrast with the other two
families: the principles family has two rules with nowhere to stand (§5.5) and
the style family has one (the Rust "every item has a rustdoc example", §6.3).
The feature family fits the shipped shape completely.

One caveat on eight of those rows: `practices.md` **does not exist on disk**.
It is created by the design of record
(`.agents/designs/plugin-global-design.md` §3.2, the thirteen topic names), so a
placement cell naming a practice topic is an address *reserved by the design*,
not a section that exists today. Under the corpus as shipped, those eight rows
have no home; they need the practice topics written before they can land.

#### The enforcement reality

24 of 94 rows are `enforced`, 65 `observable`, 4 `unenforceable`, 1 ungraded.
The number that matters is the other one: **60 of 94 rows name no tool at all**
— the authority states the rule and a reader judges it. TypeScript is the only
language where enforcement dominates (13 of 18 rows), because the authority for
most of them is the compiler's own option reference; Python (3) and Rust (3) are
the opposite, their authorities stating rules a reader has to judge. And the
plugin's own harness cannot execute any of the five languages — `test/run.mjs`
runs on Node and the plugin ships zero dependencies — so every `enforced` grade
here describes **the user's project**, not this plugin.

#### The lane's evidence, and the gaps it left open

Three needle probes re-read a page whose extracted text did not carry the
expected string: the Error Prone home page (no `Experimental`), the Error
Prone bug-patterns page (which does carry it, and is where row J24 is
sourced), and the `tsconfig` reference, whose option descriptions are **not**
adjacent to the option names in the extracted text — which is why only the
passages confirmed in the earlier sweep are quoted. Four scripted counting
passes over the finished table produced the yields above; one earlier counting
script mis-grouped the placement cells and was replaced by the column-index pass
whose numbers are reported.

Three gaps are recorded rather than filled, and one of them is worth naming
here because it is the same shape as §2's counter-examples: **the JDK floor of
Error Prone** (no `JDK`, `Java 21`, `Java 8`, `Java 11` or `Java 17` string on
the fetched home page or the fetched README) and **the Python version marker on
the `ExceptionGroup` passage** (no `3.11` and no `New in version` on the fetched
tutorial page) could not be established from any fetched page. Neither was
filled from memory. Two Uber topics (`Copy Slices and Maps at Boundaries`,
`Channel Size is One or None`) were confirmed only as section titles in the
fetched table of contents, so they appear as names, never as quoted passages.

#### What an authority-backed feature rule still cannot do

The lane's four cases of an authority being insufficient are the feature
family's contribution to GDD-6:

1. **Two authorities, one craft statement, no tiebreaker.** The Rust Book and
   `rust.md` §1 both claim the floor; the criterion admits both and has no way
   to say which the craft should state.
2. **A house style is admitted next to a language specification.** The Uber Go
   Style Guide says "We aim for the code samples to be accurate for the two
   most recent minor versions of Go releases" and "Code running in production
   must avoid panics." Those are Uber's rules, published in Uber's repository — a
   company convention, not a Go project rule. Under "an authority states it", a
   company convention and the Go memory model enter the craft on the same
   footing.
3. **The refusing tool is not the tool the plugin runs.** Every `enforced` grade
   describes a refusal in the *user's* repository. The craft files are prose and
   are never compiled, linted, or type-checked by anything in this plugin.
4. **The counter-idiom can simply be absent.** 24 of 94 rows name no misuse,
   because the source names none — for example the Rust API Guidelines' "C-
   VALIDATE" ("Functions validate their arguments"). For those rows the family
   cannot supply the misuse half of a definition, and no amount of citation
   will.

#### The lane's bound, and how the delivery went

Recorded because the brief's bound is part of the evidence: the lane assembled
78 rows and then took roughly ninety minutes to write the file, during which it
was steered twice — once for status, once for a chunked write. The file landed
in pieces (the first write carried the header, the authority table and the
Python rows; the rest was appended per language) and the finished report holds
**94** rows — more than the lane had assembled, because it kept expanding while
writing. The lane reported pages fetched, not tool calls, so its call count is
not tallied: the overrun is recorded here as an observed fact rather than
itemised as the style lane's was.


## 7. The choices on the table

The request asks for the definitions and examples to be harvested; the design
question that follows is **where they enter the plugin**. Four coherent shapes,
in increasing order of change. The harvest sizes them; the user chooses.

**Option A — no shape change.** Every harvested definition lands in an existing
cell: the language section whose topic it is, one of the twelve shared pieces,
or one of the thirteen `practices.md` topics. Cheapest, and it keeps the pinned
titles and the craft-map untouched. Cost: the same principle is written five
times (once per language file) with no single place that says what it is or
where it came from — the duplication G3 ("one policy, one source") exists to
remove.
**What the harvest says about A.** The shape is sufficient for **13 of the 16**
principles, not for all of them: the realization matrix gave every one an
address (§5.1), and the principles lane found two with **no home — the shape must
change** (KISS and YAGNI, §5.5). The style family adds a third: the Rust API
Guidelines' "every rule has a rustdoc example" has no cell either, because the
corpus ships zero fenced code blocks (§6.3). So A's cost is not only duplication:
three rules cannot land without a new address — and if the shape has to change
for three, it should change once.

The feature family agrees with that reading from the other side: all **94** of its
rows have an existing address — 34 language-file cells, two `shared.md` pieces
and five `practices.md` topics — and **not one** needs a new numbered section or
reads "no home". The exception is a file, not a section: `practices.md` does not
exist on disk, so eight rows name an address the design reserves but the corpus
does not yet have (§6.4). So the shape's shortfall is now precisely located:
**two principles, one style rule, one missing document** — and a shape change
that covers the document covers the other three.

**Option B — a cross-cutting principles layer (one policy, one source).** A new
document states each cross-language rule once: the principle, its authority and
passage, the checkability grade, and pointers to the per-language realization in
§1/§2/§16 of the five language files. The language files keep only what is
language-specific. This is the shape the classic-principles family actually
wants, and it is the one that makes the provenance auditable — a reader can
check one table instead of five files. Cost, measured: the plugin registers **ten** skills today,
(`swarm-engineering` plus four shared/role crafts plus five language crafts),
and the registration counts are hard literals: `test/skill-stamp.test.mjs:158,197,210,223`
assert `10 / 20 / 30 / 40` and `:198-199` index `registrations[10]`, so an eleventh
registered family moves them to `11 / 21 / 31 / 41` and the index to
`registrations[11]`. The same enumeration is repeated in
`test/render-prompt.test.mjs:680`, `test/method-report.md:58-59` and `:1151`,
and the craft index in `README.md:45-46,59`; `craft/craft-map.json` gains a
family and `craft/inject.mjs` routes it;
`skills/swarm-engineering/swarm-engineering.md:672-674` names the families a
lane must load. That is the "eleven pins" the design of record section 1.6
counts, and it is the real cost of Option B.
**What the harvest says about B.** The harvest does **not** force B: F-4 found
the shape forbids nothing for this family. B is worth its price if the
priority is one policy one source and an auditable provenance table — the
matrix's eighty rows are already written, and a shipped, gated table would turn
them from a report into a check.


The feature family does not want B. Its 94 rules are language-specific by
construction — each is about a feature of one language, with that feature's
floor and that feature's tool — and they belong in the language file whose
topic they are. B is for the sixteen cross-language principles, and the harvest
supports it there for a reason the feature family makes visible: **only the
principles family has rules that would otherwise be written five times**.

**Option C — a worked-examples layer.** The corpus ships **no fenced code
blocks at all**: every snippet today is an inline one-liner inside a bullet. The
harvest's examples are the natural seed for the third craft layer the design of
record proposes (§3.6, G7) — good/bad pairs, each with its authority, bounded,
gated and asked for. Cost: the corpus's size discipline (`maxSections: 5`,
`maxChars: 6000` per section) has to be revisited, and every example needs a
licence decision — which §3 has already answered for four of the five source
families.
**What the harvest says about C.** The census measured the raw material: **zero
fenced code blocks** and 529 inline worked examples across 809 rules; the
realization matrix alone carries roughly 200 quoted authority passages, and the
style and feature-usage lanes carry more. PEP 8's machine-readable good/bad
blocks (§3.1) are the seed of the format, and the corpus's own examples are
the corpus's examples.


The feature family adds almost nothing to C's raw material — **none of its 94
rows used the worked-example slot** — and that absence is itself the finding: a
feature rule is a rule plus its misuse, and the misuse is a program, not a
snippet. The seed of C is the principles family and the style family, and PEP
8's machine-readable good/bad blocks (§3.1).

**Option D — harvest only.** The reports become the deliverable and the corpus
does not change this round. The measurements stand (the corpus census says what
is sourced and what is editorial today) and the next round starts from facts
rather than from a hunch. Cost: the gap the harvest was aimed at — no
classic-principles coverage anywhere in nine craft files — stays open.

These are not exclusive: B and C can land together, and A is the floor under
all of them (each option still fills the existing cells).

---

### 7.1 B against C, side by side

The request asks for the comparison, so here it is with the costs measured
rather than asserted. One framing first, because it decides what the comparison
is: **B and C are not substitutes.** B is a *language-neutral policy* layer — the
rule stated once, with its authority. C is a *per-language demonstration* layer
— the rule shown, in code, bound to an address. The design of record already
says how they fit: its own table for "SOLID, concretely" lists the missing parts
as "the policy, the per-language realisation, the example" (design §3.6) — the
policy is B, the example is C, and the per-language bullet is the cell both
point into.

| | **B — a cross-cutting principles layer** | **C — a worked-examples layer** |
| --- | --- | --- |
| What ships | the 16 principles named once, each with its authority, passage, grade and pointers into §1/§2/§16 of the five language files | good/bad example blocks, one per rule family, bound to a rule id, addressed `<language>#<number>^` |
| Volume | 16 rules plus a table; the corpus already carries 8 of the 16 as bullets (3 yes, 5 partly — §6.2) and the other 8 are new text | at most **30** examples (6 per language file), ≤12 lines each, ≤1200 characters each, ≤1800 per file — the corpus grows by at most 20% (the five files are 8852–11013 characters today) |
| Where the text lives | a new document family (expensive) or a section of `practices.md` (cheap — but `practices.md` does not exist on disk) | inside the five language files, example blocks only |
| Pins moved | the **eleven pins of §1.6** in lockstep (the design's own words for G2, the first new family), the registration literals `10 / 20 / 30 / 40 → 11 / 21 / 31 / 41`, the craft-map family, the inject routing, the README index row, `render-prompt.test.mjs:680`, `method-report.md:58-59` and `:1151`, and the lane-loading list at `swarm-engineering.md:672-674` | **none of §1.6** — the design says so for G7, with one recorded exception: the markdown parsers must become fence-aware (`test/method.test.mjs:278-292` `blocks`, `:299` `bullets`) |
| New tests | none required by the shape — the gate cannot see prose (`plugin-global-design.md:234`) | a new `test/craft-examples.test.mjs`, plus the address-form check in `craft-inject.test.mjs` |
| Depends on | G2, if it takes the cheap form: `practices.md` must exist first | G1 (an example may only demonstrate a rule that exists and is true) and G2 for the dependency-direction example |
| Card cost at runtime | a new family loads on demand, but its sections compete for the same card-wide budget (`maxSections: 5`, `maxChars: 6000`) | **zero** — examples are not on the card; the card stays the rule set and the example arrives when the lane asks for it |
| Can the gate prove it | no. The only instrument would be the `craft-duplication` check, which does not exist yet | partly. It can prove an example is well-formed, declared, bound to a rule in the same section, free of placeholders and inside its caps. It **cannot prove an example is correct**: Python, Java, Go and Rust cannot be executed in this plugin (zero dependencies, Node only). Correctness is a lane re-verifying against each language's documentation — a periodic verification, not a CI |
| Raw material | the matrix's 80 rows are already written; the corpus needs an authority column, not more prose (§6.2) | strong in the style family (59 rows each carry the source's own example, and PEP 8's good/bad blocks are the format ready-made) and in the corpus's own 529 inline examples; **zero** from the feature family (0 of 94 rows used the example slot — "the misuse is a program, not a snippet"), and none from the principles family (13 of its 16 rows are Wikipedia prose) |
| What it fixes | the provenance gap (every one of the corpus's eight statements of this family is `editorial`); the two homeless principles (KISS, YAGNI) get an address | the corpus's "show it" gap: **zero** fenced blocks, 529 inline one-liners, no worked example of a whole function, an error path or a comment — and it creates the address the third homeless rule needs (the Rust API Guidelines' "every item has a rustdoc example") |
| What it does not fix | it adds no example, and 13 of its 16 authority rows would be restatements: a table that cites Wikipedia as the corpus's authority is the failure mode this criterion exists to prevent | it adds no authority: the sixteen principles stay editorial, and a new example is new prose that can drift from the rule it demonstrates |

**The cost asymmetry, in one line.** C is a Medium round that moves no pin. B in
its new-family form is a Medium round that moves all eleven plus the
registration literals; B in its cheap form is blocked behind G2 until
`practices.md` exists.

**The ordering, from the design's own §4.1.** G1 → G2 → G3 are sequential, and
G7 follows G1 and G2 — "an example may only demonstrate a rule that exists and
is true" — and touches the same language files as G1, so it cannot run beside
it. Both B and C sit after G1 for the same reason: an example may not
demonstrate a rule that is still wrong, and a principle may not be named once if
the realizations it points at are still wrong.

**The recommendation.** C first, then B in its cheap form. If the choice is one,
C: it is already designed, priced and accepted (G7); it adds content the corpus
does not have at all rather than reorganising content it has; it closes one of
the three no-home rules by construction; and its caps bound it. B is worth its
price second — and when it lands, its authority column must keep the
`restatement` label honest (three primaries, thirteen restatements, §5.2),
because a principles table that cites Wikipedia is the corpus laundering a
restatement into a policy.

**A correction to this report's own §7.** The Option A annotation attributes the
five-fold duplication to G3 ("one policy, one source"). Read against the design
of record, G3 is a different thing: it owns `prompt-overlay.md` §7.0,
`swarm-engineering.md` §2.7 and `shared.md` §4, and it makes the overlay's full
text and the skill's summary agree — it removes the *carrier policy's*
duplication, not a principle written five times. The duplication argument
itself is also not measured: the census counts 68 classic-family bullets across
the nine craft files but does not count how many are one rule stated repeatedly.
B's case rests on the provenance column and the two homeless principles, not on
a duplication count this report has not made.

### 7.2 The decision

The user compared B against C and chose **C** (m06724). Verbatim (m06724): "I think everything should in the plugin as a text description, so the C is better?"

That reading agrees with C as the design already priced it: a worked example **is** text — a fenced code block inside the language file the plugin already ships, carrying its rule, its version floor and its authority URL. Not a separate registry, not a tool, not a new document family.

**What the pick settles.** The shape of the layer: the examples are text in the five language craft files, and the mechanism around them — a fence-aware parser, the declaration table in `craft/craft-map.json`, the `craft-examples` gate, and the `<language>#<section>^` address form — is the design's round G7, already costed in §3.6 and §4.

**What the pick does not settle.** It does not retire B. The sixteen authority rows (three primaries, thirteen restatements) and the two homeless principles (§5.5) still have no home, and the cheap form of B — a practices section — needs `practices.md`, which the design's G2 creates and which does not exist on disk.

**The one example that waits.** The design puts "dependency direction and substitutability" in the fourteenth section of `practices.md`, so the SOLID example is deferred to G2. The examples that ship demonstrate rules that already exist in the five language files (G1 has landed; the six wrong rules are fixed).

The requirement set of record is `.agents/requirements/g7-worked-examples.md`; the board carries task-31 (the mechanism) and task-32…task-36 (the five language files).

## 8. What is not covered here

Stated so that no reader mistakes silence for a finding.

**Not decided here.** Whether the corpus should ship a third "principles"
document family or fold the classic principles into `shared.md` — that is the
choice the request asks for, and it is deliberately left open (§7).

**Not established.** The licence terms of the sources §3 could not verify; whether
any particular harvested rule is *correct* for a given codebase; the runtime
behaviour of the tools named in the rows; and the corpus-wide authority
coverage, which is §4's census number, not any lane's own count.

**Not harvested.** The feature lane mined one batch per language and did not
open: the Java Language Specification and the Java API documentation, the Python
Language Reference, the Go language specification and its generics rules, Rust's
`unsafe` guidelines, `tokio` and `asyncio`, and the benchmarking authorities
(JMH, `criterion`). Every one of those is reachable; the lane's scope was the
corpus's section shape and the three sub-families it had to cover — floors,
tools, counter-idioms. The style lane did not mine the languages' own test or
build conventions. The principles lane did not instantiate the sixteen per
language — that was the realization matrix's job (§5.1) — and it could not
reach the primaries for SRP, OCP, ISP, DIP, separation of concerns, information
hiding, composition over inheritance, DRY, KISS, fail fast or explicit
contracts: Uncle Bob's and Martin's SOLID articles, Dijkstra's EWD447, Parnas
1972 and Meyer 1988 are unreachable or are books, and the report says so with
the HTTP status of each attempt (§5.2).

**Not measured.** How much of the corpus would improve if the missing rows
landed — no lane claims a corpus improvement, because the corpus has no
authority column today and the "before" figure has to be §4's.

**Not finished cleanly.** The feature lane's report took roughly ninety minutes
to land and was steered twice; its own call count was not tallied, so its
overrun is recorded as an observed fact rather than itemised the way the style
lane's was (§6.3, §6.4).
