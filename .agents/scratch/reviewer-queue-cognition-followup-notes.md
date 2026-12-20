# Working notes — reviewer queue cognition, follow-up round (C-2.1)

Branch `feature/reviewer-queue-cognition-followup`, base `b645842`. Scratch scripts live outside the
repository, in `D:\project\.swarm-work\dev\c2-1\`:

| script | what it measures |
| --- | --- |
| `citations.mjs` | line-numbered dumps of the base blobs (`git show b645842:<path>`) |
| `bytes.mjs` | LF-normalised bytes of the seven shipped prompt files and the 21-file corpus, base vs now |
| `ledger.mjs` | the sentence ledger of `skills/roles/reviewer.md` with byte counts, base vs now |
| `red-proof.mjs` | the C21-7 driver: copies the repository outside the tree, runs the control, then one mutation at a time |

## The facts that decided the round

* The base `skills/roles/reviewer.md` is 54 lines / 2 910 B and the budget records exactly that
  number, so the file may not grow by one byte. The seven shipped files total 27 980 B and the
  corpus 162 909 B; both are equalities, so the file may not shrink either without a re-record.
  Everything this round adds must be paid for by a cut in the same file.
* `test/prompt-budget.test.mjs:83-85` compares the corpus total by equality; the per-file numbers
  are ceilings. `corpus.duplicatedParagraphs` / `duplicatedSentences` are equalities as well, so a
  sentence that is shared with another corpus file must keep its text or the fixture moves.
* The queue's three severities live in `tools/review/item.mjs:23` (the requirement cited `:22`,
  which holds the doc comment — amended in the requirement file).
* The host's guard contract allows an argument-level refusal: `ToolGuard = (execution:
  Readonly<ToolExecution>) => string | ToolGuardDenial | undefined` (`src/contracts.ts:517`), and
  `ToolExecution` carries `readonly name` (:256) and `readonly arguments` (:260).
* The base guard was argument-blind: `ctx.tools.guard(({ name }) => reviewTools.has(name) ?
  undefined : REVIEW_GUARD_MESSAGE)` at `role-policy.js:134`.

## What the round changed

1. `skills/roles/reviewer.md` — one severity vocabulary (the `out of scope` fourth severity is
   gone from the classification list), one mapping for an out-of-scope criterion (a `not-in-scope`
   claim that produces no finding), the item's shape (the finding's `open` flag, the item's title,
   subject and provenance, and the default each takes), and a board sentence that names the four
   write actions the Reviewer may not use.
2. `role-policy.js` — the Reviewer's guard reads `execution.arguments` and refuses the four board
   write actions with a message that names the tool and the actions; `list` and `get` still pass;
   a call that names no action is left to the tool's own validation.
3. `test/reviewer-tools.test.mjs` — the source checks became a 39-entry table of the clause that
   carries each rule (so a check cannot pass while the rule it names is absent), plus nine guard
   checks over the new refusal.
4. `test/fixtures/health-baseline.json` — the `role-policy.js` row re-recorded (168 → 211 lines,
   `apply` 39 → 47), because the module is shipped and the module-coverage gate compares the span.

## The byte ledger (the interesting part)

Base sentences 2 748 B → now 2 747 B, and the file stayed at 2 910 B. The three removed clauses
pay for the three added ones:

| cut (base) | B | pays for |
| --- | --- | --- |
| "; the one file you may write is the queue item" | 45 | the `not-in-scope` mapping clause (+32) |
| ": an out-of-scope criterion is a claim verdict, not a finding severity" | 68 | the item-shape sentence (+115) |
| ", or **out of scope**" | 18 | the item-shape sentence (with 97 B of rewording surplus) |

The remaining growth (+3 on the states sentence, +16 on the board sentence) is paid for by the
rewording surpluses of the shorter sentences ("Inspect the requested revision and diff, the
definitions and contracts around them" → "Inspect the requested revision, the diff and the
contracts around it", −14; "Follow every changed path that can affect behavior, and the callers
that depend on it" → "Follow every changed path that can affect behavior and its callers", −19;
the read-the-brief sentence, −8; the four-ops sentence, −11; "Give each finding…", −13; the
skill-candidate clause, −1; "Do not edit files…", −2; the classification sentence, −2; the
"Check for incorrect logic…" sentence, −2).

**A strict one-cut-per-row matching is arithmetically impossible here.** The whole file's slack is
1 B and three rows are structurally short (each needs more bytes than its own sentence gives back),
so the ledger names the cuts per row and the file-level arithmetic (2 910 → 2 910) is what the
budget checks. Recorded so the next round does not look for a matching that does not exist.

## The red proof

The driver copies the repository to `D:\project\.swarm-work\dev\c2-1\red\repo` (outside the tree),
runs the control (`--only reviewer-tools` → exit 0, the full suite → exit 0), then one mutation at a
time, restoring each file in a `finally`. 55 mutations, all exit 1. The two mutations that needed
a second try were driver-side, not code-side: the denial-message mutation and the argument-blind
guard mutation did not apply because their `from` strings did not match the file (the guard block
is multi-line and the file's line endings differ), so the driver now slices the guard block instead
of matching it, and the message mutation names the actual sentence.

The coverage is mechanical: the driver parses the 40 rows of the suite's own `shippedRules` table
and mutates each clause, so the table and the proof cannot drift. All 50 checks this round added
or changed are covered by at least one red proof (`not covered: none`).

## Open items and limits

* `.agents/pinned-literals.txt` is outside this round's write scope. The probe
  (`node .agents/pinned-literals.mjs`, exit 0) reports 267 pinned literals (75 present, 192 not
  found) against the recorded 276 rows (79 present, 197 not found). The file is stale relative to
  the new suite and the next lane that touches the suites should regenerate it.
* The plugin was never loaded into a live host; the guard is proved through the suite's fake host
  only.

## C-2.1b follow-up (developer lane, 2026-12-21)

Brief: `D:\project\.swarm-work\lead\briefs\c21b-followup.md`, requirements C21b-1..C21b-7.
Base `4f9291c` (the C-2.1 candidate, whose parent is `b645842`). One commit on top, nothing
pushed, `main` untouched.

### The facts that decided the wording

* The item's shape is `tools/review/store.mjs`, not `tools/review/item.mjs`. `recordReview`
  (:279) takes the title from the caller, else the item already in the queue, else the
  proposal's title, else the id; the subject (:234-242, :274-277) is kind `requirement-set`
  only when the requirement set is not empty, else `reviewer-report`, its path is the
  requirement set's path else the report's, `repo`, `branch` and `upstream` are filled from the
  repository and `base` and `head` stay null; the provenance (:284-289) carries the requirement
  set and the report with an `updatedAt` stamp and only `session` is empty. The C-2.1 prompt
  said "its `title` defaults to its id, its `subject` to kind `requirement-set` and its
  `provenance` to empty fields" — all three were wrong or partial.
* The budget: the base file is 2 910 B LF and the ceiling is 2 910 B, so every added sentence
  needs a named cut of at least the same size in the same file. The rewording cost 178 B; nine
  cuts in the same file paid 180 B (net -2 B). `node .../deltas.mjs` (exit 0) prints the
  per-hunk arithmetic.
* The fixture's duplicate row for the skill-discovery sentence was stale at the base: it
  recorded three occurrences (198 B), because the sentence once stood alone in reviewer.md.
  Today the heading "## Bound the review" carries no full stop, so the splitter merges it into
  one 86-character sentence and reviewer.md is not a duplicate at all. `node .../dup.mjs`
  (exit 0) measures it: two occurrences, 132 B. The lib compares the recorded duplicate rows by key only - never their occurrence count or bytes - and compares only the corpus totals as ceilings,
  so the stale row never failed a suite.

### What changed

* `skills/roles/reviewer.md`: nine hunks, 2 910 -> 2 908 B.
* `test/reviewer-tools.test.mjs`: 23 of the 39 clause rows re-pointed at the new wording, the
  fourth-severity check rewritten as `!/out[\s-]of[\s-]scope/i.test(flat)`, two standalone
  checks (the subject fields, the trigger line) and four vocabulary checks that compare the
  prompt with `SEVERITIES`, `VERDICTS`, `STATES` and `SUBJECT_KINDS` from `tools/review/item.mjs`.
* `test/fixtures/prompt-budget.json`: re-recorded to the measured numbers.
* `.agents/requirements/reviewer-queue-cognition-followup.md`: the post-round figures, the base
  citations for the two weak checks (:222-223 and :231-232, with the four-ops word-presence
  loop at :226-228), six recorded amendments.

### The red proof

`D:\project\.swarm-work\dev\c2-1b\red-proof.mjs` copies the tree outside the repository, runs
the control (reviewer-tools exit 0 with 87 checks, full suite exit 0 with 38 suites and 2 218
checks), then breaks one clause at a time: 43 mutations, every one exit 1 with the failing
check's name. Coverage: 30 expected names, 47 covered, none uncovered. The budget proof: the
reviewer file one byte larger -> exit 1.

### Open items and limits

* `.agents/pinned-literals.txt` is outside this round's write scope and stays stale.
* The round-economics decision asks the lane to write its findings to
  `.agents/scratch/<round>-notes.md`; this round's tracked notes file is
  `.agents/scratch/reviewer-queue-cognition-followup-notes.md`, so the C-2.1b notes are appended
  there and the brief's `.agents/scratch/c2-1-notes.md` was not created.

* The budget checker compares the recorded duplicate rows by key only
   (`test/lib/prompt-budget.mjs:302-313`), so a stale row that keeps its key but carries the
   wrong occurrence count or bytes passes every suite; only the corpus totals are compared as
   ceilings. The C-2.1b round had to fix such a row by hand. Closing that gap changes the
   checker, which the round did not touch, so it is the next round's work.
* The prompt describes a FRESH item's defaults and says nothing about an existing one: the tool
   keeps an existing queue item's title, subject and provenance (`tools/review/store.mjs:243-252`,
   `:271-289`), while `reviewer.md:49-53` states only the fresh-item defaults. The C-2.1b
   Reviewer recorded this as N2 and its Tester as F4; closing it means changing the shipped
   prompt, so it is the next round's work.
* Two of the three defaults the prompt omits are `repo` and `branch`: the tool leaves them
   empty outside a git repository, and the prompt says "the repository's". `base` and `head` are
   null and the prompt says so.
* The fourth-severity check matches the "out of scope" family only (N3): a spelling outside that
   family would pass every check while the queue refuses it. Closing it means changing the check.
* `tools/review/item.mjs` exports no array of the claim fields (N7): a rename of the claim's
   `id` would leave the prompt and every check wrong and green. Closing it means exporting the
   names and asserting them.
* The budget failure message reads "the budget allows 2907" even when the file did not grow (F5):
   the recorded value was lowered. The wording belongs to the checker.