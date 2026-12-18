# How useful is the graph?

Date: 2026-12-06
Work item: the plugin's graph capability — the five answers of `swarm_graph` —
assessed for utility after the `docs/` removal `816cec6` and the
`runtime-note.md` removal `7822207`.
Branch: `004-graph-task-capability`.

## The question

The plugin's flagship capability is the task graph: a derived view over the
corpus (`.agents/requirements/**`, `.agents/reports/**`, `.agents/decisions/**`)
and the board, answering five questions — coverage, conflicts, critical_path,
frontier, expansion. Is that capability worth its weight? Does it tell the
Coordinator something true and useful that no other surface tells it?

## The decision

Useful as an instrument, not yet as a planner. Keep it, and fix three cheap
things before trusting its headline numbers. The graph is honest about almost
everything it reports — denominators, definitions, provenance, degradation —
but three of its five answers are dominated by this repository's history
rather than by its current work, and one of its correctness checks cannot see
the damage the last two commits did.

## The evidence

Measured over this repository with the shipped CLI
(`node tools/task-graph/cli.mjs <op>`), the cached board snapshot
(`.agents/graph/board-snapshot.json`, 10 tasks) and the served `swarm_graph`
tool (live board, 16 tasks). The graph over the corpus is 556 nodes (17 work
items, 158 requirements, 10 tasks, 99 reports, 68 historical tasks, 54 files,
133 discovered work, 17 decisions) and 2,256 edges.

### What it gets right

