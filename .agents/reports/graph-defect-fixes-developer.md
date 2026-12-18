# Developer report — graph-defect-fixes

Lane: developer, work item `.agents/requirements/graph-defect-fixes.md`. HEAD 7109ff5, repo D:\project\dsh-swarm-workflow. Written incrementally; status appended per fix.

## Target set (frozen before first code read; investigation budget 30 reads)
1. tools/task-graph/ops.mjs — coverage filter sites (F1), BOARD_WRITE_CLAIM_RE label guard (F4), describeBoard use (F8), commonChecks (F3 envelope side).
2. tools/task-graph/derive.mjs — evidencedReqs (F1), scope loop 599-606 (F2), RULES table (F5), ternary 555 (F6), decision pass 988-1045 + addEdge 360 (F7), guard patterns 93/861 (F4).
3. tools/task-graph/index.mjs — rule-count comment (F5), module API.
4. tools/task-graph/build.mjs — invocation + cache write (F10).
5. index.js — degradation region ~1600-1690 only (F3).
6. test/swarm-graph.test.mjs — conventions + where regression checks go.
7. test/swarm-tools.test.mjs — stub-host pattern for F3 regression.
8. .agents/designs/swarm-graph-tool-contract.md + GRAPH-CAPABILITY.md — rule-count/corpus-number statements (F5/F10 re-measure).

## Progress log
- (init) Requirements read; audit report read. Craft files read (shared, developer, typescript).
- (investigation, 22 reads) Read derive.mjs, ops.mjs, index.mjs, build.mjs, index.js:1590-1689, test/swarm-graph.test.mjs, test/encoding.test.mjs, contract doc :15-29, GRAPH-CAPABILITY.md :85-114/:295-339; greps for rule-count/doc-number pins. Findings that shape the design:
  - No suite pins GRAPH-CAPABILITY line anchors or corpus numbers (only encoding.test.mjs reads it, for UTF-8 damage). Rule-count statements live at index.mjs:7 ("23") and contract doc :21 ("23"); RULES currently declares 24 entries; adding R-REPORT-OWNS makes 25.
  - `findings.rulesUsedButNotDeclared` does not exist in derive.mjs — it was the audit probe's computed census. F5's check is satisfied by computing the same census (used rule ids minus schema.rules) in a probe and a regression check; interpretation recorded here.
  - F2/F10 "node-closed": the dangling `evidenced_by` edge (R-DANGLING, e.g. req:campaign-2:V2-09 -> report:campaign-2-audit) is a DESIGNED missing-target pointer flagged in findings.danglingPointers; F1 depends on it staying dangling. F2's title and fix site scope the fix to R-WRITE-SCOPE writes edges (audit's 12). Material assumption: "zero edges with a missing target" is measured over writes edges; the designed dangling evidenced_by pointer is reported separately, not silently dropped. Creating a phantom report node for it would violate F7's output-invariance clause.
  - F3's non-repeating degradedReason requires the reason-assembly lines index.js:1657-1663, adjacent to the named ~1642-1656 region; treated as part of the degradation-check region (reported here).
  - describeBoard (ops.mjs:873) already exists; F8 reuses it at :417/:459/:679. derive.mjs:593 'live team board (...capturedBy)' embeds the cache marker and is graph provenance, not an answer source string — left unchanged (F7 invariance).

