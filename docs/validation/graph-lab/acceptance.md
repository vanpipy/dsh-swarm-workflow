# graph-lab — acceptance report

The acceptance decision for the `swarm_graph` capability of the `dsh-swarm-workflow`
bundle. This report is the Lead's, not a lane's: every lane report it cites is evidence,
and the verdicts below were re-checked by the Lead by execution, in the repository and in
a fresh clone.

- **Requirement carrier**: `.swarm/requirements/graph-lab.md` (R-01 … R-10, each a
  `requirement` / `check:` / `source:` block). The repo copy is `requirements.md`.
- **Fixture**: `D:\project\swarm-lab` — a real five-round swarm lab (the `textmetrics`
  Python package), frozen byte for byte into `fixture/`.
- **Plugin under test**: `D:\project\dsh-plugins\dsh-swarm-workflow`, branch
  `004-graph-task-capability` at `c660e3c`. The module under test is
  `tools/task-graph/index.mjs` in that tree.
- **Date**: 2026-12-06.

## 1. Verdict in one line

**The bed works and is honest: 46 checks — 43 `PASS`, 3 `KNOWN-DEFECT`, 0
unexpected failures, 0 skipped — with the expected values derived independently of the
tool under test, and three plugin defects pinned as red on purpose, each with its cause
and its fix.** Two requirements are **not met** (R-03, R-08) and two are **partially
met** (R-04, R-06); the rest are **met** with executed evidence.

