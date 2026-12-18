# The task graph — vocabulary, derivation rules, and what is a cache

This is the one place in the bundle where the task graph is written down: every
node type, every edge type, the rule that derives each edge, the five questions
the graph answers, the id conventions behind it, and the `file:line` that
implements each name. Every name below can be checked by opening the cited line.

> **How to read the citations.** Every `file:line` under `tools/task-graph/`
> was measured against the working tree on 2026-12-06, in the run that produced
> the numbers in §10. Other lanes were editing those files at the same time, so
> the **symbol names** and the rule ids (`R-*`, `OP-*`) are the stable anchor and
> a line number may have moved since. §7 says which conventions the reader
> honours today, §9 says what it does not, and §10 publishes the measured
> numbers behind both — dated, and with the command that reproduces them. The
> `index.js` anchors were re-measured on 2026-12-06, after the bundle's two
> deletions shortened that file, so they point at the lines that hold the code
> today.

The intended model is written in `.agents/designs/swarm-graph-task-design.md`
§R2 (`:95`): node types §R2.1 (`:103-118`), edge types §R2.2 (`:120-160`), the
two edges with no native home §R2.3 (`:162-213`), and the requirement-id
convention §R2.4 (`:215-247`). §6 below says where the code and that design
differ, and which one is the truth.

## 1. What the graph is

The graph is **derived, never stored**. `deriveGraph()`
(`tools/task-graph/derive.mjs:330`) reads the workspace's own `.agents/`
artefacts and, optionally, a board, and returns a graph object. No file in the
repository holds the graph as a source of truth; §8 names the files under
`.agents/graph/` and what each one is.

Two surfaces run that one deriver:

| surface | where | board it reads |
| --- | --- | --- |
| the shipped tool `swarm_graph` | registered at `index.js:1526`; the module is loaded through the memoised loader `loadTaskGraph()` (`index.js:1184-1192`) at the call site `index.js:1603` | the **live** board, read through the same read-only relay the board tool uses (`index.js:1618-1622`) |
| the command line | `tools/task-graph/cli.mjs` (usage at `cli.mjs:45`); the board comes from `--board=<file>` (`cli.mjs:77-78`), otherwise the board-snapshot **cache** (`cli.mjs:80` → `tools/task-graph/build.mjs:44`) | the file you name, or the cache |

The corpus is the workspace's own `.agents/` directory, so a checkout that does
not carry that directory has no corpus; §9 records what the served tool
reported when it was pointed at one.

## 2. Node types (8)

Declared in the schema at `tools/task-graph/derive.mjs:241` (`nodeTypes`, built
by `buildSchema()`, `derive.mjs:228`) and published in every answer as
`schema.nodeTypes`.

