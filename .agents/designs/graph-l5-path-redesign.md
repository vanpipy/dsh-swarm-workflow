# L5 — critical_path / frontier redesign (U6) — DESIGN ONLY

- Requirement: `.agents/requirements/graph-utility-fixes.md:27-29` (U6). Source decision: `.agents/decisions/2026-12-06-how-useful-is-the-graph.md:144-153` (L5). User decision 2026-12-07: deep redesign, design first, evaluate together before any implementation.
- Status: design for evaluation. **No code, test, contract, cache or GRAPH-CAPABILITY.md change is made by this lane.** Implementation happens only after the user and coordinator accept an option.
- Post-U3 baseline: builds on the landed U1–U4 state (suite 729 green). U1's coverage notions (task-covered / report-evidenced / genuinely-uncovered, `coverageHeadline`) are reused below as the *labelled* evidence notion for work-item state — never as an unlabelled "closed" verdict.

---

## 1. Why the two answers are structurally empty — a data problem, not only code

### 1.1 The mechanism (code anchors)

- `critical_path` (`ops.mjs:556-687`) prefers board `depends_on` edges (`task:` → `task:`, rule `R-DEP-BLOCKED`, created only from `t.blockedBy`, `derive.mjs:645-651`). When there are **zero** such edges it falls back to work-item edges (`wi:` → `wi:`, rule `R-WORKITEM-DEP`, `derive.mjs:1103-1134`), which exist only where a requirement block's `source:` field cites another item's report or requirement set. The fallback is honest and labelled (`sourceReason`, `ops.mjs:646-650`) — and still not actionable.
- `frontier` (`ops.mjs:692-760`) is **board-only by contract**: ready/blocked/computed from board status + `blockedBy` alone; the contract forbids it stating a readiness rule of its own (contract §3.4, check C9; `result.readyMeaning`, `ops.mjs:757`). With 0 `blockedBy` everywhere, `blockedTasks` is structurally 0 and "ready" degenerates to "status ≠ completed" — no ordering information at all.

No code change can conjure dependency data that was never recorded. The board service **supports** dependencies — `swarm_task set_dependencies` (`index.js:1502-1522`) maps `blocked_by` → `blockedBy` with CAS `expected_revision`, team-membership gate, and host-side refusal of self-blocks, nonexistent blockers and cycles (schema description `index.js:1357-1361`; pinned by `test/swarm-tools.test.mjs:339-362`). **No coordinator has ever written an edge.** That is the data gap.

### 1.2 Measured today (this lane's probes; cached board)

Probe: single-line `node -e`, `loadBoard(process.cwd())` → `deriveGraph` → `runOp`. Board: `.agents/graph/board-snapshot.json`, 10 tasks (4 pending, 4 completed, 2 in_progress), **0 blocked_by on every task**.

- `critical_path`: source `requirement-file dependency edges`; **7** wi edges (audit-era 5 is historical); longest chain **4 nodes / 3 edges**:
  `wi:dsh-capability-gap-fixes → wi:verification-campaign → wi:swarm-plugin-consistency-fixes → wi:swarm-plugin-consistency-audit`
  gate = `wi:swarm-plugin-consistency-audit` (15 requirement blocks, 6 lane reports, 3 downstream work items).
- `frontier`: 6 ready / **0 blocked** / 4 completed; `requirementsWithNoTask` **171 of 179**.
- Task links per work item (satisfies edges): **only `wi:plugin-orientation` has live task links** (task-1..4, all pending). Every endpoint of all 7 depends_on edges has **zero** task links. The open work item is *disconnected* from the dependency graph; the dependency graph connects only items with no live tasks.
- Historical (audit era, labelled): live board 16 tasks all completed, 0 blocked_by → frontier 0 ready / 0 blocked / empty chain; fallback chain of 3 edges through four closed campaigns.

