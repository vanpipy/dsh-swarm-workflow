# G12 — The instrument is removed, and the gate stands alone

The requirement set of record for round G12 (ledger row `global-design r17`). The round is opened by the user's
instruction (m11847: *"remove health.mjs"*). There is no round design: a removal has no design freedom, and the
decision record `.agents/decisions/2026-12-09-the-instrument-is-removed.md` carries what the design would have
carried. G10's and G11's records are not deleted — they are amended in place with the date, so the history stays
true.

## G12-1 The instrument is gone, and nothing runs it

requirement: `tools/health.mjs` does not exist in the repository, `package.json` has no script that runs it, the
README does not mention it, and no other tool in the tree shells out to it.

check: `git ls-files tools/` lists no `tools/health.mjs`; `package.json` has no `health` script; `grep -rn
"health\.mjs\|npm run health"` over the repository returns no hit outside the dated amendments in the `.agents`
records; the corpus series no longer runs an instrument (`runInstrument` is gone from
`.agents/tools/corpus-series.mjs`).

**source:** the user's instruction (m11847, 2026-12-09): *"remove health.mjs"*.

## G12-2 The gate stands alone, and it still measures the tree

requirement: The module-coverage gate keeps its three clauses — every shipped module is named by a test, no module
exceeds its recorded line span, no module's longest function exceeds its recorded span — measures the tree itself,
and imports nothing under `tools/`.

check: `node test/module-coverage.test.mjs` prints "SUITE CHECKS: 13 / ALL CHECKS PASSED"; the gate's header names
the method of every number it prints; the gate's source imports no path under `tools/`; the fixture it reads carries
no `instrument` field.

**source:** G10-4 and G10-2, as amended by this round; the decision record of record
`.agents/decisions/2026-12-09-the-instrument-is-removed.md`.

## G12-3 The baseline keeps its numbers and names the method that now produces them

requirement: The baseline fixture records the shipped set as it is after the removal, and its `method.source` names
where those numbers come from now.

check: the fixture's `method.source` names `test/module-coverage.test.mjs`'s own header; the fixture holds no
`instrument` field; the fixture's `previous` block is the G11 record (11 modules, 7 629 lines); the gate exits 0
against the fixture.

**source:** G10-2 (every number the instrument prints states its method), transferred to the gate by this round.

## G12-4 The records tell the truth about what was removed

requirement: Every record that names the instrument is amended with the date or marked as history; none of them
claims the instrument still exists; and the records name what is no longer measured.

check: `grep -rn "health\.mjs" .agents/` returns hits only in dated amendments and dated history statements, in the
history rows and reports of the earlier rounds, or in the G12 decision record and round report; no shipped runtime
file names it; the G11 requirement's instrument cross-check is withdrawn and the clause that stands is the series'
own re-measurement; the design of record's status block names the instrument's removal and what goes with it.

**source:** G10-9 (the records tell the truth about what was not taken), applied to this round.
