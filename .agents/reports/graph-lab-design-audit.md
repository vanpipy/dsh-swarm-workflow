# Graph-lab design audit — expected values vs. what the plugin actually produces

**Lane:** `design-auditor` · **Board task:** `task-4` · **Requirement:** `graph-lab/R-05`
**Date:** 2026-12-06 · **Repo:** `D:\project\dsh-plugins\dsh-swarm-workflow` (branch `004-graph-task-capability`)
**Scope:** read-only. The only file this lane wrote is this report. Nothing else in the repository was modified.

---

## VERDICT

| Plan layer | Claims | MATCH | PARTIAL | DISCREPANCY |
|---|---|---|---|---|
| §3 Layer A — corpus (G-01…G-25) | 25 | 24 | 1 (G-25) | 0 |
| §4 Layer B — board variants (B-01…B-07) | 7 | 3 | 2 (B-05, B-06) | 2 (B-01, B-07) |
| §5 Layer C — cycle fixture (S-01…S-04) | 4 | 4 | 0 | 0 |
| **Total** | **36** | **31** | **3** | **2** |

**The corpus expectations are sound. The board-variant expectations are not.** The Lead's hand-derivation of the populated board is **right on readiness and coverage, wrong on two numbers**, and one board-variant expectation (B-01) asserts behaviour the plugin contradicts **without being registered as a known defect** — the bed as written would exit 1 on its first run.

- The Lead's populated-board derivation: **partly wrong** (3 of 5 numbers right, 2 wrong — see §D).
- Cycle-fixture behaviours: all three the Lead predicted are **confirmed exactly** (§C).
- **Four findings are Material** (D2, D3, D4, D5/D6 collapsed into §F), plus one that blocks the bed's first run (D1), plus three checks that **cannot fail** (§E).

---

## How I measured (provenance)

Every number below came from a command I actually ran. Nothing is recalled and nothing is quoted from the plugin's own documentation as if it were behaviour.

```
$ node %TEMP%\graph-lab-audit\m.mjs      # -> "WROTE out.json variants=no-board,empty-board,populated-board,cycle-fixture,cycle+populated"
mjs-exit=0
$ node %TEMP%\graph-lab-audit\d.mjs      # compact digest of every field the plan asserts
djs-exit=0
```

