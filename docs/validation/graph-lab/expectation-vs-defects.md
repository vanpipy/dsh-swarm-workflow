# swarm_graph — the original expectation vs. the defects the test found

The comparison the user asked for: what the `dsh-swarm-workflow` bundle **promised**
before any test existed, set against what the graph-lab bed and the reviewer **measured**.
Every expectation below is quoted from a file that was written *before* the test ran, and
every defect below is quoted from a run that happened *after*. Where the two disagree, the
disagreement is classified — because **not every disagreement is the plugin's fault**: two
of the biggest ones are the expectations themselves, and one is the test plan's.

- **Expectation sources** (all pre-test): `.swarm/designs/swarm-graph-tool-contract.md`
  (212 lines, the interface contract), `.swarm/designs/swarm-graph-task-design.md`
  (672 lines, the design), `.swarm/requirements/graph-task-stage1.md` (139 lines,
  I1–I10), and the shipped text `README.md:85-107` / `runtime-note.md` / the tool
  description at `index.js:1617-1691`.
- **Defect sources** (all post-test): `.swarm/reports/graph-task-capability-reviewer.md`
  (F1–F8) and the graph-lab bed `docs/validation/graph-lab/` (KD-01…KD-10).
- **Every measurement quoted here was taken by the Lead on 2026-12-06**, in this
  repository, by importing `tools/task-graph/derive.mjs` and `tools/task-graph/ops.mjs`
  directly and running the five ops against the frozen lab fixture and the board files.

---

## 1. The verdict in one paragraph

> **Re-baselined 2026-12-06.** This document is the record of what the test found, so the
> table in §3 keeps the verdicts as they were measured. Four of the defects it names were
> fixed on 2026-12-06 and their checks are green again: **KD-01** (B-01), **KD-02** (B-05),
> **KD-04** (B-02) and **KD-05** (S-01…S-04). The register moved **after** the fix, and the
> record of the move is in `acceptance.md` §4.1, `requirements.md`, `test-plan.md` §9.1 and
> the bed's own registry (`REBASELINED_DEFECTS`). Three defects stay registered and stay red:
> KD-03 (B-07), KD-06 (H-04, H-05) and the one matrix-level entry that stays open, KD-07 — KD-09
> and KD-10 were retired on 2026-12-06: KD-10 when M-11 was re-scoped, KD-09 when M-07 was
> re-targeted (its registered cause was false — `id:` IS part of the requirement format and the
> reader honours it). The verdict below therefore describes the state the
> test measured; §6 and §7 carry the numbers as they stand now.

The plugin does not fail because it ignored the contract. It fails in **three** different
ways, and separating them is the point of this comparison:

1. **Six places where the code contradicts an explicit, quotable line of the contract or
   the design** — KD-01, KD-03, KD-04, KD-05, KD-06, and the reviewer's F3. Each has a
   one-line rule that the code demonstrably does not follow. These are ordinary bugs with
   ordinary fixes.
2. **Two places where the expectation itself is the problem** — KD-02 (the chain) and F1
   (the denominator). The design's "expected" numbers for both were *measured from the
   tool under test*, so they agreed with the defect and could never have caught it. The
   test's value is not that it found more defects; it is that it broke this circle.
3. **One place where the defect is in the test plan, not in the plugin** — KD-07: a mutation
   that cannot move the check it names. Two more were in this class — KD-09 and KD-10 — and
   both were retired on 2026-12-06 after their mutations were re-targeted; KD-09's registered
   cause was false (the `id:` field is part of the requirement format and the reader honours
   it) and is corrected in §3's table and in the bed's own registry.

And one finding that has no expectation at all: the reviewer's F6, plus three more
properties the test measured that **no written expectation covers** (§5).

---

## 2. The expectations, layer by layer

| Layer | File | What it promises | Status under test |
|---|---|---|---|
| Interface contract | `.swarm/designs/swarm-graph-tool-contract.md` | the module's shape, the envelope, the eleven answer keys, the degradation table (§3.3), the "must never" list (§3.4), nine acceptance checks (§4) | mostly honoured; four rows of §3.3 and the closing "every check needs a failure proof" rule are broken |
| Design | `.swarm/designs/swarm-graph-task-design.md` | D1–D6 (what the five questions mean), R5 (the measured snapshot), R6 (the failure modes), R3.2/R2.3.1 (the derivation rules) | the *rules* hold; the *numbers* in R5 are partly the tool's own output |
| Requirement set | `.swarm/requirements/graph-task-stage1.md` | I1–I10, each with a `check:` and a `source:` | I2, I3, I5, I6, I7, I8, I9, I10 hold; I4 is broken in the CLI path |
| Shipped text | `README.md:85-107`, `runtime-note.md`, `index.js:1617-1691` | "a count without a denominator is not a fact", "the answer says the board was unavailable", "derived … from the live board" | the denominator claim is not falsifiable (F1); the "live board" claim is wrong for the CLI path (KD-03) |

