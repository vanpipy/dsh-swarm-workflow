# Review report — graph capability audit (R2, R3, R5)

Lane: reviewer `graph-code-review` (read-only), 2026-12-07, HEAD 7109ff5. Persisted by the coordinator from the lane's final report; the lane wrote no files. Coordinator re-verification of M1/M2 appended at the end.

**Scope & baseline.** `D:\project\dsh-swarm-workflow`, HEAD `7109ff5`, range `4d19102..7109ff5`. Requirements: `.agents/requirements/graph-changes-audit.md` — R2 (:10), R3 (:14), R5 (:22). R1/R4 out of scope. L1–L6 are defined in the **commit message of 7109ff5** (the report file `.agents/reports/graph-utility-audit.md` carries the underlying C1–C6 measurements, not L-labels); each claim was resolved against code at HEAD, not against the report's citations.

**What was checked.** Full reads of `tools/task-graph/{derive,ops,build,cli,index}.mjs`, `client.js`, `test/swarm-graph.test.mjs`, the `set_dependencies` region of `test/swarm-tools.test.mjs`; targeted regions of `index.js` (registration 860–990, projection/module-load 1080–1230, `swarm_task` moves 1480–1524, `swarm_graph` 1525–1683). Three read-only `node` probes against the repo's own `.agents` corpus + cached board, and one independent suite re-run.

**Commands run / results.**
- `git log -1 --format=%B 7109ff5` + range log — L1–L6 definitions recovered. Passed.
- Probe 1 (derive + all five ops over the snapshot board): re-derived coverage counts, conflict/frontier provenance strings, critical path, expansion shape, dangling pointers, missing-endpoint edges, undeclared rule ids, block provenance. Passed.
- Probe 2 (missing-endpoint edge census, `boardTaskActualWrites`, `undeclaredScopeWrites`, plugin degradation via in-memory stub host): passed.
- `node test/swarm-tools.test.mjs` (verified beforehand it performs no file writes): **SUITE CHECKS: 107, ALL CHECKS PASSED** — includes the `set_dependencies` relay/CAS/refusal checks. Passed.
- `node test/run.mjs` not re-run by the lane (coordinator baseline: 10 suites, 705 checks, host-runtime check SKIPPED — relied on as stated known evidence). `test/swarm-graph.test.mjs` not re-run by the lane: it writes a temp fixture, outside the read-only remit; the probes exercised the same module paths directly.

**Corpus drift note (affects every number below).** The working tree carries the coordinator's new untracked `.agents/requirements/graph-changes-audit.md` (5 blocks) and new reports. The census is now **163 blocks / 18 sets / 148 discoveries / 6 work-item dep edges**, vs the audit's 158/17/133/5 at `8331623`. The +5 blocks are exactly the new requirement file; audit-era numbers reproduce modulo that drift.

## Per-requirement verdicts

| Req | Verdict | Evidence |
|---|---|---|
| R2 (graph-changes-audit.md:10) | **met** | Review performed over all named files; every defect below carries file:line and either a probe output or a stated static-only status; contract measured against `.agents/designs/swarm-graph-tool-contract.md` (envelope, `result` key, purity, degradation, `readyMeaning`, 11-key output, resolveRoot 5 parents — all conform; deviations listed as findings). |
| R3 (graph-changes-audit.md:14) | **met** | All six claims resolved against code at HEAD; table below. |
| R5 (graph-changes-audit.md:22) | **met** (with two stated nuances) | `index.js:1501-1522`; `test/swarm-tools.test.mjs:339-362`; suite re-run 107/107. Nuances: (a) the host message is relayed **unchanged inside a contextual prefix** (`swarm_task could not set the dependencies of task <id>: <host message>`, index.js:1519-1520) — not as a bare verbatim error; (b) tests demonstrate the **cycle** refusal and plugin-side validation refusals; duplicate-blocker and missing-blocker **host** refusals travel the identical catch path but are not individually tested, and host-side enforcement is not observable on this machine (host runtime SKIPPED). |

**R5 detail.** Validation refuses a missing/non-string/empty blocker list before any service call (index.js:1504-1505); membership is required for the write (1509-1511); CAS `expectedRevision` is mandatory (1497-1499) and forwarded with `action:'set_dependencies'` and `blockedBy` (1515-1517); the host's refusal message is preserved (1518-1520). The move carries only `{taskId, expectedRevision, action, blockedBy}` — no other board fields are touched, and the graph tool never calls `updateTask` (test/swarm-graph.test.mjs:402-405, 430). No board-corruption path found.

