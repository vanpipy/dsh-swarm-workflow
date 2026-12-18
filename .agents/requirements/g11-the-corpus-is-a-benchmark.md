# G11 — The corpus is a benchmark: SWE-CI's method applied to `skills/swarm-engineering/`

The requirement set of record for round G11 (ledger row `global-design r16`). The round design is
`.agents/designs/g11-the-corpus-is-a-benchmark.md`; the source of the method is the SWE-CI comparison the user asked
for (m10484) and the user's instruction of 2026-12-09 (m11083): *"the new things about the evaluating is to focus on
the `skills/swarm-engineering/*`, not the plugin itself"*.

**Scope, decided by the user:** every file under `skills/swarm-engineering/` — `shared.md`, the five language files,
`developer.md`, `tester.md`, `reviewer.md`, `swarm-engineering.md` — together with the declaration table
`craft/craft-map.json`. **The pilot is one pair, end to end** (P1).

**Amended 2026-12-09 (round G13, ledger row `global-design r18`): the harness is withdrawn.** The user's instruction of
this date withdrew `tools/corpus-bench.mjs`, and with it everything that existed only to feed it: the gate
`test/corpus-bench.test.mjs`, the pair file `.agents/corpus-pairs.json`, its generator `.agents/tools/corpus-pairs.mjs`,
and the `.gitattributes` stanza that pinned the pair file byte for byte.