**Both boards must be designed for** (brief): the cached snapshot (this lane's only reachable board) and the live host board. The snapshot can carry `blockedBy` too — if edges are written and the snapshot recaptured, `loadBoard` (`build.mjs:44-58`) reads them unchanged; the live path reads through `boardAuthority` (contract §3.2). The designs below are board-source-agnostic and name the board by `describeBoard` provenance everywhere (U4/F8 wording checks).

### 1.3 The gate-semantics trap (the requirement's quoted trap, made precise)

`depends_on` edges run **dependent → dependency** (B cites A ⇒ B depends on A). The chain's last node is the **gate**: what every other node waits for (`ops.mjs:593-629` computes it correctly). Execution order is the **reverse** of the chain: the gate first (if open), then its dependents. Therefore:

- "gating item" ≠ "the first thing to do" **when the gate is closed** — then the first actionable item is the first *open* node walking from the gate back toward the chain source.
- When the gate is open, the gate *is* the first thing to do; the current answer still doesn't say so.
- A closed gate's downstream is **unblocked**, not blocked; `gatingItem.downstream` today lists dependents without any open/closed distinction.

### 1.4 A second data gap the probes exposed: work-item lifecycle state

The audit calls the chain's campaigns "closed". **No signal derive currently reads confirms that.** Measured report-evidence (evidenced_by with `pointerExists !== false`, the U1/F1 notion):

| work item | requirement blocks | report-evidenced | live task links |
|---|---|---|---|
| dsh-capability-gap-fixes | 7 | 6 | 0 |
| verification-campaign | 7 | **0** | 0 |
| swarm-plugin-consistency-fixes | 29 | 29 | 0 |
| swarm-plugin-consistency-audit (the gate) | 15 | **0** | 0 |
| plugin-orientation (the open item) | 9 | 0 | 4 pending |

Audit/campaign requirement sets cite assignments and decisions in `source:`, not reports — so report-evidence alone cannot label them closed. "Closed" is human knowledge from the ledger/decisions, not graph data. Any option that computes "first actionable" needs an **explicit, labelled openness notion** and must publish `unknown` rather than guess. This is reported as a conflict-with-expectation, not silently resolved: the requirement's phrase "closed campaigns" is not reproducible from the signals derive reads today.

## 2. Contract constraints binding every option

- derive stays **pure**; ops **never reads files**; the **11-key envelope** stays intact; new fields go **inside `result`** (contract §2.1–2.2, §3.2; `graph-utility-fixes.md:31`).
- `frontier` must keep stating **the board's own readiness rule** (contract §3.4, C9; pinned by `the frontier states the rule the board applies and counts what it found`, `test/swarm-graph.test.mjs:313-321`). No work-item-level readiness may be smuggled into `frontier` — corpus-DAG actionability belongs in `critical_path.result`, labelled as a corpus-derived notion.
- The graph tool **never writes** (contract §3.4). Writing dependency edges is a `swarm_task` (coordinator) action, not a graph-tool action — option C below is a workflow change with zero tool code.
- Wording: every new string naming the board uses `describeBoard` (U4 check `:782-788`, F8 checks `:574-592`).
- Cache rebuild (F10) iff derive output changes; ops-only options need none.

## 3. Options

Each option: mechanism, cost, impact on answers, impact on existing tests (named), risk, and **what it does NOT fix**.

### Option A — corpus depends_on paths with correct gate semantics (ops-only)

**Mechanism.** Keep the fallback source and every existing field; add, inside `critical_path.result`:

1. `dependencySemantics`: a string stating edge direction (dependent → dependency), "the gate is what the chain waits for; execution order is the reverse; a closed gate's downstream is unblocked".
2. `nodeStates`: one entry per work item in the depends_on DAG: `{ node, requirementBlocks, evidencedBlocks, liveTaskLinks: [{task, status}], openness, notion }`. **Openness rule (labelled, three states):**
   - `open` — ≥1 live board task link whose status ≠ completed (the U1 task-covered notion, board named by provenance);
   - `closed` — ≥1 task link and all completed, **or** zero task links and *every* requirement block report-evidenced by an existing report (the U1 report-evidenced notion);
   - `unknown` — neither (publish the counts; never guess). The notion string names which signal fired.
3. `actionableOrder`: the whole wi DAG in reverse-topological order (dependencies first), each node with its state; `firstActionable`: the first node in that order with openness `open` (null when none, with an explicit note). Alternative semantics (treat `unknown` as potentially actionable) is an open question, §5.
4. `openChain`: the longest chain restricted to non-`closed` nodes, or null + note; the existing `longestChain`/`gatingItem` stay as the all-nodes view, and `gatingItem` gains `openness` so a closed/unknown gate is visible as such.
5. A `corpusDependencyFinding` when the DAG carries no open node: "the dependency graph connects only closed/unknown work items; the open work item(s) with live tasks (measured today: plugin-orientation, 4 pending tasks) have no depends_on edge" — computed from graph + board, no file reads.

**Worked example on today's corpus (measured inputs, §1.4):** gate consistency-audit = `unknown` (0/15 evidenced, no task links); verification-campaign = `unknown` (0/7); dsh-capability-gap-fixes = `unknown` (6/7, not all); consistency-fixes = `closed` (29/29). `firstActionable` = **null**, with the finding naming plugin-orientation as the disconnected open item. Honest — and it shows A alone cannot manufacture a plan from this corpus; it converts a misleading gate answer into a correct "no actionable dependency data" answer that points at option C.

**Cost.** `ops.mjs` only, ~100–150 lines (state computation + topo order + fields). No derive change, **no cache rebuild**, no rule change; one contract §6-style row at implementation time.

**Impact on answers.** `critical_path` gains the fields above; `denominator` may gain `openWorkItems` / `closedWorkItems` / `unknownWorkItems` (additive). `frontier` is **untouched** by A (contract boundary). Envelope unchanged.

**Existing tests.**
- `the critical path reports its source, its chain and its gate` (`test/swarm-graph.test.mjs:334-344`): FIXTURE_BOARD has no deps at all — pins `lengthInNodes === 0`, `gatingItem === null`, `boardDependencyEdges === 0`. Additive fields must keep those (empty DAG → `nodeStates: []`, `firstActionable: null`); check stays green.
- `cycleDetected === false` in the same check: cycle handling (`ops.mjs:589-591, 682-685`) must be preserved — a cycle is reported, never sorted away; `actionableOrder` on a cyclic DAG must degrade to the same rejection note, not a fake order.
- F8 (`:587-592`) / U4 (`:782-788`): new strings naming the board must use `describeBoard`.
- **New checks needed** (can fail): a fixture wi DAG with a **closed gate** (all blocks evidenced) and an open dependent → `firstActionable ≠ gatingItem` and equals the dependent; a fixture with an **open gate** → `firstActionable === gatingItem`; an all-unknown chain → null + finding; a disconnected open work item → named in the finding.

**Risk.** Medium. The openness notion is inferred where no task link exists; `closed` via full report-evidence is defensible (U1 notion) but evidence ≠ acceptance — the label must say so, and `unknown` must stay visible rather than being collapsed into either bucket. Topo-order code adds a second traversal path that must respect cycles. On corpora like today's the answer is "nothing actionable" — correct, but a reader expecting a plan may read it as tool failure unless the finding's remedy (option C/B) is named.

**Does NOT fix.** The board's missing blocked_by (frontier stays 0 blocked); the disconnected open item; lifecycle state for audit/campaign items (they stay `unknown`); it creates no data.

### Option B — board-dependency absence as a first-class finding (ops-only, small)

**Mechanism.** Promote today's prose `sourceReason` (`ops.mjs:646-650`) into a structured finding published in **both** `critical_path.result` and `frontier.result`:

```
boardDependencyFinding: {
  present: false,                  // true when ≥1 board depends_on edge
  boardTasks: 10, blockedByEdges: 0,
  boardSource: describeBoard(board),
  consequence: 'critical_path falls back to requirement-file edges; frontier cannot block anything — "ready" is only "not completed"',
  remedy: 'swarm_task set_dependencies: blocked_by + expected_revision (CAS); the host refuses self-blocks, nonexistent blockers and cycles'
}
```

Computed from the board + graph already in memory. Derive already holds the raw facts (`findings.criticalPath.boardBlockedByEdges`, `derive.mjs:1351-1356`); ops recomputes from its own board argument so provenance is the answer's own.

**Cost.** `ops.mjs` ~30–50 lines, two call sites. No derive change, no cache rebuild, no rule change; one contract row.

**Impact on answers / tests.** Additive inside `result`. Frontier denominator/list reconciliation checks (`:313-321`) untouched; F8 frontier (`:587-592`) and U4 (`:782-788`) constrain the new strings' board naming. **New check** (can fail): finding `present: false` with the remedy named on a 0-edge fixture board; `present: true` on a board with one edge.

**Risk.** Very low — reporting, not semantics. The only failure mode is wording drift (a hardcoded "live board"), which the existing U4 check already falsifies.

**Does NOT fix.** Anything semantic: the chain still points at a closed/unknown gate, frontier still has no blocked list, no data is created. It makes the gap *loud and remedy-named* instead of buried in a reason string. A complement, not a substitute.

### Option C — write dependency edges via `swarm_task set_dependencies` (workflow/data; zero tool code)

**Mechanism.** The coordinator records the round's plan as board edges — the data the two ops were built to read:

1. At round planning (or when steering), for each task that must wait: `swarm_task get` → read `revision`; `swarm_task set_dependencies` with `task_id`, `blocked_by: [ids]`, `expected_revision: revision` (`index.js:1497-1522`). Empty list clears; the host refuses self-blocks, nonexistent blockers, cycles (schema `:1357-1361`); non-members are refused (`:1509-1512`); CAS conflicts surface as the host's own error.
2. `R-DEP-BLOCKED` (`derive.mjs:645-651`) then fires on the next derive; `critical_path` takes the `useBoard` branch (`ops.mjs:560-562`) — board DAG becomes the dependency graph; `frontier`'s blocked/ready become real ordering, under the board's own readiness rule (unchanged).
3. **Cached-board path:** after edges are written, recapture `.agents/graph/board-snapshot.json` so the snapshot carries them; `loadBoard` reads `blockedBy` unchanged. The snapshot recapture convention belongs to the coordinator (the graph tool never writes, contract §3.4).
4. The graph tool changes **not at all**. Optionally the round-ledger/requirement practice gains one line: "a round's plan names blockers; the coordinator writes them via set_dependencies before dispatch".

**Cost.** Zero tool code, zero test changes to the tool; a process convention + snapshot recapture. The write path is already fully pinned: `test/swarm-tools.test.mjs:339-362` (schema, relay payload `blockedBy`, CAS, refusal without list, outsider refusal, host cycle refusal surfaced unchanged).

**Impact on answers.** With edges present: `critical_path.source = 'board blocked_by'`, chain over live tasks, gate = a real task; `frontier.blockedTasks` non-empty, `readyTasks` respects blockers. With no edges (host without teams, stale snapshot): today's fallback — which is why A/B remain needed.

**Existing tests / new checks.** Existing set_dependencies checks unchanged. **New graph-side check recommended** (can fail): a fixture board *with* `blockedBy` → `critical_path.source === 'board blocked_by'`, `frontier.blockedTasks` contains the blocked task, a completed blocker makes its dependent ready. (Whether the existing regression workspace already carries such a board was not verified by this lane — flagged; add only if absent.)

**Risk.** Low tool risk; process risks: CAS friction (revision must be read first; concurrent writes force a re-read), stale snapshots silently reverting to the fallback (mitigated by B's finding, which fires on the *answer's own* board input), and **wrong edges mislead authoritatively** — board edges override the corpus fallback, so a mistakenly written blocker becomes the critical path. The host's cycle/self/nonexistent refusals bound the damage but cannot judge semantic correctness. On a host without the teams service the path does not exist (degradation already covers it, contract §3.3).

**Does NOT fix.** The corpus fallback's gate semantics (still wrong-shaped when the board has no edges — A's job); lifecycle state of historical work items; the disconnected-open-item problem *until edges are actually written for the open item*. It is the only option that creates the missing data.

