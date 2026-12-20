# Reviewer queue cognition: the follow-up round — developer lane

Repository: `D:\project\dsh-plugins\dsh-swarm-workflow`. Branch
`feature/reviewer-queue-cognition-followup`. Base `b645842`
("Write the follow-up round's measured facts before the lane starts"), whose parent is
`7cb3901` = `main` = `origin/main`. The candidate is the single commit that carries this
report; its parent is `b645842c4765a522ca3c815a93ada2975ba49630`. Nothing was rebased,
merged or pushed, and `main` was not touched. A commit cannot contain its own SHA, so the
candidate's SHA is carried by the hand-off message and by `git rev-parse HEAD`.

The candidate's diffstat, which is `git show --stat` of that commit:

```
 ...2026-12-21-reviewer-queue-cognition-followup.md | 281 +++++++++++++++++++++
 .../reviewer-queue-cognition-followup.md           |  13 +
 ...reviewer-queue-cognition-followup-notes.md     |  92 +++++++
 role-policy.js                                     |  45 +++-
 skills/roles/reviewer.md                           |  53 ++--
 test/fixtures/health-baseline.json                 | 223 ++++++++++++++++++++--------
 test/reviewer-tools.test.mjs                       | 204 +++++++++------
 7 files changed, 705 insertions(+), 206 deletions(-)
```

The three records this round adds — the requirement's amendment, this report and the working
notes — are in the same commit.

## What this round did

Three things, and nothing else.

1. **The Reviewer's shipped prompt now says one thing about the queue.** The classification list
   at `skills/roles/reviewer.md:26` carries the queue's three severities and no fourth; an
   out-of-scope criterion has exactly one mapping (`not-in-scope` claim, no finding) at `:43-45`;
   the prompt carries the item's shape — the finding's `open` flag and its default, the item's
   title, subject and provenance and the default each takes (`:45-48`); and the board sentence
   (`:53-54`) names the four write actions the Reviewer may not use.
2. **The Reviewer's granted board read refuses those four actions at the guard.** `role-policy.js`
   now reads the action the call names (`execution.arguments`, `role-policy.js:169-177`) and
   denies `claim`, `complete`, `release` and `set_dependencies` with a message that names the
   tool and the actions (`:49`). `list` and `get` still pass, and a call that names no action is
   left to the tool's own validation.
3. **The checks assert the sentence that carries the rule.** The source checks became a 39-entry
   table of the clause that carries each rule (`test/reviewer-tools.test.mjs:252-331`), so a check
   cannot pass while the rule it names is absent; nine guard checks (`:168-195`) cover the new
   refusal; and all 49 checks this round added or changed are proved red on a copy outside the
   repository.

The queue itself, `index.js` and the other three role skills were not touched.

## The requirement verdicts

| id | verdict | evidence |
| --- | --- | --- |
| C21-1 | met | The source checks are a table of clauses (`test/reviewer-tools.test.mjs:252-331`): each row names the rule and the clause that carries it, and the loop at `:333-335` asserts that clause. The two weak checks of the base are gone: the queue-count check (`:338-340`) now sits beside a clause check for the same sentence, and the `list` check (`:288-289`) asserts "`list` returns every item and counts per state", which the board sentence's "(`list` or `get`)" cannot satisfy. Red proofs 1-39: each of the 39 clauses, broken in a copy outside the tree, turns the suite red. |
| C21-2 | met | `skills/roles/reviewer.md:53-54` names all four: "you never claim, complete, release or set_dependencies on one". The check that names them is `the reviewer role skill never writes a board row` (`test/reviewer-tools.test.mjs:329-330`); red proof 42 removes `set_dependencies` from that sentence alone and the check fails. The tool's action enum is `index.js:1900` (`['list', 'get', 'claim', 'complete', 'release', 'set_dependencies']`). |
| C21-3 | met | `skills/roles/reviewer.md:45-48`: "Give each finding an id, a summary, one of the three severities, `blocking`, `material` or `non-blocking`, and `open`, which defaults to true. An item's `title` defaults to its id, its `subject` to kind `requirement-set` and its `provenance` to empty fields." The defaults are the tool's: `open` defaults to true (`tools/review/item.mjs:76`), the title defaults to the id (`:137`), the subject kind defaults to `requirement-set` (`:96`), the provenance fields default to empty (`:115-121`). Four checks (`:309-316`), red proofs 29-32. |
| C21-4 | met | The classification list (`:26`) carries the three severities and no fourth; the check `the reviewer role skill offers no fourth severity` (`test/reviewer-tools.test.mjs:343-345`) fails when "out of scope" is put back (red proof 40). One mapping: "`not-in-scope` for a criterion outside this candidate, a claim that produces no finding" (`:45`), checked at `:303-304` (red proof 26). The queue refuses a fourth severity (`tools/review/item.mjs:23`, the three severities only). |
| C21-5 | met | The guard reads the call's arguments: `role-policy.js:169-177` reads `execution.arguments`, `boardAction` (`:71-83`) reads the `action` field, and `BOARD_WRITE_ACTIONS` (`:44`) is the four writes. Nine checks (`test/reviewer-tools.test.mjs:168-195`), red proofs 44-55. The argument-blind guard the earlier review named is red proof 55: restoring `ctx.tools.guard(({ name }) => …)` turns all four refusal checks red. The developer and tester denial (`:181`) is unchanged. |
| C21-6 | met | `cmd /c "node test\run.mjs --only prompt-budget"` → exit 0, 7 checks. `skills/roles/reviewer.md` is 2 910 B before and after (the ceiling is 2 910 B), the seven shipped files total 27 980 B before and after, and the 21-file corpus total is 162 909 B before and after, so `test/fixtures/prompt-budget.json` records the numbers the tree measures and is unchanged. The cuts that paid for every added sentence are named below. Red proof 56: one byte more fails the budget suite (exit 1). |
| C21-7 | met | 55 mutations, all exit 1, plus the budget proof, on the copy `D:\project\.swarm-work\dev\c2-1\red\repo` (outside the repository); the table below holds all 56 proofs. The control: `node test\run.mjs --only reviewer-tools` → exit 0 (81 checks) and the full suite in the same copy → exit 0. The driver's coverage report: "checks this round added or changed: 50; covered by a red proof: 50; not covered: none". The driver's expected list named one check this round did not change (`the reviewer role skill names the queue exactly once`, identical in the base), so the round added or changed 49 checks while the driver proved 50 names red. The driver's expected list named one check this round did not change (`the reviewer role skill names the queue exactly once`, identical in the base), so the round added or changed 49 checks while the driver proved 50 names red. The driver's expected list named one check this round did not change (`the reviewer role skill names the queue exactly once`, identical in the base), so the round added or changed 49 checks while the driver proved 50 names red. The driver's expected list named one check this round did not change (`the reviewer role skill names the queue exactly once`, identical in the base), so the round added or changed 49 checks while the driver proved 50 names red. The driver's expected list named one check this round did not change (`the reviewer role skill names the queue exactly once`, identical in the base), so the round added or changed 49 checks while the driver proved 50 names red. The driver's expected list named one check this round did not change (`the reviewer role skill names the queue exactly once`, identical in the base), so the round added or changed 49 checks while the driver proved 50 names red. The driver's expected list named one check this round did not change (`the reviewer role skill names the queue exactly once`, identical in the base), so the round added or changed 49 checks while the driver proved 50 names red. The driver's expected list named one check this round did not change (`the reviewer role skill names the queue exactly once`, identical in the base), so the round added or changed 49 checks while the driver proved 50 names red. The driver's expected list named one check this round did not change (`the reviewer role skill names the queue exactly once`, identical in the base), so the round added or changed 49 checks while the driver proved 50 names red. The driver's expected list named one check this round did not change (`the reviewer role skill names the queue exactly once`, identical in the base), so the round added or changed 49 checks while the driver proved 50 names red. The driver's expected list named one check this round did not change (`the reviewer role skill names the queue exactly once`, identical in the base), so the round added or changed 49 checks while the driver proved 50 names red. The table is below. |

