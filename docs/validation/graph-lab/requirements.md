# graph-lab — requirements

Work item: `graph-lab`
Test project: the real five-round swarm lab at `D:\project\swarm-lab`, frozen into
`docs/validation/graph-lab/fixture/`.
Subject under test: the `swarm_graph` capability (`tools/task-graph/`) added on branch
`004-graph-task-capability`.

The independent review of the capability (`.swarm/reports/graph-task-capability-reviewer.md`)
left five material findings — F1 the denominator is not reproducible, F2 the answer claims a
live board while it read a snapshot, F3 the assertions cannot fail, F4 `cycleDetected` is
hard-coded, F5 the shipped suite fails in a checkout with no `.swarm/`. This requirement set
is the answer to "how do we test this?", and the bed it describes is the instrument that
will decide whether those findings are closed.

The durable copy of this set is `.swarm/requirements/graph-lab.md`; where the two disagree,
the durable copy wins and the disagreement is reported.

The design that implements this set is `docs/validation/graph-lab/test-plan.md`.

---

## R-01 — The bed runs against a frozen, hash-pinned copy of a real corpus

    requirement: The bed is a frozen copy of the real `D:\project\swarm-lab` corpus, and
                 every frozen file is pinned by its sha256 in a manifest, so the expected
                 values of the lab stay reproducible after the lab directory is gone.
    check: the manifest lists every frozen file with its sha256; a re-hash of the frozen
           copy matches the manifest for every file; the manifest records the source
           directory, the source commit and the freeze date; the frozen copy answers
           identically to the live corpus for all five ops.
    source: docs/validation/README.md — the other beds were local repos that were deleted,
            so a lab whose fixture is gone can never be re-run, and cannot be a check

## R-02 — Every check asserts an exact value, never a substring of a blob

    requirement: Every check in the graph-lab suite asserts an exact value — an id, a
                 count, a path, a node id, an ordered list — and not the presence of a
                 substring inside a serialised answer.
    check: the suite source contains no assertion of the shape
           `answerText.includes(<string>)` over a JSON answer; every assertion compares a
           value with `===` or `deepStrictEqual` against an expected value.
    source: reviewer finding F3 — the shipped suite asserts `coverageText.includes('F1')`
            and `typeof coverage.denominator.requirementBlocks === 'number'`, which both
            pass on an empty answer

## R-03 — Every value-exact check has a named failure proof

    requirement: Every value-exact check in the graph-lab suite has a named failure proof:
                 a mutation of the fixture that turns that check red.
    check: the mutation matrix in the test plan lists every check id with its mutation id;
           the mutation runner executes the matrix and each mutation turns the named checks
           red; a check with no mutation fails the matrix.
    source: .swarm/designs/swarm-graph-tool-contract.md §4 line 190 — "Every check needs a
            failure proof: a mutation that makes it fail, recorded in the lane report"

## R-04 — The five ops are exercised against three board states

    requirement: The bed exercises the five ops against three board states — no board at
                 all, a board that is present but empty, and a populated board with covered
                 requirements, a `blocked_by` chain and declared write scopes — so the
                 degraded path, the quiet path and the loaded path are all observed. The
                 quiet path is asserted with the value the contract gives it: a board that
                 is present but empty is not a degradation.
    check: the suite runs the five ops on each of the three fixture variants; the coverage,
           frontier, critical-path and conflicts answers differ between the variants in the
           way the fixture prescribes; the degradation reason names the board when there is
           no board; the empty-board variant is asserted to be un-degraded, and the
           plugin's current answer for it is registered as the known defect KD-01 with its
           cause rather than absorbed into the expectation.
    source: .swarm/designs/swarm-graph-tool-contract.md §3.3 — the degradation table

## R-05 — The corpus expectations are independently derived, and disagreements are recorded

    requirement: The expected values of the frozen corpus are derived by an independent
                 count over the raw artefacts, not by reading the plugin's own output; any
                 disagreement between the independent count and the plugin's answer is
                 recorded as a finding rather than absorbed into the expectation.
    check: the oracle document names the count of requirement blocks, requirement sets, lane
           reports and work items it derived by hand, with file:line evidence; it records,
           for each number, whether the plugin agrees; where they differ, the difference is
           written down as a finding.
    source: reviewer finding F1 — the denominator 138 is reproducible only under the tool's
            own unpublished block-parsing rule

