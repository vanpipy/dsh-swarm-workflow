# Graph operations prototype — coverage, conflicts, critical_path, frontier, expansion

**Requirement served:** board task `task-9` (requirement set `.agents/requirements/graph-task-capability.md`, R5 context).
**Design consulted:** `.agents/designs/swarm-graph-task-design.md` §R2.2 (edge enum), §R3.1 (D1–D6), §R3.2 (expansion), §R4.2 (the read-only tool), §R6.1 (degradation + denominator rules).
**Corpus:** this repository's own `.agents/` artefacts plus a read-only board snapshot (`team_task_list`, captured 2026-12-06T14:44:00+08:00, 10 tasks).

---

## 1. What I built

| Path | Status | What it is |
|---|---|---|
| `.agents/graph/graph-ops.mjs` | **new** | The five operations. One JSON document on stdout per invocation. Imports the builder and reads its graph — it never re-parses a requirement file or a report. |
| `.agents/graph/build-corpus-graph.mjs` | **changed** | Now a module: `export const graph`, `export function longestChain(...)`, `export const WRITE_VERB_RE`. An `IS_MAIN` guard means importing it neither rewrites `corpus-graph.json` nor prints the console summary (an importer must get clean stdout). The board snapshot was refreshed (task-6/7/8 → `completed`, task-9/task-10 added). Self-referential reports are excluded from the corpus so the counts do not depend on this report's wording. |
| `.agents/graph/corpus-graph.json` | regenerated | 469 nodes / 2097 edges (the earlier 466/2090 grew because task-9/task-10 were added to the board snapshot and other lanes added reports). |
| `.agents/reports/graph-ops-prototype.md` | **new** | This report. |

**Regenerate the graph (verbatim):**

```
node .agents\graph\build-corpus-graph.mjs
```

Actual output line: `corpus-graph: 469 nodes, 2097 edges`
(nodes `{work_item:13, requirement:128, task:10, report:79, historical_task:53, file:79, discovered_work:97, decision:10}` · edges `{contains:188, writes:340, produces:10, satisfies:8, produced_by:107, covers:355, references:887, discovers:97, owns:15, evidenced_by:60, informs:26, depends_on:4}`)

**Run an operation (verbatim):**

```
node .agents\graph\graph-ops.mjs coverage
node .agents\graph\graph-ops.mjs conflicts
node .agents\graph\graph-ops.mjs critical_path
node .agents\graph\graph-ops.mjs frontier
node .agents\graph\graph-ops.mjs expansion
```

All five exit 0 and print one JSON document. Verified by spawning each op from node and calling `JSON.parse` on the captured stdout:

```
RUN coverage: exit=0 stdoutBytes=133993 stderrBytes=0
PARSE OK  coverage  degraded=false reason=null
RUN conflicts: exit=0 stdoutBytes=54931 stderrBytes=0
PARSE OK  conflicts  degraded=false reason=null
RUN critical_path: exit=0 stdoutBytes=8311 stderrBytes=0
PARSE OK  critical_path  degraded=false reason=null
RUN frontier: exit=0 stdoutBytes=56900 stderrBytes=0
PARSE OK  frontier  degraded=false reason=null
RUN expansion: exit=0 stdoutBytes=96801 stderrBytes=0
PARSE OK  expansion  degraded=false reason=null
```

Every answer carries the §R6.1 envelope: `degraded`, `degradedReason`, `degradationChecks[]` (workspace artefacts present · board available), `vocabulary`, `inputs` (graph counts + board capture time), and a `denominator` beside every count.

---

## 2. Measured numbers (verbatim from the run)

### 2.1 `coverage`

```
denominator:      {"requirementBlocks":128,"requirementSets":13,"boardTasks":10,"writtenIds":124,"derivedIds":4,"laneReports":79}
coverageCounts:   {"coveredByTask":8,"uncoveredByTask":120,"uncoveredByTaskAndReport":64,
                   "uncoveredByTaskButEvidencedByReport":56,"denominator":128}
idOrigins:        {"written":124,"derived":4}
ambiguousIdCount: 7        ambiguousIdOccurrences: 28
orphanTasks:      task-5, task-6, task-7, task-8, task-9, task-10
ghostTasks:       53 distinct historical task ids
```

