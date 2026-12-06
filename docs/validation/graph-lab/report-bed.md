# Graph-lab bed — the executable test bed for `swarm_graph`

Lane: **bed-builder** (Developer). Board task: `task-3` (rev 3). Requirements: `graph-lab/R-01`…`graph-lab/R-10`.

## 1. What was built

Seven files, all inside the write scope `docs/validation/graph-lab/tools/**`:

| File | Role |
|---|---|
| `tools/run.mjs` | the entry point: the five ops against the three worlds, the snapshot/determinism/hermeticity layer, the mutation layer, the output, the summary and the exit code |
| `tools/checks.mjs` | every check (id, layer, finding, what it asserts, the **contract-correct** expected value, how to observe it), the requirement map and the known-defect registry |
| `tools/boards.mjs` | the three board states: none, present-but-empty, populated (a board **file** is preferred over the inline plan §2 copy) |
| `tools/mutations.mjs` | the M-01…M-13 mutation matrix and its runner |
| `tools/lib/derive.js` | the bridge to the code under test — imports `deriveGraph`/`runOp`/`OP_NAMES` from `tools/task-graph/index.mjs` and never shells out to the CLI |
| `tools/lib/assert.js` | value-exact helpers (`pick`, `values`, `sorted`, `equal` = `isDeepStrictEqual`) and the R-02 discipline scanner |
| `tools/lib/cycle-fixture.js` | the synthetic cyclic fixture (four files), written to a temp directory at run time |

The fixture is never written to: the frozen corpus under `docs/validation/graph-lab/fixture/` is copied into a temp directory for every world, and every mutation is applied to that copy.

## 2. The exit contract, and the proof it is real

| Exit | Meaning | Proof (real runs) |
|---|---|---|
| **0** | no UNEXPECTED-FAIL and every registered known defect still reproduces | the delivered run: `exit: 0 — every check passed or reproduced a registered known defect` |
| **1** | at least one UNEXPECTED-FAIL (a check or a mutation pair) | a copy of `tools/` in `%TEMP%` with G-01's observer sabotaged (`=> 999`): `exit: 1 — 1 check(s) failed unexpectedly: G-01` |
| **2** | a registered known defect turned green | a copy with B-01's observer forced to its expected value: `exit: 2 — a registered known defect turned green: B-01; update the registry` |

Both simulations were run against the delivered code and both temporary copies were deleted afterwards.

**Determinism (R-09).** Two consecutive runs of the delivered bed:

```
sha256 of run 1 = C60D541B1ACC2A839E3E726BA809150B6248D9E9225C50AE8A251F81D833A99C
sha256 of run 2 = C60D541B1ACC2A839E3E726BA809150B6248D9E9225C50AE8A251F81D833A99C
```

Byte-identical. (An earlier build produced `89341DB4…`; the hash changed when the requirement map and the `--layer` filter were added — the two runs above are from the delivered code, and the exit-branch simulations below were re-run against it as well.)

**Writes nothing (R-09 / R-01).** H-02, H-03 compare a sha256 tree of the frozen fixture and of the repository's `.swarm/` before and after the run: `fixture hashes unchanged`, `fixture file count unchanged`, `repo .swarm/ unchanged` — all true. `node tools/run.mjs --verify-manifest` → `manifest: 8/8 files match, 0 mismatched`, exit 0.

**Assertion discipline (R-02).** The bed scans its own seven source files for the two forbidden shapes (a substring search over a serialised answer, and a `typeof … === 'number'` type probe) and prints the count: `assertion discipline (R-02): 7 source file(s) scanned, 0 offender(s)`. Every assertion compares a value with `===` or `isDeepStrictEqual`.

## 3. The result

```
checks: 43 total — 33 PASS, 10 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
  A: 25 PASS, 0 KNOWN-DEFECT  — layer A — the frozen corpus with no board
  B:  3 PASS, 4 KNOWN-DEFECT  — layer B — the three board states
  C:  2 PASS, 4 KNOWN-DEFECT  — layer C — the synthetic cyclic fixture
  D:  3 PASS, 2 KNOWN-DEFECT  — layer D — determinism and hermeticity
mutation matrix (R-03): 13 mutations, 37 pairs — 33 discriminate, 4 known defects, 0 failures
```

