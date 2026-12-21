# Coordinator queue duties, the board-closure policy and the README corrections

(Coordinator's requirement of record. It is committed into the repository, on a branch
cut from main after the C-2.1b round merges (b67f1a3), before the C-3 lane is
dispatched.)

## Work item

The C-1 and C-2 rounds gave the host the `swarm_review` tool and the Reviewer preset
its queue cognition. The Coordinator's own half of that surface - what the Coordinator
does with the queue, and who closes a board row - is in no shipped prompt, and three
README statements about the presets and the primitives are false or stale. This round
writes the Coordinator's half and corrects the README.

## The facts the round starts from

- The Reviewer's role skill owns the queue's vocabulary for the Reviewer:
  `skills/roles/reviewer.md:36-54` (the four operations, the claim fields, the
  verdicts, the severities, the states, the one write). The Coordinator's prompt owns
  no part of it: `swarm-prompt.md` is 104 lines and 5 958 B with the headings
  "# Coordinator method" (1), "## Choose the next role" (9), "## Dispatch" (21),
  "### Requirements and Teams" (50), "## Receiving and integrating work" (66) and
  "## Closing the task" (88), and it never names `swarm_review`; the name appears in
  `index.js` and in `README.md:192` only.
- The queue's vocabulary the Coordinator needs: the four operations `scan`, `list`,
  `show`, `record` (`index.js:2356-2359`, named for the Reviewer at
  `skills/roles/reviewer.md:38-42`); the five states `needs-review`, `in-review`,
  `changes-requested`, `accepted`, `stale` (`tools/review/item.mjs:17`); the Reviewer
  owns `in-review` and `changes-requested`, `accepted` is the Coordinator's, and
  `needs-review` and `stale` are forbidden to the Reviewer
  (`skills/roles/reviewer.md:48-50`); the item's shape
  (`tools/review/item.mjs:135-146`).
- The board-closure policy: a delegated lane is not a team member, so its board write
  is refused by the tool itself (`index.js:2063`, "This session is not a team member,
  so it cannot change the shared board. The board belongs to the team; report the
  result to the Coordinator instead."), and a board read is relayed read-only
  (`index.js:1979`). The decision of 2026-12-20 is that the Coordinator closes every
  row it opened. No shipped prompt states this today.
- The README's three false or stale statements:
  - `README.md:6-7` "Roles, tools, prompt text, and skills are loaded only in sessions
    that opt into a Swarm preset." - false: the primitives register globally
    (`index.js:2976-3012`) and the skills sync on every render (`index.js:3073`); only
    the role gate at `index.js:3086-3087` is preset-scoped.
  - `README.md:168-172` "The Reviewer is restricted to read, search, skill loading, and
    the skill catalog it reads before it plans" - stale since C-2: the Reviewer also
    gets `swarm_review`, `swarm_graph` and `swarm_task`
    (`role-policy.js:16-25`, `:130-138`).
  - `README.md:186-194` the primitives table names no preset ownership; its `swarm_task`
    row (:189) says "read and update the shared board" without saying who may update
    it, and its `swarm_review` row (:192) says "read and update review queues" without
    saying that the Reviewer records one item and the Coordinator accepts it.
- The byte budget: `swarm-prompt.md` is 5 958 B and its ceiling is 5 958 B; the seven
  shipped prompt files total 27 978 B with the same ceiling
  (`test/fixtures/prompt-budget.json:52-63`); the corpus of 21 files totals
  162 907 B (line 17), and every recorded corpus number is an equality the checker
  holds (the corpus total, the duplicated-paragraph and duplicated-sentence groups and
  their byte costs). The seven shipped files hold one duplicated sentence today:
  the worker-handoff rule in `skills/roles/developer.md` and `skills/roles/tester.md`
  (the fixture's group `a68e4243`; the reviewer copy was cut by the C-2.1b round, so
  the shipped group now costs 66 bytes instead of 132). The worker handoff already
  owns that rule.
- The round's own checks: the seven shipped files' duplicate figure and the byte
  ceilings are checked by `node test\run.mjs --only prompt-budget`
  (`test/prompt-budget.test.mjs`, `test/lib/prompt-budget.mjs`); the rendered
  Coordinator prompt is checked by `test/render-prompt.test.mjs`. There is no check
  today that the Coordinator's prompt names the queue, and none that the README says
  what it says.
- One finding severity is still a vocabulary of four in two files the Reviewer preset
  is also given: `prompt-overlay.md:65-68` says "**out of scope** is unrelated" and
  `prompt-overlay.md:1-3` says the policy "applies to every role preset", and
  `skills/swarm-engineering/reviewer.md:101-109` says "Use these four, and no others"
  and lists **Out of scope**. The queue refuses a severity outside `blocking`,
  `material`, `non-blocking` (`tools/review/item.mjs:23`, `:38`), so a Reviewer can
  write a finding the queue rejects. The Reviewer's own role file carries the three
  (`skills/roles/reviewer.md:26`). This is the C-2.1 Reviewer's finding F-1.
- The numbers the C-2.1b round left: the `reviewer-tools` suite holds 87 checks
  (65 at C-2, 81 at C-2.1), the Reviewer's guard is at `role-policy.js:169-177` (the allow-list at
  `:16-25`), the Reviewer's queue section is `skills/roles/reviewer.md:35-55`, and
  `skills/roles/reviewer.md` is 2 908 B with the seven shipped files at 27 978 B and
  the 21-file corpus at 162 907 B - the C-2.1b round re-recorded the fixture, so these numbers moved with it.