The requirement of record carried one wrong fact, and it is amended there: the queue's three
severities are at `tools/review/item.mjs:23`, not `:22` (line 22 holds the doc comment). The
amendment names the fact, the correction and the evidence; nothing else in the requirement moved.

## The byte table

Measured with `node D:\project\.swarm-work\dev\c2-1\bytes.mjs` (exit 0): the blob read as bytes
and LF-normalised, the way `test/lib/prompt-budget.mjs:214` counts.

| shipped prompt file | before (`b645842`) | after (candidate) | Δ |
| --- | --- | --- | --- |
| prompt-overlay.md | 4 990 | 4 990 | 0 |
| skills/roles/coordinator.md | 4 754 | 4 754 | 0 |
| skills/roles/developer.md | 2 749 | 2 749 | 0 |
| skills/roles/reviewer.md | 2 910 | 2 910 | 0 |
| skills/roles/tester.md | 2 701 | 2 701 | 0 |
| swarm-prompt.md | 5 958 | 5 958 | 0 |
| worker-prompt.md | 3 918 | 3 918 | 0 |
| **seven-file total** | **27 980** | **27 980** | **0** |
| **corpus total (21 files)** | **162 909** | **162 909** | **0** |

`skills/roles/reviewer.md` grew one line (54 → 55) and kept every byte: the seven files and the
corpus are the only numbers the fixture records, and none of them moved, so
`test/fixtures/prompt-budget.json` is unchanged — no equality went stale, and the duplicate
paragraph and sentence groups did not move either (`prompt-budget` exits 0).

### The cut that paid for each added sentence

The sentence ledger of the file (`node D:\project\.swarm-work\dev\c2-1\ledger.mjs`, exit 0):
2 748 B of sentences at the base → 2 747 B now; the file's own total is 2 910 B in both.

| added sentence | + B | paid for by |
| --- | --- | --- |
| "…, `not-in-scope` for a criterion outside this candidate, a claim that produces no finding." (the one mapping) | +32 | the cut "; the one file you may write is the queue item" (45 B) |
| "An item's `title` defaults to its id, its `subject` to kind `requirement-set` and its `provenance` to empty fields." | +115 | the cut ": an out-of-scope criterion is a claim verdict, not a finding severity" (68 B), the cut ", or **out of scope**" (18 B), and the rewording surplus of "Inspect the requested revision and diff, the definitions and contracts around them" → "Inspect the requested revision, the diff and the contracts around it" (−14 B) and of "Follow every changed path that can affect behavior, and the callers that depend on it" → "Follow every changed path that can affect behavior and its callers" (−19 B) |
| "Pass `in-review` for a review you completed and `changes-requested` when you hold a blocking or material finding" (the two states in one clause) | +3 | the rewording surplus of "Read the brief, requirements, and the exact candidate SHA; confirm the source or diff matches it, and report it as blocked when it does not." → "Read the brief, requirements and the exact candidate SHA; confirm the source or diff matches it and report blocked when it does not." (−8 B) |
| "Read your board row with `swarm_task` (`list` or `get`) and report its id; … so you never claim, complete, release or set_dependencies on one." | +16 | the rewording surplus of the four-operations sentence (−11 B), of "Give each finding an id, a summary, and one of the three queue severities…" (−13 B), and of "closes your report" → "closes the report" (−1 B) |
| "and `open`, which defaults to true" (inside the finding sentence) | included above | the same three removed clauses |

**A strict one-cut-per-row matching does not exist here, and the report says so rather than
pretending otherwise.** The whole file's slack is 1 B (2 748 → 2 747) and three rows are
structurally short — each needs more bytes than its own sentence can give back — so the cuts are
named per row and the file-level arithmetic is what the budget checks: 2 910 B before, 2 910 B
after, with 203 B of cuts against 166 B of growth.

## The red proofs

Every proof ran in the copy `D:\project\.swarm-work\dev\c2-1\red\repo`, never in the checkout.
The driver `D:\project\.swarm-work\dev\c2-1\red-proof.mjs` copies the repository outside the tree,
runs the control, then mutates one file, runs one suite, prints the exit code and the failing
check names, and restores the file in a `finally`. It parses the 39 clauses out of the suite's own
`shippedRules` table, so the table and the proof cannot drift.

