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
