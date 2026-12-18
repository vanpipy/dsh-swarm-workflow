# Task-design surfaces — where the swarm designs and expands tasks today

Lane: **surface-map** · Board task: **task-7** · Work item: `graph-task-capability`
Requirements reported against: **R3** and **R4** of `.agents/requirements/graph-task-capability.md`
Repo: `D:\project\dsh-plugins\dsh-swarm-workflow` · Canonical text: `D:\project\lazible-jcode\config` (read-only)

Every line number below was opened and read. Where a passage could only be cited by heading, the
heading is given instead and the gap is stated. Three notes on provenance that apply throughout:

- **Canonical vs shipped.** The plugin ships *adapted* copies of the user's text. Where a section is
  **not** in the adaptation record, the shipped copy is the canonical text; where it **is** in the
  record, the shipped copy differs and the record says why (`docs/host-adaptation.md:129-141`).
  Canonical line numbers are given for the canonical file; shipped line numbers are given for the
  plugin's own copy, and labelled *shipped*.
- **Canonical vs pinned revision.** The guard compares the bundle against the canonical at the
  revision pinned in `docs/host-adaptation.json:5` (`f301fe05eecf69b41913efe00b6f3a33b1c2af1b`).
  The canonical working tree I read may have moved past that pin; I did not run `git` on the
  canonical repo.
- **Runtime note.** `runtime-note.md` is the plugin's own file and was **not** in the frozen target
  list, so it is cited by its injected block text (it is present verbatim in this session's
  prompt), with no line numbers.

---

## 1. The surface table

Five artefacts carry the swarm's task lifecycle. Two of them carry the *same* requirement text in
two places, and that duplication is the single most important structural fact for a graph design.

| Artefact / surface | Created at | Read at | Updated at | Actor |
| --- | --- | --- | --- | --- |
| **Requirement block** — the text `requirement` / `check:` / `source:` | The Coordinator, **before the first lane is dispatched**. Format fixed by skill §13 (`D:\project\lazible-jcode\config\skills\swarm-engineering\SKILL.md:784-793`). Durable copy written to `.agents/requirements/<work-item>.md` — *shipped* `swarm-prompt.md:51-54`; the overlay's §2.2.4 names the same path (recorded at `docs/host-adaptation.md:56`). The Coordinator reconciles it with the repository's existing tests first — `SKILL.md:807-810`. | The lane, when the board task's `description` does not carry the requirement (runtime note, "Where the work is written down on this host": *"A worker reads the requirement from the file when the task description does not carry it, and cites the file and the line"*). Read in this lane: `.agents/requirements/graph-task-capability.md`. | The Coordinator, when the requirement text changes. **No tool writes it** — it is a plain file. | Author: **Coordinator**. Readers: any lane. |
| **Board task** — host row: `subject`, `description`, `blocked_by`, `write_scopes` + host-managed `owner`, `status`, `revision`, `ready` | The Coordinator, with the **host's** `team_task_create`, before dispatching — *shipped* `swarm-prompt.md:45-49` ("create the task with `team_task_create` before dispatching, put the requirement, its observable check, and its source in the task's `description`"); skill §13 (shipped): "The Coordinator writes the task before dispatching: one per requirement, or one whose `description` carries a block per requirement." | The lane: `team_task_get` (native teammate) or `swarm_task action: get` — `index.js:1474-1483`. A non-member lane reads it **read-only** through the team root — `index.js:1437-1443`, `index.js:1488-1491`. | `team_task_update` (native teammate) or `swarm_task action: claim \| complete \| release` — `index.js:1492-1502`, always with `expected_revision` CAS (`index.js:1399-1402`, `index.js:1484-1487`). **`delete` is refused** — `index.js:1457-1459`: *"This tool refuses to delete a task. The board keeps its history, and a task that is no longer needed is released, not deleted."* | Creator: **Coordinator**. Mover: **the lane that owns the task**. Authority: the host board. |
| **Lane report** — `.agents/reports/<work-item>-<lane>.md` | The lane, at the end of its work, under the report contract — skill §8 `SKILL.md:645-648` ("Every final report must distinguish work completed, evidence obtained, validation performed, findings or failures, remaining uncertainty, and uncompleted work"). Path convention from the runtime note, "Where the work is written down on this host". | The **Coordinator**, at integration and acceptance — `prompt-overlay.md:422-424` ("Integrate reports, assign workers the next actionable work") and `prompt-overlay.md:538-543`. A Reviewer lane may read it as evidence. | The lane that wrote it, if asked. **The board task, not the report, is the status record.** | Author: **lane**. Reader: **Coordinator**. |
| **Round ledger** — `todo_write` rows, one per round | The Coordinator, one row per round — *shipped* `swarm-prompt.md:38-39` ("the round is one `todo_write` row per round, not a field on the delegation call"); skill §11 (shipped) "Keep one ledger row per round". | The Coordinator, at acceptance and when enforcing a lane's bound — `prompt-overlay.md:531-532`; *shipped* `swarm-prompt.md:140-146` ("Record in the `todo_write` row and in the board task what was lost"). | The Coordinator, per round. | **Coordinator** only. It has **no `details` field** (runtime note, "Requirement handover on this host"), so it cannot carry a requirement. |
| **Decision file** — `.agents/decisions/<YYYY-MM-DD>-<slug>.md` | The **Coordinator**, when a decision changes what the work item is — runtime note, "Where the work is written down on this host": *"a decision that changes what the work item is: the options, the choice, and the reason for it"*. (Path and content cited from the injected runtime-note text; the file was not opened — outside the frozen target list.) | The Coordinator at integration; any later session/lane in the same workspace. | The Coordinator, append in practice. | **Coordinator**. |

