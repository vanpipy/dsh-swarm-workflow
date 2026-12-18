# L4 — expansion discovery redesign (U5) — DESIGN ONLY

- Requirement: `.agents/requirements/graph-utility-fixes.md:23-25` (U5). Source decision: `.agents/decisions/2026-12-06-how-useful-is-the-graph.md:132-142` (L4). User decision 2026-12-07: deep redesign, design first, evaluate together before any implementation.
- Status: design for evaluation. **No code, test, contract, cache or GRAPH-CAPABILITY.md change is made or proposed to be made by this document's author lane.** Implementation happens only after the user and coordinator accept an option.
- Post-U3 baseline: this design builds on the landed U1–U4 state (suite 729 green). The `discovered_work` bucket stays **report-only** by design (U3, `derive.mjs:92-98`); decision open-lines live on decision nodes and are already published via `expansion.result.standingDecisions` (`ops.mjs:831-844`). Nothing here re-opens that separation.

---

## 1. The measured noise problem

### 1.1 Historical (audit era — labelled historical, do not quote as current)

From `.agents/decisions/2026-12-06-how-useful-is-the-graph.md:132-142`:

- 133 discovered_work nodes; `discoveryShape.counts {discovery: 74, heading: 56, bare-marker: 3}` — 59/133 ≈ **44% boilerplate by the tool's own signal**, while the headline still said 133.
- A 12-node hand sample (every twelfth node) found 2 real open items, 2 genuine-but-since-handled follow-ups, 8 headings/prose — **~70% noise**. Even the `discovery` signal overstates: 2 of the sampled "discovery" nodes were not live open items.
- Promotion half inert: `promoted: 0`, `promotionsByToken: 0`, `promotionTokensRead: 0` — no live board task carried a `discovers:` token.

### 1.2 Current (measured this session by the design lane)

Probe: single-line `node -e`, `loadBoard(process.cwd())` → `deriveGraph({root, board})` → `runOp('expansion', graph, {board, root})`. Board input: `.agents/graph/board-snapshot.json` (10 tasks, 0 blocked_by), labelled as a cache by `loadBoard` (`build.mjs:44-58`).

| Number | Audit era (historical) | Today (measured) |
|---|---|---|
| discovered_work nodes | 133 | **155** |
| discoveryShape | 74 / 56 / 3 | **94 discovery / 58 heading / 3 bare-marker** |
| boilerplate by tool signal | 59/133 ≈ 44% | **61/155 ≈ 39.4%** |
| promoted / tokensRead | 0 / 0 | **0 / 0** (still inert) |
| requirement blocks (context) | 158 | **179** |

The corpus grew; the noise ratio moved slightly; the mechanism problem is unchanged.

### 1.3 What the 94 "discovery"-signal nodes actually are (measured)

A prefix-classification probe over all 155 node texts, then a refined probe implementing the exact classifier v2 of §4.1:

| Class | Count | Example (node id) |
|---|---|---|
| heading (`#` line) | 58 | — (already labelled by the tool) |
| bare-marker | 3 | — (already labelled) |
| table-row (verdict tables) | 36 | `discovered:audit-craft-layer.md:17` — "\| **R-C3** — craft cross-references resolve \| **met (in scope)** \| …" |
| meta-label (bold label ending in `:`) | 6 | `discovered:gap-a-host-plugin-api.md:214` — "**Named sub-items NOT covered (each with its reason):**" |
| report-header | 2 | `discovered:campaign-2-fix-round-nb.md:3` — "Lane: `skill-lane` … Round: E2 follow-up on finding …" |
| prose-mention (keyword buried mid-sentence) | 36 | `discovered:campaign-2-round-f-core-behavior.md:270` — "The behaviours the plugin ships still hold …" |
| **actionable (content-bearing marker line)** | **14** | `discovered:audit-adaptation-record.md:213` — "- **Recommendation:** decide the column's definition and write it into …" |

So the tool's own `discovery` bucket (94) is itself ~85% noise by structural class; only **14/155 ≈ 9%** are content-bearing marker lines. Eyeballing those 14: 9 are `**Recommendation:**` lines from audit reports (genuine follow-up *content*, but mostly historical — several name the deleted `docs/` tree), 2 are "Not covered" statements with content, 1 is a line-wrap fragment ("next step, and it belongs to the plan, which the Lead owns." — a false positive), 2 are scope notes. **Even a perfect structural classifier cannot tell a live open item from a handled one** — that is the staleness axis, §2.3.

