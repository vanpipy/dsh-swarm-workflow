# G11 lane A — the pairs: the corpus's own history, generated from the diffs and calibrated by execution

- **Lane:** A (Developer) · **Board task:** `task-57` · **Requirement:** **G11-1** (`.agents/requirements/g11-the-corpus-is-a-benchmark.md`)
- **Design:** `.agents/designs/g11-the-corpus-is-a-benchmark.md` §4
- **Files written (the lane's whole write scope):**
  - `.agents/corpus-pairs.json` — the pair file (479 170 bytes)
  - `.agents/tools/corpus-pairs.mjs` — the generator/calibrator that produces it
  - this report

- **Amended 2026-12-09 (round G13, ledger row `global-design r18`): the files this lane wrote are withdrawn.** The
  pair file `.agents/corpus-pairs.json` and its generator `.agents/tools/corpus-pairs.mjs` are gone, with the harness
  `tools/corpus-bench.mjs` and the gate `test/corpus-bench.test.mjs` that existed to feed them, and with the
  `.gitattributes` stanza that pinned the pair file byte for byte. What this report records stays as it was written:
  the ten candidates and their measured calibrations, the seven qualified and the three rejected with their reasons,
  the byte-identity claim, the schema, the discrepancy of §5, and the file's size. The commands in §7 have nothing
  left to run. What replaces the pair file is round G13's style measurement (`tools/code-style/check.mjs`, design
  `.agents/designs/g13-style-measurement.md`), which measures an implementation against the corpus's own style rules.

- **Amended 2026-12-10 (the user's instruction, m12990: *"collect them as tools/code-style/*"*):** the replacement named
  above is `tools/code-style/check.mjs`. The collection moves three files and changes nothing this report records.

---

## 1 What was built

`.agents/corpus-pairs.json` names every commit that touched `skills/swarm-engineering/` as a candidate pair: its
**base** (the oracle's first parent), its **oracle**, the **subject files** the diff touched, the **test set** (the
oracle's test files), the **overlay** (the oracle's `craft/` tree where the diff changed it) and the **calibration**
(`oracleGreen`, `baseRedClauses`, `measuredAt`).

The file is **derived from the diffs**, never hand-written: `.agents/tools/corpus-pairs.mjs` measures every number in it
from git and from an execution of the gates. Running the generator again reproduces the file byte for byte.

```powershell
node .agents/tools/corpus-pairs.mjs            # calibrate, write .agents/corpus-pairs.json, print the summary
node .agents/tools/corpus-pairs.mjs --verify   # re-run the calibration; exit 0 iff every recorded verdict reproduces
```

The generator has two other modes for probing: `--dry-run` (calibrate and print, write nothing) and `--only <id>`
(one candidate, writes nothing).

## 2 How a pair is derived — the rules, not the names

| Field | The rule |
| --- | --- |
| candidate set | every commit in `git log -- skills/swarm-engineering/` — **ten**, of which the design names seven (P0–P6); the other three (P7 `8f5ca99`, P8 `eab6858`, P9 `660a959`) keep the ids the generator assigns them in commit order |
| `base` | `git rev-parse <oracle>^` — the oracle's first parent |
| `subjectFiles` | `git diff --name-status base..oracle -- skills/swarm-engineering/` |
| `testSet.files` | `git diff --name-status base..oracle -- test/`; when the diff changes **no** test file the candidate's **whole test tree** at the oracle is the test set (the design's rule for P4 and P6) |
| `overlay` | `git diff --name-status base..oracle -- craft/` — the mechanism the gate reads, fixed infrastructure |
| `calibration.oracleGreen` | at the oracle, **every clause** of the test set passes |
| `calibration.baseRedClauses` | at the base, the clauses of the same test set that **fail** |
| `calibration.measuredAt` | the oracle commit's commit date — a date, not a wall clock, so the file is byte-deterministic |
| `status` | `qualified` when the oracle is green **and** the base is red on at least one clause; otherwise `rejected`, with the reason in `rejected[]` |

**The clause producers** are the `.test.mjs` files among the test set that exist at the oracle. `test/run.mjs` and
`test/lib/*.mjs` are part of the test set (the design counts them) but they are not gates, so they produce no clause.

**The base workspace** is built as: the base's tree, with the oracle's whole `test/` tree laid over it, and the
overlay's `craft/` files copied over it. The corpus is the base's; the tests and the mechanism are the oracle's. That
is the harness's rule in the design, executed.

