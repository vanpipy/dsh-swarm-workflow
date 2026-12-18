# graph-utility-fixes — developer lane report (incremental)

Work item: .agents/requirements/graph-utility-fixes.md (U1, U2, U3 implement in order; U4 verify only).
Lane: developer. Status: COMPLETE (verdicts and evidence below).

## Target set (frozen before first read; budget 30 investigation reads)
1. .agents/decisions/2026-12-06-how-useful-is-the-graph.md:80-200 — U1 conflict + fix intent (L1 :87-94, fixes :176-198).
2. tools/task-graph/derive.mjs — coverage notion, satisfies edges (:639-688), R-SOURCE-POINTER, decision marker regex.
3. tools/task-graph/ops.mjs — coverage/decision answers, envelope, resultKeys, describeBoard wording (U4).
4. tools/task-graph/{index,build,cli}.mjs — wiring, envelope keys, cache.
5. test/swarm-graph.test.mjs — existing checks that pin shapes.
6. .agents/designs/swarm-graph-tool-contract.md — pinned payload shapes / rule counts.
7. grep .agents/decisions for the four standing facts (U3 carriers).
8. GRAPH-CAPABILITY.md — numbers my changes may force re-measuring.

## Progress log
- (start) report created; investigation beginning.
- Investigation complete: 18/30 read/search calls. Targets 1-8 all read; no target-set change needed.

## Investigation findings (verified)
- U1 conflict MEASURED at the current tree (probe `.agents/probe-graph-utility.mjs`, snapshot board via `loadBoard`):
  `coverageCounts = {coveredByTask: 8, uncoveredByTask: 171, uncoveredByTaskAndReport: 106, uncoveredByTaskButEvidencedByReport: 65, denominator: 179}`.
  Both consistency sets (`wi:swarm-plugin-consistency-audit`, `wi:swarm-plugin-consistency-fixes`) have `coveredByTaskIds: []`.
  Every `satisfies` edge targets `task:task-1..task-4` — nodes of type `task` (board tasks), never `histtask:`.
  **Resolution: the code audit is right and the decision file's L1 prose (:87-94, "ids are covered by historical tasks") is not reproducible at this tree.** The arrays' actual notion is "a task on the board this answer read"; no second covered notion is invented. The decision-era numbers (158/8/57/93) have drifted to 179/8/65/106; 8+65+106=179 reconciles.
- U2 pre-fix: `findings.danglingPointers` keys = [reportPointers, taskReferences]; reportPointers count 1; no named-path census.
- U3 pre-fix: 18 decision nodes, 0 with open lines; no `standingDecisions` in any payload. Grep over serialized answers: unpushed=false, restart=false, KD-01=false, KD-06=false, userCall=false, proofBed=false (branchName/graphLab true only via requirement-set names, not decision lines).
- U4 pre-fix: coverage/conflicts/critical_path/frontier answers clean; **expansion carries a hardcoded gap F8 left**: every ghostTasks entry's `derived` string says "the report names a task id the live board does not contain" (ops.mjs:805) — 139 hits for a cache input. U4 authorizes new code for an F8 gap; fix = describeBoard(board) in that string.
- Standing-fact carriers (grep verified): unpushed branch `.agents/decisions/2026-12-06-the-capability-is-establishing-the-task-graph.md:178`; pinned defects KD-01…KD-06 + user's call `.agents/decisions/2026-12-06-the-plugin-is-functionally-complete.md:113-114` and capability record :177; restart `...the-plugin-is-functionally-complete.md:103`; deleted proof bed `...the-plugin-is-functionally-complete.md:93` ("proof bed went with `docs/`") and `.agents/decisions/2026-12-06-docs-tree-removal.md:53` ("proof bed left with the tree").