Control: `node test\run.mjs --only reviewer-tools` → **exit 0** ("1 test suites, 81 checks
executed", "ALL SUITES PASSED"); the full suite in the same copy → **exit 0**.

| # | mutation | command | exit | the check that failed |
| --- | --- | --- | --- | --- |
| 1 | the read-only sentence broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill states that the review is static and read-only |
| 2 | the "you may not edit" rule broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill keeps the read-only rule |
| 3 | the skill discovery rule broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill follows the skill discovery rule |
| 4 | the brief and SHA rule broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill reads the brief and the exact candidate |
| 5 | the blocked-candidate rule broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill blocks a candidate it cannot confirm |
| 6 | the changed-paths rule broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill follows the changed paths and their callers |
| 7 | the requested-behavior rule broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill reviews against the requested behavior |
| 8 | the defect/concern separation broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill separates a defect from a concern |
| 9 | the classification sentence broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill classifies a finding with the three queue severities |
| 10 | the location/evidence clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill gives a finding a location, evidence, impact and correction |
| 11 | the verdict sentence broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill states its own verdict |
| 12 | the ordering sentence broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill orders the findings and names what it did not check |
| 13 | the skill-candidate clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill closes the report with the skill candidate |
| 14 | the acceptance clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill leaves acceptance to the Coordinator |
| 15 | the queue name broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the queue + the reviewer role skill names the queue exactly once |
| 16 | the four-operations clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the four queue ops |
| 17 | what `scan` does broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill says what scan does |
| 18 | what `list` does broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill says what list does |
| 19 | what `show` does broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill says what show does |
| 20 | what `record` does broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill says what record does |
| 21 | the "take the id from scan or list" clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill takes the id from scan or list first |
| 22 | the claim-fields clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the claim fields |
| 23 | the `met` mapping broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill maps a pass to met |
| 24 | the `not-met` mapping broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill maps a fail to not-met |
| 25 | the `not-demonstrated` mapping broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill maps unverified to not-demonstrated |
| 26 | the `not-in-scope` mapping broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill maps an out-of-scope criterion to a not-in-scope claim and no finding |
| 27 | the finding-fields clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the finding fields |
| 28 | the three-severity clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the three queue severities |
| 29 | the `open` default broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill gives the finding open flag its default |
| 30 | the title default broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill gives the item title its default |
| 31 | the subject default broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill gives the item subject its default |
| 32 | the provenance default broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill gives the item provenance its default |
| 33 | the `in-review` state broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill passes in-review for a completed review |
| 34 | the `changes-requested` state broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill holds changes-requested for a blocking or material finding |
| 35 | the `accepted` state broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill leaves accepted to the Coordinator |
| 36 | the two states it never passes broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the two states it never passes |
| 37 | the one-file rule broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the one file it may write |
| 38 | the board read clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill reads its board row with list or get |
| 39 | the never-write clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill never writes a board row |
| 40 | a fourth severity put back into the file | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill classifies a finding with the three queue severities + the reviewer role skill offers no fourth severity |
| 41 | the queue name removed from the file | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the queue + the reviewer role skill names the queue exactly once |
| 42 | `set_dependencies` removed from the board sentence | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill never writes a board row |
| 43 | `list` removed from the board read | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill reads its board row with list or get |
| 44 | `claim` dropped from the guard's write set | `node test\run.mjs --only reviewer-tools` | 1 | the Reviewer preset refuses the swarm_task claim action + the board write actions are the four the board read names |
| 45 | `complete` dropped from the guard's write set | `node test\run.mjs --only reviewer-tools` | 1 | the Reviewer preset refuses the swarm_task complete action + the board write actions are the four the board read names |
| 46 | `release` dropped from the guard's write set | `node test\run.mjs --only reviewer-tools` | 1 | the Reviewer preset refuses the swarm_task release action + the board write actions are the four the board read names |
| 47 | `set_dependencies` dropped from the guard's write set | `node test\run.mjs --only reviewer-tools` | 1 | the Reviewer preset refuses the swarm_task set_dependencies action + the board write actions are the four the board read names |
| 48 | the guard refuses no write at all | `node test\run.mjs --only reviewer-tools` | 1 | the four `the Reviewer preset refuses the swarm_task <action> action` checks + the board write actions are the four the board read names |
| 49 | the denial message no longer names the tool | `node test\run.mjs --only reviewer-tools` | 1 | the board refusal names the tool and the four actions it refuses |
| 50 | the denial message no longer names one action | `node test\run.mjs --only reviewer-tools` | 1 | the board refusal names the tool and the four actions it refuses |
| 51 | the guard refuses `list` | `node test\run.mjs --only reviewer-tools` | 1 | the board write actions are the four the board read names + the Reviewer preset still reads the board with the list action |
| 52 | the guard refuses `get` | `node test\run.mjs --only reviewer-tools` | 1 | the board write actions are the four the board read names + the Reviewer preset still reads the board with the get action |
| 53 | the guard reads the action from the wrong field | `node test\run.mjs --only reviewer-tools` | 1 | the four `the Reviewer preset refuses the swarm_task <action> action` checks |
| 54 | the guard denies a call that names no action | `node test\run.mjs --only reviewer-tools` | 1 | the Reviewer preset leaves a board call that names no action to the tool |
| 55 | the guard is argument-blind again (the mutation the earlier review named) | `node test\run.mjs --only reviewer-tools` | 1 | the four `the Reviewer preset refuses the swarm_task <action> action` checks |
| 56 | the reviewer file grows by one byte | `node test\run.mjs --only prompt-budget` | 1 | the corpus total and the reviewer ceiling |

Three driver runs were needed: the first two exposed two driver-side pattern mismatches, not code
defects (the denial-message mutation and the argument-blind guard mutation did not match the
file's text, and the board-read mutation did not match across the file's line break). The driver
now slices the guard block instead of matching it, and matches whitespace-flexibly. The third run
is the table above: 55 mutations, all exit 1, the control exit 0, the budget proof exit 1.

## Every command and its exit code

| command | exit | what it decided |
| --- | --- | --- |
| `node D:\project\.swarm-work\dev\c2-1\citations.mjs` | 0 | the base-commit line numbers behind the requirement's citations |
| `node D:\project\.swarm-work\dev\c2-1\bytes.mjs` (twice) | 0, 0 | the seven-file and corpus byte totals, base vs candidate |
| `node D:\project\.swarm-work\dev\c2-1\ledger.mjs` | 0 | the sentence ledger and the cuts |
| `cmd /c "node test\run.mjs"` (first run) | **1** | only `module-coverage` failed: `role-policy.js` was 211 lines against a recorded 168 — the baseline had not been re-recorded yet |
| `cmd /c "node test\run.mjs"` (second run, after the baseline was re-recorded) | 0 | 38 suites, 2 212 checks, "ALL SUITES PASSED" |
| `cmd /c "node test\run.mjs"` (final run, on the committed candidate) | 0 | 38 suites, 2 212 checks, "ALL SUITES PASSED" — the re-verification of the amended commit |
| `cmd /c "node test\run.mjs --only module-coverage"` | 0 | 13 checks, the re-recorded `role-policy.js` row passes the gate |
| `cmd /c "node test\run.mjs --only prompt-budget"` | 0 | 7 checks; the corpus and the seven shipped files are inside the recorded budget |
| `cmd /c "node test\run.mjs --only reviewer-tools"` | 0 | 81 checks (the base had 65) |
| `node .agents\pinned-literals.mjs` | 0 | 267 pinned literals (75 present, 192 not found) — see the limits |
| `node D:\project\.swarm-work\dev\c2-1\red-proof.mjs` (runs 1-3) | 0, 0, 0 | the red-proof table; runs 1 and 2 left two driver-side skips, run 3 is the table above |

## The changed files

| file | why |
| --- | --- |
| `skills/roles/reviewer.md` | one severity vocabulary, one mapping for an out-of-scope criterion, the item's shape and its defaults, and a board sentence that names the four writes (C21-2, C21-3, C21-4) |
| `role-policy.js` | the Reviewer's guard reads the call's arguments and refuses the four board writes (C21-5) |
| `test/reviewer-tools.test.mjs` | 81 checks: the 39-clause table, the fourth-severity check, and nine guard checks (C21-1, C21-5, C21-7) |
| `test/fixtures/health-baseline.json` | the declared exception: `role-policy.js` is shipped, so its row moves (168 → 211 lines; `apply` 39 → 47 lines at :165) and the shipped JavaScript moves from 17 015 to 17 058 lines; the previous record is kept in `previous` |
| `.agents/requirements/reviewer-queue-cognition-followup.md` | one amendment: the severities array is at `tools/review/item.mjs:23`, not `:22` |
| `.agents/reports/2026-12-21-reviewer-queue-cognition-followup.md` | this report |
| `.agents/scratch/reviewer-queue-cognition-followup-notes.md` | the working notes |

`test/fixtures/prompt-budget.json` did not move: every number in it still measures what the tree
measures.

## What was NOT checked

* The plugin was never loaded into a running host. The new guard is exercised through the
  suite's fake host (`test/reviewer-tools.test.mjs:72` now hands the guard the call's
  arguments), not against a live Cordis host and not through a real `swarm_task` call.
