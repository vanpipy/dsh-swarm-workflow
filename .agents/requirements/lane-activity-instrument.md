# R-26 — the coordinator measures a lane instead of guessing, and a lane's design survives its window

Status: CLOSED (2026-12-12) — the close section is at the end of this file

## The failure this answers

Round r25 delegated task-92 ("the import statement's own name") to one lane that had to
change three front ends: `tools/lsp/python-semantics/python-semantics.py`,
`tools/lsp/go-semantics/go-semantics.go` and `tools/lsp/java-semantics/JavaSemantics.java`.
The lane wrote the Python half and then spent 56 minutes (17:38 → 18:54) producing no file
write, no test run and no message, while it re-read `go-semantics.go` 23 times and ran 8
compactions. The transcript (`~/.dsh/sessions/--D-project-dsh-plugins-dsh-swarm-workflow--/
1799d83d-ed97-4451-af2f-a6eb1f00cddf/session.v4.jsonl.zstd`) shows the mechanism: after each
compaction the lane lost the design it had already worked out, re-read the whole front end
(≈2 000 lines) to recover it, and the recovered design did not fit the window either, so the
next compaction dropped it again. The lane answered one request for a partial result with a
restatement instead of a change; it was stopped with `interrupt_agent`, and the Go and Java
halves were finished by the coordinator.

Two things were missing.

1. The coordinator had no instrument. It judged the lane by "no file was written", which is
   exactly the signal a lane in a compaction loop keeps giving: it writes nothing because
   every write it attempts comes after a re-read that fills its window again.
2. The lane's brief said nothing about keeping the design outside the window, so the design
   lived in the lane's head and was destroyed by the mechanism meant to save it.

## R-26-1 — the shipped tool measures a lane's activity

**Requirement.** The coordinator must be able to measure a lane's activity from the host's own
session record instead of guessing. The shipped tool `tools/lane/activity.mjs` reads a lane's
session transcript and reports:

- **identity** — the session id, the label (the description the lane was spawned with), the
  cwd, the parent session, the start time, the age, the last activity;
- **shape** — the number of turns, of steps, of tool calls, and the tool calls by name;
- **reads** — every file path the lane read, and how many times it read each;
- **changes** — every file the lane wrote or edited, and the turn each happened in;
- **compactions** — how many, and where in the run they fell;
- **distance from a change** — how many steps have passed since the lane's last edit;
- **the per-turn timeline** — for each turn: the tool calls, the distinct paths read, the
  edits, the compactions, and the seconds the turn took;
- **a verdict with its evidence** — `thrashing` (the lane consumed its window without
  producing a change), `working` (it changed something), `reading` (it has read and not yet
  changed anything) or `idle` (its last activity is old).

The tool finds a lane by its session id, by a label substring, or as a child of a parent
session; it names the lanes it found and the ones it did not find; it refuses cleanly when the
runtime cannot decode the store, and it never prints a lane it did not read.

**Check.** `node test/lane-activity.test.mjs` passes and names `tools/lane/activity.mjs`; the
suite covers the thrashing verdict, the working verdict, the idle verdict, the reads-per-path
count, the steps-since-last-edit count, the label lookup, the parent lookup, the
not-found refusal and the zstd refusal; every new check is proved red by mutating its
expectation, and the round report records each mutation and the check it turned red. Run over
Lane B's real transcript, the tool reports the verdict `idle` — the lane's session ended and the
transcript has been silent for an hour — and names the last turn's verdict beside it:
**`thrashing`**, with the evidence that the turn read `tools/lsp/go-semantics/go-semantics.go`
23 times, compacted 8 times and made no edit. Over the whole session the path read most often is
`tools/lsp/python-semantics/python-semantics.py` (45 reads) and the Go front end is second (31);
the Go front end is the hottest path of the thrashing turn itself.

> **Correction (2026-12-12, after the measurement).** This check was written before the tool
> existed, and it asked for `thrashing` over Lane B's transcript. The transcript's lane had
> *ended*, so the honest verdict for the lane is `idle` — and `idle` naming the last turn's
> `thrashing` verdict is the fact the coordinator needs. The tool was not changed to satisfy the
> earlier wording; the wording was corrected to the measured behaviour, and the reason is in the
> round report.