## R3 — L1..L6 verdicts (code evidence at HEAD)

| Claim | Verdict | Evidence |
|---|---|---|
| **L1** coverage headline publishes 8/158, hides 57+93; second unlabelled "covered" notion credits historical tasks | **partially confirmed** | Task-only notion confirmed: `coverageCounts.coveredByTask=8`, per-work-item `covered`/`coverage` are task-only (ops.mjs:242-256, 360-367). **"Hides" refuted**: the split is published — probe: `uncoveredByTaskButEvidencedByReport=58`, `uncoveredByTaskAndReport=97`, denominator 163 (audit-era 57/93/158 + the 5 new blocks). **Historical-task credit refuted**: probe shows `coveredByTaskIds=[]` for both consistency sets; `satisfies` edges are only ever created toward live board tasks (derive.mjs:639-688), never historical ones. The audit itself flagged this reading as inference (graph-utility-audit.md:214-215). |
| **L2** dangling rule only checks `.agents/reports/*`; silent on deleted docs/runtime-note citations | **confirmed** (mechanism; exact census not reproduced) | `findings.danglingPointers` = report pointers + task refs only (derive.mjs:1131-1155). No existence check for `docs/` or other repo paths in `source:` fields; explicit requirement-set paths are admitted unconditionally (derive.mjs:727) so a deleted set would yield an unflagged `depends_on`. Probe: 32 blocks cite 8 deleted `docs/`/`runtime-note.md` files under the lane's token rule (commit claimed 42/11 — different census rule + corpus drift; 42/11 not reproduced exactly). Demonstrated consequence: the dangling report pointer (`req:campaign-2:V2-09 → report:campaign-2-audit`, file absent) is still counted as report evidence — see Material defect M1. |
| **L3** decisions contribute no discoveries; four standing facts reach no answer | **confirmed** | Decision pass creates only `informs` edges, no follow-up scan (derive.mjs:988-1045). Probe: 18 decision nodes; `decision:` hits in result payloads = 0 for coverage/conflicts/critical_path/frontier, 1 incidental quoted-string hit in expansion. No op surfaces decision nodes. |
| **L4** most discoveries are headings/prose; promotion inert | **confirmed** | `FOLLOWUP_RE` matches "not covered"/"recommend"/… on any line >12 chars, headings included (derive.mjs:88-89, 897). Probe: 148 nodes, own classifier `{discovery:89, heading:56, bare-marker:3}` = 40% boilerplate (audit: 44% of 133; drift from new reports). `promoted:0, promotionsByToken:0, promotionsByTextSignal:0, promotionTokensRead:0`. Shape is labelled post-hoc (ops.mjs:176-190, 830-834) but headings still count in the denominator and the unpromoted list. |
| **L5** critical_path/frontier structurally empty without `blocked_by`; fallback is a chain of closed campaigns | **confirmed** | Probe: snapshot 10 tasks, 0 with blockers; `boardDependencyEdges:0, boardChainLength:0`; fallback chain `wi:dsh-capability-gap-fixes → wi:verification-campaign → wi:swarm-plugin-consistency-fixes → wi:swarm-plugin-consistency-audit` (4 nodes / 3 edges). The answer labels this honestly (ops.mjs:531-533, 617-621). Frontier mirrors board statuses; `readyMeaning` states the board's rule (ops.mjs:728). |
| **L6** answer strings still say "live board" for a cache | **confirmed** | Hardcoded: ops.mjs:417 (`'live board write_scopes (see inputs.board.source)'`), :459 (`'live board task text'`), :679 (`source: 'live board'`). Probe: `inputs.board.source` = "board snapshot cache (not a live board): …" while `scopeIntersections[0].source` and `frontier.readyTasks[0].source` say "live board". The fixed wording helper `describeBoard` (ops.mjs:873-882) is used only by critical_path. |

## Defect list (R2)

### Material