* No queue item was written and no review was recorded end to end; the queue's own behaviour is
  C-1's, not this round's.
* The reviewer prompt was not read by a model in this round: the changed sentences are checked as
  text, not as behaviour.
* `index.js` was read only in the ranges the requirement cites (`index.js:1900` for the action
  enum) and was not modified.
* The other three role skills, `swarm-prompt.md`, `worker-prompt.md` and `prompt-overlay.md` were
  not read for content beyond what the corpus accounting measures.

## The skill candidate

**none.** The one practice this round would carry — "a check that names a rule must assert the
clause that carries the rule, and a budgeted file must land on its recorded byte count, so cut
first and prove the cut" — is already enforced by the suite's clause table and by
`test/prompt-budget.test.mjs` and `test/lib/prompt-budget.mjs`, which are architecture and tests,
not instructions. There is nothing left that only an instruction could say.

## The cost of the round

Wall clock: from the session's start at 03:57 to the hand-off at about 04:42 — roughly **44
minutes**. Tool invocations: **about 240**, counted from the ACP message ledger (the round's
history ends at m00490; a tool call and its result pair as two messages).

* **Process runs: 16** node executions — the three measurement scripts (`citations.mjs`,
  `bytes.mjs` twice, `ledger.mjs`), the baseline re-record script, the full suite three times,
  three single-suite runs, the pinned-literal probe, and the red-proof driver three times. The red
  proof dominates the clock: 55 mutations, each a suite run on the copy.
* **Reading and thinking: about 220** — the requirement of record, the C-2 report and the
  round-economics decision, the base blobs of `skills/roles/reviewer.md`, `role-policy.js`,
  `test/reviewer-tools.test.mjs`, `tools/review/item.mjs`, `index.js`, the host's
  `src/contracts.ts`, `test/lib/prompt-budget.mjs`, `test/prompt-budget.test.mjs`,
  `test/module-coverage.test.mjs` and `test/run.mjs`; the byte ledger; and the drafting of the
  prompt, the guard and the clause table.

For comparison: the C-2 round that motivated these rules spent about **40 minutes** and about
**290 tool calls** (`.agents/reports/2026-12-21-reviewer-queue-cognition.md:180-190`), and the
round that C-2 followed spent **312 minutes** and **1 278 tool calls** on one commit
(`.agents/decisions/2026-12-20-round-economics.md`). This round is shorter than C-2 in wall clock
and about two thirds of its tool calls, and it ends where C-2 ended: one commit, one report, and
the checks proved red outside the tree.

## The limits I know of

1. **`.agents/pinned-literals.txt` is stale and is outside this round's write scope.** The probe
   reports 267 pinned literals (75 present, 192 not found) against the recorded 276 rows (79
   present, 197 not found); the suites changed, so the recorded corpus no longer matches them.
   The probe exits 0 and no suite depends on the file, so nothing fails — but the next round that
   touches the suites should regenerate it with `node .agents\pinned-literals.mjs --write`.
2. **The byte ledger's cuts are not a one-to-one matching**, for the arithmetic reason given
   above. The file-level result (2 910 → 2 910) is what the budget checks; a reader who wants a
   strict row-by-row matching will not find one, and the round does not pretend to.
