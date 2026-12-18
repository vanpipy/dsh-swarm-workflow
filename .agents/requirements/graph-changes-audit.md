# graph-changes-audit — requirement set

Work item: independent audit of the graph capability commits 4d19102..7109ff5 (HEAD) in D:\project\dsh-swarm-workflow.
Coordinator baseline already established: `node test/run.mjs` at HEAD -> SUITES PASSED (10 suites, 705 checks), with "ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine)".

R1: Explain the check-count discrepancy: commit 7109ff5 records 744 checks, this machine runs 705.
    check: identify which checks are environment-conditional (host runtime / platform) and whether 705 vs 744 is fully accounted for by them; cite test file:line for the conditional logic.
    source: commit 7109ff5 message vs coordinator baseline run 2026-12-07.

R2: Correctness review of the graph code shipped in 4d19102..HEAD: tools/task-graph/{derive,ops,build,cli,index}.mjs, index.js graph/tool registration, client.js, test/swarm-graph.test.mjs.
    check: each material defect found carries file:line and a reproducible reasoning or command; contract deviations measured against .agents/designs/swarm-graph-tool-contract.md; no defect claimed without evidence.
    source: the assignment (user request "审计最新的graph变更").

R3: Verify the six leaks L1-L6 claimed in .agents/reports/graph-utility-audit.md against the actual code at HEAD.
    check: each of L1..L6 gets a verdict (confirmed / refuted / partially confirmed) with file:line evidence in tools/task-graph or index.js; a claim that cannot be checked is "not demonstrated".
    source: .agents/reports/graph-utility-audit.md (committed in 7109ff5).

R4: The two removals (816cec6 docs/ tree, 7822207 runtime-note.md) left no dangling reference in shipped surfaces.
    check: grep of README.md, index.js, client.js, hooks/, scripts/, skills/, policy/, host-note.md, templates/ for "runtime-note" and "docs/" references; every hit classified as live-reference (defect) or historical record (acceptable); cite file:line.
    source: commits 816cec6, 7822207, anchor re-measure 8331623.

R5: swarm_task set_dependencies / blocked_by integration (4d19102) surfaces host refusals unchanged and does not corrupt board state.
    check: read the index.js implementation path for set_dependencies; confirm cycle/duplicate/missing-blocker refusals are relayed verbatim; cite file:line; verify test coverage exists in test/swarm-tools.test.mjs.
    source: commit 4d19102 message claims.