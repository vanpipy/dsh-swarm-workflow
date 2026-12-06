# graph-lab — the test plan

Work item: `graph-lab`
Subject under test: the `swarm_graph` capability (the `tools/task-graph/` module) added on
branch `004-graph-task-capability`.
Test project: the real five-round swarm lab at `D:\project\swarm-lab`, frozen into
`docs/validation/graph-lab/fixture/`.

This document is the design. It says what is measured, against which fixture, with which
expected values, how each check is proved able to fail, and what the bed deliberately does
**not** cover. The requirement set it implements is `docs/validation/graph-lab/requirements.md`
(R-01 … R-10); the durable copy of the same set is `.swarm/requirements/graph-lab.md`.

---

## 0. Why this bed exists

The independent review of the capability (`.swarm/reports/graph-task-capability-reviewer.md`)
left five material findings, and they are not five independent bugs — they are one bug seen
five times: **the shipped suite cannot tell a right answer from a wrong one.**

| finding | what it says | where it is pinned below |
|---|---|---|
| F1 | the denominator (138 requirement blocks over the plugin's own corpus) is reproducible only under an unpublished parsing rule | §3, `oracle.md` |
| F2 | the answer says "live board" while the board was read from a snapshot file | §6, B-03 |
| F3 | the five-op assertions are `includes()` / `typeof` checks that pass on an empty answer | §4, §9 |
| F4 | `cycleDetected` is a hard-coded `false`; the documented cycle rejection is not implemented | §7, S-01…S-04 |
| F5 | the shipped suite fails in a checkout with no `.swarm/` while its header claims the opposite | §8, H-04 |

A bed that only pins the *current* behaviour would ratify all five. So this bed has three
properties the previous phase never had:

1. **every expected value is exact and independently derived** — a count, an id, a line, a
   path — never "the answer mentions F1" (R-02);
2. **every check carries a named mutation that turns it red** (R-03) — a check with no
   mutation is not a check, it is a comment;
3. **a check that is red today is recorded as a defect, not absorbed** — the bed ships with
   known-defect checks that are *expected* to be red until the plugin is fixed.

---

## 1. Fixture strategy (R-01)

The corpus is the real thing: `D:\project\swarm-lab` is a completed five-round swarm lab
with 14 requirement blocks, 3 lane reports, 1 decision, 2 discovery markers, 8 ghost task
ids and exactly one work item. Its answers are hand-countable, which is the property that
makes it a *fixture* rather than a demo.

The bed runs against a **frozen copy**, never the live directory:

```
docs/validation/graph-lab/fixture/
├── .swarm/requirements/textmetrics-lab.md        (14 blocks, 18 `requirement:` fields)
├── .swarm/reports/lab-acceptance-r5.md
├── .swarm/reports/lab-metrics.md
├── .swarm/reports/lab-review-r3.md
├── .swarm/decisions/2026-11-26-textmetrics-lab-design.md
├── .swarm/probes/lead-crosscheck.py
├── .swarm/probes/mutation-probe.py
└── README.md                                     (the one repo file a report claims to write)
```

`fixture-manifest.json` pins every file by sha256 and records the provenance: source
directory, source git commit `127047e`, branch `master`, source state (working tree, dirty),
and the freeze date. It also records, per file, the sha256 of the HEAD blob and whether the
frozen bytes carry the same content as HEAD.

Measured, not assumed: **six** of the eight files are byte-identical to their HEAD blob, and
**two** differ — `textmetrics-lab.md` (the uncommitted Round-10 amendments, 14 blocks with 18
`requirement:` fields) and `README.md` (the uncommitted Round-10 documentation of `--top` and
the word-frequency helpers, +45 lines). The frozen bytes are therefore the source *working
tree*, not HEAD, so the fixture reproduces the corpus as the five-round lab actually left it.
An earlier draft of the manifest claimed the other six files differed from HEAD in line
endings only; the byte comparison showed they do not, and that claim was removed rather than
carried forward. The difference is stated rather than smoothed over.

**The fixture must also survive a checkout.** `core.autocrlf=true` is set on this host, and
without a rule git rewrote the frozen bytes as CRLF on a fresh clone, so the sha256 no
longer matched the manifest and the bed's own H-02 check failed there (`matchesManifest:
false`). The repository's `.gitattributes` therefore marks the frozen corpus, the cycle
fixture and the two machine-readable files `-text`, the same treatment the bundle's own
shipped files get. The proof is a clone, not a promise: `git clone --branch
004-graph-task-capability …` into a scratch directory and run the bed there — 43 checks,
33 PASS, 10 KNOWN-DEFECT, exit 0. A fixture that is checked in is not frozen until it
survives a checkout on someone else's machine.

`README.md` is copied in on purpose: it is the only repository file the acceptance report
claims to have written, so without it the `conflicts` denominator loses a file node and the
corpus stops matching what the tool says about it.

The fixture is verified to answer **identically** to the live corpus: for all five ops the
`denominator` and `result` objects are deep-equal between `--root=D:\project\swarm-lab` and
`--root=<fixture>`. That equality is what lets the frozen expectations be the live
expectations.

## 2. Fixture variants (R-04)

Three variants of the *same* corpus, differing only in the board:

| variant | board | what it observes |
|---|---|---|
| `no-board` | none | the degraded path — every op answers with `degraded: true` and a reason that names the board |
| `empty-board` | `boards/board-empty.json` — a board file whose `tasks` array is empty | the quiet path — the contract says a board that is present but empty is **not** a degradation (`contract §3.3`), so `degraded` must be `false`. **Today it is `true`** — known defect KD-01. |
| `populated-board` | `boards/board-populated.json` — four tasks with covered requirements, a `blocked_by` chain and declared write scopes | the loaded path — task nodes, `covers` edges, readiness, scope intersections, and the board branch of the critical path |

The board files live in `docs/validation/graph-lab/boards/`, **not** inside `fixture/` — the
fixture is a frozen copy of the corpus and must hold nothing but the corpus.

The board file format is the one the plugin already reads (`build.mjs:24`,
`derive.mjs:91-101`): `{ capturedAt, capturedBy, tasks: [{ id, subject, text, status,
blockedBy, writeScopes }] }`.

`populated-board` is specified exactly, so its expected values can be derived by hand from
the board and the documented rules — no oracle run is needed to write them down:

```json
{ "capturedAt": "2026-12-06T00:00:00.000Z",
  "capturedBy": "graph-lab fixture",
  "tasks": [
    { "id": "task-101", "subject": "First", "text": "Covers R-01 and R-02.",
      "status": "completed", "blockedBy": [], "writeScopes": ["src/"] },
    { "id": "task-102", "subject": "Second", "text": "Covers R-03.",
      "status": "in_progress", "blockedBy": ["task-101"], "writeScopes": ["src/"] },
    { "id": "task-103", "subject": "Third", "text": "Covers R-04.",
      "status": "pending", "blockedBy": ["task-102"], "writeScopes": ["src/"] },
    { "id": "task-104", "subject": "Fourth", "text": "This task names no requirement id.",
      "status": "pending", "blockedBy": [], "writeScopes": ["docs/"] }
  ] }
```

Derived by hand, from the board rules the plugin documents — and each derivation was
checked against the plugin's own output by the design audit (`task-4`):

* `boardTasks` = 4.
* **coverage** — the tasks name `R-01`, `R-02` (task-101), `R-03` (task-102), `R-04`
  (task-103); task-104 names none ⇒ **4 covered, 10 uncovered**, denominator 14.
* **frontier** — the board's own rule (`ops.mjs:695`): a task is ready when it is not
  completed and every blocker names a *completed* task. task-101 is completed; task-102's
  only blocker (task-101) is completed ⇒ **ready**; task-103's blocker (task-102) is not
  completed ⇒ **blocked**; task-104 has no blocker and is not completed ⇒ **ready**;
  task-101 ⇒ **completed**. So ready = {task-102, task-104}, blocked = {task-103},
  completed = {task-101}.
* **critical_path** — the board carries `blocked_by` edges, so the op takes its **board**
  branch (`ops.mjs:531-533`): `boardChainLength` = 2 and the dependency graph is
  task-103 → task-102 → task-101, i.e. **3 nodes / 2 edges**. `cycleDetected` stays false.
  *Today the chain answers 2 nodes / 1 edge — the leaf is dropped. Known defect KD-02.*
* **conflicts** — `src/` is claimed by task-101, task-102 and task-103 ⇒ **three**
  intersecting scope pairs, all on `src/`; `docs/` is claimed once. The plugin counts
  **distinct** scopes, so `declaredWriteScopes` = **2** (`src/`, `docs/`), not the four
  declarations.

## 3. Layer A — the corpus checks (R-02, R-05)

Every check names an exact expected value. The expected values live in
`docs/validation/graph-lab/expected.json`; each one is corroborated by an independent hand
derivation in `docs/validation/graph-lab/oracle.md` (built from
`.swarm/reports/graph-lab-corpus-oracle.md`), where every number carries its file:line.

| id | assertion |
|---|---|
| G-01 | `coverage.denominator.requirementBlocks` = 14 |
| G-02 | `coverage.denominator.requirementSets` = 1 |
| G-03 | `coverage.denominator.laneReports` = 3 |
| G-04 | `coverage.denominator.boardTasks` = 0 (no board in this variant) |
| G-05 | `coverage.denominator.writtenIds` = 14 and `derivedIds` = 0 |
| G-06 | `coverage.coverageCounts` = `{coveredByTask: 0, uncoveredByTask: 14, uncoveredByTaskAndReport: 14, uncoveredByTaskButEvidencedByReport: 0, denominator: 14}` |
| G-07 | `coverage.uncovered[].id` = exactly `R-01 … R-14`, in that order |
| G-08 | `coverage.uncovered[].line` = exactly `[31, 53, 82, 92, 120, 129, 141, 167, 176, 182, 191, 207, 225, 233]` |
| G-09 | `coverage.perWorkItem["wi:textmetrics-lab"]` — `requirements` 14, `covered` 0, `uncovered` 14, `coverage` `"0/14"`, `uncoveredIds` = the 14 ids, `requirementFile` = `.swarm/requirements/textmetrics-lab.md` |
| G-10 | `coverage.ghostTasks.count` = 8 and its task ids = exactly `task-70 … task-77`. `expansion.ghostTasks` is a *different* array — per-occurrence, 11 entries with duplicates kept — so the check asserts set membership of `task-70 … task-77`, never the array length |
| G-11 | `coverage.idCollisions` = `[]` (an **array** — `ops.mjs:308-317`) and `coverage.ambiguousIdCount` = 0 |
| G-12 | `conflicts.denominator` = `{boardTasks: 0, declaredWriteScopes: 0, filesWithOwnershipClaims: 0, filesWrittenByAnyReport: 1}` |
| G-13 | `conflicts.scopeIntersectionCount` = 0, `twoLaneFileClaimCount` = 0, `multiWriterFileCount` = 0, `multiWriterFiles` = `[]`, `undeclaredScopeWrites` = `[]` |
| G-14 | `critical_path.denominator` = `{boardTasks: 0, boardTasksWithBlockers: 0, boardDependencyEdges: 0, requirementFileDependencyEdges: 0}` |
| G-15 | `critical_path.longestChain` = `{length: 0, lengthInNodes: 0, lengthInEdges: 0, path: [], edges: []}` |
| G-16 | `critical_path.gatingItem` = `null` and `allDependencyEdges` = `[]` |
| G-17 | `critical_path.source` = `"requirement-file dependency edges"` |
| G-18 | `frontier.denominator` = `{boardTasks: 0, completedTasks: 0, readyTasks: 0, blockedTasks: 0, requirementBlocks: 14, requirementsWithNoTask: 14}` |
| G-19 | `frontier.readyTasks` = `[]`, `frontier.blockedTasks` = `[]`, `frontier.completedTasks` = `[]`, `frontier.requirementsWithATask` = `[]` |
| G-20 | `expansion.denominator` = `{discoveredWorkNodes: 2, unpromoted: 2, promoted: 0, liveBoardTasks: 0, ghostTaskIds: 8, laneReports: 3}` |
| G-21 | `expansion.discoveryShape.counts` = `{discovery: 1, heading: 1, bare-marker: 0}` (the path is `discoveryShape.counts`, not a flat `discoveryShapeCounts`) |
| G-22 | `expansion.unpromoted` node ids = exactly `["discovered:lab-acceptance-r5.md:520", "discovered:lab-review-r3.md:148"]` |
| G-23 | all five ops on this variant: `degraded` = `true` and `degradationChecks` contains `{check: "board available", ok: false}`. **Not** the `degradedReason` string — it literally begins with the label `"board available: "` even when the board is unavailable, so a substring check on it passes for the wrong reason |
| G-24 | graph census: `nodesByType` = `{work_item: 1, requirement: 14, report: 3, historical_task: 8, file: 1, discovered_work: 2, decision: 1}` (30 nodes) and `edgesByType` = `{contains: 17, covers: 42, produced_by: 11, writes: 1, discovers: 2, references: 2, informs: 1}` (76 edges) |
| G-25 | every answer carries the envelope keys `op, degraded, degradedReason, degradationChecks, vocabulary, inputs, denominator, result, resultKeys`, and its `resultKeys` set equals the documented key set for that op — all five sets are written out in `expected.json` under `resultKeys` |

G-08 and G-22 are the two checks that only the *real* corpus can support — they pin the
exact line of every requirement block and the exact place each discovery marker was found.
That is the property F1 was missing: a reader can recompute 14 and the line list from the
file and compare.

## 4. Layer B — the board checks (R-04, R-06)

| id | variant | assertion | today |
|---|---|---|---|
| B-01 | `empty-board` | all five ops report `degraded` = **false** — a board that is present but empty is not a degradation (`contract §3.3`), and `degradationChecks` contains `{check: "board available", ok: true}` | **red — KD-01** |
| B-02 | `empty-board` | `coverage.denominator.boardTasks` = 0 and `frontier.denominator.boardTasks` = 0, and `inputs.board` is a **present** board with zero tasks (`capturedAt` = the fixture's stamp, `tasks` = []) — this is what separates `empty-board` from `no-board`, whose `inputs.board.capturedAt` is `null` | green |
| B-03 | `populated-board` | `coverage.denominator.boardTasks` = 4, `coverage.coverageCounts.coveredByTask` = 4, `uncoveredByTask` = 10, `uncoveredByTaskAndReport` = 10, `denominator` = 14 | green |
| B-04 | `populated-board` | `frontier.readyTasks` = exactly `{task-102, task-104}`, `blockedTasks` = `{task-103}`, `completedTasks` = `{task-101}` | green |
| B-05 | `populated-board` | `critical_path.source` names the board, `boardChainLength` = 2, `denominator.boardDependencyEdges` = 2, the longest chain has **3 nodes and 2 edges** (`path` = task-103 → task-102 → task-101), `cycleDetected` = false | **red — KD-02** (the chain answers 2 nodes / 1 edge) |
| B-06 | `populated-board` | `conflicts.denominator.declaredWriteScopes` = **2** (`declaredScopes` = `["src/", "docs/"]`) and `scopeIntersectionCount` = 3, each intersection naming `src/` | green |
| B-07 | `populated-board` | **provenance** — the answer must name the board file it was computed from and must not claim a live board: `inputs.board` carries the board's path, and no `source`/`sourceReason`/intersection `source` string says "live board" for a file-backed board | **red — KD-03** |

Two of these were wrong in the first draft of this plan and were corrected by the design
audit (`task-4`, `.swarm/reports/graph-lab-design-audit.md`):

* **B-06** — the plugin counts **distinct** scopes (`ops.mjs:503, 506-511`), so the answer is
  2, not the 4 declarations (src/ ×3, docs/ ×1). The plan asserted 4 and would have
  enshrined a wrong expectation.
* **B-05** — the board dependency graph is 3 nodes / 2 edges; the plugin answers 2 / 1.
  The plan asserted the right shape, which made the plugin's bug look like a green check.
  The plan now asserts the **graph shape** (3 / 2) and records the mismatch as KD-02.

And one check was unfalsifiable and had to be rewritten:

* **B-02** — the `no-board` and `empty-board` answers are identical in every field the
  first draft asserted. The discriminating field is `inputs.board`: a present-but-empty
  board carries the fixture's `capturedAt` and `tasks: []`, while no board at all carries
  `capturedAt: null`.

## 5. Layer C — the cycle checks (R-07)

The corpus has exactly one work item, so it can never produce a dependency cycle — the edge
that forms one only exists between two work items. The bed therefore carries a synthetic
four-file fixture (`fixtures/cycle/`), taken verbatim from the oracle's minimal construction:

```
fixtures/cycle/.swarm/requirements/alpha.md   ## A-1 Alpha requirement   source: `.swarm/reports/beta-report.md`
fixtures/cycle/.swarm/requirements/beta.md    ## B-1 Beta requirement    source: `.swarm/reports/alpha-report.md`
fixtures/cycle/.swarm/reports/alpha-report.md  Work item: alpha
fixtures/cycle/.swarm/reports/beta-report.md   Work item: beta
```

`alpha.md` cites beta's report and `beta.md` cites alpha's report, so the work-item
dependency graph is `wi:alpha → wi:beta → wi:alpha`: a real 2-cycle.

The fixture runs **board-less**. With a populated board the board branch wins
(`ops.mjs:531-533`) and the requirement-file cycle is never inspected — the cycle is
invisible there, which is a limitation of the op, not of the fixture.

| id | assertion | today |
|---|---|---|
| S-01 | `critical_path.cycleDetected` = **true** | red — the value is a literal at `ops.mjs:622` |
| S-02 | the answer names both members of the cycle (`wi:alpha`, `wi:beta`) instead of truncating the walk | red — the DFS drops the back-edge (`derive.mjs:205`) and reports a zero-edge chain while its own `sourceReason` says two edges exist |
| S-03 | `critical_path.gatingItem.downstream` does not contain the gating item itself | red — `downstream` = `["wi:beta","wi:alpha"]` for `gatingItem.node` = `wi:alpha` |
| S-04 | the note does not claim "this corpus has none" when the corpus has a cycle | red — it is a constant string at `ops.mjs:623` |
| S-05 | `coverage.coverageCounts.uncoveredByTaskAndReport` = 0 and `uncoveredByTaskButEvidencedByReport` = 2 | green — and it is the only fixture that discriminates them: on the real corpus all 14 requirements have `evidencedByReport: false`, so `uncoveredByTaskAndReport` = 14 is degenerate |
| S-06 | the census is 6 nodes `{work_item: 2, requirement: 2, report: 2}` and 8 edges `{contains: 4, evidenced_by: 2, depends_on: 2}` | green |

S-01…S-04 are red today. They are the bed's proof that F4 is real, and they turn green the
moment cycle detection is implemented.

## 6. Layer D — the hermeticity checks (R-08, R-09)

| id | assertion |
|---|---|
| H-01 | two consecutive runs of the bed produce byte-identical output |
| H-02 | the frozen fixture's sha256 set is unchanged after a run |
| H-03 | the bed wrote nothing outside its own temporary root, and no file under the fixture changed. **The assertion is about the bed's own writes, not about the tree's silence** — see §6.1. |
| H-04 | the shipped suite `node test/run.mjs` exits 0 in a checkout that has **no** `.swarm/` directory. *Known defect F5: today it exits 1 — `test/swarm-graph.test.mjs:305-308` resolves the workspace against the repository directory, which only has a `.swarm/` in a dirty working tree.* |
| H-05 | the shipped suite's header states that it reads no repository corpus, and the check that resolves the workspace does not depend on a repository `.swarm/` |

H-04/H-05 are red today. The fix is small and is written down in §9 — it is not applied by
this work item, because the bed's job is to *measure* the plugin, not to repair it silently.

### 6.1 Why H-03 asserts writes and not silence

The first version of H-03 was "no file under the repository's `.swarm/` changed after a run".
That is the wrong assertion, and the bed proved it on itself: this repository is the live
swarm corpus, so every lane writes reports and decisions into `.swarm/`. A concurrent
writer — this very session's own lanes — turned H-03 red and the bed exited 1, even though
the bed had written nothing at all. A check that fails because somebody else worked is a
check that measures the wrong thing.

H-03 now asserts the property the requirement actually names: **the bed wrote nothing
outside its own temporary root**. The mechanism is a write ledger — `tools/lib/write-tracker.js`
patches the shared `node:fs` export object at module load, before any write, and records the
resolved target of every call to `writeFileSync`, `appendFileSync`, `mkdirSync`, `rmSync`,
`rmdirSync`, `unlinkSync`, `renameSync`, `copyFileSync` and `cpSync`. The allowed set is
everything under the bed's own `mkdtemp` root, plus two paths excluded by name: the caller's
`--json=<file>` output, and — in the harness only — the scratch directory it owns for M-14.

The repository-`.swarm/` diff is kept, but it is **demoted to an observation**: the count of
files that changed under the repository's `.swarm/` during the run goes to stderr, and it can
no longer fail the run. It is not on stdout on purpose — stdout has to stay byte-identical for
H-01 to hold, and that number belongs to other writers, not to the bed.

Two holes in the mechanism are recorded rather than hidden: the ledger covers the **synchronous**
write API only (`fs.promises`, the stream API and `symlinkSync` are outside it), and the ledger
is **per process**, so the parent's number says nothing about a child's writes — which is why
M-14 must be judged by the child that performed the write.

## 7. Layer E — the failure proofs (R-03)

A mutation is an edit to a **copy** of the fixture. The runner applies the mutation, re-runs
the affected checks, and requires the named checks to go red. A mutation that leaves its
named checks green is a failure of the bed.

| mutation | edit | checks it must turn red |
|---|---|---|
| M-01 | delete the `## R-07` block from the requirement file | G-01, G-06, G-07, G-08, G-09, G-18 |
| M-02 | rename `lab-review-r3.md` to `lab-review-r3.txt` | G-03, G-20, G-21, G-24 |
| M-03 | delete the discovery marker line at `lab-acceptance-r5.md:520` | G-20, G-21, G-22, G-24 |
| M-04 | delete the write-verb sentence at `lab-acceptance-r5.md:88` | G-12, G-13, G-24 |
| M-05 | delete the `task-70` reference at `lab-metrics.md:39` | G-10, G-20 |
| M-06 | point one requirement's `source:` at `.swarm/reports/lab-metrics.md` | G-14, G-15, G-16 |
| M-07 | add an `id:` field to one requirement block | G-05 |
| M-08 | give two blocks the same id | G-11 |
| M-09 | delete `README.md` from the fixture root | G-12, G-24 |
| M-10 | replace the populated board with the empty board | B-03, B-04, B-05, B-06 |
| M-11 | break one of the two `source:` pointers in the cycle fixture | S-01, S-02, S-03, S-04 |
| M-12 | inject a non-deterministic byte into the bed's output stream | H-01 |
| M-13 | make the bed write one byte into the fixture | H-02, H-03 |
| M-14 | make the bed write one byte **outside its own temporary root** (into a harness-owned sibling scratch directory, never into the repository) | H-03 |

M-12, M-13 and M-14 are negative controls: they prove that the determinism and no-write checks
can fail at all, which no fixture edit can demonstrate. M-14 exists because the write ledger
replaced H-03's tree diff — a new assertion with no way to go red would be exactly the
"check that cannot fail" class this lab exists to kill.

Two mutations in the original matrix turned out not to hold as written, and were corrected
rather than dropped — the bed recorded the correction as a matrix-level known defect:

| mutation | the original form | what actually happened | the corrected form |
|---|---|---|---|
| M-04 | delete the write-verb sentence at `lab-acceptance-r5.md:88` | G-13 asserts five fields that are zero with and without the sentence (the corpus has no board and no two-lane claim), so G-13 did not move | G-13 is kept as written; the mutation is judged on G-12 and G-24, which do move. Registered as **KD-07**. |
| M-07 | add an `id:` field to one requirement block | the requirement format has no `id:` field (`tools/task-graph/derive.mjs:87-88` accepts `requirement`, `check` and `source` only), so the added line is ignored | M-08 (the same id in two work items) carries the collision check. Registered as **KD-09**. |
| M-11 | break one `source:` pointer in the cycle fixture | `cycleDetected` and the note are literals (`tools/task-graph/ops.mjs:622-623`), so S-01 and S-04 cannot move; S-02 and S-03 do | S-01…S-04 stay as the contract's expectations; the mutation is judged on S-02 and S-03. Registered as **KD-10**. |

## 8. The runner

The lab as a whole:

```
docs/validation/graph-lab/
├── requirements.md      # R-01 … R-10 (the repo copy of .swarm/requirements/graph-lab.md)
├── test-plan.md         # this file
├── oracle.md            # the independent derivation of every expected value
├── expected.json        # the expected values, machine-readable
├── fixture-manifest.json# every frozen file, its sha256 and its provenance
├── fixture/             # the frozen corpus (8 files) — the real swarm-lab, byte for byte
├── boards/              # board-empty.json, board-populated.json
├── fixtures/cycle/      # the synthetic 2-cycle corpus (4 files)
└── tools/               # the bed
    ├── run.mjs           # the bed: runs every layer, prints a table, exits by contract
    ├── checks.mjs        # the check catalogue: id → assertion, with expected values loaded from expected.json
    ├── boards.mjs        # the three board variants + the populated board's hand-derived expectations
    ├── mutations.mjs     # the mutation matrix of §7 and its runner
    └── lib/
        ├── derive.js     # the plugin module under test (tools/task-graph/index.mjs), loaded from the repo
        └── assert.js     # deepStrictEqual helpers, no substring assertions anywhere
```

The bed loads the plugin **from this repository** — the module under test is
`tools/task-graph/index.mjs` on the branch being tested, not a copy. A mutation run copies
the plugin into a temporary directory first and mutates the copy; the repository's own
source is never touched (H-03).

Contract of `node docs/validation/graph-lab/tools/run.mjs`:

* stdout: one line per check — `<id> <PASS|KNOWN-DEFECT|FAIL> <what it asserted>`;
  a KNOWN-DEFECT line also prints the expected value, the observed value, the cause
  (`file:line`) and the fix;
* a summary block: counts per layer, the list of open known defects with their finding ids;
* **exit 0** — no unexpected failure, and every registered known defect still reproduces;
* **exit 1** — at least one check failed unexpectedly;
* **exit 2** — a registered known defect turned green: the defect is closed, the baseline must be
  re-baselined before the bed is trusted again.

Every check carries an **expected** value — the value the contract and the design imply, not
the value the plugin happens to produce. The runner compares expected against observed and
classifies the difference:

| outcome | meaning |
|---|---|
| `PASS` | observed == expected |
| `KNOWN-DEFECT` | observed != expected **and** the check is in the known-defect registry of §9 — the difference is a defect in the plugin, with its cause and its fix |
| `FAIL` | observed != expected and the check is **not** registered — the bed itself is wrong, or the plugin regressed |

A check is *known-defect* when it asserts the **target** behaviour that the plugin does not
yet implement (B-01, B-05, B-07, S-01…S-04, H-04, H-05). The bed never flips such a check to
green by itself, and never hides it: it is printed with its finding id in every run. And the
bed never weakens an expectation to match the current output — that is the exact failure mode
(F3) this lab exists to kill.

## 9. Known defects this bed pins, with the fix each needs

| id | finding | defect | fix |
|---|---|---|---|
| KD-01 / B-01 | contract §3.3 | a board that is **present but empty** is reported as a degradation: all five ops answer `degraded: true` with `{check: "board available", ok: false}`, because `tools/task-graph/ops.mjs:833-854` computes `boardPresent = boardTasks.length > 0` — availability decided by the task count, not by the board's presence | `boardPresent` must mean `board !== null`; an empty board is a board |
| KD-02 / B-05 | — | the longest board chain **drops its leaf**: the dependency graph task-103 → task-102 → task-101 is 3 nodes / 2 edges, and `denominator.boardDependencyEdges` is 2, but `longestChain` answers 2 nodes / 1 edge — `tools/task-graph/derive.mjs:207` builds `path:[k,...sub.path]` without the leaf, and the memo at `derive.mjs:202/209` is not stack-aware | build the chain from the edge set, leaf included; make the memo stack-aware |
| KD-03 / B-07 | F2 | the answer does not say where its board came from: `inputs.board` carries `{capturedAt, source, tasks}` with no path, and `critical_path.sourceReason`, the frontier entries' `source` and every scope intersection's `source` say "live board" for a board that was read from a file | the envelope must carry the board's provenance — the file path or "live board" — and `build.mjs:30-33` must pass it through |
| KD-04 / B-02 | — | an absent board and a board that is present but empty are indistinguishable in the answer: `inputs.board` is always an object, so the no-board variant reports a board with `capturedAt: null` and no tasks (`tools/task-graph/derive.mjs:92-101` and the envelope builder in `ops.mjs`) | `inputs.board` must be `null` when no board was supplied |
| KD-05 / S-01…S-04 | F4 | `cycleDetected` is the literal `false` at `ops.mjs:622`; the note at `ops.mjs:623` is a constant; the DFS at `derive.mjs:205` truncates a cycle; the downstream walk at `ops.mjs:560-572` has no visited set, so the gating item lists itself | compute the cycle from the edge set, name its members, refuse to report a chain for a cyclic graph, and guard the downstream walk |
| KD-06 / H-04, H-05 | F5 | `test/swarm-graph.test.mjs:305-308` resolves the workspace against the repository directory and therefore needs a repository `.swarm/`; the header at `:16` claims the opposite | resolve the workspace against a temporary fixture workspace instead of the repository, and correct the header to say what the suite actually does |
| KD-07 / M-04 → G-13 | — | the mutation cannot move G-13: the five fields G-13 asserts are zero or empty with and without the write-verb sentence, because the corpus has no board and no two-lane claim | judge the mutation on G-12 and G-24, which do move, or give G-13 a field that depends on the written file |
| KD-09 / M-07 → G-05 | — | the mutation cannot move G-05: the requirement format has no `id:` field (`tools/task-graph/derive.mjs:87-88` accepts `requirement`, `check` and `source` only), so an added `id:` line is ignored | publish `id:` as part of the format and read it in the parser, or let M-08 carry the collision check |
| KD-10 / M-11 → S-01, S-04 | — | the mutation cannot move S-01 and S-04: `cycleDetected` and the note are literals (`tools/task-graph/ops.mjs:622-623`), so breaking the cycle leaves both observations unchanged | compute the cycle from the edge set and derive the note from it, so both move with the corpus |
| F1 (a finding, not a check) | F1 | the denominator is reproducible only under an unpublished block-parsing rule | publish the rule (it is written out in `oracle.md` §"the parsing rule") beside the number |

The bed does not apply these fixes. It measures them, and it stays green only while they are
still red — so a fix that lands without re-baselining is visible immediately. The ids above are
the ids the bed prints; KD-07, KD-09 and KD-10 are the matrix-level entries, and there is no
KD-08: the numbering skips it because no finding needed it.

## 10. What this bed does not verify (R-10)

* **The live board.** Every board here is a file. The board service path (`swarm_task`,
  the agent-teams service) is not exercised; a bed on this host has no team member and no
  live board, so the answers the plugin gives for a live board are unmeasured.
* **The plugin's own corpus.** The bed runs against `D:\project\swarm-lab`. The plugin
  repository has its own `.swarm/` with 138 requirement blocks; that corpus is a second
  fixture, not this one, and its denominators are not checked here.
* **Corpus shapes the real lab does not have.** One work item, 14 unique ids, no derived
  ids, one file node, no dangling pointer, no bare discovery marker, no plain-id mode. The
  oracle listed 21 such behaviours (`.swarm/reports/graph-lab-corpus-oracle.md` §6); the bed
  covers the two that the cycle fixture needs and records the rest as open.
* **The other languages.** The cross-language contract belongs to `mixed-lab`; this bed is
  about one implementation.
* **Performance.** The bed measures correctness, not speed.

## 11. Reproduction

```powershell
# the whole bed
node docs/validation/graph-lab/tools/run.mjs

# one layer
node docs/validation/graph-lab/tools/run.mjs --layer A
node docs/validation/graph-lab/tools/run.mjs --layer E      # the mutation matrix

# the five ops on the frozen fixture, one at a time
node tools/task-graph/cli.mjs coverage     --root=docs/validation/graph-lab/fixture
node tools/task-graph/cli.mjs conflicts    --root=docs/validation/graph-lab/fixture
node tools/task-graph/cli.mjs critical_path --root=docs/validation/graph-lab/fixture
node tools/task-graph/cli.mjs frontier     --root=docs/validation/graph-lab/fixture
node tools/task-graph/cli.mjs expansion    --root=docs/validation/graph-lab/fixture

# the frozen fixture's integrity
node docs/validation/graph-lab/tools/run.mjs --verify-manifest
```

Every number in this plan is reproducible from the frozen fixture and the plugin module in
this repository, with no dependency on `D:\project\swarm-lab` still existing.