## R-06 — The board provenance of every answer is asserted

    requirement: The bed asserts which board each answer was computed against — the
                 snapshot file or the live board — and asserts that the answer says so.
    check: no answer of the bed claims a live board while it was computed from a snapshot
           file; the populated-board variant is read from a board file on disk, and the
           answer is asserted to name that file; the plugin's current answer, which names
           no file and says "live board", is registered as the known defect KD-03 with its
           cause rather than absorbed into the expectation.
    source: reviewer finding F2 — build.mjs:30-33 reads .swarm/graph/board-snapshot.json
            while the evidence line says "live board write_scopes"

## R-07 — Cycle detection is asserted against a synthetic cyclic fixture

    requirement: The bed contains a synthetic fixture whose dependency edges form a cycle,
                 and asserts the target behaviour for it: `cycleDetected` is true and the
                 answer names the cycle instead of silently truncating it.
    check: the cyclic fixture is present and is asserted; the current behaviour of the
           plugin against that fixture is recorded as a pass or an open defect; a check
           that cannot fail is not counted as a pass.
    source: reviewer finding F4 — cycleDetected is a hard-coded constant and the documented
            cycle rejection is not implemented

## R-08 — The shipped suite is hermetic: it passes in a checkout with no `.swarm/`

    requirement: The shipped suite passes in a fresh checkout that carries no `.swarm/`
                 directory, and the suite header states exactly that, so the statement in
                 the header is true rather than aspirational.
    check: the suite is run in a checkout without a `.swarm/` directory and exits 0; the
           header of the suite says the suite reads no repository corpus; the check that
           resolves the workspace no longer depends on a repository `.swarm/`.
    source: reviewer finding F5 — the shipped suite fails in a fresh checkout while its
            header claims the opposite

## R-09 — The bed is deterministic and writes nothing

    requirement: The bed produces the same answer twice in a row, and it writes nothing
                 into the frozen fixture, the repository or the board. The no-write
                 property is asserted against the BED'S OWN WRITES — a concurrent writer
                 into the repository's `.swarm/` is another writer's business and must not
                 fail the run.
    check: two consecutive runs produce byte-identical output; the frozen fixture's hashes
           are unchanged after a run; the bed performs no write outside its own temporary
           root, measured by a write ledger over the filesystem API; and a write performed
           outside that root turns the check red (M-14).
    source: .swarm/designs/swarm-graph-tool-contract.md §3.4 — "never write to the board
            or to anything under .swarm/"

## R-10 — The lab record states its boundaries

    requirement: The lab record states, in the words of the record, what the bed did not
                 verify: the live-board path, the host with the agent-teams service, the
                 plugin's own corpus in a checkout that has one, and the corpus shapes the
                 real lab does not have.
    check: the record's boundary section names each of them, and the bed's own output
           marks the live-board path as not exercised.
    source: docs/validation/craft-lab/acceptance.md — "The comparison is between two
            briefs, not two environments" — and docs/validation/mixed-lab/acceptance.md,
            the repo's own convention of stating the boundary

## R-11 — The conventions of a real swarm are exercised by their own corpus

    requirement: The bed contains a second corpus that exercises the conventions the frozen
                 corpus cannot reach — a requirement block that carries its own written id, a
                 board whose tasks carry dependency edges and covers: mentions, and a
                 discovery that is promoted rather than left unpromoted — and asserts each of
                 them with an exact value, in the same value-exact style as every other check.
    check: the conventions corpus is present and is asserted: the written ids are counted and
           the derived ids are not, the covers edges and the dependency edges are counted with
           their exact values, and the promotion is asserted as promoted *and* linked to the
           task that promoted it; each of the three checks has a mutation that turns it red.
    source: the contract's rules about written ids, covers edges and promotion
            (.swarm/designs/swarm-graph-tool-contract.md) — and the frozen corpus itself,
            which cannot demonstrate them: its blocks carry no written id, its board carries
            no dependency edges, and none of its discoveries is promoted

