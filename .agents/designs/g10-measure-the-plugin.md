# G10 — The plugin measures itself, and the standing contract

The round design for round **G10** (ledger row `global-design r15`). It implements the
design of record's **G4** (`plugin-global-design.md:462-472`) and extends it with the
five takes the SWE-CI comparison found.

**The user's instruction (m10484):** *"Thanks, please design first, then implement to
enhance the dsh swarm workflow."* The source of the takes is the comparison of the
SWE-CI paper (`D:\project\papers\markdowns\2603.03823v4\2603.03823v4.md`, cited as
MD:n) with this plugin's own §7.0 Code Health and Change Risk policy. That comparison
was delivered read-only; nothing in the papers workspace was changed by it.

**Why G10 and not "G4".** The design of record's round G4 is the health instrument and
its gate. This round is that round plus three things the comparison added: a standing
behavioural contract, an advisory corpus cap, and one honest count per round report.
The board task is task-22 (G4), claimed and re-described; the design file is named for
the round so that the design of record and the round ledger can both point at it.

**Why it lands before G2 and G3.** The design of record says G4 follows G2 and G3
"because the instrument's baselines are the shape those rounds settle" (`:516-517`).
The user asked for the implementation now. So G10 records **today's tree** as the
baseline, and the recorded numbers move when G2 and G3 land — a red gate, then a
recorded amendment. That is the mechanism the design of record already promises
("the check fails when a number moves from its recorded value", `:468-469`), not a
defect. What G10 must not do is re-baseline silently.

---

## 1 The five takes, and where each one lands

| Take | What it says | Lands in G10 | Later |
| --- | --- | --- | --- |
| 1 | measure over rounds, not snapshots (MD:9, MD:25) | — | **G6**: the ledger becomes countable |
| 2 | zero-regression is a standing check, not a per-round proof (MD:132) | **the standing contract** (§5) | G5 uses it to accept each split |
| 3 | structure, not style (MD:148) | **the instrument** (§3) + **the advisory cap** (§6) | — |
| 4 | the harness owns verification (MD:342-343, MD:400-403) | — | named, deferred: the plugin's practice is already "the lane does not run the suite" |
| 5 | the survivorship gap is a number (MD:148, MD:154) | **one line per round report** (§7) | — |

**What G10 does not take** (recorded so a later round does not re-litigate it):
EvoScore as a health number; the paper's thresholds (MI > human, zero-regression >
0.5, solved < 50 %); γ as a formula; the paper's setting as a template; the paper's
absent limitations section; loosening the rule that a lane does not run the suite.
§7.0 forbids invented scores (`prompt-overlay.md:330-334`, `:343-344`), so the
instrument prints counts and the change risk stays qualitative.

---

## 2 What this round ships

| File | New or changed | Owner |
| --- | --- | --- |
| `tools/health.mjs` | new | Lane A |
| `test/module-coverage.test.mjs` | new | Lane A |
| `test/fixtures/health-baseline.json` | new | Lane A |
| `test/task-graph-ops.test.mjs` | new | Lane B |
| `test/fixtures/task-graph-answers.golden.json` | new | Lane B |
| `test/run.mjs` | changed: two suite names | coordinator |
| `package.json` | changed: one script (`health`) | coordinator |
| `.agents/designs/plugin-global-design.md` | changed: §3.6's cap, §4's G4 | coordinator |
| `.agents/requirements/g10-measure-the-plugin.md` | new | coordinator |
| `.agents/decisions/2026-12-09-the-plugin-measures-itself.md` | new | coordinator |
| `.agents/reports/g10-round-report.md` | new | coordinator |
| `.agents/ledger.md` | changed: row r15 | coordinator |

**The lanes' file sets are disjoint.** Lane A owns `tools/health.mjs`,
`test/module-coverage.test.mjs`, `test/fixtures/health-baseline.json`. Lane B owns
`test/task-graph-ops.test.mjs`, `test/fixtures/task-graph-answers.golden.json`. The
coordinator owns `test/run.mjs` (both suites are registered there, so the lanes never
touch the same file), `package.json`, and every `.agents/` record. No lane touches
`craft/`, `skills/`, `tools/task-graph/**`, or `index.js` — so G10 collides with
nothing that is in flight (G2, G3 and G5 are unclaimed or lead-owned elsewhere).

---

## 3 The instrument: `tools/health.mjs`

One file, no dependencies, Node ESM, reads the repository and prints counts. It
writes nothing. It never edits a file, never runs the suite, and never grades: every
number it prints is a count, and the numbers it cannot measure are named in a line
that says so.

**Its output, in order:**