- The pinned-literal corpus `.agents/pinned-literals.txt` is stale: its header claims
  276 rows (79 present, 197 not found) while the shipped generator
  `node .agents/pinned-literals.mjs` now reports 267 literals (75 present, 192 not
  found). No suite consumes the file (its only occurrence in the tree is prose in
  `test/fixtures/health-baseline.json:438`), so nothing fails today - but the corpus
  must be regenerated by its own generator before it is trusted again.

## The requirements

### C31-1 The Coordinator's prompt names the queue and its duties

The Coordinator's prompt must name `swarm_review` exactly once and say what the
Coordinator does with it: `scan` to see which requirement sets and reports have no
item, `show` to read an item's claims and findings, `record` to move an item to
`accepted`, and that the Reviewer records its own verdict and may not pass
`accepted`.

- check: a copy of `swarm-prompt.md` with the queue sentence broken fails the check
  that names it; the unmutated copy passes; the sentence names `swarm_review` exactly
  once and the seven-file duplicated-sentence figure does not grow.
- source: `swarm-prompt.md`, `skills/roles/reviewer.md:36-54`,
  `tools/review/item.mjs:17`, `index.js:2356-2359`.

### C31-2 The board-closure policy is in the Coordinator's prompt

The prompt must say that the Coordinator closes every row it opened, because a
delegated lane is not a team member and its board write is refused; that a lane reads
its own row with `swarm_task` (`list` or `get`) and reports the row id; and that it
asks the Coordinator for the task text when the read is refused.

- check: a copy of `swarm-prompt.md` with the policy sentence broken fails the check
  that names it; the unmutated copy passes.
- source: `index.js:2063`, `:1979`, `index.js:1898-1903`.

### C31-3 One home per rule

No sentence the round adds may duplicate a sentence another of the seven shipped files
already holds, and the one duplicated sentence that exists today is removed from the
role skills that repeat it - the worker handoff owns that rule.

- check: `node test\run.mjs --only prompt-budget` exits 0 and the fixture's seven-file
  duplicated-sentence figure is 0 groups; a copy that restores the duplicated sentence
  fails it; and the checker compares each recorded duplicate group with the measured
  group of the same key by EQUALITY (its occurrences and its bytes), so a stale row
  fails it - the class of defect the C-2.1b round had to fix by hand.
