# The classic-principles family: what the authorities state

Lane: CLASSIC DEVELOPMENT PRINCIPLES. Scope: the classic object-design and
engineering principles (the seed list below), what an **authority** says about
each of them, what each one actually requires, who can refuse a violation, and
where — if anywhere — the plugin could carry it.

Nothing in this report was written from memory. Every quoted passage was taken
from a page this lane fetched and read, and every row carries the HTTP status of
that fetch. Where a canonical primary could not be reached, the row says so and
names the failed URLs; it does not fill the gap from recall.

Seed list covered (16): SRP, OCP, LSP, ISP, DIP, separation of concerns,
information hiding, composition over inheritance, DRY, KISS, YAGNI, fail fast,
make illegal states unrepresentable, parse don't validate, principle of least
privilege, explicit contracts over implicit behaviour.

---

## Method

- **Where the sources came from.** Two kinds: the plugin's own files (read
  only), and external authorities fetched over the network. Fetching an
  authority is not a read of a repository path and is not charged to the
  target list.
- **Network path.** `web_fetch` fails on this host (`TypeError: fetch failed`
  for every https URL tried), so every authority was fetched with
  `Invoke-WebRequest` in `pwsh` through the local proxy
  `http://127.0.0.1:7890`, with a direct fallback. Statuses below are the real
  responses, not assumptions.
- **Extraction.** Wikipedia was read through its API
  (`action=query&prop=extracts&explaintext=1&format=json&titles=<TITLE>`) so
  the text is plain, then the JSON was parsed and the `extract` field taken.
  Other pages were tag-stripped. Every printed passage was searched
  case-insensitively and copied back **from the fetched bytes**; the first
  pass used a case-sensitive search and silently missed "fail fast" on two
  200 responses — the two rows affected were re-fetched.
- **Two authority classes this lane cannot quote.** JavaScript-rendered pages
  (Microsoft Learn's design guidelines, NIST's glossary term page) return 200
  but their body is a navigation shell; and PDFs (NIST SP 800-53 Rev. 5) return
  200 but arrive as bytes with no text extractor in this lane. Both are
  reported as *fetched, content not quotable*, not as sources.
- **What "checkable" means here.** It is a reported attribute, never the
  filter for admitting a principle. Grades used below: **A** — a machine can
  refuse the violation in the hosted project; **B** — a tool can *signal* it
  (lint, duplication counter, review) but not refuse it; **C** — judgement only,
  no instrument.
- **Placement cells** are restricted to the allowed vocabulary: a section
  number 1–19 of a named language file; a `shared.md` piece (§3.1–§3.12); one
  of the thirteen proposed `practices.md` topics; a worked-example slot; or
  "no home — the shape must change".

---

## The table

### Index

| # | Principle | Authority (name · URL) | HTTP | Primary or restatement | Grade | Placement cell |
|---|---|---|---|---|---|---|
| 1 | Single responsibility (SRP) | Wikipedia *SOLID* · `en.wikipedia.org/w/api.php?...&titles=SOLID` | 200 | restatement | B | `shared.md` §3.1 |
| 2 | Open–closed (OCP) | Wikipedia *SOLID*; Wikipedia *Open–closed principle* · `...&titles=Open%E2%80%93closed_principle` | 200 / 200 | restatement | B | `shared.md` §3.1 |
| 3 | Liskov substitution (LSP) | Wikipedia *Liskov substitution principle* · `...&titles=Liskov_substitution_principle` | 200 | primary wording carried | A/B | `shared.md` §3.2 |
| 4 | Interface segregation (ISP) | Wikipedia *SOLID* | 200 | restatement | B | `shared.md` §3.2 |
| 5 | Dependency inversion (DIP) | Wikipedia *SOLID* | 200 | restatement | B | `shared.md` §3.1 |
| 6 | Separation of concerns | Wikipedia *Separation of concerns*; EWD archive index · `cs.utexas.edu/~EWD/index04xx.html` | 200 / 200 | restatement; primary manuscript 404 | C | `shared.md` §3.1 |
| 7 | Information hiding | Wikipedia *Information hiding* | 200 | restatement (Parnas 403) | B | `shared.md` §3.1 |
| 8 | Composition over inheritance | Wikipedia *Composition over inheritance* | 200 | restatement | C | language file §3 (all five) |
| 9 | DRY | Wikipedia *Don't repeat yourself*; Pragmatic Programmer (publisher page) | 200 / 200 | restatement | B | `shared.md` §3.1 |
| 10 | KISS | Wikipedia *KISS principle* | 200 | restatement | C | **no home — the shape must change** |
| 11 | YAGNI | Wikipedia *You aren't gonna need it* | 200 | restatement | C | **no home — the shape must change** |
| 12 | Fail fast | Wikipedia *Fail-fast system* | 200 | restatement | B | `shared.md` §3.3 |
| 13 | Make illegal states unrepresentable | Rust API Guidelines (checklist; type-safety chapter) | 200 / 200 | primary (Rust project) | A | `shared.md` §3.2 |
| 14 | Parse, don't validate | OWASP *Input Validation Cheat Sheet* | 200 | primary (OWASP) | A | `shared.md` §3.2 + §3.7 |
| 15 | Principle of least privilege | Wikipedia *Principle of least privilege*; NIST SP 800-53 Rev. 5 (PDF) | 200 / 200 | restatement; primary PDF unquotable | A | `shared.md` §3.10 |
| 16 | Explicit contracts over implicit behaviour | PEP 20; Wikipedia *Design by contract*; Pragmatic Programmer TOC | 200 / 200 / 200 | restatements | A/B | `shared.md` §3.2 |

### 1. Single responsibility principle (SRP)

- **Authority.** Wikipedia, *SOLID* —
  `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&titles=SOLID`
  — **HTTP 200**.
- **Quoted passage.** "The single-responsibility principle (SRP) states that
  there should never be more than one reason for a class to change. In other
  words, every class should have only one responsibility."
- **What the requirement actually is.** One *reason to change* per unit. The
  unit of the requirement is a change request, not a function and not a file.
- **Enforcement story.** In the plugin: none — the plugin ships no lint, type
  check or CI (`plugin-global-design.md:233` "Static analysis | none (no lint,
  format, type check, CI)") and its gate cannot see prose content
  (`plugin-global-design.md:234`). The only instrument is the lane that reads
  the rule. In the hosted project: a complexity or responsibility heuristic can
  *signal* it; no tool decides "one reason to change".