**Every number arrives with its denominator and its definition.** The
coverage answer reports `denominator: {requirementBlocks: 158,
requirementSets: 17, boardTasks: 10, writtenIds: 158, derivedIds: 0,
laneReports: 99}` and defines COVERED as "a board task names its id"; the
critical_path answer names its source ("requirement-file dependency edges")
and the reason it could not use the board ("the board snapshot cache carries 0
blocked_by edges across 10 tasks — the board has no dependency structure at
all"). A reader never has to guess what a count counts.

**It found real coordination hazards in this repository's own history.**
`conflicts` reports 1 scope intersection (`task-8` ∩ `task-9` over
`.agents/graph`, a directory prefix of `task-8`'s file scope), 1 undeclared
scope write (`task-5` wrote `.agents/reports/graph-memory-swarm-integration.md`
outside its declared scopes), and 4 files claimed by two lanes
(`test/gating.test.mjs`, `swarm-prompt.md`, and two more) out of 30 files with
more than one writer. Nothing else in the repository enumerates them. The
independent audit opened all eight cited lines and confirmed them verbatim —
and sharpened two of the three: the `task-5` write was declared in that task's
own text (a banner-only edit to a second file), so "undeclared" is technically
true and practically misleading; and the four two-lane claims are report-level
self-reports whose files the board's write scopes never name, so they are not
evidence that two lanes overlapped in time.

**It says which board it read.** The served tool answers with the live board
(16 tasks, all completed, 25 declared write scopes); the CLI answers from the
cached snapshot (10 tasks) and labels its source "board snapshot cache (not a
live board)". The two are never confused.

**It degrades honestly.** On an empty workspace the CLI returns
`degraded: true`, names both failed checks ("no workspace artefacts — nothing
to measure", "board unavailable"), and exits non-zero. No crash, no empty
answer dressed as a real one.

**It counts what it does not know.** The expansion answer publishes 68 ghost
task ids and 139 entries of ghost-task detail; the coverage answer reports
both the task-covered and the report-evidenced populations. The graph knows
the difference between "nothing there" and "I cannot see it".

### Where its value leaks

**L1 — The coverage headline counts history as debt.** `coveredByTask: 8`
against 158 blocks, so the answer reads "150 uncovered". But the same answer
also computes `uncoveredByTaskButEvidencedByReport: 57` and
`uncoveredByTaskAndReport: 93`, and the derive layer's own
`findings.coverage` says `covered: 65` (8 by task + 57 by report evidence).
The honest reading is 8 task-covered, 57 report-evidenced, 93 genuinely
uncovered. The headline uses the strictest of three available numbers. Every
one of the 150 "uncovered" blocks belongs to a campaign whose board tasks were
removed when the board was reset — the work was done and written up.

A second, unlabelled notion of "covered" sits inside the same answer: the
per-work-item `coveredByTaskIds` arrays for `swarm-plugin-consistency-audit.md`
and `swarm-plugin-consistency-fixes.md` are non-empty although neither set has
a live board task — those ids are covered by *historical* tasks, which the
headline's 8 does not count. The census itself is sound: an independent count
by a different rule reproduced 158 blocks in 17 sets exactly (143 from headings
and `id:` lines, 15 more from `dsh-capability-gap.md`'s plain id lines), with
16 of 17 files matching the tool's per-work-item counts.

**L2 — The dangling-pointer check cannot see the deletions.** The graph's
`danglingPointers` finding reports exactly one missing target,
`.agents/reports/campaign-2-audit.md` (named at
`.agents/requirements/campaign-2.md:125`). That is because the rule behind it
(R-SOURCE-POINTER) checks the existence of a `.agents/reports/*.md` target
only. Measured independently: 42 of 158 requirement blocks cite 11 paths that
no longer exist — `runtime-note.md` (16 blocks), `docs/host-adaptation.md`
(12), `docs/validation/README.md` (12), `docs/graph-capability/README.md` (9,
the file that survives under its new name `GRAPH-CAPABILITY.md`),
`docs/validation/graph-lab/fixture/README.md` (9), `tools/check-policy-sync.ps1`
(8), `docs/host-adaptation.json` (5), `tools/check-policy.mjs` (4),
`docs/validation/craft-lab/acceptance.md` (1),
`docs/validation/mixed-lab/acceptance.md` (1), `test/host-surface.test.mjs`
(1). Ten of those eleven files are gone, not moved. The graph stayed silent
through both deletions: it could have named the damage and did not.

**L3 — The open-work bucket reads reports, never decisions.** All 133
`discovered_work` nodes come from `.agents/reports/**`; the 17 decision records
contribute none. The marker that creates a node is a "follow-up"-shaped line
(`FOLLOWUP_RE`): 147 such lines across 70 of the 99 reports, but only 2 lines
across 2 of the 17 decisions and 3 lines across 3 of the 17 requirements. The
user's real open items live in the decisions and are phrased differently: "the
branch `004-graph-task-capability` stays unpushed until the user says
otherwise" (`.agents/decisions/2026-12-06-the-capability-is-establishing-the-task-graph.md:178`),
"the pinned defects remain the user's call on timing", "the host process needs
a restart". A regex that does not match those phrasings makes them prose.

The independent audit measured the consequence: across all five answers,
`/not pushed|unpushed/` returns 0 hits, `/deleted|removed|docs tree/` returns 0
hits, `/restart/` returns 0 hits and `/user('s)? (call|decision|decides)|timing/`
returns 0 hits. The graph does hold a node for the restart decision (rule
R-DECISION-NODE) — no answer payload surfaces decision nodes at all. And the
deleted proof bed shows up only as an orphan: `wi:graph-lab` with 10
requirements and 0 coverage, so a reader sees a requirement set whose
deliverable no longer exists and is never told it was deleted.

**L4 — Most of the "133 open items" are headings and prose.** The expansion
answer labels its own precision: `discoveryShape.counts: {discovery: 74,
heading: 56, bare-marker: 3}` and says plainly that heading and bare-marker
nodes "are boilerplate, not a work item" — 44% by its own signal, while the
headline still says 133. An independent sample of 12 of the 133 (every twelfth
node, classified by hand) found 2 real open items, 2 genuine follow-ups that
were since handled, and 8 headings or prose — about 70% noise. Even the tool's
"discovery" signal overstates: two of the sampled "discovery" nodes are not
live open items. The promotion half is inert altogether: `promoted: 0`,
`promotionsByToken: 0`, `promotionTokensRead: 0`, because no live board task
carries a `discovers:` token.

**L5 — Two answers are structurally empty on a board without dependency
edges.** The cached board has 0 `blocked_by` on all 10 tasks and the live
board has none either (16 tasks, all completed). `critical_path` therefore
falls back to the requirement files' 5 dependency edges and reports a
3-edge chain through four closed campaigns; `frontier` on the live board
reports 0 ready, 0 blocked, and an empty chain. The fallback is honest and
labelled, and still not actionable. The independent audit verified all five
fallback edge anchors and every target artefact they cite, and left one trap
worth naming: under `depends_on` semantics the deepest item is the *gate*, so
"gating item" does not mean "the first thing to do".

**L6 — The answers contradict their own provenance.** The loader says
`"board snapshot cache (not a live board)"`, but the per-result strings still
say "live board": `conflicts.scopeIntersections[0].source` =
`"live board write_scopes (see inputs.board.source)"` and `frontier.source` =
`"live board"`. The KD-03 wording was fixed in the loader, not in the answers
— so a reader who reads an answer's body instead of its envelope is told it
looked at a live board when it looked at a cache.

### What the independent audit said

An independent lane re-derived the same answers from the shipped artefacts
without touching the repository; its full report is
`.agents/reports/graph-utility-audit.md`. Its verdicts: coverage true with a
misleading headline, conflicts true but with two findings weaker than the
wording, critical_path true and correctly labelled, frontier true, expansion
true but weak, provenance 5 of 5 ids resolving to exactly the cited line, and
all four of the project's standing facts invisible in the answers. It agreed
with every number above, and it corrected two framings of mine: the `task-5`
write was declared in that task's own text, and the four two-lane claims are
report self-reports rather than concurrency evidence.

## The four fixes, cheapest first

1. **Coverage in three numbers.** The op already computes
   `uncoveredByTaskButEvidencedByReport` and the derive layer already
   computes `covered: 65`; surface `task-covered / report-evidenced /
   uncovered` instead of the strictest one alone, and label which of the two
   "covered" notions the per-work-item arrays use (live board task, or
   historical task). One field plus one label.
2. **Dangling pointers for every named path.** Widen R-SOURCE-POINTER from
   `.agents/reports/*` to any path named in a block's `source:` field. The
   evidence is already collected — an independent scan of the `source:` fields
   finds 92 distinct named paths, 30 of which no longer resolve — the check
   just does not fire on them. This is what would have caught the two
   deletions.
3. **Decisions in the answers, not only in the graph.** The graph already
   holds a node for every decision record; no answer surfaces one. Publish the
   standing decisions (and their open-decision lines: "stays unpushed", "the
   user's call on timing", "needs a restart", "blocked on") in the answers,
   and broaden the marker regex to the decision phrasing. The facts are in the
   corpus; they are one regex and one field away from being answers.
4. **The answers' own wording.** Two per-result strings still say "live board"
   where the board is a cache. Use the board's own label in the body as well
   as in the envelope. A string literal, not a rule.

## What it costs

- The four fixes are small: one op field, one rule scope, one scan root plus
  a marker pattern, two string literals. None changes the graph's shape.
- Until fix 2 lands, the graph must not be used as a deletion detector — it
  stayed silent while 42 requirement blocks pointed into files the two
  removals deleted.
- Until fix 3 lands, the graph cannot tell the user what is still open: the
  four facts that are actually open (the unpushed branch, the deleted bed, the
  host that needs a restart, the pinned defects) live in decision records that
  no answer reaches, and the "133 open items" figure counts report headings
  instead.

## Boundaries

- This is a measurement. No plugin code, no test, and no shipped document was
  changed by this round; only this record and its companion report were added.
- The four fixes above are proposals. Which of them to take, and when, is
  the user's call; the W1→W4 order recorded in
  `.agents/decisions/2026-12-06-the-capability-is-establishing-the-task-graph.md`
  governs the sequence.
- The branch `004-graph-task-capability` remains unpushed at the user's call,
  and the running host process still serves pre-removal code until it is
  restarted.
