# T5 — the proof half, restricted to the bed

**Lane**: Developer, board task-12 (claimed, revision 3), requirement `task-graph-establishment/T5`.
**Repository**: `D:\project\dsh-plugins\dsh-swarm-workflow`, branch `004-graph-task-capability`.
**Write scope**: `docs/validation/graph-lab/**` and this report. Nothing else was written.
**Date**: 2026-12-06.

---

## 1. What you established

### 1.1 The seven defects that turned green, and the rule each one broke

The file:line below is the location the defect register recorded **before** the fix landed; the
fix moved the code, so the line numbers in the current tree differ. The fixes themselves are
**uncommitted working-tree changes** (`tools/task-graph/derive.mjs`, `ops.mjs`, `build.mjs` are
modified and not committed), so they are named by **file + symbol**, not by commit.

| id | check | the rule that was wrong | where |
|---|---|---|---|
| KD-01 | B-01 | board availability was decided by the **task count**, not by the board's presence: a board that is present but empty answered `degraded: true` with `{check:"board available", ok:false}` on all five ops | `tools/task-graph/ops.mjs:833-854` — `const boardPresent = boardTasks.length > 0;` |
| KD-04 | B-02 | an absent board and a board that is present but empty were **indistinguishable**: `inputs.board` was always an object, so the no-board variant reported `capturedAt: null` and no tasks | `tools/task-graph/derive.mjs:92-101` (the presence flag was dropped) and the envelope builder in `tools/task-graph/ops.mjs` (`inputs.board` was always an object) |
| KD-02 | B-05 | the longest chain **dropped its leaf**: the board chain task-103 → task-102 → task-101 is 3 nodes / 2 edges, but `longestChain` answered 2 nodes / 1 edge, so the gate named the wrong node | `tools/task-graph/derive.mjs:207` — `path:[k, ...sub.path]` never appends the leaf — with the memo at `derive.mjs:202`/`:209` not stack-aware |
| KD-05 | S-01 | `cycleDetected` was the literal `false`, so a real 2-cycle was reported as a clean graph | `tools/task-graph/ops.mjs:622` |
| KD-05 | S-02 | the chain walk **truncated the back-edge**, so the answer never named the cycle's members | `tools/task-graph/derive.mjs:205` — `if (stack.includes(nxt)) continue;` |
| KD-05 | S-03 | the downstream walk had **no visited set**, so the gating item listed itself as its own downstream | `tools/task-graph/ops.mjs:560-572` |
| KD-05 | S-04 | the note was a constant, so a cyclic corpus was annotated "…this corpus has none" | `tools/task-graph/ops.mjs:623` |

### 1.2 The two dead pairs, and why they were dead

| pair | what the Lead measured | why it did not move |
|---|---|---|
| M-11 / S-02 | M-11 broke **one** of the cycle fixture's two `source:` pointers | with one pointer intact the 2-cycle survived, so the answer still named the same two work items (`wi:alpha`, `wi:beta`) and S-02's observation — the members named by the chain and the cycle — did not change |
| M-11 / S-03 | same mutation | S-03's observation is "the gating item does not list **itself** in its own downstream". With the cycle intact the gating item is `wi:beta` and its downstream is empty; with the cycle broken there is **no gating item at all**, so the observation is `false` in both worlds. The plugin's downstream walk now carries a visited-set guard, so **no corpus can falsify S-03** |