`coverageCounts` is the headline: **8 of 128 requirement blocks are covered by a board task; 64 of 128 are covered by neither a task nor a report.** Per work item (`coverage` = covered-by-task / blocks):

| work item | coverage | uncovered | uncovered by task *and* report | evidenced by a report |
|---|---|---|---|---|
| `plugin-orientation` | 8/9 | 1 (R8) | 1 | 0 |
| `campaign-2` | 0/9 | 9 | 0 | 9 |
| `plugin-parts-campaign` | 0/12 | 12 | 0 | 12 |
| `swarm-plugin-consistency-fixes` | 0/29 | 29 | 0 | 29 |
| `swarm-plugin-consistency-audit` | 0/15 | 15 | 15 | 0 |
| `dsh-capability-gap` | 0/15 | 15 | 15 | 0 |
| `dsh-policy-adaptation` | 0/7 | 7 | 7 | 0 |
| `verification-campaign` | 0/7 | 7 | 7 | 0 |
| `dsh-capability-gap-fixes` | 0/7 | 7 | 1 | 6 |
| `graph-task-capability` | 0/7 | 7 | 7 | 0 |
| `fix-policy-resync` | 0/4 | 4 | 4 | 0 |
| `orientation` | 0/4 | 4 | 4 | 0 |
| `fix-cold-boot-and-doc-drift` | 0/3 | 3 | 3 | 0 |

The 8 covered ids are all in `.agents/requirements/plugin-orientation.md` (R1:10, R2:19, R5:44, R6:52 → task-1; R3:28, R4:37 → task-2; R7:59 → task-3; R9:76 → task-4).

### 2.2 `conflicts`

```
denominator:            {"boardTasks":10,"declaredWriteScopes":12,"filesWithOwnershipClaims":11,"filesWrittenByAnyReport":40}
scopeIntersectionCount: 1
scopeIntersections:     task-8 x task-9  kinds=prefix  shared=[".agents/graph/corpus-graph.json"]  statuses=completed,in_progress
intraTaskPrefixScopes:  []
undeclaredScopeWrites:  task-5 -> .agents/reports/graph-memory-swarm-integration.md (line 2)
twoLaneFileClaimCount:  4
multiWriterFileCount:   33   (top: index.js 28, prompt-overlay.md 27, runtime-note.md 22, README.md 21, swarm-prompt.md 18)
```

Two-lane file claims (exact ownership statements, each with `file:line`):

| file | lane A | lane B |
|---|---|---|
| `tools/check-policy-sync.ps1` | `.agents/reports/adjust-guard.md:5` | `.agents/reports/fix-guard-in-bundle.md:304` |
| `test/gating.test.mjs` | `.agents/reports/adjust-skill-sync.md:7` | `.agents/reports/adjust-syncfail.md:98` |
| `swarm-prompt.md` | `.agents/reports/dsh-policy-adaptation-briefing-lane.md:4` | `.agents/reports/fix-briefing-and-runtime-note.md:7` |
| `skills/swarm-engineering/swarm-engineering.md` | `.agents/reports/dsh-policy-adaptation-skill-lane.md:4` | `.agents/reports/fix-skill-headings.md:7` |

### 2.3 `critical_path`