## Design (smallest coherent change)
- U1 (ops.mjs only): new `coverageHeadline` payload field — three labelled numbers (taskCovered / reportEvidenced [evidenced but not task-covered] / genuinelyUncovered) + notions + denominator + reconciliation; per-work-item `coveredByTaskIdsNotion` / `evidencedByReportIdsNotion` labels built with describeBoard (never hardcodes "live board"). Existing coverageCounts fields untouched.
- U2 (derive.mjs only): widen R-SOURCE-POINTER — scan every requirement source: field for repo-relative named paths (REPO_FILE_RE), resolve against repo root, record missing ones in `findings.danglingPointers.namedPaths` (no new edges — a non-report path is not evidence; F1 exclusion untouched). Rule description widened; rule count unchanged by U2.
- U3 (derive.mjs + ops.mjs): new marker regex DECISION_OPEN_RE (unpushed / user's call / needs a restart / blocked on / proof bed went|left with) applied to decision records; open lines stored on decision node props.openDecisionLines under new rule R-DECISION-OPEN (RULES 25→26; contract doc + index.mjs comment updated). Expansion payload gains `standingDecisions` (all decision nodes, their open lines, informs targets) + denominator counters. FOLLOWUP_RE and the discovered_work bucket stay report-only (L4 redesign is out of scope; decision markers must not inflate the discovery denominator).
- U4: fix the one F8 gap (ops.mjs ghost derived string → describeBoard); regression check greps all five serialized answers for 'live board' outside the negated cache marker.
- Cache rebuild via `node tools/task-graph/build.mjs` (derive output changes: findings key, decision props, rules table). Node/edge counts unchanged (no new nodes/edges).
- GRAPH-CAPABILITY.md: update the resultKeys lists (§4), the rules-count/anchor numbers my edits force; no prose rewrite.

## Red/green method
Regression checks added to test/swarm-graph.test.mjs FIRST (third fixture workspace), run against pre-fix code to record RED, then implement and re-run for GREEN. Probe re-run post-fix for the corpus-level evidence.

## Status: COMPLETE (U1, U2, U3 implemented in order; U4 verified and its one F8 gap fixed)

## Changes (final anchors)
- U1 — tools/task-graph/ops.mjs:384-395 `coverageHeadline` (taskCovered / reportEvidenced / genuinelyUncovered / denominator / notions / reconciliation); ops.mjs:262-265 per-work-item `coveredByTaskIdsNotion` / `evidencedByReportIdsNotion`, both naming the board via `describeBoard(board)` — never a hardcoded "live board".
- U2 — tools/task-graph/derive.mjs:43 R-SOURCE-POINTER description widened; derive.mjs:1010-1032 named-path scan (every repo-relative path in a requirement `source:` field resolved against the repo root; missing ones recorded, no edge made); derive.mjs:1215-1216 `findings.danglingPointers.namedPaths` + `namedPathsNote`.
- U3 — tools/task-graph/derive.mjs:98 `DECISION_OPEN_RE`; derive.mjs:57 rule `R-DECISION-OPEN` (RULES 25→26); derive.mjs:1050-1056 + 1100 `openDecisionLines` on the decision node; ops.mjs:836-844 + 872-873 + 885 expansion `standingDecisions` payload and `denominator.decisionRecords` / `denominator.openDecisionLines`. tools/task-graph/index.mjs:7 comment 25→26.
- U4 — tools/task-graph/ops.mjs:828 ghost-task `derived` string now `describeBoard(board)` (or "the board (no board was read)") — the one gap F8 left.
- Tests — test/swarm-graph.test.mjs:598-800 third fixture workspace + 9 new checks (names below). No existing check weakened or removed.
- Cache — .agents/graph/corpus-graph.json rebuilt via `node tools/task-graph/build.mjs` (never hand-edited): 620 nodes / 2540 edges, 26 rules.
- Docs — .agents/designs/swarm-graph-tool-contract.md:21 (26 rules) + new §6 (U1–U4 payload/finding changes); GRAPH-CAPABILITY.md:106-119 (§4 resultKeys lists gain `coverageHeadline` and `standingDecisions`; resultKeys anchor re-measured to ops.mjs:985) and :332-347 (§10 dated 2026-12-08 re-derivation paragraph).

## RED (pre-fix, `node test/swarm-graph.test.mjs`, verbatim)
```
SUITE CHECKS: 89
6 CHECK(S) FAILED
FAILED: U1: the coverage answer surfaces three labelled numbers reconciling with the denominator (expected {taskCovered 1, reportEvidenced 1, genuinelyUncovered 2, denominator 4} with three notion labels, got undefined)
FAILED: U1: the per-work-item covered array states its notion — board tasks only, never historical (expected coveredByTaskIds ['C1'] with a notion label excluding historical credit, got {"workItem":"wi:utility","requirementFile":".agents/requirements/utility.md","requirements":4,"coveredByTaskIds":["C1"],"uncoveredIds":["C2","C3","C4"],"evidencedByReportIds":["C2"],"covered":1,"uncovered":3,"coverage":"1/4","uncoveredByTaskAndReportIds":["C3","C4"]})
FAILED: U2: deleted docs/ and runtime-note.md paths named in a source: field are flagged dangling (expected docs/host-adaptation.md and runtime-note.md among namedPaths, got [])
FAILED: U3: the expansion answer publishes the standing decision and its open-decision lines (expected one standing decision with the four open phrasings, got [])
FAILED: U3: the four standing facts are reachable in the serialized answer (a standing fact is missing from the serialized expansion answer)
FAILED: U4: no answer string calls the cache-backed board a live board, ghost wording included (expected zero 'live board' hits outside the negated cache marker and a cache-named ghost wording, got 1 hits, ghost derived: "derived: the report names a task id the live board does not contain (rule R-HIST-TASK-REF) — a ghost task")
```
The other 3 new checks (U2 existing-path-not-flagged, U2 x F1 interaction, U3 discovery-bucket guard) passed pre-fix by design — they pin behaviour that must NOT change; the 6 above are the falsifiable behavioural checks, each red before its fix.

## GREEN (post-fix)
- Focused: `node test/swarm-graph.test.mjs` → `SUITE CHECKS: 89` / `ALL CHECKS PASSED`.
- Full suite after code + cache rebuild, and re-run after the doc edits (final), verbatim:
```
ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (10 suites, 729 checks)
```
- Count re-derived a second way: 88+172+107+89+71+61+104+5+22+10 = 729 ✓ (baseline 720 + 9 new checks). Host-runtime arm SKIPPED is the coordinator-verified expected baseline.

## Post-fix probe (`.agents/probe-graph-utility.mjs`, snapshot board via loadBoard) + second method
Probe over the live corpus: headline taskCovered 8 / reportEvidenced 65 / genuinelyUncovered 106, denominator 179, sum reconciles; namedPaths 108 entries / 30 distinct unresolvable paths, 22 under deleted docs/, 16 naming runtime-note.md; standingDecisions 18, 5 decision nodes with open lines; all 8 standing-fact greps over the serialized expansion answer true (004-graph-task-capability, unpushed, KD-01, KD-06, user's call, needs a restart, graph-lab proof bed went with, blocked on carriers); U4: zero 'live board' hits in all five serialized answers after exempting the negated cache marker.
Second method (read the rebuilt cache JSON directly, independent of the probe's derive path): rules 26, namedPathEntries 108, distinct 30, docsHits 22, runtimeNoteHits 16, decisionNodes 18, withOpenLines 5, openLineTotal 19, nodes 620, edges 2540 — every number agrees. Third agreement: ops `coverageHeadline` (8/65/106) equals derive `findings.coverage` (byTask 8, byReport 65, uncoveredNeither 106, total 179) — two independent code paths; 8+65+106=179 hand-summed ✓.
Node/edge delta vs the 2026-12-07 dated reading (613/2511 → 620/2540): my derive edits add no addNode/addEdge call (namedPaths is findings-only, openDecisionLines is props-only), and the pre-fix and post-fix probes report the same denominator 179 and reportPointers count 1 — so the delta is corpus growth between the two build dates (inference from those facts, not a controlled re-run of the pre-fix builder).

## Per-requirement verdicts
- **U1 — met.** graph-utility-fixes.md:7-9. Change: ops.mjs:384-395, 262-265. Proof: checks `U1: the coverage answer surfaces three labelled numbers reconciling with the denominator` (test/swarm-graph.test.mjs:702) and `U1: the per-work-item covered array states its notion — board tasks only, never historical` (:715) — red pre-fix (verbatim above), green post-fix; corpus probe headline 8/65/106=179 agrees with derive findings.coverage. KNOWN CONFLICT resolved by measurement: both consistency sets' `coveredByTaskIds` are `[]` and every `satisfies` edge targets a board `task` node (never `histtask:`), so the decision file's historical-credit prose (.agents/decisions/2026-12-06-how-useful-is-the-graph.md:87-94) is NOT reproducible at this tree; the arrays are labelled with the actual board-task notion via describeBoard, no second covered notion invented, discrepancy recorded here and in GRAPH-CAPABILITY.md §10.
- **U2 — met.** graph-utility-fixes.md:11-13. Change: derive.mjs:43, 1010-1032, 1215-1216. Proof: checks `U2: deleted docs/ and runtime-note.md paths named in a source: field are flagged dangling` (:730, red pre-fix → green), `U2: an existing named path is not flagged` (:737), `U2 x F1: a dangling report pointer is flagged AND excluded from report evidence` (:742 — report:utility-missing flagged in reportPointers AND uncoveredByTaskAndReportIds ['C3','C4']). Mechanism + named deletions verified on the corpus: namedPaths names 22 deleted docs/ paths and 16 runtime-note.md citations (counts are readings, not the requirement).
- **U3 — met.** graph-utility-fixes.md:15-17. Change: derive.mjs:57, 98, 1050-1056, 1100; ops.mjs:836-844, 872-873, 885. Proof: checks `U3: the expansion answer publishes the standing decision and its open-decision lines` (:754, red → green), `U3: the four standing facts are reachable in the serialized answer` (:764, red → green — grep over JSON.stringify of the answer), `U3: decision markers do not inflate the report-only discovery bucket` (:774, discoveredWorkNodes stays 1 despite 4 decision marker lines). Corpus probe: all four standing facts (unpushed branch 004-graph-task-capability, deleted proof bed, host restart, KD-01…KD-06 + user's call) reachable in the serialized expansion payload; 18 standingDecisions published, 5 with open lines.
- **U4 — met (verification + the one authorized gap fix).** graph-utility-fixes.md:19-21. F8's describeBoard work confirmed in place for coverage/conflicts/critical_path/frontier; the gap F8 left was the expansion ghost `derived` string (ops.mjs:828 pre-fix hardcoded "the live board does not contain", 139 hits for a cache input). Fixed under U4's "new code only if F8 left a gap" authorization. Proof: check `U4: no answer string calls the cache-backed board a live board, ghost wording included` (:783, red pre-fix with 1 hit → green), plus probe grep of all five serialized answers: zero unnegated 'live board' hits; ghost wording now names the cache.

## Contract invariants held
derive stays pure (reads only; namedPaths scan uses fs.existsSync, no writes/prints); ops never reads files or prints (describeBoard/boardIsPresent are pure); 11-key envelope unchanged — all new fields inside `result` payloads or derive `findings`/`props`, `resultKeys` auto-publishes them; degradation table untouched; cache rebuilt only through build.mjs.

## Not covered / deliberate limits
- U5, U6 (L4/L5 redesigns): design-only for a later lane — not implemented, per brief.
- GRAPH-CAPABILITY.md line anchors outside the sentences I edited were NOT re-measured: the doc's own convention (lines 8-17, measured 2026-12-06) declares symbol names and rule ids the stable anchor and line numbers drift-tolerant; a full ~110-anchor re-measurement would exceed "only number/shape re-measurement your changes force". The one anchor inside my edited sentence (resultKeys publication) was re-measured to ops.mjs:985.
- derive's historical_task node label "(not on the live board)" left unchanged: it is a graph-layer node label, not an answer string; U4's check scopes answer payloads.
- namedPaths also flags bare filenames (e.g. developer.md) that do not resolve at the repo root — honest per the specified mechanism (resolve against repo root); no basename-search fallback was invented.
- docs/graph-capability/README.md and graph-lab fixture paths are absent from namedPaths because the docs-tree-removal round already updated those live requirement pointers; the mechanism check uses the fixture's deleted paths and the corpus's 22 docs/ + 16 runtime-note.md hits.
- No commit made (not authorized). No plugin (index.js) change needed. Audit artefacts untouched. One scratch probe used: .agents/probe-graph-utility.mjs.
- Investigation budget: ~22/30 read/search calls (18 through the contract/cli reads + 2 GRAPH-CAPABILITY reads + post-compaction anchor/verification greps); no target-set change needed. Verification phase: focused suite, full suite x2, probe, cache second-method check, transcript red-output recovery.