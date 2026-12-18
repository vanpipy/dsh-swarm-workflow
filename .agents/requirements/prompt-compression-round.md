# R-33 — the shipped prompt says it once, and says it shorter

Status: CLOSED (2026-12-15) — the close section is at the end of this file

## The failure this answers

The bundle ships seven prompt documents. Together they are the prompt every session
reads: the coordinator gets the whole policy overlay plus the whole delegation briefing,
and a worker gets the overlay's first eleven sections plus three sections of the method
skill. The concatenation is the prompt, so a sentence that appears in two files appears
twice in every session.

R-27 fixed that for verbatim duplication: each rule has one home, the other files carry a
pointer, and the suite fails when a sentence is stated twice outside the two mirrors it
names. That fix held the arrangement still. It did not shorten anything.

Two things are now true that were not true then:

1. **The suite is red, and it is red on its own budget.** `test/prompt-dedup.test.mjs`
   holds the shipped prompt to a byte budget: the four files it tracks (the overlay, the
   briefing, the method skill, the developer's craft file) may not exceed 87 817 bytes
   together, and the briefing alone may not exceed 8 057. The briefing now measures 8 059
   and the four together 87 819. The failure is two bytes, and it is real: the prompt grew
   and the budget did not.
2. **The same evidence is stated many times.** The corpus measurements — 334 sessions,
   1 953 sufficiency declarations, 774 tool calls after the last file write, 43 % of 7 269
   read-tool calls, 14 tool calls after the last mutation — appear three times in the
   overlay and three times in the method skill, and the two files' copies of the
   measurement are byte-identical. The measurements are evidence for a rule, not the rule.
   A rule that says "a budget bounds deliberation" stands without them.

The plugin's prompt is the same lineage as the port's, and the port was compressed
successfully in an earlier round: its three tiers lost 14 KB with no rule lost. The
plugin's own surface has had no such round.

## R-33-1 — the evidence is stated once

**Requirement.** A corpus measurement appears once in the file that owns it. The place
that owns it is the place where the measurement supports the most rule; the other place
carries the rule without the arithmetic.

**Check.** The suite's own splitter, over the seven shipped files, counts every
measurement. Each measurement appears once in the overlay and once in the method skill at
most, and the two copies are the mirror the suite allows.

**Source.** The measurement in this round's report: `.agents/must-keep/fat-report.md`,
section "The corpus statistics, and where they appear".

## R-33-2 — the prompt says each thing once, in fewer words

**Requirement.** Where the same rule is stated twice in different words, the second
telling is cut and replaced by a pointer, or the two tellings are merged. Where a rule is
told once in a long sentence, the sentence keeps its rule and loses its padding.

**Check.** The suite's own splitter, over each file, reports every sentence of 55
characters or more that appears twice inside that file. There are none, before and after.
The byte budgets below are the check that the words went somewhere.

## R-33-3 — no rule is lost

**Requirement.** Every rule the suite's table owns keeps its home, its marker and its
pointers. Every literal a suite asserts keeps its bytes. Every heading keeps its text and
its order. The two mirrors keep at least one sentence in common, and the craft files keep
their shared core.

**Check.** `test/prompt-dedup.test.mjs` (the RULES table, the duplication check, the mirror
check) and the other 30 suites.

**Source.** The must-keep lists this round generated, one per file, under
`.agents/must-keep/`.

## R-33-4 — the budget is set by the measurement, and it bites

**Requirement.** After the round, the byte budgets hold the prompt at the size it
actually reached, and the total is held below the size the round started at. The budget
covers every shipped prompt file, not only the four the suite tracked.

**Check.** The suite's size checks: every shipped file inside its own budget, the four
tracked files inside their total, and the total below the pre-round total.

**Source.** The suite's own size checks; the pre-round totals in the report of this round.

## R-33-5 — the round is measured

**Requirement.** The before-and-after numbers come from one splitter on both sides, and
are written down: the size of every shipped file, the four-file total, the number of
sentences stated twice, and the number of corpus measurements.

**Check.** The probe in this round's report, run against the working tree and against
`git HEAD`.

## The design this round took

**One file per lane.** The seven files split into four lanes, because two of the craft
files are one file set (the shared core) and the mirror regions are not owned by any lane:
a lane may compress the prose around them, never the mirrored sentences themselves.

| lane | owns | target |
| --- | --- | --- |
| overlay | `prompt-overlay.md` | ≤ 31 000 B |
| brief | `swarm-prompt.md` | ≤ 7 400 B |
| skill | `skills/swarm-engineering/swarm-engineering.md` | ≤ 34 500 B |
| craft | `skills/swarm-engineering/{developer,reviewer,tester,shared}.md` | each ≤ its current size − 8 % |

**The mirror is frozen.** The eight sentences the overlay's §2.2 and the skill's §2.3
share word for word are listed in `.agents/must-keep/mirror-sentences.md`. No lane edits
them. They are the arrangement R-27 built, and a lane that rewrites one side alone breaks
it.

**The craft core is frozen the same way.** The nine sentences the craft files share are
listed in `.agents/must-keep/craft-shared.md`. A lane that drops one drops it from every
file that carries it.

**What a lane may cut.** Padding in a sentence that keeps the rule. A restatement of a
rule in the same file. A corpus measurement that its file already states once. A pointer
that names a rule another file owns, where the pointer is longer than the rule it replaces.

**What a lane may not cut.** A rule. A marker the suite's table owns. A literal a suite
asserts. A heading. The frozen mirror sentences and the frozen craft sentences.

**What the coordinator does.** Sets the budgets from the measurement, runs the whole suite,
and reports.

## The checks a lane may run

- `node test/prompt-dedup.test.mjs` — the RULES table, the duplication check and the
  mirror check. A failure that is only a size check is expected mid-round and is not a
  defect; any other failure is.
- `node test/gating.test.mjs` — the heading names and the section structure.
- `node test/method.test.mjs` — the method skill's own structure.
- The byte count of the file the lane owns.

## What this round does not cover

- The language craft files under `skills/swarm-engineering/languages/`. Their worked
  examples are bound byte for byte to `craft/craft-map.json`, and `test/craft-examples.test.mjs`
  reads them out of the map and compares them to the files. Prose around those examples is
  compressible, and that is a separate round.
- The plugin's code, its client, and the settings surface. The review-queue round has them.
- The port at `D:\project\lazible-jcode`. It is a separate repository with its own
  contract, and it was compressed in its own round.

## Close (2026-12-15)

- R-33-1 met: every corpus measurement appears once in the file that owns it.
  `334 sessions`, `774 tool calls`, `78 %` and `77 %` each appear once in the
  overlay and once in the method skill and nowhere else; the triplicated
  `43 % of 7 269`, `14 tool calls` and `1 953` are gone from the prose. The
  measurements that remain are the ones the suite's own registry names.
- R-33-2 met: no sentence of 55 characters or more is stated twice inside any
  of the seven files, before or after, and the words went somewhere: the seven
  files fell from 115 797 to 104 036 bytes, the four the suite tracked from
  87 873 to 78 454.
- R-33-3 met: no rule is lost. Every pinned literal is named in its must-keep
  list (20 / 4 / 17 / 7 / 1 / 0 / 3), the eight frozen mirror sentences are
  byte-identical between the overlay's §2.2 and the skill's §2.3, and the
  suite's registry resolves all 31 anchors by id and by text. The whole suite
  is green: 31 suites, 2 339 checks, exit 0, every compiler arm ran.
- R-33-4 met: the budgets are set by the measurement and they bite.
  `SIZE_BUDGET` now covers all seven shipped files, `TOTAL_BUDGET` is 78 454
  and `TOTAL_BEFORE` is 87 873, so the total is held below the size the round
  started at.
- R-33-5 met: the before-and-after numbers come from one splitter on both
  sides — `git cat-file -s HEAD:<path>` against the file's length, raw bytes,
  LF only — and are written down in the report: every file's size, the four
  files' total, the mirror state and the measurement counts.
- One defect the round found and fixed: the craft lane's rewording moved the
  five style-tool anchors in `shared.md` §3, and the tool resolved the wrong
  rule text. The anchors were renumbered in one pass across the three files
  that carry those ids (`tools/code-style/rules.mjs`,
  `tools/code-style/semantic.mjs`, `test/style-check.test.mjs` — 25
  insertions, 25 deletions, id rewrites only), and both style suites went
  green again. The rules themselves are unchanged; only their ordinals moved.
- Residual: the overlay carries one row from the in-flight review-queue round
  (the `swarm_review` row, 99 bytes), so the overlay's own compression is 4 625
  bytes less than its diff shows. The language craft files are not compressed —
  their worked examples are bound byte for byte to `craft/craft-map.json` — and
  that is the next round's subject. The tree is uncommitted, because it also
  carries that other round's work.