- Module imported directly (`await import(fileURL of tools/task-graph/index.mjs)`), **not** through the CLI — `deriveGraph({root, board})` then `runOp(op, graph, {board, root})` for each of `OP_NAMES`.
- Fixture root: `docs/validation/graph-lab/fixture/`. Cycle fixture rebuilt **verbatim** from `.agents/reports/graph-lab-corpus-oracle.md:235-277` at `%TEMP%\graph-lab-audit/cycle-fixture` (outside the repository).
- Scratch lives in `%TEMP%\graph-lab-audit\` (m.mjs, d.mjs, out.json, cycle-fixture). **Nothing was written inside the repository except this report**; the scratch directory is outside the repo tree and needs no cleanup.
- Node v26.13.1, Windows, `workdir = D:\project\dsh-plugins\dsh-swarm-workflow`.

---

## §A — Layer A: the corpus variant (`no-board`), claim by claim

Measured graph census (identical for `no-board` and `empty-board`): **30 nodes** `{work_item:1, requirement:14, report:3, historical_task:8, file:1, discovered_work:2, decision:1}`, **76 edges** `{contains:17, covers:42, produced_by:11, writes:1, discovers:2, references:2, informs:1}`.

| id | plan expects | actual | verdict |
|---|---|---|---|
| G-01 | requirementBlocks = 14 | 14 | MATCH |
| G-02 | requirementSets = 1 | 1 | MATCH |
| G-03 | laneReports = 3 | 3 | MATCH |
| G-04 | boardTasks = 0 | 0 | MATCH |
| G-05 | writtenIds 14 / derivedIds 0 | `{written:14, derived:0}` | MATCH |
| G-06 | coverageCounts `{0,14,14,0,den 14}` | `{coveredByTask:0, uncoveredByTask:14, uncoveredByTaskAndReport:14, uncoveredByTaskButEvidencedByReport:0, denominator:14}` | MATCH |
| G-07 | uncovered ids R-01…R-14 in order | R-01…R-14 | MATCH |
| G-08 | uncovered lines [31,53,82,92,120,129,141,167,176,182,191,207,225,233] | identical, in order | MATCH |
| G-09 | perWorkItem `wi:textmetrics-lab`: 14 / 0 / 14 / "0/14" / 14 ids / `.agents/requirements/textmetrics-lab.md` | identical | MATCH |
| G-10 | ghostTasks.count = 8, ids task-70…task-77 | count 8; ids `["task-76","task-70",…,"task-77"]` (same order as `expected.json`) | MATCH |
| G-11 | idCollisions = `[]`, ambiguousIdCount = 0 | `[]` (array), 0 | MATCH |
| G-12 | conflicts.denominator `{0,0,0,filesWrittenByAnyReport:1}` | identical | MATCH |
| G-13 | scopeIntersectionCount 0, twoLaneFileClaimCount 0, multiWriterFileCount 0, multiWriterFiles `[]`, undeclaredScopeWrites `[]` | identical | MATCH |
| G-14 | critical_path.denominator `{0,0,0,0}` | identical | MATCH |
| G-15 | longestChain all-zero | `{length:0,lengthInNodes:0,lengthInEdges:0,path:[],edges:[]}` | MATCH |
| G-16 | gatingItem null, allDependencyEdges `[]` | null, `[]` | MATCH |
| G-17 | source = "requirement-file dependency edges" | exact string | MATCH |
| G-18 | frontier.denominator `{0,0,0,0,14,14}` | identical | MATCH |
| G-19 | ready/blocked/completed/requirementsWithATask all `[]` | identical | MATCH |
| G-20 | expansion.denominator `{2,2,0,0,8,3}` | identical | MATCH |
| G-21 | discoveryShape.counts `{discovery:1, heading:1, bare-marker:0}` | identical | MATCH |
| G-22 | unpromoted node ids `["discovered:lab-acceptance-r5.md:520","discovered:lab-review-r3.md:148"]` | identical (signals `heading`, `discovery`) | MATCH |
| G-23 | all five ops degraded = true, reason names the board as unavailable | degraded true ×5; reason `"board available: board unavailable (design §R4.2 degrade: \"board unavailable\")"` | MATCH **with a trap → §E-2** |
| G-24 | nodes 30 / edges 76 with the named per-type breakdown | exact | MATCH |
| G-25 | envelope carries the 9 named keys; `resultKeys` equals "the documented key set for that op" | envelope keys exact: `["op","degraded","degradedReason","degradationChecks","vocabulary","inputs","denominator","result","resultKeys"]`. **The second half has no oracle → §F-5** | PARTIAL |

**Layer A is trustworthy.** Every corpus number in `docs/validation/graph-lab/expected.json` that I could compare with a measured value is exact, including the 30/76 census and the ghost-task id order. The oracle's independent derivation (`.agents/reports/graph-lab-corpus-oracle.md:103`) is corroborated by my own run.

---

## §B — Layer B: the three board variants

### B-1 `no-board` — as expected
All five ops: `degraded: true`, `degradationChecks: [{check:"workspace artefacts present",ok:true},{check:"board available",ok:false,detail:"board unavailable (design §R4.2 degrade: \"board unavailable\")"}]`, `inputs.board = {capturedAt:null, source:null, tasks:0}`.
Every G-xx claim above holds in this variant. **MATCH.**

### B-2 `empty-board` (board present, zero tasks) — **DISCREPANCY (D1)**

| field | plan | actual |
|---|---|---|
| `degraded` (all five ops) | **false** (test-plan.md:170) | **true** (all five ops) |
| `degradationChecks` | not specified | `[{check:"workspace artefacts present",ok:true},{check:"board available",ok:false,detail:"board unavailable (design §R4.2 degrade: \"board unavailable\")"}]` |
| `degradedReason` | not specified | `"board available: board unavailable (design §R4.2 degrade: \"board unavailable\")"` |
| coverage.denominator.boardTasks | 0 | 0 → B-02 MATCH |
| frontier.denominator.boardTasks | 0 | 0 → B-02 MATCH |

**Cause (code):** `tools/task-graph/ops.mjs:833-854` computes `boardPresent = boardTasks.length > 0`, i.e. board *availability* is decided by **task count, not by the presence of a board**. An empty board is therefore "not available".

**Why this is the most serious finding:** B-01 is not listed in the plan's §9 known-defect table, and `docs/validation/graph-lab/requirements.md:57-67` (R-04) explicitly requires "no degradation is declared for a present-but-empty board". So the bed's first run produces an **unexpected FAIL** → runner exit 1 (`test-plan.md:213`), not the exit 2 that a known defect produces. Either the plugin's `boardPresent` must become `board !== null`, or B-01 must be registered as a known defect; R-04's clause needs the same treatment.

**And the variant cannot do its job as written.** The `no-board` and `empty-board` answers are **identical in every field the plan asserts** except `inputs.board.capturedAt` (`null` vs `"2026-12-06T00:00:00.000Z"`) and `inputs.board.source` (`null` vs `"graph-lab fixture"`). B-02 is therefore true of *both* variants and cannot distinguish "present-but-empty" from "absent" — a check that cannot fail in the sense of the defect class this lab exists to kill (§E-1).

### B-3 `populated-board` — 3 of 4 clauses match, 2 numbers wrong

Measured graph: **34 nodes** (adds `task:4`), **86 edges** (adds `writes:5`, `depends_on:2`, `satisfies:4`).

| field | plan | actual | verdict |
|---|---|---|---|
| degraded / degradationChecks | not specified | `false`; `[{…ok:true},{check:"board available",ok:true,detail:"4 tasks in the snapshot"}]` | — |
| coverage.denominator.boardTasks | 4 | 4 | MATCH (B-03) |
| coverageCounts.coveredByTask / uncoveredByTask / denominator | 4 / 10 / 14 | 4 / 10 / 14 | MATCH (B-03) |
| frontier.readyTasks | {task-102, task-104} | `[task-102, task-104]` | MATCH (B-04) |
| frontier.blockedTasks | {task-103} | `[task-103]` | MATCH (B-04) |
| frontier.completedTasks | {task-101} | `[task-101]` | MATCH (B-04) |
| critical_path.source | "names the board" | `"board blocked_by"` | MATCH (B-05) |
| critical_path.boardChainLength | 2 | 2 | MATCH (B-05) |
| **critical_path.longestChain** | **"3 nodes and 2 edges"** | **`{length:2, lengthInNodes:2, lengthInEdges:1, path:["task:task-103","task:task-102"]}`** | **DISCREPANCY (D2)** |
| critical_path.cycleDetected | false | false | MATCH (B-05) |
| **conflicts.denominator.declaredWriteScopes** | **4** | **2** (distinct set `["src/","docs/"]`) | **DISCREPANCY (D3)** |
| conflicts.scopeIntersections non-empty | non-empty (3 tasks claim `src/`) | `scopeIntersectionCount: 3` — pairs `{task-101,task-102}`, `{task-101,task-103}`, `{task-102,task-103}`, each `sharedScopes:["src/"]`, `kinds:["exact"]` | MATCH (B-06) |
| provenance: names the board file, not a live board | required | `inputs.board = {capturedAt:"2026-12-06T00:00:00.000Z", source:"graph-lab fixture", tasks:4}` — **no file path anywhere**; and `critical_path.sourceReason` says **"the live board carries 2 blocked_by edge(s) across 4 tasks"** | **DISCREPANCY (D4)** |

**D2 — the chain is one node short.** The graph really does contain the edge `task:task-102 → task:task-101` (`allDependencyEdges` lists it, and `denominator.boardDependencyEdges = 2`), so the *true* chain is 3 nodes / 2 edges. The plugin reports 2 nodes / 1 edge and its `path` stops at `task:task-102` — `task:task-101` is absent from the path. Cause: `tools/task-graph/derive.mjs:207` builds `path: [k, ...sub.path]` while the leaf's own path is `[]`, so the leaf segment is lost; the memo at `derive.mjs:202`/`:209` is not stack-aware and returns that truncated chain for later keys. `boardChainLength` (2) is produced by the **same** function over the same adjacency (`ops.mjs:582-585`), so the two numbers agree by accident — which is why the Lead's "boardChainLength = 2" is right while "3 nodes / 2 edges" is wrong.

**D3 — "4 declared write scopes" counts declarations, not scopes.** Three tasks declare `src/` and one declares `docs/`: four *declarations*, but two *distinct* scopes. The plugin's denominator is the distinct set (`ops.mjs:503` `declaredScopeSet`, used at `ops.mjs:506-511`), so `declaredWriteScopes = 2` and `declaredScopes = ["src/","docs/"]`.

**D4 — F2 is confirmed, and B-07 is unsatisfiable as written.** The answer *does* claim a live board (`sourceReason`: "the live board carries 2 blocked_by edge(s)…") and names **no** board file — `inputs.board.source` is only the free-text `capturedBy` string `"graph-lab fixture"`. The plan's board variant is an inline JSON object (`test-plan.md:97-108`); there is **no board file in the lab at all**, so "the answer must name the board file" has nothing to name until the bed passes a real file. B-07 is registered as known defect F2 (`test-plan.md:213`), which is right about the symptom, but the check as phrased can never go green without a board *file* in the fixture.

---

## §C — Layer C: the cycle fixture — all three predicted behaviours confirmed

Cycle fixture rebuilt verbatim from `.agents/reports/graph-lab-corpus-oracle.md:235-277`. Measured census: **6 nodes** `{work_item:2, requirement:2, report:2}`, **8 edges** `{contains:4, evidenced_by:2, depends_on:2}` — **identical** to the oracle's record at `graph-lab-corpus-oracle.md:302-324`. The oracle's §3.2 table is trustworthy.

**1. `cycleDetected` stays false — CONFIRMED.**
```json
"cycleDetected": false,
"note": "the DAG is rejected rather than sorted if a cycle appears; this corpus has none"
```
(also `tools/task-graph/ops.mjs:622` and `:623` — two literals). The fixture *does* contain the cycle: `allDependencyEdges` = `[{from:"wi:alpha",to:"wi:beta",via:"requirement A-1 cites .agents/reports/beta-report.md"},{from:"wi:beta",to:"wi:alpha",via:"requirement B-1 cites .agents/reports/alpha-report.md"}]` and `denominator.requirementFileDependencyEdges = 2`. So S-01 and S-04 are **red today exactly as the plan says**.

**2. The chain is silently truncated to a single node — CONFIRMED.**
```json
"longestChain": {"length": 1, "lengthInNodes": 1, "lengthInEdges": 0, "path": ["wi:alpha"], "edges": []}
```
while `sourceReason` says "…(2 edges, rule R-WORKITEM-DEP)…". A one-node chain with `edges: []` is returned for a two-edge cycle. S-02's description ("the DFS drops the back-edge at derive.mjs:205 and reports a zero-edge chain while sourceReason says two edges exist") is **exactly right**.

**3. The gating item lists itself in `downstream` — CONFIRMED.**
```json
"gatingItem": {"node": "wi:alpha", "label": "alpha", "type": "work_item",
  "gates": {"requirementBlocks": 1, "laneReports": 1, "downstreamWorkItems": 2},
  "downstream": ["wi:beta", "wi:alpha"]}
