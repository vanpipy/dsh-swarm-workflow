# The `swarm_graph` tool contract (Stage 1)

Two sides implement this contract: the **module** under `tools/task-graph/` and the **plugin tool** in
`index.js`. Both sides are written against this file, so they cannot drift apart silently — the test suite in
`test/swarm-graph.test.mjs` drives the tool through the module's exported functions and fails when either side
breaks the contract.

The design this implements: `.agents/designs/swarm-graph-task-design.md` (§R2, §R3, §R4.2, §R6.1).
The requirement set: `.agents/requirements/graph-task-stage1.md`.

---

## 1. Why the module ships in `tools/`

The prototype lives in `.agents/graph/`, and **`.agents/` is neither tracked nor git-ignored in this repository**
(measured: `git clean -fd` takes the corpus, the extractor and the operations script with it). A shipped tool
cannot depend on a directory the user can delete with one command, so the derivation moves into the package
(`tools/` is already in `package.json`'s `files` list) and `.agents/` keeps only what it owns: the **output**
cache (`.agents/graph/corpus-graph.json`) and the **artefacts** the graph is derived from.

**One copy of the parsing rules.** The builder's 26 derivation rules (25 through the defect-fix round; the
utility-fix round added `R-DECISION-OPEN`) and the operations' `OP-*` rules move with
it. The plugin tool never re-implements a rule; it calls `deriveGraph()` and `runOp()`.

---

## 2. Module interface

### 2.1 `tools/task-graph/derive.mjs`

```js
export function deriveGraph({ root, board } = {}) -> { nodes, edges, meta }
```

| Argument | Type | Meaning |
|---|---|---|
| `root` | `string` | absolute path of the workspace root that holds `.agents/`. Required for a real derivation. |
| `board` | `object \| null` | the live board: `{ capturedAt, tasks: [{ id, subject, text, status, blockedBy, writeScopes }] }`. `null` means "no board" — the derivation then runs on the artefacts alone and says so. |

Rules:

- **Pure.** It reads files and returns a graph. It never writes a file and never prints.
- **No baked-in snapshot.** The prototype carries a hard-coded `BOARD_SNAPSHOT` (`build-corpus-graph.mjs:69-…`)
  and a root derived from the module's own location (`REPO = path.resolve(HERE, '..', '..')`, `:36`). Both become
  arguments: `root` and `board`. When `board` is supplied, the embedded snapshot is **not** used.
- **Same shape as today.** `{ nodes, edges, meta }` with `derived.{rule, source, line}` on every element, so the
  corpus JSON and the live graph are the same object.
- **Degradation is visible, never silent.** A missing `.agents/` yields `{ nodes: [], edges: [], meta: { degraded: 'no workspace artefacts', degradedReason, degradationChecks: [] } }`.

### 2.2 `tools/task-graph/ops.mjs`

```js
export const OP_NAMES = ['coverage', 'conflicts', 'critical_path', 'frontier', 'expansion']
export function runOp(op, graph, context = {}) -> object
```

- `op` — one of `OP_NAMES`. An unknown op throws.
- `graph` — what `deriveGraph()` returned.
- `context` — `{ board, root }`.

Every answer carries the §R6.1 envelope the prototype already emits:

```js
{
  op, degraded, degradedReason, degradationChecks: [],
  vocabulary: { ... }, inputs: { ... }, denominator: { ... },
  result: { ... },            // the op-specific payload, under this key
}
```

The op-specific payload lives under **`result`** — one key, always present (an empty object when the op has
nothing to report). The plugin tool copies `result` straight into its own answer, so the key is part of the
contract, not an implementation detail.

`runOp` never prints and never reads a file. The CLI wrapper is a separate entry point.

### 2.3 `tools/task-graph/index.mjs` (barrel)

```js
export { deriveGraph } from './derive.mjs'
export { runOp, OP_NAMES } from './ops.mjs'
export function resolveRoot(explicit) -> { root: string | null, tried: string[] }
```

`resolveRoot` rules: use `explicit` when it is given; otherwise start at `process.cwd()`; walk up to **five**
parents looking for a directory that contains `.agents/`; return the first hit with the list of directories tried.
No hit → `{ root: null, tried: [...] }`, and the tool reports the directories it tried.

### 2.4 CLI wrappers (for the repository, not for the plugin)

- `tools/task-graph/build.mjs` — writes `.agents/graph/corpus-graph.json` (the cache).
- `tools/task-graph/cli.mjs` — `node tools/task-graph/cli.mjs <op>` prints one JSON document.

