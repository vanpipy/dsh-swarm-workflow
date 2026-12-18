# Decision — the plugin measures itself, and the corpus cap becomes advisory

Date: 2026-12-09
Work item: `g10-measure-the-plugin`
Status: decided by the coordinator on the user's instruction; the implementation is round G10 (ledger row
`global-design r15`). **Amendment:** §3.6's corpus cap ("the corpus grows by at most twenty per cent") is demoted to
advisory by this decision. The per-example caps are not touched. The requirement of record's T1 and T7 are
implemented, not amended; the round's own requirement set is `.agents/requirements/g10-measure-the-plugin.md`.

## The question

The user (2026-12-09): *"Thanks, please design first, then implement to enhance the dsh swarm workflow."* The
question behind it is the one the SWE-CI comparison raised: this plugin ships a Code Health policy (the carrier's
§7.0) and **no instrument to measure its own health**. The policy governs every lane; it governs nothing about the
plugin itself. The comparison showed how the paper solves it and where this plugin does not:

- the paper keeps a **series** across rounds (MD:9 — "Maintainability can be revealed by tracking how functional
  correctness changes over time"; MD:25 — a brittle fix and a clean refactor look the same in a snapshot);
- the paper treats **zero-regression** as a standing property (MD:132 — "most models achieve a zero-regression rate
  below 0.25");
- the paper separates **structure from style** (MD:148 — "while the majority of LLMs (15 out of 20) outperform human
  oracle code on Pylint score, all 20 LLMs underperform on MI score");
- the paper leaves **verification to the harness** (MD:342-343, MD:400-403) and **scores only the problems it
  solved** (MD:148, MD:154).

So: what should this plugin take, and what should it refuse?

## The decision

1. **The plugin gets an instrument: `tools/health.mjs`.** It prints counts and nothing else — the shipped modules
   with their line counts and longest function spans, the shipped JavaScript lines, the functions holding more than a
   quarter of a module, the dependency edges, the shipped modules with no test reference, the craft corpus (bytes,
   examples, the cap, the delta), the craft rules per section, the craft topics without an addressable rule, and one
   "not measured" line. Every number states the method it was measured by. **There is no score, no grade, no rating
   and no composite**: §7.0 forbids an invented score, and a composite is an invented score with a longer name.
2. **The instrument is held by a gate: `test/module-coverage.test.mjs`.** It fails when a shipped module has no test
   reference, when a module exceeds its recorded line span, and when a module's longest function exceeds its recorded
   span. The recorded numbers live in `test/fixtures/health-baseline.json` and are the current measurements, so the
   gate and the instrument cannot disagree about what "current" means.
3. **The behavioural contract becomes standing: `test/task-graph-ops.test.mjs`.** The five graph answers are compared
   byte-for-byte on a frozen corpus on every run, against
   `test/fixtures/task-graph-answers.golden.json`. The design of record already promised that comparison for each
   of G5's three splits; it was made by hand, when a round remembered to, and thrown away. Now the suite holds it, and
   the frozen corpus is the suite's own fixture — never the repository's live `.agents/`, which moves every time a
   lane writes a report.
4. **The corpus cap becomes advisory.** §3.6's "the corpus grows by at most twenty per cent" is a style metric with
   no mechanism behind it, and the comparison found that style metrics and structure metrics disagree (MD:148). The
   instrument prints the corpus total, the cap and the delta; a round that exceeds the cap records the breach and the
   reason, the way G9 recorded its 191 bytes. **The cap is not an acceptance clause of any round.** The per-example
   caps (six per file, fourteen code lines each, 1 200 characters each, 2 400 per file in total, one per rule family —
   the numbers the `craft-examples` gate enforces at `test/craft-examples.test.mjs:96-101`)
   stay enforced: they bound one example and the `craft-examples` gate holds them.
5. **Every round report carries one honest count: `VERIFIED BY EXECUTION: N of M claims`.** A report that lists only
   what was verified hides what was not. The paper scores only the problems it solved (MD:148, MD:154); the G9 round
   had the same gap — 30 of 30 examples described their API and 18 of 30 could be executed — and the gap was only
   visible because the round measured it.
6. **G4 lands ahead of G2 and G3, on the user's instruction.** The design of record puts G4 after those rounds
   because the instrument's baselines are the shape they settle (§4.1). The user asked for the implementation now, so
   the recorded baseline is today's tree and **the numbers move when G2 and G3 land** — a red gate, then a recorded
   amendment. A re-baseline without a record (the new value, the old value, the reason, who and when) is a defect.

## What was refused, and why

- **EvoScore as a health number.** §7.3 and §7.4 forbid invented scores (`prompt-overlay.md:330-334`, `:343-344`),
  and the plugin has no basis for the paper's formula. Counts only.
- **The paper's thresholds** — MI above the human oracle, a zero-regression rate above 0.5, solved problems below
  50 %. They are numbers about twenty models on Python commit pairs; they are not thresholds for this plugin's corpus.
- **γ as a formula.** Rounds here are different work from each other, so the weight has no meaning. The *question*
  the paper asks — what offsets a regression? — is worth keeping, and §7.6's "improvements, regressions and unknowns
  reported separately" already answers it in prose.
- **The paper's setting as a template.** A hundred commit pairs, at most twenty rounds, 3 600-second timeouts: none
  of that is this plugin's shape.
- **The paper's absent limitations section.** §7.3's rule — report unavailable metrics as unknown, never invent them
  — is stronger than what the paper does, so the plugin keeps its own rule.
- **Loosening "a lane does not run the suite."** The lanes still do not run the suite; the coordinator runs it, and
  this round's report says who ran what.

## What this decision does not do

- It does not claim the plugin is healthy. The instrument counts; it does not judge, and no number in this round may
  be written as "the plugin improved" unless a number moved and the movement is recorded.
- It does not make G5's three splits safe. It gives them the instrument they need: a standing byte-identical
  comparison of the five answers, which is the acceptance the design of record already asked for.
- It does not make the ledger countable (take 1 of the comparison). That is G6's work, named and deferred: a
  markdown ledger with prose cells is not yet a series.
- It does not adopt the harness of take 4 (the harness owns verification). Named, deferred: the plugin's practice is
  already that the lane does not run the suite.

## The evidence

Filled in when the round's checks have run; see `.agents/reports/g10-round-report.md` for the full record and
`.agents/ledger.md` row r15.

**Filled 2026-12-09, after the round's checks ran.** Two lanes, four files between them and two of the coordinator's,
plus the records.

| Claim | Evidence | Source |
| --- | --- | --- |
| The instrument runs, prints nine sections and a "not measured" line, and writes nothing | `node tools/health.mjs` → nine sections + the line, exit 0; `git status --porcelain` byte-identical before and after | `.agents/reports/g10-lane-health.md` §2 |
| The gate can fail three ways, and each failure was proved on a copy outside the repository | Lane A's controls A–D (`D:\project\g10\control-a|-b|-c|-d`); the coordinator's own three controls (`D:\project\g10-control`), each failing with exactly one check | the two lane reports; the coordinator's runs |
| The instrument is able to be wrong | on a mutated copy its numbers moved (6 661 shipped lines; `hasSwarm` 23) | `.agents/reports/g10-lane-health.md` §5 |
| The five answers are a standing contract | `node test/task-graph-ops.test.mjs` → 11 checks, produced digest `ac88a393…` = the golden's digest on disk (40 843 bytes); a one-byte change in the golden → exactly one failing check, the byte-for-byte one; a missing golden → 3 failing checks and the golden still absent afterwards | `.agents/reports/g10-lane-contract.md` §5–§6; the coordinator's copy at `D:\project\g10-control2` |
| The counts are counts | zero occurrences of *score / grade / rating* in the instrument's output | `.agents/reports/g10-lane-health.md` §2 |
| The corpus cap is advisory and the per-example caps are not | the instrument prints 70 701 against 72 403 (delta −1 702); the craft gate's caps are unchanged at `test/craft-examples.test.mjs:96-101` | the coordinator's measurement; `test/craft-examples.test.mjs` |
| The round is green | `node test/run.mjs` → 17 suites, 1 551 checks, all passed | the coordinator's run and Lane A's |
| The numbers that move, move with a record | `test/fixtures/health-baseline.json` carries `updatedBy` / `updatedAt` / `previous`; the design of record's §5 was re-baselined with a dated note | `test/fixtures/health-baseline.json`; `.agents/designs/plugin-global-design.md` §5 |

**What the round cannot prove:** that the plugin is healthy. It counts; it does not judge.
