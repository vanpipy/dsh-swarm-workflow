# G7 — the craft's worked-examples layer (round report)

Round **G7** of `.agents/designs/plugin-global-design.md` — option **C**, the
worked-examples layer. The requirement set of record:
`.agents/requirements/g7-worked-examples.md`. The user's pick: m06724 ("the C is
better"). The user's constraint **while the round was built**: m06737 ("Take C
first, not committing please") — the round's changes stayed in the working tree
(no commit, no stage, no push, no stash, no checkout, no restore). The user
**lifted it afterwards** (m07687: "thanks, commit and push pls") — the round is
committed and pushed to `origin/main`, and this report was edited to say so
before the commit was made.

Host: DeepSeek Harness, Windows, Node only. The plugin ships zero dependencies,
so Python, Java, Go and Rust cannot be executed here — the honesty of every
correctness claim below is stated as reading, never as running.

---

## 1. What the round delivers

The craft teaches rules as one-liners; measured across the five language files,
**no fenced code block existed anywhere in the corpus**. The round adds the
third layer: a worked example per rule family per language, bound to a rule,
declared once, delivered on request, never inside a card.

| | |
| --- | --- |
| The corpus can carry a worked example | G7-1 — five language files, a fenced block inside a numbered section, immediately after the bullet it demonstrates |
| The example is bound to a rule, and the binding is checked | G7-2 — `<language>#<section>#<ordinal>`, the ordinal the bullet's position among its section's bullets |
| The example is declared once, and nothing is undeclared | G7-3 — `craft/craft-map.json`, a top-level `examples` key, one declaration per example |
| An example is delivered on request and never enters a card | G7-4 — the address `<language>#<number>^`; the card budget (`maxSections: 5`, `maxChars: 6000`) is card-wide, so an example is not part of a card |
| An example cannot be a placeholder, and it cannot run away | G7-5 — no `TODO`, `FIXME`, `your_`, `foo`, `bar`; ≤6 per file, ≤12 code lines, ≤1200 characters each, ≤1800 per file, one per rule family |

## 2. The mechanism (lane `task-31`, the report in `.agents/reports/g7-worked-examples.md`)

| file | what it does |
| --- | --- |
| `craft/parse-craft.mjs` (new) | the one parser the runtime and the gate share: `parseExamples`, `parseSections` (the section body **is** the rule set), `parseFences`, `parseExampleAnomalies`, `stripExamples`, `EXAMPLE_META`, `EXAMPLE_LANGUAGES` |
| `craft/inject.mjs` | `parseAddresses` reads the caret; `selectCards` gains an `examples` array; `renderCards` renders the example beside the cards, outside the budget |
| `craft/craft-map.json` | the declarations, grouped per language |
| `test/craft-examples.test.mjs` (new) | the gate — 78 checks over the seed alone, 571 over the thirty declarations the content lanes added |
| `test/craft-inject.test.mjs` | +6 checks (the address form, the delivery, the budget, the wiring) |
| `test/method.test.mjs` | `blocks`, `bullets`, `pieces` are fence-aware |
| `test/run.mjs` | one line registering the gate |

**The numbers.** 14 suites / 910 checks before the round; **15 suites / 994
checks** after the mechanism lane; **15 suites / 1488 checks** after the five
content lanes. `ALL SUITES PASSED (15 suites, 1488 checks)`, exit 0.

**The four red runs** (the damage written in, the gate run, the exact bytes
written back, both files SHA-256-verified restored, no git used):

1. the rule id resolves to nothing → `the rule the example names exists in its section: python#15#9` (the only failing check);
2. the example removed from its file → `the example the declaration names is in the file: python#15#3`;
3. a block left undeclared → `the file carries no undeclared block: skills/swarm-engineering/languages/python.md`;
4. a placeholder token appears → `the code carries no placeholder token: python#15#3` (the only failing check).

