# task-graph-establishment/T5 — the bed's follow-up: KD-09's cause was false, and G-05 now has a failure proof

Board task **task-14**. Requirement cited as `task-14`. Repo `D:\project\dsh-plugins\dsh-swarm-workflow`, branch `004-graph-task-capability`. No commit, no push.

The Lead accepted task-12 (bed exit 0, `checks: 46 total — 43 PASS, 3 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP`, matrix `17 mutations, 40 pairs — 38 discriminate, 2 known defects, 0 failures`, `test/run.mjs` 843 checks exit 0) and handed back **one** finding: the cause registered for KD-09 is false, and G-05 therefore still has no failure proof. This report records what was established, what changed, the evidence, what was not covered, and every failure.

---

## 1. What you established

### 1.1 The false cause, and where it stood

KD-09's registered cause read:

> the requirement format has no `id:` field (`tools/task-graph/derive.mjs:87-88` accepts `requirement`, `check` and `source` only), so an added `id:` line is ignored and `writtenIds`/`derivedIds` do not move

It was registered in the bed's own registry and repeated, word for word, in five documents:

| place | what it said |
|---|---|
| `docs/validation/graph-lab/tools/mutations.mjs` | the `MATRIX_DEFECTS` entry `KD-09` (the registry) |
| `docs/validation/graph-lab/acceptance.md` | the §4 defect register |
| `docs/validation/graph-lab/test-plan.md` | §7's "mutations that did not hold" table **and** §9's known-defect table |
| `docs/validation/graph-lab/requirements.md` | the matrix-level paragraph of the re-baseline section |
| `docs/validation/graph-lab/expectation-vs-defects.md` | §3's comparison table |

### 1.2 The real rule

**`id:` IS part of the requirement format now, and the reader honours it.** Two independent pieces of evidence, both from the bed's own runs:

- the conventions corpus (layer F) carries four requirement blocks whose ids are written in `id:` lines, and **F-01 reads all four** — `writtenIds` 4, `derivedIds` 0 — with the board covering three of them;
- the frozen corpus's fourteen ids live in their **headings**, and G-05 expects `writtenIds` 14 / `derivedIds` 0 (`tools/checks.mjs:148-149`, the check itself, unchanged by this lane) — so the reader counts a heading id as a *written* id, and counts a written `id:` line as a written id too.

The rule that decides what a block's id is, then, is: **the id a block carries comes from its heading, unless the block carries a written `id:` line — and a block that has neither falls back to a derived positional id.**

### 1.3 Why G-05 could not move under the old M-07

The old M-07 (`tools/mutations.mjs`, the M-07 entry) inserted an `id:` line into the block headed `## R-01 Core counting API` — `docs/validation/graph-lab/fixture/.agents/requirements/textmetrics-lab.md:31` — with the value `R-01`. That value is **the id the block already carried from its heading**. So:

- the block's id did not change → the reader still saw one written id for it;
- `writtenIds` stayed 14 and `derivedIds` stayed 0 → G-05's observation could not move.

The mutation was a no-op **for the observation** — not a parser gap. The defect was in the mutation, not in the reader, and the registered cause said the opposite. That is the exact reason a reader who trusted the registry would have concluded W1.1 never landed.

### 1.4 The corruption that does move G-05

Strip the id token from one block's **heading** (`## R-01 Core counting API` → `## Core counting API`) and that block has neither a heading id nor a written `id:` line: it falls back to the derived positional id, so `writtenIds` 14 → **13** and `derivedIds` 0 → **1**. Measured, not asserted: see §3.

---

## 2. What you changed

