# T1 — The task graph is a defined artefact of this bundle

Requirement of record: **`task-graph-establishment/T1`** — block T1 of
`.agents/requirements/task-graph-establishment.md:10-27`. The requirement file
was read first; where it and my brief disagreed, the file wins (§ "Disagreements"
below).

Lane: `graph-definer` (Developer). Repo: `D:\project\dsh-plugins\dsh-swarm-workflow`,
branch `004-graph-task-capability`. No git write command was run.

## Verdict by acceptance criterion

| # | criterion | verdict | evidence |
| --- | --- | --- | --- |
| 1 | `docs/graph-capability/README.md` states every node type, every edge type, the derivation rule behind each edge, and the `file:line` that implements each | **met** | `docs/graph-capability/README.md` §2 (8 node types, creation site each), §3 (12 edge types, derivation rule + creation site each) |
| 2 | the same document states the five questions, the id conventions, where each is parsed today, and which convention the current reader does **not** honour | **met** | §4 (five questions, denominator line, implementation line, result keys), §7 (four conventions, each with its parse site and a honoured/not-honoured verdict) |
| 3 | all five questions answered against this repository's corpus with `degraded: false`; each denominator line reported verbatim | **met** | CLI/probe: five denominators below, all `degraded: false`; shipped tool `swarm_graph`: five denominators below (the tool prints `degraded:` only when it is true — `index.js:1680` — and it printed none) |
| 4 | no artefact holds a stored copy of the graph; the document lists every machine-written file under `.agents/graph/` with its regenerate command; the snapshot is labelled a cache **where it is read** | **met** | §8 (four files, two machine-written, regenerate command each); `tools/task-graph/build.mjs:29` (marker), `:44-58` (loader attaches it), `:26` (the path); `inputs.board` before/after below |
| 5 | `node test/run.mjs` exits 0 and prints `ALL SUITES PASSED (12 suites, 843 checks)` | **met** | verbatim below, exit 0, no count diff |
| 6 | `node docs/validation/graph-lab/tools/run.mjs` exits 0 and reports `checks: 43 total — 33 PASS, 10 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP` | **met** | verbatim below, exit 0 — re-run **after** the concurrent `derive.mjs` change landed, still the expected line |
| 7 | `git status --porcelain` shows only the intended files | **met** | ` M README.md`, ` M tools/task-graph/build.mjs`, `?? docs/graph-capability/`, plus ` M tools/task-graph/derive.mjs` and `?? .agents/` which are **the parallel `id-reader` lane's**, not mine |

## What changed (file:line)

### 1. `docs/graph-capability/README.md` — NEW (263 lines, 19,064 bytes, LF-only)

The one place in the bundle where the task graph is written down. Ten sections:

| section | content |
| --- | --- |
| header | what the document is, and how to read the citations (symbol names are the stable anchor; `derive.mjs` was edited in parallel while the document was written) |
| §1 | the graph is derived, never stored; the two surfaces (the shipped tool `index.js:1616-1775`, the CLI `tools/task-graph/cli.mjs:57-98`) and the board each reads |
| §2 | the 8 node types, what each is, where it comes from, and the line that creates it |
| §3 | the 12 edge types, from → to, the derivation rule, and the line that creates it |
| §4 | the five questions, the denominator each reports, the line that implements it, and the `resultKeys` each returns |
| §5 | the answer envelope, field by field, with the line each field is built at |
| §6 | the design's vocabulary against the code's — the published 11-row mapping, the three prototype-only edges, and the two differences (`ghost_task` → `historical_task`; 11 design names vs 12 emitted) |
| §7 | the four id conventions, each with its parse site and a honoured / **not** honoured verdict |
| §8 | what is a cache: the four files under `.agents/graph/`, which are machine-written, the command that regenerates each, and the cache marker with the code that attaches it |
| §9 | the reader's current limits, as measured |
| §10 | the commands that check the document |

### 2. `tools/task-graph/build.mjs` — the loader now names the cache (124 lines, LF-only)

| line | change |
| --- | --- |
| `:25-26` | `BOARD_REL` — unchanged (`.agents/graph/board-snapshot.json`) |
| `:28-29` | **new** `export const BOARD_CACHE_MARKER = 'board snapshot cache (not a live board)';` |
| `:31-43` | the `loadBoard` doc comment now says the snapshot is DATA, is stale by nature, and that the returned board carries the marker and its path in `capturedBy` because that string is what an answer publishes as `inputs.board.source` (`tools/task-graph/ops.mjs:817`) |
| `:44-58` | `loadBoard()` rewritten: it reads the snapshot, and returns `{...snapshot, capturedAt, capturedBy: \`${BOARD_CACHE_MARKER}: ${rel} — captured ${capturedAt}\` + (capturedBy ? \` by ${capturedBy}\` : '')}` (`:49-56`) — the marker string, the snapshot's own path (`rel`, `:51`), its capture time and its capturer |
| `:97`, `:102` | `buildGraph()` and its `board === undefined ? loadBoard(resolved.root) : board` default — unchanged in behaviour, now reaching the marked loader |