## 2. Root cause (code anchors)

### 2.1 Creation is a keyword regex with no structural context

`FOLLOWUP_RE` (`derive.mjs:90-91`) matches `follow-?up|followup|未覆盖|未解决|建议…|遗留|待办|open item|not covered|recommend|下一步|next step|后续工作` anywhere in a line. The 4d pass (`derive.mjs:916-935`) creates a `discovered_work` node for **every** matching line longer than 12 chars — headings, verdict table rows, bold meta-labels, report headers, and prose that merely contains the word. `R-REPORT-FOLLOWUP` has no notion of "is this line a work-item statement".

### 2.2 The shape signal is computed but never used to filter

`discoveryShape` (`ops.mjs:178-194`) already classifies heading / bare-marker / discovery, and `opExpansion` publishes the counts and examples (`ops.mjs:770-797, 878-882`) — but the headline denominator `discoveredWorkNodes` (`ops.mjs:862`) counts all nodes regardless, and `unpromotedDiscoveredWork` lists all 155 unfiltered. The tool diagnoses its own noise and then headlines the noise.

### 2.3 There is no closure signal, and the designed closure path is inert

The design's closure path is promotion: a board task carries `discovers: disc:<report>#<n>` (`DISCOVERS_TOKEN_RE`, `derive.mjs:88-89`; token collection `:594-610`; resolution `:121-171`; promotion pass `:948-977`; rule `R-PROMOTED-TO`). Measured today: `promotionTokensRead: 0`, `promoted: 0`. Two structural reasons:

1. **The only write path for a token is task creation.** `swarm_task`'s action enum is `list/get/claim/complete/release/set_dependencies` (`index.js:1348`); there is no description-edit action, and `set_dependencies` only touches `blockedBy` (`index.js:1502-1522`). A token can enter the board only inside a task's description/prompt when the coordinator creates the task (host team-task surface). No coordinator has ever done so.
2. **Nothing marks a discovery handled otherwise.** A recommendation that a later round implemented stays "unpromoted" forever; the bucket has no `resolved`/`stale` state. The hand sample's "2 genuine follow-ups since handled" are invisible to the tool.

## 3. Contract constraints binding every option

From `.agents/designs/swarm-graph-tool-contract.md` and `.agents/requirements/graph-utility-fixes.md:31`:

- `deriveGraph` stays **pure** (reads only, never writes/prints; §2.1). The report directory is read **once** — pinned by `F7: the derivation reads the report directory once` (`test/swarm-graph.test.mjs:571`).
- `runOp` **never reads files** (§2.2); every new answer field is computed from the graph + board already in memory.
- The **11-key envelope** stays intact; new answer fields go **inside `result`** (§2.2, §3.2 step 5); `resultKeys` names them without a per-field contract edit (§6 preamble).
- The `discovered_work` bucket stays **report-only** (U3 decision, `derive.mjs:92-98`); decision markers never become discovery nodes — pinned by `U3: decision markers do not inflate the report-only discovery bucket` (`test/swarm-graph.test.mjs:773-777`).
- Cache rebuild (F10 convention) is required **iff derive output changes**.
- Answer wording: no unnegated "live board" for a cache input — pinned by `U4` (`test/swarm-graph.test.mjs:782-788`) and `F8` (`:574-592`).

## 4. Options

Each option: mechanism, cost (rough change surface), impact on the expansion denominator, impact on existing tests (named), risk, and **what it does NOT fix**.

### Option A — answer-side partition (ops-only filtering, honest headline)

**Mechanism.** Keep derive and the graph unchanged: all 155 nodes stay. Extend the ops-side shape analysis into a **partition classifier v2**, a pure function of node text (no file reads). Exact definition (probe-measured, §1.3):

Given trimmed node text `t` and the existing `discoveryShape` signal:
1. signal `heading` → class `heading`;
2. signal `bare-marker` → class `bare-marker`;
3. `t` starts with `|` → `table-row`;
4. let `s` = `t` stripped of leading bullet/quote/number decoration and `**`/`__`/backtick emphasis; if `s` ends with `:` or `：` → `meta-label`;
5. `s` starts with `Lane|Round|Work item|Produced by|Date|Status` (word boundary, case-insensitive) → `report-header`;
6. `s` does **not** start with a marker word (`follow-?up|next step|open item|not covered|recommend|待办|遗留|未覆盖|未解决|后续工作|下一步|建议`, optional `**` prefix) → `prose-mention` (the keyword is buried in prose);
7. else → `actionable`.

