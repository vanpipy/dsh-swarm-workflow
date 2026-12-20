# Reviewer queue cognition — round report (developer lane)

Repository: `D:\project\dsh-plugins\dsh-swarm-workflow`. Branch `feature/reviewer-queue-cognition`.
Base `a54d932`; the requirement commit this round builds on is `49c6959`. The candidate is the
single commit that carries this report; its parent is `49c6959`. Board row: task-77 (the
Coordinator closes it).

## What this round did

The Reviewer preset now holds the review queue. `skills/roles/reviewer.md` gained one section,
"## Record the review in the queue", that tells a Reviewer what the queue is, which four
operations it has and when each is used, what an item carries and which fields the Reviewer
supplies, the four claim verdicts and how they relate to the report's own verdicts, the three
severities the queue accepts (and that an out-of-scope criterion is a claim verdict, never a
finding severity), the five states and which of them the Reviewer may pass, the one file it may
write, and how it reads its own board row. `role-policy.js` grants the Reviewer preset
`swarm_review`, `swarm_graph` and `swarm_task`, denies the same three tools to the developer
and tester presets, and names what the Reviewer may now do — including the one write — in the
guard message.

Nothing else moved: no shipped prompt file grew, the host's `index.js` was not touched, and the
queue itself (C-1) is as the previous round left it.

## Requirement verdicts

| id | verdict | evidence |
| --- | --- | --- |
| C2 | met | `skills/roles/reviewer.md:36-54` carries the queue cognition; the read-only rule at `:9-11` now names the one-file exception ("the one file you may write is the queue item") and keeps "Do not edit files, run candidate code, or install dependencies". `cmd /c "node test\run.mjs --only reviewer-tools"` → exit 0, "SUITE CHECKS: 65", "ALL CHECKS PASSED (65)". The failure mode is proved below (red proof 2). |
| C3a | met | `swarm_review` occurs exactly once in `skills/roles/reviewer.md` (line 38). The suite check "the reviewer role skill names the queue exactly once" reports 1. Red proof 1 shows the check fails at 0. |
| C6b | met | `role-policy.js:16-25` (allow-list), `:32` (`QUEUE_TOOLS`, declared once), `:38` (`REVIEW_GUARD_MESSAGE`, the guard text pinned verbatim by the test), `:46-48` (`queueDenialMessage`), `:133-139` (the reviewer guard and the developer/tester denial), `:151-159` (the agent-scope mask and the inherited-tool deny). The fake registry in `test/reviewer-tools.test.mjs:82-95` holds the three tools, so the grant is visible to the test. Red proofs 3 and 4. |
| C6c | met | follows from C3a: the shipped prompt names `swarm_review` in the reviewer role skill (`skills/roles/reviewer.md:38`). Red proof 1. |
| C7 | met | the seven shipped prompt files total 27 980 bytes before and after, and `skills/roles/reviewer.md` is exactly 2 910 bytes — the value the equality check in `test/prompt-budget.test.mjs:83-85` records. `cmd /c "node test\run.mjs --only prompt-budget"` → exit 0, 7 checks. Red proof 5. |
| C8 | met | `cmd /c "node test\run.mjs"` → exit 0, "38 test suites, 2196 checks executed", "ALL SUITES PASSED (38 suites, 2196 checks)", and 0 lines matching "skip" — no skipped arm. `test/fixtures/health-baseline.json` is re-recorded: the `role-policy.js` row carries `lineSpan` 168, `updatedBy`, `updatedAt` "2026-12-21" and the `previous` record, and the top level carries `updatedBy`, `updatedAt`, `previous` and a note. Red proof 6. |

The base suite is 38 suites and 2 137 checks; the candidate is 38 suites and 2 196 checks. The
whole difference is `reviewer-tools.test.mjs`: 6 checks → 65. Every other suite keeps its count.

## The byte table

Measured with `D:\project\.swarm-work\dev\c2\bytes.mjs` (the blob read as bytes, not as
characters — a PowerShell character count under-reports every file with non-ASCII characters).

| shipped prompt file | before (49c6959) | after (candidate) |
| --- | --- | --- |
| prompt-overlay.md | 4 990 | 4 990 |
| skills/roles/coordinator.md | 4 754 | 4 754 |
| skills/roles/developer.md | 2 749 | 2 749 |
| skills/roles/reviewer.md | 2 910 | 2 910 |
| skills/roles/tester.md | 2 701 | 2 701 |
| swarm-prompt.md | 5 958 | 5 958 |
| worker-prompt.md | 3 918 | 3 918 |
| **total** | **27 980** | **27 980** |

The new text replaces prose; it does not append to it. Inside `skills/roles/reviewer.md` the
section bytes are:

| section | before | after | cut |
| --- | --- | --- | --- |
| frontmatter + intro | 654 | 566 | −88 |
| `## Bound the review` | 721 | 317 | −404 |
| `## Look for defects that matter` | 1 003 | 479 | −524 |
| `## Return a verdict` | 532 | 265 | −267 |
| `## Record the review in the queue` | — | 1 283 | +1 283 |
| **file** | **2 910** | **2 910** | **0** |

