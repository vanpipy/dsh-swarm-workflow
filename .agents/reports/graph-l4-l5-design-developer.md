# graph-l4-l5-design — developer lane report

Work item: graph-utility-fixes, requirements U5 (`.agents/requirements/graph-utility-fixes.md:23-25`) and U6 (`:27-29`). DESIGN ONLY — no code, test, contract doc, cache, GRAPH-CAPABILITY.md or any other file changed. No git mutation.

Owned files written (the only files this lane wrote):
- `.agents/designs/graph-l4-discovery-redesign.md` (U5)
- `.agents/designs/graph-l5-path-redesign.md` (U6)
- `.agents/reports/graph-l4-l5-design-developer.md` (this report, written incrementally: stub after investigation, finalized after the suite run)

## Status: COMPLETE

Investigation ended at 33 of 40 budget tool calls (target list fully covered; no target-set change needed). Both design docs written; full suite run once at the end, green.

## Requirement verdicts

### U5 — `graph-utility-fixes.md:23-25` — **met**

Evidence: `.agents/designs/graph-l4-discovery-redesign.md` exists and covers every element the check line names:
- measured noise problem: §1.1 quotes the historical 44%-by-own-signal and ~70%-by-hand-sample (labelled historical, from the decision record `:132-142`); §1.2 re-measures today: 155 nodes, shape {94 discovery, 58 heading, 3 bare-marker} = 39.4% boilerplate; §1.3 classifies all 155 (only 14 content-bearing).
- options for discovery-node filtering / heading exclusion / promotion-mechanism activation: §4 Option A (answer-side partition/filtering), Option B (derive-side heading/table/meta-label exclusion), Option C (promotion activation; `promoted:0, promotionTokensRead:0` measured today), plus Option D (resolution convention) considered and deferred.
- impact on the expansion denominator and on existing tests: per-option "Denominator impact" and "Existing tests" sections naming `test/swarm-graph.test.mjs:347-356` (expansion fixture), `:773-777` (U3 bucket), `:753-772` (U3 standing decisions), `:782-788` (U4 wording), `:571` (F7 single read), `:267-269` (envelope), and the new checks each option needs.
- cost and risk per option: each option carries mechanism, cost (change surface), risk, and "Does NOT fix".
- a recommended option: §5 — A + C as one package, B and D deferred, with reasons and sequencing.
- no code change: proven by the suite run below (729 checks green, unchanged) and by this lane's write list (three owned files only).

### U6 — `graph-utility-fixes.md:27-29` — **met**