### 1a. The duplication that a graph must resolve

The requirement text exists in **two** carriers at once:

- the board task's `description` — the *live* carrier, cited by the lane as `<task id>`
  (skill §13, shipped: "The worker cites the requirement as `<task id>`");
- the file `.agents/requirements/<work-item>.md` — the *durable* copy.

The rule that reconciles them is explicit — *shipped* `swarm-prompt.md:53-54`: *"where the file and
the task disagree, the file wins and the disagreement is reported."* Skill §13 (shipped) says the
same. So a graph built over these artefacts must decide whether the **node** is the task, the
requirement block, or both — and today the answer is "the requirement block is the unit of
decomposition, carried by a task" (skill §13: one task per requirement, or one task carrying a
block per requirement). **That 1:N task↔requirement ratio is the structural obstacle to a node/edge
model built on the existing artefacts (R2).**

A second, smaller ambiguity worth settling: the overlay's §2.2.4 describes
`.agents/requirements/<work-item>.md` as the durable copy of the **target set**
(`docs/host-adaptation.md:56`), while *shipped* `swarm-prompt.md:51-54` calls it the durable copy of
the **requirement set**. In this repository it holds requirement blocks (R1…R7 in
`graph-task-capability.md`). A graph design must pick one meaning, because R7 asks where
machine-written graph state lives.

---

## 2. The task-design moment map

Four moments currently decide the shape of the work. Each entry gives the passage, what it says,
and whether a graph capability would change it.

### Moment 1 — Decomposition (the Coordinator turns a work item into tasks)

| Passage | What it requires today | Graph effect |
| --- | --- | --- |
| `prompt-overlay.md:238-246` (§6 Planning and Delegation) | "For complex tasks, consider decomposition and parallel execution when they improve throughput, independence, or verification quality." Decomposition is an *unqualified* judgement call. | **CHANGE.** Needs a rule that names the graph operations (coverage, edge typing, conflict detection). |
| `prompt-overlay.md:247-255` (§6, the delegation checklist) | "When delegating: Define a bounded objective; State relevant context and evidence; Specify scope and constraints; Identify expected deliverables; Define acceptance criteria; **Make dependencies explicit**; Assign ownership; Provide validation expectations." | **CHANGE (additive).** "Make dependencies explicit" is the natural place to require typed edges instead of prose. |
| `prompt-overlay.md:427-438` (§12.2 When to Delegate) | **The decomposition rule.** "Delegate when a workstream has an independent deliverable, a clear interface, and an acceptance check that can run itself." … "Decompose by deliverable, not by arbitrary file or line division. Give every parallel lane its own file set." … "When Code Health or Change Risk indicates tight coupling, unstable interfaces, shared state, or a broad side-effect surface, reduce parallelism or sequence the dependent work." | **CHANGE — primary landing point.** It already encodes what a graph would formalise: "a later step depends on an earlier decision" ≈ a dependency edge (L430-431); "Give every parallel lane its own file set" ≈ write-scope disjointness (L435); "tight coupling / shared state" ≈ an edge-typing decision (L436-438). A graph rule would *replace the judgement with a computation*, not add a new topic. |
| `SKILL.md:784-785` (skill §13 Requirement Handover, canonical) | "The Coordinator writes the todo before dispatching: one per requirement, or one whose `details` carries a block per requirement." | **CHANGE.** The unit of decomposition is the *requirement block*, not the *deliverable* — which contradicts §12.2's "decompose by deliverable". A graph needs one unit. |
| `SKILL.md:686-688` (skill §11, canonical) | "**Give every parallel lane its own file set.** An ownership list is advisory, not a lock: two workers handed the same files collide." | **CHANGE.** The board already computes `writeScopeWarnings` (`index.js:1184`, rendered at `index.js:1446-1448`); a graph would make the conflict a first-class edge instead of an advisory warning. |

### Moment 2 — Brief writing

| Passage | What it requires today | Graph effect |
| --- | --- | --- |
| *shipped* `swarm-prompt.md:44-57` | The requirement-handover paragraph: requirement → `team_task_create` → requirement block in the task `description` → the brief **names** the task and does not restate the requirement → the lane cites `<task id>`. Also: "The plan is the shared board plus the `todo_write` round ledger; there is no separate plan object here." | **CHANGE (additive).** This is the sentence that says the *board* is the plan. A graph adds a third element (the graph) — the paragraph must say how the graph relates to the board and to the round ledger, or the Coordinator will have two plans. |
| *shipped* `swarm-prompt.md:59-81` (the eleven brief fields) | Role and objective · Scope and out of scope · Context and known evidence · Acceptance criteria · Validation · Ownership · **"Dependencies. What must land first."** (L71-72) · Report contract · Target list · Evidence budget · Stop condition. | **CHANGE.** "Dependencies" is a prose field; a graph replaces it with the node's typed edges. A node id would also need to become a field. |
| `prompt-overlay.md:483-494` (§12.5 Assignment Brief) | "A brief is a contract, not a summary… Every brief must name every field the `swarm` tool description lists, and say what the worker may not do as plainly as what it may do." L493-494: "**A brief without a target list, an evidence budget, or a stop condition is not ready to dispatch.**" | **UNCHANGED in substance.** The rule "name every field the delegation briefing lists" means a new brief field is enforced automatically — the landing work is in the briefing, not in §12.5. |
| `SKILL.md:634-640` (skill §8, canonical) | The complete-assignment field list: label, role, objective, context, known facts and evidence, open questions, scope, out-of-scope boundaries, constraints, expected output, acceptance criteria, **dependencies**, ownership, target list, evidence budget, stop condition, report contract, validation expectations. | **CHANGE.** Same as above, in the skill's copy of the field list. |