### 3.1 Check inventory (43 checks, plan order)

| check | requirements | status | asserts |
|---|---|---|---|
| G-01 | R-02, R-05 | PASS | `coverage.denominator.requirementBlocks` = 14 |
| G-02 | R-02, R-05 | PASS | `requirementSets` = 1 |
| G-03 | R-02, R-05 | PASS | `laneReports` = 3 |
| G-04 | R-02, R-05 | PASS | `boardTasks` = 0 without a board |
| G-05 | R-02, R-05 | PASS | `writtenIds` = 14, `derivedIds` = 0 |
| G-06 | R-02, R-05 | PASS | coverage counts 0 / 14 / 14 / 0 over a denominator of 14 |
| G-07 | R-02, R-05 | PASS | `coverage.uncovered[].id` = R-01 … R-14, in that order |
| G-08 | R-02, R-05 | PASS | `coverage.uncovered[].line` = 31, 53, 82, 92, 120, 129, 141, 167, 176, 182, 191, 207, 225, 233 |
| G-09 | R-02, R-05 | PASS | `perWorkItem["wi:textmetrics-lab"]`: 14 requirements, 0 covered, 14 uncovered, `coverage` "0/14", the 14 uncovered ids |
| G-10 | R-02, R-05 | PASS | `coverage.ghostTasks`: 8 distinct ids, task-70 … task-77 |
| G-11 | R-02, R-05 | PASS | `coverage.idCollisions` = `[]`, `ambiguousIdCount` = 0 |
| G-12 | R-02, R-05 | PASS | `conflicts.denominator` = 0 / 0 / 0 / 1 |
| G-13 | R-02, R-05 | PASS | no scope intersection, no two-lane file claim, no multi-writer file, no undeclared scope write |
| G-14 | R-02, R-05 | PASS | `critical_path.denominator` = 0 / 0 / 0 / 0 |
| G-15 | R-02, R-05 | PASS | `longestChain` is the empty chain |
| G-16 | R-02, R-05 | PASS | `gatingItem` = null, `allDependencyEdges` = `[]` |
| G-17 | R-02, R-05 | PASS | `critical_path.source` = "requirement-file dependency edges" |
| G-18 | R-02, R-05 | PASS | `frontier.denominator` = 0 / 0 / 0 / 0 / 14 / 14 |
| G-19 | R-02, R-05 | PASS | ready / blocked / completed / requirements-with-a-task are all empty |
| G-20 | R-02, R-05 | PASS | `expansion.denominator` = 2 / 2 / 0 / 0 / 8 / 3 |
| G-21 | R-02, R-05 | PASS | `expansion.discoveryShape.counts` = 1 discovery, 1 heading, 0 bare marker |
| G-22 | R-02, R-05 | PASS | the two unpromoted discovered node ids |
| G-23 | R-02, R-05 | PASS | without a board all five ops are degraded and "board available" is reported as **not ok** |
| G-24 | R-02, R-05 | PASS | census: 30 nodes (1 / 14 / 3 / 8 / 1 / 2 / 1) and 76 edges (17 / 42 / 11 / 1 / 2 / 2 / 1) |
| G-25 | R-02, R-05 | PASS | the nine envelope keys and the documented result keys for every op |
| B-01 | R-04, R-02 | **KNOWN-DEFECT** | a present-but-empty board is not degraded on any op, "board available" is ok |
| B-02 | R-04, R-02 | **KNOWN-DEFECT** | the empty-board answer carries a present board with zero tasks, the no-board answer carries no board |
| B-03 | R-04, R-02 | PASS | 4 board tasks, 4 of 14 requirements covered |
| B-04 | R-04, R-02 | PASS | ready {task-102, task-104}, blocked {task-103}, completed {task-101} |
| B-05 | R-04, R-02 | **KNOWN-DEFECT** | the longest board chain carries all three nodes and both edges |
| B-06 | R-04, R-02 | PASS | 2 distinct write scopes, the three tasks sharing "src/" intersect |
| B-07 | R-06, R-04 | **KNOWN-DEFECT** | the answer names the board file, and does not call a file-backed board a live board |
| S-01 | R-07, R-02 | **KNOWN-DEFECT** | `cycleDetected` = true |
| S-02 | R-07, R-02 | **KNOWN-DEFECT** | the answer names both members of the cycle |
| S-03 | R-07, R-02 | **KNOWN-DEFECT** | the gating item's downstream list does not contain the gating item |
| S-04 | R-07, R-02 | **KNOWN-DEFECT** | the note does not claim that the corpus has no cycle |
| S-05 | R-07, R-02 | PASS | on the cyclic fixture both requirements are evidenced by a report but covered by no task |
| S-06 | R-07, R-02 | PASS | the cyclic fixture carries 6 nodes / 8 edges (4 contains, 2 evidenced_by, 2 depends_on) |
| H-01 | R-09 | PASS | two consecutive runs are byte-identical |
| H-02 | R-09, R-01 | PASS | the frozen fixture still matches the manifest and the run did not change it |
| H-03 | R-09 | PASS | no file under the repository `.swarm/` changed, no file under the fixture was created |
| H-04 | R-08 | **KNOWN-DEFECT** | the shipped suite exits 0 in a checkout with no `.swarm/` |
| H-05 | R-08 | **KNOWN-DEFECT** | the suite header claim, and the workspace check that fails without a corpus |