The cut that paid for each part of the queue section:

* **the four operations and the item's shape** — paid for by the cut of the whole freeze-set
  paragraph in `## Bound the review` ("The freeze set is the requirements, the diff, and the
  dependencies necessary to judge changed behavior."), by "Load the shared and reviewer craft
  skills for the project's language.", and by "repository instructions,".
* **the claim verdicts and the severities** — paid for by the four-bullet severity list in
  `## Look for defects that matter`, which becomes one sentence that keeps the four severities,
  and by "Give a precise location, the evidence, its impact, and the smallest correction
  direction. Avoid style preferences unless they create a real maintenance or correctness risk.
  Do not pad a sound change with hypothetical findings." → "with a location, evidence, impact,
  and the smallest correction."
* **the states and the one write** — paid for by "Include a concrete scenario where the changed
  code produces the wrong result.", by "the claimed behavior" → "it", by "state or concurrency
  hazards" → "concurrency hazards", and by "Static review cannot establish runtime behavior; say
  that explicitly rather than implying a test passed." plus "If no blocking or material defect is
  found, say what was checked and name the remaining unverified areas." in `## Return a verdict`.
* **the board row** — paid for by "for the review scope" and by "anything you did not inspect" →
  "what you did not check".
* **the read-only rule, now with its one exception** — paid for by "their surrounding
  definitions, and relevant tests or contracts" and by "If your tools cannot read something needed
  for a required claim, mark it unverified and report the concrete gap." in the intro.
* **the blocked-review and the exact-SHA rules** — paid for by "Confirm that the available source
  or diff corresponds to that SHA when the evidence allows it." and by "If the revision is missing
  or mismatched, report the review as blocked rather than guessing which changes are intended.",
  which become "confirm the source or diff matches it, and report it as blocked when it does
  not."

## The red proofs

Every proof ran in the copy `D:\project\.swarm-work\dev\c2\red\repo`, never in the checkout.
The driver `D:\project\.swarm-work\dev\c2\red\prove.mjs` mutates one file, runs one suite,
prints the exit code and the failing check names, and restores the file in a `finally`; it
aborts when a mutation changed nothing. The copy was refreshed from the repository before the
run, and afterwards all five mutated files are hash-identical to the repository's
("copy identical for … : True").

| # | requirement | mutation | suite | exit | the check that failed |
| --- | --- | --- | --- | --- | --- |
| 1 | C3a / C6c | `swarm_review` → `swarm review` in the copy's `skills/roles/reviewer.md` | `--only reviewer-tools` | 1 | "the reviewer role skill names the queue exactly once — 0" and "the shipped reviewer role skill names the queue" |
| 2 | C2 | '`not-in-scope`' → '`not-checked`' | `--only reviewer-tools` | 1 | "the reviewer role skill names the not-in-scope claim verdict" and "the reviewer role skill maps an out-of-scope criterion to not-in-scope" |
| 3 | C6b | the `swarm_review` line removed from the `reviewTools` set only | `--only reviewer-tools` | 1 | "the Reviewer preset may call swarm_review" and "the Reviewer agent scope keeps swarm_review — [read,grep,glob,skill,swarm_skills,swarm_graph,swarm_task]" |
| 4 | C6b | the developer/tester denial branch neutered | `--only reviewer-tools` | 1 | 10 checks, among them "the developer preset refuses swarm_review — the preset installed no guard" and the tester equivalents |
| 5 | C7 | one byte appended to the copy's `skills/roles/reviewer.md` | `--only prompt-budget` | 1 | "the corpus the repository ships is inside the recorded budget (skills/roles/reviewer.md grew to 2911 bytes, the budget allows 2910 ; the corpus grew to 162910 bytes, the budget allows 162909 ; the shipped prompt files grew to 27981 bytes, the budget allows 27980)" and "the corpus the checker measures is the corpus the budget records (21 files, 162910 bytes)" |
| 6 | C8 | the copy's baseline `role-policy.js` line span set to 100 | `--only module-coverage` | 1 | "no shipped module exceeds its recorded line span (role-policy.js: 168 lines > recorded 100)" |
| 7 | C6b | the copy's `test/fixtures/specialization-llm.mjs` reverted to the five-tool list | `--only specialization` | 1 | `AssertionError [ERR_ASSERTION]: glob, grep, read, skill, swarm_graph, swarm_review, swarm_skills, swarm_task` (the same assertion the real checkout failed with before the fixture was updated) |

The base suite was also run against the candidate's policy on the copy: the base
`reviewer-tools.test.mjs` (6 checks) still passes against the new `role-policy.js`, so the round
does not regress the base suite.

## The changed files

| file | why |
| --- | --- |
| `skills/roles/reviewer.md` | the queue cognition (C2, C3a, C6c); the read-only rule now carries its one-file exception |
| `role-policy.js` | the Reviewer allow-list gains the three tools, the developer and tester presets are denied them, the guard message names what the Reviewer may now do (C6b) |
| `test/reviewer-tools.test.mjs` | 65 checks: the queue vocabulary, the four ops, the claim verdicts, the severities, the states, the one write, the board row, the literal count, the allow-list, the denial, and the pinned guard text |
| `test/fixtures/health-baseline.json` | the declared exception: `role-policy.js` is a shipped module, so its span moved (128 → 168 lines, apply from a 32-line span at line 97 to a 39-line span at line 130) and the shipped JavaScript moved from 16 975 to 17 015 lines |
| `test/fixtures/specialization-llm.mjs` | **declared scope growth** (see below) |
| `.agents/pinned-literals.txt` | regenerated by the probe, never by hand |
| `.agents/reports/2026-12-21-reviewer-queue-cognition.md` | this report |
| `.agents/scratch/reviewer-queue-cognition-notes.md` | the running findings |

### The declared scope growth

`test/fixtures/specialization-llm.mjs` is outside the brief's write scope. It had to move:
line 99 pins the Reviewer's whole tool list, and granting the three tools made the real checkout
fail with
`AssertionError [ERR_ASSERTION]: glob, grep, read, skill, swarm_graph, swarm_review, swarm_skills, swarm_task`.
The fixture's allowed list was extended by the same three tools and nothing else changed. The
alternative was a red suite, so the scope grew by exactly one fixture list. This is the second
exception beside the declared `test/fixtures/health-baseline.json`, and it is reported here
rather than hidden.

## The pinned-literal probe

`node .agents/pinned-literals.mjs --write` → exit 0. It reported
"pinned literals found in the suites: 276 (79 present in the shipped prompt and skill files,
197 not found)" and "written: .agents/pinned-literals.txt (276 rows, 79 present, 197 not found)".
The probe did not fail. Two of this round's literals appear under "not found" only because the
shipped file hard-wraps mid-literal ("Give each finding an id, a summary, and one of the three
queue severities"); the suite's phrase checks run against the text with its line breaks
collapsed, which is why they pass.

## What was NOT checked

* The plugin was never loaded into a running host: no `swarm_review` call was made end to end,
  and no queue item was written. The queue's own behaviour is C-1's, not this round's.
* The specialization arm is exercised through its recorded fixture transcript, not by a live
  model call.
* The role policy was read and tested as a module; the mount in `cordis.patch.yml` was not
  exercised against a live Cordis host.
* `index.js` was not read beyond the ranges the requirement cites, and not modified.

## What the next round should know

* **The shipped-prompt budget is an equality, not a ceiling.** A prompt that gets *smaller*
  fails `test/prompt-budget.test.mjs` ("the corpus the checker measures is the corpus the budget
  records"). Any round that touches a shipped prompt file must land it on the recorded byte
  count, not merely under it.
* A role file may not contain the literal `op=list` (`test/skills.test.mjs` refuses it).
* `git cat-file blob … | Measure-Object -Character` counts characters, not bytes, and
  under-reports every file that carries non-ASCII characters; a PowerShell `>` redirect writes
  UTF-16. Both cost time in this round.
* `core.autocrlf=true` and `.gitattributes` marks only the user-owned files and the craft files
  as `-text`. The role files are LF today, and the budget checker normalises CRLF to LF before
  counting (`test/lib/prompt-budget.mjs:214`), so a fresh Windows clone with `autocrlf=true`
  still measures `skills/roles/reviewer.md` at 2 910 bytes. An earlier draft of this paragraph
  claimed the clone would read 2 964 bytes; that claim was wrong, and it is corrected here.
* `role-policy.js` now declares the three queue tools once, as `QUEUE_TOOLS`; the denied set reads
  that one list, while the guard message is a hand-written literal, and the check that pins it
  catches any drift between the two.

## The cost of the round

Wall clock: from the session's start at 02:44 to the hand-over at about 03:25 — roughly 40
minutes. Tool invocations: about 290, counted from the ACP message ledger (653 messages in this
round's history; the non-text messages pair up as a call and its result). The dominating cost
was the byte-ceiling work: the shipped prompt had to land on exactly 2 910 bytes, so three
drafts of `skills/roles/reviewer.md` were written and measured, and the equality check in
`test/prompt-budget.test.mjs` was read carefully before the second draft. The red proofs (seven
mutations, each with a suite run on the copy) and the full suite run (38 suites, 2 196 checks)
took the rest. For comparison, the round that motivated these rules spent 312 minutes and
1 278 tool calls on one commit.

## The skill candidate

**none.** The one practice this round would carry — "a byte-budgeted prompt is an equality, not
a ceiling, so measure the corpus before writing the text" — is already enforced by
`test/prompt-budget.test.mjs` and `test/lib/prompt-budget.mjs`, which are architecture and
tests, not instructions. There is nothing left that only an instruction could say.

## The board row

**task-77** — the Developer's verdict: **done, with one declared scope growth** (the
specialization fixture's tool list) and one constraint the next round must respect (the shipped
prompt budget is an equality). The Coordinator closes the row.