### 3. `README.md` — the pointer (519 → 525 lines, 30,419 → 30,771 bytes)

`README.md:136-140`, directly under the `### \`swarm_graph\`` section:

> The graph's vocabulary and the rules that derive it — every node type, every edge type, the rule behind each edge, the five questions, the id conventions and which of them the current reader honours, and what under `.agents/graph/` is a cache — are written down in `docs/graph-capability/README.md`, with the `file:line` that implements each name.

## The five answers, verbatim

### Shipped tool `swarm_graph`, live board, root `D:\project\dsh-plugins\dsh-swarm-workflow`

```
swarm_graph coverage
  root: D:\project\dsh-plugins\dsh-swarm-workflow
  denominator: requirementBlocks=153, requirementSets=16, boardTasks=11, writtenIds=149, derivedIds=4, laneReports=88
swarm_graph conflicts
  denominator: boardTasks=11, declaredWriteScopes=14, filesWithOwnershipClaims=11, filesWrittenByAnyReport=47
swarm_graph critical_path
  denominator: boardTasks=11, boardTasksWithBlockers=4, boardDependencyEdges=5, requirementFileDependencyEdges=5
swarm_graph frontier
  denominator: boardTasks=11, completedTasks=6, readyTasks=3, blockedTasks=2, requirementBlocks=153, requirementsWithNoTask=141
swarm_graph expansion
  denominator: discoveredWorkNodes=113, unpromoted=113, promoted=0, liveBoardTasks=11, ghostTaskIds=64, laneReports=88
```

No `degraded:` line appears in any of the five, and the render prints that line
only when the answer is degraded (`index.js:1680`), so all five are
`degraded: false`. The live board holds 11 tasks with 5 dependency edges.

### CLI path, board-snapshot cache, same root (probe over the same modules the CLI uses)

```
--- coverage
  degraded: false
  denominator: {"requirementBlocks":153,"requirementSets":16,"boardTasks":10,"writtenIds":149,"derivedIds":4,"laneReports":90}
--- conflicts
  degraded: false
  denominator: {"boardTasks":10,"declaredWriteScopes":12,"filesWithOwnershipClaims":11,"filesWrittenByAnyReport":47}
--- critical_path
  degraded: false
  denominator: {"boardTasks":10,"boardTasksWithBlockers":0,"boardDependencyEdges":0,"requirementFileDependencyEdges":5}
--- frontier
  degraded: false
  denominator: {"boardTasks":10,"completedTasks":4,"readyTasks":6,"blockedTasks":0,"requirementBlocks":153,"requirementsWithNoTask":145}
--- expansion
  degraded: false
  denominator: {"discoveredWorkNodes":113,"unpromoted":113,"promoted":0,"liveBoardTasks":10,"ghostTaskIds":65,"laneReports":90}
```

The two surfaces differ because they read different boards (live: 11 tasks, 5
dependency edges; cached snapshot: 10 tasks, 0) and because the corpus grows
while the lanes work: the probe's `laneReports` (90) is two ahead of the tool
run's (88), and the discovered-work count moved 109 → 113 over the lane. The
graph itself: 553 nodes, 2,375 edges, 8 node types, 12 edge types.

