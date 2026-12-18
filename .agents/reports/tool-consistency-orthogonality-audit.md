# Tool consistency and orthogonality audit

Subject: the plugin's own tool surface — `swarm_worktree`, `swarm_task`, `swarm_graph`, `swarm_child` — and
the host surfaces they overlap (`team_task_create`, `team_task_get`, `team_task_list`, `team_task_update`).
Date: 2026-12-06. Auditor: the Coordinator (the tools are in its own tree; there is no native review command
on this host, so the diff was read and the checks were run here).

## Method and scope

What was read:

- `index.js` — the four tool definitions (`:1359-1750`), the service map and names (`:978-992`), the
  registration helper (`:1005-1063`), the task projection (`:1155-1196`).
- `runtime-note.md` — the Coordinator's surface list (`:262-291`), the worker's list (`:293-305`).
- `prompt-overlay.md:73-84` — the policy's coordination-call exemption list.
- `README.md:58-111` — the published surface table and the `swarm_graph` section.
- `tools/task-graph/ops.mjs` and `derive.mjs` — the readiness rule and the dependency rules, by grep.
- The host's own tool layer, read from the packaged runtime
  (`dsh/node_modules/@deepseek-ai/dsh-experimental-tool-agent-team/lib/index.js`), and the host's team service
  (`dsh-experimental-agent-team/lib/index.js`, `lib/types/task-view.js`).

What was NOT checked:

- The host's `TASK_VIEW_SCHEMA` field list in full. The `ownerName` finding below rests on the host tool's own
  filter code, which is sufficient to show the name, but the schema itself was not read.
- Whether the host's `team_task_*` tools are registered in a live session. The live capability block lists them,
  so they are; they were not called.
- The `swarm_worktree` service's behaviour beyond the plugin's description of it.
- The `expansion` operation's promotion classification, which is a graph question rather than a tool-surface one.
- The `swarm_graph` tool as a user would call it: the installed profile copy still carries the old plugin, so
  no live session has exercised it.

## The surface under audit

| Tool | Selector | Required input | Service gate | Output |
|---|---|---|---|---|
| `swarm_worktree` | — | — | `worktrees` | 4 fields, all required |
| `swarm_task` | `action` (6 values) | `action` | `agentTeams` | `{relayed, actor, authority, authorityRole, task, tasks}` |
| `swarm_graph` | `op` (5 values) | `op` | `agentTeams` | 8 keys, four of them untyped objects |
| `swarm_child` | `action` (3 values) | `action` | `subagents` | `{children, messageId, target, stopped}` |

The host's board surface, for comparison: `team_task_create` (`subject`, `description`, `blocked_by`,
`write_scopes`), `team_task_list` (`status`, `owner`, `ready`, `cursor`, `limit`), `team_task_get` (`task_id`),
`team_task_update` (`task_id`, `expected_revision`, `action` — `claim`, `release`, `edit`, `set_dependencies`,
`complete`, `reopen`, `reassign`, `delete` — plus `subject`, `description`, `blocked_by`, `write_scopes`, `owner`).

## Consistency findings

### C1 — Material: the same board field has two names in one session

The plugin's projection renames the host's field: `index.js:1189` reads `task.ownerName` and publishes it as
`owner`, and the tool's output schema declares `owner` (`index.js:1459`) and no `ownerName`. The host's own
tools publish `ownerName` — `team_task_list` filters on `task.ownerName` (host tool layer `:432`), and
`team_task_update` takes an `owner` **argument** (the new owner) while the task view carries `ownerName` (the
current owner).

So a lane that reads the board with `team_task_list` sees `ownerName`, and the same lane reading it with
`swarm_task list` sees `owner`. Two names for one field, in one session, with no note saying which is which.
An agent that copies a board field into a brief or a report can carry the wrong name into the other tool's
vocabulary.

*Fix (small):* publish both — `owner` and `ownerName` — and say in the description which one the host uses.

### C2 — Material: the graph's own note misdescribes the readiness rule its code applies

`swarm_task` publishes the host's readiness: `ready: task.ready === true` (`index.js:1190`), which the host
computes as every blocker being completed (`lib/types/task-view.js:19` — `task.blockedBy.every((id) => … ===
'completed')`; a blocker that does not exist is therefore not completed, and the task is not ready).

`swarm_graph`'s `frontier` computes its own readiness from the same snapshot: `ops.mjs:636` filters
`unmet = blockedBy.filter((b) => !completed.has(b))` and pushes the task into `ready` when nothing is unmet.
`completed` is the set of the board's task ids whose status is `completed` (`ops.mjs:631`), so a blocker id
that names no board task is **not** in it — the code applies the board's rule exactly.