**The seed** (`skills/swarm-engineering/languages/python.md` §15, `python#15#3`,
floor `3.6` — the Lead's ruling, see §4 — source
<https://peps.python.org/pep-0257/>): a `parse_port` function whose docstring
states the contract and the failure, per PEP 257. Correctness verified by
reading; **not executed** — this host has no Python.

**The growth check** (the corpus must not grow without bound): the five language
files were 60 336 bytes at HEAD and are 69 481 bytes now — **+15.2 %**, inside
the design's +20 % cap (72 403). Per file: python +17.1 %, java +15.9 %, go
+13.9 %, typescript +15.9 %, rust +13.2 %. The binding cap is the gate's own
1800 characters of examples per file, which every file respects.

**The delivery, for every language** (the Lead's own probe over the shipped
path — `parseSections` → `selectCards` → `renderCards`, exactly as
`index.js:367-372` and `:418-420` do). Each language is asked for
`<language>#15^`:

| asked | delivered example | floor | a card carries the code | card characters |
| --- | --- | --- | --- | --- |
| `python#15^` | python#15#3 | 3.6 | no | 1848 / 6000 |
| `java#15^` | java#15#2 | 8 | no | 1493 / 6000 |
| `go#15^` | go#15#3 | 1.0 | no | 1970 / 6000 |
| `typescript#15^` | typescript#15#1 | 1.8 | no | 2001 / 6000 |
| `rust#15^` | rust#15#3 | 1.0 | no | 1932 / 6000 |

Every language delivers **exactly one** example, the rendered message carries
the code, the floor and the source, **no card carries a fenced block** (the
section body is stripped), and the card text stays inside the 6000-character
budget. The one caveat: the **running GUI** still holds the pre-G7 module (the
installed plugin is a junction to this repository, and `craft/inject.mjs` is
imported once per host process), so a **GUI restart** is needed before the
running session serves this path.

**The Lead's acceptance, from the Lead's own tree:** the shared parser
(`craft/parse-craft.mjs`) and the gate (`test/craft-examples.test.mjs`) were read
in full; the suite was run before the content lanes started — 15 suites, 994
checks, exit 0; the working-tree diff was measured with `git diff --numstat`
(read-only) and is 12 + 13 + 70 + 71 + 44 + 1 + 2 lines across seven tracked
files plus two new files — no whole-file reformat, no unrelated change, and
nothing staged.

## 3. The decisions the Lead took

1. **The six rule families, fixed across the five files** so the corpus stays
   comparable: §6 (errors), §7 (resources), §11 (concurrency), §12 (testing),
   §15 (style, naming and docstrings), §18 (security). The design's §3.6 caps
   the corpus at six examples per language file, one per rule family, and names
   the comment example (§15) as the one that must exist; the other five families
   are the Lead's choice inside that cap. The **dependency-direction (SOLID)
   example stays deferred** — it waits for `practices.md`, which does not exist on
   disk (G2 has not landed).
2. **The declarations are generated, not written by hand.** `.agents/tools/regenerate-examples.mjs`
   reads the five craft files with the shipped parser and writes the `examples`
   key of `craft/craft-map.json`. It refuses to write when the rest of the table
   would change (so it can never smuggle a reformat in) and it keeps the file's
   line endings (the table is CRLF; the new source files are LF).
3. **Two deviations, both accepted by the Lead and recorded:**
   - `test/run.mjs` (outside the design's G7 owned-list): one line, because a
     gate nobody runs is not a gate.
   - one sentence in each language file's §0, teaching the `^` address form. The
     design's owned-list says "the example blocks only"; the sentence moves **no
     pin** of §1.6 (the §0 checks are inclusion checks, the section titles are
     unchanged, no count changes), and without it the address form is invisible
     to a lane, so the example would never arrive. The §0 of a language file is
     where the craft already teaches how a piece is named, so the sentence
     belongs there.
4. **Committed and pushed, on a later instruction.** The round was built
   uncommitted (m06737); the user then asked for the commit and the push
   (m07687), and the Lead made them. The split: the mechanism and the content in
   one `feat(craft)` commit, these records in a `docs(.agents)` commit.
5. **The floor is the minimum the code needs** — not the version of the page the
   example was read from, not the release the example was checked against, and
   not a safe upper bound. The **source** is an authority for the *rule the
   example demonstrates*, not a page about the topic. The rule went to all five
   content lanes before they finished, and it moved most floors **down** (python
   #7 3.9→3.5, #12 3.9→3.5, #18 3.9→3.6; java #6 17→8, #7→7, #12→9, #15→8,
   #18→8; typescript #6 5.0→4.0, #11 5.0→3.0, #15 5.0→1.8, #18→14.18; go
   #11#7 1.22→1.0). The corpus itself is precise about this — `t.TempDir` is
   1.15, `atomic.Int64` is 1.19, `os.Root` is 1.24.
6. **The seed's floor is 3.6, not 3.0.** The seed's code carries an f-string
   (`raise ValueError(f"port out of range: {port}")`, PEP 498), so a floor of
   3.0 would declare code that raises `SyntaxError` on 3.0-3.5. The rule id, the
   source and the code are untouched; only the floor moves, and the map and the
   two pins in `test/craft-inject.test.mjs` follow it.

## 4. The content lanes (one per language file)

Each lane owned **exactly one file** — its own language's
`skills/swarm-engineering/languages/<lang>.md` — and nothing else: no `craft/`,
no `test/`, no `README.md`, no `.agents/`, no other language file, no git command
of any kind. Each lane added **six** examples, one per rule family (§6, §7, §11,
§12, §15, §18), each placed immediately after the bullet it demonstrates, each
bound to a **distinct** rule id, and each carrying the meta line
`<!-- example: <lang>#<section>#<ordinal> floor:<floor> source:<https url> -->`.
The Lead read all five files' example blocks in the working tree and checked the
binding, the distinctness, the one-per-family coverage and the per-file character
cap by hand.

The six families are the same in every file, but the **bound bullet** is each
file's own: §15 is "style, naming and docstrings" everywhere, and the TypeScript
file binds its §15 example to the naming bullet while the Rust file binds its own
to the doc-comment bullet. The gate asks for a **distinct** rule per example
inside a file, not for the same bullet across files.

**Python** (`task-32`, `skills/swarm-engineering/languages/python.md`) — six
examples: python#6#1 (3.11, `asyncio.TaskGroup` with `except* TimeoutError`),
python#7#3 (3.5, `tempfile.TemporaryDirectory` with `Path.write_text`),
python#11#5 (3.9, `asyncio.to_thread` inside `asyncio.gather`), python#12#2
(3.5, a pytest `tmp_path` test), python#15#3 (3.6, the **seed**: `parse_port` with
its PEP 257 docstring), python#18#2 (3.6, `secrets.compare_digest`). Floors it
moved **down**: #7 3.9→3.5 (`Path.write_text` is "Added in version 3.5"), #12
3.9→3.5 (a pytest version, not a Python one), #18 3.9→3.6 (`secrets` is "New in
version 3.6"), and the seed 3.9→3.6. The seed's floor is a **Lead ruling**: 3.6,
not 3.0, because the seed's code carries an f-string (PEP 498) and a floor of 3.0
would declare code that raises `SyntaxError` on 3.0-3.5; the rule id, the source
and the code are untouched. Disclosed: #12's source is pytest's own fixture
reference, because no Python documentation page states the `tmp_path` rule. Not
verified: no Python runtime on this host, so every version claim is a
documentation claim.

**Java** (`task-33`, `skills/swarm-engineering/languages/java.md`) — six
examples: java#6#1 (8, a `catch (IOException | SQLException e)` with a
multi-catch), java#7#1 (7, try-with-resources), java#11#6 (21, a virtual-thread
executor), java#12#1 (9, `List.of` in an assertion), java#15#2 (8, the Google
style guide's casing), java#18#3 (8, `MessageDigest.isEqual` over a
constant-time comparison). Floors it moved **down** from 17: #6→8 (the source
also changed from Wikipedia to JLS §8.4.8, because the source must be an
authority for the *rule*), #7→7 (try-with-resources is Java 7), #12→9 (`List.of`
is "Since: 9"), #15→8, #18→8 (`MessageDigest.isEqual` is "Since: 1.2", so the
`N`/`N-1` boundary does not apply and the lane said so rather than inventing
one); #11 stays 21 (virtual threads are final in 21). Not verified: no Java
toolchain, and the lane fetched nothing (its brief forbade the web), so the
version boundaries rest on the corpus reports plus the lane's own reading — the
four URLs that would close it are listed in its report. Two corpus notes it
raised: `java.md` §15's bullet bans underscores in members while the Google
guide permits them in JUnit test names (`standards-sources-java.md:89`, G-28);
and two of its harvested authorities were pages *about* the topic rather than
authorities for the rules.

