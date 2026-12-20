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
3. `test/reviewer-tools.test.mjs` — the source checks became a 40-entry table of the clause that
   carries each rule (so a check cannot pass while the rule it names is absent), plus ten guard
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