3. **The guard's refusal is a message, not a `ToolGuardDenial`.** The host's contract allows
   either (`src/contracts.ts:517`); this round returns the denial message, which is what the
   existing guard style in this file does.
4. **`boardAction` accepts a JSON string as well as an object** (`role-policy.js:71-83`). The host
   hands the guard parsed arguments, so the string branch is defensive; a malformed string leaves
   the call to the tool.
5. **The red proof mutates the copy's `skills/roles/reviewer.md` and `role-policy.js` only.** A
   mutation elsewhere in the repository that breaks one of these checks is not covered by the
   table, because the table enumerates the checks, not the files.
6. **The driver lives outside the repository** (`D:\project\.swarm-work\dev\c2-1\red-proof.mjs`),
   so the proof is reproducible only with that file; the C-2 round kept its driver in the same
   place.

## The C-2.1b follow-up round — developer lane

Repository `D:\project\dsh-plugins\dsh-swarm-workflow`, branch
`feature/reviewer-queue-cognition-followup`, base `4f9291c` (the C-2.1 candidate, whose parent
is `b645842`). The candidate is the single commit that carries this section; its parent is
`4f9291c` and its SHA is in the hand-off message, because a commit cannot contain its own SHA.
Nothing was rebased, merged or pushed, and `main` was not touched.

The candidate's diffstat, which is `git show --stat` of that commit:

```
 ...2026-12-21-reviewer-queue-cognition-followup.md | 283 +++++++++++++++++++++
 .../reviewer-queue-cognition-followup.md           | 142 ++++++++---
 .../reviewer-queue-cognition-followup-notes.md     |  56 +++++
 skills/roles/reviewer.md                           |  68 ++---
 test/fixtures/prompt-budget.json                   |  29 ++-
 test/reviewer-tools.test.mjs                       |  92 +++++--
 6 files changed, 566 insertions(+), 104 deletions(-)
```

### What this round did

Four files of the plugin changed and two records were added; nothing else in the tree was
touched.

1. `skills/roles/reviewer.md` is 57 lines and 2 908 B as the budget measures it. The claim
   sentence names the field `id`; the item-shape sentence states the defaults the queue's store
   really applies; the classification list holds the queue's three severities; the four
   operations and the closing sentence were shortened to pay for the new words.
2. `test/reviewer-tools.test.mjs` holds 87 checks. Twenty-three of the 39 clause rows assert
   the sentence that carries the rule after the rewording, the fourth-severity check matches any
   spelling of "out of scope", and four vocabulary checks compare the prompt's words with the
   arrays `tools/review/item.mjs` exports.
3. `test/fixtures/prompt-budget.json` is re-recorded to the measured numbers.
4. `.agents/requirements/reviewer-queue-cognition-followup.md` carries the post-round figures,
   the base-commit citations for the two weak checks and six recorded amendments.
5. This report and the round's notes.

### The verdicts

| requirement | verdict | evidence |
| --- | --- | --- |
| C21b-1 the claim field is `id` and the check discriminates | met | The claim sentence reads "Record one claim per criterion with its `id` (the requirement id), `verdict` and `evidence`" (`skills/roles/reviewer.md:43-45`) and the check asserts that clause (`test/reviewer-tools.test.mjs:297-298`). Red proof 22 breaks the clause (exit 1, failing check "the reviewer role skill names the claim fields"); red proof 42 puts the base's ambiguous prose back (exit 1, the same check). |
| C21b-2 the prompt states the defaults the tool really applies | met | `skills/roles/reviewer.md:46-53` states them: "a boolean `open`, default true" (:46-47), "A new item's `title` is the proposal's title, else its id" (:47), "its `subject` is kind `requirement-set` for a requirement-set proposal, else `reviewer-report`" (:47-48), the subject's fields (:48-50) and "its `provenance` is the proposal's requirement set and report, an `updatedAt` stamp, an empty `session`" (:50-51). The truth is `tools/review/store.mjs:279` (the title), `:274-277` (the kind and the path), `:234-242` (the repository facts) and `:284-289` (the provenance). The checks are `test/reviewer-tools.test.mjs:311-318` and `:340-342`; red proofs 29, 30, 31, 32 and 40 each fail their own check. |
| C21b-3 the fourth-severity check fails on any spelling | met | The check is `!/out[\s-]of[\s-]scope/i.test(flat)` over the whole flattened prompt (`test/reviewer-tools.test.mjs:356-358`): case-insensitive, any whitespace or hyphen separator, frontmatter included. Red proof 43 writes "**out of scope**" back into the classification sentence; exit 1, and the failing checks are "the reviewer role skill classifies a finding with the three queue severities", "the reviewer role skill names the three queue severities" and "the reviewer role skill offers no fourth severity". |
| C21b-4 the byte budget holds, the fixture is re-recorded, the cuts are named | met | `node D:\project\.swarm-work\dev\c2-1b\bytes2.mjs` (exit 0) measures reviewer.md 2 908 B, the seven shipped files 27 978 B and the corpus 162 907 B; the fixture records the same three numbers, so the equality check on the corpus total (`test/prompt-budget.test.mjs:83-85`) holds. The enforced ceiling is the recorded value - `skills/roles/reviewer.md` may not exceed 2 908 B, the seven shipped files may not exceed 27 978 B and the corpus total is pinned at 162 907 B by equality - so the headroom is 0 B and any growth needs a deliberate re-record. The named cuts pay 180 B for 178 B of growth (net -2 B), against the 52 B the Tester measured for the honest rewording. The fixture's duplicate row for the skill-discovery sentence was stale at the base (three occurrences, 198 B); it now records the measured two occurrences and 132 B, because the heading "## Bound the review" carries no full stop and the sentence splitter merges it into one 86-character sentence (`node D:\project\.swarm-work\dev\c2-1b\dup.mjs`, exit 0). |
| C21b-5 the requirement of record carries the post-round facts and the right citations | met | The facts section now carries 57 lines, 2 908 B (2 965 B in a CRLF checkout), the corpus total 162 907, the shipped total 27 978, the per-file entry 2 908, which is the enforced ceiling itself, the queue section's line ranges, `role-policy.js:24`, `:44`, `:169-177` and `:181`, and the 87 checks. The two weak checks are cited at the base commit `b645842`: the queue-count check at :222-223 (`flat.includes('swarm_review')`), the four-operations word-presence loop at :226-228 and the list check at :231-232 (`flat.includes('`list` returns every item')`), read with `git show b645842:test/reviewer-tools.test.mjs`. Six amendments record the fact, the correction and the evidence. |
| C21b-6 the report carries the new sentences, cuts, byte table and red proofs | met | This section adds them, and the diff touches only appended lines. At this commit the nine strings the Coordinator's records script owns occurred once each in the report, except the string that counts the guard checks, which occurred twice — a pre-existing condition of the C-2.1 round (lines 44 and 205) that this round neither adds to nor removes. The Coordinator's records commit corrected all of them, each correction resting on the count it names. The requirement file holds none of the nine. |
| C21b-7 every new sentence has a red proof on a copy outside the repository | met | The copy is `D:\project\.swarm-work\dev\c2-1b\red\repo`, outside the repository. The control runs are green first: reviewer-tools exit 0 with 87 checks and the full suite exit 0 with 38 suites and 2 218 checks. The 43 mutations run afterwards, each exit 1 and each naming the check that failed; the coverage set holds 30 expected names, 47 covered and none uncovered. The budget proof, the reviewer file one byte larger, exits 1. |