**Go** (`task-34`, `skills/swarm-engineering/languages/go.md`) — six examples:
go#6#2 (1.13, `fmt.Errorf("port %q: %w", text, err)`), go#7#1 (1.0, `defer
f.Close()` next to `os.Open`), go#11#7 (1.0, a `sync.WaitGroup` with `task :=
task` inside the loop — the corpus's own §5 rule), go#12#4 (1.15, `t.TempDir()`),
go#15#3 (1.0, a `// Config holds the settings...` doc comment), go#18#1 (1.24,
`rand.Text()`). It corrected go#11#7 from 1.22 to 1.0 (the closure is correct
below Go 1.22 only with the shadow) and **swapped go#15#3's source** from
`go.dev/doc/comment` — the `go/doc/comment` *package* page, which only exists
from 1.19 — to `go.dev/wiki/CodeReviewComments#Comment-Sentences`. Not verified:
no Go toolchain; it rehearsed the gate against a **copy** of `craft/craft-map.json`
under `%TEMP%` and left the repo map alone.

**TypeScript** (`task-35`, `skills/swarm-engineering/languages/typescript.md`) —
six examples: typescript#6#2 (4.0, `catch (e: unknown)` with a narrowing
ternary), typescript#7#1 (5.2, `using` with `[Symbol.dispose]`), typescript#11#3
(3.0, a rejected promise caught with `unknown`), typescript#12#2 (18.13,
`t.mock.method`), typescript#15#1 (1.8, a type alias and a function, the casing
rule), typescript#18#3 (14.18, `timingSafeEqual` through the `node:crypto`
specifier). Floors it moved **down**: #6 5.0→4.0 (a catch-clause type
annotation is TypeScript 4.0, so the code never needs the 4.4 option), #11
5.0→3.0 (`unknown` is 3.0), #12→18.13 (`t.mock.method` is Node 18.13.0), #15
5.0→1.8 (type aliases are 1.8), #18→14.18 (the `node:` prefix); #7 stays 5.2,
with the caveat that the snippet also needs the `esnext.disposable` lib. Its
first draft measured **1853** against the 1800 per-file cap; it trimmed **code
lines only** (no meta line, rule id, floor or source changed) to **1755**. Not
verified: no `tsc` on this host, so nothing was compiled; three of its six URLs
are its own pick from the official docs rather than harvested passages. One
deviation, **ruled on by the Lead**: the brief's §15 family was "a `//` doc
comment or a one-line JSDoc", but the example binds to bullet 1 (naming) and
carries **no** doc comment — one costs 37 characters and would leave the file 8
characters under the cap, and a naming example that carries a doc comment is not
a better example of the naming rule.