`opExpansion` then publishes, **inside `result`**:
- `discoveryPartition`: `{ counts: {heading, bare-marker, table-row, meta-label, report-header, prose-mention, actionable}, examples: ≤6 per excluded class, reconciliation: 'actionable + excluded = discoveredWorkNodes', notion: 'structural class of the marker line; NOT a live/handled verdict' }`;
- `denominator` **gains** `actionableDiscoveredWork` and `boilerplateDiscoveredWork`; existing keys (`discoveredWorkNodes: 155`, `unpromoted`, `promoted`, …) are **unchanged**;
- each `unpromotedDiscoveredWork` entry gains `partitionClass`; a new `actionableDiscoveredWork` list carries the actionable subset;
- a `headline` string names the actionable count with its notion ("14 content-bearing follow-up lines of 155 markers; structural class only — handled items are not detectable yet"), never the raw 155 alone.

**Cost.** One file (`ops.mjs`), ~80–120 lines (classifier + partition + fields). No derive change → **no cache rebuild**, no rule-count change, contract doc gets one §6-style table row at implementation time.

**Denominator impact (measured on today's corpus).** Raw stays 155; headline becomes **14 actionable / 141 boilerplate** (58+3+36+6+2+36). The 44%/39.4% "own signal" number is superseded by a 7-class partition whose excluded classes each carry examples a reader can audit.

**Existing tests.**
- `the expansion answer counts the discoveries and names them` (`test/swarm-graph.test.mjs:347-356`): pins `discoveredWorkNodes === 1`, `unpromoted === 1`, `discoveryShape.counts.heading === 1` on the fixture whose only discovery is the heading `## Not covered` (`fixture-lane.md:5`, written at `:173-184`). **Stays green** — raw keys and `discoveryShape` are untouched; the fixture node lands in `heading`/boilerplate, actionable 0.
- `U3: decision markers do not inflate the report-only discovery bucket` (`:773-777`): unchanged (derive untouched).
- `U3: the expansion answer publishes the standing decision…` (`:753-772`), `U4` (`:782-788`): unchanged; new strings must use `describeBoard` where they name the board.
- Envelope checks (`:267-269`): unaffected (fields inside `result`).
- **New checks needed** (can fail): partition reconciles with the raw denominator on a mixed fixture (heading + table row + meta-label + prose + one real `- follow-up: …` list item → actionable 1, each class 1); the real list item is the one the headline counts.

**Risk.** Low–medium. The classifier is still text-heuristic: measured false positives survive (the line-wrap fragment "next step, and it belongs to the plan…" classifies actionable; ~2 of 14 by eyeball). A genuine follow-up written as a table row or heading is excluded from the headline — mitigated because every excluded node stays listed with its class and examples (reversible, auditable). Class boundaries (e.g. "ends with `:`") are judgement calls the evaluator should review against the example lists.

**Does NOT fix.** Staleness (handled recommendations still count as actionable — 9 of today's 14 are historical audit recommendations); the inert promotion half; graph/cache node inflation; the keyword regex's over-matching at creation.

### Option B — derive-side structural exclusion (heading/table/meta-label never become nodes)

**Mechanism.** Tighten the 4d pass (`derive.mjs:916-935`): skip lines that are headings (`#`), table rows (`|`), bold meta-labels ending in `:`, report headers; optionally narrow `FOLLOWUP_RE` itself (drop bare `recommend`/`not covered` mid-prose firing, keep marker-at-start forms). Boilerplate lines then never create `discovered_work` nodes; the graph shrinks by ~100+ nodes on today's corpus (exact yield = the v2 partition's excluded classes minus any class the implementer keeps).

**Cost.** `derive.mjs` (one pass, must stay single-read for F7), contract doc (`R-REPORT-FOLLOWUP` rule description; count stays 26), **cache rebuild (F10)**, fixture + regression tests. Medium surface, and it changes what the graph *is*, not just what an answer says.

**Denominator impact.** `discoveredWorkNodes` itself drops (155 → ~14–50 depending on how much of the prose class is excluded at creation). Historical counts (133, 155) become incomparable with post-change counts; every report citing them needs the era label.

**Existing tests.**
- `the expansion answer counts the discoveries and names them` (`:347-356`) **breaks by design**: the fixture's only discovery is the heading `## Not covered`, which this option excludes — `discoveredWorkNodes === 1` and `discoveryShape.counts.heading === 1` can no longer hold. The fixture must gain a real follow-up line and the check must be rewritten to pin "heading does NOT create a node, list-item follow-up does". This is a pinned-behaviour change and must be an explicit, accepted part of the option.
- `U3: decision markers do not inflate…` (`:773-777`): the utility fixture's `- follow-up: the utility bed still needs a written id` (`:656`) is a real list item and survives; check stays green.
- `F7` (`:571`): the structural test must run inside the existing line loop (line context is already there) — no second directory read.
- `discoveryShape` heading/bare-marker counts become near-empty by construction; the ops-side signal loses its diagnostic purpose.

**Risk.** Medium–high. **Irreversible information loss**: an excluded line leaves no trace in the graph or any answer; the hand sample proved real items hide among noise (2/12 real, and 2 of the "discovery" class were stale — classification error runs both ways). A genuine follow-up written as a heading ("## Next steps" followed by content lines that don't repeat the keyword) is silently dropped. Regex narrowing risks dropping non-English marker forms. Comparability with every prior measurement breaks.

**Does NOT fix.** Staleness; promotion inertness; false positives among the surviving content-bearing lines. It also cannot be evaluated incrementally — once nodes are gone, the partition evidence is gone.

### Option C — promotion-mechanism activation (workflow + small ops support)

**Mechanism.** Make the designed closure path live, respecting the write-path constraint (§2.3):

1. **Coordinator convention (no tool code):** when a round promotes a discovery into a task, the task's description carries `discovers: discovered:<report-file>:<line>` (the node-id spelling `parseDiscoveryToken` already accepts, `derive.mjs:126-134`, resolved by `resolveDiscoveryNode`'s byLine branch `:154`). Task creation is the only entry point (`index.js:1348` — no description edit action). The convention belongs in the coordinator's brief/ledger practice, not in the graph tool.
2. **Ops support (small):** each actionable entry in `expansion.result` gains `promationToken` — the exact ready-to-paste string `discovered:<report-file>:<line>`, built from `props.report`/`props.line` by pure string manipulation (no file reads). This removes the friction that has kept `promotionTokensRead` at 0: the coordinator no longer has to construct the reference by hand.
3. The existing machinery does the rest: token → `promoted_to` edge (`derive.mjs:948-977`) → `promoted` count and route `discovers-token` (`ops.mjs:780-816, 854-875`); unresolved tokens are already reported, never guessed.

**Cost.** `ops.mjs` ~20–40 lines (token string per entry) + a process convention. No derive change (the node-id token form resolves against existing node ids), **no cache rebuild**, no rule change. Optionally one contract §6 row documenting `promationToken`.

**Denominator impact.** None directly — `promoted` stays 0 until a task actually carries a token; then `unpromoted` falls and `promotionsByToken` rises, with the two routes never blurred (existing invariant, `ops.mjs:773-779`).

**Existing tests.** All additive; nothing existing pins `promationToken`. **New check needed** (can fail): a round-trip fixture — take the token string the answer emits for a fixture discovery, put it in a fixture board task's description, re-derive, assert `promoted === 1`, `promotionRoute === 'discovers-token'`, and the `promoted_to` edge targets the right node. This is the first test that exercises the token route end-to-end through the answer surface.

**Risk.** Low code risk; **adoption risk is the real one** — the mechanism has existed and produced zero tokens; a convention without a forcing function may stay inert. Token stability: the node-id form embeds a line number, so editing a report shifts it (the ordinal form `disc:<report>#<n>` shifts too when lines are inserted above). Promotion closes a discovery only when a task is created for it — handled-without-task items stay unpromoted.

**Does NOT fix.** Boilerplate creation (155 nodes remain); noise classification (without A the headline still says 155); staleness of items handled without a promoting task.

### Option D — resolution/staleness convention (lifecycle for discoveries) — considered, deferred

**Mechanism.** A closure marker other than promotion: e.g. a later report/decision line `resolves: discovered:<report>:<line>` parsed by a new derive rule (the 27th), giving each discovery a state `open | promoted | resolved`; `expansion` headlines only `open`. Alternatively derive could read round verdicts from `.agents/ledger.md` to infer handled work — a new artefact class for derive.

**Cost.** New rule + contract edit (rule count 26→27) + cache rebuild + tests; medium–large. **Risk.** Another corpus convention nobody is forced to write — the `discovers:` token is the measured precedent (shipped, zero usage). False resolution (a line that cites a discovery without actually handling it) would silently shrink the open list. **Does NOT fix** boilerplate at creation; needs A or B underneath to be meaningful. **Deferred** until A+C show whether the lighter closure path gets used at all.

## 5. Recommendation

**Adopt A + C as one package; defer B and D.**

- **A first** because it is the only option that is reversible, evidence-preserving, ops-only (no cache rebuild, no rule change, no pinned fixture broken), and it replaces the misleading headline with a measured, auditable partition: **14 actionable / 141 boilerplate of 155**, every excluded class carrying examples. It respects the report-only bucket decision and the purity/file-free constraints by construction.
- **C alongside A** because the promotion half is the design's own closure path and is inert for a friction reason the tool can fix (ready-to-paste `promationToken`) plus a coordinator convention at the only write path that exists (task creation). Without C, A's 14 actionable items have no closure route and the bucket only grows.
- **B is the wrong first trade**: it buys a smaller graph with irreversible loss of exactly the evidence the hand sample showed matters (real items hiding in noise), and it breaks a pinned fixture check by design. If the user wants graph shrinkage after seeing A's partition, B can be reconsidered as a second step with the partition as its specification — the classes are already measured.
- **D deferred**: a new convention before the existing one has a single use repeats the measured failure mode.

Sequencing if accepted: A (ops partition + headline + new checks) → C (promationToken + round-trip check + coordinator convention recorded in the ledger/requirements practice) → re-measure after one round of actual use → decide B/D on evidence.

## 6. Open questions for the evaluators

1. Headline notion: should the headline be the actionable count alone (recommended), or "155 markers / 14 content-bearing" dual numbers? The partition supports either.
2. Classifier boundaries: `meta-label` = "ends with `:`" and `prose-mention` = "marker not at structural start" are judgement calls; the measured example lists (§1.3) are the review material. Should `table-row` be excluded wholesale (36 nodes, all verdict tables today) or kept when a row carries a follow-up marker in a dedicated column?
3. Is the line-wrap false positive class ("next step, and it belongs to the plan…") worth a stricter marker-separator rule (marker must be followed by `:`/`—`/bold), at the cost of dropping informal genuine markers?
4. C's convention: who enforces that a promoting task carries the token — a ledger row requirement, a brief template line, or nothing (trust)? The graph tool cannot enforce it (read-only, contract §3.4).
5. Staleness appetite: is "handled without a task" worth D later, or is promotion-only closure acceptable?

## 7. Evidence appendix

Probes run by this lane (all single-line `node -e … --input-type=module`, board via `loadBoard(process.cwd())`, graph via `deriveGraph({root: process.cwd(), board})`):

1. expansion answer: denominator + `discoveryShape.counts` + 12-node sample of the discovery class → §1.2 numbers.
2. prefix classification of all 155 nodes (heading/bare/table/not-covered-label/lane-header/other) → §1.3 first pass.
3. refined split of the 53 "other": 9 recommendation-label, 3 marker-at-start, 41 prose → §1.3.
4. classifier v2 exactly as §4.1 defines it, over all 155 → partition {58, 3, 36, 6, 2, 36, 14}, actionable sample list → §1.3 table, §5 numbers.

Code read (regions, not whole files): `derive.mjs:80-179, 585-664, 880-989, 1095-1134`; `ops.mjs:160-229, 550-889`; `build.mjs` (full); `cli.mjs` (full); `index.js:1348-1361, 1487-1561`; contract (full); `test/swarm-graph.test.mjs:322-371, 556-790` + check-name grep; `test/swarm-tools.test.mjs` set_dependencies grep. Decision record `:120-209`. Requirement file (full).

Historical numbers (133/44%/~70%/5 edges) are quoted from the decision record and labelled historical everywhere they appear.