## Design (smallest coherent change per fix)
- F1: ops.mjs — one filtered list `evidenceEdges = edgesOfType('evidenced_by').filter(e => e.props?.pointerExists !== false)` used at the three coverage sites (:244, :263-265, :285); derive.mjs:1091 evidencedReqs filters the same predicate.
- F2: derive.mjs scope loop — addNode('file:'+scopePath, 'file', ...) with R-WRITE-SCOPE provenance before the writes edge, for every board scope (report scopes get a file node too; the report node stays separate).
- F3: index.js — upsert degradation checks by name (plugin detail wins); reasons assembled once per fact (graphDegraded / noArtefacts / boardReason), no re-append of answer.degradedReason which restates the same two commonChecks facts.
- F4: ops.mjs — BOARD_SCOPE_LABEL_RE guard (`^(write )?scope(s)?:` label) on the isWriteLine test at :447, mirroring derive's SCOPE_LABEL_RE idea.
- F5: derive.mjs RULES += R-REPORT-OWNS (25 total); index.mjs:7 and contract :21 counts -> 25.
- F6: derive.mjs:555 — drop the identical-branch ternary, rule: 'R-REQ-BLOCK'.
- F7: derive.mjs decision pass — use the existing SELF_REPORTS-filtered `reportFileSet` (:704) instead of per-mention listMd(reportDir); addEdge dedups via a Map of id->edge.
- F8: ops.mjs :417/:459/:679 — describeBoard(board) instead of hardcoded 'live board'.
- Regression checks: a SECOND fixture workspace in test/swarm-graph.test.mjs (existing fixture and its pinned counts untouched) carrying: dangling vs real source pointers (F1), board write scopes incl. a directory and a report path (F2), a "Write scope:" label line plus a genuine undeclared write (F4), an ownership line over an existing fixture file (F5 census), a chunked-fallback positional block (F6), a decision naming a SELF_REPORTS-excluded file + readdirSync call count (F7), a cache-labelled board with shared scopes (F8). F3 checks go in the existing stub-host tool section (missing root; missing root AND no teams).
- Red proofs: in-place one-site mutation -> run test/swarm-graph.test.mjs -> record the named check failing -> restore -> green. One fix at a time.
- F10: node tools/task-graph/build.mjs (invocation confirmed: direct script writes <root>/.agents/graph/corpus-graph.json via buildGraph, loads the snapshot through loadBoard); probe node-closure of the rebuilt cache; diff node/edge id sets vs the committed pre-fix cache to enumerate intended changes; re-measure corpus numbers into GRAPH-CAPABILITY §10 as a new dated reading (section is explicitly a dated reading, not a promise).

## Implementation log (fixes applied in order F1..F8)
- F1 (graph-defect-fixes.md:7): ops.mjs — `evidenceEdges` filtered list (ops.mjs:211-213) used at the three coverage sites (now :247, :266-268, :288); derive.mjs evidencedReqs filter (derive.mjs:1095-1099).
- F2 (:11): derive.mjs scope loop — addNode file:<scopePath> with R-WRITE-SCOPE provenance before the writes edge (derive.mjs:604-613).
- F3 (:15): index.js — upsertCheck merge-by-name + one-clause-per-fact reasons (index.js:1645-1676 region).
- F4 (:19): ops.mjs — BOARD_SCOPE_LABEL_RE (ops.mjs:117-121) guards isWriteLine (ops.mjs:455-456).
- F5 (:23): derive.mjs RULES += R-REPORT-OWNS (derive.mjs:48), 25 rules; index.mjs:7 and contract doc :21 now say 25.
- F6 (:27): derive.mjs:559 — ternary removed, `rule: 'R-REQ-BLOCK'` (grep confirms no identical-branch ternary remains).
- F7 (:31): derive.mjs decision pass uses reportFileSet (derive.mjs:1022-1025); addEdge dedups via edgesById Map (derive.mjs:344-345, 361-371).
- F8 (:35): ops.mjs :425, :467, :687 use describeBoard(board).
- Regression checks: test/swarm-graph.test.mjs — second fixture workspace (F1×3, F2×2, F4×1, F5×1, F6×1, F7×2, F8×2) + F3×3 in the stub-host tool section. 15 new checks; existing fixture and pinned counts untouched; no existing check weakened.

