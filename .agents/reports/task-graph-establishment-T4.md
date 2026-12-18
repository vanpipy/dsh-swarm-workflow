# task-graph-establishment/T4 — Dependencies and promotions are edges

Requirement id: **`task-graph-establishment/T4`** (block `## T4 — Dependencies and promotions are edges`,
`.agents/requirements/task-graph-establishment.md:87-112`).

> **requirement:** Every edge the board carries is an edge of the graph, whatever path style the board uses. A task
> that blocks another carries the dependency on the board, so the dependency is an edge and the frontier and the
> critical path are computed from it. A task that owns a report names it in its write scope, so the task–report link
> is an edge. A discovery a lane reports has a promotion path: the coordinator promotes it to a task, and the
> promotion is visible as an edge from the discovery to the task that carries it.

The requirement file and the brief agree. No disagreement to report.

## 1. What changed (file:line)

Only two files, both inside the lane's scope: `tools/task-graph/derive.mjs` and `tools/task-graph/ops.mjs`.

### `tools/task-graph/derive.mjs` (the reader)

| file:line | change |
|---|---|
| `:42` | new rule `'R-PROMOTED-TO'` — "discovered work --promoted_to--> task: a board task description carries a `discovers:` token that names the discovered-work node (the design §R3.2 promotion path)". The rules map is published verbatim in `schema.rules`, so the rule is visible to a reader of the graph. |
| `:82` | new `REPORT_SCOPE_RE = /\.agents[\\/]reports[\\/]([A-Za-z0-9._-]+\.md)$/i` — the write-scope rule now matches **either** separator, relative or absolute, and captures the report's file name. It replaces the forward-slash-only `test(/^\.agents\/reports\//)` that was the defect. |
| `:86` | new `DISCOVERS_TOKEN_RE` — the reader for the `discovers:` token: `/\bdiscover(?:s|ed)\s*[:：]\s*`?((?:discovered\|disc)?[:：]?(?:[A-Za-z0-9._-]+[\\/])*[A-Za-z0-9._-]+\.md[#:：]\d{1,4})`?/gi`. A reference must name a report **file** and a number, so the token's *shape* quoted in prose (`disc:<report>#<n>`) is not read as a token. |
| `:112` | new `parseDiscoveryToken(raw)` — normalises a token to `{file, number, nodeForm}`: accepts the design's `disc:<report>#<n>`, the code's node-id form `discovered:<report>:<n>`, a path-qualified node id, and the bare `<report>#<n>`; strips backticks, trailing punctuation and a `.agents/reports/` prefix. |
| `:136` | new `resolveDiscoveryNode(parsed, discoveriesByReport, nodes)` — resolves a parsed token to a `discovered_work` node: the node-id form first (`discovered:<file>:<n>`), then the ordinal form (the *n*-th discovery of that report). Returns `null` when the token names no discovery. |
| `:261` | new edge type in `schema.edgeTypes`: `{ id: 'promoted_to', from: 'discovered_work', to: 'task', meaning: 'the coordinator promoted this discovered work into this board task', storedIn: 'the `discovers:` token in the promoting task description (design §R2.2)' }`. |
| `:550`, `:564-565` | the board pass collects the promotion tokens of every task: `const promotionTokens = []` … `for (const m of boardText(t).matchAll(DISCOVERS_TOKEN_RE)) promotionTokens.push({ taskId: t.id, token: m[1] })`. |
| `:569-571` | the write-scope rule normalises the file node's path (`file:${scopePath}` with `scopePath = String(scope).replace(/\\/g,'/')`) and keeps the raw scope in the edge prop `scopePath`, so one task's POSIX scope and Windows scope point at the same file node. |
| `:577-586` | the report rule now uses `REPORT_SCOPE_RE.exec(String(scope))`: it creates the report node `report:<file without .md>` — the **same id** the report pass creates — with props `{ path: '.agents/reports/<file>', declaredByScope: true }`, and the `produces` edge `task:<id> → report:<file>` with prop `scopePath`. Before, only the POSIX form matched, and the Windows form yielded neither the node nor the edge. |
| `:746`, `:867-868` | the report pass records each discovery in `discoveriesByReport` (`{nodeId, line, ordinal}`) so a token can be resolved to it. |
| `:888-925` | **new pass "2b. discovered work --promoted_to--> task"**, inserted between the report pass and the `evidenced_by` pass (the board pass runs before the report pass, so the discovery nodes do not exist yet when the board is read). For each token it parses and resolves it; a resolved token becomes `addEdge('promoted_to', <discovery node>, 'task:'+<task id>, {token, promotionRoute:'discovers-token'}, {rule:'R-PROMOTED-TO', source:'live team board (…)', evidence: token})`; an unresolved token is recorded in `promotionResults` with a reason instead of becoming an edge. |
| `:1325-1330` | `findings.promotions = { tokensRead, promoted, unresolved, results, derived }` — the promotion route is now reported as a first-class finding of the graph, with one result per token. |

### `tools/task-graph/ops.mjs` (the reporting side)

| file:line | change |
|---|---|
| `:82-85` | `EDGE_VOCABULARY.promoted_to` is no longer stale: `prototype: 'promoted_to'` (was `null`) and the note now names the rule that produces it ("the `discovers:` token in the promoting task's description (rule R-PROMOTED-TO): discovered_work -> task"). |
| `:713-719` | `opExpansion` reads the graph's `promoted_to` edges into `promotedByToken` (discovery → `[{task, token}]`). |
| `:728-730` | the two promotion routes are kept apart: `tokenTask` (route 1, the token) wins over `promotionSignal(d, liveTaskIds)` (route 2, the legacy text signal); the entry carries `promotionRoute` (`'discovers-token'` / `'text-signal'` / `null`). |
| `:744-750` | each entry records `promotionRoute`, `promotionEvidence` and a `derived` text that names the route that promoted it. |
| `:776-792` | the expansion denominator gains `promotionsByToken`, `promotionsByTextSignal`, `promotionTokensRead`, `promotionTokensUnresolved` — the two routes are counted separately. |
| `:794` | the `promotionSignal` prose is now **dynamic**: it states route 1 ("the promoting task's description carries a `discovers:` token that names the discovery — N token(s) were read from the board, N discovery node(s) were promoted that way and N token(s) named no discovery"), states route 2 separately ("the discovery's own text names a live task id — N node(s) were promoted that way") and ends "The two routes are counted separately so they are never blurred." It no longer claims that no board task carries a `discovers:` token. |

### Deliberately **not** changed

- `tools/task-graph/ops.mjs:589-591` — the critical-path `sourceReason` ("the live board carries N blocked_by edge(s)
  across M tasks, so the board DAG is the dependency graph"). It was already the board's **own** count
  (`${boardDeps.length}` / `${boardTasks.length}`), not a hard-coded claim; it is untouched, and the bed check
  **B-07** (which asserts the opposite of what a live board would say) stays failing exactly as before.
- `tools/task-graph/ops.mjs:167-172` — `promotionSignal()` (route 2, the text signal). Kept as the fallback so the
  existing corpus behaviour is not lost; it is now reported separately from the token route.
- The `depends_on` edge (`derive.mjs:507-513` → now `:596-598`) and every other rule.

## 2. Evidence

Probes are throwaway scripts under the OS temp dir (`%TEMP%\t4-probe.mjs`, `%TEMP%\t4-live.mjs`,
`%TEMP%\t4-live-board.json`); they are not deliverables. The "before" implementation is the byte-exact HEAD copy of
both files (`git show HEAD:…`), the "after" is the working tree.

### 2.1 Controlled probe — a synthetic corpus (`.agents/requirements/demo.md` +
`.agents/reports/probe-report.md`, whose line 3 is a follow-up marker, so the discovery node is
`discovered:probe-report.md:3`)

| scenario | before (HEAD) | after (working tree) |
|---|---|---|
| POSIX scope `.agents/reports/probe-report.md` | `produces: task:t-posix -> report:probe-report` | **unchanged** |
| **Windows scope `.agents\reports\probe-report.md`** | **no `produces` edge, no report node** | `produces: task:t-win -> report:probe-report` + report node `report:probe-report` |
| **absolute Windows scope `D:\project\x\.agents\reports\probe-report.md`** | **no `produces` edge** | `produces: task:t-abs -> report:probe-report` |
| **promotion, design form `discovers: disc:probe-report.md#1`** | `promoted_to: 0`, discovery unpromoted | `promoted_to: discovered:probe-report.md:3 -> task:t-promo`; `promoted=1`, `unpromoted=0`, route `discovers-token` |
| **promotion, node-id form `discovers: discovered:probe-report.md:3`** | `promoted_to: 0` | `promoted_to: discovered:probe-report.md:3 -> task:t-nodeid`; `promoted=1`, route `discovers-token` |
| **promotion, token naming nothing (`disc:probe-report.md#99`)** | `promoted_to: 0` | `promoted_to: 0`, `promotions={tokensRead:1, promoted:0, unresolved:1}` — the discovery **stays** unpromoted, and the token is recorded with the reason "the token names no discovered-work node" |
| **dependency** (`blocked_by`) | `depends_on: task:t-child -> task:t-parent` | **unchanged** |
| expansion prose | claims there is no `discovers:` token | no such claim; both routes are named and counted separately |

### 2.2 Live board (12 tasks) replayed against this repository's own corpus

| measure | before (HEAD) | after (working tree) |
|---|---|---|
| board tasks | 12 | 12 |
| nodes / edges | 560 / 2464 | 560 / **2472** |
| `depends_on` edges | 11 | **11 — the identical list** (`task-8→task-7`, `task-9→task-7`, `task-9→task-8`, `task-10→task-9`, `task-11→task-7`, `task-12→task-10`, + 5 work-item edges) |
| `produces` edges | 5 | **5 — the identical list** (task-1→`report:graph-task-capability-reviewer`, task-2→`report:graph-lab-corpus-oracle`, task-3→`report:graph-lab-bed`, task-4→`report:graph-lab-design-audit`, task-5→`report:graph-lab-bed-h03-fix`) |
| `promoted_to` edges | 0 | 0 — **no live task carries a real `discovers:` token**; `findings.promotions = {tokensRead:0, promoted:0, unresolved:0}` |
| expansion denominator | discoveredWorkNodes 119, unpromoted 119, promoted 0, ghostTaskIds 63, laneReports 91 | **identical**, plus `promotionsByToken 0`, `promotionsByTextSignal 0`, `promotionTokensRead 0`, `promotionTokensUnresolved 0` |
| critical-path denominator | boardTasks 12, boardTasksWithBlockers 5, boardDependencyEdges 6, requirementFileDependencyEdges 5 | **identical** |
| critical-path `sourceReason` | "the live board carries 6 blocked_by edge(s) across 12 tasks, so the board DAG is the dependency graph" | **identical** (the board's own count, unchanged wording) |
| coverage denominator | requirementBlocks 153, requirementSets 16, boardTasks 12, writtenIds 149, derivedIds 4, laneReports 91 | writtenIds 153, derivedIds 0 — the sibling T2/T2-corpus lanes' work |

**Attribution of the +8 edges.** The before/after delta on the live board is `satisfies 15 → 19` and
`covers 419 → 423` — **not** this lane's change. The "before" copy is HEAD, which predates the T2 id-reader, the
T2-corpus id write and the T3 separator-tolerant covers rule; the +4 matches the T3 report's "+R2, +R3, +R5, +T3"
exactly. This lane contributes **0** edge changes on the live board (0 new `promoted_to`, 0 new `produces`, 0 changed
`depends_on`), which is the correct outcome: no live task carries a `discovers:` token, so no promotion can exist
there. The promotion behaviour is proven by the controlled probe in 2.1 instead.

### 2.3 The promotion edge leaves the unpromoted bucket

On the controlled probe the discovery `discovered:probe-report.md:3` moves from
`unpromotedDiscoveredWork` to `promotedDiscoveredWork`, with the entry carrying `promotionRoute: 'discovers-token'`
and the promoting task id. The expansion denominator follows: `unpromoted 1 → 0`, `promoted 0 → 1`,
`promotionsByToken 1`.

## 3. Validation

From the repository root (`D:\project\dsh-plugins\dsh-swarm-workflow`):

- `node test/run.mjs` → exit **0**, verbatim: `ALL SUITES PASSED (12 suites, 843 checks)`
- `node docs/validation/graph-lab/tools/run.mjs` → exit **0**, verbatim: `checks: 43 total — 33 PASS, 10 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP`
  (no diff against the expected counts; the bed was **not** edited, **not** re-baselined, and nothing under
  `docs/validation/` was touched; no registered KNOWN-DEFECT flipped green, so the bed did not exit 2)
- `node --check tools/task-graph/derive.mjs` → 0; `node --check tools/task-graph/ops.mjs` → 0
- `git status --porcelain` →
  ```
   M README.md
   M tools/task-graph/build.mjs
   M tools/task-graph/derive.mjs
   M tools/task-graph/ops.mjs
  ?? .agents/
  ?? docs/graph-capability/
  ```
  `README.md` and `tools/task-graph/build.mjs` are the T1 lane's; `tools/task-graph/derive.mjs` also carries the
  T2/T3 lanes' changes. This lane's own files are `tools/task-graph/derive.mjs`, `tools/task-graph/ops.mjs` and
  this report (inside the already-untracked `.agents/`). No commit, no push, no branch, no `.gitignore` change.

## 4. Requirement matching

| # | Requirement clause | Verdict | Evidence |
|---|---|---|---|
| 1 | A board write scope that names a report produces the report node and the `produces` edge **whichever separator it uses** | **met** | probe: POSIX scope → `produces: task:t-posix -> report:probe-report` (unchanged); Windows scope `.agents\reports\probe-report.md` → **0 before, 1 after**; absolute Windows scope → **0 before, 1 after** (§2.1) |
| 2 | The board's dependency edges exist and the frontier/critical path are computed from them | **met** (pre-existing, not regressed) | live board `depends_on` 11 → 11, identical list; critical-path denominator identical; `sourceReason` still the board's own count (§2.2) |
| 3 | A task whose description carries `discovers: disc:<report>#<n>` yields a `promoted_to` edge from that discovery to that task | **met** | probe: `promoted_to: discovered:probe-report.md:3 -> task:t-promo` for the design form and for the node-id form; the edge type is published in `schema.edgeTypes` (`derive.mjs:261`) and the rule in `schema.rules` (`derive.mjs:42`) (§2.1) |
| 4 | The promoted discovery **leaves the unpromoted bucket** | **met** | probe: `unpromoted 1 → 0`, `promoted 0 → 1`, entry moved to `promotedDiscoveredWork` with `promotionRoute: 'discovers-token'` (§2.3) |
| 5 | The two promotion routes are not blurred; the `promotionSignal` prose states the rule in force and does not claim "no board task carries a `discovers:` token" while such tokens exist | **met** | `ops.mjs:794` states both routes with their counts and says "The two routes are counted separately so they are never blurred"; the stale claim is gone (`signalClaimsNoToken` before **true** → after **false**) |
| 6 | A token that names no discovery must not invent an edge | **met** | probe `disc:probe-report.md#99` → `promoted_to: 0`, `promotions={tokensRead:1, promoted:0, unresolved:1}`, the discovery stays unpromoted (§2.1) |
| 7 | The shipped suite and the bed still pass, unchanged | **met** | `ALL SUITES PASSED (12 suites, 843 checks)` (exit 0) and `checks: 43 total — 33 PASS, 10 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP` (exit 0) (§3) |

## 5. Not covered

- **No live `discovers:` token exists**, so the live board cannot show a `promoted_to` edge; the promotion path is
  proven by the controlled probe only. The live board's own `promoted_to` count stays 0 — correctly.
- **The bed was not extended.** `docs/validation/graph-lab/` is untouched: no new check covers the promotion route or
  the Windows scope. The bed's fixtures carry no `discovers:` token, so the promotion route is **unverified by the
  bed** — a follow-up that owns `docs/validation/` should add a fixture board with a `discovers:` token and a board
  task with a Windows write scope.
- **The design's id form is only half-adopted.** The design (§R2.1) writes the discovery node as
  `disc:<report>#<n>`; the code's real node id is `discovered:<report-file>:<report-line>` (`derive.mjs:777`). The
  token reader accepts **both** shapes and the ordinal fallback, but the *node id* the code emits was **not**
  changed to the design's form — that would rename every discovery node and is outside this lane's brief.
- **The `discovers:` token is read from the task description only.** A token written in a task's *subject*, in a
  report body, or in a comment on the board is not read.
- **Route 2 (the text signal) is unchanged**, so a discovery whose text names a live task id is still counted as
  promoted — but now it is reported as `promotionRoute: 'text-signal'`, separately from the token route.
- The other separator-sensitive rules in `derive.mjs` (the report-path/regex rules, the `.agents/` prefix skips) were
  left as they are, except the write-scope rule this requirement names.
- Not touched at all: `docs/`, `test/`, `index.js`, `tools/task-graph/cli.mjs`, `tools/task-graph/build.mjs`,
  `tools/task-graph/index.mjs`, `.agents/requirements/`, `.agents/decisions/`, `.agents/graph/`.

## 6. Failures, deviations and findings

1. **Read budget exceeded (reported, as the lead asked).** The brief set a 20-call read budget for the read phase.
   I am **over** it: the frozen five targets took ~20 calls, and I made **one logged target-set change** — the bed's
   own check catalogue (`docs/validation/graph-lab/tools/checks.mjs`, `lib/assert.js`, `boards.mjs`,
   `mutations.mjs`, `expected.json`) plus `test/swarm-graph.test.mjs` — because the bed pins the expansion
   result-key set (**G-25**) and the fixture denominator (**G-20**, **G-22**), and I had to know what I was not
   allowed to break before writing. Nothing outside the frozen list was read for a *write*; the bed files were read
   only. **No other target was opened.**
2. **A false positive in my own first token pattern — found and fixed.** The first pattern read any word after
   `discovers:` as a reference, so **task-9's own description**, whose check text quotes the token's *shape*
   (`discovers: disc:<report>#<n>`), was read as a real token (live board: `tokensRead: 1, unresolved: 1`). The
   pattern was tightened to well-formed references only (a report **file** and a number), and the live board now
   reads `tokensRead: 0` while the controlled promotion scenarios still promote. The fix is at
   `tools/task-graph/derive.mjs:86`.
3. **The bed's `expected.json:420` still holds the old `promotionSignal` prose string.** It is a documentation
   artefact: no bed tool reads `expected.json` (no reference to it anywhere under `docs/validation/graph-lab/tools/`),
   so the bed's result is unaffected. It is inside `docs/validation/`, which this lane must not edit — reported for
   the lane that owns it.
4. **Git warning (harmless).** `git diff --stat` prints `warning: in the working copy of 'tools/task-graph/derive.mjs',
   LF will be replaced by CRLF the next time Git touches it` for both edited files. The shipped encoding suite
   (`encoding.test.mjs`, part of the 12 suites) passes, so the files' encoding is correct; this is git's
   `core.autocrlf` notice about the working copy, not a change this lane introduced (both files already carried
   sibling-lane edits).
5. **No failure of an acceptance criterion.** Every criterion in §4 is met, and no check was weakened to make it
   pass.