`node tools/task-graph/cli.mjs coverage` prints the same marker (checked by
grepping the CLI's own JSON output).

## `inputs.board` before and after

**Before** — identical in all five answers; the cache was published as if it
were just another source:

```json
{"capturedAt": "2026-12-06T14:44:00+08:00", "source": "corpus-graph lane, team_task_list (read-only) — refreshed for the task-9 ops lane", "tasks": 10}
```

**After** — identical in all five answers; the source now names the cache, the
file it came from, its capture time and its capturer:

```json
{"capturedAt": "2026-12-06T14:44:00+08:00", "source": "board snapshot cache (not a live board): .agents/graph/board-snapshot.json — captured 2026-12-06T14:44:00+08:00 by corpus-graph lane, team_task_list (read-only) — refreshed for the task-9 ops lane", "tasks": 10}
```

`capturedAt` is unchanged: the capture time is still the snapshot's own, and the
marker is added around it, not over it.

## The two commands, verbatim

```
> node test/run.mjs
  capability-probe.test.mjs 22 checks
  client-registration.test.mjs 10 checks
  host-surface.test.mjs    19 checks
  11 test suites, 843 checks executed (the policy self-check is step 12 of 12 and prints its own counters)

ALL SUITES PASSED (12 suites, 843 checks)
[exit code 0]
```

No diff against the expected line — 12 suites, 843 checks.

```
> node docs/validation/graph-lab/tools/run.mjs
SUMMARY
  checks: 43 total — 33 PASS, 10 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
  by layer:
    A: 25 PASS, 0 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP — layer A — the frozen corpus with no board
    B: 3 PASS, 4 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP — layer B — the three board states
    C: 2 PASS, 4 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP — layer C — the synthetic cyclic fixture
    D: 3 PASS, 2 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP — layer D — determinism and hermeticity
  exit: 0 — every check passed or reproduced a registered known defect
[exit code 0]
```

No diff against the expected line. This run was made **after** the parallel
`id-reader` lane's change landed in `tools/task-graph/derive.mjs`, so the
counts are the post-change counts; the bed's `B-07` known defect ("the
populated-board answer names the board file it was computed against and does
not call a file-backed board a live board") is still KNOWN-DEFECT, because the
bed passes its own fixture boards and never goes through the loader.

## Disagreements with the brief (the requirement file wins)

1. **The `id:` line is no longer unparsed.** The brief said: "write the
   document against the CURRENT behaviour and say plainly that the `id:` line is
   not yet parsed." While the lane ran, the parallel `id-reader` lane landed a
   change into `tools/task-graph/derive.mjs` (`git diff --stat` → 44 insertions,
   5 deletions) that adds `const ID_FIELD_RE = …` at `derive.mjs:71` and reads
   it at `:320`, `:359`, `:383`. Verified against the committed version:
   `git show HEAD:tools/task-graph/derive.mjs` contains **no** `ID_FIELD_RE`
   (it has only `HEADING_ID_RE`, `PLAIN_ID_RE` and the `requirement|check|source`
   `FIELD_RE`), so the change is a working-tree change that is not yet
   committed. The document therefore states the truth in both time frames: §7
   marks the `id:` convention "Yes, in the working tree" and §9 says that on the
   last commit the block is identified positionally instead. **The convention
   the current reader still does not honour is the promotion path** (§7, last
   row: no board task carries a `discovers:` token, so `promoted` is 0 against
   111 discovered-work nodes).

2. **The requirement file asks for more than the brief's criteria.** T1 also
   requires that "every id in an answer names the file and line it came from".
   That behaviour belongs to `tools/task-graph/derive.mjs` (another lane's
   file) and to the tool's own render (`index.js:1689`: "the full answer is in
   the structured result; every id it names carries the file and line it came
   from"). I did not change it and did not audit it — see "Not covered".

## Not covered

- **The `id:` reading itself.** I documented where it is parsed and that it is
  not yet committed; I did not verify the *behaviour* it produces (which blocks
  carry which ids) beyond the denominators above, because that change is
  another lane's and it was still moving while I wrote.
- **`.agents/graph/build-corpus-graph.mjs`** reads the snapshot with a raw
  `JSON.parse` (`:29`) and hands it to `buildGraph` unchanged, so a graph built
  through that wrapper still carries the unmarked source string. The wrapper is
  under `.agents/graph/`, which my scope forbids me to edit; it is reported in
  §9 of the document as a known gap for the Lead.
- **`tools/task-graph/ops.mjs`** — I changed nothing there. The "live board"
  wording in the envelope is task-10's; my marker reaches the answer through the
  loader's `capturedBy`, not through ops.
- **"every id in an answer names the file and line it came from"** — a property
  of `derive.mjs` and of the answer payload, not of the document. I did not
  audit it.
- I read the cited regions of `derive.mjs`, `ops.mjs`, `build.mjs`,
  `index.js`, `cli.mjs` and `README.md`, not those files end to end.
- I did not re-run the historical suites beyond the two required commands, and
  I did not run `scripts/doc-check` (this bundle's suite is `test/run.mjs`).
- **Evidence budget.** The stated budget was 20 read-phase tool calls. I used
  14 for the target list, then 7 more after the parallel lane shifted every
  `derive.mjs` line number — I had to re-anchor every citation, so the
  document's line numbers are the ones in the tree at the moment of writing
  rather than the ones I first read. That is one call over the stated budget;
  the extra calls were reads of paths already on the frozen target list, not new
  targets, and no target-set change was logged.

## Failures

None. Every command above exited 0, and the two required summary lines are
exactly the expected ones.
