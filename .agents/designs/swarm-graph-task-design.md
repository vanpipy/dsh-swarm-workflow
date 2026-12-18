# Swarm-workflow graph task capability — design

Work item: `graph-task-capability`
Requirement set: `.agents/requirements/graph-task-capability.md` (R1–R7; this design is the answer to it)
Stage 1 requirement set: `.agents/requirements/graph-task-stage1.md` (I1–I9) ·
Stage 1 interface contract: `.agents/designs/swarm-graph-tool-contract.md`
Anchor audit: `.agents/reports/graph-design-anchor-audit.md` — 137 anchors checked: 116 confirmed, 8 wrong,
9 stale, 4 unverifiable. Every wrong anchor was corrected in this revision, and every measured number now
carries a snapshot identity (§R5).
Date: 2026-12-06 (rev. 2, after the anchor audit)

---

## 0. The design in one paragraph

The swarm already owns every artefact a task graph needs — requirement blocks, board tasks, lane reports,
decisions — but nothing connects them. The corpus prototype (R5) measured the gap on this repository's own
history — snapshot `corpus-graph.json`, 469 nodes / 2097 edges, 10 board tasks, taken 2026-12-06 14:41, and
**every measured figure in this document carries that snapshot identity**, because the corpus grows with every
report and every task: **120 of 128 requirement blocks are covered by no board task** (64 of them by neither a task
nor a report), **`blocked_by` is empty on all 10 live tasks**, **33 files carry a write claim from more than one
lane while no board scope names any of them**, and **97 discovered-work items attach to zero live tasks**.
Graph-memory
does not fix this by being a better database — it fixes it by making *edges first-class, derived, and
re-routable*. So the swarm capability is **not** a graph store. It is:

> **a derived graph over the artefacts that already exist, plus one id convention that makes the edges
> computable, plus the rule that turns a lane's discovery into a node with edges instead of prose.**

Three consequences fall out of that decision, and they are the whole design:

1. **No new source of truth.** The graph is a *projection*: board tasks + `.agents/requirements/**` +
   `.agents/reports/**` + `.agents/decisions/**` → nodes and edges, recomputed on demand. No schema change to the
   host board, no shared database, no second store to keep in sync. (This is graph-memory's lesson inverted:
   graph-memory's *node/edge* side is dead in production — `gm_nodes` 0, `gm_edges` 0 rows against 629 turn
   memories — so it is not a mechanism worth copying; its *extraction contract* and *routing* are.)
2. **One new convention, not a new vocabulary.** A requirement block gets a stable id; a board task description
   names the requirement ids it covers and the discovery it came from. Every interesting edge that has no native
   home on the board gets a *home inside the description text*, which the plugin already reads.
3. **Expansion stays with the Coordinator.** A lane never authors a task (skill §13, §2.1, §3.4, §4.6, §5.8).
   The lane produces a *discovery*; the Coordinator promotes it to a task with edges. The graph makes the
   promotion *visible* (97 unpromoted discoveries today) without giving the lane authority it must not have.

---

## R1 — Portable mechanisms, named and evidenced

Source of truth: `D:\project\graph-memory` HEAD `5841b1987c3967998818764c9d4238add5f3aa7c`, byte-identical to the
profile pin `github:adoresever/graph-memory#v1.6.0-beta.17` for all 35 shared files (verified by UTF-8-exact
hash comparison; the earlier "DIFFERS" result was a PowerShell GBK artefact).

### R1.1 Ported — three primary mechanisms

| # | Mechanism | What the swarm takes it for | Source |
|---|---|---|---|
| P1 | **Two-layer split: navigation metadata is not evidence** | The graph is an *index* that routes; it never proves. Every edge points at the artefact (`file:line`) that holds the claim. The swarm's graph answers "where do I look", never "what is true" | `src/types.ts:62-66`; `src/format/assemble.ts:99-100`; `src/types.ts:47-51` |
| P2 | **Extraction contract: one summary + outcome enum + typed relations derived only from that summary, validated fail-closed** | The swarm's node record format: an artefact becomes a node with (a) a one-line summary, (b) an outcome from a closed enum, (c) typed edges. Relations may only be derived from the artefact itself — never inferred from a different artefact's prose | `src/extractor/contract.ts:32` ("Required SPO relations derived only from summary"), `src/extractor/contract.ts:5-8`, `src/types.ts:19`, enforcement `src/extractor/extract.ts:107` |
| P3 | **RRF fusion, relevance-first** | When several signals rank candidate work (direct requirement match, dependency-ready, graph proximity), a direct hit always outranks a graph-only hit. A graph-only candidate is never promoted ahead of an exact match | `src/recaller/recall.ts:7-11`, merge `:96-139` (direct `1/(index+1)` at `:114`, graph at `:121`, graph-only `directRank = Infinity` at `:123-127`) |

### R1.2 Ported — supporting mechanisms (each with the swarm's adaptation)

| Mechanism | Swarm adaptation | Source |
|---|---|---|
| Content-hashed ids | Every derived node id is a hash of the artefact it came from, so a re-run reproduces ids and a renamed artefact gets a *new* id rather than silently inheriting an old one | `src/store/store.ts:709-720` |
| Verbatim relations | Swarm deviates deliberately: graph-memory stores free-text SPO (`src/types.ts:67-80` — `GmNavigationTriple`, `predicate: string` at `:73`; the triples array at `:113-116`), which makes coverage and dependency **uncomputable**. The swarm uses a **closed edge enum**; a relation that is not in the enum is not a relation | `src/store/store.ts:811-815` (no semantic gate) |
| Community detection (label propagation) | Port the algorithm for *grouping only*. The swarm never uses a community id as an identity | `src/graph/community.ts:78-162`; id instability `:138-143`; stable key `src/store/db.ts:518-525` |
| Personalized PageRank, teleport confined to seeds | The swarm's "expand around the task I hold" operation: the held task is the seed, the teleport mass returns to the seeds, so the expansion cannot drift off | `src/graph/pagerank.ts:116-166`, teleport-to-seeds `:155-162` |
| Community expansion with bounded fallback | Port **with** the bound. graph-memory's unbounded fallback is a fan-out bomb | `src/store/store.ts:974-1001` (unbounded fallback) |
| Relevance = max endpoint score | A candidate's score is the strongest endpoint's score, so one strong link is enough to surface a node | `src/store/store.ts:1004-1029` |
| Repeated evidence adds edge weight, never synthetic confidence | A requirement cited by many reports is *more corroborated*; the graph never invents a confidence number | `src/graph/pagerank.ts:90-114` |
| Untrusted-reference preamble | Any graph-derived material injected into a prompt is labelled reference material, not instruction | `dsh.ts:741-747`; `src/format/assemble.ts:15-31` |
| Provenance-tagged injection | Injected graph material carries its source section id, so the reader can tell graph-derived text from the user's own words | `dsh.ts:749-758` |
| Self-reference filter | The graph never proposes work the current session already did | `src/format/dsh-recall.ts:18-38` |
| Maintenance tick = graph work only | Graph maintenance never rides on a model call | `src/graph/maintenance.ts:28-47`, `dsh.ts:562-571`, cadence `dsh.ts:600-606` |
| Whole-phrase lexical fallback | If any text search is ever added, it must be whole-phrase. graph-memory's own comment is the rule: OR-ing common words "turns a fallback into another source of unrelated prompt injection" | `src/store/store.ts:1051-1068` (comment `:1058-1060`) |
| Fail-open | Kept — but **recorded**, see R6.1 | `dsh.ts:685` (takeover), `dsh.ts:769` (recall) |

### R1.3 Deliberately NOT ported — with the reason

