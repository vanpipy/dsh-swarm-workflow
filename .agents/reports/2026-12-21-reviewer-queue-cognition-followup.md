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
3. **The checks assert the sentence that carries the rule.** The source checks became a 40-entry
   table of the clause that carries each rule (`test/reviewer-tools.test.mjs:252-331`), so a check
   cannot pass while the rule it names is absent; ten guard checks (`:168-195`) cover the new
   refusal; and all 50 checks this round added or changed are proved red on a copy outside the
   repository.

The queue itself, `index.js` and the other three role skills were not touched.

## The requirement verdicts

| id | verdict | evidence |
| --- | --- | --- |
| C21-1 | met | The source checks are a table of clauses (`test/reviewer-tools.test.mjs:252-331`): each row names the rule and the clause that carries it, and the loop at `:333-335` asserts that clause. The two weak checks of the base are gone: the queue-count check (`:338-340`) now sits beside a clause check for the same sentence, and the `list` check (`:288-289`) asserts "`list` returns every item and counts per state", which the board sentence's "(`list` or `get`)" cannot satisfy. Red proofs 16-39: each of the 40 clauses, broken in a copy outside the tree, turns the suite red. |
| C21-2 | met | `skills/roles/reviewer.md:53-54` names all four: "you never claim, complete, release or set_dependencies on one". The check that names them is `the reviewer role skill never writes a board row` (`test/reviewer-tools.test.mjs:329-330`); red proof 42 removes `set_dependencies` from that sentence alone and the check fails. The tool's action enum is `index.js:1900` (`['list', 'get', 'claim', 'complete', 'release', 'set_dependencies']`). |
| C21-3 | met | `skills/roles/reviewer.md:45-48`: "Give each finding an id, a summary, one of the three severities, `blocking`, `material` or `non-blocking`, and `open`, which defaults to true. An item's `title` defaults to its id, its `subject` to kind `requirement-set` and its `provenance` to empty fields." The defaults are the tool's: `open` defaults to true (`tools/review/item.mjs:76`), the title defaults to the id (`:137`), the subject kind defaults to `requirement-set` (`:96`), the provenance fields default to empty (`:115-121`). Four checks (`:309-316`), red proofs 29-32. |
| C21-4 | met | The classification list (`:26`) carries the three severities and no fourth; the check `the reviewer role skill offers no fourth severity` (`test/reviewer-tools.test.mjs:343-345`) fails when "out of scope" is put back (red proof 40). One mapping: "`not-in-scope` for a criterion outside this candidate, a claim that produces no finding" (`:45`), checked at `:303-304` (red proof 26). The queue refuses a fourth severity (`tools/review/item.mjs:23`, the three severities only). |
| C21-5 | met | The guard reads the call's arguments: `role-policy.js:169-177` reads `execution.arguments`, `boardAction` (`:71-83`) reads the `action` field, and `BOARD_WRITE_ACTIONS` (`:44`) is the four writes. Ten checks (`test/reviewer-tools.test.mjs:168-195`), red proofs 44-55. The argument-blind guard the earlier review named is red proof 55: restoring `ctx.tools.guard(({ name }) => …)` turns all four refusal checks red. The developer and tester denial (`:181`) is unchanged. |
| C21-6 | met | `cmd /c "node test\run.mjs --only prompt-budget"` → exit 0, 7 checks. `skills/roles/reviewer.md` is 2 910 B before and after (the ceiling is 2 910 B), the seven shipped files total 27 980 B before and after, and the 21-file corpus total is 162 909 B before and after, so `test/fixtures/prompt-budget.json` records the numbers the tree measures and is unchanged. The cuts that paid for every added sentence are named below. Red proof 56: one byte more fails the budget suite (exit 1). |
| C21-7 | met | 55 mutations, all exit 1, on the copy `D:\project\.swarm-work\dev\c2-1\red\repo` (outside the repository). The control: `node test\run.mjs --only reviewer-tools` → exit 0 (81 checks) and the full suite in the same copy → exit 0. The driver's coverage report: "checks this round added or changed: 50; covered by a red proof: 50; not covered: none". The table is below. |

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
check names, and restores the file in a `finally`. It parses the 40 clauses out of the suite's own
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
| `test/reviewer-tools.test.mjs` | 81 checks: the 40-clause table, the fourth-severity check, and ten guard checks (C21-1, C21-5, C21-7) |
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