**The repair, honestly**: M-11 now breaks **both** `source:` pointers, so the cycle cannot exist
any more — S-01, S-02 and S-04 all move with it, and the matrix reports three discriminating
pairs. S-03 is the one pair that cannot be repaired by any mutation, so it was **removed from
M-11's list rather than kept as a lie**, and it is now named in three places instead of being
hidden: the bed's own summary line (`failure-proof coverage (R-03): 32 of 46 checks carry a
mutation pair` / `without a failure proof: … S-03 …`), the test plan (§7 and §10) and the
acceptance record (§7.5). No pair was deleted to make the matrix green; a pair was deleted
because it asserted a discrimination that does not exist.

### 1.3 What the answers lane's fix did to the two matrix-level entries

* **KD-10 (M-11 → S-01, S-04) is retired.** Those two observations moved as soon as the plugin
  computed the cycle from the edge set, so the entry no longer described reality. It was removed
  from the matrix's defect registry, and the retirement is written down in the plan §7 and in
  `expectation-vs-defects.md` §1.
* **KD-09 (M-07 → G-05) stays.** M-07 adds an `id:` line to a requirement block and G-05 does
  not move — the register's cause says the requirement format has no `id:` field, but the
  conventions corpus in this lane *does* use written `id:` lines and the plugin reads them
  (`writtenIds` = 4). The reason M-07 still fails to move G-05 is therefore **not** the format
  any more; the register's cause text is now stale. I did not rewrite that entry's cause: it is
  the answers lane's row to correct, and G-05's own expectations still assert `derivedIds: 0`
  against the frozen corpus, whose blocks carry their ids in headings rather than in `id:`
  lines. **This is reported as an open item, not hidden.**

---

## 2. What you changed

### 2.1 The files

| file | what changed |
|---|---|
| `docs/validation/graph-lab/fixtures/conventions/.agents/requirements/conventions-lab.md` | **new** — 4 blocks `RC-01`…`RC-04`, each with a written `id:` line and the three fields |
| `docs/validation/graph-lab/fixtures/conventions/.agents/reports/conventions-report.md` | **new** — a work item's report; its line 9 is the follow-up heading the plugin discovers |
| `docs/validation/graph-lab/fixtures/conventions/board-populated.json` | **new** — 3 tasks with dependency edges, `covers:` mentions and one `discovers:` token |
| `docs/validation/graph-lab/tools/checks.mjs` | layer F added (`REQUIREMENT_SETS.F`, `LAYER_NAMES.F`, the `F` constructor, `conventionsChecks`, `CHECKS`); `KNOWN_DEFECTS` reduced to KD-03 and KD-06; `REBASELINED_DEFECTS` added with the four closed defects, their fixes and both dates |
| `docs/validation/graph-lab/tools/mutations.mjs` | M-11 re-scoped (both pointers; S-03 dropped from its list); KD-10 removed; M-15, M-16, M-17 added with the new `conventions` target |
| `docs/validation/graph-lab/tools/run.mjs` | the conventions corpus is loaded and evaluated (`--layer=F`); layer F counted in the summary; `conventionsRoot` passed to the matrix; `REBASELINED_DEFECTS` printed |
| `docs/validation/graph-lab/test-plan.md` | §2.1 (the conventions fixture and the three checks) added; §7's mutation table extended and M-11's row corrected; the "mutations that did not hold" table corrected (KD-10 retired) and the S-03 note written; §8's known-defect list shrunk to B-07, H-04, H-05; §9's table reduced and **§9.1 the re-baseline** added; §10 extended |
| `docs/validation/graph-lab/requirements.md` | **R-11** added (the conventions corpus) and the section **"the re-baseline of 2026-12-06"** added |
| `docs/validation/graph-lab/acceptance.md` | §1, §2 (incl. the R-11 row), §3 (layer F added), §4 (register reduced) and **§4.1 the re-baseline** added, §7 extended, §8's expected output updated, §9 updated |
| `docs/validation/graph-lab/expectation-vs-defects.md` | the re-baseline note in §1, a pointer after §3's table, §6's two debts updated, §7's present-tense paragraph updated |

**Nothing else was written**: `test/**`, `tools/task-graph/**`, `README.md`, `.agents/requirements/**`,
`.agents/decisions/**`, `index.js` and `.agents/graph/**` were not touched — the git status in §3.5
shows the plugin files and `test/swarm-graph.test.mjs` as modified by the *other* lanes, not by me.

### 2.2 The re-baseline, before and after

| | before | after |
|---|---|---|
| registered known defects (checks) | 10 (B-01, B-02, B-05, B-07, S-01…S-04, H-04, H-05) | **3** (B-07, H-04, H-05) |
| matrix-level known defects | 4 (KD-07, KD-09, KD-10) | **2** (KD-07, KD-09) |
| `PASS` checks | 33 | **40** after the re-baseline, **43** with the three new layer-F checks |
| checks in the bed | 43 | **46** |
| mutations / pairs | 14 / 38 | **17 / 40** |
| the bed's exit code | **1** — `2 mutation/check pair(s) did not discriminate: M-11/S-02, M-11/S-03` | **0** |

**The order is the point**: the register moved **after** the fix was in the tree, and the bed's
own exit contract is what enforces it — a registered defect that turns green while it is still
registered makes the run exit 2 ("a registered known defect turned green: … update the registry").
Every re-baseline entry names the defect, the fix that landed (file + symbol), the fix's date
(2026-12-06), the re-baseline's date (2026-12-06) and the fact that the re-baseline followed the
fix. It is in four places: the bed's own registry (`REBASELINED_DEFECTS` in `tools/checks.mjs`,
printed by every run), `test-plan.md` §9.1, `requirements.md` and `acceptance.md` §4.1 — and, as a
fifth, in `expectation-vs-defects.md` §1.

---

## 3. Evidence

### 3.1 The bed, before and after

**Before** (the Lead's measurement, at the start of this lane):

```
checks: 43 total — 40 PASS, 3 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
mutation matrix (R-03): 14 mutations, 38 pairs — 34 discriminate, 2 known defects, 2 failures
exit: 1 — 2 mutation/check pair(s) did not discriminate: M-11/S-02, M-11/S-03
```

**After** (`node docs/validation/graph-lab/tools/run.mjs`, exit code **0**):

```
checks: 46 total — 43 PASS, 3 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
  by layer:
    A: 25 PASS, 0 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP — layer A — the frozen corpus with no board
    B: 6 PASS, 1 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP — layer B — the three board states
    C: 6 PASS, 0 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP — layer C — the synthetic cyclic fixture
    D: 3 PASS, 2 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP — layer D — determinism and hermeticity
    F: 3 PASS, 0 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP — layer F — the conventions corpus
  assertion discipline (R-02): 9 source file(s) scanned, 0 offender(s)
  mutation matrix (R-03): 17 mutations, 40 pairs — 38 discriminate, 2 known defects, 0 failures
  failure-proof coverage (R-03): 32 of 46 checks carry a mutation pair
    without a failure proof: G-02, G-04, G-17, G-19, G-23, G-25, B-01, B-02, B-07, S-03, S-05, S-06, H-04, H-05
  exit: 0 — every check passed or reproduced a registered known defect
```

Two consecutive runs: **exit 0 / exit 0**, stdout **byte-identical**
(sha256 `89E09AEC6F6D0836068010BFCCC81463B505EB06BC09C7CDE885E5180AA43464` for both runs).

### 3.2 The matrix lines for the repaired and the new pairs

```
    M-11 PASS — break both source: pointers of the cyclic fixture, so the cycle cannot be detected
      S-01: discriminates (PASS — UNEXPECTED-FAIL; the check moved: PASS → UNEXPECTED-FAIL)
      S-02: discriminates (PASS — UNEXPECTED-FAIL; the check moved: PASS → UNEXPECTED-FAIL)
      S-04: discriminates (PASS — UNEXPECTED-FAIL; the check moved: PASS → UNEXPECTED-FAIL)
    M-15 PASS — break the covers mention of the conventions board, so no requirement id is covered
      F-01: discriminates (PASS — UNEXPECTED-FAIL; the check moved: PASS → UNEXPECTED-FAIL)
    M-16 PASS — remove one dependency edge of the conventions board, so the chain is one task shorter
      F-02: discriminates (PASS — UNEXPECTED-FAIL; the check moved: PASS → UNEXPECTED-FAIL)
    M-17 PASS — remove the discovers token of the conventions board, so the discovery stays unpromoted
      F-03: discriminates (PASS — UNEXPECTED-FAIL; the check moved: PASS → UNEXPECTED-FAIL)
```

The two matrix-level entries that remain are reported by the bed itself, not hidden:

```
    M-04 KNOWN-DEFECT — delete the write-verb sentence that makes a report claim a file
      G-13: does not discriminate (PASS — PASS; the observation did not change: the check cannot tell the corrupted corpus from the intact one)
    M-07 KNOWN-DEFECT — add an id: field to one requirement block
      G-05: does not discriminate (PASS — PASS; the observation did not change: the check cannot tell the corrupted corpus from the intact one)
```

### 3.3 The conventions fixture's corpus counts

The corpus is `docs/validation/graph-lab/fixtures/conventions/` — four requirement blocks with
**written ids**, a report with a follow-up marker, and a board with dependency edges, `covers:`
mentions and one `discovers:` token. The counts below are the **expected values** the bed asserts
in F-01, F-02 and F-03; the observed values equal them, because all three checks are `PASS`.

| what | value |
|---|---|
| covered blocks (F-01) | `requirementBlocks` 4, `requirementSets` 1, `writtenIds` **4**, `derivedIds` **0** |
| the covers edges (F-01) | covered **3** (`RC-01`, `RC-02`, `RC-03`), uncovered **1** (`RC-04`), `coverage` `3/4`, 3 `satisfies` edges, `uncoveredByTaskButEvidencedByReport` 1 — RC-04 is uncovered by the board but evidenced by the report |
| the dependency edges (F-02) | `boardTasks` 3, `boardTasksWithBlockers` 2, `boardDependencyEdges` **2**, `requirementFileDependencyEdges` 0, `longestChain` **3 nodes / 2 edges** — `task:task-203` → `task:task-202` → `task:task-201` — and `cycleDetected` false |
| the promotion (F-03) | `discoveredWorkNodes` 1, **promoted 1**, `unpromoted` 0, `promotionRoute` **`discovers-token`**, the promoted node `discovered:conventions-report.md:9`, **`promotedTo` `task-202`**, `promotionsByToken` 1, `promotionsByTextSignal` 0, `ghostTaskIds` 0 |

The promotion is asserted as **promoted and linked**, not merely counted: F-03 asserts
`promotedTo` and `promotionRoute` as exact values, so a promotion that was counted but not
linked to its task would fail the check. M-17 proves it can fail: removing the `discovers:`
token turns F-03 red.

### 3.4 The other validations

* `node test/run.mjs` → exit code **0**, `ALL SUITES PASSED (12 suites, 843 checks)`.
* `node docs/validation/graph-lab/tools/run.mjs --verify-manifest` → `manifest: 8/8 files match,
  0 mismatched` — the eight frozen files are untouched by this lane.
* `node --check` on `run.mjs`, `mutations.mjs`, `checks.mjs`, `boards.mjs` → exit 0 for each.

### 3.5 `git status --porcelain`

```
 M README.md
 M docs/validation/graph-lab/acceptance.md
 M docs/validation/graph-lab/requirements.md
 M docs/validation/graph-lab/test-plan.md
 M docs/validation/graph-lab/tools/checks.mjs
 M docs/validation/graph-lab/tools/mutations.mjs
 M docs/validation/graph-lab/tools/run.mjs
 M test/swarm-graph.test.mjs
 M tools/task-graph/build.mjs
 M tools/task-graph/derive.mjs
 M tools/task-graph/ops.mjs
?? .agents/
?? docs/graph-capability/
?? docs/validation/graph-lab/fixtures/conventions/
?? docs/validation/graph-lab/tools/probe-fixtures.mjs
```

Mine: the four `docs/validation/graph-lab/` files, the three tool files, the new
`fixtures/conventions/` corpus, and this report (under the untracked `.agents/`). **Not mine**:
`README.md`, `test/swarm-graph.test.mjs`, `tools/task-graph/{build,derive,ops}.mjs` and
`docs/graph-capability/` — those are the other lanes' working-tree changes; `probe-fixtures.mjs`
is the previous lane's design probe, kept because the assertion-discipline scan counts it
(9 source files).

---

## 4. What you did NOT cover

1. **S-03 has no corpus-based failure proof.** The plugin's downstream walk guards against the
   gate listing itself, so the observation is `false` for every corpus (with a cycle the gating
   item is `wi:beta` with an empty downstream; without one there is no gating item). M-11 no
   longer claims S-03, and the bed prints S-03 in its failure-proof coverage line. Giving it a
   proof would require mutating the plugin's own source in a temp copy — a mutation of the
   module under test, not of the fixture — which is outside this lane's scope.
2. **Eight passing checks still have no failure proof**: `G-02, G-04, G-17, G-19, G-23, G-25,
   S-05, S-06`. Unchanged by this lane; R-03 remains "not met" for exactly this reason.
3. **KD-09's cause text is now stale.** It says the requirement format has no `id:` field; the
   conventions corpus proves the plugin *does* read written `id:` lines. The entry belongs to the
   answers lane's row and I did not rewrite it — see §1.3.
4. **`test/swarm-graph.test.mjs` was not read and not touched**, and **H-04/H-05 were not
   re-baselined**. The suite passes in the repository (`ALL SUITES PASSED (12 suites, 843
   checks)`), but the suite's hermeticity in a **fresh clone** — the property H-04 and H-05
   assert — was not re-measured by me, because the clone check is the other lane's and its file
   is in flight. If that lane's change makes H-04 or H-05 green, the register needs the same
   re-baseline treatment; **I did not make that change**.
5. **The new conventions corpus is not covered by `fixture-manifest.json`.** The manifest pins
   the eight frozen files under `fixture/`; the conventions corpus is a second corpus beside it,
   and adding it to that manifest would change what H-02 compares. Its integrity is therefore
   not hash-pinned — a gap worth closing by whoever owns the manifest.
6. **No commit, no push, no branch, no stash** — as instructed. The plugin fix this lane
   re-baselined is still uncommitted in the working tree.

---

## 5. Failures

Every failure I hit, with its exact text:

1. **The failure the Lead reported** (the reason this lane exists):
   ```
   exit: 1 — 2 mutation/check pair(s) did not discriminate: M-11/S-02, M-11/S-03
   ```
   Repaired by re-scoping M-11 (both pointers) and by dropping S-03 from its list with S-03's
   unfalsifiability reported instead.
2. **My own tooling damaged the bed's source files.** A scripted edit wrote `run.mjs`,
   `checks.mjs` and `mutations.mjs` through PowerShell 5.1's `Set-Content` (ANSI), which turned
   every non-ASCII character **and the character right after it** into `U+FFFD`. The worst
   casualty was the regex in M-11: the damaged class `[:：]]` matched **nothing**, so M-11
   silently applied no edit and every pair it named failed to discriminate for the wrong reason.
   I repaired every damaged site (byte-level, UTF-8 without BOM), and the four that survived the
   first pass were the last two `U+FFFD` pairs:
   * `run.mjs` — `checks.join(', ')}) @@ ${entry.defect}` → `checks.join(', ')}) — ${entry.defect}`
   * `mutations.mjs` — `/^\s*source\s*[:@@]/i` → `/^\s*source\s*[:：]/i`
   The files are strict-UTF-8 valid again and `node --check` passes on each. **Lesson: never
   write these files through `Set-Content`.**
3. **`node --check` was not enough to catch #2** — the damaged sources still parsed, because the
   mangled characters were inside strings and comments. The corruption was found by grepping for
   `U+FFFD` after the edits.
4. **A PowerShell pipeline reported a false exit code for the shipped suite**: `suite exit: -1`
   came from `& node test/run.mjs | Select-String …` (the pipeline's own status). Re-run
   without the pipeline, the suite's exit code is **0** and it prints
   `ALL SUITES PASSED (12 suites, 843 checks)`.
5. **Two of my first edits against `run.mjs` failed** with `old_string was not found` — the file
   already carried a scaffold that another writer had put there. I worked on top of the current
   disk state instead of reverting it.
6. **The bed's own discipline scan counts `probe-fixtures.mjs`**, the previous lane's design
   probe, because it lives under `tools/`. It reports `9 source file(s) scanned, 0 offender(s)`
   and the probe is not a check. I kept it (the previous lane's report cites it) rather than
   deleting a file another lane wrote.

**Conclusion**: the exit contract is restored — `node docs/validation/graph-lab/tools/run.mjs`
exits 0 with 46 checks, 0 UNEXPECTED-FAIL and no dead mutation pair; the seven green defects
left the register and the three that must stay red stayed red; the conventions corpus is in
place with three checks that each own a failure proof; and the re-baseline is written down in
five places, each naming the defect, the fix that landed, the date, and the fact that the
re-baseline followed the fix. The open items are §4's six.