## The re-baseline of 2026-12-06 — the baseline moved after the fix, never before

Four of the defects this requirement set registered — **KD-01** (B-01), **KD-02** (B-05),
**KD-04** (B-02) and **KD-05** (S-01…S-04) — were fixed on 2026-12-06 and left the defect
register on the same day, **after** the fix. The order is enforced, not asserted: a
registered defect that turns green while it is still registered makes the bed exit 2
("a registered known defect turned green: … update the registry"), so the registry was moved
only once the fix was in the tree.

| id | checks | the rule that was wrong | the fix that landed (file + symbol) | fix landed | re-baselined |
|---|---|---|---|---|---|
| KD-01 | B-01 | board availability was decided by the task count (`tools/task-graph/ops.mjs`, `boardPresent = boardTasks.length > 0`) | `tools/task-graph/ops.mjs` — `boardPresent` now means `board !== null` | 2026-12-06 | 2026-12-06 (after the fix) |
| KD-02 | B-05 | the longest chain dropped its leaf (`tools/task-graph/derive.mjs`, `path:[k,...sub.path]`, with a memo that was not stack-aware) | `tools/task-graph/derive.mjs` — the chain walk and its stack-aware memo | 2026-12-06 | 2026-12-06 (after the fix) |
| KD-04 | B-02 | an absent board and an empty board were indistinguishable (`tools/task-graph/derive.mjs` and the envelope builder in `tools/task-graph/ops.mjs`) | `tools/task-graph/derive.mjs` + the envelope builder in `tools/task-graph/ops.mjs` — `inputs.board` is `null` when no board was supplied | 2026-12-06 | 2026-12-06 (after the fix) |
| KD-05 | S-01…S-04 | `cycleDetected` and the note were literals, the chain walk truncated the back-edge, and the downstream walk had no visited set (`tools/task-graph/ops.mjs`, `tools/task-graph/derive.mjs`) | `tools/task-graph/ops.mjs` — `cycleDetected`, the note, the downstream walk's visited set; `tools/task-graph/derive.mjs` — the chain walk | 2026-12-06 | 2026-12-06 (after the fix) |

The three defects that stay registered stay red: **KD-03** (B-07), **KD-06** (H-04, H-05) and
the one matrix-level entry that stays open, **KD-07** (M-04 → G-13). The same record is in the
bed's own registry (`REBASELINED_DEFECTS` in `docs/validation/graph-lab/tools/checks.mjs`), in the
test plan §9.1 and in `acceptance.md` §4.1.

Two matrix-level defects were **retired** on 2026-12-06; their entries stay in the bed's own
registry (`MATRIX_DEFECTS_RETIRED` in `docs/validation/graph-lab/tools/mutations.mjs`), so the
retirement is visible in every run:

| id | pair | the cause registered then | how it was repaired |
|---|---|---|---|
| KD-09 | M-07 → G-05 | **that cause was false**: `id:` IS part of the requirement format and the reader honours it — the conventions corpus's F-01 reads four written `id:` lines, and the frozen corpus's 14 ids live in their headings, which the reader counts as written ids too. What was true is narrower: M-07's added `id:` line repeated the id the block already carried from its heading, so no id value changed and `writtenIds`/`derivedIds` stayed 14/0 — a no-op for the observation, not a parser gap | M-07 was re-targeted: it now strips the id token from one block heading, so that block falls back to a derived positional id — `writtenIds` 14 → 13, `derivedIds` 0 → 1. The pair discriminates |
| KD-10 | M-11 → S-01, S-04 | the plugin hard-coded `cycleDetected = false` and the note (`tools/task-graph/ops.mjs:622-623`), so breaking the cycle moved neither observation | the answers lane computed the cycle from the edge set; M-11 breaks both `source:` pointers of the cyclic fixture, so both observations move |
