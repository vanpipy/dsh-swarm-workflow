# Decision — the craft inventory: what counts as a stale claim, and how it is held

Date: 2026-11-24
Coordinator: lead
Requirement: R3 (`fix-cold-boot-and-doc-drift.md`)

## The question

The doc lane finished R2 and R3 and escalated one item: R3's check as first
drafted could not come back clean.

R3 says two things that pull against each other:

- the dated tester report (`test/method-report.md`) "keeps its record — it
  describes the five-file layout as of its own round — and gains a banner that
  says what superseded it, rather than being rewritten into a document it never
  was";
- the check reads "a search over the bundle finds no statement that five craft
  files or six skills ship, except inside the superseded banner".

The body of that report states the old inventory in the present tense, in
several places: "Five craft files ship under `skills/swarm-engineering/`"
(:47), "holds six skills" (:58), "The note names the five files" (:64), "the
five tokens" (:563, :717). None of those is inside the banner. So the check
can only pass if the body is rewritten — which R3 forbids, and which would
turn a dated report into a document it never was.

## The options

1. Rewrite the report body into the current inventory. Rejected: it destroys
   the record R3 wants kept, and a dated report that describes a layout the
   bundle never had is worse than one that describes the layout it had.
2. Delete the report. Rejected: same reason, plus it removes evidence.
3. Keep the body, and hold the report to a banner that says what superseded
   it, and make the check mechanical. Chosen.

## The decision

The dated report's body stays exactly as its round wrote it. The banner is
what marks it as a record, and the check now says so:

- `test/method.test.mjs` scans the live files — the README, the runtime note,
  the method suite's own header, the nine craft files — for a count from an
  older layout, and asserts the README states the current count. The dated
  report is not in that scan; instead the suite asserts that its banner names
  the current inventory.
- `test/render-prompt.test.mjs` asserts that the craft bullet in the
  Coordinator's view and in the worker's view names every craft skill and
  every craft file.

The second check matters because the note lists the nine craft files further
up, in a section that reaches every view. A check over the whole file or the
whole view passes even when the bullet a lane acts on names five — which is
exactly the drift R3 found: `runtime-note.md:214` and `:228` named five craft
skills and pointed every language lane at `swarm-craft-python`.

## Why this is not a weakened check

The drafts and the reality disagree in two places, and both were closed with a
check that can fail:

- the pre-fix README ("each of the five still carries the sections") is
  caught by the positive count check;
- the pre-fix runtime note (five skills, five tokens in the bullet) is caught
  by the four craft-bullet checks.

Both were run against the pre-fix files and both failed there; both pass on the
fixed files. The stale phrase list is assembled word by word, because the
method suite scans itself.

## What this cost

One more suite file changed (`test/render-prompt.test.mjs`) and one more
section in `test/method.test.mjs`. Neither file was in the doc lane's write
scope, and the doc lane had already reported; the lead took both after
reviewing the doc lane's diff, in sequence.