- **Withdrawn:** G11-1 (the pairs), G11-2 (the harness runs the gates), G11-3 (the agent's workspace holds no oracle),
  G11-4 (the requirement is derived from the failing clauses), G11-5 (the metrics are counts), G11-6 (the pilot: one
  pair, three arms) and G11-8 (the gate can fail). Each names the harness, the pair file or their gate, and none of
  them can be checked any more.
- **Still standing:** G11-7 (the series — the tool `.agents/tools/corpus-series.mjs` is not withdrawn, and its own G12
  amendment stands) and G11-9 (the records tell the truth — the report and the ledger row `global-design r16` are
  what they were).
- **The frozen interfaces below** — the pair file `.agents/corpus-pairs.json` and the harness CLI
  `node tools/corpus-bench.mjs` — are withdrawn with the harness; their shapes are kept here as the record of the
  interfaces that were.
- **What replaces it:** round G13's style measurement — `tools/code-style/check.mjs` with its two modules, the gate
  `test/style-check.test.mjs`, and the design `.agents/designs/g13-style-measurement.md`. It measures an
  implementation against the corpus's own style rules; it scores nothing and grades nothing.

**Amended 2026-12-10 (the user's instruction, m12990: *"collect them as tools/code-style/*"*):** the replacement named
above is `tools/code-style/check.mjs`, with `tools/code-style/rules.mjs` and `tools/code-style/detectors.mjs` beside
it. The collection moves three files and withdraws no requirement below.

The clauses below are kept as they were written: a requirement that was true when it was made stays true, and the
withdrawal is this amendment, not a rewrite.

## G11-1 The pairs are generated from the diffs and calibrated by execution

`.agents/corpus-pairs.json` names, per candidate, the base commit, the oracle commit, the subject files, the test set
(the oracle's test files), the overlay (the oracle's `craft/` tree, when the gate reads it) and the calibration. The
file is **derived from the diffs**, not hand-written, and a pair **qualifies** only when it is calibrated by execution:
at the oracle commit every clause of the test set passes, and at the base commit at least one clause of it fails. A
pair that fails either test is recorded as **not a pair**, with the reason — never dropped.

**check:** the file names every candidate commit, each with its measured calibration; the pairs whose calibration
fails are listed with their reason; re-running the calibration from the file reproduces the same verdicts.

**source:** `.agents/designs/g11-the-corpus-is-a-benchmark.md` §4; the candidates and their measured diffs in §4's
table.

## G11-2 The harness runs the gates; the agent cannot

`tools/corpus-bench.mjs` materializes a pair's base corpus in a throwaway workspace, overlays the oracle's test tree
(and its `craft/` tree when the gate reads it), runs the test set, and reports counts. It **never calls a model** and
never lets the agent run the gates: the agent receives a workspace and a requirement, and the harness is what measures.
The harness prints that it ran the gates.

**check:** `node tools/corpus-bench.mjs pairs|prep|judge|oracle|noop` behaves as the design's CLI table says; a run
shows the harness running the test set; the agent's workspace holds no runner.

**source:** `.agents/designs/g11-the-corpus-is-a-benchmark.md` §5; MD:342-343, MD:400-403 (the paper's agents may not
run the tests).

## G11-3 The agent's workspace holds no oracle

The workspace holds the base corpus as **files without `.git`**. The oracle's diff, the oracle's report
(`.agents/reports/craft-truth-g1.md`) and the oracle commit are not in it, and the harness **asserts** this before the
run.

**check:** the harness refuses to start a run whose workspace contains `.git`, the oracle's report, or a reference to
the oracle commit; the refusal is proved by attempting it.

**source:** `.agents/designs/g11-the-corpus-is-a-benchmark.md` §5, rule 3.

## G11-4 The requirement is derived from the failing clauses

The pair file stores the **task**, not the answer. The harness runs the test set at the base, collects the failing
clauses, and the requirement is written from those clauses. The human's own account of the oracle's work is the
oracle's answer: it is read by the coordinator to check the oracle arm, and it never reaches the agent.

**check:** the pair file contains no requirement text derived from the oracle's diff; the requirement handed to the
agent names only the failing clauses and their locations; the coordinator can state which document was withheld.

**amended 2026-12-09, after the pilot's first prep, by execution:** the clause list has two variants, and the round
measures both. The **default** requirement carries, for each failing clause, the text the gate itself reported when the
clause failed at the base ("the label -> the detail"), because the gate pins exact sentences: a requirement that named
only the label and the location left the agent with no way to satisfy the clause, and the pair was unsolvable for every
candidate (measured: the no-op and the oracle arms green on the oracle's clauses, but the agent arm could not reach
`solved` without the wording). The **blind** requirement — the labels and the locations alone, exactly as this check
reads — is written by `prep <pairId> --no-detail` and is the control that measures what the detail is worth. Both are
derived from the failing clauses and their gate-reported details, never from the oracle's diff; the check above is
therefore met by the blind variant, and the amended default adds the gate's own words to the same clause list. The
round report carries the two arms' numbers side by side.

**source:** `.agents/designs/g11-the-corpus-is-a-benchmark.md` §5; MD:102, MD:106 (the requirement is the contract, the
oracle is not shown to the implementer).

## G11-5 The metrics are counts, and the report names what was not measured

Every metric is a count over clauses: **solved**, **zero-regression**, **regressions**, **turns**, **topic coverage**,
**delivery**. There is no score, no composite, no grade. The report names what was **not** measured: whether a rule is
*true*, whether the prose is readable, and whether a lane does better because of it.

**check:** the harness's output carries no score, grade or rating; the round report names the three unmeasured things;
the word "EvoScore" does not appear as a metric.

**source:** `.agents/designs/g11-the-corpus-is-a-benchmark.md` §6 and §9; the G10 decision's refusals.

## G11-6 The pilot: one pair, three arms

The pilot runs **P1** (`593eee6`, the five language files, the new gate `test/craft-truth.test.mjs`) in three arms:
the **agent**, the **oracle** (the human's corpus diff, applied) and the **no-op** (the base unchanged). The oracle
must be green; the no-op must be red on the same clauses; the agent's result is counted and reported beside them.

**check:** the pilot's three results are in the round report with the harness's own JSON; the oracle arm is green on
the test set; the no-op arm is red on the clauses the oracle fixes.

**source:** `.agents/designs/g11-the-corpus-is-a-benchmark.md` §4 (P1) and §14, check 3.

## G11-7 The series: the corpus's metrics at every commit that touched it

`.agents/tools/corpus-series.mjs` measures the corpus's metrics at every commit that touched
`skills/swarm-engineering/` — bytes per file, rules per section, topics without an addressable rule, the examples, and
the gates' clause counts where the gates exist — and writes `.agents/reports/g11-corpus-series.md`. Every number is
measured on the tree at that commit. The HEAD row must equal the series' own re-measurement of that commit.

**check:** the series covers every commit in the corpus's history; each row's numbers are reproducible from that
commit; the HEAD row reproduces itself.

**Amended 2026-12-09 (round G12, ledger row `global-design r17`):** the cross-check against `node tools/health.mjs` is
withdrawn — the instrument was removed on the user's instruction. The series measures these numbers itself, so the
check that stands is that the series reproduces its own rows; the tool no longer runs any other instrument
(`.agents/tools/corpus-series.mjs` lost `runInstrument()` and its `summariseWorkingTree()` helper, and its report
section "The HEAD row and the instrument" now reads "The HEAD row").

**source:** `.agents/designs/g11-the-corpus-is-a-benchmark.md` §8; MD:9 (maintainability is visible over time).

## G11-8 The gate can fail, and its failures are proved

`test/corpus-bench.test.mjs` proves, each on a copy outside the repository: (1) the calibration refuses a pair whose
oracle is not green or whose base is not red; (2) `solved` goes false when the requirement's clause is removed;
(3) `zero-regression` goes true when a previously-passing clause is broken; (4) the harness's run shows the gates ran
in the harness and the agent's workspace holds no runner; (5) the no-op arm fails and the oracle arm passes. Each
proof must fail with exactly one check.

**check:** five red proofs, each on a copy outside the repository, each quoted with its exact FAIL text.

**source:** `.agents/designs/g11-the-corpus-is-a-benchmark.md` §7.

## G11-9 The records tell the truth, and the requirement of record is implemented, not amended

`.agents/reports/g11-round-report.md` carries `VERIFIED BY EXECUTION: N of M claims`, the pairs that qualified and the
ones that did not, the pilot's three arms, the series' summary, and the statement that **the numbers carry no
statistical power** (N is small — three crisp pairs at most). The ledger row `global-design r16` names the lanes, the
files, the verdicts and the evidence. **The requirement of record (`.agents/requirements/global-design.md`) is
implemented, not amended**: this round measures the corpus those requirements describe; it changes no rule and no cap.

**check:** the report carries the line and the count, and states the power limit; the ledger row exists; no requirement
of record was edited.

**source:** `.agents/requirements/g10-measure-the-plugin.md` G10-7 and G10-9 (the house pattern this round follows).

---

## The frozen interfaces (both lanes code to these)

**The pair file** `.agents/corpus-pairs.json`:

```json
{
  "version": 1,
  "subject": "skills/swarm-engineering/** + craft/craft-map.json",
  "pairs": [
    {
      "id": "P1",
      "base": "<sha>",
      "oracle": "<sha>",
      "subjectFiles": ["skills/swarm-engineering/languages/python.md", "..."],
      "testSet": { "files": ["test/craft-truth.test.mjs"] },
      "overlay": [],
      "calibration": {
        "oracleGreen": true,
        "baseRedClauses": ["..."],
        "measuredAt": "2026-12-09"
      },
      "status": "qualified"
    }
  ],
  "rejected": [ { "id": "P7", "reason": "the oracle is not green on its own test set" } ]
}
```

**The harness CLI** `node tools/corpus-bench.mjs`:

| Command | Contract |
| --- | --- |
| `pairs` | prints every pair and its calibration; exit 0 |
| `prep <pairId>` | materializes the base corpus in a throwaway workspace, overlays the test tree, runs the test set at the base, writes the failing clauses and the derived requirement into the workspace, prints the workspace path and the requirement; exit 0 |
| `prep <pairId> --no-detail` | the same, with the requirement's clause list carrying the labels alone: the blind arm's requirement, added 2026-12-09 so the round can measure what the default requirement's detail is worth |
| `judge <pairId> --workspace <path>` | runs the test set on the agent's workspace; prints one JSON object `{pair, arm, basePass, baseFail, finalPass, solved, regressed, turns, workspace}` |
| `oracle <pairId>` | applies the oracle's subject diff to a fresh workspace and measures it; prints the same JSON with `arm: "oracle"` |
| `noop <pairId>` | measures the base unchanged; prints the same JSON with `arm: "noop"` |

**The series' columns** (`.agents/reports/g11-corpus-series.md`): commit · date · subject · corpus bytes · rules per
file · topics without an addressable rule · examples · gate clauses at that commit · what the commit did.

## The lanes

| Lane | Owns | Task |
| --- | --- | --- |
| corpus-writer | `.agents/corpus-pairs.json` | G11-1 — the pairs, generated and calibrated |
| path-fixer | `tools/corpus-bench.mjs`, `test/corpus-bench.test.mjs` | G11-2, G11-3, G11-5, G11-8 — the harness and its gate |
| edge-maker | `.agents/tools/corpus-series.mjs`, `.agents/reports/g11-corpus-series.md` | G11-7 — the series |
| the coordinator | `test/run.mjs`, this requirement set, `.agents/ledger.md`, `.agents/reports/g11-round-report.md` | G11-4, G11-6, G11-9 — the requirement, the pilot, the records |

## What this round cannot prove

That the corpus is **good**. The benchmark measures structure and regression; the truth of a rule is a lane's
re-verification, and the effect of the corpus on a lane's output waits on the deferred `tools/policy-ab.mjs` decision.
With three pairs the numbers carry **no statistical power**: this round demonstrates a method, and it says so.