**Rust** (`task-36`, `skills/swarm-engineering/languages/rust.md`) — six
examples: rust#6#2 (1.26, `fs::read_to_string` on a `Result`), rust#7#1 (1.0, a
`Drop` impl that joins the worker), rust#11#2 (1.6, `PoisonError::into_inner` for
a poisoned lock), rust#12#2 (1.0, a `#[cfg(test)] mod tests`), rust#15#3 (1.0, a
`///` doc comment), rust#18#3 (1.34, `u64::checked_add`). The lane **changed
rust#11#2 after the map was generated** — floor 1.70 → **1.6** and the source
from `ch16-02-sharing-state-between-threads.html` to
`ch16-03-sharing-state-between-threads.html` — which is exactly the case the
generated map exists to make visible: the declaration was stale, the gate said
so (`the declaration and the meta line agree on the floor: rust#11#2`, and the
same for the source), and `node .agents/tools/regenerate-examples.mjs --write`
fixed it without a hand edit. *The lane's own report was not received: after two steers and about fifteen
minutes of silence it was stopped, and it sent no closing message. The facts
above are therefore the Lead's own reading of
`skills/swarm-engineering/languages/rust.md` — the six meta lines, the six
blocks, their floors and their sources — together with the gate, which is
green over those six blocks. What is NOT established for Rust alone: the lane
never stated whether it verified its six examples against the Rust book's text,
and no `rustc` exists on this host, so nothing was compiled. The other four
languages carry their lanes' own statements.*