### The expectations that carry the most weight

| # | The rule, verbatim | Where |
|---|---|---|
| E1 | "the board is present but empty \| `false` \| — (**an empty board is a fact, not a failure**)" | contract `:161` |
| E2 | board `null` means "no board" — "the derivation then runs on the artefacts alone **and says so**" | contract `:37` |
| E3 | "**Read the live board** through the same authority path `swarm_task` uses" | contract `:137` |
| E4 | "a cycle → the DAG is **rejected**, not sorted" | design `:267` (D3) |
| E5 | "**Longest chain** in the `depends_on` DAG, with the gating task named **and the weight behind it** — how many requirement blocks, lane reports and **downstream work items** the gate holds up" | design `:267` (D3) |
| E6 | "a cycle is reported as a cycle and the chain is not sorted" | stage-1 req I7 `:88` |
| E7 | "the tool says so in the answer instead of returning an empty graph that reads like a clean result" | stage-1 req I8 `:95-96` |
| E8 | "**Every check needs a failure proof**: a mutation that makes it fail, recorded in the lane report" | contract `:190` |
| E9 | "the plugin's own checks stay green — `node test/run.mjs`" | contract `:185` (C6) |
| E10 | "the `coverage` operation answers with the ids of the uncovered requirements **and the denominator they are counted against**" | stage-1 req I5 `:61-63` |
| E11 | "The board is read live, **never from a snapshot**" | stage-1 req I4 `:49-51` |
| E12 | "**a coverage count is never reported without its denominator**" / "a count without a denominator is not a fact" | design `:557` (R6 #1), `README.md:105` |
| E13 | "Nothing here reads the repository's own `.swarm/` corpus, so **the suite passes in a checkout that has no `.swarm/`**" | `test/swarm-graph.test.mjs:16` |

---

## 3. The comparison table

| Defect | The expectation it breaks | Verdict | Measured evidence | Cause | The fix |
|---|---|---|---|---|---|
| **KD-01** — a present-but-empty board is reported as a degradation | **E1** (contract `:161`) — explicit row, exact words | **CONTRADICTED** | `boards/board-empty.json` → `degraded: true`, `degradationChecks: [{check:"workspace artefacts present",ok:true},{check:"board available",ok:false}]`, reason `board unavailable (design §R4.2 degrade: "board unavailable")` on all five ops | `tools/task-graph/ops.mjs:837` `const boardPresent = boardTasks.length > 0;` | `boardPresent` must mean `board !== null` |
| **KD-04** — an absent board and an empty board are indistinguishable | **E2** + **E7** | **CONTRADICTED** (entangled with KD-01) | absent board and empty board produce the **same** `degradedReason` string and the **same** two `degradationChecks`; only `inputs.board.capturedAt` differs, and by accident (null vs `"2026-12-06T00:00:00.000Z"`) | `derive.mjs:92-101` computes `present` then `publicBoard` (`:104-109`) **drops the flag**; `ops.mjs:836-852` re-derives presence from `tasks.length` | carry the presence flag through to `inputs.board`, and let `board: null` mean absent |
| **KD-03** — the answer does not disclose the board's provenance and calls a file-backed board "the live board" | **E3** + **E11** | **CONTRADICTED** (CLI/cache path) | with `boards/board-populated.json`: `critical_path.sourceReason` = "**the live board** carries 2 blocked_by edge(s) across 4 tasks"; `frontier.readyTasks[].source` = "live board"; `conflicts.scopeIntersections[].source` = "live board write_scopes (see inputs.board.source)"; `inputs.board` = `{capturedAt, source:"graph-lab fixture", tasks:4}` — **no path anywhere** | `tools/task-graph/build.mjs:24,30-33` (`BOARD_REL = .swarm/graph/board-snapshot.json`, `loadBoard`) + the hard-coded wording at `ops.mjs:589-591`, `ops.mjs` conflicts/frontier `source`, and `derive.mjs:97`'s default `capturedBy` | carry the board's path into `inputs.board`; say "the board file" where the board came from a file |
| **KD-05** — cycle detection is a literal `false`; the documented cycle rejection is not implemented | **E4** + **E6** + the design's own published note | **CONTRADICTED** | on `fixtures/cycle/` the edge set **contains** the 2-cycle (`wi:alpha→wi:beta`, `wi:beta→wi:alpha`) yet the answer says `cycleDetected: false`, `longestChain` = 1 node, note "…this corpus has none", and `gatingItem.downstream` = `["wi:beta","wi:alpha"]` — the gate lists **itself** | `ops.mjs:622-623` (`cycleDetected: false,` and the constant note); `derive.mjs:205` `if (stack.includes(nxt)) continue;` truncates the back-edge; `ops.mjs:560-572` the downstream walk has no visited-set guard | compute the cycle from the edge set, name its members, refuse to report a chain for a cyclic graph |
| **KD-06** — the shipped suite needs a repository `.swarm/` while its header says it does not | **E13** (the suite's own claim) and **E9** in a clone | **CONTRADICTED** | `git clone --branch 004-graph-task-capability` → the clone has no `.swarm/`; `node test/run.mjs` there exits **1** — "1 of 12 SUITE(S) FAILED (843 checks executed)", the failing check `the root resolution finds the workspace it runs in (null vs …\lead-fresh-clone)` at `test/swarm-graph.test.mjs:305-308`. The other 11 suites pass. In the repo itself the suite is green (exit 0, 843 checks) — so **C6 as written is satisfied; the header at `:16` is the false statement** | `test/swarm-graph.test.mjs:305-308` resolves the workspace against the repository instead of a temporary fixture | resolve the workspace against a temp fixture workspace, or skip the check when there is no `.swarm/` |
| **F3** (reviewer) — the shipped suite's five-question assertions pass on empty answers | **E8** (the contract's own closing rule) and **E9** | **CONTRADICTED** | `:274` coverage "names the requirement ids" = `coverageText.includes('F1') && coverageText.includes('F2')`; `:275` denominator = `typeof … === 'number'`; `:279` frontier "names the task that is ready" = `frontierText.includes('task-1')` — on the lab fixture 'task-1' occurs **only inside `blockedTasks`** while `readyTasks` are task-102/task-104, so the check passes while asserting the opposite of its name; `:285` conflicts = `includes('src/')`; `:288` = `typeof source === 'string' && length > 0`; `:291` = `typeof discoveredWorkNodes === 'number'` | the assertions search the **whole serialised answer** instead of the named field | assert the named field's value, and give each assertion a mutation that makes it fail |
| **F6** (reviewer) — `expansion` reports two similarly named counts for one thing | the design defines `ghost_task` as a **task id** (`:110`,`:116`) and D4 requires each ghost task to be accounted for (`:268`) | **AMBIGUOUS** (non-blocking) | on the lab fixture: `expansion.denominator.ghostTaskIds` = **8** = `nodesByType.historical_task` = 8, but `expansion.result.ghostTasks.length` = **11** (per-occurrence entries). On the plugin's own corpus today: **75 vs 155** — the reviewer measured 53 vs 94 at its own snapshot, and the design counted 55 at its snapshot; the *ratio* is stable, the names are not | two names for one thing | rename the array to say it is occurrences |
| **KD-02** — the longest chain drops its leaf, so the chain, its node count, its edge count and the named gate are all wrong | **E5** — and the design's own "expected" numbers are **the bug's output** | **CIRCULAR** — the expectation was measured from the tool under test | true longest chain over the corpus's 5 `depends_on` edges = **3 edges / 4 nodes** (`gap-fixes → verification-campaign → consistency-fixes → consistency-audit`); the tool reports `length 3, lengthInNodes 3, lengthInEdges 2`, path without the leaf. The gate is therefore the **wrong node**: it names `consistency-fixes` (29 blocks / 12 reports) where the true leaf-gate is `consistency-audit` (**15 blocks / 6 reports**). Design §R5 records "longest chain 3 nodes / 2 edges" and "gating `swarm-plugin-consistency-fixes` (29 blocks, 12 reports)" — **both are exactly what the buggy tool prints** | `derive.mjs:207` `path:[k, ...sub.path]` never appends the leaf; the memo at `:202`/`:209` is not stack-aware; `ops.mjs:546` `chainEdges = chain.path.slice(0,-1)`; `ops.mjs:602` `lengthInEdges = path.length - 1` on the already-truncated path | build the chain from the edge set with the leaf included, and derive `lengthInNodes`/`lengthInEdges` from the edge count, not from the path |
| **F1** (reviewer) — the coverage denominator is not reproducible by an independent count | **E10** + **E12** | **UNVERIFIABLE** — the contract demands "a denominator" but **no published rule defines a requirement block** | tool: 148 blocks on the plugin's corpus, 14 on the lab fixture; the fixture file literally holds **18** `requirement:` lines under **14** `## R-xx` headings (4 headings carry two blocks each). Independent counts: 119 / 82 / 80 — none matches. The sets count (15 / 14) and the report count (86 / 3) **do** reproduce | the rule lives only in `derive.mjs:263-383`: a block opens at an id-bearing heading **or** an id-bearing line, a heading without an id closes the open block, and every non-field line continues the current field | publish the parsing rule (it is now published in `oracle.md`), and then the count becomes falsifiable |
| **KD-07** — a mutation that cannot move the check it names | none — this is the **test plan's** defect | **PLAN DEFECT** | M-04 → G-13: the five fields it asserts are zero with and without the write-verb sentence | the mutation matrix was written against the plugin's shape, not against the check | judge M-04 on G-12/G-24 |
| **KD-09** — **retired 2026-12-06**: the mutation could not move G-05 | none — this was the **test plan's** defect | **PLAN DEFECT — repaired** | the cause registered here was **false**: `id:` IS part of the requirement format and the reader honours it — the conventions corpus's F-01 reads four written `id:` lines, and the frozen corpus's 14 ids live in their headings, which the reader counts as written ids too. What was true is narrower: M-07's added `id:` line repeated the id the block already carried from its heading, so no id value changed and `writtenIds`/`derivedIds` stayed 14/0 — a no-op for the observation, not a parser gap | the mutation was written against the fixture's shape, not against the observation | M-07 now strips the id token from one block heading, so that block falls back to a derived positional id: `writtenIds` 14 → 13, `derivedIds` 0 → 1. The pair discriminates |
| **KD-10** — **retired 2026-12-06**: the mutation could not move S-01/S-04 | none — this was the **test plan's** defect | **PLAN DEFECT — repaired** | M-11 → S-01/S-04: both targets were literals | the mutation was written against the plugin's shape, not against the check | the plugin computes the cycle from the edge set; M-11 breaks both `source:` pointers and both observations move |

The table above is the record of the measurement. Four of its rows were closed by the answers
lane on 2026-12-06 — KD-01, KD-02, KD-04 and KD-05 — and the register was moved **after** the
fix (see the note in §1 and `acceptance.md` §4.1). Two matrix-level entries were retired on
2026-12-06 — KD-10 with M-11's re-scoping and KD-09 with M-07's re-targeting, whose registered
cause was false and is corrected in the row above — so the one matrix-level entry that stays
open is KD-07.

### The expectations that held

These were checked and **passed** — they are what the test is for as much as the failures:

| Expectation | Evidence |
|---|---|
| C1–C5, C7, C9 (the contract's other seven checks) | `node test/run.mjs` → exit 0, "ALL SUITES PASSED (12 suites, 843 checks)" |
| §3.4 "never write / never keep state / never expand the assignment" | the plugin path writes nothing; every call re-derives; no discovery is promoted anywhere |
| §3.3 rows 1–4 (no teams service / no agent / unreadable board / no `.swarm/`) | **read, not executed** — the bed has no host to remove a service from. The code path is `index.js:1704-1729` (each branch sets its own `boardReason`) and `index.js:1737-1743` (`no workspace artefacts` + the roots tried). Row 4 *is* executed by the bed, as the `no workspace artefacts` degradation |
| C9 "`frontier` states the board's own readiness rule" | `result.readyMeaning` = "the board status is not completed and every blocker names a board task whose status is completed — the board's own rule … A blocker that names no task is not completed, so the task is not ready." — the rule is published, not invented |
| I2 / I3 (the derivation ships in the package; the graph is derived, never stored) | `tools/task-graph/` exists, exports the contract's names; no cache path in the answer |
| I6 (conflicts by prefix, under-declaration reported) | `scopeIntersectionCount: 3` from two distinct scopes (`src/` claimed three times ⇒ three pairs, `docs/` once) — the prefix rule holds |
| E12 (a count never appears without its denominator) | every count in the envelope carries one; the *meaning* of one denominator is the F1 problem, not a missing denominator |

---

## 4. The two findings that matter most

### 4.1 The design's numbers could not have caught the bug they describe

§R5 of the design is the corpus's own measurement, taken by running the tool:

> "critical path 0 board `blocked_by` edges across 10 tasks, 4 requirement-file edges,
> **longest chain 3 nodes / 2 edges**, `cycleDetected false`" — and finding 3 names the
> gate as `swarm-plugin-consistency-fixes` (29 blocks, 12 reports).

The Lead re-derived the chain from the **edge set** of the very cache file the design
measured (`schema 1.0.0`, `generatedAt 2026-12-06T09:13:22.158Z`, 523 nodes / 2250
edges), using the rule the design states in prose (D3: "Longest chain in the `depends_on`
DAG"):

```
TRUE longest chain: 3 edges / 4 nodes
  wi:dsh-capability-gap-fixes → wi:verification-campaign
  → wi:swarm-plugin-consistency-fixes → wi:swarm-plugin-consistency-audit
BUGGY shape the tool prints: length 3, lengthInNodes 3, lengthInEdges 2, path without the leaf
```

**The design's "3 nodes / 2 edges" is the buggy shape.** The design also names the gate as
`consistency-fixes` with weight 29 blocks / 12 reports — the tool's own output. The true
leaf of the chain, `wi:swarm-plugin-consistency-audit`, carries **15 requirement blocks and
6 lane reports** (counted from node membership), and it is the node everything in that
chain waits for.

So the defect was invisible for a structural reason, not because nobody looked: **the
expectation and the implementation were the same measurement.** The same is true of the
"0 board `blocked_by` edges" claim — it is true of the snapshot, but it was true *because
the tool said so*, and the tool's `sourceReason` says "the live board carries 0 … across 0
tasks" even when **no board exists at all**.

The same circularity sits under F1: "a coverage count is never reported without its
denominator" (E12) is satisfied — a denominator is always there — but the contract never
says what a *requirement block* is, so 138 (the reviewer's figure) or 148 (today) or 14
(the fixture) are all unfalsifiable numbers that pass the rule.

### 4.2 Two expectations the plugin actually keeps, and the plugin's own inconsistency

`frontier.readyMeaning` publishes the board's rule verbatim — the one place where the
module refuses to state a rule of its own, exactly as contract §3.4 demands. And the
degradation table's first four rows all hold.

But the two layers of the plugin **disagree with each other** about the board:

- `index.js:1745` — `if (board === null) degradationChecks.push({check: 'board available', ok: false, …})`
  ⇒ the *tool* treats an empty board as available. Correct per E1.
- `tools/task-graph/ops.mjs:837` — `const boardPresent = boardTasks.length > 0;`
  ⇒ the *module* treats an empty board as unavailable. Wrong per E1.
- `index.js:1757` — `degraded: Boolean(answer?.degraded) || noArtefacts || board === null`
  ⇒ the tool inherits the module's verdict anyway.

So the defect is not that nobody thought about the empty board: **two layers thought about
it and one of them was written to a different rule.** A test that exercised only the
plugin's own tool path would have missed it; the bed exercises the module directly, which
is why it surfaced.

---

## 5. What the test found that **no** expectation covers

These have no line to quote — the expectations are silent, and the silence is itself the
finding. They are the class of defect a written contract cannot catch on its own:

| # | Finding | Measured | Where |
|---|---|---|---|
| X1 | The gate's `downstream` list contains the node it **depends on** | the gate's `downstream` = `["wi:swarm-plugin-consistency-audit"]` — the blocker, not the blocked. D3 (E5) asks for "downstream work items the gate **holds up**" | `ops.mjs:565` — the walk follows `e.from === cur` forward, and on a `depends_on` edge (dependent → dependency) that direction walks *toward* dependencies |
| X2 | `boardChainLength` and `longestChain` answer **two different questions**, and the answer does not say which is which | `boardChainLength` is the **board's** chain; `longestChain` is the **derived dependency** chain. When the board carries no `depends_on` edge (or there is no board) they measure different graphs: on the plugin's own corpus `boardChainLength` = **0** while `longestChain.length` = **3**. On the populated fixture both read 2 — because there the board *is* the graph | `ops.mjs:582-585` (`useBoard ? chain.length : longestChain(… over t.blockedBy …)`) vs `:544` |
| X3 | `longestChain.edges` never contains the last hop | `chainEdges = chain.path.slice(0, -1).map(...)` — the final edge of the chain is structurally absent from the answer | `ops.mjs:546` |
| X4 | `lengthInEdges` can never equal the edge count | `lengthInEdges: Math.max(0, chain.path.length - 1)` computed on an already-truncated path | `ops.mjs:602` |
| X5 | The same key name carries two different shapes across operations | `coverage.ghostTasks` = `{count:8, tasks:[…task nodes…]}` vs `expansion.ghostTasks` = an array of **11 dangling references** `{report, task, source, line, evidence, derived}` — same key, different meaning, and one is a count of ids while the other is a list of mentions | `ops.mjs:383` vs `ops.mjs:768` |

---

## 6. The test's own debts, stated plainly

The comparison is only honest if the test's gaps are in it too:

1. **R-03 is not met.** 14 of the bed's 46 checks have no mutation pair; 8 of those are
   *passing* checks with no failure proof at all (`G-02, G-04, G-17, G-19, G-23, G-25,
   S-05, S-06`). A check nobody has broken is not a check. The three checks the conventions
   corpus added (F-01, F-02, F-03) each own a mutation — M-15, M-16, M-17 — so the number
   of proven checks rose; S-03 still owns none, because the plugin's downstream walk guards
   against the gate listing itself and no corpus can falsify that check.
2. **One mutation does not discriminate** (KD-07) — the plan's own defect, registered
   rather than dropped. Two matrix-level entries were retired on 2026-12-06: KD-10, because
   M-11 now breaks **both** `source:` pointers of the cyclic fixture and S-01, S-02 and S-04
   all move with it; and KD-09, because M-07 was re-targeted to strip the id token from one
   block heading (`writtenIds` 14 → 13, `derivedIds` 0 → 1) — its registered cause was false
   and is corrected in §3's table and in the bed's own registry.
3. **The live board is never exercised.** Every board in the bed is a file. The
   `swarm_task` / agent-teams path, `relayed`/`authority`, and the plugin's own
   `index.js` execute path are **read but not run**. The plugin's degradation of a
   board-less host and its authority disclosure are therefore unverified by execution.
4. **The plugin's own corpus is a second, unmeasured fixture.** The bed runs against the
   frozen `D:\project\swarm-lab`; the plugin's live corpus (537 nodes / 2292 edges / 148
   blocks / 86 reports) is not part of the bed.
5. **Corpus shapes the real lab does not have** remain uncovered (the oracle listed 21;
   the bed covers the two the cycle fixture needs).
6. **The write ledger has two holes** — the synchronous write API only, and per process.

---

## 7. What this comparison does *not* decide

It does not fix anything. Four of the six defects it pinned (`KD-01`, `KD-02`, `KD-04`,
`KD-05`) were fixed on 2026-12-06 and the register moved after the fix (§1's note); **KD-03**
(B-07), **KD-06** (H-04, H-05) and the matrix-level **KD-07** are still red on
purpose, and the branch `004-graph-task-capability` is still unpushed. Two decisions are
the user's, unchanged:

1. **Fix the remaining pinned defects, and in what order?** The comparison changes the
   ordering advice: KD-03 is one fix in the wording plus `inputs.board`, and KD-06/F3 are
   one fix in the shipped suite's assertions. **Fixing any one of them turns that check
   green, and the bed's exit contract answers `2` when a registered defect goes green** — the
   baseline has to be re-established deliberately, not by accident; the re-baseline of
   2026-12-06 is what that looked like in practice (four defects moved out in one go, after
   the fixes were in the tree).
2. **Push or not.** The branch carries the lab (`26dbc8f`), the fixture's `-text` rule
   (`d013ec9`) and the clone proof (`48868ad`) on top of `c660e3c`.

And one correction to the record while we are here: the design's §R5 numbers are a
**snapshot**, and it says so ("a number without a snapshot identity is not a fact here").
Its counts are one corpus-run behind today's — 128 blocks vs 148, 79 reports vs 86, 4
`depends_on` edges vs 5 — and that is **not** a defect. The defect is narrower and
sharper: two of the numbers (the chain shape and the gate's weight) describe the tool's
output rather than the corpus, and so could never falsify the tool.