```
source:            "requirement-file dependency edges"
sourceReason:      "the live board carries 0 blocked_by edges across 10 tasks — the board has no dependency
                    structure at all — so the requirement-file dependency edges (4 edges, rule R-WORKITEM-DEP)
                    are the only depends_on edges that exist"
denominator:       {"boardTasks":10,"boardTasksWithBlockers":0,"boardDependencyEdges":0,"requirementFileDependencyEdges":4}
boardChainLength:  0
longestChain:      length=3 nodes, lengthInEdges=2
path:              wi:dsh-capability-gap-fixes -> wi:verification-campaign -> wi:swarm-plugin-consistency-fixes
chain edges:       wi:dsh-capability-gap-fixes -> wi:verification-campaign   @.agents/requirements/dsh-capability-gap-fixes.md:109
                   wi:verification-campaign -> wi:swarm-plugin-consistency-fixes @.agents/requirements/verification-campaign.md:22
gatingItem:        wi:swarm-plugin-consistency-fixes
                   gates {requirementBlocks:29, laneReports:12, downstreamWorkItems:1}
                   downstream [wi:swarm-plugin-consistency-audit]
cycleDetected:     false
```

All four dependency edges: `dsh-capability-gap-fixes.md:15`, `dsh-capability-gap-fixes.md:109`, `swarm-plugin-consistency-fixes.md:20`, `verification-campaign.md:22`.

### 2.4 `frontier`

```
denominator: {"boardTasks":10,"completedTasks":4,"readyTasks":6,"blockedTasks":0,
              "requirementBlocks":128,"requirementsWithNoTask":120}
ready:      task-1 covers=[R1,R2,R5,R6] | task-2 covers=[R3,R4] | task-3 covers=[R7] | task-4 covers=[R9]
            task-9 covers=[] (coversNothing) | task-10 covers=[] (coversNothing)
blocked:    []
completed:  task-5, task-6, task-7, task-8
requirementsWithNoTask: 120  (e.g. V2-01@campaign-2.md:30, C-01@dsh-capability-gap.md:35,
                              R1@graph-task-capability.md:13, F-01@swarm-plugin-consistency-fixes.md:20)
requirementsWithATask:   8   (all in plugin-orientation.md)
```

The two lists are deliberately different: **"task ready"** = a board task with no unmet blocker that is not complete; **"requirement with no task at all"** = a requirement block no board task names (120 of 128).

### 2.5 `expansion`

```
denominator:      {"discoveredWorkNodes":97,"unpromoted":97,"promoted":0,"liveBoardTasks":10,
                   "ghostTaskIds":53,"laneReports":79}
unpromoted:       97  (every discovered_work node, with report file:line)
promoted:         0
discoveryShape:   {"discovery":49,"heading":45,"bare-marker":3}
ghostTasks:       93 edges naming 53 distinct historical task ids
reportsWithoutWorkItem: 19
```

---

## 3. The prototype → design edge-vocabulary mapping (one place)

The mapping lives in exactly one table, `EDGE_VOCABULARY` in `.agents/graph/graph-ops.mjs`, and is emitted with every answer so the reader never has to guess. **The ops speak the design's names; the prototype name is kept beside it** so any element can be walked back into `corpus-graph.json`.

| design edge (§R2.2) | prototype edge | arrow | note |
|---|---|---|---|
| `contains` | `contains` | same | the prototype also has work_item→report |
| `covers` | `satisfies` | **inverted** | design: task→requirement; prototype: requirement→task — same relation, opposite arrow |
| `depends_on` | `depends_on` | same | board `blocked_by` (task) + requirement `source:` pointers (work item) |
| `conflicts` | — | **computed** | never stored (§R2.2); the conflicts op derives it from write scopes and ownership claims |
| `writes` | `writes` | same | report prose (upper bound); the prototype also has task→file from `write_scopes` |
| `owns` | `owns` | same | the explicit ownership line — the exact claim |
| `produced` | `produced_by` | same | report→task ("produced task-7") |
| `evidenced_by` | `evidenced_by` | same | the requirement block's `source:` pointer |
| `discovers` | `discovers` | same | the follow-up marker |
| `promoted_to` | — | **computed** | no promotion token exists in the corpus; the expansion op derives candidate promotions |
| `informs` | `informs` | same | decision-file body mention |