## 5. What the gate cannot prove

That an example is **correct**. The plugin ships zero dependencies and runs on
Node, so Python, Java, Go and Rust cannot be executed here. Correctness is a
lane re-verifying each example against its language's own documentation,
recorded in the lane's report — a periodic verification, not a CI.

## 6. Open items

- The **dependency-direction (SOLID) example** waits for `practices.md` (G2).
- A lane **with a Python, Java, Go or Rust runtime** should run the examples
  once; this host cannot.
- The **B branch** (a cross-cutting principles layer) is not retired by this
  round; it was compared against C in §7.1 of
  `.agents/reports/good-implementation-definitions.md` and deferred.
- **G2 writes into the files G7 changed.** `task-20` (practices.md) owns
  `craft/`, `test/craft-inject.test.mjs` and `README.md` — the same files this
  round changed — so G2's changes to `selectCards`/`createLedger` and to
  `craft/craft-map.json` must keep the `examples` key and the
  `<language>#<number>^` address. The `examples` key is generated, so a G2
  regeneration must run `.agents/tools/regenerate-examples.mjs --write` rather
  than rewrite the key by hand.
- **The running GUI still serves the old module.** The installed plugin is a
  junction to this repository, so the craft files are re-read live while
  `craft/inject.mjs` is imported once per host process: the new path is proven
  in a probe over the shipped code, and the GUI needs a **restart** before it
  serves it.

## 7. The source-cost pass (the user's ruling of 2026-12-08)

The user (m07542): *"Remove eventhing about link like
`https://docs.oracle.com/javase/specs/jls/se17/html/jls-14.html` in the language
description, it is costly and not security."* The language description is the
five files under `skills/swarm-engineering/languages/`; the link is a declared
source. The ruling became requirement **G7-6** in
`.agents/requirements/g7-worked-examples.md`: a declared source must **resolve**
and must be **the smallest page that states the rule** — a whole specification
chapter, a module index or an API-surface dump is not acceptable, and where the
publisher offers no smaller page the heavy page stays and its size is
reported rather than swapped for a page that is merely about the topic.

**What was measured.** All 30 declared sources were fetched (30 sources, HTTP
200 on every one). Before the pass: **7 534 239 B** over the 28 that resolved,
plus two dead links — `java#12#1` (the JUnit API path) and `rust#11#2` (a
Rust-book file that was renamed) — both **404**. After the pass: **5 570 020 B**
over 30 live sources. The corpus pays **1 964 219 B less (−26.1 %)**, and no
declared source is dead any more.

**The five that moved** (only the `source` URL changed; the floor, the rule id,
the code and the caps are untouched):

