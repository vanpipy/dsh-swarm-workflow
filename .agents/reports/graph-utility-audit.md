# Independent audit — how useful is the `swarm_graph` capability?

- **Requirement:** the utility assessment of the plugin's flagship capability (no board task; the durable copy of the premise is `.agents/requirements/task-graph-establishment.md`)
- **Subject:** `D:\project\dsh-plugins\dsh-swarm-workflow`, branch `004-graph-task-capability`, commit `8331623`
- **Role:** Verifier (independent reader; the Lead's measurements were treated as claims and re-derived)
- **Date:** 2026-12-06
- **Companion record:** `.agents/decisions/2026-12-06-how-useful-is-the-graph.md`

---

## 0. Verdict summary

| Operation | Verdict | The one-line reason |
|---|---|---|
| `coverage` | **true, misleading headline** | The block census is exactly reproducible (158 blocks / 17 sets, independently counted), and every id carries `file:line`; but the headline publishes only the strictest population (8 task-covered) while the answer also computes 57 report-evidenced and 93 neither, and its per-work-item arrays credit ghost tasks the headline ignores. |
| `conflicts` | **true, two findings weaker than the wording** | The one scope intersection is real and correctly labelled (a directory-prefix overlap, task-8 ∩ task-9); the "undeclared write" was declared in the task's own text (a banner-only edit); the four "two-lane claims" are historical report-level self-reports, and the board's scopes name none of those four files, so they are not concurrency evidence. |
| `critical_path` | **true, correctly labelled, not the board's** | The board has no dependency structure (0 `blocked_by` across 10 tasks) and the answer says so; the requirement-file fallback chain (5 edges, 4 nodes) is real — all five edge anchors and their target artefacts verify — but it is a chain of closed campaigns. |
| `frontier` | **true** | Ready / completed / blocked match the snapshot's statuses exactly and the empty `blockedBy` is real. |
| `expansion` | **true, weak** | The promotion path is completely inert (0 tokens read, 0 promotions, 0 live tasks carry a `discovers:` token); an independent 12-node sample classified 2 as real open items, 2 as genuine-but-since-handled, 8 as headings or prose (≈70% noise; the tool's own signal says 44% boilerplate). |

**Overall:** the tool is honest about almost everything it reports — denominators, definitions, provenance, degradation, and a loud failure on an empty workspace. It is not yet a planner: three of its five answers are dominated by this repository's history rather than by its current work, and **all four of the project's standing open facts are invisible in the answers** (the branch that was never pushed, the deleted proof bed, the host that needs a restart, the pinned defects KD-01…KD-06), each of which is written down in a decision record the graph parses into a node and then never shows.

---

## 1. What was run

Every operation through the shipped CLI over this repository
(`node tools/task-graph/cli.mjs <op>`), board = `.agents/graph/board-snapshot.json`
(10 tasks, 68 ghost ids), plus the served `swarm_graph` tool (live board, 16 tasks).
Probes lived under `%TEMP%\cg`; no repository file was written by the verifier,
no test suite was run, and no git write was made.

---

## 2. C1 — Coverage: the census reproduces, the headline does not

An independent count of requirement blocks over the 17 requirement files:
a block opens at (a) a heading carrying an id token, (b) a line `id: <token>`, or
(c) a plain paragraph line that **starts** with an id token. Rules (a)+(b) give
143; rule (c) adds 15 (`dsh-capability-gap.md` carries none of its blocks as
headings — `C-01`…`C-08` at lines 35, 43, 53, 63, 69, 76, 83, 87 and `AC-1`…`AC-7`
at lines 104–112) for a total of **158** — exact agreement with the tool
(`requirementBlocks: 158`, `requirementSets: 17`). Per file, 16 of 17 sets match
the tool's per-work-item counts exactly.

The three populations (`coverageCounts`, denominator 158):

- **8** covered by a live board task — all from one set, `plugin-orientation.md`
  (`R1`, `R2`, `R3`, `R4`, `R5`, `R6`, `R7`, `R9` → tasks 1–4);
- **57** not task-covered but evidenced by a report;
- **93** neither task-covered nor report-evidenced.

So "150 uncovered" is `57 + 93`, and the headline publishes the 8 alone.

**A second notion of "covered" lives inside the same answer.** The per-work-item
`coveredByTaskIds` arrays for `swarm-plugin-consistency-audit.md` and
`swarm-plugin-consistency-fixes.md` are non-empty although those sets have no
live board task; those ids are covered by *historical* tasks, which the 8 does
not count. Two populations, one answer, no label saying which is which.

Also: `writtenIds: 158`, `derivedIds: 0` (every requirement id is written, none
is positional); 7 ambiguous ids (`R1`, `R2`, `R3` in five work items each) over
28 occurrences.

## 3. C2 — Conflicts: one real overlap, two findings weaker than the wording

- **Scope intersection (1), real.** `task-8` scopes
  `[.agents/graph/corpus-graph.json, .agents/reports/corpus-graph-findings.md]`;
  `task-9` scopes `[.agents/graph, .agents/reports/graph-ops-prototype.md]` —
  `.agents/graph` is a directory prefix of the other path. Real overlap, correctly
  labelled `kinds: ["prefix"]`.
- **Undeclared scope write (1), weaker.** `task-5` wrote
  `.agents/reports/graph-memory-swarm-integration.md` outside its declared
  scopes — but its task text says: *"Write scope: `.agents/reports/graph-memory-double-confirmation.md`
  (the new report), PLUS a pointer banner in the first 8 lines of
  `.agents/reports/graph-memory-swarm-integration.md` — the banner only."* The
  mechanism is real (no scope covers it); the framing "undeclared" is
  technically true and practically misleading.
- **Two-lane file claims (4), weaker.** All eight cited lines verify verbatim
  (`test/gating.test.mjs` ← `adjust-skill-sync.md:7` + `adjust-syncfail.md:98`;
  `swarm-prompt.md` ← `dsh-policy-adaptation-briefing-lane.md:4` +
  `fix-briefing-and-runtime-note.md:7`; `skills/swarm-engineering/swarm-engineering.md`
  ← `dsh-policy-adaptation-skill-lane.md:4` + `fix-skill-headings.md:7`;
  `tools/task-graph/derive.mjs` ← `task-graph-establishment-T3.md:7` +
  `task-graph-establishment-T5-answers.md:5`). But these are **report-level
  self-reports**: the board's write scopes name none of the four files, and the
  reports cannot say whether the two lanes overlapped *in time*.
- **`multiWriterFiles: 30`** is cumulative across campaigns and the tool labels
  it an upper bound ("the write verb is a heuristic").

**A provenance wording defect.** Per-result strings still call the cached
snapshot a live board — `conflicts.scopeIntersections[0].source` =
`"live board write_scopes (see inputs.board.source)"`, `frontier.source` =
`"live board"` — while `inputs.board.source` says
`"board snapshot cache (not a live board)"`. The KD-03 wording was fixed in the
loader, not in the answers.

## 4. C3 — Critical path: real chain, correctly labelled, wrong direction if read naively

The board carries `blockedBy: []` on all 10 tasks → `boardDependencyEdges: 0`,
`boardChainLength: 0`; the answer says so. The fallback (rule R-WORKITEM-DEP:
work item B's requirement set cites, in its `source:` field, an artefact
belonging to work item A) yields 5 edges and a longest chain of 4 nodes / 3
edges: `wi:dsh-capability-gap-fixes` → `wi:verification-campaign` →
`wi:swarm-plugin-consistency-fixes` → `wi:swarm-plugin-consistency-audit`.
All five anchors and their target artefacts verify:

- `dsh-capability-gap-fixes.md:15` (CF-01) → `.agents/reports/dsh-capability-gap.md`,
  whose header line 3 says `Work item: dsh-capability-gap`;
- `dsh-capability-gap-fixes.md:109` (CF-06) → `.agents/requirements/verification-campaign.md:123`;
- `graph-task-stage1.md:60` (I5) → `.agents/reports/graph-ops-prototype.md:3`;
- `swarm-plugin-consistency-fixes.md:20` (F-01) → `.agents/reports/audit-summary.md:3`;
- `verification-campaign.md:22` (V-01) → `.agents/requirements/swarm-plugin-consistency-fixes.md`.

`cycleDetected: false`; the gating item is `wi:swarm-plugin-consistency-audit`
(15 requirement blocks, 6 lane reports, 3 downstream work items).

**Direction trap.** Under `depends_on` semantics the deepest item is the *gate* —
"gating item" does not mean "first thing to do".

## 5. C4 — Expansion: the promotion path is inert, and most nodes are boilerplate

Sample = every 12th element of `unpromotedDiscoveredWork` (133 entries) → 12
elements; the first 10 classified, 2 as a bonus:

| # | node | line | class |
|---|---|---|---|
| 1 | `discovered:adjust-craft.md:477` | `## Not covered` | (c) heading noise |
| 2 | `discovered:audit-craft-layer.md:190` | `## Not covered / out of scope` | (c) heading noise |
| 3 | `discovered:campaign-2-round-f-core-behavior.md:270` | two non-blocking findings, both later dispositioned in `campaign-2-findings-dispositions.md:75-76` | (b) genuine, since handled |
| 4 | `discovered:gap-b-model-tools-and-services.md:342` | `## 7. Checks that could not fail…` | (c) heading noise |
| 5 | `discovered:graph-design-anchor-audit.md:312` | `## 5. Anchors NOT covered…` | (c) heading noise |
| 6 | `discovered:graph-task-capability-reviewer.md:171` | `## 7. Not covered / unverified` | (c) heading noise |
| 7 | `discovered:orientation-validation.md:184` | `swarm_worktree` stays disabled; follow-up at `:36-38` "kept as the follow-up" — deliberate, user-accepted boundary | (a) real open item, blocked on an external release |
| 8 | `discovered:round-10-testbed.md:193` | `Not covered` (see §5) — eight un-run checks, incl. the canonical comparison at `:205` and board movement at `:210` | (a) real open item (later closure unverified) |
| 9 | `discovered:round-5-briefing.md:159` | `## 5. Not covered` | (c) heading noise |
| 10 | `discovered:task-design-surfaces.md:384` | "Named explicitly, with the reason each was not covered:" | (c) prose, names nothing |
| 11 | `discovered:task-graph-establishment-T3.md:116` | `## 6. Not covered (and why)` | (c) heading |
| 12 | `discovered:task-graph-establishment-T5-bed.md:285` | "The open items are §4's six." | (b) pointer to six real open items; two later handled in `task-graph-establishment-T5-bed-followup.md:1,148` |

Tally on 10: **2 real / 1 since-handled / 7 noise**; on all 12: **2 / 2 / 8** —
real precision ≈17–20%, noise ≈67–70%. The sample is biased upward (every-12th
over a report-ordered list over-samples each report's trailing "Not covered"
heading), and the tool's own classifier agrees (`discoveryShape.counts =
{discovery: 74, heading: 56, bare-marker: 3}` = 44% boilerplate by its own
signal) — but even its "discovery" signal overstates: items 3 and 12 were
`signal: discovery` and neither is a live open item.

`promoted: 0`, `promotionsByToken: 0`, `promotionsByTextSignal: 0`,
`promotionTokensRead: 0` — no live board task carries a `discovers:` token, so
today "expansion" is "133 unpromoted lines", most of them headings.

## 6. C5 — Provenance: 5 of 5 ids resolve to exactly the cited line

| id | cited provenance | verdict |
|---|---|---|
| `req:plugin-orientation:R1` | `.agents/requirements/plugin-orientation.md:10` `## R1 — What the plugin is and how it loads` | MATCH |
| `req:campaign-2:V2-01` | `.agents/requirements/campaign-2.md:30` `## V2-01 Supply-chain identity (round A)` | MATCH |
| `req:dsh-capability-gap:C-01` | `.agents/requirements/dsh-capability-gap.md:35` `C-01 — The host's plugin-facing registration surface…` | MATCH |
| `conflicts.twoLaneFileClaims[0].evidence` | `.agents/reports/adjust-skill-sync.md:7` + `adjust-syncfail.md:98` | MATCH |
| `expansion.unpromotedDiscoveredWork[0]` | `.agents/reports/adjust-craft.md:477` `## Not covered` | MATCH |

Zero mismatches. Plus the critical-path edge anchors and the frontier's
`task-1.coversRequirementIds = [R1,R2,R5,R6]` verified against the snapshot.

## 7. C6 — Blind spots: the four standing facts are invisible

| Fact | Where it is written | In the five answers |
|---|---|---|
| Branch `004-graph-task-capability` was never pushed | `.agents/decisions/2026-12-06-the-capability-is-establishing-the-task-graph.md:178`; `…-the-plugin-is-functionally-complete.md:118` | **Invisible.** `/not pushed|unpushed/` → 0 hits in all five answers; the branch name appears once, incidentally, inside `expansion.ghostTasks[127].evidence` as a quoted constraint sentence. 0 nodes, 0 edges carry the fact. |
| The proof bed under `docs/validation/graph-lab` was deleted with the `docs/` tree | `.agents/decisions/2026-12-06-docs-tree-removal.md:34,71-76`; `docs/` does not exist on disk | **Invisible as the deletion.** `/deleted|removed|docs tree/` → 0 hits. What *is* visible is the same name as a work item: `wi:graph-lab` with 10 requirements and 0 covered — a coordinator sees an orphaned requirement set and never learns its deliverable was deleted. |
| The running host still serves pre-removal plugin code until it restarts | `.agents/decisions/2026-12-06-the-plugin-is-functionally-complete.md:22,103`; `…-local-install-as-link-for-restart-test.md:51` | **Invisible.** `/restart/` → 0 hits. The graph does hold a node for that decision (rule R-DECISION-NODE) but no answer payload surfaces decision nodes at all. |
| KD-01…KD-06 remain open; the timing is the user's call | `.agents/decisions/2026-12-06-graph-lab-design.md:58-62`; `…-the-plugin-is-functionally-complete.md:114` | **Partly visible as strings, invisible as a fact.** `expansion.ghostTasks[130..132].evidence` quotes a KD-02 table row; `/user('s)? (call|decision|decides)|timing/` → 0 hits; 0 nodes for KD-01…KD-06. |

**Utility boundary in one line:** the graph reads the `.agents/` artefacts, and
the artefacts record these four facts in decision files — but a decision node
carries only a file-level identity and is never surfaced in any of the five
answers, so a coordinator gets the work-item bookkeeping and none of the
project's standing decisions.

---

## 8. What a coordinator can rely on, and what must still be done by hand

**Reliable:** the requirement-block census (158 across 17 sets, independently
reproduced); the per-set coverage split with its denominators; the one genuine
scope intersection in the board; the requirement-file dependency chain (each
anchor and each target verified); the frontier's ready/completed split; and
provenance — 5 of 5 ids resolved to exactly the cited line.

**Not reliable as stated:** "uncovered" without the 57/93 split; the expansion
headline of 133 "discovered work" (≈70% headings/prose in an independent sample;
the promotion path inert at 0/0); the four two-lane claims as concurrency
evidence; and the answers' "live board" wording (the board is a cache).

**Must still be done by hand:** decide which uncovered requirements matter (57
already have report evidence the tool will not treat as coverage); read the
"Not covered" sections to turn them into tasks; read the decision files (four
open decisions live there); check git for the real branch state; and re-run
against a live board — every board-derived number above came from a cache
snapshot with 0 `blocked_by` edges.

---

## 9. What was not checked

- `node test/run.mjs` was not run by the verifier (read-only remit); the
  Lead's own run after this round: **ALL SUITES PASSED (10 suites, 744 checks)**,
  exit 0, the only working-tree change being the two new records.
- `ops.mjs` internals were not read — all findings come from CLI output plus
  the artefacts.
- The live board was never consulted; every "board" fact here is about
  `.agents/graph/board-snapshot.json`.
- The two consistency work items' per-file `coveredByTaskIds` arrays were
  truncated in the capture, so the 8-vs-historical-task reading is inference.
- The disposition verdict wording at `campaign-2-findings-dispositions.md:75-76`
  was truncated (mechanism verified, verdict not quoted).
- Only 12 of 133 discovered nodes were classified; the 30 `multiWriterFiles`
  were not individually verified; conflict concurrency was not checked against
  git history; the `graph-lab` bed under `docs/validation` no longer exists on
  disk and was not re-run; the frontier's `coversRequirementIds` were
  spot-checked (task-1) rather than for all 10 tasks.
