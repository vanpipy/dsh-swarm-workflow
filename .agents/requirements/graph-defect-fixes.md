# graph-defect-fixes — requirement set

Work item: fix the defects demonstrated by the graph-changes-audit, in order F1..F8, then F9/F10.
Target repo: D:\project\dsh-swarm-workflow, HEAD 7109ff5. Evidence carrier: .agents/reports/graph-changes-audit-code.md (lane report + coordinator re-verification).
Out of scope: L1-L5 utility redesigns (user decision pending), N6 static-only concerns, any unrelated refactoring, git commit/push.

F1: A dangling evidence pointer must not count as report evidence (audit M1).
    check: with the repo corpus, req:campaign-2:V2-09 (pointerExists:false) is absent from coverage's evidencedByReportIds and present in uncoveredByTaskAndReportIds; a regression test exists that fails without the fix. Filter sites: ops.mjs:244,263-265,275,281-287 and derive.mjs:1091,1098-1099 (evidencedReqs).
    source: .agents/reports/graph-changes-audit-code.md:43

F2: Every R-WRITE-SCOPE writes edge must target an existing file node (audit M2).
    check: deriveGraph with .agents/graph/board-snapshot.json yields zero WRITES edges whose `to` node is absent (audit measured 12); a regression test exists that fails without the fix. Fix site: derive.mjs:599-606 scope loop. Coordinator resolution 2026-12-07: the dangling evidenced_by edge (req:campaign-2:V2-09) stays missing-target by design — F1 requires the flag, and a phantom report node would hide the dangling state.
    source: .agents/reports/graph-changes-audit-code.md:50

F3: Plugin degradation checks merge by check name instead of appending duplicates (audit N1).
    check: stub-host probe with missing root yields each check name once in degradationChecks and a non-repeating degradedReason; regression test.
    source: .agents/reports/graph-changes-audit-code.md:58

F4: undeclaredScopeWrites must not fire on the scope-declaration label line itself (audit N2).
    check: the task-5 "Write scope: …" declaration line no longer produces a finding against its own banner target; regression test. Sites: ops.mjs:116,447; guard pattern exists at derive.mjs:861/93.
    source: .agents/reports/graph-changes-audit-code.md:60

F5: R-REPORT-OWNS is declared in the RULES table and every rule count agrees (audit N3).
    check: findings.rulesUsedButNotDeclared is empty; derive.mjs RULES, index.mjs:7 comment and .agents/designs/swarm-graph-tool-contract.md state the same count.
    source: .agents/reports/graph-changes-audit-code.md:62

F6: The dead ternary at derive.mjs:555 is removed or the positional-id case gets a distinct provenance marker (audit N4).
    check: no identical-branch ternary remains; provenance behaviour covered by an existing or new check.
    source: .agents/reports/graph-changes-audit-code.md:64

F7: Decision pass reads the report directory once, uses the SELF_REPORTS-filtered set, and addEdge dedups via a Map (audit N5).
    check: listMd(reportDir) is called once per derivation, not per mention; informs edges never target an excluded self-report unless a node legitimately exists; graph output (nodes/edges sets) unchanged versus pre-fix derivation on the same corpus except where F1/F2/F4 intend change; suite green.
    source: .agents/reports/graph-changes-audit-code.md:66

F8: No answer string hardcodes 'live board' when the input is a cache (audit L6).
    check: ops.mjs:417,459,679 use the describeBoard helper (ops.mjs:873-882) or equivalent; with the snapshot board, scopeIntersections/frontier source strings say cache, matching inputs.board.source; regression test.
    source: .agents/reports/graph-changes-audit-code.md:37

F9: The full suite passes and every behavioural fix (F1,F2,F3,F4,F8) has a check that can fail.
    check: node test/run.mjs -> SUITES PASSED with no new skipped arms; each named regression test demonstrably red without its fix (mutation or stash-free reasoning recorded).
    source: repo convention (commit c660e3c: mutations turn checks red) + the assignment.

F10: The committed graph cache is rebuilt and self-consistent after the derive changes.
    check: node tools/task-graph/build.mjs (confirm its actual invocation first) regenerates .agents/graph/corpus-graph.json; the cache is node-closed; any shipped doc number the suite pins is re-measured, not hand-edited to drift.
    source: .agents/graph/corpus-graph.json is committed (60d0fe8) and derives from the rules F1/F2/F5/F7 change.