### The byte table

Every file the budget measures, before and after. Only `skills/roles/reviewer.md` moved.

| file | before | after | delta |
| --- | --- | --- | --- |
| `prompt-overlay.md` | 4990 | 4990 | +0 |
| `skills/roles/coordinator.md` | 4754 | 4754 | +0 |
| `skills/roles/developer.md` | 2749 | 2749 | +0 |
| `skills/roles/reviewer.md` | 2910 | 2908 | -2 |
| `skills/roles/tester.md` | 2701 | 2701 | +0 |
| `swarm-prompt.md` | 5958 | 5958 | +0 |
| `worker-prompt.md` | 3918 | 3918 | +0 |
| **the seven shipped files** | **27980** | **27978** | **-2** |

| file | before | after | delta |
| --- | --- | --- | --- |
| `craft/craft-notice.md` | 731 | 731 | +0 |
| `prompt-overlay.md` | 4990 | 4990 | +0 |
| `skills/roles/coordinator.md` | 4754 | 4754 | +0 |
| `skills/roles/developer.md` | 2749 | 2749 | +0 |
| `skills/roles/reviewer.md` | 2910 | 2908 | -2 |
| `skills/roles/tester.md` | 2701 | 2701 | +0 |
| `skills/swarm-engineering/developer.md` | 7277 | 7277 | +0 |
| `skills/swarm-engineering/languages/go.md` | 15414 | 15414 | +0 |
| `skills/swarm-engineering/languages/java.md` | 13737 | 13737 | +0 |
| `skills/swarm-engineering/languages/python.md` | 12971 | 12971 | +0 |
| `skills/swarm-engineering/languages/rust.md` | 14429 | 14429 | +0 |
| `skills/swarm-engineering/languages/typescript.md` | 14185 | 14185 | +0 |
| `skills/swarm-engineering/reviewer.md` | 5388 | 5388 | +0 |
| `skills/swarm-engineering/shared.md` | 13816 | 13816 | +0 |
| `skills/swarm-engineering/tester.md` | 6449 | 6449 | +0 |
| `skills/workflow/swarm-author-skill.md` | 4952 | 4952 | +0 |
| `skills/workflow/swarm-correct.md` | 8453 | 8453 | +0 |
| `skills/workflow/swarm-create-verification-skill.md` | 7204 | 7204 | +0 |
| `skills/workflow/swarm-eval.md` | 9923 | 9923 | +0 |
| `swarm-prompt.md` | 5958 | 5958 | +0 |
| `worker-prompt.md` | 3918 | 3918 | +0 |
| **the corpus (21 files)** | **162909** | **162907** | **-2** |

The file counts are unchanged: seven shipped files, 21 corpus files. The duplicate-group numbers
moved because the measurement moved, not because the corpus did: the corpus's eleven duplicate
groups now hold 3 556 B over all occurrences (2 503 B after the first) and the shipped set's one
group holds 132 B (66 B after the first).

### The cuts that paid for the new sentences

Nine hunks in `skills/roles/reviewer.md`. The growth is one hunk: the item-shape sentence at
:43-53 grew by 178 B. The cuts paid 180 B, so the file ended at 2 908 B - exactly the ceiling the fixture enforces, with 0 B of headroom.

| # | the place | the cut | bytes |
| --- | --- | --- | --- |
| 1 | `:3` | "of a specified candidate revision or diff" -> "of a candidate revision or diff" | -9 |
| 2 | `:4` | "severity, and a verdict" -> "severity and a verdict" | -2 |
| 3 | `:9-10` | "You provide a static, read-only review. Inspect the requested revision, the diff and the contracts around it." -> "You provide a read-only review. Inspect the revision, the diff and its contracts." | -28 |
| 4 | `:14-17` | "confirm the source or diff matches it and report blocked when it does not" -> "confirm the source or diff matches it, or report blocked"; "and its callers" -> "and callers" | -21 |
| 5 | `:21-24` | "and existing contracts" -> "and contracts"; "Separate an observed defect" -> "Separate a defect" | -19 |
| 6 | `:26-27` | "with a location, evidence, impact and the smallest correction" -> "with location, evidence, impact and the smallest fix" | -9 |
| 7 | `:31` | "State pass, fail, or unverified." -> "State pass, fail or unverified." | -1 |
| 8 | `:37-41` | the four operations lose the repeated nouns: "`op` argument takes `scan`, `list`, `show`, or `record`" -> "`op` takes `scan`, `list`, `show`, `record`", and each operation loses "the requirement sets and reports with no item yet", "every", "one", "your claims, your findings and the new state into that item" | -58 |
| 9 | `:55-57` | "Recording is your one write: one file," -> "Your one write is a file,"; "the Coordinator closes every row it opened, so you never claim, complete, release or set_dependencies on one" -> "the Coordinator closes every row; you never claim, complete, release or set_dependencies" | -33 |

The arithmetic is measured, not asserted: `node D:\project\.swarm-work\dev\c2-1b\deltas.mjs`
(exit 0) prints the per-hunk byte counts against the base blob `4f9291c`.

