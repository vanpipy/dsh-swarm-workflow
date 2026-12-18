# Stage 1 — the graph-task capability, implemented

Requirement set for the implementation stage of the graph-task capability.
Design: `.agents/designs/swarm-graph-task-design.md`. Interface contract: `.agents/designs/swarm-graph-tool-contract.md`.
Parent requirement set: `.agents/requirements/graph-task-capability.md` (R1–R7).

Stage 1 is **plugin-only**: it touches this repository's package and nothing else. The user's canonical text at
`D:\project\lazible-jcode\config` is **not** edited in this stage (that is Stage 2, and it is the user's call).

---

## I1 — The board's dependency edge becomes writable

requirement: `swarm_task` gains a `set_dependencies` action that records which tasks have to finish before
another one can be claimed, so `depends_on` is a fact on the board rather than a line of prose in a brief.

check: the action appears in the tool's action enum; the relay forwards the blocker list under the field the
host service reads (`blockedBy`); the move keeps the compare-and-set and the authority rule; a call without
`blocked_by` is refused; the board's own refusal (a cycle, a missing blocker) is surfaced unchanged.

source: host source read from the packaged runtime —
`dsh/node_modules/@deepseek-ai/dsh-experimental-agent-team/lib/index.js:1314-1321` (the `set_dependencies`
case), `lib/types/index.js:147-149` (`updateTask(caller, request)` passes the request through unchanged),
`lib/index.js:1384-1396` (blocker validation), `lib/types/task-graph.js:21-61` (cycle validation);
plugin side `index.js:1393-1397` (action enum), `index.js:1494-1498` (relay).

## I2 — The derivation ships with the package

requirement: the graph derivation and the five graph operations live in the package (`tools/task-graph/`), not
only in `.agents/`, because `.agents/` is neither tracked nor git-ignored and `git clean -fd` deletes it.

check: `tools/task-graph/derive.mjs` and `tools/task-graph/ops.mjs` exist, export the functions named in the
contract, and `package.json`'s `files` list ships `tools/`; a derivation run with an explicit root and an
explicit board produces a graph whose every node and edge carries `derived.{rule,source,line}`.

source: `.agents/designs/swarm-graph-tool-contract.md` §1–§2; prototype `.agents/graph/build-corpus-graph.mjs`
(hard-coded root at `:36`, embedded board snapshot at `:69-…`) and `.agents/graph/graph-ops.mjs`.

## I3 — The graph is derived, never stored

requirement: the plugin tool keeps no state of its own: every call re-derives the graph from the artefacts and
the live board.

check: two consecutive calls with different boards produce different answers; the tool writes no file and its
output contains no cache path it wrote to.

source: design §R4.2 (the "thin pass-through, no state" property, `index.js:1190-1200`).

## I4 — The board is read live, never from a snapshot

requirement: the tool's board input comes from the live agent teams service through the same authority path
`swarm_task` uses; the prototype's embedded snapshot is not used when a live board is supplied.

check: a stub host whose board carries one task yields a `coverage` answer in which that task's requirement id
is covered; the same call with a different stub board yields a different answer.

source: host `lib/index.js:1263` (`listTasks`), `lib/types/index.js:138-140`; plugin `index.js:1461-1468`
(`boardAuthority` → `teams.listTasks`).

## I5 — Coverage names the requirement ids, not a count

requirement: the `coverage` operation answers with the ids of the uncovered requirements and the denominator
they are counted against, so an uncovered requirement is visible instead of invisible.

check: the answer carries `denominator.requirementBlocks`, the uncovered ids with their file and line, and a
`coverageCounts.denominator` equal to the block count; an id that appears in two work items is reported as
ambiguous rather than merged.

source: design §R3.1 D4 and §R2.4; measured: 7 ambiguous ids over 28 occurrences (prototype report
`.agents/reports/graph-ops-prototype.md` finding N1).

## I6 — Conflicts are computed by prefix, and under-declaration is reported

requirement: the `conflicts` operation reports tasks whose write scopes intersect — a directory prefix counts
as an intersection — plus files two different lanes claim, plus a scope that a lane did not honour.

check: the answer carries the intersecting pairs with `kinds`, the two-lane file claims with `file:line`, and
the under-declared writes; a prefix-only intersection appears in the answer.

source: design §R3.1 D5/D6 and §R3.1.1 finding N4 (the live intersection on this corpus is a prefix pair).

## I7 — The critical path says which source it used

requirement: the `critical_path` operation names the source of the dependency edges it walked and reports the
weight behind the gating item.

check: the answer carries `source`, `sourceReason`, the chain path, and the gate's weight (requirement blocks,
lane reports, downstream work items); a cycle is reported as a cycle and the chain is not sorted.

source: design §R3.1 D3 and §R3.1.1 finding N2; measured on this corpus: the board carries 0 `blocked_by`
edges, so the requirement-file edges are the only ones there are.

## I8 — The tool degrades loudly

requirement: when the host has no board, or no `.agents/` artefacts are found, the tool says so in the answer
instead of returning an empty graph that reads like a clean result.

check: no teams service → `degraded: true`, `degradedReason: 'board unavailable'`; no artefacts → `degraded:
true`, `degradedReason: 'no workspace artefacts'`, and the directories tried are listed.

source: design §R6.1 and §R4.2 ("Degrades loudly").

## I9 — The plugin's own checks stay green, and every new check can fail

requirement: the repository's test suite passes, and each new check has a recorded failure proof — a mutation
that makes it fail.

check: `node test/run.mjs` exits 0; the lane report lists, for every new check, the mutation that made it
fail.

source: `test/run.mjs:33-44` (a new suite must be listed or it never runs), `test/run.mjs:47` (`SUITE CHECKS:`),
the repository's own rule that "a check that passes whatever happens is not verification".

## I10 — The plugin's own text states the fourth tool, and the read budget is unchanged

requirement: the runtime note names `swarm_graph` as this bundle's own tool, the bundle builds four tools where
it built three, and the graph answer is charged to the read budget like any other read. The policy's
coordination-call exemption list is **not** extended: the answer is a read of the workspace's own artefacts, not a
delegation or a bookkeeping call, and the user's canonical policy text is not edited in this stage.

check: the note's coordinator section carries a `swarm_graph` bullet marked "this bundle's own tool, not a host
surface"; the note does **not** put it inside the coordinator's "The surfaces this host offers" list, because it
replaces no Jcode surface and that list is held to the policy's exemption list; the exemption paragraph in
`prompt-overlay.md` names no `swarm_graph` and is byte-identical to the canonical file; the two suites that hold
the note's list and the policy's list to one set stay green.

source: `runtime-note.md:264` (the surface list) and the bullet that follows the craft-guidance bullet;
`test/method.test.mjs:869-881` (the two lists must carry the same set of names);
`test/host-surface.test.mjs:322-328` (every bundle tool is marked in the note); `index.js:970` (`SWARM_TOOL_NAMES`).

---

## Out of scope for Stage 1

- Editing the user's canonical text (`D:\project\lazible-jcode\config`) — Stage 2, and the user's call.
- The `id:` / `covers:` / `discovers:` id convention in the requirement block format — the shipped-text stage.
- A `create` action on `swarm_task`, and any write path from a discovery to a task.
- `git clean` hardening for `.agents/` — the user decided the status quo; the extractor moves into the package
  instead, which is what I2 does.