1. `shipped modules` — one row per shipped JavaScript module: the repo-relative path,
   its line count, its longest function span (the declaration's name and the span),
   the test files that **reference** it, and the test files that **import** it.
   The shipped set is derived from `package.json`'s `files` list, so the manifest
   stays the source of truth; `test/` is excluded — a test is not a module.
2. `shipped JavaScript lines` — the total, and the module count.
3. `functions holding more than a quarter of a module` — the count and the names.
4. `dependency edges` — the import edges between shipped modules, and the count of
   external dependencies (today: zero).
5. `shipped modules with no test reference` — the count and the names. This number
   must be 0, and it is the number the gate enforces.
6. `craft corpus` — the five language files: bytes each, the corpus total, the
   advisory cap, the delta, and the cap's status. The example counts and characters
   per file, against the per-file caps the craft gate already enforces.
7. `craft rules per section` — per language file: the number of sections, and the
   thinnest sections by bullet count (the structure take: how thin is thin).
8. `craft topics without an addressable rule` — the count and the names.
9. `not measured` — one line, naming what this instrument does **not** measure:
   complexity, coverage percentage, performance, bundle size, behavioural health, the
   correctness of the examples in languages Node cannot run, and the runtime behaviour
   of the graph's five answers.

**The methods it states.** A number without its method is a claim. The instrument
prints its method in the header: how the shipped set is derived, how a function span
is measured, how a reference and an import are told apart, how the corpus bytes are
counted, and which fields are excluded from the craft counts. A reader must be able
to re-derive every number by hand from what the tool says.

**The function-span method** must reproduce the design of record's own recorded
baseline — `derive.mjs`'s `deriveGraph` at **1143** lines (`:532`). A span runs from a
top-level declaration's line to the line before the next top-level declaration; a
declaration is a line at column 0 that opens a function. If the instrument cannot
reproduce 1143, it states the method it actually used and says the number is not
comparable with the design of record's.

*Amended 2026-12-09, after Lane A measured it (`.agents/reports/g10-lane-health.md`).*
The wording above said a declaration "begins a new top-level statement"; that rule
under-measures — it gives `ops.mjs`'s `createOps` **924** lines, not the recorded
**961**. The instrument's **declaration-to-declaration** rule — a span runs from the
line that opens a function to the line before the next line that opens one —
reproduces the recorded spans at every commit: **1143** (`deriveGraph`), **961**
(`createOps`), **676** (`index.js`'s longest function). The instrument states the rule
it used, so the number and the method travel together.

**Flags:** `--json` prints the same numbers as JSON for a machine to read; the default
is a human-readable report. No flag writes anything.

---

## 4 The gate: `test/module-coverage.test.mjs`

Three clauses, each of which can fail, and each proved red by doing it:

1. **Every shipped module has a test reference.** A module is *referenced* when a
   file under `test/` contains its repo-relative path; it is *imported* when a test
   imports it. The check enforces the reference rule — the design of record's rule
   (`:534`, "shipped modules named by no test"). The instrument prints both sets, so
   a module held only by a mention in a string is visible as such and is named in the
   round report as a known weak spot. An **allowlist** exists for intentional
   exceptions; each entry carries a reason, and the allowlist is empty today.
2. **No shipped module exceeds its recorded line span.** The spans are recorded in
   `test/fixtures/health-baseline.json` — the *current* measurements, produced by the
   instrument itself, so the recorded numbers and the method agree by construction.
3. **No module's longest function exceeds its recorded span.**

**The update discipline.** A number that moves makes the gate red. The round that
moved it records the new number, the old number and the reason — in the baseline file
(`updatedBy`, `updatedAt`, `previous`), in the round report, and in the ledger row. A
re-baseline without a record is a defect, and the gate's own header says so.

**The instrument is the instrument, the gate is the gate.** The gate reads the
baseline file and the tree; it never runs the instrument's report, so the gate cannot
inherit a bug in the printer.

---

## 5 The standing contract: `test/task-graph-ops.test.mjs`

The design of record promises that each of G5's three splits is proved by "a
byte-identical comparison of the five answers' JSON on a frozen corpus before and
after" (`:351-353`, `:481`, `:483`). Today that comparison happens by hand, per
split, and is thrown away. G10 makes it a standing check, so the answer stops being a
claim and becomes a fact that holds on every later run.

- **The frozen corpus** is a fixture the suite writes into a throwaway workspace under
  the system temp directory, from literals in the suite — the pattern
  `test/task-graph-build.test.mjs` already uses. It carries a requirement set, a lane
  report and a board snapshot, so all five answers have something to answer about.
- **The golden file** is `test/fixtures/task-graph-answers.golden.json`: the five
  answers' JSON, produced by the current code from that fixture.
- **The comparison is byte-for-byte** on the JSON of the five answers
  (`runOp('coverage' | 'conflicts' | 'critical_path' | 'frontier' | 'expansion')`,
  `tools/task-graph/ops.mjs:1271`, `OP_NAMES` at `:28`), after exactly two
  normalisations, both named in the suite's header: the volatile timestamps
  (`generatedAt`, `derivedAt`, `capturedAt` — the normalisation
  `test/task-graph-build.test.mjs:110-118` already uses) and the absolute workspace
  root (a temp path that differs on every run). Everything else compares byte for
  byte.
- **A missing golden is red**, never green. The suite prints the expected JSON and
  the exact command that writes the golden, and a human decides.
- **Only the golden may be updated, and only deliberately.** The suite never rewrites
  it. A change in the answers is a change in the contract, and the round that makes it
  records the before and after.

**Why this closes the coverage gap.** The suite imports `tools/task-graph/ops.mjs` —
the one shipped module no test file names today — so clause 1 of the gate becomes
true without an allowlist entry. It also gives G5 the instrument its splits need.

---

## 6 The corpus cap becomes advisory

The cap is `72 403` bytes for the five language files (G7, `plugin-global-design.md:
396-399`). G9 broke it by a legitimate feature (thirty descriptions, +3 012 bytes) and
had to escalate 191 bytes; r14 removed the example urls and moved the corpus to
70 701 — 1 702 under. The cap has no mechanism behind it, and the comparison found
why: it is a style metric, and the paper's own result is that style metrics and
structure metrics disagree (MD:148 — 15 of 20 models beat the human oracle on
Pylint, all 20 lose on MI).

**What changes.** The corpus cap is **advisory**. The instrument prints the corpus
total, the cap, the delta and the status. A round that exceeds it records the breach
and the reason in its report — the same way G9 recorded 191 bytes over. The cap is
not an acceptance clause of any round.

**What stays.** The per-example caps the craft gate enforces (at most six per file, at
most twelve code lines each, at most 1 200 characters each, at most 1 800 per file in
total, one per rule family) are **not** advisory. They bound a single example, they
are enforced by a gate, and they are not what the comparison questioned.

---

## 7 One honest count per round report

Take 5: a report that lists only what was verified hides what was not. Every round
report ends with one line:

```
VERIFIED BY EXECUTION: 18 of 30 claims
```

and, when the number is not all of them, the reason the rest could not be executed.
G9's number is 18 of 30 (python 6, java 6, typescript 6; go and rust have no runtime
on this host). The ledger row carries the same count.

---

## 8 Acceptance

1. `node tools/health.mjs` runs, prints the nine sections above, and prints the
   "not measured" line. Its longest-function number for `derive.mjs` is **1143**, or
   the tool states the method it used instead.
2. `node tools/health.mjs --json` prints the same numbers as JSON.
3. `node test/module-coverage.test.mjs` is green, and is **proved red three times**:
   a shipped module's test reference removed; a module's line span exceeded; a
   module's longest function span exceeded. Each red proof is on a copy outside the
   repository, and the copy is left in place as the evidence.
4. `node test/task-graph-ops.test.mjs` is green, and is **proved red** when the
   golden file is changed by one byte on a copy outside the repository.
5. `node test/run.mjs` is green with two more suites than before, and the new suites
   print their check counts.
6. The instrument writes nothing: `git status --porcelain` over the repository is
   unchanged by a run of it.
7. The corpus total, the cap and the delta the instrument prints match the numbers
   this round's report records.
8. The design of record's §3.6 carries the advisory cap and §4's G4 carries this
   round's scope; the decision record names the user's instruction and the takes that
   were **not** taken.
9. The ledger row r15 names the lanes, the files, the verdicts and the evidence, and
   carries the "verified by execution" count.

---

## 9 Risks (§7.4)

**Medium.** The instrument is new code over the whole repository; the coverage gate
is a new red-able gate; the golden file is a new contract that a later round must
keep.

| Risk | Guardrail |
| --- | --- |
| A frozen number turns into noise that gets ignored | the baseline file records `updatedBy`, `updatedAt` and `previous`, and the gate's header says a re-baseline without a record is a defect |
| The instrument's method disagrees with the design of record's | the 1143 figure must be reproduced or the difference stated |
| The coverage rule is satisfied by a mention in a string | the instrument prints references and imports separately, and the weak spots are named in the report |
| The golden file is regenerated to make a red gate green | the suite never writes the golden; a change to the answers is a contract change and is recorded |
| The instrument becomes a score in disguise | counts only; no ratio is graded; §7.0's ban on invented scores holds; the "not measured" line stays |

**The change is reversible.** The instrument and the two suites are new files; the
changed files are `test/run.mjs` (two names), `package.json` (one script) and the
records. Removing the round restores the previous tree.

---

## 10 Out of scope

- G2's practices document, G3's single policy source, G5's three splits, G6's
  countable ledger: all untouched.
- `craft/`, `skills/`, `tools/task-graph/**` and `index.js`: untouched. A GUI restart
  is therefore not needed for G10.
- The paper's own numbers: not adopted, not re-derived.
- The harness of take 4: named, deferred.

## 11 The records this round writes

- `.agents/requirements/g10-measure-the-plugin.md` — the requirement set of record,
  one requirement per acceptance clause, each with its check and its source.
- `.agents/decisions/2026-12-09-the-plugin-measures-itself.md` — the decision: the
  instrument, the standing contract, the advisory cap, the takes not taken, and the
  user's instruction.
- `.agents/reports/g10-round-report.md` — the round's report: what each lane built,
  the red proofs, the numbers, and the "verified by execution" line.
- `.agents/ledger.md` — row `global-design r15 (G10)`.
- `.agents/designs/plugin-global-design.md` — §3.6 (the advisory cap) and §4 (G4's
  scope as implemented, with the G2/G3 note).