**Re-baselined on 2026-12-06, after the fix.** The answers lane fixed seven of the
registered defects (B-01, B-02, B-05, S-01…S-04), and the register moved afterwards, not
before — see §4.1. The order is the bed's own exit contract: a registered defect that
turns green while it is still registered makes the run exit 2 ("a registered known defect
turned green: … update the registry"), so the registry was moved only once the fix was in
the tree.

## 2. Requirement verdicts

| Req | Requirement (short) | Verdict | Evidence |
|---|---|---|---|
| R-01 | The corpus is frozen as a hash-pinned fixture whose provenance is recorded | **met** | `node docs/validation/graph-lab/tools/run.mjs --verify-manifest` → `manifest: 8/8 files match, 0 mismatched`, exit 0. The manifest pins each file's sha256, its HEAD blob's sha256 and whether the two agree; measured against `git cat-file blob HEAD:<path>`, six of the eight files are byte-identical to HEAD and two differ (`.swarm/requirements/textmetrics-lab.md` and `README.md`, both carrying uncommitted Round-10 work). The frozen fixture answers identically to the live corpus for all five ops — every `denominator` and `result` field compares equal. **Verified in a fresh clone** (see §5.1): 43 checks, 33 PASS, 10 KNOWN-DEFECT, exit 0 — after `.gitattributes` was made to mark the fixture `-text`. |
| R-02 | Every assertion is value-exact; no substring of a serialised answer | **met** | the bed's own discipline scan: `assertion discipline (R-02): 9 source file(s) scanned, 0 offender(s)`. |
| R-03 | Every value-exact check has a named failure proof | **not met** | the matrix runs `17 mutations, 40 pairs — 38 discriminate, 2 known defects, 0 failures`, so the checks that carry a pair are proven to be able to fail. But **14 of the 46 checks have no mutation pair at all**, and 8 of those are *passing* checks with no failure proof: `G-02, G-04, G-17, G-19, G-23, G-25, S-05, S-06`. They assert structure (a denominator, an edge count, a note string, an empty array, an envelope key set, the cycle census) that no current mutation touches. The requirement as written is therefore not met. The fix is new mutations, not new assertions. |
| R-04 | The five ops run against three board states, and a present-but-empty board is not a degradation | **met** | the bed runs all three states — no board, `boards/board-empty.json`, `boards/board-populated.json` — and the populated board's expectations were derived by hand and then audited independently. The **plugin** used to fail the quiet path: a present-but-empty board answered `degraded: true` with `{check: "board available", ok: false}` on all five ops, because `tools/task-graph/ops.mjs:833-854` computed `boardPresent = boardTasks.length > 0`. That was **KD-01**; the fix landed on 2026-12-06 and the check is green (§4.1). |
| R-05 | The expected values are derived independently, and disagreements are recorded rather than absorbed | **met** | the corpus oracle (`.swarm/reports/graph-lab-corpus-oracle.md`, committed as `oracle.md`) derived every denominator from the raw artefacts by two independent methods; the design audit (`.swarm/reports/graph-lab-design-audit.md`, committed as `report-design-audit.md`) then re-derived them and found **two numbers wrong in the design** — the write-scope count (4 → 2 distinct scopes) and the chain shape (3 nodes / 2 edges → the plugin's 2 / 1) — plus one unsatisfiable check (the board provenance, which needs a board *file*) and one wrong shape in `expected.json` (`idCollisions` is an array, not a number). All four were corrected in the plan and in `expected.json`; none was absorbed into the expectation. |
| R-06 | The board provenance of every answer is asserted | **partially met** | the bed asserts it (B-07: the answer must name the board file and must not call a file-backed board a live board). The **plugin** does not provide it: `inputs.board` carries `{capturedAt, source, tasks}` with no path, and `critical_path.sourceReason` says "the live board carries 2 blocked_by edge(s) across 4 tasks" for a board read from a file. That is **KD-03** (the reviewer's F2), red in the bed on purpose. |
| R-07 | A synthetic cyclic fixture yields cycle detection and names the cycle | **met** | the four-file fixture in `fixtures/cycle/` produces a real 2-cycle (`wi:alpha` ⇄ `wi:beta`), and the bed measures 6 nodes / 8 edges on it. S-01…S-04 assert the **contract's** behaviour — `cycleDetected: true`, both members named, the gating item not listing itself, the note not claiming "this corpus has none" — and all four were red while `cycleDetected` and the note were literals at `tools/task-graph/ops.mjs:622-623` (**KD-05**, the reviewer's F4). The fix landed on 2026-12-06 and the four checks are green (§4.1); M-11, which now breaks **both** `source:` pointers, turns S-01, S-02 and S-04 red again. The fixture also carries the only coverage counts that discriminate: `uncoveredByTaskAndReport: 0` and `uncoveredByTaskButEvidencedByReport: 2`, where the real corpus has 14 and 14 and cannot tell the two apart. |
| R-08 | The shipped suite passes in a checkout with no `.swarm/` | **not met** | verified by the Lead **by hand**, not only by the bed: `git clone --branch 004-graph-task-capability …` into a temp directory produces a clone with **no** `.swarm/` directory, and `node test/run.mjs` there exits **1** with `1 of 12 SUITE(S) FAILED (843 checks executed)` — the failing check is `the root resolution finds the workspace it runs in (null vs …\lead-fresh-clone)` at `test/swarm-graph.test.mjs:305-308`, while the header at `:16` claims the suite reads no repository corpus. The other 11 suites pass. This is the reviewer's F5, **KD-06**, red in the bed on purpose. |
| R-09 | The bed is deterministic and writes nothing | **met**, with two recorded holes in the mechanism | two consecutive runs: exit 0 / exit 0, stdout byte-identical. The no-write property is asserted against the bed's **own writes** through a write ledger (`tools/lib/write-tracker.js`, patching the shared `node:fs` export object before any write), not against the repository tree's silence — see §5 for why that distinction was forced. The holes: the ledger covers the **synchronous** write API only (`fs.promises`, the stream API and `symlinkSync` are outside it), and it is **per process**, so the parent's number says nothing about a child's writes. |
| R-10 | The record states its boundaries | **met** | §7 below, and the bed prints its own `boundaries (R-10)` line in every run. |
| R-11 | The conventions of a real swarm are exercised by their own corpus | **met** | the second corpus in `fixtures/conventions/` — written ids, a board with dependency edges and `covers:` mentions, a discovery named by a `discovers:` token — is asserted by three new checks: F-01 the covers edges, F-02 the dependency edges, F-03 the promotion (asserted as promoted **and** linked to `task-202`, with the exact route `discovers-token`). Each owns a mutation that turns it red: M-15 takes the `covers:` mentions out, M-16 takes one `blockedBy` edge out, M-17 takes the `discovers:` token out. The frozen corpus and its manifest are untouched — the manifest still reports 8/8. |

Requirement sources: the reviewer's findings F1–F5 (`.swarm/reports/graph-task-capability-reviewer.md`),
the contract `.swarm/designs/swarm-graph-tool-contract.md` §3.3 / §3.4 / §4, and the repo's own
precedent in `docs/validation/craft-lab/acceptance.md` and `docs/validation/mixed-lab/acceptance.md`.

## 3. The layers and the two negative controls

| Layer | What it is | Result |
|---|---|---|
| A — the corpus | the frozen real lab, no board | 25 checks, all `PASS`. Every denominator, every id, every line number, the whole node/edge census, and the envelope. |
| B — the board states | no board, present-but-empty, populated with a `blocked_by` chain and write scopes | 7 checks: 6 `PASS`, 1 `KNOWN-DEFECT` (B-07). |
| C — the cycle fixture | the synthetic two-work-item corpus | 6 checks, all `PASS` — the coverage counts, the census and the cycle behaviour S-01…S-04. |
| D — hermeticity | determinism, the fixture's integrity, the shipped suite in a clean checkout | 5 checks: 3 `PASS`, 2 `KNOWN-DEFECT` (H-04, H-05). |
| F — the conventions corpus | the second corpus in `fixtures/conventions/`: written ids, `covers:` edges, `blockedBy` edges and a promoted discovery | 3 checks, all `PASS` — F-01 the covers edges, F-02 the dependency edges, F-03 the promotion. |

The bed's exit contract is real, and all three branches were proven by running them, not
by reading the code:

| exit | meaning | how it was proven |
|---|---|---|
| 0 | no unexpected failure and every registered known defect still reproduces | the delivery run, and every run since |
| 1 | at least one check failed unexpectedly | G-01's observer sabotaged in a temp copy → `exit: 1 — 1 check(s) failed unexpectedly: G-01` |
| 2 | a registered known defect turned green — the defect is closed and the baseline must be re-established | B-01's observer forced to its expected value → `exit: 2 — a registered known defect turned green: B-01; update the registry` |

## 4. The defect register this bed pins

Three checks are red on purpose. Each carries its cause as a `file:line` and the fix it needs.
The four defects that were re-baselined on 2026-12-06 are in §4.1.

| id | checks | finding | defect | fix |
|---|---|---|---|---|
| KD-03 | B-07 | F2 | the answer does not disclose the board's provenance and calls a file-backed board a live board (`build.mjs:24,30-33`) | carry the board's path into `inputs.board` and out of the wording |
| KD-06 | H-04, H-05 | F5 | the shipped suite needs a repository `.swarm/` while its header says it does not (`test/swarm-graph.test.mjs:305-308` vs `:16`) | resolve the workspace against a temporary fixture workspace |
| KD-07 | M-04 → G-13 | — | the mutation cannot move G-13: the five fields it asserts are zero with and without the write-verb sentence | judge the mutation on G-12 and G-24 |
There is no KD-08: the numbering skips it because no finding needed it. Two matrix-level
defects were **retired** on 2026-12-06, and their entries stay in the bed's own registry
(`MATRIX_DEFECTS_RETIRED` in `docs/validation/graph-lab/tools/mutations.mjs`, printed by every
run) so a reader can see the pairs were repaired rather than forgotten:

| id | pair | the cause registered when it was opened | how it was repaired |
|---|---|---|---|
| KD-09 | M-07 → G-05 | **that cause was false**: `id:` IS part of the requirement format and the reader honours it — the conventions corpus's F-01 reads four written `id:` lines, and the frozen corpus's 14 ids live in the headings, which the reader counts as written ids too. M-07 did insert an `id:` line, but its value repeated the id the block already carried from its heading, so no id value changed and `writtenIds`/`derivedIds` stayed 14/0 — a no-op for the observation, not a parser gap | M-07 was re-targeted: it now strips the id token from one block heading, so that block falls back to a derived positional id — `writtenIds` 14 → 13, `derivedIds` 0 → 1. The matrix reports the pair as **discriminating** |
| KD-10 | M-11 → S-01, S-04 | the plugin hard-coded `cycleDetected = false` and the note (`tools/task-graph/ops.mjs:622-623`), so breaking the cycle moved neither observation | the answers lane computed the cycle from the edge set; M-11 breaks both `source:` pointers of the cyclic fixture, so both observations move |

### 4.1 The re-baseline of 2026-12-06 — the baseline moved after the fix

The answers lane fixed seven of the registered defects. The bed's exit contract is what
enforces the order: a registered defect that turns green while it is still registered makes
the run exit 2 ("a registered known defect turned green: … update the registry"), so the
register was moved **only after the fix was in the tree**, and the record of the move says so.

| id | checks | the rule that was wrong | the fix that landed (file + symbol) | fix landed | re-baselined |
|---|---|---|---|---|---|
| KD-01 | B-01 | board availability was decided by the task count — `tools/task-graph/ops.mjs` computed `boardPresent = boardTasks.length > 0`, so a board that is present but empty answered `degraded: true` | `tools/task-graph/ops.mjs` — `boardPresent` now means `board !== null` | 2026-12-06 | 2026-12-06 (after the fix) |
| KD-02 | B-05 | the longest board chain dropped its leaf — `tools/task-graph/derive.mjs` built `path:[k,...sub.path]` without the leaf, and its memo was not stack-aware | `tools/task-graph/derive.mjs` — the chain walk and its stack-aware memo | 2026-12-06 | 2026-12-06 (after the fix) |
| KD-04 | B-02 | an absent board and a board that is present but empty were indistinguishable — `tools/task-graph/derive.mjs` always produced an object and the envelope builder in `tools/task-graph/ops.mjs` always passed one | `tools/task-graph/derive.mjs` + the envelope builder in `tools/task-graph/ops.mjs` — `inputs.board` is `null` when no board was supplied | 2026-12-06 | 2026-12-06 (after the fix) |
| KD-05 | S-01…S-04 | `cycleDetected` was a literal `false` and the note a constant, the DFS truncated the cycle and the downstream walk had no visited set (`tools/task-graph/ops.mjs:622-623`, `tools/task-graph/derive.mjs:205`, `tools/task-graph/ops.mjs:560-572`) | `tools/task-graph/ops.mjs` — `cycleDetected`, the note and the downstream walk's visited set; `tools/task-graph/derive.mjs` — the chain walk | 2026-12-06 | 2026-12-06 (after the fix) |

The same record is in the bed's own registry (`REBASELINED_DEFECTS` in
`docs/validation/graph-lab/tools/checks.mjs` — every run prints one line per defect with its
cause, its fix and the two dates), in `requirements.md` ("the re-baseline of 2026-12-06") and
in `test-plan.md` §9.1. The three defects that stay registered stay red: **KD-03** (B-07),
**KD-06** (H-04, H-05) and the one matrix-level entry that stays open, **KD-07** (M-04 → G-13);
the second matrix-level entry, **KD-09**, was retired on 2026-12-06 (the table above).

**F1** — the denominator is reproducible only under an unpublished block-parsing rule — is
not a check but a finding, and the fix is published in `oracle.md` §"the parsing rule"
rather than in the plugin: a block opens at an id-bearing heading or id-bearing line, a
heading without an id closes the open block, and every non-field line continues the
current field, which is why the corpus has 14 blocks and 18 `requirement:` lines.

## 5. One defect the bed found in itself

The bed's first version of H-03 read "no file under the repository's `.swarm/` changed
after a run". That is the wrong assertion, and the Lead's own probe proved it on the bed
itself: with a background run in flight, writing one file into the repository's `.swarm/`
produced `H-03 UNEXPECTED-FAIL` and `exit: 1 — 1 check(s) failed unexpectedly: H-03` —
even though the bed had written nothing at all. This repository is the live swarm corpus,
so every lane writes reports and decisions into `.swarm/`; the bed as shipped failed
spuriously in its own home.

H-03 now asserts the property the requirement names — **the bed wrote nothing outside
its own temporary root** — measured by a write ledger over the filesystem API, with the
repository-`.swarm/` diff demoted to an observation that goes to stderr and can no longer
fail the run. The negative control **M-14** makes the bed write one byte outside its temp
root into a harness-owned scratch directory (never into the repository) and the check
turns red: `writesOutsideTempRoot: 1`. The Lead re-verified the probe by hand after the
fix — the run under a concurrent writer exits 0, H-03 reads `PASS`, and stderr reports
`concurrent writer (R-09): 1 file(s) under the repository .swarm/ changed while this run
was in flight`.

### 5.1 The fixture did not survive a clone — and the manifest caught it

The Lead's fresh-clone run of the bed (not of the plugin's own suite) found a second
defect, and this one was in the **bed's** fixture rather than in its assertions:

```
git clone --branch 004-graph-task-capability … $env:TEMP\lead-lab-clone
node docs/validation/graph-lab/tools/run.mjs     →  exit 1
  H-02 UNEXPECTED-FAIL  expected {"matchesManifest":true,…}
                        observed {"matchesManifest":false,…}
  checks: 43 total — 32 PASS, 10 KNOWN-DEFECT, 1 UNEXPECTED-FAIL
```

`core.autocrlf=true` is set on this host, and there was no rule keeping the frozen
fixture out of git's line-ending conversion, so a fresh checkout rewrote the fixture's
LF bytes as CRLF. The sha256 in `fixture-manifest.json` no longer matched the files on
disk, and **the bed's own check was the thing that caught it** — which is the argument
for a hash-pinned fixture rather than for a prose description of one.

The fix is one `.gitattributes` block, marking the frozen corpus, the cycle fixture and
the two machine-readable files `-text` — the same treatment the bundle's own shipped
files already get (`.gitattributes:7-9`). With it, a fresh clone gives:

```
node docs/validation/graph-lab/tools/run.mjs     →  exit 0
  H-02 PASS  the frozen fixture still matches the manifest and the run did not change it
  checks: 43 total — 33 PASS, 10 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
```

The lesson recorded for the next bed: **a fixture that is checked in is not frozen until
it survives a checkout on someone else's machine**, and the only check that proves it is
one that hashes the bytes in a clone.