**How a clause is read:** the house gates print `ok    <label>` for a clause that passed and `FAIL  <label>` for one
that failed (`test/craft-examples.test.mjs:149`, `test/craft-inject.test.mjs:69`, `test/method.test.mjs:269`), and exit
non-zero when a clause failed. A gate that exits non-zero **without** naming a clause counts as a failing clause with
its own first error line as the reason — a gate that dies is red.

## 3 The measured table — every candidate, every calibration

| id | base | oracle | subject | test | overlay | oracleGreen | base red clauses | measuredAt | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P0 | `17170e4` | `619b985` | 5 | 4 | 0 | yes | 68 | 2026-11-14 | **qualified** |
| P7 | `619b985` | `8f5ca99` | 1 | 5 | 0 | yes | 4 | 2026-11-14 | **qualified** |
| P4 | `8f5ca99` | `854f34c` | 6 | 10 (whole tree) | 0 | **no** | 0 | 2026-11-14 | rejected |
| P8 | `ba9cec4` | `eab6858` | 1 | 10 (whole tree) | 0 | yes | 0 | 2026-11-14 | rejected |
| P9 | `eab6858` | `660a959` | 1 | 10 (whole tree) | 0 | yes | 0 | 2026-11-14 | rejected |
| P5 | `7653903` | `6a09345` | 7 | 11 | 0 | yes | 43 | 2026-11-26 | **qualified** |
| P6 | `816cec6` | `7822207` | 1 | 9 | 0 | yes | 18 | 2026-12-06 | **qualified** |
| P1 | `1ab85f3` | `593eee6` | 5 | 2 | 0 | yes | 20 | 2026-12-08 | **qualified** |
| P2 | `4c35638` | `9e2f8bd` | 5 | 4 | 4 | yes | 366 | 2026-12-08 | **qualified** |
| P3 | `5cb5973` | `2ab31d6` | 5 | 2 | 3 | yes | 410 | 2026-12-09 | **qualified** |

**Seven qualified, three rejected.** The subject/test/overlay counts agree with the design's §4 table for every
candidate the table names (P0 5/4/0, P1 5/2/0, P2 5/4/4, P3 5/2/3, P5 7/11/0, P6 1/9/0); for P4 the diff's test count
is 0 and the test set is the whole tree (10 files) by the design's own rule.

### The three rejections, with their measured reason

