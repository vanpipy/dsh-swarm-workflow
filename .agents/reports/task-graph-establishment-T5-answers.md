# task-graph-establishment/T5 — the five answers, made true

**Requirement:** `task-graph-establishment/T5` (the ANSWERS half; the proof and re-baseline over them is task-12's job).
**Lane:** Developer (`edge-maker`).
**Files owned:** `tools/task-graph/derive.mjs`, `tools/task-graph/ops.mjs`, this report. Nothing else was written; no commit, no push, no branch.

**One operational note first:** while this lane worked, a **concurrent writer applied part of this same change to the same two files** — the `derive.mjs` changes (the cycle-aware `longestChain`, the `present` flag, the provenance default) and the `opCriticalPath` chain/gating changes were already in the tree when I read them back, and the board-helper block was inserted twice into `ops.mjs` (`SyntaxError: Identifier 'boardIsPresent' has already been declared`, see §5). Every one of those writes matched the plan this lane had already made; each was re-derived and kept, and the duplicate copy was removed. The lead should know that two writers were active on these files.

---

## 1. What I established — the rule that was wrong, and where it lived

### D1 — a dependency cycle was reported as absent
- **The rule:** "this dependency graph has no cycle" was **asserted, never computed**.
- **Carried by:** `ops.mjs` `opCriticalPath` — `cycleDetected: false` hard-coded beside a constant note; and in the reader `derive.mjs` `longestChain` — the DFS did `if (stack.includes(nxt)) continue;`, so the back edge that **is** the cycle was skipped silently and the walk never reported the cycle it walked through. The memo was not stack-aware either: a node whose subtree held a cycle was memoised with a chain that depended on the stack it had been reached through.
- **How I know:** a board with A blocked by B and B blocked by A answered `cycleDetected: false` and a chain of **one** node — the walk had entered the cycle and dropped out of it without a word (probe D1).

### D2 — the longest chain dropped its leaf
- **The rule:** the chain is the longest path through the dependency graph; the reported path names **every** node on it, the leaf included.
- **Carried by:** `derive.mjs` `longestChain` — `let best = { length: 0, path: [] }`; a node with no outgoing edge produced an EMPTY path, so the parent prepended itself to nothing and the leaf was never in the chain.
- **How I know:** a three-task chain reported `path: [task-C, task-B]` — the leaf `task-A` missing — and `length: 2` where the path held 2 of the chain's 3 nodes (probe D3).

### D3 — the chain's edge list missed its last hop
- **The rule:** `longestChain.edges` carries every edge of the chain, **including the edge into the leaf**, and `lengthInEdges` is the number of those edges.
- **Carried by:** `ops.mjs` `opCriticalPath` — `chainEdges = chain.path.slice(0, -1).map(...)` (the last hop is missing whenever the path is right) and `lengthInEdges: Math.max(0, chain.path.length - 1)` (computed over the truncated path, so it could never equal the real edge count).
- **How I know:** the three-task chain reported **1** edge and `lengthInEdges: 1` where the true count is 2 (probe D3).

### D4 — the gate's `downstream` listed the node it gates
- **The rule:** `gatingItem.downstream` names what the gate **BLOCKS**; the gate never appears in its own downstream.
- **Carried by:** `ops.mjs` `opCriticalPath` — the walk followed `e.from === cur` and collected `e.to`, i.e. the gate's own **dependencies** (the board edge runs from the blocked task **to** its blocker); and it had **no visited set**, so a cycle made it walk forever.
- **How I know:** BEFORE `gate: task-B, downstream: [task-A]` — task-A is what task-B waits for. AFTER `gate: task-A, downstream: [task-B, task-C]` — what task-A blocks (probe D4).

### D5 — an empty board was reported as a degradation
- **The rule:** a board that exists and holds no task is a **measurement**, not a missing board.
- **Carried by:** `ops.mjs` `commonChecks` — `const boardPresent = boardTasks.length > 0;` — the check asked "are there *tasks*?", so a board that was there was reported as "board unavailable", and every op inherited `degraded: true`.
- **How I know:** BEFORE all five ops answered `degraded: true` with the check `ok: false`, detail "board unavailable (design §R4.2 degrade: …)" (probe D5).

### D6 — an absent board and an empty board looked the same
- **The rule:** the answer must be able to say "no board was read" and "the board was read and is empty" as two different facts.
- **Carried by:** `derive.mjs` `normalizeBoard` computed a `present` flag and `publicBoard` **dropped** it, so the distinction died at the boundary; `ops.mjs` `envelope` published `inputs.board` as an object in every case (`{capturedAt:null, source:null, tasks:0}` for no board at all).
- **How I know:** BEFORE `inputs.board` was an object even when no board was read. AFTER it is `null`, while the empty board's `inputs.board` carries `present:true, empty:true, tasks:0` (probes D5/D6).

### D7 — the answer did not say which board it read
- **The rule:** the answer names the board it read and says when that board is a **cache** rather than a live board, while still reporting the board's own edge count.
- **Carried by:** `ops.mjs` `opCriticalPath` — the literal "the live board carries N blocked_by edge(s)" for **every** board, including one read from a file; and `derive.mjs` `normalizeBoard` defaulted a board that records no provenance to "the live board (supplied by the caller)".
- **How I know:** BEFORE the file-backed board's `sourceReason` said "the live board"; AFTER it says `the board snapshot cache (.agents/graph/board-snapshot.json) carries 1 blocked_by edge(s) across 2 tasks…` and the check `claims "live board"` is false (probe D7).

---

## 2. What I changed

### `tools/task-graph/derive.mjs`
| file:line | symbol | change |
|---|---|---|
| `:174` | `normalizeBoard` | the default `capturedBy` for a board that records no provenance is now `'a board supplied by the caller (its provenance is not recorded)'` — the reader must not invent liveness |
| `:183` | `publicBoard` | the board keeps its `present` flag, so "no board" and "a board with no tasks" survive the boundary |
| `:293` | `longestChain` | rewritten: the leaf is part of the path; a back edge is **recorded as a cycle** and not walked through; the memo is stack-aware (a node whose subtree holds a cycle is not memoised); returns `{ length, path, cycles }` |

### `tools/task-graph/ops.mjs`
| file:line | symbol | change |
|---|---|---|
| `:856` | `boardIsPresent` | the one predicate for "a board was read" (`null`/`undefined`/`present === false` ⇒ absent) |
| `:860` | `boardPath` | the file the board was read from (`board.path`, else parsed out of the `capturedBy` cache marker) |
| `:873` | `describeBoard` | how the answer names the board: live board / snapshot cache (with its file) / a board of some other kind — never "live" for a file |
| `:534` | `opCriticalPath` | `boardLabel` — the answer's own wording about the board it read |
| `:546` | `opCriticalPath` | the chain edges are the consecutive pairs of the path; with the leaf in the path the edge into it is one of them |
| `:561-562` | `opCriticalPath` | `cycles` / `cycleMembers` are read from the reader's cycle report |
| `:564-600` | `opCriticalPath` | the gate's downstream walk now names the nodes the gate **BLOCKS** (the board edge runs blocked→blocker), with a **visited set**; the nodes the gate waits for are collected separately and removed from the downstream (in a cycle a node can be both) |
| `:617-622` | `opCriticalPath` | `sourceReason` names the board read, says "cache" for a snapshot cache, and still interpolates the board's **own** edge count |
| `:630-637` | `opCriticalPath` | `longestChain.length` is the node count, `lengthInEdges` is the number of the chain's edges, `cycleMembers` is published **inside** the chain (no new top-level result key) |
| `:653-656` | `opCriticalPath` | `cycleDetected` is computed from the reader's cycle report; the note is cycle-aware and no longer claims "this corpus has none" when a cycle was found |
| `:916-928` | `envelope` | `inputs.board` is `null` when no board was read; otherwise it carries `present`, `empty`, `capturedAt`, `source`, `tasks`, `path` |
| `:949`, `:961-964` | `commonChecks` | "board available" is ok whenever a board was read; an empty board says so in its detail and is **not** a degradation |

**Not changed (deliberately):** the reporter's **result-key sets** are untouched — no new top-level result key, no new envelope key; every new field lives inside `longestChain`, `inputs` or `denominator`. The board's `blocked_by` edge count in `sourceReason` is still interpolated from the board's own edges, never hard-coded.

---

## 3. Evidence

**Probe (throwaway, not a deliverable):** `C:\Users\leroy\AppData\Local\Temp\t5-answers\probe.mjs`
The BEFORE side is the working-tree copies taken **before** the edit: `derive.before.mjs` (SHA-256 `DB449FF4BB7633CF27AFEFF75399C0A416626B576E416BB7B814077A18933197`) and `ops.before.mjs` (SHA-256 `D3111BACF0667A935A73F38A59C088B229711CA84EC712DB70BD997933B1BA58`), the latter's import redirected to `./derive.before.mjs`.

**Command:** `node C:\Users\leroy\AppData\Local\Temp\t5-answers\probe.mjs` → exit 0.

| # | defect | BEFORE | AFTER |
|---|---|---|---|
| D1 | cycle board → `cycleDetected` / members | `false` / `null` | **`true`** / `["task:task-A","task:task-B"]` |
| D1 | cycle board → chain path / note | `["task:task-A"]` / "…this corpus has none" | `["task:task-A","task:task-B"]` / "a dependency cycle was detected among task:task-A, task:task-B — the chain above is the longest simple path through it, not a sorted one" |
| D2 | no-cycle board → `cycleDetected` | `false` | `false` (no regression) |
| D3 | 3-task chain → path / length / lengthInNodes / lengthInEdges / edges | `[task-C,task-B]` / 2 / 2 / 1 / 1 edge | **`[task-C,task-B,task-A]`** / 3 / 3 / **2** / **2 edges** |
| D4 | chain → gate / downstream | `task-B` / `["task-A"]` (what it waits for) | **`task-A`** / **`["task-B","task-C"]`** (what it blocks) |
| D5 | empty board → degraded per op / board check | all five `true` / `ok:false` "board unavailable…" | **all five `false`** / **`ok:true`** "the board is present and holds 0 tasks — an empty board is a fact, not a degradation" |
| D5 | empty board → `inputs.board` | `{capturedAt,source,tasks:0}` | **`{present:true, empty:true, capturedAt, source, tasks:0, path:null}`** |
| D6 | absent board → degraded per op / `inputs.board` | all five `true` / `{capturedAt:null,source:null,tasks:0}` | all five `true` (still degraded) / **`null`** — absent is now distinguishable from present-and-empty |
| D7 | file-backed board → `sourceReason` | "the live board carries 1 blocked_by edge(s) across 2 tasks…" | **"the board snapshot cache (.agents/graph/board-snapshot.json) carries 1 blocked_by edge(s) across 2 tasks…"** |
| D7 | fixture board → `sourceReason` | "the live board carries 2 blocked_by edge(s)…" | **"the board \"graph-lab fixture\" carries 2 blocked_by edge(s)…"** |
| D7 | `claims "live board"` for a file-backed board | `true` | **`false`** |

**The shipped CLI on this repository's own board** — `node tools\task-graph\cli.mjs critical_path` → exit 0 (a fresh run, not the served tool):

```
inputs.board  : { present: true, empty: false, capturedAt: "2026-12-06T14:44:00+08:00",
                  source: "board snapshot cache (not a live board): .agents/graph/board-snapshot.json — …",
                  tasks: 10, path: ".agents/graph/board-snapshot.json" }
source        : requirement-file dependency edges
sourceReason  : the board snapshot cache (.agents/graph/board-snapshot.json) carries 0 blocked_by edges across
                10 tasks — the board has no dependency structure at all — so the requirement-file dependency
                edges (5 edges, rule R-WORKITEM-DEP) are the only depends_on edges that exist
cycleDetected : false
chainPath     : wi:dsh-capability-gap-fixes | wi:verification-campaign | wi:swarm-plugin-consistency-fixes |
                wi:swarm-plugin-consistency-audit      (4 nodes, length 4, lengthInEdges 3, 3 edges)
gatingItem    : wi:swarm-plugin-consistency-audit, downstream: wi:swarm-plugin-consistency-fixes,
                wi:verification-campaign, wi:dsh-capability-gap-fixes
```

**`node test\run.mjs`** → exit **0**, verbatim: `ALL SUITES PASSED (12 suites, 843 checks)`

**`node docs\validation\graph-lab\tools\run.mjs`** → verbatim: `checks: 43 total — 40 PASS, 3 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP`, exit **1**.

- **(a) 43 checks ✓** · **(b) 0 UNEXPECTED-FAIL ✓**
- **The seven registered known defects that turned GREEN — exactly the defects this lane fixed:**
  **B-01** (a present-but-empty board is not degraded on any of the five ops), **B-02** (the empty-board answer carries a present board with zero tasks, the no-board answer carries no board at all), **B-05** (the longest board chain carries all three nodes of the chain and its two edges), **S-01** (the cyclic fixture reports `cycleDetected = true`), **S-02** (the answer names both members of the cycle), **S-03** (the gating item's downstream does not contain the gating item), **S-04** (the note does not claim the corpus has no cycle).
  Baseline was `33 PASS, 10 KNOWN-DEFECT`; it is now `40 PASS, 3 KNOWN-DEFECT`.
- **The bed exited 1, not 2 — and not because of a failed check.** Its exit logic (`docs/validation/graph-lab/tools/run.mjs:525-532`) puts exit 1 ahead of exit 2:
  `if (unexpectedFails.length > 0 || matrixFailures.length > 0 || discipline.offenders.length > 0) exitCode = 1; else if (turnedGreen.length > 0) exitCode = 2;`
  and the mutation matrix now prints `exit: 1 — 2 mutation/check pair(s) did not discriminate: M-11/S-02, M-11/S-03`.
  M-11 breaks one of the two `source:` pointers of the cyclic fixture: **S-01 and S-04 still discriminate** (the cycle is gone, so `cycleDetected` flips and the note flips), but **S-02 and S-03 keep passing** — without the cycle, the fixture's longest chain still names the same two work items, and the bed's helper reads the members from the chain path and the chain edges, so it cannot see a cycle that is not there. With S-02 green, that pair needs a mutation that moves S-02's observation.
  **That pair is the bed's re-baseline**: task-12 owns `docs/validation/graph-lab/**`, its registry and its mutation matrix. I did **not** edit the bed, the fixture, the registry or the expected values.

**`git status --porcelain`** (unchanged from the state this lane inherited):
```
 M README.md
 M tools/task-graph/build.mjs
 M tools/task-graph/derive.mjs
 M tools/task-graph/ops.mjs
?? .agents/
?? docs/graph-capability/
```
(`README.md` and `tools/task-graph/build.mjs` belong to the T1 lane; `?? .agents/` is the untracked corpus the user's decision put outside git.)

---

## 4. Not covered

- **The bed's registry and mutation matrix** (`M-11/S-02`, `M-11/S-03`) — the bed's owner (task-12) owns those files; the bed's exit 1 is the re-baseline event, not a broken check.
- **`coverage.ghostTasks` vs `expansion.ghostTasks`** — one key name, two shapes. Deliberately left alone: G-25 pins the result-key sets and G-10 pins `coverage.ghostTasks`'s shape, so either rename moves a pin, and moving a pin is the re-baseline lane's job.
- **The expansion op's `promotionSignal` prose and the T4 promotion route** — untouched; the two promotion routes stay separate.
- **A live GUI session / the host relay's live board** — not exercised. Every number above comes from a fresh `node tools\task-graph\cli.mjs …` run or a fresh module import.
- **The plugin's own live board** — not exercised; the repository's own snapshot cache was.
- **T2/T3/T4 behaviour (written `id:` lines, either-separator requirement-set mentions, either-separator write scopes, the `discovers:` → `promoted_to` route)** — not re-derived beyond "the suite and the bed still pass"; no regression observed.
- **The graph's own `findings.criticalPath.boardChainNote`** — untouched; it still keys on the board's own **edge** count, which the chain-length change does not affect.
- **The read budget**: the read/investigation phase used **24 tool calls** (the stated budget), plus implementation and validation calls. One logged target-set change was used — `tools/task-graph/cli.mjs` and the bed's `docs/validation/graph-lab/tools/**` — to read the bed's check catalogue, its result-key pins and its exit logic.

## 5. Failures

- `node --check tools/task-graph/ops.mjs` → exit **1**, `SyntaxError: Identifier 'boardIsPresent' has already been declared` at `ops.mjs:892`.
  **Cause:** the concurrent writer described at the top put a second, equivalent copy of the board-helper block at `:884-915`, next to this lane's copy at `:848-882`. **Fix:** the duplicate copy was deleted; `node --check` now exits **0** for both `ops.mjs` and `derive.mjs`, and the probe and both project commands ran on that state. No other failure was left standing; every command above was re-run after the fix and its result is the one reported here.