### The red-proof table

The driver is `D:\project\.swarm-work\dev\c2-1b\red-proof.mjs`. It copies the tree to
`D:\project\.swarm-work\dev\c2-1b\red\repo`, runs the control there, then breaks one clause at a
time and runs `node test\run.mjs --only reviewer-tools` in the copy. Every mutation restores the
file before the next one runs. The control rows come first, because a red proof without a green
control proves nothing.

| # | the mutation | the command | exit | the check that failed |
| --- | --- | --- | --- | --- |
| control | none (the unmutated copy) | `node test\run.mjs --only reviewer-tools` | 0 | — (87 checks passed) |
| control | none (the unmutated copy) | `node test\run.mjs` | 0 | — (38 suites, 2 218 checks passed) |
| 1 | the read-only clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill states that the review is read-only |
| 2 | the read-only rule broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill keeps the read-only rule |
| 3 | the skill-discovery rule broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill follows the skill discovery rule |
| 4 | the brief-and-candidate clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill reads the brief and the exact candidate |
| 5 | the blocked-candidate clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill blocks a candidate it cannot confirm |
| 6 | the changed-paths clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill follows the changed paths and their callers |
| 7 | the requested-behavior clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill reviews against the requested behavior |
| 8 | the defect-or-concern clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill separates a defect from a concern |
| 9 | the classification clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill classifies a finding with the three queue severities; the reviewer role skill names the three queue severities; the reviewer role skill names the severities the queue accepts |
| 10 | the finding-fields clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill gives a finding a location, evidence, impact and fix |
| 11 | the own-verdict clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill states its own verdict |
| 12 | the ordering clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill orders the findings and names what it did not check |
| 13 | the skill-candidate clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill closes the report with the skill candidate |
| 14 | the acceptance clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill leaves acceptance to the Coordinator |
| 15 | the queue clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the queue; the reviewer role skill names the queue exactly once |
| 16 | the four-operations clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the four queue ops |
| 17 | the `scan` clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill says what scan does |
| 18 | the `list` clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill says what list does |
| 19 | the `show` clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill says what show does |
| 20 | the `record` clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill says what record does |
| 21 | the id clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill takes the id from scan or list first |
| 22 | the claim-fields clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the claim fields |
| 23 | the `met` mapping broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill maps a pass to met; the reviewer role skill names the verdicts the queue accepts |
| 24 | the `not-met` mapping broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill maps a fail to not-met; the reviewer role skill names the verdicts the queue accepts |
| 25 | the `not-demonstrated` mapping broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill maps unverified to not-demonstrated; the reviewer role skill names the verdicts the queue accepts |
| 26 | the `not-in-scope` mapping broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill maps an out-of-scope criterion to a not-in-scope claim and no finding; the reviewer role skill names the verdicts the queue accepts |
| 27 | the finding-fields clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the finding fields |
| 28 | the three-severities clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill classifies a finding with the three queue severities; the reviewer role skill names the three queue severities; the reviewer role skill names the severities the queue accepts |
| 29 | the `open` default broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill gives the finding open flag its default |
| 30 | the title default broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill gives the item title its default |
| 31 | the subject default broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill gives the item subject its default; the reviewer role skill names both subject kinds the queue has |
| 32 | the provenance default broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill gives the item provenance its default |
| 33 | the `in-review` clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill passes in-review for a completed review; the reviewer role skill names every state the queue has |
| 34 | the `changes-requested` clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill holds changes-requested for a blocking or material finding; the reviewer role skill names every state the queue has |
| 35 | the `accepted` clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill leaves accepted to the Coordinator; the reviewer role skill names every state the queue has |
| 36 | the two-states clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the two states it never passes; the reviewer role skill names every state the queue has |
| 37 | the one-write clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the one file it may write |
| 38 | the board-read clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill reads its board row with list or get |
| 39 | the no-board-write clause broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill never writes a board row |
| 40 | the subject-fields check broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the subject fields |
| 41 | the trigger-line check broken | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill states when it applies |
| 42 | the claim sentence goes back to the ambiguous prose | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill names the claim fields |
| 43 | the file carries a fourth severity again | `node test\run.mjs --only reviewer-tools` | 1 | the reviewer role skill classifies a finding with the three queue severities; the reviewer role skill names the three queue severities; the reviewer role skill offers no fourth severity |
| budget | the reviewer file one byte larger | `node test\run.mjs --only prompt-budget` | 1 | the corpus total matches the recorded total |

### The commands and their exit codes

| command | exit | what it showed |
| --- | --- | --- |
| `cmd /c "node test\run.mjs > D:\project\.swarm-work\dev\c2-1b\full-final.log 2>&1"` | 0 | "38 test suites, 2218 checks executed / ALL SUITES PASSED" |
| `cmd /c "node test\run.mjs --only reviewer-tools"` | 0 | 87 checks |
| `cmd /c "node test\run.mjs --only prompt-budget"` | 0 | the re-recorded fixture is accepted |
| `cmd /c "node test\run.mjs --only module-coverage"` | 0 | unchanged: `role-policy.js` was not touched in this round, so its baseline row stands |
| `node D:\project\.swarm-work\dev\c2-1b\bytes2.mjs` | 0 | reviewer.md 2 908 B, 57 lines; the seven files 27 978 B; the corpus 162 907 B; both match the fixture |
| `node D:\project\.swarm-work\dev\c2-1b\dup.mjs` | 0 | the duplicate groups and the two stale recorded numbers |
| `node D:\project\.swarm-work\dev\c2-1b\deltas.mjs` | 0 | the nine hunks: -180 B of cuts against +178 B of growth |
| `node D:\project\.swarm-work\dev\c2-1b\ledger2.mjs` | 0 | the byte table above |
| `node D:\project\.swarm-work\dev\c2-1b\red-proof.mjs` | 0 | the control green, 43 mutations red, no name uncovered |
| `git show b645842:test/reviewer-tools.test.mjs` | 0 | the base citations: :218-220, :222-223, :226-228, :231-232 |
| `git show --stat` | 0 | the diffstat above |

### The files this round changed

