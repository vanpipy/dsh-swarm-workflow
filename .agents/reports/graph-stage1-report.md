# Stage 1 report — the graph-task capability, plugin side

Work item: `graph-task-capability`
Requirements: `.agents/requirements/graph-task-stage1.md` (I1–I10)
Design: `.agents/designs/swarm-graph-task-design.md` (rev. 2)
Interface contract: `.agents/designs/swarm-graph-tool-contract.md`
Date: 2026-12-06
Branch: `004-graph-task-capability` (committed, **not pushed**)

## What Stage 1 is

The design asks for a task graph over the artefacts a swarm session already writes — the requirement
blocks, the board tasks, the lane reports, the decisions, the files they name — and for two operations on
it: **design** (before the lanes go out: what is covered, what conflicts, what gates what, what is ready
now) and **expansion** (after they come back: what a lane discovered that never became a task).

Stage 1 ships the **plugin side only**. It adds one read-only tool, one action on an existing tool, and
the module behind both. It does not touch the user's canonical policy text.

## What landed

| Piece | Where | What it is |
|---|---|---|
| the graph module | `tools/task-graph/` | the derivation rules and the five operations, shipped in the package |
| the tool | `index.js:1550-1647` (`swarm_graph`) | derives the graph on every call and answers `coverage`, `conflicts`, `critical_path`, `frontier`, `expansion` |
| the board edge | `index.js:1417` (`swarm_task` gains `set_dependencies`) | writes the dependency edge the host already implements |
| the prose | `runtime-note.md`, `README.md` | the fourth tool, its questions, and how to read an answer |
| the suite | `test/swarm-graph.test.mjs` (56 checks) | drives the module against a fixture workspace and the tool against a stub host |
| the report | `.agents/reports/graph-port-report.md` | the port's delivery record, written by the Coordinator after the lane was stopped |

## The requirements, one by one

| # | Requirement | Verdict | Evidence |
|---|---|---|---|
| I1 | the board's dependency edge becomes writable | **met** | `swarm_task` accepts `blocked_by` and maps it to the service's `blockedBy`; the host's own cycle / missing / duplicate refusals are surfaced unchanged; 10 new checks in `test/swarm-tools.test.mjs` |
| I2 | the derivation ships with the package | **met** | `tools/task-graph/` is inside `package.json`'s `files` allowlist; `.agents/graph/*.mjs` are wrappers that delegate, so the rules exist once |
| I3 | the graph is derived, never stored | **met** | `deriveGraph` writes nothing and prints nothing; the suite compares the fixture's file list before and after |
| I4 | the board is read live, never from a snapshot | **met** | the tool calls `teams.listTasks(authority)` on every call with the calling member's authority; the suite asserts the board is read on every call |
| I5 | coverage names the requirement ids, not a count | **met** | the answer carries `denominator`, the ids it names, and the ambiguous ids it did not merge (`ambiguousIdCount 7` over this corpus) |
| I6 | conflicts are computed by prefix, and under-declaration is reported | **met** | one prefix collision (task-8 × task-9 over `.agents/graph/`) and the undeclared scope write of task-5 are both reported |
| I7 | the critical path says which source it used and how much hangs on its gate | **met** | `critical_path.result.source` is `requirement-file dependency edges` here, with the gate's weight and the empty middle node of the only chain named |
| I8 | the tool degrades loudly | **met** | the answer carries `degraded`, `degradedReason` and `degradationChecks`; a missing corpus reports the literal `no workspace artefacts`; a missing board reports `board unavailable`; nothing fails silently |
| I9 | the plugin's checks stay green and every new check can fail | **met** | see the failure proofs below |
| I10 | the plugin's own text states the fourth tool, and the read budget is unchanged | **met** | `runtime-note.md` names `swarm_graph` as this bundle's own tool outside the host-surface list; the policy's exemption paragraph is byte-identical to the canonical file; the decision is `.agents/decisions/2026-12-06-stage1-graph-tool-is-a-read.md` |

## Verification

```
node test/run.mjs            →  ALL SUITES PASSED (12 suites, 821 checks)   exit 0
node tools/check-policy.mjs --self  →  RESULT: CLEAN, 24 recorded sections, 0 drifted   exit 0
```