**M1 — A dangling evidence pointer counts as report evidence.**
`ops.mjs:244, 263-265, 275, 281-287` and `derive.mjs:1091, 1098-1099` count every `evidenced_by` edge regardless of `props.pointerExists`.
Trigger: a requirement whose `source:` names a `.agents/reports/*.md` that does not exist.
Demonstrated (probe 1): `req:campaign-2:V2-09 → report:campaign-2-audit` has `pointerExists:false, dangling:true`, yet the coverage answer reports `evidencedByReport: true` and excludes it from `uncoveredByTaskAndReport`.
Impact: the instrument tells a coordinator evidence exists when the report was never written or was deleted; the 57/58 "report-evidenced" population is inflated by phantom evidence. This is exactly the decision the coverage answer feeds.
Smallest fix: filter `e.props?.pointerExists !== false` at the three ops sites and in derive's `evidencedReqs`.

**M2 — `R-WRITE-SCOPE` emits edges to file nodes that are never created.**
`derive.mjs:599-606` adds `writes task→file:<scope>` without any `addNode` for the file; `.agents/` paths are also skipped by the report-mention node rule (derive.mjs:850), so nothing else creates them. The schema promises file nodes "derivedFrom board write_scopes" (derive.mjs:248).
Demonstrated (probe 2): 12 edges whose `to` node does not exist, e.g. `e:writes:task:task-1->file:.agents/reports/plugin-orientation-runtime.md`, `e:writes:task:task-9->file:.agents/graph`.
Impact: the emitted graph (and the `corpus-graph.json` cache) is not node-closed; any consumer joining edges to nodes silently drops every board write scope. The five op answers are unaffected (conflicts reads `boardTasks.writeScopes` directly, ops.mjs:397-398), which is why the suite stays green.
Smallest fix: `addNode('file:'+scopePath, 'file', scopePath, …)` inside the scope loop.

### Non-blocking

**N1 — Duplicate degradation checks and a four-clause reason in the plugin answer.** `index.js:1642-1656` pushes `workspace artefacts present` / `board available` failures that `commonChecks` (ops.mjs:943-968) already put in the envelope. Demonstrated (probe 2, stub host, missing root): checks = `[artefacts:false, board:false, artefacts:false, board:false]`; `degradedReason` repeats the same facts four times. Cosmetic; no wrong fact. Fix: merge by check name instead of appending.

**N2 — `undeclaredScopeWrites` fires on the scope-declaration line itself.** `ops.mjs:116, 447`: `BOARD_WRITE_CLAIM_RE` matches "write scope", and unlike derive's write-verb heuristic (derive.mjs:861 with `SCOPE_LABEL_RE`, :93) there is no label-line guard. Demonstrated (probe 2): the sole finding for task-5 has evidence `"Write scope: .agents/reports/graph-memory-double-confirmation.md (the new report), PLUS a p…"` — the declaration line, whose second path (the banner target) is then called an undeclared write. This is the mechanism behind the audit's "weaker than the wording" framing. Fix: skip label lines or require a write verb in the path's own clause.

**N3 — `R-REPORT-OWNS` is used but absent from the rule table.** Emitted at derive.mjs:884, 888; not in `RULES` (derive.mjs:31-56). Probe: `rulesUsedButNotDeclared = ["R-REPORT-OWNS"]`; 24 rules declared while index.mjs:7 and the contract say 23. A reader cannot resolve that provenance id. Fix: add the rule entry (and correct the count).

**N4 — Dead ternary.** derive.mjs:555: `b.id.startsWith('#') ? 'R-REQ-BLOCK' : 'R-REQ-BLOCK'` — both branches identical; the positional-id case is indistinguishable in provenance. Fix: drop the ternary or give positional blocks a distinct marker.

**N5 — Directory re-read per mention in the decision pass.** derive.mjs:1010 calls `listMd(reportDir)` inside the per-line/per-mention loop (O(lines×mentions) readdir+sort), and uses the **unfiltered** list while report nodes exclude `SELF_REPORTS` (derive.mjs:697-698) — an `informs` edge to an excluded self-report only has a target node because a board write scope happens to create it (R-PRODUCES). Also `addEdge` dedup is O(E) per insert (derive.mjs:360), O(E²) overall. Fix: hoist the list into a Set once; use the filtered set; dedup via a Map.

