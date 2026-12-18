# Direction pivot: from recall discipline to graph-task capability

Date: 2026-12-06
Work item: `graph-task-capability`

## Decision

The swarm-workflow change programme pivots from the earlier proposal set (C1–C7: recall-discipline clauses,
`gm_search` exposure, warm-start briefs, write-back) to **learning graph-memory's mechanisms so that swarm-workflow
can treat work as a graph** — better task design (decomposition, dependency, coverage) and better task expansion (a
lane's discovery becomes a node with edges, not prose in a report).

## Options considered

1. **Stay with C1–C7 (recall discipline).** Cheapest, but it only adds *clauses* about recalled material. It does
   not change how the swarm designs tasks or expands them, which is what the user asked for.
2. **Pivot to graph-task capability (chosen).** Adopt graph-memory's *routing* mechanisms (two-layer split,
   extraction contract, relevance-first fusion, structural traversal) applied to the artefacts the swarm already
   owns. The graph is **derived**, not stored: no new source of truth, no host board schema change, no shared
   database.
3. **Port graph-memory wholesale.** Rejected — violates the work item's out-of-scope clause; its node/edge side is
   dead in production (`gm_nodes` 0, `gm_edges` 0); its shared store was swept by an unrelated workload; its
   recall injection is the trust surface the swarm should not import into a lane.
4. **Change the host board schema** so edges are native fields. Highest fidelity, but the plugin is a bundle, not
   the host — it cannot make this change, and the requirement set forbids requiring it.

## Rationale

The user's stated goal is "graph task capability … or better task design and expansion". The evidence gathered
for this work item shows the swarm already owns every artefact a task graph needs — requirement blocks, board
tasks, lane reports, decisions — and nothing connects them: 64 of 128 requirement blocks are attached to nothing,
`blocked_by` is empty on all 8 live tasks, 33 files were rewritten by more than one lane and none of them was in
any lane's write scope, and 97 discovered-work items attach to zero live tasks.

That is a *connection* problem, not a *memory* problem. The graph-memory lesson that transfers is not its
database but its discipline: **navigation metadata is not evidence** (an edge may route but never prove), a node
carries one summary plus an outcome enum plus relations derived only from that summary, and a direct hit always
outranks a graph-only hit.

## Consequences

- The deliverable is a design, not a code change: `.agents/designs/swarm-graph-task-design.md`.
- The shipped policy text stays untouched in this work item; the design states exactly which passages would change
  and at what guard cost.
- Two decisions are carried to the user: the `.agents/` gitignore convention, and whether to adopt the recommended
  option A (derived graph + one plugin tool + one id convention) over option B (shipped-text only).
- The previously open `.agents/` durability question is now *partly* answered inside the design: the graph is
  derived, so the only machine-written artefact is a disposable cache.

## What this supersedes

The C1–C7 proposal set (from the graph-memory orientation) is superseded as the programme direction. Two of its
items survive as parts of this design: the "recall is a lead, not evidence" discipline reappears as R6
(fail-open must be recorded, not merely logged), and the clean-context question reappears as R7(b) (Coordinator
context may carry graph-derived navigation; a lane's brief may not).
