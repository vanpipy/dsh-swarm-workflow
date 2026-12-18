# R-27 — the shipped prompt states each rule once

Status: CLOSED (2026-12-12) — the close section is at the end of this file

## The failure this answers

The bundle ships three prompt documents and a method skill, and all of them were read
together: the coordinator's prompt is the whole policy overlay plus the whole delegation
briefing, and a worker's prompt is the overlay's first eleven sections plus the skill's
method sections. That means a rule stated in two of those files is stated twice in every
session, and a rule stated in all four is stated four times — the prompt the model reads is
the concatenation, not the file.

The round that shipped the lane-activity instrument (r26) added six rules to that prompt.
Each of them landed in three files, because each file was where the rule seemed to belong:

- **one front end per lane** — in the overlay's §12.2, in the briefing, and twice in the
  skill's §11;
- **the design outside the window** — in the overlay's §12.2, in the briefing, and in the
  skill's §11, with the worker's reading of it in `developer.md` §2;
- **measure the lane's liveness** — in the overlay's §12.7, in the briefing, and in the
  skill's §11.

The rules that were already there were not better off: the coordinator's own read phase,
its end event, its verification tail and its coordination exemption each stood in two
files, and the escalation ladder stood in three. Measured over the seven shipped prompt
files with the round's own splitter (paragraphs, sentences of 55 characters or more):

| | before (git HEAD) | after |
| --- | --- | --- |
| `prompt-overlay.md` | 35 623 B | 33 948 B |
| `swarm-prompt.md` | 10 277 B | 8 142 B |
| `skills/swarm-engineering/swarm-engineering.md` | 41 023 B | 37 863 B |
| `skills/swarm-engineering/developer.md` | 8 201 B | 7 920 B |
| the four together | 95 124 B | 87 873 B (−7 251 B, −7.6 %) |
| duplicated sentences outside the two mirrors | 7 | 0 |
| redundant bytes in the duplicated sentences | 3 695 | 2 301 |

## R-27-1 — every rule has one home

**Requirement.** Each rule the bundle states must be stated in one file, and the files that
lost it must carry a pointer to the file that owns it.

**Homes.** The allocation is by audience, not by file:

| rule | home | the others carry |
| --- | --- | --- |
| the global policy, the coordinator's own read budget, the end event, the verification tail, the coordination exemption, independent verification, never poll with sleeps, file ownership | `prompt-overlay.md` | a pointer |
| one front end per lane, the design outside the window, the lane's liveness, the escalation ladder, the brief's field gate | `swarm-prompt.md` | a pointer |
| a failed read is not a read; the first obligation is a write | `skills/swarm-engineering/swarm-engineering.md` §2.3.4 | a pointer |
| the craft of the edit | `skills/swarm-engineering/developer.md` §2 | a pointer to §2.3.4 |

**Check.** `test/prompt-dedup.test.mjs` reads the shipped files and asserts, for each rule
in its table, that the rule's marker is present in the file that owns it and in no other
file, and that every file that lost it carries the pointer that names the home.

**Source.** The user's request (m22809, clarified m22811): compress the shipped prompt
content, which carries a lot of duplicated content, and keep every rule stated exactly once.

## R-27-2 — no sentence of the shipped prompt is stated twice

**Requirement.** No long sentence of the shipped prompt may appear in two files, except the
two mirrors the source names.

**The two mirrors, and why they stay.**

1. **The policy and its method mirror.** The overlay's §2.2.1–§2.2.5 and the skill's
   §2.3.1–§2.3.5 state the same method: the same thresholds, the same budget, the same end
   event. The overlay is the policy the prompt states; the skill is the method a worker
   loads on demand. They are numbered in parallel on purpose, and the skill's sections are
   what a worker reads when the coordinator does not compose them. Cutting one would make
   the other say half a rule.
2. **The craft files' shared core.** `developer.md`, `reviewer.md`, `tester.md` and
   `shared.md` carry the same core because each of them is loaded on its own, for one
   role, without the others: a file that has to stand alone cannot point at a sibling.

**Check.** The same suite splits every shipped prompt file into sentences of 55 characters
or more and asserts that no sentence appears twice inside one file, and that across files
only the two mirrors appear: the overlay/skill pair, which must sit inside the overlay's
`### 2.2` region and the skill's `### 2.3` region, and pairs wholly inside the craft set.

**Source.** The measurement in the round's report (the probe over the seven shipped files).

## R-27-3 — the arrangement is held still

**Requirement.** The arrangement must be checkable, and the check must be able to fail.

**Check.** `test/prompt-dedup.test.mjs` is registered in `test/run.mjs` (26 suites) and the
whole suite is green. The checks were proved red by fault injection through
`PROMPT_DEDUP_DIR`, which points the suite at a copy of the bundle:

| the injected fault | the check that went red |
| --- | --- |
| a rule restated in another file | "one front end per lane is stated nowhere else (overlay states it too)" |
| the pointer to a rule removed | "one front end per lane: overlay points at the rule (the pointer is gone)" |
| a rule deleted from its home | "one front end per lane is stated in the file that owns it (brief does not state it)" |
| a long sentence repeated elsewhere | "no sentence is stated twice outside the mirrors: … (overlay, developer state it)" |
| a prompt file grown past its budget | "swarm-prompt.md stays inside the size budget" |

The control copy — the same bundle with no fault — passes.

**Source.** The fault-injection run recorded in the round's report.

## R-27-4 — the measurement is recorded

**Requirement.** The before-and-after numbers must be measured with one splitter on both
sides, and written down.

**Check.** The probe reads the round's working tree and the same files at `git HEAD`, splits
both with the suite's own splitter, and reports the duplicated sentences and the bytes.
The numbers are in the table above and in the round's report.

**What it does not prove.** That no rule is *paraphrased* twice. The suite proves that no
rule is stated twice verbatim, that the rule behind every paraphrase has one owner, and
that every file that lost a rule points at the owner. A paraphrase that says the same thing
in other words is still readable by a person and still worth removing; it is not something
this check can see.

## Close (2026-12-12)

- R-27-1 met: all fourteen rules in the suite's table are stated in one file and pointed at
  from the others; the measured "where each rule is stated" table in the report shows the
  before and the after for each.
- R-27-2 met: 7 duplicated sentences outside the mirrors before, 0 after; the two mirrors
  remain, named in the source and checked to sit in their own regions.
- R-27-3 met: the suite is registered and green (26 suites, 2 153 checks), and each of the
  five injected faults produced the red proof that names it.
- R-27-4 met: the numbers in the table above come from one probe, run on both sides.
- Residual: the craft files' shared core is duplicated on purpose and stays that way; a
  future reader may still find a paraphrase the check cannot see.
