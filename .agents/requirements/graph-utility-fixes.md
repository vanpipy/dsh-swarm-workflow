# graph-utility-fixes — requirement set

Work item: implement the user-accepted fixes from .agents/decisions/2026-12-06-how-useful-is-the-graph.md ("The four fixes, cheapest first", :176-198), in order U1→U2→U3. Fix 4 (answer wording, L6) is already F8 of graph-defect-fixes — verify, do not reimplement.
Target repo: D:\project\dsh-swarm-workflow. Precondition: graph-defect-fixes (F1..F10) accepted first; this work builds on its derive/ops changes.
Evidence carriers: the decision file above; .agents/reports/graph-utility-audit.md; .agents/reports/graph-changes-audit-code.md (L1-L6 verdicts).

U1: Coverage in three numbers, two covered notions labelled (decision fix 1, L1).
    check: the coverage answer surfaces task-covered / report-evidenced / genuinely-uncovered as three labelled numbers instead of the strictest alone; per-work-item covered arrays state which notion they use (live board task vs historical task); the historical-task credit question is resolved honestly — the code audit found satisfies edges only toward live board tasks (derive.mjs:639-688), so if the historical credit cannot be reproduced, label the arrays' actual notion rather than inventing a second one; regression check that can fail; the three numbers reconcile with the denominator.
    source: .agents/decisions/2026-12-06-how-useful-is-the-graph.md:178-183

U2: Dangling pointers for every named path (decision fix 2, L2).
    check: R-SOURCE-POINTER widened from .agents/reports/* to any path named in a block's source: field, resolved against the repo root; findings.danglingPointers names the deleted docs/ and runtime-note.md paths (decision measured 92 distinct named paths, 30 unresolvable at audit era — census drifts with the corpus, so the check is mechanism + named deletions, not exact counts); regression check that can fail; interacts correctly with F1 (a dangling report pointer is both flagged AND excluded from report evidence).
    source: .agents/decisions/2026-12-06-how-useful-is-the-graph.md:184-189

U3: Decisions surfaced in the answers (decision fix 3, L3).
    check: at least one answer payload publishes standing decision records and their open-decision lines; the marker regex broadens to decision phrasing ("stays unpushed", "the user's call on timing", "needs a restart", "blocked on"); the four standing facts (unpushed branch 004-graph-task-capability, deleted proof bed, host needing restart, pinned defects KD-01..KD-06) become reachable in answer payloads — verify each by grep over the serialized answers; regression check that can fail.
    source: .agents/decisions/2026-12-06-how-useful-is-the-graph.md:190-195

U4: Answer wording (decision fix 4, L6) — verification only.
    check: F8 of graph-defect-fixes already landed; confirm no hardcoded 'live board' remains for a cache input; no new code unless F8 left a gap.
    source: .agents/decisions/2026-12-06-how-useful-is-the-graph.md:196-198

U5: L4 deep redesign — DESIGN ONLY, no implementation (user decision 2026-12-07: design first, evaluate together).
    check: a design document at .agents/designs/graph-l4-discovery-redesign.md covering: the measured noise problem (44% boilerplate by the tool's own signal, ~70% by hand sample); options for discovery-node filtering / heading exclusion / promotion-mechanism activation (promoted:0, promotionTokensRead:0 today); impact on the expansion answer's denominator and on existing tests; cost and risk per option; a recommended option. No code change.
    source: user answer 2026-12-07 ("深度重新设计，但是先设计 不要忙调整 我们一起评估一下"); .agents/decisions/2026-12-06-how-useful-is-the-graph.md:132-142

U6: L5 deep redesign — DESIGN ONLY, no implementation (same user decision).
    check: a design document at .agents/designs/graph-l5-path-redesign.md covering: why critical_path/frontier are structurally empty without board blocked_by edges (a data problem, not only code); options such as deriving actionable paths from corpus depends_on edges with correct gate semantics ("the deepest item is the gate, not the first thing to do"), surfacing board-dependency absence as a first-class finding, or writing dependency edges via swarm_task set_dependencies; impact on answers and tests; cost and risk per option; a recommended option. No code change.
    source: user answer 2026-12-07; .agents/decisions/2026-12-06-how-useful-is-the-graph.md:144-153

Contract constraints: derive stays pure (reads only), ops never reads files; the 11-key envelope stays intact — new answer fields go inside result payloads, and .agents/designs/swarm-graph-tool-contract.md is updated minimally where it pins payload shapes or rule counts; full suite green; every behavioural change has a check that can fail; rebuild the corpus cache if derive output changes (F10 convention).