- source: `test/fixtures/prompt-budget.json:69-73`, `:184-189`,
  `skills/roles/developer.md`, `skills/roles/reviewer.md`, `skills/roles/tester.md`,
  `test/lib/prompt-budget.mjs:302-313`.

### C31-4 The README's three statements are corrected

The preset-gating claim (`README.md:6-7`), the Reviewer's tool list
(`README.md:168-172`), and the primitives table's `swarm_task` and `swarm_review` rows
(`README.md:189`, `:192`) must say what is true.

- check: a check in the suite fails when each false statement is restored, and the
  unmutated README passes all three.
- source: `README.md:6-7`, `:168-172`, `:186-194`, `index.js:2976-3012`, `:3073`,
  `:3086-3087`, `role-policy.js:16-25`.

### C31-5 The byte budget holds

`swarm-prompt.md` ends at 5 958 B or less, the seven shipped files at 27 978 B or
less, and every recorded corpus number in `test/fixtures/prompt-budget.json` equals
what the tree measures.

- check: `node test\run.mjs --only prompt-budget` exits 0; a copy one byte larger
  fails it; the report names the cut that paid for every added sentence.
- source: `test/fixtures/prompt-budget.json:17`, `:52-63`,
  `test/lib/prompt-budget.mjs:214`.

### C31-6 The round's own checks are proved

Every check this round adds or changes must fail on a copy outside the repository,
with the unmutated copy passing first.

- check: the report's table lists each mutation, the command, the exit code and the
  failing check's name; the control copy's exit code is 0.
- source: `.agents/decisions/2026-12-20-round-economics.md`.

### C31-7 One finding severity vocabulary across the shipped prompt set

The severity list in `prompt-overlay.md` and in `skills/swarm-engineering/reviewer.md`
must carry exactly the three severities the queue accepts - `blocking`, `material`,
`non-blocking` - and "out of scope" must appear as a scope statement, not as a fourth
severity. Neither file may grow.

- check: a copy of `prompt-overlay.md` with the fourth severity restored fails the
  check that names it; a copy of `skills/swarm-engineering/reviewer.md` with it
  restored fails its check; the unmutated copies pass; neither file is larger than
  before.
- source: `prompt-overlay.md:65-68`, `:1-3`, `skills/swarm-engineering/reviewer.md:101-109`,
  `tools/review/item.mjs:23`, `:38`, `skills/roles/reviewer.md:26`,
  `test/fixtures/prompt-budget.json:23`, `:31`.

### C31-8 The pinned-literal corpus is regenerated

`.agents/pinned-literals.txt` must be regenerated by the shipped generator
`node .agents/pinned-literals.mjs --write`, its header must match the file's rows and
its counts, and the report must give the before/after counts.

- check: `node .agents/pinned-literals.mjs` exits 0 and the file's header counts
  equal the generator's counts; a copy with a stale header fails the check that names
  it.
- source: `.agents/pinned-literals.txt`, `.agents/pinned-literals.mjs`,
  `test/fixtures/health-baseline.json:438`.

## The write scope of this round

Writable: `swarm-prompt.md`, `prompt-overlay.md`, `README.md`,
`skills/swarm-engineering/reviewer.md`, `test/fixtures/prompt-budget.json`, the three
role skills (only to drop the duplicated sentence), `test/lib/prompt-budget.mjs`,
the suite that hosts the round's checks, `.agents/pinned-literals.txt`,
`.agents/requirements/coordinator-queue-and-readme.md`,
`.agents/reports/2026-12-21-coordinator-queue-and-readme.md`,
`.agents/scratch/coordinator-queue-and-readme-notes.md`.