**N6 — Static-only concerns (not demonstrated on this corpus; flagged, not claimed as defects).**
- Chunked-fallback line offsets assume exactly one blank line per separator (derive.mjs:453-459); multiple consecutive blank lines would drift `line` provenance. Probe: 0 requirement blocks open at a blank/missing line today, so unexercised.
- `findings.boardTaskActualWrites` filters scopes POSIX-only and compares exact strings (derive.mjs:1212, 1228), while ops is prefix-aware (ops.mjs:451): Windows-separator or directory-prefix scopes would mis-flag in the cache findings. Current snapshot is POSIX; task-8/9 `outside=[]`.
- `promotionSignal` builds a RegExp from unescaped host task ids (ops.mjs:171); a malformed id could throw or mis-match. Host ids are structured today.
- The self-report exclusion list (derive.mjs:697) predates the new audit reports, so the graph now ingests reports about itself (`graph-utility-audit.md` contributes nodes/edges) — the stated goal "counts not depend on the report's wording" is only partially met.

### Out of scope
R1 (check-count 744 vs 705), R4 (removal dangling references), host-side board service internals, `swarm_worktree`/`swarm_child` paths.

## Contract conformance (measured, not assumed)
Envelope + `result`/`resultKeys` (ops.mjs:893-938; index.js:1545-1587, 11 keys, test:439-443) ✓; unknown op throws (ops.mjs:974-976) ✓; purity — derive only reads, ops imports no fs, no prints (test:246, 360-368; probes) ✓; no baked-in board (build.mjs:44-58 loads the snapshot as data and labels it a cache) ✓; loud degradation for no-teams / no-artefacts / unreadable board, empty board not degraded (index.js:1613-1637; ops.mjs:943-968; tests:460-483) ✓; registry-only gating (index.js:903-908; test:469-471) ✓; `readyMeaning` states the completed-blocker rule, no "or absent" (ops.mjs:728; test:313-322) ✓; authority/relayed disclosed (index.js:1619-1621, 1680-1681; test:431-437) ✓; vocabulary carries the 11 design names (ops.mjs:39-42) ✓; resolveRoot walks cwd + 5 parents (index.mjs:45-61) ✓. `client.js` registers only the `swarm_task` tool view and dock glyph — no graph surface is required there by the contract; nothing defective found.

## What the lane did not cover
- Host-side enforcement of cycle/duplicate/missing-blocker refusals (no host runtime on this machine); R5 rests on the relay code + stub tests.
- `test/swarm-graph.test.mjs`, `gating.test.mjs`, `client-registration.test.mjs` not re-run by the lane (fixture writes / coordinator baseline relied on).
- `longestChain` under a dense cyclic board and `critical_path` with a non-empty board DAG: static reading only; the suite's critical-path check asserts the empty case only (test:333-344).
- The exact L2 census (42 blocks / 11 files) — the lane's token rule yields 32/8; the mechanism is confirmed regardless.
- `index.js` outside the named regions; `.agents/graph/board-snapshot.json` only through `loadBoard` in probes.

## Disposition
**Request changes** — scoped to M1 and M2 only: both are demonstrated, introduced by the shipped graph code, and fixable in a few lines each. Everything else passes; the six audit leaks are substantially confirmed (L1 partially, L2's exact census unreproduced) and are utility findings for the user's fix-or-accept decision, not correctness blockers. R2/R3/R5 themselves are **met**.

---

## Coordinator re-verification (2026-12-07, own probes at HEAD + untracked audit artefacts)

- **M1 confirmed independently.** `deriveGraph({root})` probe: edge `e:evidenced_by:req:campaign-2:V2-09->report:campaign-2-audit` carries `props.pointerExists:false`; `runOp('coverage', g)` lists `V2-09` in `evidencedByReportIds` and `uncoveredByTaskAndReportIds` is empty for that set — phantom evidence counted, exactly as claimed.
- **M2 confirmed independently.** With `.agents/graph/board-snapshot.json` passed as board: 581 nodes / 2332 edges, **13 edges with a missing target node, 12 of them `e:writes:*`** (e.g. `e:writes:task:task-1->file:.agents/reports/plugin-orientation-runtime.md`), matching the lane's 12. Code read at derive.mjs:599-606 confirms `addEdge('writes', …)` with no `addNode` for non-report scopes. Without a board the writes edges do not exist (first probe: 2 missing targets, both evidenced_by) — the defect is board-conditional, as the lane stated.
- Environment note: multi-line `node -e` strings silently produce no output in this Git Bash host; all coordinator probes were run single-line.