## 6. What was fixed in the design by the audit, and what was not

The design audit judged 36 claims — 31 `MATCH`, 3 `PARTIAL`, 2 `DISCREPANCY` — and every
discrepancy was corrected rather than absorbed:

| the audit found | the correction |
|---|---|
| B-06 expected 4 declared write scopes; the plugin reports 2 | the plan now says two *distinct* scopes (`src/` claimed three times, `docs/` once) and three intersecting pairs |
| B-05 expected a 3-node / 2-edge chain; the plugin reports 2 / 1 | the plan now states the contract's 3 / 2 and registers the leaf-drop as KD-02, so the bug is measured rather than enshrined |
| B-07 was unsatisfiable — no board file existed | the populated board is now a file in `boards/`, and the check can go green when the plugin discloses it |
| `expected.json` stored `idCollisions` as a number and `discoveryShapeCounts` at the wrong path | both corrected to the plugin's real shapes, and the five `resultKeys` sets were written in so G-25 has an oracle |

Three mutations in the original matrix did not hold as written (M-04, M-07, M-11). They
were corrected and registered (KD-07, KD-09, KD-10) rather than quietly dropped — and the
matrix says so on every run. Two of the three were **retired** on 2026-12-06 once their
mutations were re-targeted and the pairs began to discriminate: KD-10 with M-11's re-scoping
and KD-09 with M-07's re-targeting — whose registered cause was false and is corrected in the
table in §4. Only KD-07 is still open.