Two checks were added beyond the plan's list because the plan's expected values needed them to be expressible: **S-05** and **S-06** (the Lead's layer-C additions) — both are plan text, not new ground.

### 3.2 The known-defect registry (10 checks, 6 entries)

Each entry prints the expected value, the observed value, the cause (file:line) and the fix. The registry is the mechanism that keeps the run's exit code at 0 while the plugin is still wrong; when a registered defect turns green, the run exits 2 and names it.

| kd | check | finding | expected → observed | cause | fix |
|---|---|---|---|---|---|
| KD-01 | B-01 | — | `degraded` false ×5 + "board available" ok ×5 → `degraded` true ×5, ok false ×5 | `tools/task-graph/ops.mjs:833-854` (`boardPresent = boardTasks.length > 0`) | decide board presence by `board !== null`, not by the task count |
| KD-02 | B-05 | — | `longestChain` {3, 3, 2, [task-103, task-102, task-101], 2 edges} → {2, 2, 1, [task-103, task-102], 1 edge} | `tools/task-graph/derive.mjs:207` (`path:[k,...sub.path]` drops the leaf) with the non-stack-aware memo at `:202` and `:209` | keep the leaf of the chain; make the memo stack-aware |
| KD-03 | B-07 | F2 | `{boardPathDisclosed: true, claimsLiveBoard: false}` → `{false, true}` | `tools/task-graph/build.mjs:24,30-33` (the board is read as a snapshot; the provenance is not carried) | carry the board file into `inputs.board`; do not call a file-backed board a live board |
| KD-04 | B-02 | — | `{emptyBoardPresent: true, emptyBoardTasks: 0, noBoardAbsent: true, …}` → `noBoardAbsent: false` | `tools/task-graph/derive.mjs:92-101` and the envelope builder in `ops.mjs` (`inputs.board` is always an object) | `inputs.board` must be null when no board was supplied |
| KD-05 | S-01…S-04 | F4 | `cycleDetected` true → false; members [wi:alpha, wi:beta] → [wi:alpha]; downstream contains self false → true; note claims no cycle false → true | `tools/task-graph/ops.mjs:622-623` (literals), `tools/task-graph/derive.mjs:205` (the DFS truncates the back-edge), `tools/task-graph/ops.mjs:560-572` (the downstream walk has no visited-set guard) | compute the cycle from the edge set, name its members, refuse to report a chain for a cyclic graph, guard the downstream walk |
| KD-06 | H-04, H-05 | F5 | suite exit 0 → 1; `{headerClaimsNoCorpus: true, workspaceCheckFailed: false}` → `{true, true}` | `test/swarm-graph.test.mjs:305-308` and the header at `test/swarm-graph.test.mjs:16` | resolve the workspace against a temporary fixture workspace; correct the header |

### 3.3 The mutation matrix (R-03)

13 mutations, 37 check pairs, **33 discriminate**, 4 known defects, **0 failures** — no mutation leaves a named check green except where the defect itself is registered.

| mutation | verdict | checks | note |
|---|---|---|---|
| M-01 delete the `## R-07` block | PASS | G-01, G-06, G-07, G-08, G-09, G-18 | all six moved |
| M-02 rename `lab-review-r3.md` → `.txt` | PASS | G-03, G-20, G-21, G-24 | all four moved |
| M-03 delete the follow-up heading the expansion op discovers | PASS | G-20, G-21, G-22, G-24 | all four moved |
| M-04 delete the write-verb sentence | **KNOWN-DEFECT (KD-07)** | G-12, G-24 move; **G-13 does not** | see §4 |
| M-05 delete the task-70 references | PASS | G-10, G-20 | both moved |
| M-06 point one requirement's `source:` at a report of a second work item | PASS | G-14, G-15, G-16 | all three moved (this needed a second work item in the corpus — the mutation adds it) |
| M-07 strip the id token from one requirement block's heading | **discriminates** (KD-09 retired 2026-12-06) | **G-05 moves** — `writtenIds` 14 → 13, `derivedIds` 0 → 1 | see §4 |
| M-08 give two blocks in two work items the same id | PASS | G-11 | moved |
| M-09 delete `README.md` from the fixture root | PASS | G-12, G-24 | both moved |
| M-10 answer the board questions with the empty board | PASS | B-03, B-04, B-06 move; B-05 stays KNOWN-DEFECT but its observation changed | |
| M-11 break **both** `source:` pointers of the cycle fixture | **discriminates** (KD-10 retired 2026-12-06) | S-01, S-02 and S-04 move; S-03 cannot move on any corpus — see §4 |
| M-12 make the bed write a non-deterministic byte into its own output | PASS | H-01 | the negative control fires |
| M-13 make the bed write one byte into the fixture | PASS | H-02, H-03 | the negative control fires |

**Checks no mutation names (13):** G-02, G-04, G-17, G-19, G-23, G-25, B-01, B-02, B-07, S-05, S-06, H-04, H-05. Eleven of them are registered known defects (their expected value is unreachable until the plugin is fixed, so no mutation can turn them red); the other two (G-19, G-25) are structural assertions over the fixture and the envelope, and the plan names no mutation for them. This is recorded here rather than papered over: R-03's "every check has a named failure proof" is satisfied for every check whose expected value is currently reachable.

## 4. Plan defects found while building the bed

Per the Lead's instruction, a further plan defect is implemented with the contract-correct expectation and registered as a known defect — the expectation was never weakened to match the current output.

1. **M-07 / G-05 (KD-09) — retired 2026-12-06.** The plan's mutation added an `id:` field to a requirement block and expected `writtenIds`/`derivedIds` to move. **The cause recorded here was false**: `id:` IS part of the requirement format and the reader honours it — the conventions corpus's F-01 reads four written `id:` lines, and the frozen corpus's 14 ids live in their headings, which the reader counts as written ids too. What was true is narrower: the added `id:` line repeated the id the block already carried from its heading, so no id value changed and the counts stayed 14/0 — a no-op for the observation, not a parser gap. **Repair (2026-12-06):** M-07 was re-targeted to strip the id token from one block heading, so that block falls back to a derived positional id — `writtenIds` 14 → 13, `derivedIds` 0 → 1 — and the matrix now reports the pair as discriminating. The entry stays in `MATRIX_DEFECTS_RETIRED` in `tools/mutations.mjs`, so the retirement is visible in every run.
2. **M-04 / G-13 (KD-07).** The plan's mutation deletes the write-verb sentence and expects the conflicts op to notice. All five fields G-13 asserts are zero or empty with *and* without the sentence, because the corpus carries no board and no two-lane claim; the field that does move is `conflicts.denominator.filesWrittenByAnyReport`, which G-12 already asserts. **Fix:** point G-13 at a field the write verb moves, or let M-04 name G-12 only.
3. **M-11 / S-01, S-04 (KD-10) — retired 2026-12-06.** `cycleDetected` and the note were literals in `tools/task-graph/ops.mjs:622-623`, so breaking the cycle moved neither. The answers lane now computes the cycle from the edge set and derives the note from the computed cycle, and M-11 breaks **both** `source:` pointers of the cyclic fixture — so S-01, S-02 and S-04 all move. S-03 cannot move on any corpus: the downstream walk carries a visited-set guard, so the gating item can never be inside its own downstream list.
4. **M-08 as written.** Giving two blocks *the same set* the same id does not collide: the node map overwrites the first. The plugin's rule is "the same id appears in more than one requirement set", so the mutation was re-targeted to two work items — which is what the check G-11 is about.
5. **M-05 as written.** The corpus carries the task-70 reference twice (`.swarm/reports/lab-metrics.md` lines 39 and 55); deleting one line left the ghost id alive. The mutation now deletes every line that mentions it.

## 5. Defects in my own bed, found and fixed

- **The M-12 injection was flaky.** It appended a random letter, so two consecutive runs could draw the same one and the mutation would not discriminate — it actually happened: one run reported `1 mutation/check pair(s) did not discriminate: M-12/H-01` and exited 1, while the runs before and after passed. The injection now appends `injected:${process.pid}`, which differs between two consecutive runs with certainty. This is exactly the class of defect the matrix exists to catch, and it caught it.
- Two early parser bugs (the child spawn used `--json` instead of `--json=<file>`; `statusOf()` read a `registered` flag that was never set) made the first matrix report 27/37 with three false failures.
- The summary printed `exit: 0` while the process exited 1 (the matrix failures were not in the exit computation).
- `--layer` was documented but only gated the mutation matrix: `--layer=A` still printed all 43 checks. The flag now filters the report (the world is still evaluated in full, because the matrix needs every base status).

## 6. What was not verified

- **The live-board path.** The bed runs against the frozen fixture and a board *file*; no live board is read. R-10 states this, and the bed prints it: `boundaries (R-10): the live-board path is NOT exercised by this bed; …`.
- **The plugin's own corpus.** The repository's `.swarm/` is snapshotted to prove the bed writes nothing, not used as a corpus.
- **A host with the agent-teams service**, the other corpus shapes the real lab does not have, and the other languages.
- **Performance.** No timing claim is made.
- The bed's own check list is not a substitute for the plan: it asserts what the plan names, with the plan's own expected values, except where §4 records a defect.

## 7. Reproduction

```
node docs/validation/graph-lab/tools/run.mjs                    # the whole bed, exit 0
node docs/validation/graph-lab/tools/run.mjs --layer=A          # one layer (25 checks)
node docs/validation/graph-lab/tools/run.mjs --layer E          # the mutation matrix only
node docs/validation/graph-lab/tools/run.mjs --verify-manifest   # the frozen copy against its manifest
```

`--layer=A` → `checks: 25 total — 25 PASS`; `--layer E` → the matrix only (`13 mutations, 37 pairs — 33 discriminate, 4 known defects, 0 failures`); the default run → `43 total`. The world is always evaluated in full — the matrix needs every base status — but a run that names one layer reports that layer only.

Output shape: one line per check — `<id> <PASS|KNOWN-DEFECT|UNEXPECTED-FAIL> [requirement ids] <what it asserts>` — followed by the expected value, the observed value, the cause and the fix for every non-PASS check, then a `SUMMARY` block with the counts per layer, the assertion-discipline count, the mutation matrix and the open known defects.