The note the answer carries says otherwise (`ops.mjs:695`): *"'ready' = the board status is not completed and
every blocker is completed **or absent**."* The note is the part a lane reads: it tells the reader that a
blocker naming nothing counts as satisfied, while the code counts it as unsatisfied.

**Correction to this finding as first written.** The first draft of this audit reported that the two tools
*disagreed* about readiness — that the graph called a task ready when the board did not. That is not what the
code does: the code and the board agree, and the divergence was between the module's note and its own code.
The defect is a note that contradicts the rule it ships, in the answer a lane is meant to trust.

*Fix (small):* correct the note to state the rule the code applies — every blocker names a board task whose
status is completed; a blocker that names no task is not completed, so the task is not ready.

### C3 — Material: the registered surface and the documented surface disagree for workers

The registration comment says the primitives "are registered globally, so every lane — the Coordinator, a
native teammate, a delegated worker — reaches the host's own worktree, board and child lanes through one
call" (`index.js:1922-1924`), and the code does register all four for every session.

The worker's section of the runtime note names three of them (`runtime-note.md:302-304`: `swarm_task`,
`swarm_worktree`, `swarm_child`). `swarm_graph` is named only in the Coordinator's section
(`runtime-note.md:285-287`). A delegated worker therefore has a callable tool that its prompt never mentions,
and a coordinator that reads the note will believe the graph is the Coordinator's instrument — which the design
record (`R7.2`) supports for navigation but does not say about the tool.

*Fix (small):* either add the worker bullet, or state in the Coordinator's bullet that the graph is the
Coordinator's instrument and a lane does not call it.

### C4 — Non-blocking: the selector is named three ways for the same role