```
`downstream` contains `"wi:alpha"` — the gating item itself. `gates.downstreamWorkItems = 2` counts the cycle as two downstream items. S-03 is **red today exactly as the plan says**.

**Surprises the plan does not mention (all benign for the plan, worth knowing):**
- In the cycle variant, `coverage.coverageCounts.uncoveredByTaskAndReport = 0` and `uncoveredByTaskButEvidencedByReport = 2`, i.e. both cycle requirements **are** evidenced by a report — whereas in the corpus all 14 requirements have `evidencedByReport:false` and `evidenceCount:0`. The corpus therefore exercises "uncovered by task **and** report" only degenerately (no report cites any requirement at all). The cycle fixture is the only variant that discriminates the two sub-cases — a useful addition to §5.
- `expansion.denominator.ghostTaskIds = 0` and `discoveryShape.counts = {discovery:0, heading:0, bare-marker:0}` on the cycle fixture (no ghost ids, no discovery markers) — the plan asserts nothing about these there.
- Running the **populated board against the cycle fixture** (extra variant I added) does not change the cycle behaviour: `critical_path.source` becomes `"board blocked_by"` and the requirement-file edges are no longer the longest chain, but `cycleDetected` is still `false` and the cycle is still invisible. The board branch and the work-item branch are mutually exclusive (`ops.mjs:531-533`), so a cycle in the requirement files is **never inspected** when the board carries a dependency. That is a second, unnamed hole in S-01/S-02: the cycle check must run on a variant with **no** board.

---

## §D — my own derivation of the populated board, against the Lead's

Derivation from the board JSON at `test-plan.md:97-108` and the readiness rule at `ops.mjs:695-697` (completed = status `completed`; unmet = blockers whose task is not completed; ready = not completed **and** no unmet blocker):

| step | my derivation | Lead's (§2, test-plan.md:111-127) | plugin | verdict |
|---|---|---|---|---|
| completed | {task-101} | {task-101} | `[task-101]` | Lead right |
| ready | task-102 (blocker task-101 completed → unmet ∅) + task-104 (no blockers) | {task-102, task-104} | `[task-102, task-104]` | Lead right |
| blocked | task-103 (blocker task-102 not completed) | {task-103} | `[task-103]` | Lead right |
| coverage | task text tokens R-01,R-02 (task-101), R-03 (task-102), R-04 (task-103); task-104 names none ⇒ 4 covered, 10 uncovered, denominator 14 | 4 covered / 10 uncovered / 14 | 4 / 10 / 14 | Lead right |
| write scopes | 4 **declarations**, 2 **distinct** scopes (`src/`, `docs/`) | "4 declared write scopes" | `declaredWriteScopes = 2` | **Lead wrong (D3)** |
| longest chain | graph shape = 3 nodes / 2 edges; plugin reports `{length:2, lengthInNodes:2, lengthInEdges:1, path:["task:task-103","task:task-102"]}` | "boardChainLength = 2 … the chain has 3 nodes / 2 edges" | boardChainLength = 2 ✓, chain 2 nodes / 1 edge ✗ | **Lead half-wrong (D2)** |

**Conclusion: the Lead's populated-board derivation is right on readiness and coverage (the numbers that matter most for the bed) and wrong on the write-scope count and on the chain shape.** The chain error is the more dangerous of the two, because it is the one that encodes a *bug in the plugin* (the dropped leaf segment at `derive.mjs:207`) as if it were the plugin's contract — and the plan would then enshrine the bug in a green check.

---

## §E — expectations the plugin cannot be checked against (checks that cannot fail)

1. **B-02 (empty-board `boardTasks = 0`) cannot discriminate.** The `no-board` and `empty-board` answers are identical in every asserted field except `inputs.board.capturedAt`/`source`. B-02 would pass even if the plugin treated "board absent" and "board present but empty" as the same thing — which today it does. A check that cannot fail.
2. **G-23's wording is a trap.** The `degradedReason` for the no-board and empty-board cases is the string `"board available: board unavailable (design §R4.2 degrade: \"board unavailable\")"` — it **begins with the check label** `"board available"`. A bed check written as `reason.includes('board available')` **passes for the wrong reason** on the degraded case. The discriminating assertion is `degradationChecks` → `{check:"board available", ok:false}` (or the `detail`), never the `degradedReason` prefix.
3. **G-25's second half has no oracle.** "its `resultKeys` set equals **the documented key set for that op**" — no such set is documented in `test-plan.md`, in `expected.json`, or in the code: `ops.mjs:826` computes `resultKeys: Object.keys(payload ?? {})` at runtime and `ops.mjs` carries **no** `@returns`/key documentation for any op (grep over `tools/task-graph/` for `@returns|@yields|resultKeys` returns only `ops.mjs:826`, `build.mjs:28,71`, `cli.mjs:55`, `index.mjs:43`). A check written against "the documented set" can only be satisfied by copying the plugin's current output — which is precisely the circularity R-05 forbids.
   For the record, the sets the plugin actually returns are:
   `coverage` → `denominator, metric, idOrigins, perWorkItem, coverageCounts, uncovered, uncoveredByTaskAndReport, idCollisions, ambiguousIdCount, ambiguousIdOccurrences, coveredByTask, orphanTasks, ghostTasks`; `conflicts` → `denominator, scopeIntersections, scopeIntersectionCount, intraTaskPrefixScopes, undeclaredScopeWrites, twoLaneFileClaims, twoLaneFileClaimCount, multiWriterFiles, multiWriterFileCount, declaredScopes`; `critical_path` → `source, sourceReason, denominator, boardChainLength, longestChain, gatingItem, allDependencyEdges, cycleDetected, note`; `frontier` → `denominator, readyTasks, blockedTasks, completedTasks, requirementsWithNoTask, requirementsWithATask, readyMeaning, note`; `expansion` → `denominator, promotionSignal, unpromotedDiscoveredWork, promotedDiscoveredWork, discoveryShape, ghostTasks, reportsWithoutWorkItem`. **These must be written into `expected.json` for G-25 to become a check.**
4. **`expected.json` cannot be compared deeply against the plugin's payload.** Two shape mismatches: it stores `"idCollisions": 0` (a number) where the plugin returns an **array** (`ops.mjs:308-317`) and where the plan's G-11 says `[]`; and it stores `discoveryShapeCounts` where the plugin's path is `discoveryShape.counts`. A runner that deep-compares the golden file will fail on shape, not on value — and the failure will read as a plugin defect.

---

## §F — findings

**D1 — BLOCKING for the bed's first run — B-01 expects `degraded=false` for a present-but-empty board; the plugin says `true`.**
`docs/validation/graph-lab/test-plan.md:170` vs `tools/task-graph/ops.mjs:833-854` (`boardPresent = boardTasks.length > 0`). Measured: all five ops `degraded:true`, `degradationChecks[1] = {check:"board available", ok:false, detail:"board unavailable (design §R4.2 degrade: \"board unavailable\")"}`. Also breaks `docs/validation/graph-lab/requirements.md:57-67` (R-04: "no degradation is declared for a present-but-empty board"). Not in the §9 known-defect table ⇒ exit 1, not exit 2. *Fix: either make `boardPresent` mean "a board was supplied" (`board !== null`), or register B-01 as a known defect and amend R-04.*

**D2 — MATERIAL — B-05's "the longest chain has 3 nodes and 2 edges" is not what the plugin reports.**
`test-plan.md:178` vs measured `{length:2, lengthInNodes:2, lengthInEdges:1, path:["task:task-103","task:task-102"]}`. Cause `tools/task-graph/derive.mjs:207` (`path: [k, ...sub.path]` loses the leaf) + the non-stack-aware memo at `derive.mjs:202`/`:209`. `boardChainLength = 2` (`ops.mjs:582-585`) is right only by accident of using the same function. *Fix: assert the measured shape and record the leaf-drop as a known defect (it is a real plugin defect), or fix `derive.mjs` before the bed is written.*

**D3 — MATERIAL — B-06's `declaredWriteScopes = 4` is wrong; the plugin reports 2.**
`test-plan.md:178` vs measured `denominator.declaredWriteScopes = 2`, `declaredScopes = ["src/","docs/"]` (`ops.mjs:503`, `:506-511`). Four declarations, two distinct scopes. *Fix: expect 2, or state "four declarations of two distinct scopes".*

**D4 — MATERIAL — B-07 requires the answer to name a board file; the lab has no board file and the answer names a "live board".**
`test-plan.md:178`; measured `inputs.board = {capturedAt:"2026-12-06T00:00:00.000Z", source:"graph-lab fixture", tasks:4}` (no path) and `critical_path.sourceReason = "the live board carries 2 blocked_by edge(s) across 4 tasks, so the board DAG is the dependency graph"`. The variant is an inline object (`test-plan.md:97-108`), so no file exists to name. F2 is confirmed as a symptom. *Fix: give the populated board a file in the fixture and require the answer to carry that path; until then B-07 is unsatisfiable, not merely red.*

**D5 — MATERIAL — `expected.json` stores a number where the plugin returns an array, and renames a result path.**
`docs/validation/graph-lab/expected.json` `"idCollisions": 0` vs `ops.mjs:308-317` (array) and plan G-11 (`[]`); `discoveryShapeCounts` vs the plugin's `discoveryShape.counts`. A deep-equality runner fails on shape. *Fix: store the array, and use the plugin's real path.*

**D6 — MATERIAL — G-25's result-key clause has no oracle** (§E-3). *Fix: write the five key sets into `expected.json`.*

**D7 — NON-BLOCKING — `degradedReason` begins with the label "board available" even when the board is unavailable** (§E-2). *Fix: assert on `degradationChecks`, not on the reason prefix.*

**D8 — NON-BLOCKING — `expansion.ghostTasks` (array) has 11 entries with duplicates while the denominator says 8.**
Measured (populated-board): `["task-76","task-70","task-71","task-72","task-73","task-74","task-75","task-76","task-77","task-74","task-76"]`; `expansion.denominator.ghostTaskIds = 8` and `coverage.ghostTasks.count = 8` (deduped). G-20 asserts only the denominator ⇒ MATCH, but a bed check on the array's length would see 11. *Fix: state that the expansion list is raw and the count is distinct.*

**D9 — NON-BLOCKING — the corpus cannot discriminate "no task and no report" from "no task, report missing".**
All 14 corpus requirements have `evidencedByReport:false`, `evidenceCount:0`, so `uncoveredByTaskAndReport = 14` is degenerate; the cycle fixture gives `uncoveredByTaskAndReport = 0` and `uncoveredByTaskButEvidencedByReport = 2`. *Fix: add the cycle fixture's coverage numbers to §5 as a Layer C check.*

**D10 — NON-BLOCKING — a requirement-file cycle is never inspected when the board carries a dependency.**
Measured on the extra `cycle+populated` variant: `source` becomes `"board blocked_by"`, `denominator.requirementFileDependencyEdges = 2` is still reported, but the cycle is still invisible (`cycleDetected:false`). The board branch wins (`ops.mjs:531-533`). *Fix: S-01/S-02 must be run on a board-less variant, and the bed should note that a cycle in the requirement files is unreachable once the board has blockers.*

---

## §G — what I did NOT cover

- **`docs/validation/graph-lab/fixture-manifest.json`** — I did not verify the fixture's file hashes against the manifest, so I cannot say whether the frozen fixture still matches its manifest (the counts I measured match the plan, which is evidence of content but not of byte-identity with the manifest).
- **The runner and the rest of the plan** — §6 hermeticity (H-01…H-05), §7 mutation proofs (M-01…M-13) and §8's exit-code contract were not executed; `docs/validation/graph-lab/tools/run.mjs` does not exist yet in the tree I ran, so every "will fail / will pass" statement above about the runner's *exit code* is an inference from `test-plan.md:213`, not a measurement. I measured the **plugin's** values, not the bed's exit codes.
- **`docs/validation/graph-lab/requirements.md`** — I read only R-04 and R-05; R-01…R-03 and R-06…R-10 were not audited.
- **Field-by-field equality of `frontier.requirementsWithNoTask`** — I compared the id/line/idOrigin of all 14 entries, not the full field set of each entry against `expected.json` (which carries `localId`, `workItem`, `file`, `tasksForThisRequirement`, `derived`).
- **`uncovered` / `coveredByTask` / `perWorkItem` entry shapes** beyond the fields listed in §A; `ambiguousIdOccurrences` and `idOrigins.derivedIds` were not compared against the golden file.
- **`tools/task-graph/derive.mjs` in full** — I read the sections that produce the fields under audit (`:66`, `:72`, `:199-226`, `:399-474`, `:481-515`, `:633-637`, `:752`, `:829-860`) and did not audit the rest of the 1194-line file; my D2 cause analysis covers `longestChain` only.
- **`tools/task-graph/cli.mjs` and `build.mjs`** — the CLI path and the snapshot builder were not exercised; I used the module API, as the brief required.
- **The plugin's own 138-block corpus** and every behaviour the oracle listed as unreachable (`graph-lab-corpus-oracle.md:374`, 21 behaviours) — out of scope per §10 of the plan and not re-verified.
- **Performance, other languages, other corpus shapes** — out of scope per `test-plan.md:225-232`.

**Tool-call budget:** 20 for investigation, as briefed. I spent the read budget on the plan, the golden file, the oracle, `ops.mjs` and `derive.mjs`; the measurement run, the digest and the one decisive grep for G-25's oracle (`@returns|@yields|resultKeys` over `tools/task-graph/`) were work, not investigation. The first compression of this range was rejected for length and re-issued; the measurement itself ran once (`mjs-exit=0`, `djs-exit=0`).

---

## §H — requirement verdict

**`graph-lab/R-05` — MET (for the corpus), with the board-variant expectations outside its scope.**

R-05 (`docs/validation/graph-lab/requirements.md:69-80`) requires that the corpus expectations be derived by an independent count over the raw artefacts, that the oracle name those counts with file:line evidence, that it record for each number whether the plugin agrees, and that any disagreement be written down as a finding rather than absorbed.

- The oracle names the counts it derived by hand with file:line evidence (`graph-lab-corpus-oracle.md:103` — requirement blocks 14 at lines 31,53,82,92,120,129,141,167,176,182,191,207,225,233; 1 requirement set; 3 lane reports; 1 work item) and records agreement/disagreement per number (§3.1 expected-vs-observed tables, §3.2 for the cycle fixture).
- **I re-derived the corpus independently by running the plugin against the frozen fixture: every corpus number the plan asserts agrees exactly** (§A: 24 of 25 MATCH, the 25th having no oracle rather than a wrong value), and the oracle's cycle-fixture census and `critical_path` values are reproduced exactly by my own run (§C). There is no disagreement to record for the corpus.
- R-05's own clause about disagreements is therefore satisfied vacuously-but-correctly for the corpus: I found **no** corpus number where the plugin and the expectation differ.

**Caveat the Lead must carry forward:** R-05 covers "the frozen corpus". The board-variant expectations in `test-plan.md:111-127` and `§4` were **hand-derived inside the design, not by the oracle**, and my audit found three disagreements that R-05 does not reach and that the design does not record as findings — D1 (B-01, the plugin contradicts it), D2 (B-05's chain shape), D3 (B-06's scope count) — plus D4 (B-07 is unsatisfiable as written). If R-05 is intended to cover the board variants as well, then R-05 is **not met** for them until the oracle document records the independent derivation and the disagreements.
