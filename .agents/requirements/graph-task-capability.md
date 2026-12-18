# Requirement set — swarm-workflow graph task capability

Work item: `graph-task-capability`
Direction (user, 2026-12-06): learn from graph-memory so that swarm-workflow can treat work as a **graph** —
better task design (decomposition, dependency, coverage) and better task expansion (a lane that discovers work
produces a node with edges, not prose in a report).

This file is the durable copy of the requirement set. The board tasks carry the same requirements; where they
disagree, this file wins and the disagreement is reported.

---

## R1 — Portable mechanisms, named and evidenced

The design must name the graph-memory mechanisms that are portable into swarm-workflow, each with a source
citation (file:line or command+output), and state explicitly which graph-memory mechanisms are deliberately
NOT ported and why.

check: a table with one row per mechanism; every row has a source citation; every not-ported row has a reason.
source: `D:\project\graph-memory` HEAD `5841b1987c3967998818764c9d4238add5f3aa7c` (== profile pin
`github:adoresever/graph-memory#v1.6.0-beta.17`; source == installed copy for all 35 shared files).

## R2 — Task-graph model over existing artefacts

The design must define a node/edge model that maps onto artefacts the swarm already has — board tasks,
requirement blocks, lane reports, decisions — and must not require changing the host board schema unless the
change is justified and stated as a cost.

check: node types and edge types listed; each node type names the existing artefact it is derived from; each
edge type names how it is stored and read; the host-board dependency edges (`blocked_by`) are accounted for
explicitly, including the fact that richer edges have no native home today.
source: live board tool schema (`team_task_create`: subject, description, blocked_by, write_scopes) and
`D:\project\dsh-plugins\dsh-swarm-workflow\index.js` (`swarm_task` implementation).

## R3 — Task design and task expansion are specified as graph operations

The design must specify (a) how a task set is *designed* against the graph — decomposition rule, edge typing,
coverage check, critical-path computation, write-scope conflict detection — and (b) how the graph *expands*
during execution: what a lane does when it discovers work, which node and edges it produces, and who owns the
resulting task.

check: both (a) and (b) present as concrete operations with named inputs and outputs; (b) names the actor
(lane vs coordinator), the artefact written, and the board effect.
source: `D:\project\lazible-jcode\config\swarm-prompt.md`, `prompt-overlay.md` §6 and §12, and
`skills/swarm-engineering/swarm-engineering.md` §13 (requirement/check/source format, role boundaries).

## R4 — Landing points in the shipped text are exact

The design must state where each capability lands in the shipped text and in the plugin, with exact anchors
(section numbers, file:line) for: the coordinator's task-planning rule, the delegation briefing, the
requirement format, and the plugin's own tool/skill registration surface.

check: every capability in R3 has a landing point or is explicitly marked "shipped text unchanged, plugin
side only"; anchors are file paths with line or section references.
source: `D:\project\lazible-jcode\config\*`, `D:\project\dsh-plugins\dsh-swarm-workflow\index.js`,
`docs/host-adaptation.md`.

## R5 — Feasibility shown on the repository's own corpus

A prototype must build a task graph from the artefacts already in this repository and report what it yields:
node and edge counts, requirement coverage, write-scope conflicts, dependency critical path, and how many
facts were only discoverable by reading a report in full.

check: `.agents/graph/corpus-graph.json` exists and is machine-readable; the report states the counts and at
least two concrete findings (one coverage-or-conflict, one critical-path or discovery-latency) with the file
paths they came from.
source: `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\{requirements,reports,decisions}` and the live board.

## R6 — Inherited failure modes are named and mitigated

The design must carry forward the failure modes observed in graph-memory and give a mitigation for each:
fail-open behaviour, lexical/embedding-free retrieval brittleness, extraction stalls on upstream network
failure, and unstable community identifiers.

check: each of the four failure modes has a graph-memory evidence line and a swarm-side mitigation line.
source: `D:\project\graph-memory\src\store\store.ts` (whole-phrase LIKE fallback and its comment),
`dsh.ts` (extraction error path, `extraction_next_retry_at` left null), `src\graph\community.ts:143`
(community renumbering), live DB counts (`gm_communities` 0 rows while 4719 distinct `community_id` values
remain on `gm_navigation_terms`).

## R7 — Durability and clean-context trade-offs are decided in the design

The design must resolve two open questions carried from the earlier work item: (a) where machine-written graph
state lives and whether it is tracked or ignored in git — noting that `.agents/` is currently neither tracked
nor ignored, so `git clean -fd` deletes requirements, decisions and reports; and (b) whether the coordinator's
context is allowed to carry recalled prior-work material, given that a lane's brief is meant to stand alone.

check: both questions have a decision, a rationale, and a consequence; the design states which parts are
decisions for the user and which are taken.
source: `git check-ignore -v .agents` (exit 1), `git ls-files .agents` (0 files), `.gitignore` (`node_modules/`
only), and the plugin's own clean-context rule in `swarm-prompt.md`.

---

## Out of scope for this work item

- Editing the shipped policy text (`prompt-overlay.md`, `swarm-prompt.md`, the skill) — this work item
  produces the design that says what would change, and the patch comes after the design is accepted.
- Porting graph-memory itself, its SQLite schema, or its recall injection into a lane context.
- Sharing a database with graph-memory or any other plugin (the shared library was swept by an unrelated
  workload on 2026-12-06; a swarm-owned store is required).