## 7. What this bed does not verify

1. **The live board.** Every board here is a file. The board-service path (`swarm_task`,
   the agent-teams service) is not exercised; a bed on this host has no team member and no
   live board, so the answers the plugin gives for a live board are unmeasured.
2. **The plugin's own corpus.** The bed runs against `D:\project\swarm-lab`. The plugin
   repository has its own `.swarm/` with 138 requirement blocks; that corpus is a second
   fixture, not this one, and its denominators are not checked here. (F1 says the 138 is
   not reproducible under any published rule — see `oracle.md`.)
3. **Corpus shapes the real lab does not have.** One work item, 14 unique ids, no derived
   ids, one file node, no dangling pointer, no bare discovery marker, no plain-id mode. The
   oracle listed 21 such behaviours; the bed covers the two the cycle fixture needs and
   records the rest as open.
4. **Eight passing checks have no failure proof** (R-03): `G-02, G-04, G-17, G-19, G-23,
   G-25, S-05, S-06`. They pass, but nothing in the bed proves they *can* fail. Fourteen
   checks carry no mutation pair at all — those eight, the three re-baselined ones (B-01,
   B-02, S-03) and the three still registered (B-07, H-04, H-05) — and the bed prints the
   whole list on every run ("failure-proof coverage (R-03): 32 of 46 checks carry a mutation
   pair").
5. **S-03 cannot fail on any corpus.** It asserts that the gating item does not list itself
   as its own downstream, and the plugin's downstream walk carries a visited-set guard
   (`tools/task-graph/ops.mjs:560-572`), so the observation is `false` whatever the corpus:
   with a cycle the gating item is `wi:beta` and its downstream is empty, without one there
   is no gating item at all. M-11 therefore no longer claims it — the pair would not have
   discriminated, and a pair that cannot discriminate is a bed failure. S-03 is reported
   instead of hidden.
6. **The write ledger's holes** (R-09): the synchronous write API only, per process, and the
   `--json` output path is excluded by name, so a caller who points it into the repository
   gets an uncounted write there.
7. **The other languages.** The cross-language contract belongs to `mixed-lab`.
8. **Performance.** The bed measures correctness, not speed.
9. **The plugin is not fixed by this work item.** The bed measures three defects and names
   each fix; it applies none of them. It also stays green only while they are still red, so
   a fix that lands without re-baselining shows up as exit 2.

## 8. Reproduction

```powershell
node docs/validation/graph-lab/tools/run.mjs              # the whole bed
node docs/validation/graph-lab/tools/run.mjs --layer A    # one layer
node docs/validation/graph-lab/tools/run.mjs --layer E    # the mutation matrix
node docs/validation/graph-lab/tools/run.mjs --verify-manifest
node test/run.mjs                                         # the shipped suite

# and the check that only a clone can make:
git clone --branch 004-graph-task-capability <repo> $env:TEMP\clone
cd $env:TEMP\clone; node docs/validation/graph-lab/tools/run.mjs   # exit 0
```

Expected: `checks: 46 total — 43 PASS, 3 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP`,
`mutation matrix (R-03): 17 mutations, 40 pairs — 38 discriminate, 2 known defects, 0 failures`,
`failure-proof coverage (R-03): 32 of 46 checks carry a mutation pair`,
`exit: 0 — every check passed or reproduced a registered known defect`.

## 9. The acceptance decision

**Accepted as a test bed.** The design answers the question it was asked — how do we test
the `swarm_graph` capability — with an executable bed whose expected values were derived
independently of the tool under test, whose checks are value-exact, and whose failures
are proven by mutations. The bed does not hide the plugin's defects: it pins three of them,
red on purpose, each with a cause and a fix.

**Re-baselined on 2026-12-06, after the fix.** Seven of the defects this record originally
pinned were fixed by the answers lane; the register moved afterwards, and the record of the
move is in §4.1, in `requirements.md`, in `test-plan.md` §9.1 and in the bed's own registry.

**Not accepted as a repair.** R-03 (eight passing checks without a failure proof, and S-03,
which no corpus can falsify) and R-08 (the shipped suite fails in a checkout with no
`.swarm/`) are not met — they are the plugin's, or the plan's, to close, not this
bed's to paper over.

The next decision that belongs to the human: whether to fix the six pinned defects in
`tools/task-graph/` and `test/swarm-graph.test.mjs`, and whether to **push** the branch
`004-graph-task-capability` — it is still unpushed. The lab itself is committed locally:
`26dbc8f` (the bed) and `d013ec9` (the fixture's `-text` rule), both on top of `c660e3c`.