### Moment 3 — Next-round selection (what the Coordinator runs next)

| Passage | What it requires today | Graph effect |
| --- | --- | --- |
| `prompt-overlay.md:422-424` (§12.1) | "Integrate reports, **assign workers the next actionable work**, and keep working yourself." | **CHANGE — primary landing point.** "The next actionable work" is prose. The board already computes the machine-readable form of it: `ready` and `blockedBy` (`index.js:1180-1182`, rendered at `index.js:1449` as `ready: true/false` and `blocked by: …`). A graph selector would replace the judgement with "the next ready node". |
| `prompt-overlay.md:511-512` (§12.6) | "**An open question in a lane's report becomes the coordinator's task only when it affects a declared acceptance criterion.**" | **CHANGE — the only expansion rule that exists.** It is the one sentence in the shipped text that converts a lane's discovery into a task, and it is a *Coordinator* rule: the lane's report is the input, the Coordinator's task is the output. |
| `prompt-overlay.md:546-552` (§12.10 Completion Criteria) | Completion = objective addressed, deliverables exist, dependencies and integration resolved, verification performed and assessed, blocking/material findings resolved or reported. "Swarm success is measured by objective completion, verified deliverables, and efficient coordination, not by worker count, parallel task count, investigation volume, or review-cycle count." | **CHANGE (additive).** "dependencies and integration are resolved" is the natural home for a graph-consistency test (no open edge, every requirement covered). |
| *shipped* `swarm-prompt.md:38-39` and skill §11 (shipped) | The round is one `todo_write` row per round; the ledger is not a plan object. | **UNCHANGED.** The round ledger stays the *record* of rounds; the graph becomes the *state*. The shipped text must say so, or the two will be confused. |

### Moment 4 — Lane-discovered work (expansion)

| Passage | What it requires today | Graph effect |
| --- | --- | --- |
| `SKILL.md:645-648` (skill §8, canonical) | Every final report distinguishes work completed, evidence obtained, validation performed, **findings or failures**, remaining uncertainty, uncompleted work. | **CHANGE — primary landing point.** Today a discovery leaves a lane as prose in a report file. A graph would make it a *candidate node with an edge to the node that found it*. This is the report-contract field to extend. |
| `SKILL.md:797-798` (skill §13, canonical) | "No worker authors requirements, and no worker keeps a copy of the requirement text in its own words." | **UNCHANGED, and must stay.** The lane may *propose* a node; the Coordinator authors the requirement. The graph must keep this line of ownership — a proposed node whose payload is a requirement is the exact case the rule bites on. |
| `SKILL.md:24-26` (skill §2.1, canonical — read from the shipped copy, which the record shows is not adapted there) | "Do not silently expand the assignment." | **UNCHANGED — and it is the guard rail that a graph *satisfies*.** A discovered node is an *explicit* expansion; a graph turns "silent expansion" into "declared edge". |
| Role boundaries (read from the shipped skill; no adaptation row exists for these sections, so they are the canonical text): `SKILL.md:338-340` §3.4 "The Developer should not: **Expand the task without authorization.**"; `SKILL.md:426-445` §4.6 "Do not … **Expand test scope indefinitely**"; `SKILL.md:561-565` §5.8 "**Do not expand scope without justification**." | Every role is forbidden from expanding its own assignment. | **UNCHANGED.** These are the three passages a graph-expansion rule must not contradict, and they set the default answer to the ownership question: **the Coordinator owns a discovered node until it is triaged.** |
| *shipped* `swarm-prompt.md:35-36` | "A worker lane does not spawn another generation of workers: it reports back to the Coordinator, who owns the delegation." | **UNCHANGED for delegation.** Note it says nothing about *tasks* — only about spawning. A lane may create a board task today without contradicting it, but nothing tells it to. |

---

## 3. The two expansion questions, answered

### Q1 — Where is a new task created when a lane discovers extra work?

**Nowhere in the shipped text, and not by the plugin's own board tool.** The evidence, in full:

1. **The plugin's board primitive cannot create a task.** `swarm_task`'s action enum is
   `['list', 'get', 'claim', 'complete', 'release']` — `index.js:1393-1397`. There is no `create`.
   `delete` is refused on purpose — `index.js:1457-1459`. The plugin's board tool is read-and-move only.
2. **Task creation is the host's tool, and the shipped text assigns it to the Coordinator.**
   `team_task_create` is in the live capability block — `index.js:259` — and is available to any
   agent that has it. But *shipped* `swarm-prompt.md:45-46` says "create the task with
   `team_task_create` **before dispatching**", inside the paragraph "Bound every lane you spawn",
   which is Coordinator text. The skill's §13 (shipped) says the same: "The Coordinator writes the
   task before dispatching."
3. **The worker's view does not carry the rule that promotes a discovery.** `composeWorkerPrompt`
   cuts the overlay at `WORKER_OVERLAY_CUT = '12. Swarm Orchestration'` — `index.js:100`,
   applied at `index.js:691`. The promotion rule lives in the overlay's **§12.6**
   (`prompt-overlay.md:511-512`), which is inside that cut. The worker's skill sections are
   `WORKER_SKILL_SECTIONS = ['8. Assignment and Reporting Contract', '12. Requirement Matching',
   '13. Requirement Handover']` — `index.js:111-115` — and **none of them tells a lane to create a
   task**. The worker's report contract (skill §8, `SKILL.md:645-648`) asks for "findings or
   failures" in prose.