Both are thin: they parse arguments, call the exported functions, and print.

### 2.5 The prototype in `.agents/graph/` becomes a wrapper, not a second copy

The prototype files `.agents/graph/build-corpus-graph.mjs` and `.agents/graph/graph-ops.mjs` held the **only**
copy of the derivation rules and the five operations. They move into the package. What stays in `.agents/graph/`
is a **thin wrapper** — a few lines that call the package and write/print — so the paths every existing report
cites still resolve, and so there is exactly one copy of every rule:

| Path after the move | Content |
|---|---|
| `.agents/graph/build-corpus-graph.mjs` | wrapper: derive through the package, write `.agents/graph/corpus-graph.json`, print the count line |
| `.agents/graph/graph-ops.mjs` | wrapper: call the package's `runOp`, print one JSON document |
| `.agents/graph/corpus-graph.json` | the cache (an output, not a source) |

The wrapper is a convenience for the repository's own workflow; the package is the source of truth.

---

## 3. The plugin tool

Registered next to the three pass-through primitives (`index.js:1779-1798`), assembled in
`buildSwarmToolDefinitions(ctx)` (`index.js:1204`).

**Name:** `swarm_graph`
**Availability (changed by the consistency audit, 2026-12-06):** it is registered when the host offers the
**tool registry** — not the board service. The graph derives itself from the workspace's artefacts, so gating it
on the teams service took the whole capability away from a host without teams; the board is a bonus the answer
reports on, not a precondition for the tool existing. The board's absence is reported as degradation
(`board unavailable: …`), never as a missing tool.

### 3.1 Parameters

| Name | Type | Meaning |
|---|---|---|
| `op` | `enum` — `coverage`, `conflicts`, `critical_path`, `frontier`, `expansion` | which question to answer. Required. |
| `root` | `string` | the workspace root that holds `.agents/`. Optional; see `resolveRoot`. |

**Not in Stage 1:** `work_item`. The operations answer over the whole corpus; scoping one answer to one work
item is a Stage 2 question, and a parameter that silently does nothing is worse than no parameter.

### 3.2 Execution