| file | change |
|---|---|
| `docs/validation/graph-lab/tools/mutations.mjs` | **M-07 re-targeted** — it now strips the id token from one block's heading (the note reads `strip the id token from one requirement block heading, so that block falls back to a derived id`). The `KD-09` entry was **deleted** from `MATRIX_DEFECTS`, and a new export `MATRIX_DEFECTS_RETIRED` was added carrying **KD-09** and **KD-10**: each with the cause that was registered, the repair, and the date it was retired. The entries stay, so the repair is checkable instead of merely asserted. |
| `docs/validation/graph-lab/tools/run.mjs` | imports `MATRIX_DEFECTS_RETIRED` and prints a `retired matrix-level defects` block in the summary, beside `open known defects` — so every run shows the retirement and the numbers it moved. |
| `docs/validation/graph-lab/acceptance.md` | the KD-09 row was removed from the §4 register and a retirement table (KD-09, KD-10) added after it; §4's closing paragraph and §6's paragraph now say one matrix-level entry stays open (KD-07) and name both retirements. |
| `docs/validation/graph-lab/test-plan.md` | §7's "mutations that did not hold" table carries the corrected cause and the repair for KD-09; §9's known-defect table lost the KD-09 row and §9 gained the retirement paragraph; §9's and §9.1's closing paragraphs now say KD-07 is the one open matrix-level entry. |
| `docs/validation/graph-lab/requirements.md` | the re-baseline section's closing paragraph now names KD-07 as the one open matrix-level entry, and a retirement table for KD-09 and KD-10 was added, pointing at `MATRIX_DEFECTS_RETIRED`. |
| `docs/validation/graph-lab/expectation-vs-defects.md` | §1's note and summary item 3, §3's comparison table (split into three rows: KD-07 open, KD-09 retired, KD-10 retired), §3's closing paragraph, §6's item 2 and §7's paragraph all name the corrected cause and the retirement. |
| `docs/validation/graph-lab/report-bed.md` | the first lane's delivery report: the M-07 row now reads `strip the id token from one requirement block's heading … **G-05 moves** — writtenIds 14 → 13, derivedIds 0 → 1`; §4's item 1 was rewritten with the corrected cause and the repair; §4's item 3 and the M-11 row were updated too, because KD-10's retirement had been recorded in the other four documents and missed here. |

**Before → after**

| | before | after |
|---|---|---|
| matrix-level defects still open | 2 (KD-07, KD-09) | **1 (KD-07)** |
| matrix-level defects retired (kept in the registry) | 1 (KD-10) | **2 (KD-09, KD-10)** |
| checks | 46 | 46 (no check was added, none was removed) |
| PASS / KNOWN-DEFECT / UNEXPECTED-FAIL | 43 / 3 / 0 | 43 / 3 / 0 |
| known defects still registered and still red | B-07, H-04, H-05 | B-07, H-04, H-05 |
| mutations / pairs | 17 / 40 | 17 / 40 |
| pairs that discriminate | 38 | **39** |
| matrix failures | 0 | 0 |
| bed exit code | 0 | 0 |

The re-baseline records of task-12 are untouched and still name fix + symbol + date + *"the re-baseline FOLLOWED the fix"* ✓.

---

## 3. Evidence

### 3.1 The bed, before and after

Before this lane (the Lead's measurement): `mutation matrix (R-03): 17 mutations, 40 pairs — 38 discriminate, 2 known defects, 0 failures`, and `M-07 … G-05: does not discriminate (PASS — PASS; the observation did not change)`.

After, from `node docs/validation/graph-lab/tools/run.mjs`:

```
  checks: 46 total — 43 PASS, 3 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
  by layer:
    A: 25 PASS, 0 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
    B: 6 PASS, 1 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
    C: 6 PASS, 0 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
    D: 3 PASS, 2 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
    F: 3 PASS, 0 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
  assertion discipline (R-02): 9 source file(s) scanned, 0 offender(s)
  mutation matrix (R-03): 17 mutations, 40 pairs — 39 discriminate, 1 known defects, 0 failures
  failure-proof coverage (R-03): 32 of 46 checks carry a mutation pair
    without a failure proof: G-02, G-04, G-17, G-19, G-23, G-25, B-01, B-02, B-07, S-03, S-05, S-06, H-04, H-05
  open known defects:
    KD-03 (B-07) F2 — tools/task-graph/build.mjs:24,30-33 …
    KD-06 (H-04, H-05) F5 — test/swarm-graph.test.mjs:305-308 … and test/swarm-graph.test.mjs:16 …
  retired matrix-level defects (the pair discriminates now; the entry stays so the repair is checkable):
    KD-09 (M-07 → G-05) retired 2026-12-06
      M-07 now strips the id token from one block heading, so that block falls back to a derived positional id: writtenIds 14 → 13, derivedIds 0 → 1. The pair discriminates.
    KD-10 (M-11 → S-01,S-04) retired 2026-12-06
      the answers lane computed the cycle from the edge set and derived the note from the computed cycle; M-11 breaks both source: pointers of the cyclic fixture, so the cycle cannot exist and both observations move.
  exit: 0 — every check passed or reproduced a registered known defect