4. **The role boundaries push the other way.** §2.1 (`SKILL.md:24-26`) "Do not silently expand the
   assignment"; §3.4/§4.6/§5.8 forbid expansion of task, test scope and review scope.

**So today's expansion path is:** a lane writes a finding into its report file
(`.agents/reports/<work-item>-<lane>.md`) and states it in its final message → the Coordinator reads
it → the Coordinator decides whether it affects a declared acceptance criterion
(`prompt-overlay.md:511-512`) → the Coordinator creates a board task with `team_task_create`
(*shipped* `swarm-prompt.md:45-49`) → the new task's `description` carries a requirement block
(skill §13) → the requirement set file is updated.

**The missing instruction is exactly one thing: nothing tells a lane it *may* propose a task.**
The mechanism exists on this host (`team_task_create` is a host tool any agent can call); the
authorisation does not.

### Q2 — Where is the dependency between tasks expressed today?

**In exactly three places, of which only one is structural.**

1. **The board's `blocked_by` → `ready`.** `blocked_by` is a creation parameter of
   `team_task_create`; the host computes `ready` from it. The plugin projects both —
   `projectTask` at `index.js:1180-1182` (`ready: task.ready === true`,
   `blockedBy: Array.isArray(task.blockedBy) ? task.blockedBy : []`) — declares them in the output
   schema at `index.js:1423-1424`, and renders them at `index.js:1449`
   (`ready: …` / `blocked by: …`).
   **But the plugin's own `swarm_task` cannot *set* a dependency**: its actions are
   list/get/claim/complete/release (`index.js:1393-1397`), and `execute` forwards only those to
   `teams.updateTask(agent, { taskId, expectedRevision, action })` — `index.js:1494-1498`. The host's
   own `team_task_update` has a `set_dependencies` action that the plugin does not surface. **A
   dependency edge is therefore creatable only through the host's `team_task_create` /
   `team_task_update`, never through the plugin's own primitive.**
2. **The brief's "Dependencies. What must land first." field** — canonical
   `swarm-prompt.md:48`, *shipped* `swarm-prompt.md:71-72`; also skill §8's field list
   (`SKILL.md:636`). **Prose only.**
3. **The policy's prose rules** — `prompt-overlay.md:253` ("Make dependencies explicit"),
   `prompt-overlay.md:430-431` ("sequential execution when a later step depends on an earlier
   decision or a shared interface"), `prompt-overlay.md:436-438` (sequence dependent work under
   coupling), `prompt-overlay.md:547-548` ("dependencies and integration are resolved").

**Nothing else encodes dependency.** The round ledger `todo_write` has no dependency field and no
`details` field (runtime note, "Requirement handover on this host"). A requirement block's `source:`
names a path or line, not a predecessor. `write_scopes` is the only *other* structural signal on a
task (`index.js:1183`, warnings at `index.js:1184`) and it encodes **conflict**, not dependency —
and it is computed by the host, not by the plugin.