| rule | was | now | why the new one states the rule |
| --- | --- | --- | --- |
| `java#6#1` | JLS §8.4.8 — 581 514 B | `https://docs.oracle.com/javase/tutorial/essential/exceptions/catchOrDeclare.html` — 22 434 B | Oracle's *"The Catch or Specify Requirement"*: **Catching Exceptions** (catch the narrowest type) and **Chained Exceptions** (keep the cause) — both halves of the bullet |
| `java#7#1` | JLS §14.20.2 — 420 797 B | `https://docs.oracle.com/javase/8/docs/technotes/guides/language/try-with-resources.html` — 12 412 B | Oracle's *"The try-with-resources Statement"*: the closing order and the suppressed exception, which are the corpus's own next bullets |
| `java#12#1` | **404** (dead) | `https://docs.junit.org/current/writing-tests/assertions.html` — 36 495 B | the JUnit user guide's *Assertions* chapter; the API javadoc it replaces is **995 801 B** |
| `rust#11#2` | **404** (dead; the real book file is `ch16-03-shared-state.html`, which never mentions poisoning) | `https://doc.rust-lang.org/std/sync/struct.Mutex.html` — 70 587 B | the standard library's authority for *"lock() returns a `Result` because of poisoning"* **and** for `PoisonError::into_inner`, which the code calls |
| `python#12#2` | pytest reference — 1 143 952 B | `https://docs.pytest.org/en/stable/how-to/tmp_path.html` — 40 114 B | the how-to page for the `tmp_path` fixture itself; the reference page was the whole pytest API |

**The heavy ones that stay**, with the reason in each case — the publisher's
only page for the rule, so no smaller page exists on its own site:

| source | bytes | why it stays |
| --- | --- | --- |
| `nodejs.org/api/crypto.html` | 1 209 495 | one page per Node module |
| `nodejs.org/api/test.html` | 989 707 | one page per Node module |
| `typescriptlang.org/tsconfig/` | 811 037 | the TSConfig reference is the only authority for the compiler options |
| `google.github.io/styleguide/tsguide.html` | 353 697 | the guide is one page |
| `typescriptlang.org/…/typescript-5-2.html` | 319 438 | the 5.2 release notes are one page |
| `pkg.go.dev/testing#TempDir` | 247 420 | one page per Go package |
| `docs.python.org/3/library/asyncio-task.html` | 177 213 | one page per standard-library module |
| `go.dev/doc/effective_go` | 142 872 | one page |
| `pkg.go.dev/sync#WaitGroup` | 126 862 | one page per Go package |
| `typescript-eslint.io/rules/no-floating-promises/` | 124 274 | one page per rule |

The rest (uber-go's style guide, Google's Java guide, the Python tutorial
chapter, `tempfile.html`, the Rust book chapters, the Rust style guide, PEP 257,
the Oracle tutorial, the JUnit guide, the std `Mutex` page) are 12 412–105 091 B
each and each is that publisher's single page for its topic.

**Honest notes on this pass.**

- The plugin never **fetches** a source — it delivers the URL as text with the
  example. The cost falls on whoever follows the citation: a lane verifying an
  example against its documentation, or a reader checking the floor.
- The first sweep reported three `ERR`s (`go#15#3`, `go#7#1`, `java#15#2`)
  after 27 rapid fetches; each re-probed on its own returned **200** with the
  same byte count. Transient connection failures, not dead links.
- The `java#6#1` page is served from the Oracle tutorial tree that the JDK 26/27
  docs are retiring — its sibling, the try-with-resources tutorial page, already
  answers **302** to the docs home. It is alive today and states both halves of
  the rule, but it is the one source of the thirty whose retirement is
  foreseeable; `java#7#1`'s replacement is already an archived page (the JDK 8
  technotes), which cannot be retired in place.
- The JUnit replacement is the **current** user guide (JUnit 6.1.3), not the
  JUnit 5 build: the versioned JUnit 5 user guide is no longer published at a
  stable URL, and the `assertEquals(expected, actual)` signature the corpus
  names is unchanged across both.
- Only URLs moved. The gate (571 checks, 0 failures) and the suite (15 suites,
  1488 checks) are green after the regeneration, and the declarations were
  regenerated by `.agents/tools/regenerate-examples.mjs --write`, never written
  by hand. The round is committed and pushed on the user's instruction (m07687);
  the earlier "nothing committed" (m06737) was the constraint the round was built
  under, and it was lifted afterwards.