1. Resolve the root (`resolveRoot(args.root)`).
2. Read the live board through the same authority path `swarm_task` uses (`boardAuthority(agent, exec?.parent)` →
   `teams.listTasks(authority)`), and project each task into the builder's board shape:
   `{ id, subject, description, status, blockedBy, writeScopes }` — `description` is the task's description, the
   part the derivation rules read. (The module accepts `text` as well, so a caller that keeps the old name still
   works; the host's own name is the one the plugin sends.)
3. `deriveGraph({ root, board })`.
4. `runOp(op, graph, { board, root })`.
5. Return the eleven keys:
   `{ op, degraded, degradedReason, degradationChecks, vocabulary, inputs, denominator, result, resultKeys,
   relayed, authority }`.
   - `result` — the operation's own payload; `resultKeys` names its keys, so a reader knows what it carries
     without knowing the shape of every operation in advance.
   - `relayed` / `authority` — the authority model `swarm_task` already publishes: whether the board was read
     through an ancestor and under whose authority. A lane that reads the graph can tell a direct read from a
     relayed one.

### 3.3 Degradation (loud, never silent)

| Condition | `degraded` | `degradedReason` |
|---|---|---|
| the host has no agent teams service | `true` | `board unavailable: this host has no agent teams service` |
| the caller's lineage carries no team member | `true` | `board unavailable: This session is not a team member, …` |
| the board cannot be read | `true` | `board unavailable: …` |
| no `.agents/` under any root tried | `true` | `no workspace artefacts` (with the directories tried) |
| the board is present but empty | `false` | — (an empty board is a fact, not a failure) |

### 3.4 What it must never do

- Never write to the board, the `.agents/` directory, or anything else. It is a read.
- Never keep state between calls: it re-derives every time.
- Never expand the assignment: it reports what is uncovered; the Coordinator decides what becomes a task.
- Never answer for a lane that is not on the board: `coverage` is about tasks, and a task that does not exist is
  not covered.
- Never state a readiness rule of its own: `frontier` reports the board's rule — every blocker names a board task
  whose status is completed, and a blocker that names no task is not completed — in `result.readyMeaning`, so the
  graph and the board never disagree about what "ready" means.

---

## 4. Acceptance checks (one per criterion)

| # | Criterion | How it is checked |
|---|---|---|
| C1 | `swarm_task` gains `set_dependencies`, mapping the tool's `blocked_by` to the service's `blockedBy` | `test/swarm-tools.test.mjs` — the relay payload, the CAS, the authority rule, the refusal without a blocker list, and the host's own refusal surfaced unchanged |
| C2 | the module derives a graph from a given root and a given board, with no baked-in snapshot | `test/swarm-graph.test.mjs` — derive against a fixture workspace, then derive again with a different board and see the board change |
| C3 | `runOp` answers the five questions and returns the envelope | `test/swarm-graph.test.mjs` — five ops, each with `degraded`, `degradedReason`, `degradationChecks`, `vocabulary`, `inputs`, `denominator` |
| C4 | the tool degrades loudly when the board or the artefacts are missing | `test/swarm-graph.test.mjs` — no teams service → `board unavailable`; empty root → `no workspace artefacts` with the roots tried |
| C5 | the tool is registered on the tool registry alone, and its name is in the plugin's tool list | `test/swarm-graph.test.mjs` (a host without the teams service still builds it) + `test/gating.test.mjs` (scenarios B, C, D) + `test/client-registration.test.mjs` |
| C6 | the plugin's own checks stay green | `node test/run.mjs` — every suite, including the policy self-check |
| C7 | the design's edge names are what the tool emits | `test/swarm-graph.test.mjs` — the `vocabulary` map carries the design's eleven names |
| C8 | the answer discloses the authority the board was read under | `test/swarm-graph.test.mjs` — a direct read (`relayed: false`, `authority: the caller`) and a relayed read through an ancestor (`relayed: true`, `authority: the ancestor`) |
| C9 | `frontier` states the board's own readiness rule | `test/swarm-graph.test.mjs` — `result.readyMeaning` names the completed-blocker rule and does not say "or absent" |

Every check needs a **failure proof**: a mutation that makes it fail, recorded in the lane report.

---

## 5. The consistency-audit fix round (2026-12-06)

The tool audit (`.agents/reports/tool-consistency-orthogonality-audit.md`) found nine consistency findings and six
orthogonality findings. The user chose to fix them all. What changed in this contract:

| Finding | Change |
|---|---|
| O2 — the graph was gated on the board service it only partly needs | §3 Availability: the tool registry alone |
| C7 — the authority model was visible in one tool and invisible in the other | §3.2 step 5: `relayed` and `authority` |
| C6 — the output schema was loose where the other three tools are strict | the answer declares all eleven keys, and `degradationChecks` is a list of `{check, ok, detail}` |
| C2 — "ready" meant two things | §3.4: the module states the board's rule in `readyMeaning` (the code always matched the board; the module's note did not) |
| C1 — the same board field had two names in one session | `swarm_task` publishes `ownerName` beside `owner` |
| C5 — the plugin's board list was an unpaged subset | `swarm_task` gained the host's own filters (`status`, `owner`, `ready`) and paging (`cursor`, `limit`, `nextCursor`) |
| O4 — the board was read into two shapes | §3.2 step 2: one shape, the host's name, with `text` accepted as well |

Deliberately unchanged: C8 (the plugin's `delete` refusal stays a dead branch — the host's own tool is the one
that deletes), C9 (`swarm_worktree` keeps its shape), O5 (one `depends_on` edge type with two kinds of dependency),
O6 (the plugin cannot create a task; the host can).

---

## 6. The utility-fix round (2026-12-08, U1–U4 of `.agents/requirements/graph-utility-fixes.md`)

The envelope, the degradation table and §3.4 are unchanged. What changed is inside `result` payloads and the
derive findings — `resultKeys` names the new keys without a contract edit per field:

| Fix | Change |
|---|---|
| U1 | `coverage` result gains `coverageHeadline`: `{ taskCovered, reportEvidenced, genuinelyUncovered, denominator, notions, reconciliation }` — three labelled numbers that partition the requirement blocks, each notion naming the board by provenance (`describeBoard`), never a hardcoded "live board". `perWorkItem` entries gain `coveredByTaskIdsNotion` / `evidencedByReportIdsNotion`. Measured: the historical-credit prose in the decision record is not reproducible — `satisfies` edges only target board tasks and both consistency sets' `coveredByTaskIds` are `[]`; the arrays are labelled with that actual notion. |
| U2 | `R-SOURCE-POINTER` widens: every repo-relative path a requirement block's `source:` field names is resolved against the repo root; non-report paths that do not exist are flagged in `findings.danglingPointers.namedPaths` (`{requirement, path, source, line, evidence}`), never as edges. Deleted `docs/` and `runtime-note.md` pointers are named there. Existing report pointers keep the F1 behaviour: flagged **and** excluded from evidence. |
| U3 | new rule `R-DECISION-OPEN` (rules 25 → 26): decision-record lines carrying an open-decision marker (`unpushed`, `user's call`, `needs a restart`, `blocked on`, `proof bed went\|left with`) are recorded on the decision node as `props.openDecisionLines`, never as `discovered_work` (that bucket stays report-only). `expansion` result gains `standingDecisions` (one entry per decision record: id, path, title, `openDecisionLines`, `informs` targets); its `denominator` gains `decisionRecords` and `openDecisionLines`. |
| U4 | F8 gap closed: the `expansion` ghost-task `derived` string was the last hardcoded "the live board does not contain"; it now uses `describeBoard(board)` (or "no board was read"), so a cache-input answer contains no unnegated "live board" claim. |

## 7. The graph-redesign round (adopted 2026-12-07, I1–I5 of `.agents/requirements/graph-redesign-impl.md`)

Ops-only (U5 A+C, U6 B+A tool halves; the C coordinator conventions are process, recorded in
`.agents/decisions/2026-12-07-adopt-l4-l5-redesign.md`). derive, the rule count (26), the envelope and §3.4 are
unchanged; no cache rebuild. Every new field is inside `result`; `resultKeys` names them.

| Req | Change |
|---|---|
| I1 (U5-A) | `expansion` result gains `discoveryPartition` `{ counts (7 classes: heading, bare-marker, table-row, meta-label, report-header, prose-mention, actionable), examples (≤6 per excluded class), reconciliation, notion }` — classifier v2 exactly per `graph-l4-discovery-redesign.md` §4.1, a pure function of node text + the `discoveryShape` signal; `actionableDiscoveredWork` (the actionable subset, entries carry `promotionToken`); `headline` (the actionable count with its structural-class notion, never the raw count alone). `denominator` gains `actionableDiscoveredWork` / `boilerplateDiscoveredWork`; each `unpromotedDiscoveredWork` entry gains `partitionClass`. Existing keys (`discoveredWorkNodes`, `unpromoted`, `promoted`, `discoveryShape`) unchanged; actionable + excluded = discoveredWorkNodes. |
| I2 (U5-C) | each actionable entry gains `promotionToken`: the ready-to-paste `discovered:<report-file>:<line>` node-id spelling `parseDiscoveryToken` already accepts, built by pure string manipulation from `props.report`/`props.line` (no file reads, no derive change). The existing token → `promoted_to` machinery does the rest. |
| I3 (U6-B) | `boardDependencyFinding` `{ present, boardTasks, blockedByEdges, boardSource: describeBoard(board), consequence, remedy }` published in BOTH `critical_path.result` and `frontier.result`; counted from the answer's own board argument; the remedy names `swarm_task set_dependencies` with `blocked_by` + `expected_revision` and the host refusals. |
| I4 (U6-A) | `critical_path` result gains `dependencySemantics` (dependent → dependency; execution order is the reverse; a closed gate's downstream is unblocked), `nodeStates` (per wi in the depends_on DAG: `{ node, requirementBlocks, evidencedBlocks, liveTaskLinks, openness, notion }`; open = ≥1 live task link ≠ completed; closed = all links completed OR zero links and ALL blocks report-evidenced; unknown otherwise, never guessed), `actionableOrder` (whole wi DAG, dependencies first; a cyclic DAG degrades to the rejection note, never a fake order), `firstActionable` (first `open` node, conservative; null + explicit note when none), `openChain` (longest chain restricted to non-closed nodes, or null + note), `corpusDependencyFinding` (when the DAG carries no open node: names the disconnected open work items with live task links). `gatingItem` gains `openness`; `denominator` gains `openWorkItems` / `closedWorkItems` / `unknownWorkItems`. The all-nodes `longestChain` / `gatingItem` view stays. When board blocked_by edges exist the wi-level fields describe an empty wi DAG (the board DAG is task-level; frontier states the board's own rule). |
| I5 | `frontier` stays board-only (§3.4 / C9): it gains only `boardDependencyFinding`, no work-item readiness. derive.mjs unchanged, rules stay 26, no cache rebuild. |