**Conclusion:** `blocked_by` is the only edge type with a native home. There is no edge vocabulary
for *refines*, *conflicts with*, *supersedes*, *discovered-from*, or *blocks*; and the richer edges
that a task graph needs (R2's "richer edges have no native home today") have nowhere to live that
the plugin's own primitive can write.

---

## 4. Landing-point proposal

Three capabilities, three sets of landing points. **P** = shipped text in the canonical repo
(the user's file — the plugin is "a carrier, not an author", `docs/host-adaptation.md:9-11`).
**S** = the plugin's shipped copy. **C** = plugin code.

### Capability A — Graph-aware decomposition (design a task set against the graph)

| # | Landing point | Anchor | Cost / adaptation |
| --- | --- | --- | --- |
| A1 | **Shipped text, primary.** `prompt-overlay.md` §12.2 "When to Delegate" — replace the judgement with the graph operations (decompose along requirement blocks; type each edge; coverage check; write-scope conflict detection; critical path). | `D:\project\lazible-jcode\config\prompt-overlay.md:427-438` | §12.2 is **not** in the adaptation record (`docs/host-adaptation.md:54-63` lists §2.2.2, 2.2.3, 2.2.4, 2.2.5, §11, §12 preamble, §12.4, §12.5, §12.7, §12.8 — §12.2 is absent), so the shipped copy is the canonical text. A **host-neutral** rule can be edited in the canonical and re-synced byte-for-byte → **no new adaptation row**, but `canonicalCommit` must be refreshed (`docs/host-adaptation.md:90-95`). If the rule names a host surface the canonical cannot name, the shipped copy must differ → **new adaptation row required**. |
| A2 | Shipped text, secondary. `prompt-overlay.md` §6 — the delegation checklist gains "make dependencies explicit" as a typed-edge requirement. | `prompt-overlay.md:247-255` | Same as A1 (not an adapted section). |
| A3 | **Plugin code — read-only derivation.** `swarm_task action: list` currently returns only host fields. Derive edges from fields the host already supplies: `blockedBy` (dependency), `writeScopes`/`writeScopeWarnings` (conflict), `ready` (scheduling). **No host schema change** → satisfies R2's cost constraint. | `index.js:1435-1450` (render), `index.js:1460-1469` (execute), `index.js:1174-1187` (`projectTask`), output schema `index.js:1407-1434` | **Plugin-side only, no shipped-text change** if the derivation is described as a tool capability. If the *coordinator* must use the derived edges, the shipped text must mention them → then the surface name (`swarm_task`) must appear in that passage, and the `surfaces` column must list it (`docs/host-adaptation.md:139-141`). |
| A4 | Plugin code — a graph-aware selection surface. If a graph is to be *written*, the plugin has no home for it: `SWARM_TOOL_NAMES` (`index.js:970`) are all host-backed and `SWARM_TOOL_SERVICES` (`index.js:979-983`) binds each to a host service; the design docstring at `index.js:1190-1200` states the invariant: *"Each tool is a pass-through to one host service and never keeps state of its own."* A plugin-owned graph store breaks that invariant — it would be the bundle's first piece of state. | `index.js:970`, `index.js:979-983`, `index.js:1190-1200`, registration `index.js:1779-1798` | This is the R7 question ("where machine-written graph state lives") arriving as a *code* constraint, not only a git question. |

### Capability B — Graph-aware expansion (a lane discovers work)

| # | Landing point | Anchor | Cost / adaptation |
| --- | --- | --- | --- |
| B1 | **Shipped text, primary.** `prompt-overlay.md` §12.6 — extend `prompt-overlay.md:511-512` from "an open question becomes the coordinator's task only when it affects a declared acceptance criterion" to name the graph operation: a discovered item becomes a **candidate node with an edge to the node that found it**, owned by the Coordinator until triaged. | `D:\project\lazible-jcode\config\prompt-overlay.md:511-512` | §12.6 is **not** an adapted section (not in `docs/host-adaptation.md:54-63`) → host-neutral rule ⇒ canonical edit + re-sync, **no new row**. |
| B2 | Shipped text. Skill §8 report contract — add a field so a discovery leaves the lane as a *node proposal*, not prose. | `SKILL.md:645-648` (canonical) / shipped skill §8 (adapted — `docs/host-adaptation.md:70`) | Skill §8 **is** adapted, so editing the shipped copy requires updating that row's `bundleSha256` + `reason` and refreshing. If the rule is host-neutral, the cleaner route is: edit the canonical §8, re-sync, and the shipped §8 stays byte-identical to the canonical for the new text (the adaptation reason stays as it is, because the *host-surface* difference in that section is unaffected). |
| B3 | Shipped text — the rule that a lane does not author. Skill §13 must keep "No worker authors requirements" intact. | `SKILL.md:797-798` | Adapted section (`docs/host-adaptation.md:75`) — any edit needs a row update + refresh. |
| B4 | **Plugin code — probably none.** Task creation is the **host's** `team_task_create`, already available to every agent (`index.js:259`), and the plugin's `swarm_task` deliberately refuses `delete` and offers no `create` (`index.js:1393-1397`, `index.js:1457-1459`). **Adding a `create` action to `swarm_task` would duplicate a host tool and break the "thin pass-through" invariant.** A lane-proposed task therefore uses `team_task_create`; the graph edge needs a home, which is A4's question. | `index.js:1386-1504`, `index.js:259` | If instead the *edge* must be stored on the board, the only structural slot the host offers is `blocked_by` — and `swarm_task` cannot write it (Q2). |
| B5 | Plugin code — the client view has no place to show a graph. `client.js:94-126` renders the raw call arguments and the tool's text only. Also `client.js:9-10` still cites "the board tool, `index.js:1237`" — stale; `swarm_task` is at `index.js:1387`. | `client.js:9-10`, `client.js:94-126`, `client.js:138-140` | Comment-only fix; a graph view would be a new slot registration, covered by `test/client-registration.test.mjs`. |

### Capability C — Graph-based next-round selection

| # | Landing point | Anchor | Cost / adaptation |
| --- | --- | --- | --- |
| C1 | **Shipped text, primary.** `prompt-overlay.md` §12.1 — "assign workers the next actionable work" becomes "assign the next ready node", where readiness is computed over typed edges rather than `blocked_by` alone. | `D:\project\lazible-jcode\config\prompt-overlay.md:422-424` | §12.1 is **not** an adapted section (`docs/host-adaptation.md:54-63` does not list it) → canonical edit + re-sync, **no new row** for a host-neutral rule. |
| C2 | Shipped text. `prompt-overlay.md` §12.10 — the completion test gains a graph-consistency clause (every requirement covered by a completed node; no open edge). | `prompt-overlay.md:546-552` | Not an adapted section → same route. |
| C3 | **Plugin code.** `ready` is already projected and rendered (`index.js:1180`, `index.js:1449`). Extending `swarm_task action: list` to surface derived readiness (and derived edges) is a plugin-side change with **no host schema change**. | `index.js:1407-1434`, `index.js:1435-1450`, `index.js:1460-1469` | Plugin-side only; the shipped text names `swarm_task` in §12.8 already (`docs/host-adaptation.md:63`), so reusing that name keeps the `surfaces` column consistent. |
| C4 | Shipped text — the delegation briefing must state that the board and the graph are one plan. *Shipped* `swarm-prompt.md:51-52` already says "The plan is the shared board plus the `todo_write` round ledger; there is no separate plan object here." | *shipped* `swarm-prompt.md:51-52` | The `swarm-prompt.md` file is **one** adapted unit (see §5) — any edit re-hashes that single record row. |

### 4a. Landing points for R4's four named anchors

| R4 asks for | Landing point |
| --- | --- |
| The coordinator's task-planning rule | `prompt-overlay.md` §12.2 (canonical L427-438) + §6 (L247-255); skill §11 (L686-688) for lane file sets. |
| The delegation briefing | `D:\project\lazible-jcode\config\swarm-prompt.md:36-61` (brief fields, canonical) and the plugin's shipped copy `swarm-prompt.md:44-83`. |
| The requirement format | skill §13, canonical `SKILL.md:784-793` (`requirement` / `check:` / `source:`); shipped skill §13. A graph needs a **second** block format (node id, type, edges, owner, coverage) — either a new file under `.agents/graph/` (plugin-owned, no canonical edit) or a new skill section (canonical edit + adaptation row). |
| The plugin's tool/skill registration surface | `index.js:970` (`SWARM_TOOL_NAMES`), `index.js:979-983` (`SWARM_TOOL_SERVICES`), `index.js:1174-1200` (`buildSwarmToolDefinitions`), `index.js:1678-1690` (skill registration, `ctx.skills.register` at :1680), `index.js:1779-1798` (tool registration, `tools.register` at :1786), `index.js:1800-1837` (the prompt section; coordinator branch :1820-1828, worker branch :1829-1835). |

---

## 5. What the plugin's own checks would have to cover

`node test/run.mjs` runs **10 test suites** (`test/run.mjs:33-44`) plus the **policy self-check** as
step 11 of 11 (`test/run.mjs:81-91`, `:97`), each suite in its own process (`:56-79`).

For a **plugin-side** implementation the following must be extended, and the first four are the
ones a graph change would actually touch:

| Suite | What it would have to cover |
| --- | --- |
| `test/render-prompt.test.mjs` | That a new graph passage lands in the **Coordinator's** view and **not** in the worker's (the worker's overlay stops before §12 — `index.js:100`, `:691`). This suite already derives the worker's share from `WORKER_OVERLAY_CUT` / `WORKER_SKILL_SECTIONS` rather than from a hand-written title list — that derivation is the mechanism a new section must satisfy. |
| `test/swarm-tools.test.mjs` | The `swarm_task` contract: the action enum (`index.js:1393-1397`), the refusal of `delete` (`index.js:1457-1459`), the `expected_revision` CAS (`index.js:1484-1487`), the read-only relay for non-members (`index.js:1437-1443`), and any **new** output fields (a derived-edge or derived-readiness field) — including the shape of the result the host returns. |
| `test/gating.test.mjs` | Registration of any new primitive: the registry-throws scenario (refusal must be reported, not swallowed), the "service arrives late" scenario, and the "service never arrives" scenario. A new tool must register like the existing three. |
| `test/verbatim.test.mjs` | The canonical text's section set. A new canonical section must be pinned here, or a canonical edit is invisible to the suite. |
| `test/host-surface.test.mjs`, `test/capability-probe.test.mjs` | If any passage names a new host surface, the live capability block must probe it and the runtime note's surface map must match. |
| `test/client-registration.test.mjs` | A new client slot (e.g. a graph card) — the slot key convention is `client.js:138-140`. |
| `test/method.test.mjs` | Craft/role-method coverage if the role files change (it already enforces the "one test file per function" and the §0-framing rules over the craft files). |
| `test/encoding.test.mjs` | Byte hygiene of any new file — the known trap in this repo is a `Get-Content -Raw` round-trip turning an em dash into mojibake. |

Three mechanical rules that decide whether a new check counts at all:

- a **new suite file must be added to the `suites` array** at `test/run.mjs:33-44`, or it never runs;
- a suite must print `SUITE CHECKS: <n>` (`test/run.mjs:47`, consumed at `:63-68`) or the runner's
  totals understate the work, and an arm it did not run must print `SUITE ARM: <arm> = SKIPPED`
  (`:49`, consumed at `:70-73`) so a skipped arm never reads as a passed one (`:100-102`);
- the policy self-check (`node tools/check-policy.mjs --self`, run as step 11) must stay green — it
  fails when the shipped text no longer matches `docs/host-adaptation.json`.

Per the shared craft §2.1, every new check needs a **failure proof** (a mutated copy where the
defect makes it fail) before acceptance. A check that has never been seen fail is a claim.

### 5a. Every shipped-text edit requires a recorded adaptation — name the file and the guard

**Guard:** `tools/check-policy-sync.ps1`, driven by `tools/check-policy.mjs --self` (bundle half,
no canonical) and `npm run check:policy` (bundle vs canonical) — documented at
`docs/host-adaptation.md:80-88`. **Record:** `docs/host-adaptation.json` (24 sections: 10 in
`prompt-overlay.md`, 1 in `swarm-prompt.md`, 13 in the skill), mirrored into the **generated** table
`docs/host-adaptation.md:51-78` — the table is produced by the checker and **must not be hand-edited**
(`docs/host-adaptation.md:45-49`).

The rules a graph edit has to satisfy (`docs/host-adaptation.md:129-141`):

1. a section **nobody adapted** must be **byte-identical to the canonical** (`:132`);
2. an adapted section must be listed **with both hashes and a reason** (`:133`);
3. an **unrecorded difference**, a **stale hash**, an entry with **no reason**, and a record listing
   a section that no longer differs **all fail** (`:134-135`);
4. a renamed heading is recorded with its canonical wording in `canonicalHeading` (`:136-138`);
5. the `surfaces` column must list **exactly** the host surfaces the passage names — a listed surface
   must occur in the passage or the reason, and a surface the passage names must be listed
   (`:139-141`);
6. `-Mode Refresh` rewrites the JSON and regenerates the table, keeping existing reasons
   (`:143-146`); the canonical side is always read at the revision pinned by `canonicalCommit`
   (`:90-95`, `docs/host-adaptation.json:5`).

**Concretely, for each proposed edit:**

| Proposed edit | Adaptation obligation |
| --- | --- |
| `prompt-overlay.md` §12.2 / §12.1 / §12.6 / §12.10 / §6 — all **not** in the record | Edit the **canonical** file and re-sync the bundle byte-for-byte ⇒ **no new row**; refresh `canonicalCommit` and re-run the guard. If the shipped copy must name a host surface the canonical cannot, a **new row** (hashes + reason + surfaces) is mandatory. |
| `prompt-overlay.md` §2.2.4 / §2.2.5 / §11 / §12 preamble / §12.4 / §12.5 / §12.7 / §12.8 — **already adapted** | The edit changes that row's `bundleSha256` ⇒ the row must be re-hashed, its `reason` extended, and `-Mode Refresh` run, or the guard fails on a stale hash. If the passage gains a host surface, that surface must be added to the row's `surfaces`. |
| skill §8 / §11 / §12 / §13 — **already adapted** | Same obligation: row re-hash + reason + surfaces + refresh. Note skill §13's row is the one that carries the requirement-block format, so a graph's node format lands here or in a **new** file under `.agents/graph/` (no adaptation at all — a plugin-owned file is outside the guard's three shipped files). |
| the shipped `swarm-prompt.md` — **one** row, `docs/host-adaptation.json:141-167` | The row's `heading` is `"(preamble)"` (`:143`) and its `bundleSha256` (`:145`) covers **the whole file**, while its `reason` (`:146`) describes **only the preamble**. See the finding below. |

### 5b. Finding on the `swarm-prompt.md` record — read this before editing that file

`docs/host-adaptation.json:141-167` holds a **single** record for `swarm-prompt.md`:

- `heading`: `"(preamble)"` (`:143`) — but the file has no numbered sections, so the guard's
  splitter yields the whole file as one unit;
- `canonicalSha256` / `bundleSha256` (`:144-145`) therefore hash **the whole file**;
- `reason` (`:146`) describes **only the preamble** — "The file no longer describes itself as the
  `swarm` tool description with two `~/.jcode` override paths…";
- `surfaces` (`:147-166`) lists **18** surfaces — a list that is only explicable if the section text
  is the whole file.

Meanwhile the shipped file diverges from the canonical in at least **six** passages, not one:
model routing (*shipped* `swarm-prompt.md:10-17`), delegation surfaces (`:31-36`), spawn fields
(`:38-42`), the requirement-handover paragraph (`:44-57`), the "coordination is not reading"
paragraph (`:105-111`), and the enforcement ladder (`:126-146`) — against canonical
`swarm-prompt.md:6-9`, `:23-28`, `:25-28`, `:30-34`, `:63-91`, `:93-110`.

**Consequence for the Coordinator:** the record's hash and `surfaces` column cover the whole file
while its `reason` covers a fraction of it. An edit to the shipped `swarm-prompt.md` changes that
one row's `bundleSha256`, so the row must be refreshed regardless — but the `reason` should be
**rewritten to describe the whole-file divergence**, not just the preamble. Note also that the
guard's reason check is only "the reason is non-empty", so an under-described reason does **not**
fail the guard: it silently mislabels the divergence, which is worse than a red run for a reader
trusting the table.

---

## 6. Corrections to the brief's "known evidence"

1. **`client.js:10` stale line reference — CONFIRMED.** The comment cites "the board tool,
   `index.js:1237`"; `swarm_task` is at `index.js:1387`. Comment only, but it sits two lines above
   the description of the slot's key contract.
2. **The board implementation is wider than `index.js:1387-1487`.** The `swarm_task` definition runs
   **`index.js:1386-1504`** — name at `:1387`, output schema `:1407-1434`, render `:1435-1450`,
   `execute` `:1452-1503`. `:1487` is inside the schema.
3. **"11 suites" is 10 suites + the policy self-check.** `test/run.mjs:33-44` lists **10** test
   suites; the self-check is step 11 of 11 (`:81-91`, `:97`). The self-check prints its own counters
   and is **not** added to the `checks` total (`:95`). **I did not run the suite**, so the
   "749 checks" figure is unverified by me and was produced in an earlier round.
4. **"index.js is 1890 lines" — not re-verified.** My reads reached `:1845`; nothing contradicts
   1890.
5. **All other anchors in the brief CONFIRMED:** `index.js:51` (`inject`), `:669-676`
   (`composeCoordinatorPrompt`), `:688-708` (`composeWorkerPrompt`), `:1678-1690` (skill
   registration), `:1779-1798` (tool registration), `:1800-1837` (prompt-section registration),
   `docs/host-adaptation.md:54-77` (24 adapted passages).
6. **Addition to the host-schema note.** The *host* board schema is as stated
   (`team_task_create`: `subject`, `description`, `blocked_by`, `write_scopes`; host-managed
   `owner`, `status`, `revision`, `ready`), but **the plugin exposes a strictly narrower view**: its
   `swarm_task` offers no `create` and refuses `delete` (`index.js:1393-1397`, `:1457-1459`), and it
   cannot set `blocked_by` (Q2). The host's `team_task_update` has a `set_dependencies` action the
   plugin does not surface. **"What the plugin's board tool can do" ≠ "what the board can do"** — a
   design that says "the lane creates a task" must name `team_task_create`, not `swarm_task`.
7. **New, not in the brief:** the shipped `swarm-prompt.md` diverges from the canonical in ≥6
   passages while a **single** adaptation row — whose reason covers only the preamble — records it
   (§5b).

---

## 7. Verdicts against R3 and R4

Reported per skill §12: a verdict without evidence is `not demonstrated`.

| Requirement | Verdict | Evidence |
| --- | --- | --- |
| **R3** — task design and task expansion specified as graph operations | `not demonstrated` **for the design itself** (it is the Coordinator's deliverable and does not exist yet); **`met` for the substrate this lane owns**. | The two operations R3 names map onto pinned surfaces: *design* → `prompt-overlay.md:427-438` (§12.2 decomposition), `:247-255` (§6 delegation checklist), `:538-545` (§12.9 integration), `SKILL.md:784-785` (task = one or more requirement blocks); *expansion* → `prompt-overlay.md:511-512` (the only rule that turns a lane's report into a task), `SKILL.md:645-648` (report contract), `SKILL.md:797-798` (no worker authors requirements), `SKILL.md:24-26` + `:338-340`/`:426-445`/`:561-565` (the expansion boundaries). Each operation still needs the design: which node type is derived from which artefact, which edge type is stored where, who owns a discovered node. |
| **R4** — landing points in the shipped text are exact | `not demonstrated` **for the design's landing points** (the design does not exist yet); **`met` for the anchors and the adaptation cost of every candidate landing point**. | All four anchors R4 names are pinned: task-planning rule `prompt-overlay.md:427-438`; delegation briefing `swarm-prompt.md:36-61` (canonical) / `swarm-prompt.md:44-83` (shipped); requirement format `SKILL.md:784-793`; plugin registration surface `index.js:970`, `:979-983`, `:1174-1200`, `:1678-1690`, `:1779-1798`, `:1800-1837`. The adaptation cost of each is in §4 and §5a: which passages are already adapted (`docs/host-adaptation.md:54-77`), which need a new row, and which need only a canonical edit + re-sync. |

---

## 8. Conclusion

- The swarm's task design lives in **four** places and nowhere else: the Coordinator's decomposition
  rule (`prompt-overlay.md:427-438`), the brief field list (`swarm-prompt.md:36-61` canonical /
  `:59-81` shipped), the task-per-requirement rule (skill §13, `SKILL.md:784-785`), and the
  ownership rule (`SKILL.md:686-688`).
- Task expansion has **exactly one** rule — `prompt-overlay.md:511-512` — and it is a Coordinator
  rule that **the lane never sees**, because the worker's overlay stops before §12
  (`index.js:100`, `:691`). A lane's discovery therefore leaves as prose in
  `.agents/reports/<work-item>-<lane>.md`.
- Dependency has **one** structural carrier (`blocked_by` → `ready`), and **the plugin's own board
  primitive cannot write it** (`index.js:1393-1397`, `:1494-1498`) — richer edges have no home in
  the plugin's surface today.
- The cheapest graph landing is **read-only**: derive edges from `blockedBy`, `writeScopes` and
  `ready` inside `swarm_task` (`index.js:1174-1187`, `:1435-1450`) — no host schema change, which
  keeps R2's cost constraint satisfied. The expensive one is a **plugin-owned graph store**, which
  breaks the bundle's "thin pass-through, no state of its own" invariant
  (`index.js:1190-1200`) and is therefore R7's question arriving as a code constraint.
- A shipped-text edit is cheap when the rule is host-neutral (edit the canonical, re-sync, refresh
  `canonicalCommit`) and expensive when the passage names a host surface (new adaptation row with
  hashes + reason + `surfaces`, then `-Mode Refresh`).

## 9. Uncovered items

Named explicitly, with the reason each was not covered:

1. **Canonical `prompt-overlay.md` §2.2.1–§2.2.5 bodies (L27-149)** — only the headings were
   read. They are cited in this report only through the adaptation record
   (`docs/host-adaptation.md:56-57`), never as quotations.
2. **`runtime-note.md`** — not in the frozen target list; cited by its injected block text with no
   line numbers. The `.agents/decisions/<YYYY-MM-DD>-<slug>.md` path and the "Coordinator writes the
   requirement file before dispatching the first lane" rule come from there.
3. **The canonical `prompt-overlay.md` / `SKILL.md` working tree vs the pinned revision
   `f301fe05…`** — I did not run `git` in `D:\project\lazible-jcode`, so I cannot confirm the
   canonical working tree still matches the pinned revision the guard compares against.
4. **The bodies of skill §3.4 / §4.6 / §5.8 and §2.1** — read from the plugin's shipped skill
   (already in my context), not opened at the cited canonical lines. The adaptation record lists no
   row for those sections, so the shipped text is the canonical text there — an inference from the
   record, not a byte comparison I ran.
5. **`docs/host-adaptation.json` in full** — I read the header (`:1-12`) and the `swarm-prompt.md`
   entry (`:141-167`); the other 23 entries were counted from a grep of the `"file"` field, not read
   individually.
6. **The plugin's shipped `prompt-overlay.md` and shipped skill file** — not opened; their section
   sets were inferred from the adaptation record (which sections are adapted) and from the composed
   view's behaviour.
7. **The test suite's bodies** — only `test/run.mjs` was read (in the target list). The per-suite
   coverage claims in §5 name the suites by role, from what `test/run.mjs` shows the runner
   consumes; I did not read the ten suite files to confirm what each already asserts.
8. **The suite was not run** — the "749 checks" figure and the current green state are unverified
   by me.
9. **The host's `team_task_update` action list** — taken from the live tool schema in my session
   (`claim`, `release`, `edit`, `set_dependencies`, `complete`, `reopen`, `reassign`, `delete`), not
   read from host source; the host packages were not in scope for this lane.
10. **The `graph-memory` repository** — out of scope by instruction (the Port-Map lane owns it);
    R1's mechanism list and R6's failure modes are untouched by this report.

**Target-set change logged:** one path outside the frozen list was read —
`D:\project\dsh-plugins\dsh-swarm-workflow\swarm-prompt.md` (the plugin's shipped briefing, 146
lines). It was read because the canonical `swarm-prompt.md` is Jcode-era text while the plugin ships
an adapted copy, and the landing points are meaningless without the text the Coordinator actually
reads. No other unlisted path was opened; no new directory was entered.