## R-26-2 — the delegation briefing states the measured liveness rule

**Requirement.** `swarm-prompt.md` must tell the coordinator how a lane's liveness is judged
and what a brief carries to keep a lane's design out of its window. The briefing states:

- **the liveness signal is measured** — a lane's status is not evidence of work; the
  coordinator reads the lane's turns, its reads per path, its edits, its compactions and its
  steps since the last edit, and a lane that re-reads one path while nothing changes is
  thrashing, not working;
- **one front end per lane** — a lane owns one front end, one language, one module; a change
  that spans two of them is two lanes, because the working set of a lane that holds three
  front ends in its head is what a compaction cannot restore;
- **the design lives in the workspace, not in the lane's head** — a lane that will be
  compacted writes its design down in a file under the workspace before it reads on, and
  after a compaction it reads that file instead of the source it has already read;
- **a failed read is a reported block** — a lane that cannot read a file says so and stops;
  it does not read it again.

**Check.** `swarm-prompt.md` carries all four rules, each in a sentence a check can look for;
`node test/run.mjs` is green with the new suite registered and its count in step with the
README.

## R-26-3 — the worker's own method keeps the design out of the window

**Requirement.** The worker-side method (`skills/swarm-engineering/`) carries the same rule
from the worker's side: the design goes into a workspace note before the window is full, the
note is what the lane reads after a compaction, a failed read is reported rather than
repeated, and the lane's first obligation is a change.

**Check.** The worker method states the design-note rule, the failed-read rule and the
first-obligation rule; the skill-stamp and method suites stay green.

## R-26-4 — the measurement is recorded, not assumed

**Requirement.** The round records what moved: the module-coverage baseline carries the new
module with the round's line span and the reason, the round report carries the stall analysis
with the transcript's own numbers, the ledger row carries the round, and the work is
committed.

**Check.** `test/fixtures/health-baseline.json` carries `tools/lane/activity.mjs` with the
round's numbers, an `updatedBy`/`updatedAt` record and the previous record; the round report
carries the analysis; the ledger carries the row; the tree is committed.

## Close (2026-12-12)

- **R-26-1 — met.** `tools/lane/activity.mjs` (690 lines) ships with the plugin: identity, shape,
  reads per path, the edited files with their turn, the compactions, the distance from the last
  edit, the per-turn timeline, and a verdict with its evidence (`working`, `reading`, `thrashing`,
  `idle`), found by session id, by label substring or by parent session. The store is read and
  never written; a lane that is not there and a transcript that cannot be decoded are refused by
  name. `test/lane-activity.test.mjs`: 30 checks, all passed, each proved red by a mutated
  expectation (4 injections, 3 + 1 + 2 + 1 checks turned red). Over Lane B's real transcript the
  tool reports `idle` with the last turn named `thrashing`.
- **R-26-2 — met.** `swarm-prompt.md` carries the measured-liveness rule, the one-front-end-per-lane
  rule and the design-outside-the-window rule; `prompt-overlay.md` §12.2 and §12.7 carry the same
  rules in the shipped policy.
- **R-26-3 — met.** `skills/swarm-engineering/swarm-engineering.md` §2.3.4 and
  `skills/swarm-engineering/developer.md` §2 carry the failed-read rule, the first-obligation rule
  and the workspace-note rule; §11's outdated claim that no surface reports a lane's recent tool
  calls was corrected, because one does now.
- **R-26-4 — met.** The baseline carries the new module (690 lines; longest function `profileOf`,
  214 lines at line 260) and moves the shipped set from 14 modules and 10 178 lines to 15 modules
  and 10 868 lines; the round report is `.agents/reports/2026-12-12-lane-activity-and-the-stall.md`;
  the ledger carries the round's row; the tree is committed.

Whole-suite result: **25 test suites, 2075 checks executed — ALL SUITES PASSED**, exit 0.

Two corrections were made while closing the round and are recorded in the round report: the
distance from the last edit was undercounted (the step numbers are per turn; the count is now the
record order, 42 steps and 89 tool calls for Lane B, not 9), and this file's R-26-1 check asked for
a verdict the ended transcript cannot give (see the correction note above).