| Mechanism | Why not | Source |
|---|---|---|
| **The second-model-call extraction pipeline** (EXTRACT_SYS prompt, `submit_result` exactly-once, retry/quarantine queue) | This is the live failure. The swarm's lane already produces a structured artefact (its report) — a second inference per turn buys a second failure mode and no information the lane did not already write. The swarm's analogue of extraction is *deterministic parsing of a format the lane writes* | `src/extractor/extract.ts:35-62`; `dsh.ts:302-380`; live stall `dsh.ts:487` writes `extraction_next_retry_at = null`, 8 pending rows with `502 … api.minimaxi.com (ENOTFOUND)` and `503 acp-proxy … upstream circuit open` |
| **Host conversation-surface machinery + shared SQLite** | It is the *host's transcript*, not a graph: it owns the model-facing historical projection and makes no LLM call. The swarm must not own the transcript, and must not share a database (the shared store was swept by an unrelated workload on 2026-12-06) | `dsh.ts:650-653`, `dsh.ts:774-780`; `dsh.ts:237` (shared DB path) |
| SQLite schema + 16 migrations | The swarm's graph is derived and has no persistent schema | `src/store/db.ts:34-72` |
| Compaction / turn-projection hooks | Host transcript concern | `dsh.ts:46-54`, `dsh.ts:650-653` |
| LLM-extraction dependency as a runtime dependency | Same as the extraction pipeline refusal | `src/extractor/extract.ts:35-62` |
| Host-side recall as a user-role turn **inside a lane** | A lane's brief must stand alone; injecting recalled prior work into a lane's context re-creates the "another model's one-liner" trust problem. See R7(b) | `dsh.ts:749-763`, `src/format/dsh-recall.ts:5-10` |
| OpenClaw-era adapter surface | Not this host | `index.ts:278-304`, `index.ts:308-509` |
| The six `gm_*` user-facing tools | The swarm gets one purpose-built read-only tool (P1), not a memory API surface | `dsh.ts:830-963` |
| The `gm_communities` table itself | Never written by the runtime — no `INSERT INTO gm_communities` exists in `src/`; 0 rows is *normal* for v1.6.0-beta.17, not damage | `src/store/db.ts:504-515` |
| The vector / embedding layer | The swarm's graph is structural: edges and ids, no embeddings, no vector store | `src/store/db.ts:153-182`, `src/engine/embed.ts:34-145` |

---

## R2 — Task-graph model over existing artefacts

**Rule: every node is derived from an artefact that already exists. No node exists because someone stored it.**
The host board schema (`team_task_create`: `subject`, `description`, `blocked_by`, `write_scopes`) is **not**
changed — R2 forbids that unless justified, and it is not justified, because the description text can carry
every edge the board lacks (the swarm-prompt already requires the description to carry requirement + check +
source).

### R2.1 Node types (8) — each derived from an existing artefact

| Node type | Artefact it is derived from | Id form | Corpus count |
|---|---|---|---|
| `work_item` | `.agents/requirements/<work-item>.md` | `wi:<slug>` | 13 |
| `requirement` | one requirement block inside a work-item file **or** inside a board task description | `req:<work-item>:<local-id>` | 128 |
| `task` | a live board task | `task:<board-id>` | 8 |
| `ghost_task` | a task id cited by a report but absent from the live board — work that was claimed and never tracked | `ghost:<work-item>:<slug>` | 55 |
| `report` | `.agents/reports/<work-item>-<lane>.md` | `rep:<path>` | 77 |
| `discovered_work` | a follow-up marker inside a report | `disc:<report>#<n>` | 97 |
| `decision` | `.agents/decisions/<YYYY-MM-DD>-<slug>.md` | `dec:<date>-<slug>` | 9 |
| `file` | a repository path touched by a task or report | `file:<path>` | 79 |

`ghost_task` is a deliberate type, not a bug category: the corpus shows **53 task ids cited by reports that the
board never had** (97 dangling `produced_by` edges). Naming them keeps "the lane says it did X" separate from
"the board tracks X" instead of silently merging them.

### R2.2 Edge types (11) — a closed enum, each with its storage and how it is read

| Edge | From → To | Where it is stored | Native home? |
|---|---|---|---|
| `contains` | `work_item` → `requirement` | the block structure of the requirement file | yes (file) |
| `covers` | `task` → `requirement` | `covers:` id tokens in the board task description | **no** — description text |
| `depends_on` | `task` → `task` | board `blocked_by` | **yes** (board) — but the plugin cannot write it today |
| `conflicts` | `task` ↔ `task` | *computed* from overlapping write scopes / report ownership claims; never stored | no (derived) |
| `writes` | `report` → `file` | report prose ("changed X") — an upper bound | no (prose) |
| `owns` | `report` → `file` | the explicit ownership line ("Files owned and written: …") — the exact claim | no (prose) |
| `produced` | `report` → `task` | report prose ("produced task-7") | no (prose) |
| `evidenced_by` | `requirement` → `report` | the requirement block's `source:` pointer | partly (the pointer) |
| `discovers` | `report` → `discovered_work` | the follow-up marker | no (marker) |
| `promoted_to` | `discovered_work` → `task` | the `discovers:` token in the promoting task's description | **no** — description text |
| `informs` | `decision` → `task` / `report` | decision file body mention | no (prose) |

`references` (887 edges in the prototype) is deliberately **not** in the enum: it is an unbounded text-mention
edge and is kept as advisory provenance only. It never counts toward coverage, dependency or conflict.

**The prototype's own names, and the mapping to this enum.** The corpus builder names its edges after what it
derives (`satisfies` = requirement → task, `produced_by` = task → report); the shipped tool must speak the names
in this table, because the enum is the contract a reader checks. The mapping lives in one place in the prototype
(`EDGE_VOCABULARY` in `.agents/graph/graph-ops.mjs`) and is emitted with every answer, so an edge can always be
walked back into `corpus-graph.json`:

| Design name | Prototype name | Note |
|---|---|---|
| `contains` | `contains` | — |
| `covers` | `satisfies` | **inverted**: the design runs task → requirement, the prototype requirement → task |
| `depends_on` | `depends_on` | — |
| `writes` | `writes` | — |
| `owns` | `owns` | the exact ownership claim |
| `produced` | `produced_by` | the design's arrow runs report → task |
| `evidenced_by` | `evidenced_by` | — |
| `discovers` | `discovers` | — |
| `informs` | `informs` | — |
| `conflicts` | *computed, never stored* | the conflicts operation derives it |
| `promoted_to` | *computed, never stored* | the expansion operation derives the candidates |

Prototype-only and advisory: `references` (887 edges), prototype `covers` (report → requirement; the design
reserves the name for task → requirement) and `produces` (task → report derived from `write_scopes`).

### R2.3 The two edges with a native home, and the gap between them

`depends_on` has a native home — the board's `blocked_by`. It is also **the one structural edge the plugin
cannot write**: `swarm_task`'s action enum is `['list','get','claim','complete','release']`
(`index.js:1393-1397`) and it relays only those five to `teams.updateTask` (`index.js:1494-1498`). The *host*
does expose `team_task_update` with `set_dependencies` — the plugin simply does not surface it. So on the live
board `blocked_by` is empty on all 8 tasks, and the plugin could not have set it even if the Coordinator had
tried. **This is the cheapest high-value fix in the whole design: surface the host's existing
`set_dependencies` in `swarm_task`.**

#### R2.3.1 What the host's `set_dependencies` actually guarantees (read from the packaged host, 2026-12-06)

The host source was read out of the packed runtime — `D:\software\dsh\resources\app.asar` →
`dsh/node_modules/@deepseek-ai/dsh-experimental-agent-team/lib/**` and
`dsh-experimental-tool-agent-team/lib/index.js`. This matters because it fixes the *exact* contract the plugin
must satisfy, instead of guessing it:

| Fact | Evidence |
|---|---|
| The host service implements `set_dependencies` and requires a blocker list | `dsh-experimental-agent-team/lib/index.js:1314-1321` — `case "set_dependencies": authorizeOwner(); if (request.blockedBy === void 0) throw new TeamError("set_dependencies requires blocked_by", "TEAM_INVALID_ARGUMENT"); next = { ...current, blockedBy: this.dependencies(request.blockedBy, state, current.id) };` (same case at `lib/types/task-board.js:139-143`) |
| The service field is camelCase, the tool parameter is snake_case | service `request.blockedBy` vs tool `blocked_by`, mapped at `dsh-experimental-tool-agent-team/lib/index.js:516` (`blockedBy: args.blocked_by.map(TeamTaskId)`) |
| The plugin's relay forwards no blocker list, so relaying the action verbatim would throw | `index.js:1494-1498` — `teams.updateTask(agent, { taskId, expectedRevision, action })` |
| The host rejects self-block, duplicate blocker and missing/deleted blocker | `lib/index.js:1384-1396` → `TEAM_TASK_DEPENDENCY_CYCLE` / `TEAM_INVALID_ARGUMENT` / `TEAM_TASK_NOT_FOUND` |
| The host rejects **cycles** graph-wide, on every transition | `lib/types/task-graph.js:21-61` (`assertTaskGraphCandidate`, violations `cycle`/`duplicate`/`missing`), called at `lib/index.js:1374` |
| `claim` is gated on readiness: every blocker must be `completed` | `lib/types/task-view.js:19` — `task.blockedBy.every(id => state.tasks.find(c => c.id === id)?.status === 'completed')` |
| `edit`/`set_dependencies`/`complete`/`reopen`/`release`/`delete` need owner-or-Lead; `reassign` is Lead-only; `delete` refuses a task that still blocks another | `lib/index.js:1272-1369` (`authorizeOwner()`, `TEAM_TASK_HAS_DEPENDENTS`) |

Two consequences the design now relies on:

1. **The plugin's mapping is `blocked_by` (tool) → `blockedBy` (service)**, added to the relay alongside the
   existing CAS field. The plugin must keep its own `expected_revision` check (`index.js:1484-1487`) and its
   non-member read-only guard (`index.js:1488-1491`) in front of the host's `authorizeOwner()` — the host's guard
   is weaker for a plugin relay because the plugin relays with the *caller's* agent identity.
2. **The board guarantees `blocked_by` is a DAG.** So `critical_path` over board edges may assume acyclicity;
   the graph tool only has to detect cycles in the *requirement-file* edges it derives itself — a different
   problem, with a different check, and one the design must not conflate with the board's.

`covers` and `promoted_to` have no native home at all — the board carries `subject`, `description`,
`blocked_by`, `write_scopes` and nothing else. They are therefore carried as **id tokens inside the
description**, which is exactly where the requirement block already lives:

```
requirement: req:graph-task-capability:R1
check: a table with one row per mechanism; every row has a source citation
source: .agents/requirements/graph-task-capability.md R1
covers: req:graph-task-capability:R1, req:graph-task-capability:R2
discovers: disc:corpus-graph-findings.md#1
```

The prototype already proved this works with no schema change: *"a `satisfies` edge appears only if the task
text names the id (otherwise it shows up uncovered — exactly finding 1)"*. The consequence is the point of the
whole design: **an uncovered requirement is now visible instead of invisible.**

### R2.4 The requirement id (the one new artefact convention)

Today a requirement block has no id of its own. In the canonical skill, §13 makes the *todo* the requirement's
identity — "A worker cites the requirement as `<todo id>`"
(`D:\project\lazible-jcode\config\skills\swarm-engineering\SKILL.md:804-805`) — and the block format is
requirement / `check:` / `source:` (`:789-793`). The DSH-adapted copy moves the carrier from the todo to the
board task (`skills/swarm-engineering/swarm-engineering.md:803-807`, format block `:814-818`) but keeps the rule:
**the requirement's identity is the carrier's id.** That works only while the 1:1 rule holds — and it does not:
the corpus has 128 requirement blocks against 10 board tasks, and every requirement set except
`plugin-orientation.md` never reached the
board.

The design adds one optional line to the block, written by the Coordinator:

```
id: R1
```

scoped to its work item, so the global id is `req:<work-item>:<local-id>`. Why a written id rather than a
derived one: a derived id (ordinal, or content hash) is unstable under reordering and unreadable in a
description (`covers: req:wi:3` or `covers: req:wi:8f2c…`); a written id is stable, human-checkable, and
citable in a brief. Stability is then *verified* by hash, not assumed: the graph records the block's content
hash next to its id, so an id that moves to different text is flagged as a drift, not silently accepted.

**The namespace is not optional — the corpus proves it.** The prototype measured **7 ambiguous local ids over
28 occurrences**: `R1` names five different requirements (`.agents/requirements/dsh-policy-adaptation.md:80`,
`fix-cold-boot-and-doc-drift.md:13`, `fix-policy-resync.md:8`, `graph-task-capability.md:13`,
`plugin-orientation.md:10`), `R2` five times, `R3` five, `R4` four, and `R5`/`R6`/`R7` three each. The eight
`covers` edges that exist today are unambiguous only because all eight come from one work item
(`plugin-orientation.md`). A `covers` edge keyed by the bare local id would therefore merge five unrelated
requirements into one. **The edge must carry the work item, or the id must be namespaced per work item — and
the namespace is what `req:<work-item>:<local-id>` provides.** The prototype reports the ambiguous ids
explicitly (`ambiguousIdCount`), so a set that introduces a collision is visible instead of merged.

---

## R3 — Task design and task expansion as graph operations

### R3.1 Design operation — "design the task set against the graph"

**Actor:** Coordinator, before the first dispatch.
**Inputs:** a work item's requirement blocks (`req:<wi>:<n>` + their `check:`/`source:`), the current board,
the repository's file inventory.
**Output:** a task set — each task with its `covers` tokens, its `blocked_by` edges, its write scope, and a
coverage/conflict report.

Steps, each a named operation:

| # | Operation | Rule | Fails when |
|---|---|---|---|
| D1 | **Decompose** | One task per *deliverable*, and each task covers ≥1 requirement id (skill §13's one-task-per-requirement is the target; the deviation must be visible, not silent) | a task covers no requirement id → D4 flags it |
| D2 | **Type the edges** | `covers` from the id tokens; `depends_on` from explicit `depends_on:` tokens in the requirement block **plus** the board's `blocked_by`; `conflicts` *computed* from overlapping write scopes and from report ownership claims | a dependency edge has no source token → it is not an edge, it is a guess |
| D3 | **Compute the critical path** | Longest chain in the `depends_on` DAG, with the gating task named **and the weight behind it** — how many requirement blocks, lane reports and downstream work items the gate holds up | a cycle → the DAG is rejected, not sorted |
| D4 | **Coverage check** | Every requirement id is covered by ≥1 task; every task covers ≥1 requirement; every `ghost_task` is either a real board task or an acknowledged abandonment | uncovered requirement, orphan task, or unacknowledged ghost → D4 reports them as a list, by id |
| D5 | **Conflict check** | Pairs of tasks whose write scopes intersect — **by prefix, not only by equality** — plus files that two *different* lanes claim | an intersection → the pair is sequenced (`depends_on`) or the scopes are split |
| D6 | **Assign** | Each task's write scope is the union of the files its requirement blocks name | a scope that is a directory prefix that two tasks share → narrow it to files |

Why D4 and D5 matter, measured on this repository's own corpus:

- D4 on the corpus: **120 of 128 requirement blocks are covered by no board task; 64 of them by neither a task
  nor a report; `task-5/6/7/8` satisfy no requirement** (the Coordinator wrote requirement blocks and lanes, but
  nothing bound a block to a task — including this work item's own). Snapshot: 469 nodes / 2097 edges, 10 board
  tasks, 2026-12-06 14:41.
- D5 on the corpus: the live board shows **1 collision** (task-8 × task-9, a directory-prefix pair over
  `.agents/graph/`), and all 12 of its declared scopes name a `.agents/` artefact — **no board task ever declared a
  scope on a real repository file**. The corpus shows **33 files that carry a write claim from more than one
  lane** — `index.js` 28, `prompt-overlay.md` 27, `runtime-note.md` 22, `README.md` 21, `swarm-prompt.md` 18
  — and **none of them was in any board scope**. Four files carry an exact two-lane ownership claim:
  `test/gating.test.mjs` (`.agents/reports/adjust-skill-sync.md:7` vs `.agents/reports/adjust-syncfail.md:98`),
  `swarm-prompt.md` (`dsh-policy-adaptation-briefing-lane.md:4` vs `fix-briefing-and-runtime-note.md:7`),
  `skills/swarm-engineering/swarm-engineering.md` (`dsh-policy-adaptation-skill-lane.md:4` vs
  `fix-skill-headings.md:7`), `tools/check-policy-sync.ps1` (`adjust-guard.md:5` vs `fix-guard-in-bundle.md:304`).
  The collision that actually matters — two lanes owning one file across two campaigns — is invisible to any
  single board, because the earlier board is gone. A derived graph over the reports recovers it.

#### R3.1.1 Four findings the operations prototype added (task-9, `.agents/reports/graph-ops-prototype.md`)

The prototype (`node .agents/graph/graph-ops.mjs <op>`, five ops, JSON on stdout, every answer carrying
`degraded` + `degradedReason` + `degradationChecks[]` + `vocabulary` + `inputs` + a `denominator` beside every
count) was run over this repository's own corpus — now 469 nodes / 2097 edges, 10 board tasks. Four findings
came out of it that the design above did not anticipate; three of them change the rules.

| # | Finding | Measured | What it changes |
|---|---|---|---|
| **N1** | **Requirement ids are not unique keys.** `R1` names five different requirements; `R2` five; `R3` five; `R4` four; `R5`/`R6`/`R7` three each | 7 ambiguous ids over 28 occurrences | The `covers` edge **must** carry the work item. The namespace `req:<work-item>:<local-id>` (§R2.4) is not cosmetic — without it five requirements merge into one. The graph reports `ambiguousIdCount` so a new collision is visible |
| **N2** | **The critical path's middle gate is an empty node.** `wi:verification-campaign` has 0/7 blocks covered by a task, 0/7 evidenced, 0 reports of its own — yet it is the hinge of the only chain | the chain is `wi:dsh-capability-gap-fixes → wi:verification-campaign → wi:swarm-plugin-consistency-fixes`, resting on one prose citation (`.agents/requirements/dsh-capability-gap-fixes.md:109`), while the last node gates 29 blocks + 12 reports | D3 must report **the weight behind a gate** (blocks, reports, downstream work items) and **flag a gate with no artefacts of its own** — a chain that rests on one citation is a claim, not a structure |
| **N3** | **Half the promotion queue is boilerplate, and `promoted_to` has never been exercised** | 45 heading + 3 bare-marker discovery nodes out of 97 (49.5%): `.agents/reports/adjust-craft.md:477` "## Not covered", `adjust-skill-sync.md:216`, `adjust-syncfail.md:343`, `audit-summary.md:136`, `orientation-validation.md:91/138/180` "**Open items.**" — only 49 carry real work; `promoted: 0` | The expansion operation must **classify each discovery by shape** and report the boilerplate share next to the queue, or it hands the Coordinator 49 headings dressed as work. And §R3.2's promotion mechanism has **no instance in this corpus** — it is specified, never exercised, and must be labelled as such until it is |
| **N4** | **The scope conflict is prefix-shaped, and the scopes are under-declared.** The one live intersection (task-8 × task-9) is a *directory-prefix* pair sharing `.agents/graph/corpus-graph.json`, invisible to an equality check; and `task-5`'s prose names `.agents/reports/graph-memory-swarm-integration.md` while its `write_scopes` declares only `graph-memory-double-confirmation.md` | `scopeIntersectionCount 1` (`kinds=prefix`); `undeclaredScopeWrites: 1` | D5 computes **prefix intersections** and D6 must treat a declared scope as a **claim to verify**: a scope that does not name the file the lane wrote is an under-declaration, reported as such |

### R3.2 Expansion operation — "a discovery becomes a node with edges"

The shipped text has exactly one expansion rule: shipped `prompt-overlay.md:521-522` (canonical `:511-512`; §12.6, "An open question in a
lane's report becomes the coordinator's task only when it affects a declared acceptance criterion") — and it is
in the overlay section the **worker view never receives** (cut at `WORKER_OVERLAY_CUT = '12. Swarm
Orchestration'`, `index.js:100`, applied `index.js:691`; the worker receives only skill §8, §12, §13 —
`index.js:111-115`). So today the *mechanism* exists and the *authorisation* does not: a lane's discovery has
no defined path to a task, and `swarm_task` has no `create` action.

The design gives discovery a two-step, two-actor shape:

**Step 1 — the lane records a discovery (node, no authority).**
The lane's report carries the discovery in a fixed, machine-parseable shape (the format lands in skill §8's
report contract, shipped `skills/swarm-engineering/swarm-engineering.md:649-653` (the range `:645-648` is "If essential information is missing…"), which currently asks for findings in
prose). The graph derives a `discovered_work` node with a `discovers` edge from the report.

**Step 2 — the Coordinator promotes it (node → task, with edges).**
The Coordinator — never the lane (`D:\project\lazible-jcode\config\skills\swarm-engineering\SKILL.md`: §13 "No
worker authors requirements", `:797-798`; §2.1 "Do not silently expand the assignment", `:24-26`; §3.4 Developer
Boundaries "Expand the task without authorization", `:338-341`; §4.6 Tester Boundaries "Expand test scope
indefinitely", `:439-447`; §5.8 Reviewer Boundaries "Expand scope without justification", `:561-568`) — creates
a board task through the host's `team_task_create`:

- `subject` — the discovery, as a one-line deliverable
- `description` — requirement block (`id:`, `check:`, `source:`) **plus** `covers:` tokens **plus**
  `discovers: disc:<report>#<n>` — the `promoted_to` edge
- `blocked_by` — the task that produced the discovery (the `depends_on` edge) — **and this is where the
  plugin's missing `set_dependencies` surface blocks the plugin path; the Coordinator has it via the host**
- `write_scopes` — the files the promoted task owns

**The token has two spellings, and the reader accepts both.** The design's form is
`disc:<report>#<n>` — the report file and the line the discovery sits on. The derivation's own node id is
`discovered:<file>:<line>`, and that is the form the graph prints back in every answer. Both resolve onto the
same node: the reader normalises the report file and the line, then looks the discovery up
(`parseDiscoveryToken`, `resolveDiscoveryNode`, rule `R-PROMOTED-TO` in `tools/task-graph/derive.mjs`). A
token that names no discovery is **recorded as unresolved** in `findings.promotions` — it never becomes an
invented edge, and the expansion answer reports the unresolved count beside the promoted one.

Why two spellings: the design's form is what a human or a Coordinator writes, because it is short and it says
what was discovered. The node id is what the graph emits, because it is what every other edge already refers
to. A writer may use either; the reader must not make the writer guess which one it wants. (Measured
2026-12-06: a one-task probe board carrying `disc:adjust-craft.md#477` and one carrying
`discovered:adjust-craft.md:477` each derive one `promoted_to` edge onto the same discovery, and a token
naming nothing derives zero edges and one unresolved entry.)

**Board effect:** one new task, one `promoted_to` edge, one `depends_on` edge, and the discovery leaves the
"unpromoted" bucket. The graph's expansion query (`swarm_graph action: expansion`) reports what is still
unpromoted, so a discovery cannot be lost by being written in prose.

**Why this is the shape, not another:** the corpus says **97 discovered-work items attach to 0 live tasks**,
**53 task ids cited by reports are absent from the board** (97 dangling `produced_by` edges), and **19 reports
belong to no work item**. The information was never lost — it was written down in a form nothing could route.

**The expansion rule needs a bound.** graph-memory's community expansion has an unbounded fallback
(`src/store/store.ts:974-1001`) — a fan-out bomb. The swarm's bound: a lane may report discoveries, but the
*graph* never auto-creates tasks, and the promotion queue is capped per round so one rich lane cannot flood the
board.

---

## R4 — Landing points, exactly

### R4.1 Shipped text (the user's canonical text at `D:\project\lazible-jcode\config`)

**Two files, two line numbers — do not mix them.** *Canonical* = `D:\project\lazible-jcode\config\`:
`prompt-overlay.md` (552 lines), `swarm-prompt.md`, `skills/swarm-engineering/SKILL.md` (862 lines; the canonical
skill file is named `SKILL.md`, not `swarm-engineering.md`). *Shipped* = the plugin's own copy in
`D:\project\dsh-plugins\dsh-swarm-workflow\`: `prompt-overlay.md`, `swarm-prompt.md`,
`skills/swarm-engineering/swarm-engineering.md` (889 lines). The shipped skill is ~23 lines longer because the
carrier moved from the todo to the board task, so the same section sits at a different line number in each.
Every row below names which file it means.

| Capability | Lands in | Anchor | Edit cost |
|---|---|---|---|
| Decomposition into typed edges, write scopes, coverage + conflict check | `prompt-overlay.md` §12.2 | `prompt-overlay.md:427-438` | §12.2 is **not** an adapted section → edit the canonical file, re-sync the bundle byte-for-byte, **no new row** in `docs/host-adaptation.json`, refresh `canonicalCommit` (`docs/host-adaptation.md:90-95`) |
| The same, as a checklist item | `prompt-overlay.md` §6 | `:247-255` (":253" = "Make dependencies explicit") | not adapted → canonical edit + re-sync |
| The promotion rule (discovery → task, with edges) and who owns it | `prompt-overlay.md` §12.6 | shipped `:521-522` (canonical `:511-512`) | not adapted → canonical edit + re-sync |
| Next-round selection = the graph's frontier, not a re-read of the reports | `prompt-overlay.md` §12.1 / §12.10 | `:422-424`, `:546-552` | not adapted → canonical edit + re-sync |
| Requirement id line (`id:`) in the block format; the worker cites `req:<wi>:<id>` | canonical `config/skills/swarm-engineering/SKILL.md` §13 (`:778-806`; format block `:789-793`; "No worker authors requirements" `:797-798`; citation rule `:804-805`) → shipped `skills/swarm-engineering/swarm-engineering.md` §13 (`:801-823`; format block `:814-818`) | canonical `:778-806`, shipped `:801-823` | **adapted** section → re-hash the row, update the reason, list the surfaces, re-run `-Mode Refresh` (`docs/host-adaptation.md:143-145`; the guard rules at `:129-141` are **five**, not one) |
| How a lane records a discovery (machine-parseable shape) | canonical `config/skills/swarm-engineering/SKILL.md` §8 "Assignment and Reporting Contract" (`:630`; report content requirements `:645-648`) → shipped `skills/swarm-engineering/swarm-engineering.md` §8 (report contract `:649-653`) | canonical `:630`, `:645-648`; shipped `:649-653` | adapted → row refresh |
| The delegation briefing: brief fields gain "requirement ids covered" and "write scope" | canonical `swarm-prompt.md:36-61` → shipped `swarm-prompt.md:59-81`; the requirement handover is shipped `:44-57` | shipped `:59-81` | **adapted** → row refresh — **and see R4.3, the existing row must be fixed first** |
| Requirement handover unchanged | canonical `swarm-prompt.md:30-34` → shipped `swarm-prompt.md:44-57`; canonical skill §13 `:778-806` → shipped skill §13 `:801-839` | see the two-file note above | unchanged by design: the id line is additive, the three-line block format survives |

### R4.2 Plugin side (`D:\project\dsh-plugins\dsh-swarm-workflow`)

| Change | Where | Note |
|---|---|---|
| **New read-only tool `swarm_graph`** — derives the graph from the board + `.agents/` artefacts and answers `coverage`, `conflicts`, `critical_path`, `frontier`, `expansion` | register next to the three primitives at `index.js:1779-1798`; tool-definition assembly `index.js:1204`; `projectTask`-style projection beside `index.js:1174-1187` | **no state of its own** — it re-derives on every call, so the "thin pass-through, no state" property (`index.js:1190-1200`) is preserved. Degrades loudly: no board → `degraded: "board unavailable"`; no `.agents/` → `degraded: "no workspace artefacts"`. **The registration rule and the answer's shape changed in the consistency audit — see §R4.2.1a** |
| **`swarm_task` gains `set_dependencies`** | action enum `index.js:1393-1397`; relay `index.js:1494-1498` | surfaces the host's existing `team_task_update` `set_dependencies`; keeps `expected_revision` CAS (`index.js:1484-1487`) and the read-only authority model for non-members (`index.js:1293-1327`). **Mapping: new tool parameter `blocked_by` (snake_case, like the host tool) → service field `blockedBy` (camelCase) in the relay**, because the host's `set_dependencies` case throws `TEAM_INVALID_ARGUMENT` ("set_dependencies requires blocked_by") when the list is absent (`dsh-experimental-agent-team/lib/index.js:1314-1321`). The host already validates the blockers (self-block / duplicate / missing → `TEAM_TASK_DEPENDENCY_CYCLE` / `TEAM_INVALID_ARGUMENT` / `TEAM_TASK_NOT_FOUND`, `lib/index.js:1384-1396`) and the whole graph (cycles → `TEAM_TASK_DEPENDENCY_CYCLE`, `lib/types/task-graph.js:21-61`), so the plugin adds no validation of its own — it surfaces the host's error text unchanged |
| **The extractor ships with the plugin** | `tools/` beside `tools/check-policy.mjs` | the corpus prototype lives in `.agents/graph/` and would be deleted by `git clean -fd`; the *shipped* extractor belongs in the package, the *output* stays a cache |
| **Prompt section** — one paragraph telling the Coordinator the graph exists, what the ids are, and that expansion is the Coordinator's | `index.js:1800-1837` (order 8000), the Coordinator-only view (`index.js:669-676`) | workers must not receive it (worker cut at `index.js:691`) |
| **Tests** | `test/run.mjs:33-44` (a new suite file must be added to `suites` or it never runs); `render-prompt.test.mjs` (new passage → Coordinator view, not worker view), `swarm-tools.test.mjs`, `gating.test.mjs`, `verbatim.test.mjs`, `host-surface.test.mjs`/`capability-probe.test.mjs`, `client-registration.test.mjs` | every new check needs a failure proof; print `SUITE CHECKS: <n>` (`test/run.mjs:47`, `:63-68`) and `SUITE ARM: … = SKIPPED` (`:49`, `:70-73`) |

### R4.2.1 Two decisions Stage 1 had to make

**Which host service `swarm_graph` waits for — REVERSED by the consistency audit (2026-12-06).** Every primitive in
this bundle waits for the tool registry *and* for the host service behind it (`index.js:2050-2054`), and the promise
of that rule is that the prompt never advertises a primitive the host can only fail at. Stage 1 first registered
`swarm_graph` under `agentTeams`, on the reasoning that the board carries the dependency edges, the task↔requirement
edges and the write scopes, so a host without a board has no `frontier`, no `conflicts` and no board-backed
`coverage`. The tool audit rejected that reasoning (finding O2): the graph derives itself from the workspace's
artefacts and reads the board only as a bonus, so gating it on the board service took the whole capability away from
a host without teams — and the plugin's own `teams === undefined` branch was unreachable code. The tool now waits for
the **tool registry alone** (`index.js:994-1005`, `swarm_graph: 'tools'`), and the board's absence is reported as
degradation (`board unavailable: …`) instead of as a missing tool. The second registration rule is not a wart: one
tool is not a pass-through, and the note says so.

**Whether the graph answer is charged to the read budget.** It is. The policy's coordination-call exemption list
(`prompt-overlay.md`, §2.2.2) names the delegation and bookkeeping surfaces, and a graph query is neither: it is a
read of the workspace's own artefacts, so it costs a read call like any other read. The alternative — extending the
exemption list — would edit the user's canonical policy text inside a stage scoped to the plugin, so it is a Stage 2
question and the user owns it. The decision is recorded in
`.agents/decisions/2026-12-06-stage1-graph-tool-is-a-read.md`, and requirement I10 holds the plugin's own text to
it: the note names `swarm_graph` as this bundle's own tool, and the note's surface list — the list of the **host's**
surfaces, each of which replaces a Jcode surface — stays exactly the four the policy exempts.

### R4.2.1a What the consistency audit changed after Stage 1

The tool audit (`.agents/reports/tool-consistency-orthogonality-audit.md`, 9 consistency findings + 6 orthogonality
findings) found four things Stage 1 got wrong. All are fixed; the full list and the failure proofs are in the
audit report and `.agents/reports/tool-stage2-audit-fixes.md`.

| Finding | What was wrong | What it is now |
|---|---|---|
| O2 | `swarm_graph` was gated on the board service it only partly needs | registered on the tool registry alone; the board is optional and its absence is reported |
| C7 | the authority model was visible in `swarm_task` and invisible in `swarm_graph` | the answer publishes `relayed` and `authority`, read through the same `boardAuthority` relay |
| C6 | the graph's output schema was loose where the other three tools are strict | eleven declared keys; `degradationChecks` is a list of `{check, ok, detail}`; `resultKeys` names the payload's keys |
| C2 | "ready" meant two things | the module now states the board's own rule in `result.readyMeaning` (the code always matched the board; the module's *note* did not) |

Two more findings were taken in the same round because they were one-line fixes to the same surface: C1 (the board
answer publishes `ownerName` beside `owner`, because the host's own tools use that name) and C5 (the board list
gained the host's own filters `status` / `owner` / `ready` and the paging `cursor` / `limit` / `nextCursor`).

### R4.2.2 Where the Stage 1 code actually landed

The line numbers above are the anchors the anchor audit verified, and they are the lines of the tree *before*
Stage 1 was implemented. The implementation moved them; these are the lines the code occupies **after** the
consistency-audit fix round of 2026-12-06.

| What | Was | Is |
|---|---|---|
| `SWARM_TOOL_SERVICES` | `index.js:979-984` | `index.js:994-1005` (four tools; `swarm_graph: 'tools'` — the audit's O2 fix) |
| `SWARM_TOOL_NAMES` | `index.js:970` | `index.js:978` (four names, in definition order) |
| the lazy module loader | — | `index.js:1275-1283` (`loadTaskGraph`, one message on failure, never a load-time break) |
| the tool-definition assembly | `index.js:1204` | `index.js:1227` |
| the `swarm_task` definition | `index.js:1386-1518` | `index.js:1431` (name), `set_dependencies` in the enum, `blocked_by` parameter, the `blockedBy` relay, the list filters and the paging |
| the `swarm_graph` definition | — | `index.js:1617` (name); the five ops, the eleven-key answer, the live board read through the relay, the root resolution |
| the `swarm_child` definition | — | `index.js:1777` |
| the registration loop | `index.js:1779-1798` | `index.js:2050-2072` (the graph waits for the registry alone) |
| the prompt section | `index.js:1800-1837` | `index.js:2075` |
| the plugin's own prose | `runtime-note.md:82-83` | `runtime-note.md:82-83` (four bundle tools), the `swarm_graph` bullet in the Coordinator's section **and** in the worker's section (the audit's C3 fix), and the board-precedence line (O1) |
| the new suite | — | `test/swarm-graph.test.mjs`, registered at `test/run.mjs:33-44` (twelve steps now) |


### R4.3 One defect to fix before any of this lands

`docs/host-adaptation.json:141-167` records the shipped `swarm-prompt.md` as **one** row with heading
`"(preamble)"`, a `bundleSha256` over the **whole file**, and a reason that describes only the preamble — while
the file diverges in **ten** places. Its `surfaces` list has 18 entries, which only makes sense for a whole-file
section. The guard checks **five** things (`docs/host-adaptation.md:129-141`): a non-empty reason, unchanged
shipped surfaces, an unchanged shipped hash, an unchanged canonical source, and no new rows — **none of which
notices that one row covers ten passages**, so the divergence is silently mislabelled. Any edit to the shipped
`swarm-prompt.md` must first split that row into the real passages.

The mapping below is the corrected one. The first version of this design listed six passages and mis-paired
three of them; the anchor audit's verdict on that claim was "WRONG (count and pairing)".

| Shipped | Canonical | Nature |
|---|---|---|
| `:10-17` | `:6-9` | routing (adapted) |
| `:22-28` | `:15-20` | the review-command bullet — **missing from the first list** |
| `:31-36` | `:23-28` | delegation authority (adapted) |
| `:38-42` | `:25-28` | lane description / round ledger |
| `:44-57` | `:30-34` | requirement handover |
| `:59-81` | `:36-61` | brief field list |
| `:85-103` + `:113-124` | `:63-91` | coordinator read phase (+ tail) |
| `:121-123` | `:90-91` | the `scratch/` sentence — **missing from the first list** |
| `:105-111` | — | **no canonical counterpart** in `swarm-prompt.md` |
| `:126-146` | `:93-110` | enforcing the bound |

One caution for whoever re-hashes that row: the recorded `bundleSha256` is a **normalised section** hash (CRLF
folded, trailing whitespace trimmed) — it does not equal a raw whole-file SHA-256 (measured: shipped
`9929D42E…` vs recorded `8DF79154…`). Re-derive it with the guard's own hash function
(`tools/check-policy-sync.ps1:205-235`), not `Get-FileHash`.

Also stale, and cheap to fix in the same change: `client.js:10` cites `index.js:1237` for the board tool; it is
at `index.js:1387`.

---

## R5 — Feasibility on this repository's own corpus

Prototype: `.agents/graph/build-corpus-graph.mjs` (plain `node`, no dependencies, 23 named derivation rules) →
`.agents/graph/corpus-graph.json` (`JSON.parse` OK). The operations run on top of it:
`.agents/graph/graph-ops.mjs <coverage|conflicts|critical_path|frontier|expansion>`.

**Snapshot identity.** Every measured number in this section belongs to one snapshot: `corpus-graph.json` as
written by the task-9 run of 2026-12-06 14:41 (469 nodes / 2097 edges, 10 board tasks, 79 reports). The corpus
grows while the design is being written — the anchor audit already found the design's own counts stale by one
run — so **a number without a snapshot identity is not a fact here**. When the numbers are re-measured, the
snapshot identity travels with them.

```
node .agents\graph\build-corpus-graph.mjs
→ corpus-graph: 469 nodes, 2097 edges
```

**Nodes** {work_item 14, requirement 128, task 10, report 79, historical_task 53, file 79, discovered_work 97,
decision 10} · **Edges** {contains 188, references 887, covers 355, writes 340, produced_by 107, discovers 97,
evidenced_by 60, informs 26, depends_on 4, produces 10, satisfies 8, owns 15} *(counts as of the task-9 run,
re-measured by the anchor audit on 2026-12-06; the corpus grows with every report, so **every count here carries
the snapshot identity above** and the ratios are the stable part)*.

**Provenance:** 0 of 469 nodes and 0 of 2097 edges lack `derived.{rule,source,line}` — every edge can be
re-derived from a named file and line.

**The five operations, run and validated** (task-9): all five exit 0, each prints one JSON document, and each
answer carries the §R6.1 degradation envelope (`degraded` + `degradedReason` + `degradationChecks[]`),
`vocabulary`, `inputs` and a `denominator` beside every count. Measured: coverage 8/128 blocks covered by a
task, 64 covered by neither a task nor a report; conflicts 1 scope intersection (a *prefix* pair), 4 exact
two-lane file claims, 33 multi-writer files; critical path 0 board `blocked_by` edges across 10 tasks, 4
requirement-file edges, longest chain 3 nodes / 2 edges, `cycleDetected false`; frontier 6 ready tasks against
120 requirements with no task; expansion 97 unpromoted discovery nodes, 0 promoted.

### Five findings

1. **Coverage (→ D4).** 120 of 128 requirement blocks are covered by no board task (64 of them by neither a task
   nor a report); `task-5/6/7/8` satisfy no requirement. Uncovered sets: `swarm-plugin-consistency-audit` 15,
   `dsh-capability-gap` 15, `dsh-policy-adaptation` 7, `verification-campaign` 7, `graph-task-capability` 7,
   `fix-policy-resync` 4, `orientation` 4, `fix-cold-boot-and-doc-drift` 3. Ten blocks in
   `.agents/requirements/dsh-capability-gap.md` (`:76`, `:83`, `:87`, `:104`–`:112`) lack `check:`/`source:` and
   are therefore unlinkable by pointer.
2. **Write-scope conflict (→ D5).** Live board: 12 scopes, all `.agents/` artefacts — **1 collision** (task-8 ×
   task-9, a prefix pair), because no task ever declared a scope on a real file. Corpus: **33 files carry a write
   claim from more than one lane, none in any board scope**; four files carry an exact two-lane ownership claim
   (listed in R3.1).
3. **Critical path (→ D3).** `blocked_by` is empty on all 10 tasks ⇒ board chain length **0** — absent, not
   zero-cost. The real structure is one level down in the requirement files: 4 edges, longest chain **3 nodes /
   2 edges** —
   `wi:dsh-capability-gap-fixes → wi:verification-campaign → wi:swarm-plugin-consistency-fixes`
   (`.agents/requirements/dsh-capability-gap-fixes.md:109`; `verification-campaign.md:22`) — gating
   `swarm-plugin-consistency-fixes` (29 blocks, 12 reports), whose upstream campaigns have no board edges at all.
   The middle node of that chain is empty (finding N2): no blocks covered, no reports of its own — the ordering
   rests on one prose citation.
4. **Discovery latency (→ the payoff).** 38 requirement blocks and 97 follow-ups are reachable **only through
   report prose**: e.g. `req:dsh-capability-gap:C-01` is cited at `.agents/reports/gap-a-host-plugin-api.md:3`
   and `.agents/reports/gap-d-bundle-footprint.md:121` while its own `source:` names host packages; and
   `.agents/reports/audit-adaptation-record.md:213` recommends writing a column definition into
   `docs/host-adaptation.md:45-46`. Prose cost: **77 report files / 20,231 lines** swept; graph cost: one edge
   query. One dangling pointer: `.agents/requirements/campaign-2.md:132` → `.agents/reports/campaign-2-audit.md`,
   which does not exist (the corpus has `campaign-2-closing-audit.md`).
5. **Expansion (→ R3.2).** 53 task ids cited by reports are absent from the live board (97 dangling
   `produced_by` edges); 97 `discovered_work` nodes attach to 0 live tasks; 19 reports belong to no work item.

**Live-run extension (no schema change).** A mid-flight board task adds a `task` node plus `writes`/`depends_on`
edges under the same rules; a Coordinator-written requirement block becomes a `requirement` node whose `covers`
edge appears **only if the task text names the id** — otherwise it shows up uncovered, which is finding 1 turned
into a live signal; a lane-discovered item is a `discovered_work` node the Coordinator promotes to a `task` node
(the promotion described in R3.2). `covers`, `discovers`, `owns`, `evidenced_by` and `informs` have no native
home on the board — the board carries `subject`, `description`, `blocked_by`, `write_scopes` only. That is the
cost R2 requires to be stated, and it is why those edges ride in the description text.

---

## R6 — Inherited failure modes and their swarm-side mitigations

| # | Failure mode | graph-memory evidence | Swarm mitigation |
|---|---|---|---|
| 1 | **Fail-open hides breakage.** A takeover or recall that fails leaves the model with *less* context and no sign that it is less context | `dsh.ts:685` (takeover fails open), `dsh.ts:769` (recall fails open) | Keep fail-open — a swarm must not freeze when a projection fails — but make degradation **recorded, not merely logged**. Every graph answer carries a `degraded` field and a reason; a coverage count is never reported without its denominator; "no prior work" and "the graph broke" must be distinguishable in the output |
| 2 | **Lexical-only retrieval is brittle** — with no embedding the fallback needs phrase overlap, and phrase overlap needs the query to be the same shape as the stored text | `src/store/store.ts:1051-1068`; the comment at `:1058-1060`: the fallback "deliberately requires the complete phrase; OR-ing common words such as 'is'/'the' turns a fallback into another source of unrelated prompt injection". The recall query is *all* direct user messages joined (`dsh.ts:694-696`), so a lane's brief essentially never matches a summary | The swarm's graph is **structural**, so it does not depend on phrase overlap or embeddings at all: traversal is by id and edge. If text search is ever added it must be whole-phrase, never OR-of-words. No vector layer is ported (R1.3) |
| 3 | **Extraction stalls on upstream network failure, and the stall is invisible** — pending rows sit with a null retry time and no scheduler picks them up | `dsh.ts:487` writes `extraction_next_retry_at = null`; the live DB holds 8 pending rows (4× `502 … api.minimaxi.com (ENOTFOUND)`, 4× `503 acp-proxy … upstream circuit open`); pending rows *are* selected (`src/store/store.ts:619-627`) but nothing advances them | The swarm **refuses the second model call** (R1.3), so the class of failure disappears. What remains — parsing a lane's report — is deterministic and fail-closed: a report that does not match the discovery format yields **no node**, and the lane's report is then counted as *unparsed*, never silently dropped. A "pending / unparsed / promoted" count is surfaced, because a missing node is otherwise invisible |
| 4 | **Community identifiers are unstable** — ids are renumbered by size on every run, so anything keyed on one drifts | `src/graph/community.ts:138-143` renumbers by member count; the stable key is the member signature (`src/store/db.ts:518-525`); the live DB has `gm_communities` at 0 rows while 4719 distinct `community_id` values remain on `gm_navigation_terms` | The swarm introduces **no community id at all** in v1. If clustering is ever used it is a *ranking hint* only, never an identity, and any artefact that cites a cluster is regenerated from the current graph. Node identity is a content hash of the artefact (`src/store/store.ts:709-720`) plus the requirement's written id (R2.4), both stable |
| 5 | **The fact layer is empty in production** — the node/edge half of the two-layer split never ran, so it is not a proven mechanism | live DB (measured 2026-12-06; the row counts grow with use, the zero-rows are the fact): `gm_nodes` 0, `gm_edges` 0, `gm_communities` 0, `gm_turn_vectors` 0 rows against 629 turn memories / 1270 messages / 8839 terms / 4206 triples | The swarm's node/edge model is **validated on the swarm's own corpus** (R5: 466 nodes / 2090 edges, 0 without provenance) rather than assumed from graph-memory. Every graph claim resolves to an artefact (`file:line`); a computed edge without provenance is a defect, not a result |

---

## R7 — Durability and clean-context: what is decided here and what is the user's call

### R7.1 (a) Where machine-written graph state lives — **taken, with one question left to the user**

**Taken.** The graph is **derived**, so there is no machine-written graph state as a source of truth. The durable
facts stay where they are: requirement blocks (`.agents/requirements/`), lane reports (`.agents/reports/`),
decisions (`.agents/decisions/`), and the board task descriptions. The only machine-written artefact is the
**cache** (`.agents/graph/corpus-graph.json`), and a cache is disposable.

Consequences, all forced by the same fact:

- **`.agents/graph/` must be git-ignored.** It is machine output; it is regenerated by
  `node tools/build-task-graph.mjs` in seconds.
- **The shipped extractor must live in the plugin package, not in `.agents/`.** The prototype's script lives in
  `.agents/graph/`, which is exactly where `git clean -fd` would take it.
- **`.agents/{requirements,reports,decisions}/` should be *tracked*** in a project that uses the swarm: they are
  the durable record, and today they are not tracked. **This repository** (the plugin) is the exception — its
  `.agents/` is the plugin's own working area, its committed lab evidence already lives in `docs/validation/`, and
  its `.gitignore` carries only `node_modules/`.

**Decided by the user, 2026-12-06: keep the status quo — no `.gitignore` change now, handle it incrementally.** The
consequence is stated here rather than left implicit: **`git clean -fd` still deletes the requirement set, every
decision, every lane report and the corpus prototype.** Two things follow, and only the first blocks Stage 1:

- **The extractor must move into the plugin package** (`tools/`) before any implementation ships — otherwise the
  shipped capability lives in the one directory that `git clean -fd` takes. This is the only blocker.
- The corpus is only as durable as the working tree. The design does not depend on the corpus surviving; the
  corpus was the *evidence* for the design, and the evidence is in this document plus the lane reports.

### R7.2 (b) Does the Coordinator's context carry recalled prior-work material — **taken**

**Taken: the Coordinator's context may carry graph-*derived navigation*; a lane's brief may not.**

Rationale, in order:

1. **Provenance.** The graph's material is derived from the workspace's own artefacts — the requirement files,
   the reports, the decisions the Coordinator itself commissioned. It is not another model's summary of them.
   graph-memory's recall is exactly that (a second model writes a one-liner per turn, `dsh.ts:302-380`), and the
   earlier audit of this repo already concluded that recall is *a lead, not evidence*.
2. **Standalone briefs.** The briefing is explicit: "A worker sees its brief, not your context; it is the
   contract" (shipped `swarm-prompt.md:59-81`), and "a lane's brief must stand alone". Injecting recalled prior
   work into a lane re-creates the prompt-injection surface that the earlier report flagged, and it breaks the
   requirement the lane cites (`<task id>`) into a paraphrase.
3. **Authority.** The graph routes; it does not authorize. A lane's scope is the task it was given. A graph
   suggestion that expands a lane's scope must arrive as a *new task from the Coordinator*, never as context.

So: the Coordinator may query the graph (`swarm_graph`), and may quote graph-derived ids and pointers in a
brief — but a brief carries **only** what its own task and target list need, and any graph material inside a
brief is labelled reference material with its `file:line` attached, never as an instruction. graph-memory's own
preamble and provenance tagging are ported for exactly this purpose (`dsh.ts:741-747`, `:749-758`).

---

## Options and recommendation

| Option | What ships | Cost | Assessment |
|---|---|---|---|
| **A — Derived graph + one plugin tool + one id convention** *(recommended)* | `swarm_graph` tool (read-only, derived, no state); `swarm_task` gains `set_dependencies`; `id:`/`covers:`/`discovers:` tokens; shipped-text edits in overlay §12.2/§12.6/§12.1/§12.10 and skill §8/§13 | 1 new tool (~250 lines) + 1 action on an existing tool + 1 shipped script + 6–7 canonical passages (4 unadapted → canonical edit + re-sync; 3 adapted → row refresh) + 2–3 test suites | Fits the plugin's architecture (no state, no schema change), fixes the three findings that matter (coverage, conflict, expansion), and reuses the host's existing `blocked_by` rather than inventing storage |
| **B — Shipped-text only, script-run graph** | The same id conventions and overlay edits; the graph is computed by a script the Coordinator runs on demand; no new plugin tool | 1 script + the same shipped-text edits; no plugin API change | Cheapest, and a valid first step. Weaker: lanes cannot query the graph, and the Coordinator must remember to run the script — exactly the discipline that already failed (every requirement set except `plugin-orientation.md` never reached the board) |
| **C — Change the host board schema** (native requirement links, discovery records) | Real edges with real fields | A host change: the plugin cannot make it; it needs a DSH core patch and a schema migration | Highest fidelity, blocked; the plugin is a bundle, not the host |
| **D — Port graph-memory wholesale** | graph-memory's engine, store and recall | — | **Rejected.** Violates the requirement file's out-of-scope clause; the shared store was swept by an unrelated workload; its node/edge side is dead in production (R6.5); its recall is the trust problem the swarm should not import |

**Recommended sequence:** A, staged so that nothing depends on a shipped-text edit landing first.

- **Stage 1 (plugin only, no shipped-text change).** Ship `swarm_graph` (read-only) and `swarm_task
  set_dependencies`. Add `id:` / `covers:` / `discovers:` to the **requirement file format this repository
  already writes** and to task descriptions by Coordinator practice. Value arrives immediately: the tool can
  audit this repository's own corpus and report coverage/conflicts/path — the R5 findings, on demand.
- **Stage 2 (shipped text).** Overlay §12.2 (decomposition rule), §12.6 (promotion rule), §12.1/§12.10 (next-round
  = the graph's frontier); skill §8 (discovery format) and §13 (requirement id). Canonical edits + re-sync +
  adaptation-row refresh; fix the mislabelled `swarm-prompt.md` row first (R4.3).
- **Stage 3 (verification).** A lab campaign that reproduces the R5 findings with the tool in the loop and shows
  the coverage/conflict numbers *fall* — the plugin's own evidence convention (lab reports under
  `docs/validation/<campaign>/`).

---

## Open risks and what this design does not cover

- **The `swarm_task` / host-board gap is the plugin's sharpest edge.** The plugin's board view is strictly
  narrower than the host schema; `set_dependencies` is the fix, but it must keep the read-only authority model
  for non-members (`index.js:1293-1327`) and the CAS discipline (`index.js:1484-1487`).
- **Coverage is only as good as the id convention.** Until a requirement block carries `id:` and a task
  description names it, `covers` edges do not exist and D4 reports "uncovered" — which is the correct, and
  deliberately noisy, behaviour.
- **The shipped-text cost is real and is the user's canonical prose.** Six to seven passages, four of them
  unadapted (canonical edit + byte-for-byte re-sync + `canonicalCommit` refresh) and three adapted (row
  re-hash + reason + surfaces + `-Mode Refresh`). The plugin's own check is `node tools/check-policy.mjs --self`
  (`docs/host-adaptation.md:80-88`).
- **Not covered by this design:** the fact-layer problem (a graph whose nodes are all navigation and whose facts
  stay in prose — the swarm accepts this, because the artefacts *are* the facts); automatic task creation
  (deliberately refused — R3.2 keeps the Coordinator as the author); graph ranking quality (P3 gives the
  ordering rule, but the ranking has not been measured against a real campaign); multi-project graphs (the
  graph is per-workspace by construction).

---

## Evidence index

| Requirement | Where answered | Evidence |
|---|---|---|
| R1 | §R1.1, §R1.2, §R1.3 | 3 primary ports + 13 supporting ports + 10 refusals, every row cited to `D:\project\graph-memory` `file:line` |
| R2 | §R2.1–§R2.4 | 8 node types, 11 edge types + 1 advisory edge, each mapped to an existing artefact and a storage mechanism; `blocked_by` accounted for; no host schema change |
| R3 | §R3.1 (D1–D6), §R3.2 (two steps, two actors) | named inputs/outputs; the expansion step names the actor, the artefact and the board effect |
| R4 | §R4.1, §R4.2, §R4.3 | exact anchors for the task-planning rule, the briefing, the requirement format, the plugin registration surface; each capability marked as shipped-text, plugin-side, or both |
| R5 | §R5 | 466 nodes / 2090 edges, provenance 100%, five findings with file paths |
| R6 | §R6 | four required failure modes + one extra, each with a graph-memory evidence line and a swarm mitigation line |
| R7 | §R7.1, §R7.2 | (a) decided, one gitignore question left to the user; (b) decided — Coordinator yes, lane no |