```

**The M-07 line** — the pair the Lead asked for:

```
    M-07 PASS — strip the id token from one requirement block heading, so that block falls back to a derived id
      G-05: discriminates (PASS — UNEXPECTED-FAIL; the check moved: PASS → UNEXPECTED-FAIL)
```

G-05's own expectation is unchanged (`coverage.denominator.writtenIds = 14 and derivedIds = 0`, `tools/checks.mjs:148-149`) — the mutation moves the observation, the check was not weakened.

### 3.2 The two greps

Over every file under `docs/validation/graph-lab/**` (recursively, UTF-8):

```
stale-hits=0
fffd-hits=0
```

`stale-hits` counts the lines containing `the requirement format has no id: field` or `accepts requirement, check and source only` — the two strings the Lead named. `fffd-hits` counts the lines containing U+FFFD anywhere in the tree (the damage the previous lane's PowerShell `Set-Content` pass did is invisible to `node --check`, so it is checked separately).

### 3.3 The rest of the validation

| check | command | result |
|---|---|---|
| syntax | `node --check docs/validation/graph-lab/tools/run.mjs` | exit 0 |
| determinism (R-09) | two consecutive runs, stdout redirected to files | `exit1=0 exit2=0`, both sha256 `6E172C399838E6389F18DC9412966B2696CF8453728DB1BC2614A826E4B49DFB`, `identical=True` |
| frozen fixture (R-01) | `node docs/validation/graph-lab/tools/run.mjs --verify-manifest` | `manifest: 8/8 files match, 0 mismatched`, exit 0 |
| shipped suite (R-08) | `node test/run.mjs` | exit 0, `ALL SUITES PASSED (12 suites, 843 checks)` |
| worktree | `git status --porcelain` | ` M docs/validation/graph-lab/{acceptance,expectation-vs-defects,report-bed,requirements,test-plan}.md`, ` M docs/validation/graph-lab/tools/{checks,mutations,run}.mjs`, `?? docs/validation/graph-lab/fixtures/conventions/`, `?? docs/validation/graph-lab/tools/probe-fixtures.mjs`, `?? .agents/` (this lane's report) — plus, **not mine**: ` M README.md`, ` M test/swarm-graph.test.mjs`, ` M tools/task-graph/{build,derive,ops}.mjs`, `?? docs/graph-capability/` |

`tools/task-graph/**`, `test/**`, `README.md`, `docs/graph-capability/**`, `.agents/requirements/**` and `.agents/decisions/**` were not touched by this lane.

---

## 4. What you did NOT cover

1. **The conventions corpus is still not hash-pinned** (the Lead's optional third item). I left it alone and say why: pinning it cleanly means a second manifest file **plus** a check that verifies it **plus** a mutation that corrupts it **plus** the count updates that follow (46 → 47 checks, 40 → 41 pairs) in five documents — and H-02 must keep comparing exactly the eight frozen files, which it still does (`manifest: 8/8 files match`). The remaining risk is unchanged and now named: the conventions corpus under `docs/validation/graph-lab/fixtures/conventions/` can drift silently, because only the frozen `fixture/` tree is hash-pinned. A follow-up can add `fixtures/conventions/fixture-manifest.json` and check F-04 without touching H-02.
2. **R-03 is still not met.** Fourteen of the 46 checks carry no mutation pair and the bed prints them every run: `G-02, G-04, G-17, G-19, G-23, G-25, B-01, B-02, B-07, S-03, S-05, S-06, H-04, H-05`. Six of them are registered known defects (their expected value is unreachable until the plugin is fixed); **S-03 cannot be falsified by any corpus mutation** — the plugin's downstream walk carries a visited-set guard, so the gating item can never be inside its own downstream list, with or without a cycle; the remaining seven are structural assertions over the fixture and the envelope (G-02, G-04, G-17, G-19, G-23, G-25) and the two corpus-shape checks (S-05, S-06) that no corruption reaches.
3. **H-04 and H-05 were not re-baselined.** `test/swarm-graph.test.mjs` belongs to a lane that is running right now; it was neither read nor touched, and both checks stay registered and red. If that lane's change turns either green, the bed will exit 2 (a registered defect turned green) and the registry will have to be moved then — that is the contract working, not a failure.
4. **The plugin's id-reading implementation was not read.** `tools/task-graph/**` was outside the target list and outside the write scope. The rule in §1.2 is established from the bed's own observations (F-01's four written ids, G-05's fourteen heading ids) and from the movement M-07 now produces, not from the parser's source.
5. **No commit, no push**, per the constraint. Everything above is in the working tree; the answers lane's plugin fix is uncommitted too, so the re-baseline entries name file + symbol rather than a commit.
6. **The two stale KD-09 strings outside `docs/validation/graph-lab/**`** were not hunted: `.agents/reports/**` (the task-12 report quotes the old cause in its "what you did not cover" section) and any file under `tools/task-graph/**` or `test/**`. The criterion named the lab directory; the task-12 report is a historical record of what was believed then.

---

## 5. Failures

1. **`edit` reported `old_string was not found` on `tools/run.mjs` for the import line — the change was in fact applied.** The tool applied the replacement and then re-searched for the old string as a race guard; the re-read showed `import { runMutations, MATRIX_DEFECTS, MATRIX_DEFECTS_RETIRED } from './mutations.mjs';` in place, and the run proves it (`retired matrix-level defects` is printed by every run). No file was left half-edited.
2. **`compress` rejected the range `m00643–m00643` twice** — `missing summary after the refs header line`, then `no valid ranges parsed`. The Lead's task-12 brief stayed visible in the context instead of being folded; it cost context, not correctness, and it was not retried further.
3. **No other failure.** No test failed, no check went red, no file was written through PowerShell `Set-Content` in this lane, and the U+FFFD grep over the whole lab returns 0 hits.

---

**Conclusion.** KD-09's registered cause was false on both halves and is corrected in the registry and in all five documents that carried it; the strings the Lead named now occur zero times under `docs/validation/graph-lab/**`. M-07 was re-targeted to a corruption that moves the observation the check names — `writtenIds` 14 → 13, `derivedIds` 0 → 1 — and the matrix reports the pair as discriminating, so KD-09 is retired the visible way KD-10 was: the entry stays in `MATRIX_DEFECTS_RETIRED`, the bed prints it on every run, the known-defect table lost the row, and the documents agree. The bed stays green and honest — exit 0, `checks: 46 total — 43 PASS, 3 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP`, `17 mutations, 40 pairs — 39 discriminate, 1 known defect, 0 failures`, the three registered defects (B-07, H-04, H-05) still red, the fourteen checks without a failure proof still named, R-03 still reported as not met. The shipped suite passes (12 suites, 843 checks) and the frozen fixture still verifies 8/8.