| node type | what it is | where it comes from | node created at |
| --- | --- | --- | --- |
| `requirement` | one requirement block | a `.agents/requirements/<set>.md` file, its `requirement`/`check`/`source` fields | `derive.mjs:546` (the block's id is the written `b.id`, else a positional `#` plus the block number, `:514`) |
| `work_item` | one requirement set (campaign) | the file stem of a `.agents/requirements/*.md` | `derive.mjs:539` (rule `R-WORKITEM`) |
| `task` | one board task | the live board (`team_task_list`) | `derive.mjs:584` (rule `R-BOARD-TASK`) |
| `historical_task` | a task id the reports cite that the live board no longer holds | `task-NN` tokens inside `.agents/reports/*.md` | `derive.mjs:833` (rule `R-HIST-TASK-REF`) |
| `report` | one lane report | `.agents/reports/*.md`; also a report path named in a board write scope | `derive.mjs:787` (the report file, rule `R-REPORT-NODE`); `derive.mjs:613` (a report named by a write scope, rule `R-PRODUCES`) |
| `decision` | one decision record | `.agents/decisions/*.md` | `derive.mjs:994` (rule `R-DECISION-NODE`) |
| `file` | one repository path | board `write_scopes`, and paths named in reports | `derive.mjs:855` (a path a report names, rule `R-REPORT-FILE-MENTION`); `derive.mjs:882` (a path an ownership claim names, rule `R-REPORT-OWNS`) |
| `discovered_work` | work a report flagged that never became a node of its own | follow-up markers inside `.agents/reports/*.md` | `derive.mjs:901` (rule `R-REPORT-FOLLOWUP`); the node id is `discovered:<file>:<line>` (`:898`) |

The graph's own count of what it found is published in `inputs.graph`
(`tools/task-graph/ops.mjs:910-917`, the graph's own source string at `:915`) as
`nodes` and `nodesByType`.

## 3. Edge types (13)

Declared at `tools/task-graph/derive.mjs:251` (`edgeTypes`), published as
`schema.edgeTypes`, counted in `inputs.graph.edgesByType`. The "derivation
rule" column names the evidence on disk that produces the edge.

| edge type | from → to | derivation rule | created at |
| --- | --- | --- | --- |
| `contains` | work_item → requirement \| report | the block or the report belongs to the requirement set whose file stem names it | `derive.mjs:561` (→ requirement, rule `R-REQ-BLOCK`), `derive.mjs:798` (→ report) |
| `satisfies` | requirement → task | the board task's text names the requirement set path **and** the requirement id | `derive.mjs:674` (rule `R-SATISFIES-FILE`, `derive.mjs:36`, or `R-SATISFIES-ID`, `:37`; the rule is chosen at `:679`) |
| `depends_on` | task \| work_item → task \| work_item | `blocked_by` on the board; at work-item level, a requirement set's `source:` field names another item | `derive.mjs:626` (task → task, rule `R-DEP-BLOCKED`), `derive.mjs:1069` (work item → work item, rule `R-WORKITEM-DEP`) |
| `writes` | task \| report → file | the board task's `write_scopes`; or the report names the path with an edit verb (`WRITE_VERB_RE`, `derive.mjs:90`) | `derive.mjs:602` (task → file, rule `R-WRITE-SCOPE`); the report → file call site picks `writes` or `references` by the same edit-verb test |
| `produces` | task → report | the task's `write_scopes` name a `.agents/reports/*.md` artefact | `derive.mjs:618` (rule `R-PRODUCES`; the scope is matched by `REPORT_SCOPE_RE`, `derive.mjs:82`, at `:609`) |
| `produced_by` | report → task \| historical_task | the report body carries a `task-NN` token (`TASK_REF_RE`, `derive.mjs:75`) | `derive.mjs:825` (rule `R-REPORT-TASK-REF`), `derive.mjs:838` (the dangling case, rule `R-HIST-TASK-REF`) |
| `evidenced_by` | requirement → report | the requirement block's `source:` field names the report | `derive.mjs:970` (rule `R-SOURCE-POINTER`), `derive.mjs:977` (the dangling case, rule `R-DANGLING`) |
| `covers` | report → requirement | the report body carries the requirement id token (`ID_TOKEN_RE`, `derive.mjs:67`) | `derive.mjs:813` (rule `R-REPORT-REQ-ID`) |
| `informs` | decision → work_item \| report \| task | the decision record names the artefact | `derive.mjs:1012` (report), `:1024` (work item), `:1037` (task) — rule `R-DECISION-INFORMS` |
| `references` | report → file | the report names the path **without** an edit verb | the same report → file call site as `writes`, chosen by the edit-verb test (`WRITE_VERB_RE`, `derive.mjs:90`) |
| `discovers` | report → discovered_work | the report carries a follow-up marker (`FOLLOWUP_RE`, `derive.mjs:88`) | `derive.mjs:909` (rule `R-REPORT-FOLLOWUP`) |
| `promoted_to` | discovered_work → task | the promoting task's description carries a `discovers:` token that names the discovery (`DISCOVERS_TOKEN_RE`, `derive.mjs:86`; the token is parsed by `parseDiscoveryToken`, `:112`, and resolved by `resolveDiscoveryNode`, `:136`) | `derive.mjs:944` (rule `R-PROMOTED-TO`, `:945`) |
| `owns` | report → file | the report states an explicit ownership claim (`OWN_RE`, `derive.mjs:95`) | `derive.mjs:887` (rule `R-REPORT-OWNS`) |

Every derived edge carries the id of the rule that produced it (`R-*`, declared
at `derive.mjs:31`, published as `schema.rules` at `derive.mjs:266`), and the
artefact and line it was read from.

## 4. The five questions

Declared as `OP_NAMES` at `tools/task-graph/ops.mjs:28`, answered by
`runOp()` (`ops.mjs:973`); the tool description states them at
`index.js:1527-1528`, and this bundle's own README states them at
`README.md:92-98`.

| operation | the question | the denominator it reports | implemented at |
| --- | --- | --- | --- |
| `coverage` | which requirement ids no task covers, with the ids themselves | `ops.mjs:342` | `opCoverage`, `ops.mjs:227` |
| `conflicts` | which tasks' write scopes intersect, and which files two different lanes both claim | `ops.mjs:506` | `opConflicts`, `ops.mjs:390` |
| `critical_path` | the longest dependency chain and the weight behind its gate | `ops.mjs:622` | `opCriticalPath`, `ops.mjs:527` |
| `frontier` | which tasks are ready now, and which requirements have no task at all | `ops.mjs:715` | `opFrontier`, `ops.mjs:663` |
| `expansion` | which discoveries a lane reported and no task was ever made for | `ops.mjs:815` | `opExpansion`, `ops.mjs:736` |

Each answer also carries the keys its own result holds — `coverage` returns
`denominator, metric, idOrigins, perWorkItem, coverageCounts, coverageHeadline,
uncovered, uncoveredByTaskAndReport, idCollisions, ambiguousIdCount,
ambiguousIdOccurrences, coveredByTask, orphanTasks, ghostTasks`; `conflicts` returns `denominator,
scopeIntersections, scopeIntersectionCount, intraTaskPrefixScopes,
undeclaredScopeWrites, twoLaneFileClaims, twoLaneFileClaimCount, multiWriterFiles,
multiWriterFileCount, declaredScopes`; `critical_path` returns `source,
sourceReason, denominator, boardChainLength, longestChain, gatingItem,
allDependencyEdges, cycleDetected, note, dependencySemantics, nodeStates,
actionableOrder, firstActionable, firstActionableNote, openChain, openChainNote,
corpusDependencyFinding, boardDependencyFinding`; `frontier` returns `denominator,
readyTasks, blockedTasks, completedTasks, requirementsWithNoTask,
requirementsWithATask, readyMeaning, note, boardDependencyFinding`; `expansion` returns `denominator,
promotionSignal, unpromotedDiscoveredWork, promotedDiscoveredWork,
discoveryShape, discoveryPartition, actionableDiscoveredWork, headline,
ghostTasks, reportsWithoutWorkItem, standingDecisions`. (The list is published in
every answer as `resultKeys`, `ops.mjs:985`.)

## 5. The answer envelope

`envelope()` at `tools/task-graph/ops.mjs:893` builds every answer:

| field | what it is | at |
| --- | --- | --- |
| `op` | the question that was asked | `ops.mjs:893` |
| `degraded` | `true` when the board or the artefacts were missing | `ops.mjs:898` |
| `degradedReason`, `degradationChecks` | why, and which check failed | `ops.mjs:899-902` |
| `vocabulary` | the design edge enum, the mapping, and the prototype-only edges (§6) | `ops.mjs:903-908` |
| `inputs.graph` | the graph the answer was computed from, with `nodes`, `edges`, `nodesByType`, `edgesByType` | `ops.mjs:910-917` |
| `inputs.board` | the board the answer was computed from: `capturedAt`, `source`, `tasks` | `ops.mjs:920-929` |
| `denominator` | what the answer divided by | `ops.mjs:931` |
| `result` | the answer itself | `ops.mjs:932` |
| `resultKeys` | the keys `result` holds | `ops.mjs:936` |

## 6. The design's vocabulary and the code's

The design names **11** edge types (`DESIGN_EDGE_ENUM`, `ops.mjs:39-42`); the
deriver emits **13** (`derive.mjs:251-265`). The code publishes its own
reconciliation in every answer (`vocabulary`, `ops.mjs:903-908`), built from
`DESIGN_EDGE_ENUM`, `EDGE_VOCABULARY` (`ops.mjs:45-90`) and `PROTOTYPE_ONLY_EDGES`
(`ops.mjs:93-106`). The pairing it publishes:

| design edge | prototype edge | arrow | note (as published) |
| --- | --- | --- | --- |
| `contains` | `contains` | same | the prototype also contains work_item→report; the design lists work_item→requirement |
| `covers` | `satisfies` | inverted | design: task→requirement ("covers:" id tokens). prototype: requirement→task. Same relation, opposite arrow. |
| `depends_on` | `depends_on` | same | board blocked_by (task level) and requirement source: pointers (work-item level) |
| `conflicts` | — | computed | never stored (§R2.2) — computed by the conflicts op from write scopes and ownership claims |
| `writes` | `writes` | same | report prose ("changed X") — an upper bound; the prototype also has task→file from write_scopes |
| `owns` | `owns` | same | the explicit ownership line — the exact claim |
| `produced` | `produced_by` | same | report→task ("produced task-7") |
| `evidenced_by` | `evidenced_by` | same | the requirement block's `source:` pointer |
| `discovers` | `discovers` | same | the follow-up marker |
| `promoted_to` | `promoted_to` | same | the `discovers:` token in the promoting task's description (rule R-PROMOTED-TO): discovered_work -> task |
| `informs` | `informs` | same | decision file body mention |

Three prototype edges have no design name, or run the other way
(`ops.mjs:93-106`):

| prototype edge | status | note (as published) |
| --- | --- | --- |
| `references` | advisory-only | the design keeps text mentions as advisory provenance; they never count toward coverage, dependency or conflict |
| `covers` (report → requirement) | advisory-only | prototype: report→requirement (a report names a requirement id). The design reserves `covers` for task→requirement, so this relation has no design name. |
| `produces` (task → report) | inverted | prototype: task→report (from write_scopes). The design arrow for the same relation runs report→task. |

Two further differences, both resolved in favour of the code, because the code
is what an answer actually contains:

- **Node type name.** The design's node table (§R2.1, `:103-118`) calls it
  `ghost_task`; the deriver emits `historical_task` (`derive.mjs:241`). The
  answer's `nodesByType` therefore says `historical_task`.
- **Edge count.** The design's enum has 11 names; the deriver emits 13
  (`derive.mjs:251`). `references` (report → file) has no design name — the
  design deliberately keeps it as advisory provenance (design `:136-137`) and
  the ops publish it under `prototypeOnlyEdges` as advisory-only; it never counts
  toward coverage, dependency or conflict. `promoted_to` now matches a design
  name exactly (`ops.mjs:82`): before the promotion route landed it was a
  computed relation with no prototype edge.

The ops emit the **design** name for an edge and keep the prototype name beside
it, so an element can be walked back to the prototype graph
(`ops.mjs`, the `vocabulary.note` field).

## 7. The id conventions, and what the current reader honours

| convention | what it says | where it is parsed | honoured today? |
| --- | --- | --- | --- |
| requirement block `id:` | the design's one new artefact convention: a requirement block carries a written `id:` field (design §R2.4, `:215-247`) | `ID_FIELD_RE` (`derive.mjs:72`), read at `derive.mjs:426` (the heading branch), `:465` and `:489` (the two plain-text branches); the written value must match `ID_VALUE_RE` (`:74`); **a written id outranks the heading token** (`derive.mjs:429`), and the id line is metadata — it never becomes prose: the block's node is built from the id (`:546`) and the block's id is the written `b.id`, else a positional `#` plus the block number (`:514`) | **Yes.** The reader honours the field today, and the corpus now uses the convention: every requirement block carries a written id — a fresh derivation on 2026-12-06 reports `writtenIds=158, derivedIds=0` over 158 blocks in 17 sets, so no block falls back to a positional id (§10; the corpus is live, so the count moves). The three *other* fields are still read only as `requirement`, `check` and `source` (`FIELD_RE`, `derive.mjs:70`); a heading id (`HEADING_ID_RE`, `:68`) and a bare id line (`PLAIN_ID_RE`, `:69`) are read as well. |
| the task's set mention + id citation | the board task names the requirement set path and the requirement id it serves; that pair is what the `satisfies` edge is derived from | the set mention at `derive.mjs:644` (`setMentions`, matched by `REQ_SET_PATH_RE`, `:78`), its file stem at `:643` (`stemOf`) and `:645` (`namedStems`); the id tokens at `:646` (`idTokens`, `ID_TOKEN_RE`, `:67`); the disambiguation at `:647-671`; the edge at `:674` | **Yes**, and the path separator no longer limits it: `REQ_SET_PATH_RE` (`derive.mjs:78`) matches either separator (`/\.agents[\\/]requirements[\\/][A-Za-z0-9._-]+\.md/g`). Measured on 2026-12-06: a one-task board naming `graph-task-capability.md` derives the same single `satisfies` edge (`R2`) in the POSIX form and in the Windows form; on the live board the covered set grew from 12 ids to 16 (`coveredByTask=16`), and the number of ambiguous ids did not change (`ambiguousIdCount=7`). |
| board `blocked_by` | the board's own dependency field, read as `depends_on` between tasks | `derive.mjs:626` (the edge, rule `R-DEP-BLOCKED`) | **Yes.** The ops read the same edges into the critical path (`opCriticalPath`, `ops.mjs:527`). |
| the promotion path | a discovered finding becomes a task the coordinator creates; the design calls the relation `promoted_to` and never stores it | the board pass collects the tokens (`promotionTokens`, `derive.mjs:582`; matched by `DISCOVERS_TOKEN_RE`, `:86`, at `:596-597`); the promotion pass (from `derive.mjs:928`) parses each token (`parseDiscoveryToken`, `:112`) and resolves it (`resolveDiscoveryNode`, `:136`), then adds the edge `promoted_to: discovered_work → task` (`:944`, rule `R-PROMOTED-TO`, `:945`); the discovered work itself is a node at `derive.mjs:901` | **Yes — the reader honours it today.** The token has **two accepted forms** that resolve onto the same node: the design's form `disc:<report>#<n>` (design `:329`) and the node id the derivation writes, `discovered:<file>:<line>` (`derive.mjs:898`). `parseDiscoveryToken` strips either prefix and splits the file from the number, and `resolveDiscoveryNode` resolves either spelling onto the same discovery node — the design token and the code's node id are two spellings of one reference, and the emitted node id was **not** renamed. Measured 2026-12-06 on a one-task probe board: the token `disc:adjust-craft.md#477` derives `promoted:discovered:adjust-craft.md:477 → task:task-probe`, and the token `discovered:adjust-craft.md:477` derives the same edge. A token that names no discovery is recorded in `findings.promotions` as unresolved and never becomes an edge: the probe token `disc:no-such-report.md#999` produced 0 edges and 1 unresolved record. On this board the route is unused — 0 tokens read, 0 promotions (§10) — because no live task carries one; §9 says so in full. |

**The reader honours all four conventions today.** The promotion relation is a
real edge in the graph when a board task carries the token: the edge type is
published in the schema (`derive.mjs:263`) and mapped in the ops' vocabulary
(`ops.mjs:82`, `EDGE_VOCABULARY`). What the corpus does not yet do is *use* the
convention — the relation is there in the reader, and no board task on this
board exercises it (§9, §10).

The id the graph carries is namespaced: `req:<work-item>:<local-id>` for a
requirement, `wi:<stem>` for a work item, `task:<board-id>` for a board task
(`derive.mjs:546`, `:539`, `:584`).

## 8. What is a cache, and what is not

Nothing under `.agents/graph/` is a source of truth. Four files live there — two
machine-written, two hand-written wrappers:

| file | what it is | machine-written? | regenerated by | read by |
| --- | --- | --- | --- | --- |
| `.agents/graph/corpus-graph.json` | the derived graph, cached | yes | `node tools/task-graph/build.mjs` (written inside `buildGraph`, `build.mjs:97`; the path is `CACHE_REL`, `:23`); `node .agents/graph/build-corpus-graph.mjs` | nothing at runtime — `swarm_graph` re-derives on every call (`index.js:1603`); only an explicit `--from-json` run reads a graph file (`cli.mjs:84`) |
| `.agents/graph/board-snapshot.json` | **DATA**: a snapshot of one board read (`capturedAt`, `capturedBy`, `tasks`) | yes — but no command in the bundle writes it; it is refreshed by hand from a board read | `node .agents/graph/build-corpus-graph.mjs` (reads it; does not rewrite it) | the CLI's default board (`cli.mjs:80` → `build.mjs:44`) and `buildGraph`'s default (`build.mjs:97`) |
| `.agents/graph/build-corpus-graph.mjs` | a thin wrapper around the package's own `build.mjs` — it holds **no** copy of the rules; it reads the snapshot through the package's own loader (`loadBoard(ROOT)`, `build-corpus-graph.mjs:32`) | no (hand-written) | — | a person, or a lane |
| `.agents/graph/graph-ops.mjs` | a thin wrapper that prints one of the five operations as one JSON document, with the root set to this workspace (`graph-ops.mjs:23`) | no (hand-written) | — | a person, or a lane |

**The board snapshot is a cache, and it says so where it is read.** The loader
`loadBoard()` (`tools/task-graph/build.mjs:44`) attaches an explicit cache
marker and the snapshot's path to the board it returns, so the answer's
`inputs.board.source` (`ops.mjs:920-929`) names the cache and the file it came
from instead of calling it a live board:

```
board snapshot cache (not a live board): .agents/graph/board-snapshot.json — captured 2026-12-06T14:44:00+08:00 by corpus-graph lane, team_task_list (read-only) — refreshed for the task-9 ops lane
```

The marker is the string `BOARD_CACHE_MARKER` in `tools/task-graph/build.mjs:29`;
the loader that attaches it is `loadBoard()` (`tools/task-graph/build.mjs:44`);
the path it names is `BOARD_REL` (`tools/task-graph/build.mjs:26`), written with
forward slashes.

The corpus wrapper goes through that same loader, so a graph built through
`.agents/graph/build-corpus-graph.mjs` carries the marker and the snapshot's path
as well — the same `capturedBy` every other read path publishes.

A snapshot is stale by nature: the file in this repository was captured at
`2026-12-06T14:44:00+08:00` and holds the ten tasks of the board as it stood
then, while the live board of the current session holds sixteen. The shipped tool
reads the live board, so only a CLI run without `--board` reads the cache.

## 9. The reader's current limits, as measured

These are the gaps the graph can show today. Each is reproducible with the
commands in §11.

- **The promotion route exists, and this corpus does not use it.** No live board
  task carries a `discovers:` token, so `promotionsByToken=0` and `promoted=0`
  against 133 discovered-work nodes (§10; the corpus has grown since that snapshot). The route itself is exercised only by
  a probe on this repository: the design's token form and the node-id form each
  derive one `promoted_to` edge, and a token that names no discovery is recorded
  as unresolved instead of becoming an edge (§7, last row). The relation exists;
  the usage does not.
- **`conflicts` is a computed relation.** It is never an edge in the graph and
  never appears in `edgesByType`. (`promoted_to` used to be in the same class;
  it is a real edge now, whenever a task carries the token.)
- **A task that names several requirement sets is disambiguated against all of
  them.** The id resolves only when exactly one *named* set carries it, and
  naming a set that does not carry the id yields no edge rather than a wrong
  one (`derive.mjs:650-667`); the rule id becomes `R-SATISFIES-FILE` (`:679`).
  Measured 2026-12-06: a task naming two sets, one id from each, derives 2
  `satisfies` edges and each id resolves to exactly one block, with
  `ambiguousIdCount` unchanged at 7. The consequence to know: a task that names a
  set for context and cites an id from another set now derives **no** edge (and
  is reported as ambiguous) where the old first-mention-wins reader derived one.
- **The served tool answers with the reader code the host imported.** The graph
  is re-derived on every call, so an answer always follows the corpus on disk;
  but the module is imported once (`index.js:1184-1192` memoises the import), so
  a change to `tools/task-graph/**` is visible to the served tool only after the
  host restarts. Measured 2026-12-06 over the same corpus: the served
  `swarm_graph coverage --root=<this repository>` reported
  `requirementBlocks=153, writtenIds=149, derivedIds=4`, while a fresh
  `node tools/task-graph/cli.mjs coverage` over the same corpus reported
  `requirementBlocks=153, writtenIds=153, derivedIds=0` — the same corpus, two
  reader versions. (`149/4` is the *served reader*, not the corpus: §10's
  `153/0` is the corpus.) To measure a change to the reader, run the CLI — it
  imports the module fresh.
- **The served tool's root is not the CLI's root.** Called without `root`, the
  served tool in this session reported `requirementBlocks=0, laneReports=0` — no
  workspace artefacts — while the CLI over the same repository reported 153
  blocks. Name the root when the graph must be read from a specific workspace.

### Fixed since this document was first written (2026-12-06)

- The `id:` field is honoured: the reader reads it, it outranks the heading
  token, and every one of the 153 blocks now carries a written id
  (`writtenIds=153, derivedIds=0`).
- The requirement-set path separator is honoured: `REQ_SET_PATH_RE`
  (`derive.mjs:78`) accepts either separator, and the live board's covered set
  grew from 12 ids to 16 with `ambiguousIdCount` unchanged at 7.
- A board write scope is honoured in either path style: `REPORT_SCOPE_RE`
  (`derive.mjs:82`) accepts either separator and an absolute path, and the
  report node id is the file name without its extension (`derive.mjs:775`).
  Measured 2026-12-06: a probe board naming the same report four ways — POSIX
  relative, Windows relative, POSIX absolute, Windows absolute — derives 1
  report node and 1 `produces` edge, and the `writes` edges normalise the path
  (`derive.mjs:601`). One consequence of that id formula is worth knowing: two
  reports with the same file name in different directories share one node id.
- The promotion route is honoured: a `discovers:` token in a task description
  becomes a `promoted_to` edge (rule `R-PROMOTED-TO`, `derive.mjs:42`), in
  either accepted form, and an unresolvable token is recorded rather than
  turned into an edge.
- The corpus wrapper reads the snapshot through the package's own loader
  (`loadBoard`, `build.mjs:44`), so a graph built through the wrapper carries
  the cache marker and the snapshot's path — the same `capturedBy` every other
  read path publishes.

## 10. The measured snapshot (2026-12-06)

The numbers below are what the reader in the working tree produced on
2026-12-06, over the repository's own `.agents/` corpus and the live team board
captured to a file outside the repository (12 tasks, captured
`2026-12-06T13:57:46.131Z`). Reproduce them with the command below; the corpus
is live, so the counts move as lanes write reports.

**This section is a dated reading, not a promise.** The snapshot above was taken
at `2026-12-06T13:57:46Z`; by the end of that day the live corpus had grown to
**133** discovered-work nodes (the lanes' own reports are new discoveries) and
the board to **14** tasks. The denominators below are the ones this document
was MEASURED against — the shape of the answer and the rules behind it are what
the document defines; the counts are what one corpus produced on one date.
A fresh derivation after the bundle's deletions (2026-12-06,
`node tools/task-graph/cli.mjs coverage`) reports **158** requirement blocks in
**17** sets and **99** lane reports, and the live board now holds **16** tasks —
the corpus the table below was taken from has since grown.
A re-derivation after the graph-defect fixes (2026-12-07,
`node tools/task-graph/build.mjs`, snapshot board) reports **177** requirement
blocks in **20** sets, **101** ingested lane reports and **150** discovered-work
nodes; the rebuilt cache holds **613** nodes / **2511** edges. A dangling
`source:` pointer no longer counts as report evidence: **65** blocks are
report-evidenced and **104** are covered by neither a task nor a report.
A re-derivation after the utility fixes U1–U4 (2026-12-08,
`node tools/task-graph/build.mjs`, snapshot board) reports **179** requirement
blocks in **20** sets, **104** lane reports and **154** discovered-work nodes;
the rebuilt cache holds **620** nodes / **2540** edges and **26** derivation
rules (`R-DECISION-OPEN` added). `coverage` now publishes `coverageHeadline`:
**8** task-covered + **65** report-evidenced + **106** genuinely uncovered =
**179**. Measured against the code: `satisfies` edges only target board tasks
and both consistency sets' `coveredByTaskIds` are `[]` — the historical-credit
prose in `.agents/decisions/2026-12-06-how-useful-is-the-graph.md:87-94` is not
reproducible, and the arrays are labelled with the board-task notion.
`findings.danglingPointers.namedPaths` flags **108** `source:` citations over
**30** distinct unresolvable repo-root paths, including **22** under the deleted
`docs/` and **16** naming the deleted `runtime-note.md`. `expansion` publishes
`standingDecisions`: **18** decision records, **5** carrying open-decision
lines (**19** lines total), so the standing facts (the unpushed branch, the
pinned defects, the restart, the deleted proof bed) are reachable in an answer
payload.

```
node tools/task-graph/cli.mjs coverage --board=<the captured board file>
```

(`--board` takes the `=` form — `cli.mjs:45`; `--board <file>` is read as a
flag with a positional argument and fails with `ENOENT … open '…\true'`.)

| answer | denominator, verbatim |
| --- | --- |
| `coverage` | `{"requirementBlocks":153,"requirementSets":16,"boardTasks":12,"writtenIds":153,"derivedIds":0,"laneReports":92}` |
| `conflicts` | `{"boardTasks":12,"declaredWriteScopes":13,"filesWithOwnershipClaims":12,"filesWrittenByAnyReport":47}` |
| `critical_path` | `{"boardTasks":12,"boardTasksWithBlockers":5,"boardDependencyEdges":6,"requirementFileDependencyEdges":5}` |
| `frontier` | `{"boardTasks":12,"completedTasks":10,"readyTasks":1,"blockedTasks":1,"requirementBlocks":153,"requirementsWithNoTask":137}` |
| `expansion` | `{"discoveredWorkNodes":122,"unpromoted":122,"promoted":0,"liveBoardTasks":12,"ghostTaskIds":63,"laneReports":92,"promotionsByToken":0,"promotionsByTextSignal":0,"promotionTokensRead":0,"promotionTokensUnresolved":0}` |

The verbatim denominators above pre-date the graph-redesign round
(`.agents/requirements/graph-redesign-impl.md`, contract §7): the `expansion`
denominator now also carries `actionableDiscoveredWork` /
`boilerplateDiscoveredWork` and its headline counts the actionable structural
class rather than the raw marker count; `critical_path` carries the
gate-semantics fields and both path answers carry `boardDependencyFinding`.
The measured partition for the current corpus lives in the lane report
`.agents/reports/graph-redesign-impl-developer.md`.

The graph those answers were computed from, verbatim (`inputs.graph`, the same
for all five):

```
{"nodes":565,"edges":2503,"nodesByType":{"work_item":16,"requirement":153,"task":12,"report":92,"historical_task":63,"file":93,"discovered_work":122,"decision":14},"edgesByType":{"contains":226,"writes":380,"produces":5,"depends_on":11,"satisfies":19,"produced_by":186,"covers":427,"references":1001,"discovers":122,"owns":16,"evidenced_by":61,"informs":49}}
```

`coverage` also reports `coveredByTask=16` (the requirement ids a board task
covers), `ambiguousIdCount=7` and `uncovered=137`. The `expansion` denominator
now carries the promotion counters — `promotionsByToken`,
`promotionsByTextSignal`, `promotionTokensRead`, `promotionTokensUnresolved` —
and the two routes are counted apart (`promotionSignal`, `ops.mjs:827`), so a
promotion carried by a token is never blurred with one inferred from prose.

## 11. How to check this document

From the repository root, with Node on `PATH`:

```
node tools/task-graph/cli.mjs coverage
node tools/task-graph/cli.mjs conflicts
node tools/task-graph/cli.mjs critical_path
node tools/task-graph/cli.mjs frontier
node tools/task-graph/cli.mjs expansion
node tools/task-graph/build.mjs
```

Without `--board`, the CLI answers from the board-snapshot **cache** (§8), so
its `boardTasks` count is the snapshot's, not the live board's. The CLI imports
the module fresh on every run, so it measures the reader as it is on disk; the
served `swarm_graph` tool answers with the module the host imported at
start-up (§9). Each answer carries `vocabulary` (§6), `inputs.graph` (the node
and edge counts, §2 and §3) and `inputs.board` (§8), so the vocabulary this
document states can be read back out of any answer.

The document's own claims about the graph's shape are checked by the shipped
suite: `node test/run.mjs` (the graph suite is `test/swarm-graph.test.mjs`).