`action` (`swarm_task`, `swarm_child` — and the host's `team_task_update`), `op` (`swarm_graph`), and no
selector at all (`swarm_worktree` does one thing). `op` is defensible: a question is not a transition. But
nothing says so, and the plugin's other three tools all use the host's word.

### C5 — Non-blocking: the plugin's board list is a strict, unpaged subset

`swarm_task list` returns every task with no filter and no pagination; the host's `team_task_list` filters by
status, owner and readiness and pages with `cursor`/`limit`. The plugin's projection also adds
`relayed`/`actor`/`authority`/`authorityRole` and drops nothing the host offers except the filters.

### C6 — Non-blocking: `swarm_graph`'s output schema is loose where the others are strict

`vocabulary`, `inputs`, `denominator` and `result` are declared as untyped objects (`index.js:1573-1581`).
The answer's real shape lives in the module, so a schema-aware caller cannot validate what it gets, while the
other three tools declare every field they return.

### C7 — Non-blocking: the authority model is visible in one tool and invisible in the other

`swarm_task` is explicit: the render says "Read-only relay: this session is not a team member, so the board
was read through an ancestor the team service recognises and cannot be changed from here" (`index.js:1479`),
and the answer carries `relayed` and `authority`. `swarm_graph` reads the same board through the same
`boardAuthority` relay (`index.js:1607`) and reports neither. A lane that reads the graph cannot tell whether
it read the board directly or through the Coordinator.

### C8 — Non-blocking: a policy that exists only in a branch the schema cannot reach

`swarm_task` refuses `delete` explicitly, with a considered message ("This tool refuses to delete a task. The
board keeps its history…", `index.js:1494-1496`) — but `delete` is not in the tool's action enum, so the
branch is unreachable, and the host's own `team_task_update` **does** offer `delete` (the service refuses it
only when the task still blocks another). The plugin's published prose never mentions the refusal, so the
policy exists only in dead code, and the session still has a working delete elsewhere.

### C9 — Non-blocking: `swarm_worktree` is the odd shape

No selector; four required output fields; and it raises a considered failure when the host returns no path
(`index.js:1405-1407`). Recorded for completeness.

## Orthogonality findings

### O1 — Material: two board surfaces, no stated precedence

`swarm_task list` is `team_task_list`; `swarm_task get` is `team_task_get`; four of the plugin's six actions
are host `team_task_update` actions, named the same way (`claim`, `release`, `complete`, `set_dependencies`).
The host additionally offers `create`, `edit`, `reopen`, `reassign` and list filters the plugin cannot express.

The runtime note names both in one line — "Read it with `swarm_task`, or with `team_task_get` when you are a
native teammate" (`runtime-note.md:302`) — and never says which one an agent should prefer, or that the two
report the same board under different shapes (C1). A Coordinator that reads with one and a lane that writes
with the other can disagree about a task's owner or its readiness.

### O2 — Material: `swarm_graph` is gated on a service it only partly needs

`SWARM_TOOL_SERVICES.agents_graph = 'agentTeams'` (`index.js:987`), so on a host without the agent teams
service the tool is never registered. But the corpus half of the capability needs no board at all: the module
computes the whole graph with `board: null`, the plugin's own execute carries a branch for exactly that case
(`index.js:1601-1602`, `boardReason = 'board unavailable: this host has no agent teams service'`), and that
branch is unreachable, because on such a host the tool does not exist.

So the requirement blocks, the lane reports and the decisions — the part of the graph that is *derived from
this session's own work* — disappear together with a service the graph does not fundamentally need. The
current test suite encodes this behaviour ("no teams service ⇒ no graph tool"), so a fix changes the test too.

### O3 — Material: `swarm_worktree` and `swarm_graph` cannot be used together

`swarm_worktree` gives a lane "a fresh branch and a clean checkout at a pinned revision" and the host
"publishes the new checkout as the calling session's working directory" (`index.js:1363`). `swarm_graph`
resolves its workspace by walking up from the current directory looking for `.agents/`
(`tools/task-graph/index.mjs`, `resolveRoot`).

`.agents/` is untracked — and it is a local record system by design, whose fate is the user's to decide — so a
worktree has no `.agents/`, and the graph in a worktree answers "no workspace artefacts". The plugin offers a
lane a private tree and a tool that reads the workspace's record, and the two cannot be combined: the record
does not travel with the checkout, and the tool has no parameter that names a different root for the corpus
(it has `root`, but a lane is not told it may point it elsewhere).

### O4 — Non-blocking: the board is read into two different shapes

`swarm_task` projects a task as `{id, revision, subject, status, owner, ready, blockedBy, writeScopes,
writeScopeWarnings, description}`. The module's board adapter (`derive.mjs:435`) takes the same task as
`{id, subject, text, status, blockedBy, writeScopes}` — the description is called `text` here. Two readers, two
shapes, one of them renaming `description` to `text`.

### O5 — Non-blocking: one edge type, two kinds of dependency

`depends_on` carries both the board's `blocked_by` (a fact) and a requirement set's `source:` field citing
another work item's report (a prose inference). They are distinguished by `derived.rule` — `R-DEP-BLOCKED`
(`derive.mjs:39`) against `R-WORKITEM-DEP` (`derive.mjs:50`) — and by their endpoints (`task:` against `wi:`),
and the `critical_path` operation reports which source it used (`ops.mjs:528-529`, `:591`). The distinction
survives, but a reader of the edge list alone cannot tell a recorded dependency from an inferred one.

### O6 — Non-blocking: the plugin cannot create a task; the host can

`swarm_task` has no `create` action, and the prose is consistent about that ("read it, claim it, move it",
`runtime-note.md:275`; "reads and updates the shared team board", `README.md:65`). The session still carries
the host's `team_task_create`, so board work has two surfaces with different coverage — which is a coverage
difference rather than an inconsistency, and worth one line in the note so nobody hunts for a create action in
`swarm_task`.

## What is consistent

Stated because an audit that only lists defects misrepresents the surface.

- **The action vocabulary agrees with the host where the two overlap.** `claim`, `release`, `complete`,
  `set_dependencies` are the host's own names; the plugin's `list` and `get` are the host's
  `team_task_list` and `team_task_get` by name.
- **Parameter names are snake_case in the plugin and in the host** (`task_id`, `expected_revision`,
  `blocked_by`), and the plugin's `blocked_by` → the service's `blockedBy` mapping is the same mapping the
  host's own tool layer performs (host tool layer `:516`).
- **The compare-and-set discipline is identical.** Both surfaces require `expected_revision`, both surface the
  host's refusal unchanged, and both refuse a move whose revision moved.
- **The same role carries the same name in both surfaces.** `swarm_child`'s `target` matches the host's
  `interrupt_agent.target`; `swarm_task`'s `task_id` matches the host's `team_task_update.task_id`.
- **Every tool declares a schema and a render**, and every render names what it acted on.
- **The read-budget classification is stated once and matches the policy.** The note says the graph's answer
  "is a read of the workspace's own artefacts, so it is charged to the read budget like any other read"
  (`runtime-note.md:287`), and the policy's exemption list (`prompt-overlay.md:73-84`) names `swarm_task`,
  `swarm_child` and `swarm_worktree` and does not name `swarm_graph`. The two agree.
- **The plugin's own tests keep the note's surface list and the policy's exemption list to one set**
  (`test/host-surface.test.mjs:322-328`, `test/method.test.mjs:869-881`), so the note cannot advertise a
  surface the policy does not exempt, nor omit one it does.

## The fixes, cheapest first

| # | Finding | Change | Size |
|---|---|---|---|
| 1 | C1 | publish `ownerName` next to `owner` in `projectTask` and in the schema | 2 lines |
| 2 | C7 | add `relayed` and `authority` to the `swarm_graph` answer | 3 lines |
| 3 | C3 | one worker bullet for `swarm_graph` — available to a lane, or the Coordinator's instrument | 1 line of prose |
| 4 | C2 | make the module's readiness the board's readiness, or publish the difference in the answer | 1 line + 1 test |
| 5 | O2 | register `swarm_graph` on the tool registry alone and let the board be optional; the module already supports it | 1 map entry + 1 test |
| 6 | O3 | let the graph's `root` be named explicitly in the worktree flow, or state that the corpus stays in the original workspace | a sentence in the note + a brief rule |
| 7 | O1 | one line in the note: which board surface to use, and that the two are the same board | 1 line of prose |

## What was fixed, and the two decisions the user took

The user chose to fix all seven findings, the filter gap (C5) and the loose schema (C6), and decided the two
open questions:

1. **The board surface** — `swarm_task` is the authoritative board interface on this host; the host's
   `team_task_*` tools stay the native teammate's surface. Stated in the note, in the Coordinator's
   `swarm_task` bullet and in the worker's board bullet.
2. **The graph's audience** — a lane may READ the graph to see what its own work covers and what waits for it;
   the decisions the graph feeds (promoting a discovery, planning the work) stay with the Coordinator. Stated
   in the note, in both the Coordinator's and the worker's `swarm_graph` bullet.

The fix round applied, on the branch `004-graph-task-capability`:

- **C1** `projectTask` publishes `ownerName` beside `owner`; the schema declares both.
- **C5** `swarm_task` takes `status`, `owner` (the word `unowned` for the tasks nobody owns), `ready`,
  `cursor` and `limit`, filters and pages exactly as the host's `team_task_list` does, and answers
  `nextCursor` when rows remain.
- **C6** the `swarm_graph` schema is tightened: `op` is an enum, `degradationChecks` is an array of
  `{check, ok, detail}`, every object carries `additionalProperties`, and the answer's eleven keys are
  `required` with `additionalProperties: false`. The per-operation shape is carried by a new `resultKeys`
  rather than by a union type, because the five operations genuinely differ and a union would have to be
  wrong somewhere.
- **C7** the `swarm_graph` answer publishes `relayed` and `authority`, and the board snapshot records the
  member it was read under (`capturedBy`).
- **C2** the module's note now states the rule its code applies — every blocker names a board task whose
  status is completed — and the audit's first draft of this finding is corrected above.
- **C3** the worker's section of the note names `swarm_graph` and says what a lane may do with it.
- **O1** the note states that `swarm_task` is the authoritative board interface.
- **O2** `swarm_graph` is registered on the tool registry alone (`SWARM_TOOL_SERVICES.agents_graph = 'tools'`);
  the board is optional and its absence is reported in the answer, so a host without the teams service still
  gets the graph over the workspace's own artefacts.
- **O3** the note states where the corpus lives and that `root` names another checkout's corpus.
- **O4** the board is read into one shape: the module reads `description` and falls back to the older `text`,
  and the plugin sends the host's own field name.
- **C8** the unreachable `delete` refusal is left in place (it is a guard that costs nothing) — recorded here
  as a deliberate non-change, with the host's own delete noted as the surface that really removes a task.
- **C9**, **O5**, **O6** are recorded, not changed: `swarm_worktree` has one job and no selector to name; the
  two kinds of dependency are distinguished by the edge's rule and its endpoints and reported by the critical
  path; the plugin still cannot create a task, and the note now says so next to the board bullet.

## Two decisions this audit does not make

Both were left to the user when the audit was written; both were then taken, and the section above records what was
done. They are kept here because the reasoning behind them is evidence of why the fix looks the way it does.

1. **Which board surface an agent should use.** `swarm_task` is a strict subset of the host's four tools plus
   the relay model and the write-scope warnings; the host's four are richer but split across four calls and
   carry no relay rule. Either the plugin says "use `swarm_task`; the host's board tools are there for a
   native teammate", or it stops shipping a board tool at all. This is the user's call — it changes what the
   session's tool list looks like. **Taken:** use `swarm_task`.
2. **Whether the graph is the Coordinator's instrument.** The design says the Coordinator carries the graph's
   navigation and that expansion stays with the Coordinator; the tool is registered for everyone and is
   documented only for the Coordinator. Both are defensible; the current state — registered for all, described
   for one — is the one that has to change. **Taken:** a lane may read the graph; the decisions stay with the
   Coordinator.

## A note on `.agents/`

`.agents/` is a local record system, and whether it is committed is the user's to decide. Nothing in this audit
changes that, and nothing was committed: the Stage 1 branch (`004-graph-task-capability`) carries the plugin,
the tests and `tools/task-graph/`, and `.agents/` stays untracked and un-ignored. One consequence is recorded
above (O3): the graph tool's corpus is the workspace's own, so it answers only where that record system is —
and a worktree made by `swarm_worktree` has none.