The twelve steps are the eleven test suites plus the policy self-check. The suites are: render-prompt
(161), method (179), swarm-tools (94), swarm-graph (56), gating (121), verbatim (46), skill-stamp (108),
encoding (5), capability-probe (22), client-registration (10), host-surface (19).

### Failure proofs — the new checks can fail

| Mutation | What failed | Reverted |
|---|---|---|
| `swarm_task`: `if (false && blockedBy !== undefined)` — the dependency edge is not written | 3 checks in `swarm-tools.test.mjs`: the edge is written under the field the service reads, the blockers are reported, the blockers are rendered | yes |
| `swarm_graph`: `result: answer ?? {}` — the payload under the wrong key | 1 check: "the graph tool answers the same question the same way" | yes |
| `swarm_graph`: `const tasks = []` — the board is not read | 3 checks: "the graph tool reports no degradation on a complete answer", "the graph tool read the board as the calling member", "the graph tool reads the board on every call (reads: 0)" | yes |

### The independent review

There is no native review command on this host, so the review was run two ways: a **lane** that audited
every `file:line` anchor in the design against the four places the code lives (137 assertions: 116
confirmed, 8 wrong, 9 stale, 4 unverifiable — all corrected in the design, the wrong anchors would have
put a canonical edit at the wrong passage), and the **Coordinator's own tree review**: the diff was read
and the checks were run here. What that review did **not** check: the four unverifiable anchors (three
range ends in graph-memory, one migration count), the live-database figures, and the claim that 33 files
were rewritten by more than one lane (no git attribution was run).

## What is deliberately not in Stage 1

- **The canonical text is untouched.** `D:\project\lazible-jcode\config` was not edited, so the
  Coordinator's prompt does not yet teach the graph. The tool exists and is documented; the prompt
  paragraph that makes a lane *use* it is Stage 2, and it needs the user's decision because it edits
  the user's own policy.
- **No id convention.** The `id:` / `covers:` / `discovers:` token convention that makes the edges
  computable from the task descriptions is Stage 2 as well: it changes how briefs are written, so it
  touches the shipped text.
- **No `create` action on `swarm_task`.** The graph can name what should exist; promoting it to a task
  stays a Coordinator decision, and the expansion operation reports rather than acts.
- **`.agents/` is still neither tracked nor git-ignored.** The user's earlier decision was to keep the
  status quo, so `git clean -fd` still deletes the corpus — and with it the cache and the wrappers. The
  module that ships with the package does not depend on that directory, so the *capability* survives;
  the *corpus* does not.

## Known limits and risks

- **The corpus moves.** Every number the graph reports is a measurement of a snapshot, and this
  repository's corpus changes while the work runs. The design's rule stands: a number without a
  snapshot identity is not a fact. The tool reports `inputs.graph` (the node and edge counts it read)
  and `inputs.board.capturedAt` with every answer, so an answer can be traced to what it saw.
- **The board is a snapshot of the moment of the call, not of the session.** Two calls in the same
  session can differ, and the graph says which.
- **The write-verb edge is an upper bound.** `writes` is a heuristic over the verb in the line, so it
  over-reports; `references` carries the rest.
- **`promoted_to` never fires in this corpus.** The expansion operation reports 103 unpromoted
  discoveries and 0 promotions, so the promotion path is unexercised — the first real promotion will be
  the first test of it.
- **The graph costs a read call.** The policy's coordination-call exemption list was left alone, so a
  graph query spends a read call like any other read. The decision and the alternative are in
  `.agents/decisions/2026-12-06-stage1-graph-tool-is-a-read.md`.
- **The lane's own report was lost.** The port lane wrote every artefact but never reported; it was
  stopped, and the Coordinator wrote `.agents/reports/graph-port-report.md` from the code and the
  measurements. Its tool-call count and any unreported contradiction are gone — see that report.

## Stage 2 — the decision that is the user's

Stage 2 edits the user's canonical text: the Coordinator's prompt paragraph that teaches the graph and
the expansion discipline, the skill's requirement-handover and expansion passages, and the `id:` /
`covers:` convention. It needs the user's go-ahead because it edits text the plugin ships but the user
owns, and because the read-budget exemption is a policy question rather than a plugin question.