Evidence: `.agents/designs/graph-l5-path-redesign.md` exists and covers every element the check line names:
- why critical_path/frontier are structurally empty without board blocked_by, as a data problem: §1.1 (R-DEP-BLOCKED `derive.mjs:645-651` reads only what the board carries; frontier is board-only by contract §3.4/C9; `set_dependencies` exists and is fully pinned but has never been used), §1.2 measured on both the cached board (10 tasks, 0 blocked_by, 7 fallback edges, gate = a closed/unknown campaign) and the historical live board (labelled historical; live board not reachable from this lane).
- the three named option families: §3 Option A (corpus depends_on paths with correct gate semantics — §1.3 makes "the deepest item is the gate, not the first thing to do" precise, with a worked example on today's measured chain), Option B (board-dependency absence as a first-class structured finding with the remedy named), Option C (writing edges via `swarm_task set_dependencies`, `index.js:1497-1522`, CAS + host refusals, zero tool code, snapshot-recapture path for the cached board), plus Option D (corpus forward-planning/lifecycle convention) considered and deferred.
- impact on answers and tests: per-option sections naming `test/swarm-graph.test.mjs:334-344` (critical fixture), `:301-321` (frontier checks), `:587-592` (F8), `:782-788` (U4), `test/swarm-tools.test.mjs:339-362` (set_dependencies), and the new checks each option needs.
- cost and risk per option: mechanism / cost / risk / "Does NOT fix" for each.
- a recommended option: §4 — B + A tool-side package, C as the coordinator-side convention (the only option that creates the missing data), D deferred; single-option fallbacks stated.
- no code change: same proof as U5.

Contract compliance (both docs, `graph-utility-fixes.md:31`): derive pure, ops file-free, 11-key envelope intact, all new fields inside `result`, frontier keeps the board's own readiness rule, cache rebuild only where derive output changes (U5 Option B only), board named by `describeBoard` provenance in every new string.

## Summary of options and recommendations

**U5 (L4, expansion noise).** A: ops-side 7-class partition (probe-measured: 155 → 14 actionable / 141 boilerplate), honest headline, raw denominator kept, no cache rebuild. B: derive-side exclusion of headings/table-rows/meta-labels — shrinks the graph but irreversible, breaks the pinned fixture check `:347-356` by design. C: promotion activation — ready-to-paste `promationToken` per actionable entry (node-id form already resolvable by `derive.mjs:121-171`) + coordinator convention at task creation, the only write path (`swarm_task` has no description edit, `index.js:1348`). D: resolution/staleness convention — deferred. **Recommendation: A + C as one package; B and D deferred** (reversible, evidence-preserving, attacks both the noise headline and the inert closure path).

**U6 (L5, empty paths).** A: correct gate semantics + labelled openness states (`open/closed/unknown`) + `firstActionable` over the whole wi DAG in `critical_path.result`; on today's corpus it honestly yields null plus a finding naming the disconnected open item (plugin-orientation). B: structured `boardDependencyFinding` in both answers, remedy named. C: coordinator writes `blocked_by` via `set_dependencies` (CAS, host-validated) and recaptures the snapshot — zero tool code, the only option that creates the missing data. D: corpus plan/lifecycle convention — deferred on the measured zero-adoption precedent of `discovers:` tokens. **Recommendation: B + A tool-side, C coordinator-side; without C the answers remain structurally limited — measured, not speculated.**

## Current measured numbers relied on (probe method)

All probes: single-line `node -e "…" --input-type=module` (host trap respected), board via `loadBoard(process.cwd())` from `tools/task-graph/build.mjs` (cache provenance preserved), `deriveGraph({root: process.cwd(), board})`, `runOp(op, graph, {board, root: process.cwd()})`.

- Corpus: 179 requirement blocks / 20 sets, 104 reports, 155 discovered_work, 18 decisions, 19 openDecisionLines, 68 ghost task ids.
- Board snapshot: 10 tasks (4 pending / 4 completed / 2 in_progress), 0 blocked_by everywhere.
- expansion: unpromoted 155, promoted 0, promotionTokensRead 0; discoveryShape {discovery 94, heading 58, bare-marker 3} (39.4% boilerplate by the tool's signal; 44% is historical).
- Classifier v2 (exact definition in U5 doc §4.1, probe-implemented over all 155): heading 58, bare-marker 3, table-row 36, meta-label 6, report-header 2, prose-mention 36, actionable 14.
- critical_path: source 'requirement-file dependency edges', 7 wi edges (5 is historical), chain `dsh-capability-gap-fixes → verification-campaign → swarm-plugin-consistency-fixes → swarm-plugin-consistency-audit` (4 nodes / 3 edges), gate = consistency-audit (15 blocks, 6 reports, 3 downstream).
- frontier: 6 ready / 0 blocked / 4 completed; requirementsWithNoTask 171/179.
- Task links: only wi:plugin-orientation (task-1..4 pending); all 7 dep-edge endpoints have zero task links.
- Report-evidence (evidenced_by, pointerExists !== false): gap-fixes 6/7, verification-campaign 0/7, consistency-fixes 29/29, consistency-audit 0/15, plugin-orientation 0/9.
- derive.mjs reads requirements/reports/decisions only — zero `ledger` references (grep verification for the U6 Option D claim).

## Suite result (verbatim, run once at the end)

```
SUITE CHECKS: 10
ALL CHECKS PASSED
  10 test suites, 729 checks executed
ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (10 suites, 729 checks)
```

Matches the expected baseline exactly (10 suites, 729 checks, host-runtime arm SKIPPED) — evidence this lane changed no behaviour.

## Conflicts / surprises found (reported, not silently resolved)

1. **Corpus drift**: 155 discovery nodes / 7 depends_on edges today vs 133 / 5 in the audit-era decision record; requirement denominator 179 (was 158). Both docs label audit numbers historical and re-measure; no requirement conflict — the check lines anticipate drift ("census drifts with the corpus" is U2's wording, applied here as practice).
2. **"Closed campaigns" is not reproducible from derive's signals**: the chain's gate (consistency-audit) is 0/15 report-evidenced and verification-campaign 0/7 — the audit's "closed" is human knowledge from ledger/decisions. The U6 design treats lifecycle state as missing data (`unknown`, labelled), and reports this rather than inventing a closedness signal. This qualifies the requirement's quoted framing but contradicts no check line.
3. **No description-edit action in `swarm_task`** (`index.js:1348`): a `discovers:` token can only enter at task creation. U5 Option C is designed around that constraint instead of assuming an editable description.
4. **Frontier is not empty on the cached board** (6 ready): "structurally empty" means the blocked list and dependency structure are empty; the audit's 0-ready observation was the all-completed live board. The U6 doc states both cases.

## What this lane did NOT cover

- **Live host board**: unreachable from this lane; every live-board statement is historical (audit) or derived from the write path's code/tests, and is labelled as such in the U6 doc.
- **Whether the existing regression fixture workspace already carries a blockedBy board** (U6 Option C's "add only if absent" note) — not verified; flagged in the doc.
- **Independent hand-audit of classifier v2's 14 actionable nodes**: precision ~12/14 is this lane's eyeball, not an independent sample; the docs say so.
- **Option B's exact node yield**: estimated from the measured partition classes, not re-derived node-by-node under a proposed derive rule (no implementation allowed).
- **Implementation, new tests, contract edits, cache rebuild**: all explicitly out of scope (design-only); the docs name what each would touch so the evaluator can price them.
- Whole-file reads of derive.mjs/ops.mjs (regions only, per the target list) and the full audit report (the decision record's L4/L5 sections carried the needed numbers).