Not writable: `index.js`, `role-policy.js`, `worker-prompt.md`, `tools/**`,
`skills/swarm-engineering/**` (except `skills/swarm-engineering/reviewer.md`),
`skills/workflow/**`, `craft/**`, `locale/**`, `client.js`, `package.json`,
`cordis.patch.yml`, `.agents/ledger.md`, and every path outside this repository.
(The C-2.1b round has merged, so `skills/roles/reviewer.md` is writable here again.)

## Coordinator amendments after independent review (2026-12-21)

The first candidate (`07819b9`) was reviewed by `plugin-review-c3` and tested by
`plugin-test-c3`. The facts in "The facts the round starts from" are kept as what
the round believed when it began; two of them were wrong, and this section records
the correction and the scope decisions the Coordinator made after the reports.

1. **C31-3 fact correction (Reviewer F1, material).** The sentence "Before you
   plan, follow the worker handoff's skill discovery rule." was present in three
   role skills before the round: developer, reviewer and tester. It had not been
   cut from the Reviewer by C-2.1b. `sentences()` split only on punctuation and
   glued the Reviewer's heading `## Bound the review` to the sentence, so the
   oracle counted two occurrences instead of three. The requirement's intent
   stands: the rule has one owner (the worker handoff), and the three role skills
   only point at it in distinct short sentences (developer "Follow ...", tester
   "Apply ...", reviewer "Use ... as you plan."). `sentences()` now treats YAML
   front matter and markdown heading lines as metadata and boundaries.
2. **What the corrected oracle measures.** The old recorded group `35502f8c`
   ("How to use this file The active role prompt ..." ) was an artefact of
   gluing a heading to a sentence. The true sentence is recorded as `05a8ee6c`.
   With front matter and headings separated, the corrected oracle also finds a
   pre-existing sentence shared by the five
   `skills/swarm-engineering/languages/*.md` files ("The active role prompt and
   role skill own the **process** ..."). That sentence was already in the tree
   before the round; it was hidden by the same measurement bug. It is corpus-wide
   and outside the seven shipped files. C31-3 forbids sentences this round adds
   from duplicating another file and requires the seven-file figure to be zero;
   both hold. The language files were not edited and are not in this round's
   ownership. `test/fixtures/prompt-budget.json` is re-recorded from the corrected
   measurement.
3. **Scope (Reviewer F2, material).** Registering the new
   `test/coordinator-queue.test.mjs` in the `suites` array of `test/run.mjs` is
   part of hosting the checks and is authorized. Changing the one pinned phrase
   in `test/reviewer-tools.test.mjs` (and its header comment) is authorized
   because it is the existing check that holds the Reviewer skill to its skill
   discovery pointer; the pointer remains and the check keeps its name. No other
   part of that suite changes. These are the only additions to the writable list.
4. **C31-3 acceptance strengthened.** Fault D now restores the old literal into
   developer, tester and its original position directly under the Reviewer's
   heading, and requires one measured group with three occurrences in three
   files. A second named check exercises `sentences()` on the same sentence under
   a heading and under prose. The `prompt-budget` suite therefore holds 13 checks
   (12 at the first candidate).
5. **Other findings.** The inaccurate Fault G comment (F3) is corrected. The
   Coordinator accepts the editorial compression the Reviewer listed in F6: no
   hard rule, pinned promise or owned phrase was lost. "The Reviewer may not pass
   `accepted`" is a role norm in shipped prose; enforcing it in code is outside
   this round's write scope. The Tester's two non-blocking observations (that
   norm is not technically enforced, and the stale-group diagnostic does not
   print the differing after-first byte count) are recorded in the round report.
6. **Byte budget after the amendment (C31-5).** Corpus 162 907 -> 162 834 B;
   seven shipped files 27 978 -> 27 926 B; `swarm-prompt.md` 5 958 -> 5 950 B;
   both severity-vocabulary files shrink (overlay 4 990 -> 4 989 B, craft
   reviewer 5 388 -> 5 367 B). The regenerated pinned-literal corpus reports
   279 literals: 78 present and 201 not found.