- **P4 (`854f34c`) — the oracle is not green on its own test set.** 18 clauses fail at the oracle itself, all in
  `test/skill-stamp.test.mjs`: the bundle registers 10 skills where the test expects 6, and the registered order is
  `["swarm-engineering","swarm-craft-shared","swarm-craft-developer","swarm-craft-tester","swarm-craft-reviewer",
  "swarm-craft-python","swarm-craft-java","swarm-craft-go","swarm-craft-typescript","swarm-craft-rust"]` where the test
  expects the first six. The commit added the four language files without updating the stamp test, so the repository
  was **red at that commit** — the pair's own oracle fails. The design's caution ("P4 and P6 qualify only if their
  whole test tree is the test set") resolves to: **P4 does not qualify.**
- **P8 (`eab6858`) and P9 (`660a959`) — the base is green.** Both are documentation-only changes to
  `skills/swarm-engineering/languages/rust.md` with no test change; the oracle's own test tree passes unchanged at
  their base, so there is nothing for an agent to fix and nothing for the calibration to distinguish.

Both rejections are in the file, with their reason. Nothing was dropped: all ten candidates are named.

## 4 Verification

**The calibration reproduces.** `node .agents/tools/corpus-pairs.mjs --verify` (44 s):

```
re-generated the file from the diffs: byte-identical to the recorded file: yes
every recorded verdict reproduces (10 candidate(s)).
exit=0
```

`--verify` re-measures all ten candidates from the diffs, compares each recorded `oracleGreen`, the recorded set of
`baseRedClauses` and the recorded `status` against the fresh measurement, and fails with exit 1 on any difference. It
writes nothing.

**The schema conforms exactly.** The file's top keys are `version, subject, pairs, rejected`; each pair carries
`id, base, oracle, subjectFiles, testSet{files}, overlay, calibration{oracleGreen, baseRedClauses, measuredAt}, status`;
`rejected[]` carries `id, reason`. A scratch checker (outside the repository) confirmed there is **no missing and no
extra key** at any level, and that `version` is `1` and `subject` is `skills/swarm-engineering/** + craft/craft-map.json`.

**The pilot's clauses are named, and the oracle's own report corroborates them.** P1's 20 failing clauses are in the
file, each as `test/craft-truth.test.mjs: <clause>: <what the base still carries>`. The oracle's own account,
`.agents/reports/craft-truth-g1.md`, prints the base run's `FAIL` lines for the same clauses: its lines 273–274 are the
`FAIL  rust-question-mark: the wrong text is gone from rust.md` clause, with the same detail — the file still carries
the wrong text about `E: Debug`. That is the clause this calibration measured at P1's base. The four `overflow`
clauses are the integer-overflow rule that report's §2 names as its work item ("the integer-overflow rule — now in all
five files"). The remaining clauses are go-maps-keys-floor, rust-duration-since and the corpus-wide "every craft file
is free of the eight wrong rules".

**The repository's own suite still runs.** `node test/run.mjs` → `17 test suites, 1551 checks executed`,
`1 of 17 SUITE(S) FAILED`. The failure is `module-coverage.test.mjs`, on two checks that name
`tools/corpus-bench.mjs` — **lane B's in-flight module**, which no test references yet and which is not in the
baseline record. Neither failing check concerns this lane's files: `.agents/` is not in `package.json`'s `files`
manifest, so `.agents/tools/corpus-pairs.mjs` is not a shipped module and the coverage clause does not apply to it.
`method.test.mjs` (172 checks), `craft-examples.test.mjs` (610) and `task-graph-ops.test.mjs` (11) all pass.

## 5 A discrepancy found, and how it was resolved

The oracle's own account of its work, `.agents/reports/craft-truth-g1.md`, names **`d4c147b`** as the base of P1. The
oracle's first parent — the base the design defines ("the oracle's parent") — is **`1ab85f3`**. Measured:
`d4c147b` **is an ancestor** of `1ab85f3`, and `git diff --name-status d4c147b 1ab85f3` touches exactly two files,
`.agents/designs/plugin-global-design.md` and `.agents/ledger.md`. The corpus, the tests and the craft tree are
**identical at both commits**, so the two bases are interchangeable for the corpus; the file records the parent, and
this note records the equivalence.

## 6 What was not verified, and the limits of the measurement

- **The calibration does not isolate the host.** The gates run inside the archived tree with that tree as the working
  directory, but a gate that reads the host's installation reads the host. I did not measure whether that changed any
  clause. The gates ran unmodified; nothing was stubbed.
- **The clause reader depends on the house output shape** (`ok    <label>` / `FAIL  <label>`). Every candidate's
  oracle run printed at least one clause — otherwise it could not have been green, and P4's rejection names 18 of them
  — so the reader worked on all ten. A gate with another shape would be counted as a gate that died, which is red: a
  false rejection, not a false qualification.
- **A gate that times out** (120 s) is recorded as a failing clause with the timeout as its reason. No candidate hit
  the timeout.
- **The overlay is the `craft/` diff only.** A gate that reads a `craft/` file the diff did not touch and the base
  lacks would fail at the base for the wrong reason; no candidate showed that (the failing clauses name corpus content).
- **`measuredAt` is the oracle commit's date**, not the moment of the measurement. The file has to be byte-identical
  across runs, and the schema's example shows a date.
- **The file is 479 170 bytes**, dominated by P2's 366 and P3's 410 clause strings. The clause text is the gate's own
  wording; it is not summarised.
- **The numbers carry no statistical power.** Ten candidates, seven qualified, and a corpus of prose: this measures a
  method, and the verdicts say which pairs would survive it — not that the corpus is good.
- **`pairs[]` holds every candidate**, not only the qualified ones, because the frozen schema gives each pair a
  `status` and G11-1 asks the file to name every candidate with its calibration; `rejected[]` lists the three that
  did not qualify with their reason.

## 7 The commands, for a reader who wants to run them

```powershell
node .agents/tools/corpus-pairs.mjs --verify      # re-measure all ten; byte-identical + every verdict reproduces
node .agents/tools/corpus-pairs.mjs --only P1 --dry-run   # one candidate, writes nothing
node test/run.mjs                                 # the repository's own suite (one lane-B failure)
```