- **Misapplication trap.** "One reason to change" is not "one function" and not
  "one topic per file". A module can have a single reason and still be a god
  module; a file per concern is SoC, not SRP. The Wikipedia page also adds an
  "Importance" gloss ("Testability: It's easier to write unit tests for classes
  with a single focus.") that is the encyclopedia's commentary, not the
  principle — a craft bullet that quotes the gloss as the rule is quoting a
  commentary.
- **Checkability.** **B** — signal, not refusal.
- **Placement cell.** `shared.md` §3.1 — and it is **already there, unsourced**:
  `skills/swarm-engineering/shared.md:100-101` "A module has one reason to
  change. If you cannot name that reason in a sentence, the module is two
  modules." What is missing is the authority and the trap, not a location.

### 2. Open–closed principle (OCP)

- **Authority.** Wikipedia, *SOLID* (above) and Wikipedia,
  *Open–closed principle* —
  `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&titles=Open%E2%80%93closed_principle`
  — **HTTP 200** for both.
- **Quoted passages.** "The open–closed principle (OCP) states that software
  entities should be open for extension, but closed for modification."
  And: "The name open–closed principle has been used in two ways. Both ways use
  generalizations (for instance, inheritance or delegate functions) to resolve
  the apparent dilemma, but the goals, techniques, and results are different."
  And on origin: "Bertrand Meyer is generally credited for having originated the
  term open–closed principle, which appeared in his 1988 book
  Object-Oriented Software Construction."
  And on the older sense: "A module will be said to be open if it is still
  available for extension. For example, it should be possible to add fields to
  the data structures it contains, or new elements to the set of functions it
  performs."
- **What the requirement actually is.** Extension happens without editing the
  extended thing. The page's two senses differ: Meyer's is about *modules*
  staying extensible, Martin's (the one in the SOLID set) is about *software
  entities* being closed for modification.
- **Enforcement story.** Plugin: none. Hosted project: a *mechanism* for
  extension points is machine-checkable — Rust's API Guidelines state "Sealed
  traits protect against downstream implementations ( C-SEALED )"
  (`https://rust-lang.github.io/api-guidelines/checklist.html`, HTTP 200) — but
  "closed for modification" as an intent is not machine-checked.
- **Misapplication trap.** Writing the rule from the acronym alone produces
  "add a subclass, never edit the base", which the source explicitly does not
  say, and mixing it with Meyer's module sense, which the same page warns
  produces "the goals, techniques, and results are different".
- **Checkability.** **B**.
- **Placement cell.** `shared.md` §3.1 (module boundaries), with the
  language-specific mechanism (sealed trait, sealed interface, private
  constructor) instantiating in the language files' §3.

### 3. Liskov substitution principle (LSP)

- **Authority.** Wikipedia, *Liskov substitution principle* —
  `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&titles=Liskov_substitution_principle`
  — **HTTP 200**. This page carries the 1994 paper's own wording.
- **Quoted passages.** "The Liskov substitution principle (LSP) is a particular
  definition of a subtyping relation, called strong behavioral subtyping, that
  was initially introduced by Barbara Liskov in a 1987 conference keynote
  address titled Data abstraction and hierarchy."
  "That is, if S subtypes T, what holds for T-objects holds for S-objects."
  And the paper's formal statement, which the fetched page renders with
  U+2060 word-joiner characters around the variables: "Subtype Requirement:
  Let ϕ(x) be a property provable about objects x of type T. Then ϕ(y) should
  be true for objects y of type S where S is a subtype of T."
  And the constraint the one-line slogan drops: "In the same paper, Liskov and
  Wing detailed their notion of behavioral subtyping in an extension of Hoare
  logic, which bears a certain resemblance to Bertrand Meyer's design by
  contract in that it considers the interaction of subtyping with
  preconditions, postconditions and invariants."
- **What the requirement actually is.** A subtype must be usable wherever the
  supertype is used — a property of the *type relation*, not a style rule.
- **Enforcement story.** Plugin: none. Hosted project: in a language with
  checked traits/interfaces the compiler refuses a subtype that violates the
  contract (**A**); the behavioural half — what the program does with the
  value — is only reachable by a test (**B**).
- **Misapplication trap.** The slogan "subclasses must not break the parent
  contract" is a weaker and vaguer rule than the paper's: the paper constrains
  preconditions and postconditions as well. A craft bullet built from the
  slogan alone will accept a subtype that strengthens a precondition, which the
  source rules out.
- **Checkability.** **A/B**.
- **Placement cell.** `shared.md` §3.2 (types and contracts), instantiating in
  the language files' §2 (typing).

### 4. Interface segregation principle (ISP)

- **Authority.** Wikipedia, *SOLID* — **HTTP 200**.
- **Quoted passage.** "The interface segregation principle (ISP) states that
  clients should not be forced to depend upon interface methods that they do
  not use."
- **What the requirement actually is.** The unit is *the client*: a client
  that uses none of an interface's methods must not be made to depend on it.
- **Enforcement story.** Plugin: none. Hosted project: the size of an interface
  is countable (**B**); "this client does not use these methods" is a design
  fact a reviewer or an API lint has to judge.
- **Misapplication trap.** The rule is conditional on the client ("that they do
  not use"). Turned into "keep interfaces small" it becomes false advice: an
  interface whose every method is used by every client is not a violation, and
  splitting it anyway trades one coupling for another.
- **Checkability.** **B**.
- **Placement cell.** `shared.md` §3.2.

### 5. Dependency inversion principle (DIP)

- **Authority.** Wikipedia, *SOLID* — **HTTP 200**.
- **Quoted passage.** "The dependency inversion principle (DIP) states that one
  should depend upon abstractions, not concretes."
- **What the requirement actually is.** The dependency arrow points at the
  abstraction. The page adds its own gloss: "Loose coupling: Reduces
  dependencies between modules, making the code more flexible and easier to
  test." (encyclopedia commentary, not the principle).
- **Enforcement story.** Plugin: none. Hosted project: a dependency-direction
  or cycle check can refuse a cycle (**B**); the plugin already owns a
  cycle rule at `shared.md:104-105` — "No cycles. A cycle means the shared
  concept sits at the wrong level: move it down until the dependency points one
  way." — but it does not say *depend on the abstraction*.
- **Misapplication trap.** Read literally, "never depend on a concrete" has no
  answer for where concretes are bound; the source says nothing about a
  composition root, and a rule that forbids naming a concrete type anywhere
  produces code no one can write. The trap is turning a direction rule into an
  absolute ban.
- **Checkability.** **B**.
- **Placement cell.** `shared.md` §3.1 (next to the cycle rule at
  `shared.md:104-105`).

### 6. Separation of concerns (SoC)

- **Authority.** Wikipedia, *Separation of concerns* —
  `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&titles=Separation_of_concerns`
  — **HTTP 200**. Primary lead: the E.W. Dijkstra Archive's own index —
  `https://www.cs.utexas.edu/~EWD/index04xx.html` — **HTTP 200**, listing
  "447 286 On the role of scientific thought EWD447.html".
- **Quoted passages.** "Edsger W. Dijkstra in his 1974 paper "On the Role of
  Scientific Thought", coined the term separation of concerns in relation to
  software qualities such as correctness and efficiency."
  "Carlo Ghezzi in his book "Fundamentals of software engineering" promotes
  Separation Of Concerns as the primary way to tackle the inherited complexity
  in software production."
  "Philippe Kruchten in his article "Architectural Blueprints—The "4+1" View
  Model of Software Architecture" used a model composed of five main views to
  address large architectures, essentially this is a view-based separation of
  concerns, where each view focuses on a different aspect of the architecture."
  And the widening: "…the principle of Separation of concerns is broader. For
  example, separating requirements analysis from implementation in a project
  timeline, or separating functional from non-functional requirements in a
  specification, are valid forms of separation of concerns that do not
  necessarily require a modular design."
- **What the requirement actually is.** Different concerns are reasoned about
  separately so that each can change for its own reason. The source is explicit
  that this is *not* the same as modular design.
- **Enforcement story.** Plugin: none. Hosted project: no instrument decides
  what a concern is; file-per-topic is a convention a linter can partly police
  (**C**, leaning B).
- **Misapplication trap.** "One file per topic" — a file layout rule — is not
  the principle; the source's own examples (requirements vs implementation) are
  not about files at all. A craft rule written as a file-naming rule teaches
  the wrong thing.
- **Checkability.** **C**.
- **Placement cell.** `shared.md` §3.1.

### 7. Information hiding

- **Authority.** Wikipedia, *Information hiding* —
  `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&titles=Information_hiding`
  — **HTTP 200**. The primary, Parnas 1972, was **HTTP 403** at
  `https://dl.acm.org/doi/10.1145/361598.361611` (bot-blocked, not absent).
- **Quoted passage.** "The concept of information hiding was first described by
  David Parnas in 1972."
  The page also distinguishes the senses: "In the more concrete setting of an
  object-oriented programming language, the notion is used to mean either an
  information hiding mechanism, a bundling mechanism, or the combination of the
  two."
- **What the requirement actually is.** A module's design should hide the
  decisions most likely to change behind an interface that is unlikely to
  change. The authority available states the origin and the senses; the
  sentence about decisions was **not** quotable here because the primary is
  blocked.
- **Enforcement story.** Plugin: none. Hosted project: visibility is
  machine-checkable — Rust's API Guidelines state "Structs have private fields
  ( C-STRUCT-PRIVATE )" and "Newtypes encapsulate implementation details
  ( C-NEWTYPE-HIDE )" (checklist page, HTTP 200) — but *which* information to
  hide is judgement (**B**).
- **Misapplication trap.** Reducing the principle to access modifiers.
  Parnas's point is about the *design* behind the interface, and the page
  explicitly separates "information hiding mechanism, a bundling mechanism, or
  the combination of the two".
- **Checkability.** **B**.
- **Placement cell.** `shared.md` §3.1 — with `shared.md:102-103` already
  carrying a related but different rule ("Depend on the public name of a
  neighbour, never on its internals.").

### 8. Composition over inheritance

- **Authority.** Wikipedia, *Composition over inheritance* —
  `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&titles=Composition_over_inheritance`
  — **HTTP 200**. Microsoft Learn's *Framework Design Guidelines* pages
  (`.../designing-for-extensibility`, `.../common-design-patterns`) return
  **HTTP 200** but their bodies are a navigation shell — content not quotable.
- **Quoted passages.** "In object-oriented programming, composition over
  inheritance (sometimes composition with forwarding or composite reuse) is a
  common design pattern that tries to achieve code reuse without requiring
  inheritance. Instead of having two child classes inherit functionality from a
  common parent, composition simulates inheritance by having the children
  include a copy of a "pseudo-parent" class as a field, which implements the
  functionality common to the two classes. Then, methods that would have been
  called on the child are instead called on the pseudo-parent, a technique
  called method forwarding."
  And the caution: "However, many problems that are easily solved with
  inheritance are difficult to solve using only composition; as a result,
  inheritance and object composition typically work hand-in-hand, as discussed
  in the book Design Patterns (1994)."
- **What the requirement actually is.** A reuse strategy that does not put the
  child into the parent's type, with *method forwarding* as the mechanism that
  recovers the parent's surface.
- **Enforcement story.** Plugin: none. Hosted project: no tool decides whether
  a hierarchy should exist; at most a review sees the hierarchy (**C**).
- **Misapplication trap.** "Never inherit" — the source says the opposite
  about workability and says the two "typically work hand-in-hand". A craft
  rule that forbids inheritance removes the most natural modelling tool in
  Java, Python, TypeScript and Go alike, and will be routed around.
- **Checkability.** **C**.
- **Placement cell.** the language files' **§3 (data modelling)** — this is the
  only principle in the family that is genuinely language-shaped (records and
  sealed interfaces in Java, dataclasses and enums in Python, `enum`/`struct`
  in Rust, interfaces and embedding in Go, discriminated unions in TypeScript).

### 9. Don't repeat yourself (DRY)

- **Authority.** Wikipedia, *Don't repeat yourself* —
  `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&titles=Don%27t_repeat_yourself`
  — **HTTP 200**; and the publisher's page for the book that formulated it,
  `https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/`
  — **HTTP 200**, whose table of contents carries the chapter
  "DRY&mdash;The Evils of Duplication" (the raw page keeps the HTML entity).
- **Quoted passages.** "The DRY principle is stated as "Every piece of
  knowledge must have a single, unambiguous, authoritative representation
  within a system". The principle has been formulated by Andy Hunt and Dave
  Thomas in their book The Pragmatic Programmer. They apply it quite broadly to
  include database schemas, test plans, the build system, even documentation."
  And: "When the DRY principle is applied successfully, a modification of any
  single element of a system does not require a change in other logically
  unrelated elements."
  And the sub-case: "A particular case of DRY is the single choice principle.
  It was defined by Bertrand Meyer as:".
- **What the requirement actually is.** One authoritative representation per
  piece of **knowledge**, so that a change lands in one place. The unit is
  knowledge, not text.
- **Enforcement story.** Plugin: none. Hosted project: duplication counters
  signal, they do not refuse (**B**).
- **Misapplication trap.** Two, and the plugin has met both. (a) Mechanically
  merging repeated *text* that encodes different knowledge — the classic
  wrong application. (b) The plugin's own mirror image: `shared.md` §4
  restates every language file's rules, and the design records that as
  "Duplication | `shared.md` §4 restates each language file's own rules (2716
  chars) | mixed" (`plugin-global-design.md:235`) — which is duplication
  *without* a single authoritative representation.
- **Checkability.** **B**.
- **Placement cell.** `shared.md` §3.1 (the "one reason / one home" family);
  the worked-example slot is where a "same rule, two languages" example
  belongs.

### 10. KISS

- **Authority.** Wikipedia, *KISS principle* —
  `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&titles=KISS_principle`
  — **HTTP 200**.
- **Quoted passages.** "KISS ("Keep it simple, stupid") is a design principle
  first noted by the U.S. Navy in 1960. First seen partly in American English
  by at least 1938, KISS implies that simplicity should be a design goal. The
  phrase has been associated with aircraft engineer Kelly Johnson. The term
  "KISS principle" was in popular use by 1970."
  And on origin: "The acronym "Keep it simple, stupid" was reportedly coined by
  Kelly Johnson, lead engineer at the Lockheed Skunk Works (creators of the
  Lockheed U-2 and SR-71 Blackbird spy planes, among many others). However, the
  variant "Keep it Short and Simple" is attested from a 1938 issue of the
  Minneapolis Star."
- **What the requirement actually is.** Simplicity is a design *goal* to be
  chosen, not a rule with a threshold. The source's own wording is careful
  ("reportedly coined"), which is itself part of the lesson.
- **Enforcement story.** Plugin: none; no hosted tool either (**C**).
- **Misapplication trap.** KISS used to justify removing a needed
  abstraction, and the "stupid" variant used as an insult inside a review
  comment. The source records that Johnson wrote "Keep it simple stupid" (no
  comma) — the phrase is a slogan, and the authority it has is precisely that
  it carries no checkable condition.
- **Checkability.** **C**.
- **Placement cell.** **no home — the shape must change** (see below).

### 11. YAGNI

- **Authority.** Wikipedia, *You aren't gonna need it* —
  `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&titles=You_aren%27t_gonna_need_it`
  — **HTTP 200**. (The title `YAGNI` returns **HTTP 200** with an *empty*
  extract — the page has no plain-text body; that empty fetch is a dead end,
  not a source.)
- **Quoted passages.** ""You aren't gonna need it" (YAGNI) is a principle
  which arose from extreme programming (XP) that states a programmer should
  not add functionality until deemed necessary."
  "Ron Jeffries, a co-founder of XP, explained the philosophy: "Always
  implement things when you actually need them, never when you just foresee that
  you [will] need them.""
  And the precondition: "YAGNI is a principle behind the XP practice of "do the
  simplest thing that could possibly work" (DTSTTCPW). It is meant to be used
  in combination with several other practices, such as continuous refactoring,
  continuous automated unit testing, and continuous integration. Used without
  continuous refactoring, it could lead to disorganized code and massive
  rework, known as technical debt. YAGNI's dependency on supporting practices
  is part of the original definition of XP."
- **What the requirement actually is.** Build what is needed now — *and* keep
  the capacity to change what you built. The source is explicit that YAGNI
  without continuous refactoring produces technical debt, i.e. it is a
  conditional rule.
- **Enforcement story.** Plugin: none; no hosted tool (**C**).
- **Misapplication trap.** Quoting YAGNI without its preconditions. The source
  makes the dependency explicit, so a craft bullet that says only "do not build
  what you do not need" is a quote with the dangerous half removed — and it is
  exactly the half that turns a deferred decision into a rewrite.
- **Checkability.** **C**.
- **Placement cell.** **no home — the shape must change** (see below).

### 12. Fail fast

- **Authority.** Wikipedia, *Fail-fast system* —
  `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&titles=Fail-fast_system`
  — **HTTP 200**. (The title `Fail-fast` returns **HTTP 200** with an empty
  extract — no such article.)
- **Quoted passages.** "In systems design, a fail-fast system is one that
  immediately reports at its interface any condition that is likely to indicate
  a failure. Fail-fast systems are usually designed to stop normal operation
  rather than attempt to continue a possibly flawed process."
  "The responsibility of a fail-fast module is detecting errors, and then
  letting the next-highest level of the system handle them."
  And the policy framing: "Fail-fast architectures are based on an error
  handling policy where any detected error or non-contemplated state makes the
  system fail (fast)."
- **What the requirement actually is.** An **error-handling policy**, chosen
  per system: detect and stop rather than continue on a flawed state, and
  report at the module's boundary so the next level up decides.
- **Enforcement story.** Plugin: none. Hosted project: a test that asserts the
  error is raised fails if the code continues (**B**); the policy choice itself
  is not machine-checked.
- **Misapplication trap.** Treating fail-fast as universal. The source frames
  it as one error-handling policy against another (fault tolerance), so the
  craft rule must say *when* — and the trap the plugin must avoid is a rule
  that would make "never continue on error" a universal, which contradicts the
  fault-tolerant case the same page names.
- **Two authorities that do NOT support it (negative results, recorded).**
  `https://sre.google/sre-book/handling-overload/` (**HTTP 200**, 30 671
  characters) and `https://sre.google/sre-book/addressing-cascading-failures/`
  (**HTTP 200**, 58 060 characters) were both fetched in full and searched
  case-insensitively for "fail fast": **no occurrence** in either.
  `https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/`
  (**HTTP 200**, 15 166 characters) was searched for both "fail fast" and
  "fail-fast": **no occurrence**. These are the URLs a lane would reach for
  first; they are not sources for fail-fast, and a rule that cites them would
  be citing an authority that does not make the claim.
- **Checkability.** **B**.
- **Placement cell.** `shared.md` §3.3 (errors, exit codes and streams), with
  the language files' §6 carrying the per-language form.

### 13. Make illegal states unrepresentable

- **Authority.** Rust API Guidelines — checklist
  `https://rust-lang.github.io/api-guidelines/checklist.html` (**HTTP 200**) and
  type-safety chapter `https://rust-lang.github.io/api-guidelines/type-safety.html`
  (**HTTP 200**). The canonical blog post was unreachable:
  `https://blog.janestcapital.com/2015/06/making-illegal-states-unrepresentable`
  returned "The operation has timed out." through the proxy and "The
  underlying connection was closed: An unexpected error occurred on a send."
  direct. Wikipedia has **no article** under this name (HTTP 200, empty
  extract), and none under "Type-state pattern" (HTTP 200, empty extract).
- **Quoted passages.** "Newtypes provide static distinctions (C-NEWTYPE)
  Newtypes can statically distinguish between different interpretations of an
  underlying type. For example, a f64 value might be used to represent a
  quantity in miles or in kilometers."
  "Functions validate their arguments ( C-VALIDATE )"
  "Sealed traits protect against downstream implementations ( C-SEALED )"
  "Structs have private fields ( C-STRUCT-PRIVATE )"
  "Newtypes encapsulate implementation details ( C-NEWTYPE-HIDE )"
- **What the requirement actually is.** The rule the authority *shows* is a
  design obligation with a compiler-checked outcome: choose a type such that
  the invalid state has no representation, so the invalid program does not
  compile. The Rust guidelines supply three distinct mechanisms (newtype,
  sealed trait, private fields) and one adjacent obligation (validate
  arguments at the function boundary).
- **Enforcement story.** Plugin: none. Hosted project: **A** — this is the one
  principle in the family whose violation a compiler can refuse, because the
  remedy *is* a type change (exhaustiveness checking in Rust's `match`,
  discriminated unions in TypeScript, sealed types in Java).
- **Misapplication trap.** Reading it as "validate more". The authority's
  mechanism is a type change that removes the state, not an added runtime check
  — and the common English usage ("make the illegal state impossible to
  represent") is what invites the "validate harder" misreading.
- **Checkability.** **A**.
- **Placement cell.** `shared.md` §3.2 — **already there, unsourced**:
  `shared.md:113-115` "Model the states a thing can be in, not only the state
  you expect. A status field, a sum type, a sealed hierarchy — make the
  illegal state impossible to represent rather than defensive to handle."
  The Rust authority is exactly the missing depth: it says *how*.

### 14. Parse, don't validate

- **Authority.** OWASP, *Input Validation Cheat Sheet* —
  `https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html`
  — **HTTP 200**. The canonical blog post was unreachable:
  `https://blog.farkasd.ca/2017/01/17/parse-dont-validate/` and
  `https://www.farkasd.ca/2017/01/17/parse-dont-validate/` both returned "The
  underlying connection was closed: An unexpected error occurred on a send.";
  `https://blog.farkasd.ca/...` earlier returned "The remote name could not be
  resolved". Wikipedia has **no article** (HTTP 200, empty extract, for
  `Parse,_don't_validate`).
- **Quoted passages.** Section heading "Parse Safely, Then Validate", with:
  "Apply request size limits before buffering or parsing input, and configure
  parser limits such as maximum nesting depth."
  "A schema check after parsing cannot protect a parser that has already
  exhausted resources."
  "Use a maintained parser for the expected format, handle parsing failures,
  and validate the resulting values before business processing or storage."
  "Converting text to an integer only establishes a type: it does not
  establish an acceptable quantity."
  And from the allowlist section: "Define what the application accepts and
  reject values outside those rules. Do not try to recognize every malicious
  string."
- **What the requirement actually is.** The authoritative source's version is
  **not** "don't validate" — it is an ordering: limits first, then parse with a
  maintained parser, then validate the parsed values, then use them. The
  title of the section is "Parse Safely, Then Validate".
- **Enforcement story.** Plugin: none. Hosted project: **A** for the ordering
  and the type step (no implicit conversion from raw input to a domain type;
  the compiler refuses to treat `bytes` as `Invoice`), plus **A** for the
  resource limits (the parser's own configuration and a test with an
  over-limit input).
- **Misapplication trap.** Two, both visible in the source. (a) Dropping
  validation because the slogan says "don't validate" — the source's own
  section title says the opposite. (b) Believing a schema check after parsing
  is the safety property — "A schema check after parsing cannot protect a
  parser that has already exhausted resources." A craft bullet that says
  "parse instead of validate" would teach the wrong thing in both directions.
- **Checkability.** **A**.
- **Placement cell.** `shared.md` §3.2 — **already there, unsourced**:
  `shared.md:116-117` "Parse at the boundary, trust inside. Validate the
  outside input once, convert it to your own type, and let the rest of the
  code assume validity." — and §3.7 (input, output and the outside world)
  for the ordering and limits the OWASP text adds.

### 15. Principle of least privilege

- **Authority.** Wikipedia, *Principle of least privilege* —
  `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&titles=Principle_of_least_privilege`
  — **HTTP 200**. Primary lead: NIST SP 800-53 Rev. 5 —
  `https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-53r5.pdf`
  — **HTTP 200**, 21 596 170 bytes of PDF, **not text-extractable in this
  lane**, so no passage from it is quoted here. The NIST glossary term page
  `https://csrc.nist.gov/glossary/term/least_privilege` returns **HTTP 200**
  with a JavaScript shell (no definition text in the HTML); the third-party
  mirror `https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-6/` returns
  **HTTP 202** with a 1-character body (bot challenge).
- **Quoted passage.** "In information security and computer science, the
  principle of least privilege (PoLP), principle of minimal privilege (PoMP),
  or principle of least authority (PoLA) requires that, in a particular
  abstraction layer of a computing environment, every module (such as a
  process, a user, or a program, depending on the subject) must be able to
  access only the information and resources that are necessary for its
  legitimate purpose."
- **What the requirement actually is.** Scoped **per abstraction layer**: each
  module gets only what its own purpose needs. It is a statement about the
  environment's permission structure, not about code style.
- **Enforcement story.** Plugin: none. Hosted project: **A** — but by the
  platform, not the compiler: process accounts, filesystem permissions, IAM
  policies, secret scoping. These can refuse a violation; nothing in a lint
  can.
- **Misapplication trap.** Two. (a) Reading it as "the user should be
  restricted" only — the source scopes the principle to "a particular
  abstraction layer", and the same page distinguishes the user-facing term
  ("least user access"). (b) Applying it as a slogan with no subject: "least
  privilege" with no named layer and no named subject states nothing anyone
  can act on.
- **Checkability.** **A**.
- **Placement cell.** `shared.md` §3.10 (security and secrets), instantiating
  in the language files' §18.

### 16. Explicit contracts over implicit behaviour

- **Authority (two, for two different things).** PEP 20, *The Zen of Python* —
  `https://peps.python.org/pep-0020/` — **HTTP 200**. And Wikipedia,
  *Design by contract* —
  `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&format=json&titles=Design_by_contract`
  — **HTTP 200**. The publisher's page for *The Pragmatic Programmer*
  (`https://pragprog.com/titles/tpp20/...`, HTTP 200) lists a chapter
  "Design by Contract" alongside "DRY&mdash;The Evils of Duplication",
  "Decoupling", "Inheritance Tax" and "Shared State Is Incorrect State".
- **Quoted passages.** "Explicit is better than implicit." (PEP 20; the same
  page also carries "Simple is better than complex." and "Errors should never
  pass silently.")
  And: "The term was coined by Bertrand Meyer in connection with his design of
  the Eiffel programming language and first described in various articles
  starting in 1986 and the two successive editions (1988, 1997) of his book
  Object-Oriented Software Construction."
  And the obligation structure: "The central idea of DbC is a metaphor on how
  elements of a software system collaborate with each other on the basis of
  mutual obligations and benefits."
  And the documented alternative, useful as a trap warning: "…the inverse
  approach is taken, meaning that the server component tests that all relevant
  preconditions hold true (before, or while, processing the client component's
  request) and replies with a suitable error message if not."
- **What the requirement actually is.** A call has an obligation and a
  beneficiary on each side, stated so that both are checkable; and a signature
  says how the call fails. The plugin's own restatement of the second half is
  `shared.md:122-124` "Say how a function fails. A signature that can raise,
  return an error value or return nothing are three different contracts, and
  the caller has to know which one it is."
- **Enforcement story.** Plugin: none. Hosted project: **A** where the
  signature carries the failure mode (a checked exception, a `Result`, a
  tagged union) — the caller cannot ignore it; **B** where the failure mode is
  a convention.
- **Misapplication trap.** Reading DbC as "assert in every function". The
  source records the inverse approach for exactly the case where contracts are
  "considered too risky (as in multi-channel or distributed computing)". And
  PEP 20's "Explicit is better than implicit" is a Python design aphorism, not
  Meyer's contract discipline — citing the Zen as the authority for a
  contract rule would be a borrowed authority.
- **Checkability.** **A/B**.
- **Placement cell.** `shared.md` §3.2.

---

## Primary authorities versus restatements

**Primary (the authority's own words were quotable):**

| Principle | Primary reached | URL | HTTP |
|---|---|---|---|
| LSP | Liskov & Wing's 1994 formulation, carried by Wikipedia's quotation of the paper | `...&titles=Liskov_substitution_principle` | 200 |
| Make illegal states unrepresentable | Rust API Guidelines (Rust project) | `rust-lang.github.io/api-guidelines/…` | 200 |
| Parse, don't validate | OWASP Input Validation Cheat Sheet | `cheatsheetseries.owasp.org/…` | 200 |

**Restatement only (a secondary source states it; the primary was not reached):**

| Principle | Primary not reached | URLs tried and their statuses |
|---|---|---|
| SRP, OCP, ISP, DIP | Robert C. Martin's articles / the SOLID papers | `web.archive.org/web/2020/http://blog.cleancoder.com/2012/02/27/SOLIDPrinciples/` (timeout); `butunclebob.com/Article` (connection refused); `http://butunclebob.com/Article/` (404); `www.cleancoder.com/2012/02/27/SOLIDPrinciples/` (404) |
| OCP (Meyer's sense) | *Object-Oriented Software Construction* (1988) — a book, not online | — |
| Separation of concerns | Dijkstra, *On the role of scientific thought* (EWD447) | `.../transcriptions/EWD0403.html` (404); `.../EWD447.html` (404); `.../EWD0447.html` (404); `.../transcriptions/EWD447.html` (404). The archive's own index (`.../index04xx.html`, 200) confirms the manuscript exists and its title |
| Information hiding | Parnas 1972 | `dl.acm.org/doi/10.1145/361598.361611` (403) |
| Composition over inheritance | *Design Patterns* (1994) — a book; the .NET guidelines pages are JS shells (200, no body) | — |
| DRY | Hunt & Thomas, *The Pragmatic Programmer* — a book; the publisher's TOC page (200) confirms the chapter | — |
| KISS | Kelly Johnson / Lockheed Skunk Works — reported, and the source says "reportedly" | — |
| YAGNI | Ron Jeffries / XP — carried as a quotation inside Wikipedia (200) | — |
| Fail fast | the canonical blog post | `bertelsem.com/?p=113` (connection closed) |
| Least privilege | NIST SP 800-53 Rev. 5 AC-6 | PDF fetched (200) but binary; glossary page 200 but JS-only; `csf.tools` mirror 202 |
| Explicit contracts | Meyer, *Applying Design by Contract* (1986+) — not online | — |

**The canon is not stable, and the plugin should say so.** The sources
themselves record the drift:

- **SOLID is a later label on older rules.** "Software engineer and instructor
  Robert C. Martin introduced the basic principles of SOLID design in his 2000
  paper Design Principles and Design Patterns about software rot. The SOLID
  acronym was coined around 2004 by Michael Feathers." So the acronym post-dates
  the principles by about four years, and the letters map onto articles that
  this lane could not reach — a craft rule that cites "SOLID" without saying
  whose wording it is cites an acronym, not an authority.
- **OCP has two owners.** Meyer originated the term for *modules*
  ("A module will be said to be open if it is still available for extension."),
  and the SOLID set uses Martin's *software entities* sense. The page says
  outright that the two "goals, techniques, and results are different".
- **SoC has three authors, not one.** Dijkstra coined the term, Ghezzi made it
  the primary way to handle inherited complexity, Kruchten made it a set of
  architectural views.
- **KISS's origin is reported, and the wording differs.** "The acronym "Keep it
  simple, stupid" was reportedly coined by Kelly Johnson… However, the variant
  "Keep it Short and Simple" is attested from a 1938 issue of the Minneapolis
  Star." And Johnson "transcribed it simply as "Keep it simple stupid" (no
  comma)".
- **YAGNI is a dependent rule.** Its own source says it is "meant to be used in
  combination with several other practices" and that without them it "could
  lead to disorganized code and massive rework, known as technical debt."
- **LSP's slogan is weaker than its paper.** The one-liner circulates; the
  paper's rule also constrains preconditions and postconditions.

---

## Where a principle has no home in the plugin

**The thirteen proposed `practices.md` topics contain none of this family.**
The design's own table (`plugin-global-design.md:291-305`) lists: 1 Deadlines
and cancellation · 2 Retries, backoff and idempotence · 3 Rate limits, quotas,
circuit breakers · 4 The shape of a failure · 5 Structured concurrency · 6 Load,
stress and soak · 7 Property-based and mutation testing · 8 The supply chain ·
9 API evolution · 10 Feature flags · 11 Observability · 12 Input hardening ·
13 Transport and file safety. All thirteen are **operational-reliability**
topics; not one is an object-design or scope-discipline principle. The
consequence is mechanical, not editorial: the delivery table's vocabulary is
"1:1 with the section shape" and "a **new topic has no section number, so it
has no addressable card**" (`plugin-global-design.md:195-198`) — so a
principle with no numbered section cannot be delivered to a lane at all.

**Where the family does fit (bullets inside existing sections, which cost
nothing):** "Adding bullets **inside** an existing section costs nothing.
Adding a file, a section, or a document family costs the whole row above."
(`plugin-global-design.md:218-219`; the pin table is at `:204-216`).

| Principle | Placement cell | Already present in the plugin? |
|---|---|---|
| SRP | `shared.md` §3.1 | yes — `shared.md:100-101`, unsourced |
| SoC | `shared.md` §3.1 | partly (`shared.md:108-109`, "A module called `utils`, `helpers` or `common` is a module nobody owns.") |
| DIP | `shared.md` §3.1 | partly — `shared.md:102-105` (public names, no cycles), no abstraction rule |
| Information hiding | `shared.md` §3.1 | partly (`shared.md:102-103`) |
| LSP / ISP / Explicit contracts | `shared.md` §3.2 | contracts partly (`shared.md:122-124`); LSP and ISP absent |
| Make illegal states unrepresentable | `shared.md` §3.2 | yes — `shared.md:113-115`, unsourced |
| Parse don't validate | `shared.md` §3.2 + §3.7 | yes — `shared.md:116-117`, unsourced, and missing the OWASP ordering |
| Fail fast | `shared.md` §3.3 | absent |
| Least privilege | `shared.md` §3.10 | partly (`shared.md:220-221`, "Validate what you did not produce") |
| DRY | `shared.md` §3.1 (+ worked-example slot) | absent as a rule; present as a *defect* in `shared.md` §4 |
| Composition over inheritance | language file §3 (all five) | absent |
| **KISS** | **no home — the shape must change** | absent |
| **YAGNI** | **no home — the shape must change** | absent |

**The two with no home, stated plainly.** KISS and YAGNI are *scope*
disciplines. The plugin's craft has no section about scope: `shared.md`'s
twelve pieces are structural (boundaries, types, errors, dependencies, state,
time, I/O, performance, tests, security, diagnostics, naming); the five
language files' nineteen sections are language mechanics; the thirteen proposed
practices are operational reliability. Nothing in the current shape is about
*how much to build*. Giving KISS and YAGNI a home means either (a) a fourteenth
`practices.md` topic — a new section in a new document, which per
`plugin-global-design.md:245` is a "Medium" change that touches the practices
file, its delivery-table row and its README row — or (b) folding them into
`shared.md` as bullets, which stretches the "twelve pieces" contract and its
test pin (`test/method.test.mjs:350-395`, per `plugin-global-design.md:210`).
The design's own rule for a practices section is that it "carries the
language-neutral rule, the check that proves it (the craft's own §2.1), and
nothing else" (`plugin-global-design.md:307-309`) — and neither KISS nor YAGNI
has a check that proves it. On the design's own terms, these two are
**"no home — the shape must change"**, and the honest recommendation to the
owner is: if the family is to be taught at all, teach it in `shared.md` §3.1
and §3.2 (where five of its members already live as unsourced restatements),
and treat KISS/YAGNI as a *decision for the owner*, not a lane instruction.

**The deeper finding for the owner.** Five of the sixteen are already in
`shared.md` as restatements with no authority behind them (`shared.md:100-101`,
`:113-115`, `:116-117`, and the partial ones at `:102-105`). The plugin's own
measurement says six wrong rules ship and "the gate cannot see content"
(`plugin-global-design.md:234`). A restatement without its authority is the
same failure mode as a wrong rule: a lane cannot check it, cannot cite it, and
cannot notice when it drifts. The family therefore needs an **authority
column**, not more prose.

---

## The misapplication traps

1. **SRP → "one function per module".** The rule counts *reasons to change*,
   not functions and not files.
2. **OCP → "add a subclass, never edit the base".** The source's two senses
   (Meyer's modules, Martin's entities) have "different goals, techniques, and
   results"; the acronym hides which one is meant.
3. **LSP → "the subclass must not break the parent".** Weaker than the paper,
   which constrains preconditions and postconditions as well; the slogan lets
   a subtype strengthen a precondition through.
4. **ISP → "keep interfaces small".** The rule is conditional on a client that
   does not use the methods; unconditional smallness is different advice.
5. **DIP → "never name a concrete type".** The source says nothing about where
   concretes are bound; the absolute reading is unimplementable.
6. **SoC → "one file per topic".** The source is explicit that SoC "is broader"
   and includes separating requirements from implementation — not a file layout.
7. **Information hiding → "use `private`".** The source separates an
   "information hiding mechanism", a "bundling mechanism", and the combination;
   the principle is about the design behind the interface.
8. **Composition over inheritance → "never inherit".** The source says the two
   "typically work hand-in-hand" and that many problems are hard with
   composition alone.
9. **DRY → "no repeated text".** The unit is *knowledge* with one
   authoritative representation. The plugin's own `shared.md` §4 is the
   counter-example: duplicated rules with no single authority.
10. **KISS → "simpler is always better" / "stupid" as an insult.** A goal with
    no threshold; the authority's own wording is "reportedly", and the
    historical variant is "Keep it simple stupid" (no comma).
11. **YAGNI → "do not build what you do not need" (half the rule).** Its own
    source ties it to continuous refactoring, tests and CI, and says that
    without them it produces "massive rework, known as technical debt".
12. **Fail fast → "never continue on error".** It is one error-handling policy
    against another (fault tolerance); the craft must state when it applies,
    and the "next-highest level of the system handle them" clause is the part
    that keeps it from becoming "abort the process".
13. **Make illegal states unrepresentable → "validate more".** The remedy is a
    type change that removes the state; the authority shows three concrete
    mechanisms.
14. **Parse don't validate → "don't validate".** The authority's own section
    is "Parse Safely, Then Validate" and it says a schema check after parsing
    "cannot protect a parser that has already exhausted resources".
15. **Least privilege → a slogan with no subject.** The rule is scoped per
    abstraction layer and per module; without the subject it states nothing.
16. **Explicit contracts → "assert everywhere".** The source documents the
    inverse approach for the case where contracts are risky; and PEP 20's
    "Explicit is better than implicit" is a different authority from Meyer's
    contract discipline.

---

## Not sourced, and what the plugin loses

**Not sourced — the canonical primary could not be reached, so the row rests
on a restatement:**

| Principle | Primary not reached | What the plugin loses without it |
|---|---|---|
| SRP, OCP, ISP, DIP | Uncle Bob's articles / Martin's 2000 paper | The letter-to-article mapping of SOLID. A craft bullet can say "SOLID says…", but cannot cite the article that says it, so the rule has no source a lane can check against and no way to notice a paraphrase that changed the meaning. |
| OCP (Meyer's sense) | Meyer 1988 | The distinction between two principles that share a name. Without it, "open–closed" is ambiguous in the plugin's own text. |
| Separation of concerns | Dijkstra EWD447 | The originating wording. The plugin would carry "separation of concerns" with no sentence anyone can point to, and the broader sense (requirements vs implementation) would likely be lost. |
| Information hiding | Parnas 1972 | The decisions-behind-the-interface formulation. Without it the rule collapses to `private`, which is the classic misreading. |
| Composition over inheritance | *Design Patterns* 1994 | The "inheritance and composition work hand-in-hand" caution in its original form; the plugin would be left with a slogan that bans inheritance. |
| DRY | *The Pragmatic Programmer* | The unit of the rule — "every piece of knowledge" — and the breadth (schemas, test plans, build system, documentation). Without it, DRY is text-deduplication advice, which the plugin already knows to be wrong. |
| KISS | Lockheed / Kelly Johnson | Nothing checkable was lost (the source itself says "reportedly"), but the plugin loses the caution that KISS is a goal, not a rule with a threshold. |
| YAGNI | Ron Jeffries' own words are quoted inside Wikipedia, so the wording is available; what is lost is the XP practice context around it (DTSTTCPW, refactoring, CI). |
| Fail fast | the canonical blog post | Nothing; the definitional source was reachable and quotable. What was lost was the *discovery* cost: two of the three obvious authorities (Google SRE, AWS Builders' Library) do not make the claim, and a lane that had cited them would have been citing an authority that does not say it. |
| Make illegal states unrepresentable | Hoppers' post | The phrase's origin — but the Rust API Guidelines supplied the actionable content (the mechanisms), so the loss is small. |
| Parse don't validate | Farkas' post | The coinage, and the rule's failure mode (a validator that only checks the shape of what it received). OWASP supplied the operational ordering. |
| Least privilege | NIST SP 800-53 Rev. 5 AC-6 | The control text a compliance argument would need. The plugin can state the principle; it cannot quote the control it comes from. |
| Explicit contracts | Meyer's 1986+ articles | The pre/postcondition formalism and the inverse approach as the source states it. |

**Nothing on the seed list is left without a source entirely.** Every
principle has at least one authority whose bytes this lane fetched and quoted.
The split is: 3 principles carry a primary (LSP's 1994 wording, Rust's API
Guidelines, OWASP), 13 restate a primary that was unreachable or is a book.

---

## Not covered

- **The per-language instantiation.** Which section number in which language
  file each principle lands in, with that language's idiom — another lane owns
  this; this report names only the section and the family.
- **The thirteen `practices.md` sections' own rule text.** Not written yet;
  this lane only checked that the family is absent from the topic list.
- **The hosted project's toolchain.** No project was available here, so the
  enforcement column names the *kind* of instrument per language family and is
  marked inferred where it could not be exercised. No linter rule id, no
  compiler flag, no CI job was verified.
- **`skills/swarm-engineering/developer.md`, `tester.md`, `reviewer.md`** —
  not read. They may already carry parts of this family, which would change
  the "already present" column.
- **The five standards reports' full text.** Only a single case-insensitive
  grep for principle names over all five was run; a rule phrased without the
  principle's name would not have been caught.
- **PDF text extraction.** NIST SP 800-53 Rev. 5 is quoted nowhere; the
  control's wording is unverified here.
- **The `shared.md` §4 duplication instance** was read as a design fact, not
  audited bullet by bullet.
- **The licence/quotation question.** Whether quoting these passages inside a
  shipped file is permitted is a decision for the owner, not a technical
  finding.
- **JavaScript-rendered authorities.** Microsoft Learn's design guidelines and
  NIST's glossary were fetched (200) and left unquotable; their content is
  unknown, not absent.

---

## Method: tool calls used

**26 investigation tool calls of the 30-call budget** (the report write and the
board message are not investigation). 55 distinct URLs were fetched across six
batches, plus 3 `web_fetch` attempts that all failed at the transport layer.
Breakdown of the 26: 1 plan write · 1 skill load · 1 grep over the five
standards reports (consolidating five planned reads into one) · 2 greps for
headings (`shared.md`, the design) · 1 glob · 3 reads of plugin files · 3
`web_fetch` attempts · 6 fetch batches · 6 reads of the fetch output · 3
targeted re-reads for verbatim quote accuracy (`shared.md:92-131`,
`plugin-global-design.md:170-314`, and a second pass over the first batch's
output).

**The threshold that ended the investigation: the target set was exhausted**,
not the budget. Every seed principle has a sourced row with a fetched status,
and the remaining budget was not spent chasing more primaries for rows whose
restatements were already quotable.