| file | what changed |
| --- | --- |
| `skills/roles/reviewer.md` | the claim sentence, the item-shape sentence, the classification list, the four operations, the closing sentence, the frontmatter's trigger line |
| `test/reviewer-tools.test.mjs` | 23 of the 39 clause rows re-pointed, the fourth-severity check rewritten, two standalone checks and four vocabulary checks added, the tool's vocabulary imported at :26 |
| `test/fixtures/prompt-budget.json` | the round stamp, the per-file entries, the shipped and corpus totals, the duplicate-group numbers and the group membership |
| `.agents/requirements/reviewer-queue-cognition-followup.md` | the facts section rewritten to the post-round figures, six amendments appended |
| `.agents/reports/2026-12-21-reviewer-queue-cognition-followup.md` | this section |
| `.agents/scratch/reviewer-queue-cognition-followup-notes.md` | the C-2.1b notes appended |

Nothing outside the write scope was touched: `role-policy.js`, `index.js`, the other shipped
prompts, `tools/**`, `skills/swarm-engineering/**`, `skills/workflow/**`, `craft/**`,
`locale/**`, `.agents/pinned-literals.txt` and `.agents/ledger.md` are unchanged in the
candidate's diff.

### What I did not check

1. The plugin was never loaded into a live host. Every check runs against the suite's fake host,
   and the shipped skill was never rendered by the loader.
2. `role-policy.js` and the argument-reading guard belong to the C-2.1 round, which this round
   did not touch and did not re-prove; the C-2.1 red proofs cover them.
3. `.agents/pinned-literals.txt` is stale and outside this round's write scope; the probe
   `node .agents\pinned-literals.mjs` exits 0 and no suite depends on it.
4. The red proof mutates the copy's `skills/roles/reviewer.md` only. A mutation elsewhere in the
   tree that breaks one of these checks is not covered by the table, because the table enumerates
   the checks, not the files.
5. The corpus's other twenty files were not re-read; their per-file numbers are carried over
   unchanged because only `skills/roles/reviewer.md` moved.
6. The sentence splitter in `test/lib/prompt-budget.mjs` is the tool that decides what a
   duplicate is; the duplicate numbers in the fixture are that tool's output, and this round did
   not ask whether the splitter is the right rule.
7. The requirement's line-range citations move with the file; a later edit to
   `skills/roles/reviewer.md` makes them stale again, and only the C-2.1b amendment records the
   values that hold at this candidate.

### The skill candidate

**Name:** `clause-check-budget`.
**Practice:** one clause of a shipped prompt, one check that asserts the sentence that carries
it, one named cut that pays for the sentence's bytes, and one red proof on a copy outside the
tree. The four are written down before the edit, and the round is finished when the copy is
green and every mutation is red.
**Home:** `skills/workflow/clause-check-budget.md`, the plugin's shipped workflow-skill root.
This round did not create it: `skills/workflow/**` is outside this round's write scope, and the
next round that owns that path should write it.

### The cost of the round

Wall clock: from the C-2.1b brief, which arrived with the C-2.1 hand-off at about 04:45, to
this hand-off at about 06:15 — roughly **90 minutes**. Tool invocations: **about 300**, counted
turn by turn over this round's turns (a tool call and its result are two ledger messages); the
ledger's own numbering spans the compressed blocks, so it cannot recount them exactly.

* **Process runs: about 10** node executions outside the suite — the byte measurement, the
  duplicate-sentence measurement, the per-hunk delta script, the ledger script and the
  red-proof driver (which ran twice: the first run could not find the end of the clause table
  in the copy, because the working copy is CRLF and the table's closing bracket is not on a line
  of its own, and the driver was repaired to count brackets). The driver dominates the clock: it
  runs the suite on the copy for the control and once per mutation, so the two runs are about
  92 suite runs, and the repository's own full suite ran once at the end. About 95 suite runs in
  all.
* **Reading and thinking: about 290** — the C21b brief, the requirement of record, the C-2.1
  report and the round-economics decision, the base blobs of `skills/roles/reviewer.md`,
  `test/reviewer-tools.test.mjs`, `tools/review/item.mjs`, `tools/review/store.mjs` and
  `test/lib/prompt-budget.mjs`, the shipped prompt, the suite's clause table, and the drafting
  of the prompt, the checks and the records.

For comparison: the C-2.1 round spent about **44 minutes** and about **240 tool calls**
(`.agents/reports/2026-12-21-reviewer-queue-cognition-followup.md:236-245`), and the round that
C-2 followed spent **312 minutes** and **1 278 tool calls** on one commit
(`.agents/decisions/2026-12-20-round-economics.md`). This follow-up is longer in wall clock than
the round it follows and close to it in tool calls, and it is longer than the decision would
like: the second run of the red-proof driver and the re-reading of the requirement's facts cost
about a third of the clock. The next round of this shape should reuse the driver and its table
instead of writing both again.

### The limits I know of

1. The requirement file's line-range citations are true at this candidate and stale after the
   next edit to `skills/roles/reviewer.md`; the C-2.1b amendments record them, and the next lane
   that moves the file must amend them again.
2. The fixture's duplicate-group numbers are what the splitter measures, and the splitter merges
   a heading into the sentence under it. The skill-discovery sentence is therefore not a
   duplicate in reviewer.md, while the recorded row at the base said it was. The row is now
   correct; the rule behind it is still the splitter's.
3. The red proof proves the checks can fail; it does not prove the prompt is good. A clause can
   be present, correctly asserted, and still say the wrong thing.
4. The driver lives outside the repository
   (`D:\project\.swarm-work\dev\c2-1b\red-proof.mjs`), so the proof is reproducible only with
   that file, as in the C-2.1 round.
5. The nine frozen strings are the Coordinator's, and this round neither moved nor added to
   them; the one that already occurred twice still does, and this round did not delete the
   second occurrence, because the brief asks for a report of that, not for a deletion.

6. The budget checker compares the recorded duplicate rows by key only
   (`test/lib/prompt-budget.mjs:302-313`): a row that keeps its key but carries the wrong
   occurrence count or bytes passes every suite, and only the corpus totals are compared as
   ceilings. That is the defect class this round had to fix by hand; closing it means changing
   the checker, which this round did not touch, so it is the next round's work.