### Option D — forward-planning / lifecycle data in the corpus (new convention) — considered, deferred

**Mechanism.** Two variants: (i) a `depends_on:` field in requirement blocks parsed as *plan* edges (distinct from retrospective `source:` citations), or (ii) derive parses `.agents/ledger.md` round verdicts / a `status:` header to give work items lifecycle state (fixing §1.4's `unknown` problem). Either is a new derive rule (26→27), contract edit, cache rebuild, new tests.

**Cost.** Medium–large; touches derive's artefact surface (ledger is not read today). **Risk.** Convention-adoption risk is measured, not hypothetical: the `discovers:` promotion token shipped and has zero uses (`promotionTokensRead: 0`). Plan edges in requirement files would also blur the contract's deliberate O5 decision (one `depends_on` type, two kinds — board blocked_by and source citations; contract §5 "deliberately unchanged"). Ledger parsing couples derive to a prose format that drifts. **Does NOT fix** the board's missing edges; duplicates a write path the host already validates. **Deferred**: prefer C's existing, host-validated write path; revisit (ii) only if `unknown` states persist after C is in use and the user wants corpus-side lifecycle.

## 4. Recommendation

**Adopt B + A as the tool-side package, and C as the coordinator-side convention; defer D.** They are complements, not alternatives:

1. **B first (cheapest, ~30–50 lines):** the emptiness becomes a first-class finding with the remedy named, in both answers, on both board kinds. Nothing semantic changes; no pinned check moves.
2. **A next (~100–150 lines):** the fallback stops being misleading — gate semantics stated, both ends of the chain published, openness labelled with `unknown` kept honest, `firstActionable` computed over the whole DAG (not just the longest chain), and the disconnected-open-item finding naming today's measured case (plugin-orientation). `frontier` stays board-only per contract.
3. **C is the actual fix** and costs zero tool code: until the coordinator writes `blocked_by` edges (and recaptures the snapshot for the cache path), *every* tool-side option can only be honest about the absence, not fill it. The design states this plainly: **without C, critical_path/frontier remain structurally limited on this corpus — measured, not speculated.**
4. **D deferred** on the measured convention-adoption evidence (zero `discovers:` tokens) and the O5 boundary.

If the evaluators accept only one: **C** — it is the only option that addresses the root cause (missing data), and A/B without it improve honesty but not actionability. If they accept only tool-side work: **B + A**, with the explicit expectation that today's corpus yields `firstActionable: null` plus the remedy-named finding.

## 5. Open questions for the evaluators

1. `unknown` openness: should `firstActionable` consider only `open` (recommended, conservative) or also `unknown` (more useful on today's corpus, but guesses)? Today the conservative rule yields null; the permissive rule would name the gate — which the audit says is closed. The conservative rule plus the finding is the honest pair.
2. Should `closed` via full report-evidence require *all* blocks (recommended) or a threshold? Measured: consistency-fixes 29/29 closed; dsh-capability-gap-fixes 6/7 unknown — a threshold would flip it, and thresholds are arbitrary.
3. Does the finding belong in `frontier.result` too (recommended, since frontier is where a reader looks for "what's next"), or only `critical_path`? Contract §3.4 allows the finding (it states the board's rule, not a new one) but the evaluator should confirm the reading.
4. Who owns snapshot recapture after edges are written, and when (per round? per write?)? The graph tool cannot do it (read-only).
5. Is a ledger-row convention ("the round's plan names blockers") acceptable as C's forcing function, given the tool cannot enforce it?

## 6. Evidence appendix

Probes run by this lane (single-line `node -e … --input-type=module`; `loadBoard(process.cwd())` → `deriveGraph({root: process.cwd(), board})` → `runOp(op, graph, {board, root: process.cwd()})`):

1. `critical_path` + `frontier` answers: source, sourceReason, denominator, chain path, gate + gates + downstream, all 7 edges with via/source/line; frontier 6/0/4 and 171/179 → §1.2.
2. Census: 179 requirement blocks / 20 sets, node counts by type, all depends_on edges, board task statuses + blockedBy, promotions {read: 0, promoted: 0}, 18 decision nodes → §1.2, §3-C.
3. Per-work-item task links via satisfies edges: only plugin-orientation (task-1..4 pending) → §1.2.
4. Report-evidence counts for the four chain items + plugin-orientation (evidenced_by, `pointerExists !== false`): 6/7, 0/7, 29/29, 0/15, 0/9 → §1.4 table, §3-A worked example.

Code read (regions): `ops.mjs:160-229, 550-889`; `derive.mjs:80-179, 585-664, 880-989, 1095-1134` (+ findings grep `:1344-1424`); `build.mjs` and `cli.mjs` (full); `index.js:1348-1361, 1487-1561`; contract (full); `test/swarm-graph.test.mjs:322-371, 556-790` + check-name grep; `test/swarm-tools.test.mjs:323-362` (grep). Decision record `:120-209`; requirement file (full).

Historical numbers (5 edges, 16-task all-completed live board, 0 ready) are quoted from the decision record `:144-153` and labelled historical. The live host board was **not reachable from this lane**; every live-board statement is either historical (audit) or derived from the write path's code and tests, and is labelled as such.