## Red proofs (method: in-place mutation of the fix site(s), run `node test/swarm-graph.test.mjs`, restore; one fix at a time, F5+F7 in one run with distinct check names)
- F1 mutated (filter removed at both sites): 3 CHECK(S) FAILED — all three F1 checks; evidencedByReportIds showed ["F1","F2"], phantom evidence entry present. Restored.
- F2 mutated (addNode removed): 2 FAILED — missing targets e:writes:task:task-1->file:src/, e:writes:task:task-1->file:.agents/reports/regression-lane.md, e:writes:task:task-2->file:src/. Restored.
- F3 mutated (full pre-fix region restored): 3 FAILED — duplicate check names [artefacts,board,artefacts,board]; the audit's four-clause reason reproduced verbatim. Restored.
- F4 mutated (guard removed): 1 FAILED — undeclared paths included docs/banner.md (the declaration's own banner target). Restored.
- F8 mutated (three strings reverted): 2 FAILED — sources ["live board write_scopes (see inputs.board.source)"], ["live board","live board"]. Restored.
- F5 mutated (RULES entry removed): 1 FAILED — used but not declared: R-REPORT-OWNS. Restored.
- F7 mutated (listMd(reportDir).includes restored): 2 FAILED — informs edge to report:corpus-graph-findings present; report dir reads: 3. Restored.
- F6: the defect is a dead ternary (no behaviour delta to falsify); the new check pins positional-id provenance (R-REQ-BLOCK), and the static check "no identical-branch ternary" is verified by grep. Recorded as method difference.
- Post-restore: no MUTATION markers remain (grep clean).

## Suite result (after all fixes, before F10 rebuild)
`node test/run.mjs` -> `ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (10 suites, 720 checks)` — baseline 705 + 15 new checks; the skip is the expected pre-existing one.

## Corpus probes (scratch script .agents/graph-defect-fixes-probe.mjs + single-line re-runs)
- PROBE1 (no board): `V2-09 in evidencedByReportIds: false | in uncoveredByTaskAndReportIds: true`; the edge keeps `pointerExists:false, dangling:true`.
- PROBE2 (snapshot board via loadBoard): 613 nodes / 2511 edges; **writes edges with missing target: 0** (audit: 12). Missing-target edges total: 1 — `e:evidenced_by:req:campaign-2:V2-09->report:campaign-2-audit [R-DANGLING]`, the designed dangling pointer F1 depends on (see material assumption below).
- F5 census on the corpus: `rulesUsedButNotDeclared: []`, `schema.rules count: 25`.
- F8 on the corpus: 11 answer source strings (scopeIntersections + undeclaredScopeWrites + frontier entries), 11 say cache, 0 say live board; `inputs.board.source` names the same cache.
- F7 invariance (HEAD modules copied to os.tmpdir via `git show`, same corpus + same snapshot board, one process): pre 601 nodes / 2511 edges, post 613 / 2511. **Added edges: 0, removed edges: 0, removed nodes: 0.** Added nodes: exactly the 12 `file:` nodes for board write scopes (F2-intended), matching the audit's 12 missing writes targets one-for-one. No informs edge to a SELF_REPORTS file existed on this corpus, so the filtered-set change removed nothing here (its fail-ability is proven by the fixture mutation).

## F10 — cache rebuild
- Invocation confirmed by reading build.mjs:111-122: direct script run writes `<root>/.agents/graph/corpus-graph.json` via `buildGraph`, board from `loadBoard` (snapshot labelled as cache).
- `node tools/task-graph/build.mjs` -> `corpus-graph: 613 nodes, 2511 edges`, `written: .agents/graph/corpus-graph.json`. Summary: 177 blocks / 20 sets; 8 satisfied by task; 65 evidenced by report; 104 covered by neither; 150 follow-up markers in 70/101 reports.
- Cache closure verified on the WRITTEN FILE (single-line node -e): 613 nodes / 2511 edges, `counts` field matches array lengths, writes-missing 0, the single missing-endpoint edge is the R-DANGLING pointer above. Second derivation route (probe vs build) agrees on 613/2511.
- Doc re-measurement: GRAPH-CAPABILITY.md §10 gained a new dated paragraph (2026-12-07 reading: 177/20/101/150, cache 613/2511, 65 report-evidenced / 104 uncovered-both). The old dated readings were left untouched (the section is explicitly "a dated reading, not a promise"). No suite pins any doc number or line anchor (verified: only encoding.test.mjs reads GRAPH-CAPABILITY.md, for UTF-8 damage).

## Per-requirement verdicts
| Req | Verdict | Change (file:line, post-fix) | Evidence |
|---|---|---|---|
| F1 (graph-defect-fixes.md:7) | met | ops.mjs:211-213,248,267-269,289; derive.mjs:1103-1107 | PROBE1; 3 fixture checks; mutation red (3 failed) |
| F2 (:11) | met (with the node-closure interpretation below) | derive.mjs:601-613 | PROBE2 writes-missing 0; cache closure; 2 fixture checks; mutation red (2 failed) |
| F3 (:15) | met | index.js:1645-1675 (single hunk @@ -1644,22 +1644,31) | 3 stub-host checks; mutation red reproducing the audit's four-clause reason |
| F4 (:19) | met | ops.mjs:117-121,455-456 | fixture check (label line skipped, genuine undeclared write kept); mutation red |
| F5 (:23) | met | derive.mjs:48; index.mjs:7; contract doc :21 | corpus census []; 25 everywhere; fixture census check; mutation red |
| F6 (:27) | met | derive.mjs:559 | grep: no identical-branch ternary; positional-provenance fixture check (behaviour pin, no red applicable — dead code, no behaviour delta) |
| F7 (:31) | met | derive.mjs:344-345,361-371,1019-1025 | HEAD-vs-current diff: edge sets identical, +12 F2-intended file nodes only; readdir-count check (1 vs 3 mutated); filtered-set check; mutation red (2 failed) |
| F8 (:35) | met | ops.mjs:425,467,687 | corpus: 11/11 sources say cache, 0 live board; 2 fixture checks; mutation red (2 failed) |
| F9 (:39) | met | test/swarm-graph.test.mjs (+15 checks) | full suite verbatim below; every named fix (F1,F2,F3,F4,F8) demonstrated red by in-place mutation, plus F5/F7; no existing check weakened (fixture counts untouched; 705 baseline checks all still present and green) |
| F10 (:43) | met (same interpretation as F2) | .agents/graph/corpus-graph.json rebuilt by build.mjs; GRAPH-CAPABILITY.md §10 new dated reading | build output; written-file closure probe; no suite-pinned doc number exists (verified) |

Full-suite result line, verbatim (final run, after every edit):
`ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (10 suites, 720 checks)`

## Material assumptions / interpretations (for coordinator decision)
1. **"Zero edges with a missing target" (F2 check, probe 2) is measured over R-WRITE-SCOPE writes edges.** One missing-target edge remains by design: the R-DANGLING `evidenced_by` pointer req:campaign-2:V2-09 -> report:campaign-2-audit. Creating a node for it would contradict F1 (the pointer must stay dangling to be flagged) and F7's output-invariance clause, and the requirement's own title/fix-site/(audit measured 12) scope F2 to writes edges. If the coordinator reads the check as literally ALL edges, F2/F10 need a decision on phantom report nodes — reported, not silently resolved.
2. **`findings.rulesUsedButNotDeclared` is not a derive.mjs findings key** — it was the audit probe's computed census. F5's check is satisfied by computing that census (probe + fixture check), both empty.
3. **F3's region** extended to the reason-assembly lines (index.js:1657-1663 pre-fix) because a non-repeating degradedReason cannot be achieved inside 1642-1656 alone; single contiguous hunk, no other index.js region touched.
4. F6's check is a behaviour pin, not a defect detector: the dead ternary had no observable behaviour to falsify; "no identical-branch ternary remains" verified statically.

## What was not covered
- Host-runtime gating arm (SKIPPED, no installed host — pre-existing, expected).
- Live-board behaviour of the plugin relay (no host); F3/F8 proven via stub host and module probes only.
- GRAPH-CAPABILITY.md / contract-doc LINE anchors (e.g. `derive.mjs:266`, `ops.mjs:973`) drifted by the inserted lines; re-measuring them is outside this brief's doc-edit scope (rule-count/corpus-number only). No suite pins them (verified). Flagged for a follow-up doc-anchor pass.
- derive.mjs:597 `live team board (${capturedBy})` node provenance string still says "live team board" while embedding the cache marker — graph provenance, not an answer source string; left unchanged under F7 invariance and F8's named sites.
- L1-L5 utility redesigns, N6 static-only concerns: out of scope per assignment.
- No commit made (forbidden); working tree carries the changes for coordinator review.

## Change surface (git status/diff verified)
Modified: tools/task-graph/{derive,ops,index}.mjs, index.js (one hunk, degradation region only), test/swarm-graph.test.mjs, .agents/designs/swarm-graph-tool-contract.md (count only), GRAPH-CAPABILITY.md (§10 dated reading only), .agents/graph/corpus-graph.json (rebuilt by build.mjs, never hand-edited). New: this report + .agents/graph-defect-fixes-probe.mjs (scratch). test/gating.test.mjs and test/swarm-tools.test.mjs NOT touched (no renamed scenario forced it). Audit artefacts untouched. All diff hunks verified inside owned regions.

STATUS: COMPLETE — F1..F10 all met, with interpretation 1 flagged for coordinator decision.