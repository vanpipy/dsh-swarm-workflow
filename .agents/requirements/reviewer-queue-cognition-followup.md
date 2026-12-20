# Reviewer queue cognition: the follow-up round

## Work item

Close the four findings the C-2 review left open in the Reviewer preset's shipped
prompt and its checks, and the write-action gap the C-2 test recorded. The queue
cognition itself was accepted at `bbcc797` and the records commit `7cb3901`; this
round changes nothing about what the Reviewer knows, only that the shipped text and
its checks say the same thing the tool does.

## The facts the round starts from

The figures below are the ones the tree measures after the C-2.1b follow-up; the
weak-check citations name the base commit `b645842`, which is where the round found
them, and the C-2.1 round replaced them. Each change is recorded under Amendments.

- `skills/roles/reviewer.md` is 57 lines and 2 908 B as the budget measures it (the
  LF-normalised size; a CRLF checkout reads 2 965 B and
  `test/lib/prompt-budget.mjs:214` normalises before counting). The recorded budget
  is `test/fixtures/prompt-budget.json`: the corpus total 162 907 B (line 17), the
  corpus per-file entry for `skills/roles/reviewer.md` 2 908 B (line 23), the seven shipped
  files' total 27 978 B (line 54) and the same per-file entry 2 908 B (line 59). The
  enforced ceiling is the recorded value itself: `skills/roles/reviewer.md` may not exceed
  2 908 B, the seven shipped files may not exceed 27 978 B and the corpus total is pinned at
  162 907 B by equality - the headroom is 0 B and any growth needs a deliberate re-record. The corpus total is compared by equality
  (`test/prompt-budget.test.mjs:83-85`); the per-file ceilings are ceilings, so growth
  fails and a shrink passes.
- The queue section of the shipped prompt is `skills/roles/reviewer.md:35-57`: the four
  operations at :37-41, the claim fields and the four verdicts at :43-45, the finding
  fields at :46-47, the item's title, subject and provenance at :46-53, the states at
  :51-53, the one write and the board read at :55-57.
- The method's own classification list at `skills/roles/reviewer.md:26-27` reads
  "Classify each finding as **blocking**, **material** or **non-blocking**," which is
  the queue's three severities (`tools/review/item.mjs:23`); the queue refuses any
  other one (the C-2 test drove that refusal).
- The item's shape is `tools/review/item.mjs:135-146`: the claims (:135), the findings
  (:136), `title` (:137), `subject` (:142, `normalizeSubject` :94-105: kind, path,
  repo, branch, upstream, base, head), `state` (:143), and the provenance's `session`
  (:119). A finding carries `id`, `severity`, `summary` and `open`, and `open`
  defaults to true (:76-84). The values the tool applies are in
  `tools/review/store.mjs`: the title is the caller's, else the item already in the
  queue, else the proposal's title, else the id (`recordReview`, :279); the subject
  kind is `requirement-set` only when the requirement set is not empty, else
  `reviewer-report`, and its path is the requirement set's path, else the report's
  (:274-277); the repository facts fill `repo`, `branch` and `upstream` and leave
  `base` and `head` null (`subjectWithFacts`, :234-242); the provenance carries the
  requirement set and the report with an `updatedAt` stamp, and only `session` is
  empty (:284-289).
