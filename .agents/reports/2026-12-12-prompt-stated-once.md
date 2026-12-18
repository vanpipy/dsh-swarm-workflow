# The shipped prompt states each rule once (2026-12-12)

Round 27 · requirement of record: `.agents/requirements/prompt-stated-once.md` (R-27) ·
board task: `task-96` · work item: the shipped prompt content of `dsh-swarm-workflow`

## The question

The user asked (m22809, clarified m22811): the plugin ships prompt content that carries a
lot of duplicated content — specifically the rules the r26 round added — and it should be
compressed so that every rule is stated once.

The prompt is not one file. The coordinator's prompt is the whole policy overlay plus the
whole delegation briefing; a worker's prompt is the overlay's first eleven sections plus
the skill's method sections. So a rule stated in two files is stated twice in every
session, and the file that states it is not the only place it is read.

## What was measured

The probe (paragraphs, then sentences of 55 characters or more, over the seven shipped
prompt files) read the working tree and the same files at `git HEAD`, so both sides were
split by the same code:

| | before (`git HEAD`) | after |
| --- | --- | --- |
| `prompt-overlay.md` | 35 623 B | 33 948 B (−1 675) |
| `swarm-prompt.md` | 10 277 B | 8 142 B (−2 135) |
| `skills/swarm-engineering/swarm-engineering.md` | 41 023 B | 37 863 B (−3 160) |
| `skills/swarm-engineering/developer.md` | 8 201 B | 7 920 B (−281) |
| the four together | 95 124 B | 87 873 B (−7 251 B, −7.6 %) |
| duplicated sentences outside the two mirrors | 7 | 0 |
| redundant bytes in the duplicated sentences | 3 695 | 2 301 |

The seven sentences that were stated outside the mirrors before the round: the design
outside the window (overlay, briefing, skill), the waiting surfaces (overlay, briefing),
"the instrument reads the store and writes nothing into it" (overlay, briefing, skill),
the brief's field gate (briefing, skill), the target set frozen when it is written (briefing,
skill), the second read needing a reason (briefing, skill), and the unverifiable criterion
(briefing, skill).

Where each rule was stated, before and after:

| rule | before | after |
| --- | --- | --- |
| one front end per lane | overlay, briefing | briefing |
| the design outside the window | overlay, briefing, skill | briefing |
| the lane's liveness is measured | briefing, skill | briefing |
| the brief's field gate | overlay, briefing, skill | briefing |
| the verification tail | overlay, briefing, skill | overlay, skill (the mirror) |
| file ownership | overlay, skill | overlay |
| the coordinator's read budget | overlay | overlay |
| the end event | overlay, skill | overlay, skill (the mirror) |
| the coordination exemption | overlay, briefing | overlay |
| independent verification | overlay | overlay |
| never poll with sleeps | overlay | overlay |
| a failed read is not a read | skill | skill |
| the first obligation is a write | skill | skill |
| the escalation ladder | briefing | briefing |

## What changed

Each rule was given one home, and every other place that used to repeat it was cut down to
a pointer that names the home.

- **The overlay** (`prompt-overlay.md`) keeps the global policy and the coordinator's own
  bounds, and points at the briefing where a rule moved there: §12.2 now says *"One front
  end per lane, and the design outside the window: the delegation briefing carries both
  rules."*, §12.7 carries the waiting surfaces and points at the briefing for the verdict
  instrument, and §12.8 says *"The fixed escalation order is in the delegation briefing:
  list the lane, message it, stop it, record the loss."*
- **The briefing** (`swarm-prompt.md`) keeps the delegation mechanics: one front end per
  lane, the design outside the window, the lane's liveness, the escalation ladder, the
  brief's field gate. The three paragraphs that repeated the policy (the coordinator's own
  read phase, the coordination exemption, the coordinator's own tail) became pointers to
  the policy's §2.2.2–§2.2.5, and the reviewer bullet points at §12.4.
- **The method skill** (`skills/swarm-engineering/swarm-engineering.md`) keeps the worker-side
  rules in §2.3.4 (a failed read is not a read; the first obligation is a write); §11's
  bullets now point at the policy or the briefing, and §11.1's five-step ladder became a
  pointer to the briefing's ladder with the two rules that travel with it.
- **`developer.md`** lost its two duplicated bullets for one that points at §2.3.4.

## The two mirrors that stay, and why

1. **The policy and its method mirror.** The overlay's §2.2.1–§2.2.5 and the skill's
   §2.3.1–§2.3.5 state the same method on purpose, and they are numbered in parallel. The
   overlay is the policy the prompt states; the skill is the method a worker loads on
   demand. Cutting one would leave the other saying half a rule.
2. **The craft files' shared core.** `developer.md`, `reviewer.md`, `tester.md` and
   `shared.md` carry the same core because each is loaded on its own, for one role, without
   the others.

Both are named in the suite's source, so a reader can see which repetition is a decision.

## The gate

`test/prompt-dedup.test.mjs` (new) holds the arrangement: every rule in its table is
present in the file that owns it and in no other; every file that lost a rule carries the
pointer; no long sentence is stated twice except the two mirrors, which are checked to sit
inside the overlay's `### 2.2` region and the skill's `### 2.3` region; and the four files
stay inside the size budget the round reached (87 873 B together, against 95 124 B before).

The suite reads a copy of the bundle when `PROMPT_DEDUP_DIR` is set — that is how the fault
injection below proves the checks discriminate.

### The red proofs

| the injected fault | the check that went red |
| --- | --- |
| a rule restated in another file | "one front end per lane is stated nowhere else (overlay states it too)" |
| the pointer to a rule removed | "one front end per lane: overlay points at the rule (the pointer is gone)" |
| a rule deleted from its home | "one front end per lane is stated in the file that owns it (brief does not state it)" |
| a long sentence repeated elsewhere | "no sentence is stated twice outside the mirrors: … (overlay, developer state it)" |
| a prompt file grown past its budget | "swarm-prompt.md stays inside the size budget" |

The control — the same bundle with no fault — passes. The proofs live in
`C:\Users\leroy\AppData\Local\Temp\dedup-red.ps1` (a scratch script, not a deliverable).

One defect was found and fixed while writing them: the splitter joined a heading to the
paragraph under it, which hid the paragraph's own sentence from the comparison and made the
fourth proof silent. The splitter now drops a heading and keeps the text under it, so the
proof fires.

## The verification

- `node test\run.mjs` → **26 test suites, 2 153 checks executed, ALL SUITES PASSED**, exit 0.
  The new suite contributes 78 checks.
- `node test\prompt-dedup.test.mjs` alone → 78 checks, all passed.
- The fault injection above: five faults, five red proofs, one green control.
- The measurement probe: the before-and-after table above, produced by one splitter on both
  sides.

## The records

- Requirement of record: `.agents/requirements/prompt-stated-once.md` (R-27, CLOSED).
- This report: `.agents/reports/2026-12-12-prompt-stated-once.md`.
- The round's row: `.agents/ledger.md`.
- The board task: `task-96` — "R-27: the shipped prompt states each rule once".

## What was not covered

- A rule stated twice in *different words* is not something the check can see. The suite
  proves verbatim non-duplication, one owner per rule, and a pointer everywhere else; a
  paraphrase is still readable by a person.
- The craft files' shared core is duplicated on purpose and stays that way.
- The round changed prompt text only: no module, no runtime path and no tool behaviour
  changed, so the other suites are unaffected by anything but the text they assert.