Prototype-only edges, listed as advisory: `references` (887 edges, text mentions — never counted toward coverage, dependency or conflict), `covers` (prototype report→requirement — the design reserves the name for task→requirement, so the relation is unnamed there), `produces` (prototype task→report from `write_scopes` — the design's arrow for the same relation runs report→task).

**Why this choice:** the design's enum is the contract a live `swarm_graph` tool must honour, so the ops emit design names; renaming the prototype's edges now would break the graph JSON that other lanes and the task-8 report already cite. Keeping both names in one table means the rename is a single-line change when the design freezes.

---

## 4. New findings (not F1–F5 of `.agents/reports/corpus-graph-findings.md`)

### N1 — Requirement ids are **not** unique keys: 7 id strings occur in 2–5 different sets (28 occurrences)

`ambiguousIdCount: 7`, `ambiguousIdOccurrences: 28`. The collisions are the plain `R<n>` ids:

| id | count | work items |
|---|---|---|
| R1 | 5 | dsh-policy-adaptation, fix-cold-boot-and-doc-drift, fix-policy-resync, graph-task-capability, plugin-orientation |
| R2 | 5 | same five |
| R3 | 5 | same five |
| R4 | 4 | dsh-policy-adaptation, fix-policy-resync, graph-task-capability, plugin-orientation |
| R5 / R6 / R7 | 3 each | dsh-policy-adaptation, graph-task-capability, plugin-orientation |

Occurrences, e.g. R1: `.agents/requirements/dsh-policy-adaptation.md:80`, `.agents/requirements/fix-cold-boot-and-doc-drift.md:13`, `.agents/requirements/fix-policy-resync.md:8`, `.agents/requirements/graph-task-capability.md:13`, `.agents/requirements/plugin-orientation.md:10`.

**Why it matters for the design:** §R3.1 D1 makes a task "cover ≥ 1 requirement id" and §R2.2 defines `covers` as task→requirement keyed by that id. With the corpus as it stands, a task description that says "R1" names five different requirements — the corpus's own 8 `covers` edges are unambiguous only because all of them come from `plugin-orientation.md`, where R1–R9 are unique inside that one set. The `covers` edge therefore has to carry the requirement **set** (or the ids have to be namespaced per work item); id alone is not a key.

### N2 — The critical path's middle gate is an **empty node**: the ordering is asserted by one prose citation and backed by nothing

The chain is `dsh-capability-gap-fixes → verification-campaign → swarm-plugin-consistency-fixes` (2 edges), and the only evidence for the first edge is `.agents/requirements/dsh-capability-gap-fixes.md:109` (requirement CF-06 cites `verification-campaign.md` in its `source:` line). But `wi:verification-campaign` itself has **0 of 7 blocks covered by a task, 0 of 7 evidenced by a report, and 0 lane reports of its own** (coverage table row `verification-campaign: coverage=0/7, uncoveredBoth=7, evidenced=0`).

**Why it matters:** D3 asks for the gating item of the longest chain. The graph can name the gate, but it cannot check it: the item in the middle of the chain has no artefacts at all, so the ordering is reversible with no observable consequence — and the chain's own last node (`swarm-plugin-consistency-fixes`) gates 29 requirement blocks and 12 reports behind an empty middle. A dependency edge that carries no artefact is an assertion, not a constraint.

### N3 — Half of the expansion queue is boilerplate, and `promoted_to` has **zero** native instances in this corpus

`discoveryShape: {"discovery":49,"heading":45,"bare-marker":3}` — 48 of 97 discovery nodes (49.5%) carry no content beyond the marker word:

- headings: `.agents/reports/adjust-craft.md:477` ("## Not covered"), `.agents/reports/adjust-skill-sync.md:216` ("## 7. Targets not covered"), `.agents/reports/adjust-syncfail.md:343`, `.agents/reports/audit-summary.md:136`
- bare markers: `.agents/reports/orientation-validation.md:91`, `:138`, `:180` ("**Open items.**")

Only 49 nodes carry an actual piece of work. And `promoted: 0` — **no** discovery node is promoted, because no board task in the corpus carries the `discovers:` token that §R3.2 step 2 specifies. (An earlier draft of the op reported 2 promotions; those were a substring artefact — "task-2" matching inside "task-22" — and the matcher now requires a whole-id match, `\btask-2\b`.)

**Why it matters:** §R3.2 step 1 says "the lane records a discovery node" but does not fix a shape, and the corpus shows that a marker heuristic produces a promotion queue that is half noise. §R3.2's promotion mechanism has never been exercised here, so the two-step expansion design is untested against this corpus.

### N4 — The write-scope conflict D5 asks for shows up as a **directory-vs-file prefix pair**, not as an equality

`scopeIntersectionCount: 1` → `task-8 x task-9`, `kinds=prefix`, `shared=[".agents/graph/corpus-graph.json"]`: task-9 declares the directory `.agents/graph` while task-8 declared one file inside it. Under an exact-equality check (the one the F2 finding used, which reported 0 board collisions) this pair is invisible — it only appears once scopes are compared as directory prefixes, which is exactly what §R3.1 D6 prescribes ("a scope that is a directory prefix two tasks share → narrow to files"). The same op also finds `undeclaredScopeWrites: task-5 -> .agents/reports/graph-memory-swarm-integration.md` — task-5's own text names that file, while its `write_scopes` declares only `.agents/reports/graph-memory-double-confirmation.md`.

**Why it matters:** the board's `write_scopes` are the input D5/D6 assume, and in this corpus they are (a) prefix-shaped rather than file-shaped and (b) under-declared relative to the task text. Both facts are invisible to an equality check and change what a live conflict check must compute.

*(Also measured, folded into §2.4 rather than claimed as new: 2 of the 6 "ready" tasks — task-9 and task-10 — cover no requirement at all, so "dependency-ready" and "has a requirement to satisfy" are independent signals.)*

---

## 5. The nine checks of `task-9`

| # | Check | Verdict | Evidence |
|---|---|---|---|
| 1 | `graph-ops.mjs <op>` runs for all five ops and prints JSON-parse-able JSON | **met** | §1: five `RUN … exit=0` lines, five `PARSE OK` lines from `JSON.parse` on the captured stdout; `node .agents\graph\graph-ops.mjs <op>` is the documented invocation |
| 2 | coverage lists per work item the covered vs uncovered requirement **ids** + a denominator | **met** | §2.1 `perWorkItem[].coveredByTaskIds / uncoveredIds / uncoveredByTaskAndReportIds` (id arrays, 13 rows), `denominator: {requirementBlocks:128, …}`, `coverageCounts.denominator: 128` |
| 3 | conflicts reports intersecting write scopes **and** two-lane file claims, each with file:line | **met** | §2.2 `scopeIntersections[1]` (task-8 × task-9, prefix) and `twoLaneFileClaims[4]`, each claim carrying `report` + `line`; `undeclaredScopeWrites` carries the board-text line |
| 4 | critical_path: longest chain in the depends_on edges that exist, names the gating item, states the source | **met** | §2.3 `source: "requirement-file dependency edges"`, `sourceReason` states the board has 0 `blocked_by` edges, `longestChain.path` (3 nodes / 2 edges), `gatingItem: wi:swarm-plugin-consistency-fixes` with its gates |
| 5 | frontier distinguishes "task ready" from "requirement with no task at all" | **met** | §2.4 `readyTasks[6]` vs `requirementsWithNoTask[120]`, separate arrays with separate denominators |
| 6 | expansion lists unpromoted discovered_work with report file:line | **met** | §2.5 `unpromotedDiscoveredWork[97]`, each with `report` + `line` + `derived`; `promoted: 0` |
| 7 | every claim line carries file:line provenance or an explicit `derived:` marker | **met** | every emitted list entry carries `file`+`line`, or `evidence[{report,line,evidence}]`, or a `derived:` string; the three board-sourced lists (`scopeIntersections`, `undeclaredScopeWrites`, `frontier` task entries) carry `derived:` because a board task has no file:line |
| 8 | the ops reuse the existing derivation rather than a second copy | **met** | `graph-ops.mjs:54` `const builder = await import('./build-corpus-graph.mjs')`; the only file read in `graph-ops.mjs` is the optional `--from-json` path (`graph-ops.mjs:57`). Requirement/report parsing lives once, in the builder (rules `R-REQ-BLOCK`, `R-REPORT-FOLLOWUP`, …); the ops add op-level rules (`OP-*`) over the builder's nodes and edges. `build-corpus-graph.mjs` also gained `IS_MAIN` so an import writes nothing and prints nothing |
| 9 | the report states the measured numbers for all five ops + ≥ 2 findings that are not F1–F5 | **met** | §2 (five ops, verbatim numbers) and §4 (N1–N4, four new findings; F1–F5 are coverage, write-scope conflict, critical path, discovery latency, expansion — the new ones are id-key ambiguity, an empty critical-path gate, the shape of the promotion queue, and a prefix-shaped scope conflict) |

---

## 6. What I did NOT cover

- **The design doc was not edited** (task-10 owns it) and only §R2.2, §R3.1, §R3.2, §R4.2, §R6.1 were read. §R4.2's other actions, §R5 and the rest of the doc are unverified.
- **The board snapshot is a point-in-time copy** inside `build-corpus-graph.mjs`; a live run must re-read the board through `team_task_list`. `task-9`/`task-10` will themselves change the graph when they complete.
- **`writes` edges remain a verb heuristic** (an upper bound). The 33 multi-writer files are candidates, not proven collisions; only the 4 `owns` claims are exact statements.
- **`conflicts` is computed, never stored** — it is not a graph edge and is not in `corpus-graph.json`.
- **No live `swarm_graph` tool was built** — this is a prototype script, not a registered tool; §R4.2's tool surface (name, arguments, exit codes) is untouched.
- **`promoted_to` was never exercised**: the corpus has no `discovers:` token, so the promotion path of §R3.2 step 2 is unproven.
- **Historical boards are gone**, so the `blocked_by` edges of the earlier campaigns cannot be recovered; the 53 ghost task ids are known only from report prose.
- **19 reports belong to no work item**, so their discovery nodes have no owner; they are counted but not attributed.
- **`.agents/` is neither tracked nor git-ignored** — `git clean -fd` would delete the corpus *and* the extractor and the ops script, which live inside `.agents/graph/`. Not my scope to fix (no `.gitignore` change made); the risk stands.
- **Not read**: `D:\project\graph-memory`, `D:\project\lazible-jcode\config/**`, the full text of the design doc, `index.js`, `test/**`, `tools/**`, `docs/**`.
- **One target-set change was not needed** — every path I read is on the frozen list.

**Tool calls spent:** 20 (investigation phase: 7 reads of `graph-ops.mjs`/the builder, 1 grep, 4 probe runs, 3 temp-script writes/runs — within the 20-call budget; implementation edits and validation runs are outside it, as the brief specifies).

---

## 7. How a live run would extend this

The ops read two inputs and nothing else: the **artefact corpus** (`.agents/requirements`, `.agents/reports`, `.agents/decisions`) and the **live board**. A live session changes only the board and the tail of the corpus, and both flow through the same rules:

- a board task created mid-flight → a `task` node with its `write_scopes` as scope edges and its `blocked_by` as `depends_on`; the conflicts op then reports a prefix collision if a scope overlaps another task's scope, and the frontier op reclassifies it as ready or blocked with no code change;
- a lane recording a discovery → a `discovered_work` node; if the lane writes it in a **fixed shape** (see N3), the expansion op can offer it for promotion without the boilerplate filter;
- a coordinator writing a requirement block with an `id:` line → the id becomes a written id and the `covers` edge becomes unambiguous — but only if the id is namespaced (see N1), otherwise the collision census grows;
- a promotion → a task whose description carries the `discovers:` token, which materialises the design's `promoted_to` edge — the first time that edge could ever exist in this corpus.