- The board tool's action parameter is `action`, with the enum `['list', 'get',
  'claim', 'complete', 'release', 'set_dependencies']` (`index.js:1898-1903`). The
  Reviewer is granted the whole tool (`role-policy.js:24`); only the prose forbids
  the write actions (`skills/roles/reviewer.md:55-57`).
- The host makes an action-level refusal possible. `ToolGuard = (execution:
  Readonly<ToolExecution>) => string | ToolGuardDenial | undefined`
  (`@deepseek-ai/dsh-tools` `src/contracts.ts:517`); the guard runs after every
  `tools/pre-execute` listener and before the tool body (:510-517); and
  `ToolExecution extends ToolExecutionInput` (:311), which carries `readonly name:
  string` (:256) and `readonly arguments: unknown` (:260). The plugin's guard site is
  `role-policy.js:169-177` (the Reviewer's guard, which reads `execution.arguments`
  and refuses the four board writes, `BOARD_WRITE_ACTIONS` at :44) and :181 (the
  developer and tester denial).
- The board already refuses a session outside the team (`index.js:2063`), and a
  delegated Reviewer lane is not a team member, so its write is refused by the tool
  as well. The guard closes the other case: a Reviewer session that is a member.
- The Reviewer's checks live in `test/reviewer-tools.test.mjs`. At the base commit
  `b645842` the suite held 65 checks, and the two weak ones were the queue-count
  check at :222-223 (`flat.includes('swarm_review')`), which the "names the queue
  exactly once" check already implied, and the list-operation check at :231-232
  (`flat.includes('`list` returns every item')`), which the board sentence's
  "(`list` or `get`)" already satisfied; the four-operations word-presence loop sat
  at :226-228. The C-2.1 round replaced them with a table of the clause that carries
  each rule, so the suite now holds 87 checks and no check names a word alone.
- `role-policy.js` is a shipped module (211 lines, `apply` at :165-211), so the
  module-coverage gate's baseline row must be re-recorded when it changes
  (`test/fixtures/health-baseline.json`).

## The requirements

### C21-1 The checks assert the sentence that carries the rule

Every check that names a rule must assert the sentence that carries it, not a word
that also appears elsewhere, and must fail when that sentence is broken.

- check: on a copy of the repository outside the tree, a copy of
  `skills/roles/reviewer.md` whose four-operation sentence is broken fails the check
  that names the operations; a copy whose list-operation sentence is broken fails the
  check that names what `list` does; the unmutated copy passes both.
- source: `skills/roles/reviewer.md:38-42`, `test/reviewer-tools.test.mjs:218-228`.

### C21-2 The board read names every action the Reviewer may not use

The sentence must name `claim`, `complete`, `release` and `set_dependencies`.

- check: the shipped sentence names all four; a copy with `set_dependencies` removed
  from that sentence fails the check that names them.
- source: `skills/roles/reviewer.md:52-54`, `index.js:1898-1903`.

### C21-3 The prompt carries the item's shape

The text must name the fields the Reviewer may set on an item - the finding's `open`
flag, the item's title, its subject and its provenance - and the default each takes
when the Reviewer leaves it out.

- check: the shipped text names each of them; a copy with that sentence broken fails
  the check that names it.
- source: `tools/review/item.mjs:76-84`, `:94-105`, `:119`, `:135-146`.

### C21-4 One finding vocabulary, one mapping for an out-of-scope criterion

The method's classification list must be the queue's three severities, and an
out-of-scope criterion must have exactly one mapping: it is a claim with the verdict
`not-in-scope`, and it produces no finding.

- check: the shipped severity list carries the three severities and no fourth; the
  out-of-scope criterion's mapping is stated; a copy that puts "out of scope" back
  into the severity list fails the check that names the severities.
- source: `skills/roles/reviewer.md:27-28`, `:46-50`, `tools/review/item.mjs:22`.

### C21-5 The board tool refuses the write actions for the Reviewer

The Reviewer's granted `swarm_task` must refuse `claim`, `complete`, `release` and
`set_dependencies` at the guard, by reading the call's arguments, instead of leaving
them to the prose.

- check: with the Reviewer's guard in place, a call to `swarm_task` whose `action` is
  one of the four is denied with a message that names the tool and the refused
  actions; `list` and `get` are not denied; a copy whose guard no longer reads the
  arguments fails the check that names this.
- source: `role-policy.js:134`, `:155`, `index.js:1898-1903`, the host's
  `src/contracts.ts:249-262` and `:510-517`.

### C21-6 The byte budget holds

`skills/roles/reviewer.md` ends at 2 910 B or less, the seven shipped files at
27 980 B or less, and `test/fixtures/prompt-budget.json` records the corpus total the
tree now measures.

- check: `node test\run.mjs --only prompt-budget` exits 0; a copy one byte larger
  fails it; the report names the cut that paid for every added sentence.
- source: `test/fixtures/prompt-budget.json:17`, `:23`, `:54`, `:59`,
  `test/lib/prompt-budget.mjs:214`, `test/prompt-budget.test.mjs:83-85`.

### C21-7 The round's checks are proved

Every check this round adds or changes must fail on a copy outside the repository,
with the unmutated copy passing first.

- check: the report's table lists each mutation, the command, the exit code and the
  failing check's name; the control copy's exit code is 0.
- source: `.agents/decisions/2026-12-20-round-economics.md` and the C-2 report's
  red-proof table.

## The write scope of this round

Writable: `skills/roles/reviewer.md`, `role-policy.js`, `test/reviewer-tools.test.mjs`,
`test/fixtures/prompt-budget.json`, `test/fixtures/health-baseline.json`,
`.agents/requirements/reviewer-queue-cognition-followup.md`,
`.agents/reports/2026-12-21-reviewer-queue-cognition-followup.md`,
`.agents/scratch/reviewer-queue-cognition-followup-notes.md`.

Not writable: `index.js`, the other three role skills, `swarm-prompt.md`,
`worker-prompt.md`, `prompt-overlay.md`, `README.md`, `client.js`, `package.json`,
`cordis.patch.yml`, everything under `tools/`, `skills/swarm-engineering/`,
`skills/workflow/`, `craft/`, `locale/`, `.agents/ledger.md`,
`.agents/pinned-literals.txt`, and every path outside this repository.

## Amendments

- **Fact:** "the queue has three severities (`tools/review/item.mjs:22`)" (the facts section) and
  C21-4's source line "`tools/review/item.mjs:22`".
  **Correction:** the array is at `tools/review/item.mjs:23`; line 22 holds the doc comment
  `/** the severities a finding may carry */`.
  **Evidence:** `git show b645842:tools/review/item.mjs` (the base commit) — line 22 is the
  comment, line 23 is `export const SEVERITIES = ['blocking', 'material', 'non-blocking']`.
  Measured by `node D:\project\.swarm-work\dev\c2-1\citations.mjs` (exit 0).
  **Effect on the requirement:** none. The queue still takes exactly three severities and refuses a
  fourth, so C21-4 stands as written; only the citation moved by one line.

## Amendments of the C-2.1b follow-up

- **Fact:** "`skills/roles/reviewer.md` is 54 lines and 2 910 B ... a CRLF checkout reads
  2 964 B ... the corpus total 162 909 B (line 17), the corpus per-file ceiling for
  `skills/roles/reviewer.md` 2 910 B (line 23), the seven shipped files' total 27 980 B
  (line 54) and the same per-file ceiling (line 59)."
  **Correction:** after the follow-up the file is 57 lines and 2 908 LF-normalised B (2 965 B
  in a CRLF checkout); the fixture records the corpus total 162 907 B (line 17), the per-file
  entry 2 908 B (line 23) and the seven-file total 27 978 B (line 54) with the per-file
  entry 2 908 B (line 59). The enforced ceiling is the recorded value, not 2 910 B: `skills/roles/reviewer.md` may not exceed 2 908 B, the seven shipped files may not exceed 27 978 B and the corpus total is pinned at 162 907 B by equality - the headroom is 0 B and any growth needs a deliberate re-record.
  **Evidence:** `node D:\project\.swarm-work\dev\c2-1b\bytes2.mjs` → exit 0, "reviewer.md LF
  bytes: 2908 / reviewer.md lines: 57 / shipped files: 7 total: 27978 fixture: 27978 MATCH /
  corpus files: 21 total: 162907 fixture: 162907 MATCH";
  `cmd /c "node test\run.mjs --only prompt-budget"` → exit 0.
  **Effect on the requirement:** none. The file sits exactly at the ceiling the fixture enforces, so the headroom is 0 B and every recorded
  total equals the sum of the files, which is what C21-6 asks for.
- **Fact:** "The queue section of the shipped prompt is `skills/roles/reviewer.md:36-54`: the
  four operations at :38-42, the claim fields and the four verdicts at :44-46, the finding
  fields and the three severities at :46-48, the states at :48-50, the one write and the
  board read at :52-54."
  **Correction:** the queue section now runs :35-57: the four operations at :37-41, the claim
  fields and the four verdicts at :43-45, the finding fields at :46-47, the item's title,
  subject and provenance at :46-53, the states at :51-53, the one write and the board read
  at :55-57.
  **Evidence:** the shipped file `skills/roles/reviewer.md` (57 lines) as it stands at the
  candidate commit.
  **Effect on the requirement:** none; the citations move with the text.
- **Fact:** "The method's own classification list at `skills/roles/reviewer.md:27` still reads
  'Classify each finding as **blocking**, **material**, **non-blocking**, or **out of scope**'"
  and the claim fields' bullet "`title` (:137, defaulting to the id)".
  **Correction:** the list now reads "Classify each finding as **blocking**, **material** or
  **non-blocking**," (at :26-27); the item's title is the caller's, else the item already in
  the queue, else the proposal's title, else the id (`tools/review/store.mjs:279`), and the
  subject's and provenance's defaults are the store's (`store.mjs:274-277`, `:234-242`,
  `:284-289`).
  **Evidence:** `tools/review/store.mjs` at the candidate commit (the lines above);
  `node D:\project\.swarm-work\dev\c2-1b\bytes2.mjs` → exit 0 for the file's size.
  **Effect on the requirement:** none. C21-3 asks the text to carry the default each field
  takes; the text now states the store's defaults, not a summary of them.
- **Fact:** "The Reviewer is granted the whole tool (`role-policy.js:155`); only the prose
  forbids the write actions (`skills/roles/reviewer.md:52-54`)" and "The plugin's guard site
  is `role-policy.js:134` ... and :138 (the developer and tester denial)".
  **Correction:** the grant is at `role-policy.js:24`; the board sentence is
  `skills/roles/reviewer.md:55-57`; the Reviewer's guard is `role-policy.js:169-177` and the
  developer and tester denial is `role-policy.js:181`.
  **Evidence:** `role-policy.js` at the candidate commit (`:24`, `:44`, `:169-177`, `:181`).
  **Effect on the requirement:** none; the C-2.1 round moved these lines when it made the
  guard read the call's arguments.
- **Fact:** "The Reviewer's checks live in `test/reviewer-tools.test.mjs` (65 checks in the
  suite). The two weak ones are the queue-count check at :218-220, which the 'names the
  queue exactly once' check already implies, and the list-operation check at :226-228, which
  the board sentence's '(`list` or `get`)' already satisfies."
  **Correction:** at the base commit `b645842` the suite held 65 checks; the weak
  queue-count check is at :222-223 (`check('the shipped reviewer role skill names the queue',
  flat.includes('swarm_review'))`), the four-operations word-presence loop is at :226-228, and
  the weak list check is at :231-232 (`flat.includes('`list` returns every item')`). The
  follow-up's suite holds 87 checks.
  **Evidence:** `git show b645842:test/reviewer-tools.test.mjs` (307 lines) — the lines above;
  `node test\run.mjs --only reviewer-tools` → exit 0, 87 checks.
  **Effect on the requirement:** none. The two weak checks are gone; the C-2.1 round replaced
  them with a table of the clause that carries each rule.
- **Fact:** "`role-policy.js` is a shipped module (168 lines, `apply` at :130-168)".
  **Correction:** the module is 211 lines and `apply` runs :165-211.
  **Evidence:** `test/fixtures/health-baseline.json` at the candidate commit (the row
  `role-policy.js`: lineSpan 211, longestFunction `apply` 47 lines at :165);
  `cmd /c "node test\run.mjs --only module-coverage"` → exit 0.
  **Effect on the requirement:** none; the baseline row was re-recorded by the C-2.1 round.
