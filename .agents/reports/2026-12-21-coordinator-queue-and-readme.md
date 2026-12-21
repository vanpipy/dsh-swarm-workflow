# Coordinator queue duties, board closure and the README — the C-3 round report

The round `coordinator-queue-and-readme` makes the Coordinator's prompt name the review
queue and say who closes a board row, makes the shipped README describe what the
primitives and presets really do, gives the four-preset guidance one severity vocabulary
and one home per duplicated rule, and tightens the prompt budget so recorded counts are
equalities. The requirement of record is
`.agents/requirements/coordinator-queue-and-readme.md` (C31-1..C31-8), committed before
the round's lane was dispatched as `51ec17f036462eba167bf1f2515c39c4c281542b`. Its
amendment after independent review is part of the round and is recorded below.

The Developer lane `plugin-dev-c3` was stopped by the host before it committed and left no
closing message. The Coordinator implemented C-3 directly on
`feature/coordinator-queue-and-readme`. The first candidate,
**`07819b933886d807fca8bb4d84d1c038f755c1d9`** (parent `51ec17f0`, base `main` at
`b67f1a369fd58226f4af65424ed9adce2f931dce`), went to the independent Reviewer and Tester.
They reported two material defects in it. The Coordinator amended the requirement and the
candidate; the amended candidate, which this report records as the round's result, is
**`cea8a08c563b470799fa511ebe8090d0f1eb5bd7`** (parent `07819b9`, 7 files, +135/-43).
Against the base the two candidates touch 15 files, +769/-151. Five untracked
`.agents/scratch/c3-*` files left by the stopped lane were not committed and are not part
of either candidate.

## Delivered

### C31-1 — the Coordinator's prompt names the queue once

`swarm-prompt.md` has the subsection `### The review queue and the board` inside
`## Receiving and integrating work`. It names `swarm_review` exactly once and says what
the Coordinator does with it: `scan` finds requirement sets and reports with no item,
`show` reads an item's claims and findings, `record` moves an item to `accepted`; the
Reviewer records its own verdict and may not pass `accepted`. The wording follows the
four operations and the capability boundary in `tools/review/item.mjs:17` and the item
states, without restating the Reviewer's own role file. The queue and board sentences were
unchanged by the amendment.

### C31-2 — the board-closure policy is in the prompt

The same subsection states that a delegated lane is not a team member, so its board
write is refused; the Coordinator closes every row it opened; a lane reads its own row
with `swarm_task` (`list` or `get`) and reports its row id; when the read is refused, it
asks the Coordinator for the task text. That is the user's decision A from the board
drift analysis and the behaviour enforced by `index.js:2063` (a non-member's write is
refused) and `index.js:1979`, `:1898-1903` (board read and operations).

### C31-3 — one home per duplicated rule, measured without headings

The worker handoff owns the skill discovery rule. Before the round the sentence "Before
you plan, follow the worker handoff's skill discovery rule." stood in **three** role
skills: developer, reviewer and tester. The first candidate found only two of them: the
repository's `sentences()` split on punctuation and treated heading lines as ordinary
text, so it glued the Reviewer's heading to the sentence below it and undercounted the
copies. The Reviewer caught the surviving verbatim copy; the Tester's independent
measurement exposed the same mechanism. The amendment corrects both the shipped text and
the oracle:

- `skills/roles/developer.md:14` reads "Follow the worker handoff's skill discovery rule."
- `skills/roles/tester.md:15` reads "Apply the worker handoff's skill discovery rule."
- `skills/roles/reviewer.md:14` reads "Use the worker handoff's skill discovery rule as you
  plan." Its former verbatim copy is gone. The three short pointers are distinct, each
  under the sentence threshold and each leaving the pinned phrase "worker handoff's skill
  discovery rule" in place. `test/reviewer-tools.test.mjs` keeps the same check name and
  now pins the Reviewer's new pointer.
- `test/lib/prompt-budget.mjs:146-166`: `sentences()` normalises CRLF, skips YAML front
  matter (only when the first line is exactly `---` and a closing `---` follows), drops
  ATX heading lines matching `^ {0,3}#{1,6}([ \t]|$)`, then splits the remaining text.

The corrected measurement is: the seven shipped prompt files hold **0** duplicated
paragraphs and **0** duplicated sentences. Corpus-wide there are 2 duplicated paragraphs
(1,000 B over every occurrence / 681 B after the first) and 10 duplicated sentences
(3,319 B / 2,353 B). The earlier recorded sentence group `35502f8c` ("How to use this
file The active role prompt …") was 21 bytes of heading glued to a sentence. The true
sentence, recorded as `05a8ee6c`, is shared by the five
`skills/swarm-engineering/languages/*.md` files. It predates the round, lies outside the
seven shipped files and outside this round's ownership; the same oracle bug had hidden
it. It is now recorded truthfully and those five files were not edited.

`test/lib/prompt-budget.mjs` compares every recorded number with the measurement by
**equality**, not only a ceiling: per-file bytes, totals, each aggregate duplicate figure
and each recorded duplicate group's occurrences, all-occurrence bytes, after-first bytes
and files. Growth still reports the older "grew to"/"cost"/"did not record" messages; a
recorded figure that is looser or staler than the measurement also fails. This closes the
case where a stale or looser recorded number passed. `test/prompt-budget.test.mjs` grew
from 7 checks at the base to **13**. Their names are: (1) "the corpus the repository
ships is inside the recorded budget"; (2) "the corpus the checker measures is the
corpus the budget records"; (3) "the corpus root seam points the checker at another
corpus"; (4) "a file that grows is refused"; (5) "a corpus that grows is refused";
(6) "a sentence copied into another file is refused"; (7) "a duplicated sentence
restored into the seven shipped files is refused" — Fault D, restoring the old literal
into developer and tester **and** directly under the Reviewer's heading (one group,
3 occurrences, 3 files, 66 B each); (8) "a sentence written directly under a heading is
measured without the heading" — new in the amendment; (9) "a recorded duplicate group
with a stale occurrence count is refused"; (10) "a recorded duplicate group with a stale
byte count is refused"; (11) "a recorded byte count that is larger than the measurement
is refused" — the loose corpus per-file ceiling; (12) "every duplicate the corpus holds
is recorded in the budget"; (13) "the seven shipped prompt files hold no duplicated
sentence". The suite has no separate fault or named check for an after-first byte count,
a corpus total or a shipped-side total: those equalities are enforced in the library and
exercised through the general shipped-budget checks, but are not individually isolated
(the Reviewer's non-blocking F4). Fault G's inaccurate rationale comment was corrected.

### C31-4 — the README says what is true

- Opening (`README.md:6-8`): only the role prompts and the role skills are chosen by a
  preset. The `swarm_*` tools are registered globally, so every session reaches them, and
  the plugin's skills are synchronised on every prompt render. Source: `index.js:2976-3012`
  (global registration), `:3073` (skills sync in the prompt callback), `:3086-3087` (the
  role is resolved per Agent).
- Reviewer paragraph (`README.md:169-178`): the Reviewer's allow-list is read, grep, glob,
  skill, swarm_skills, swarm_review, swarm_graph and swarm_task; its one write is
  recording a review item under `.agents/reviews/` through `swarm_review`; board writes
  are refused; write tools are still disabled in its preset. The Developer and Tester are
  denied the three queue tools. Source: `role-policy.js:16-25`, `:40-49`, `:169-182`.
- Primitives table (`README.md:195`, `:198`): the `swarm_task` row says the Coordinator
  owns board writes and closes every row it opened, that a delegated lane reads its own
  row and reports the row id, and that a non-member write is refused; the `swarm_review`
  row says the Reviewer records its claim and findings (one item, never `accepted`) and
  the Coordinator uses `scan`, `show` and `record` to accept.

The amendment did not change the README. The word "never `accepted`" states the role norm
the prompt also states; it is not enforced by the role guard in code (see Decisions and
limits).

### C31-5 — the byte budget

Every recorded byte is measured on the LF form of the text. The fixture
`test/fixtures/prompt-budget.json` was re-recorded from the corrected measurement (round
`coordinator-queue-and-readme`, updatedBy `Coordinator (C-3 round)`, updatedAt
`2026-12-21`); its recorded per-file and total values equal the final measurements.

| Shipped prompt file | Before the round (B) | Final candidate (B) | Change (B) |
| --- | ---: | ---: | ---: |
| `swarm-prompt.md` | 5,958 | 5,950 | −8 |
| `prompt-overlay.md` | 4,990 | 4,989 | −1 |
| `worker-prompt.md` | 3,918 | 3,918 | 0 |
| `skills/roles/coordinator.md` | 4,754 | 4,754 | 0 |
| `skills/roles/developer.md` | 2,749 | 2,732 | −17 |
| `skills/roles/reviewer.md` | 2,908 | 2,900 | −8 |
| `skills/roles/tester.md` | 2,701 | 2,683 | −18 |
| **Seven shipped files** | **27,978** | **27,926** | **−52** |
| Corpus, 21 files | 162,907 | 162,834 | −73 |

`skills/swarm-engineering/reviewer.md` (not one of the seven role files) falls from 5,388
to 5,367 B (−21). The Coordinator prompt pays for the new queue and board sentences by
tightening existing prose — −8 B net after the new sentences — without removing a duty or
a pinned phrase. The overlay pays for its rewording with two small cuts. The Reviewer role
file's new short pointer is 8 B shorter than the verbatim duplicate it replaces; the
first candidate had left that file untouched. The three candidate checkouts measured
(LF-normalised): base seven 27,978 B; first candidate 27,934 B; final 27,926 B. Corpus:
162,907 → 162,842 → 162,834 B.

### C31-6 — the round's checks are proved red on copies outside the repository

The final candidate was exported with `git archive` to
`D:\project\.swarm-work\lead\c3-red2\base` (518 files, outside the repository). The driver
`D:\project\.swarm-work\lead\c3-red2\prove.mjs` copies that snapshot under
`D:\project\.swarm-work\lead\c3-red2\mutants\`, mutates one thing per copy and runs the
owning suite with `node`; its record is `c3-red2\red-proofs.json` (also `prove.log`).
Nothing was mutated inside the repository. Both control runs exited 0 before any mutant;
all twenty mutants exited 1 and the named check was among the failing checks. All twenty
proofs were rerun against the **amended** candidate; the earlier record in
`D:\project\.swarm-work\lead\c3-red\red-proofs.json` belongs to the superseded first
candidate `07819b9` and is not the evidence for the final tip.

| Proof | Req. | Owning suite | Mutation in the copy | Exit | Failing check (name) |
| --- | --- | --- | --- | ---: | --- |
| CONTROL | — | `test/coordinator-queue.test.mjs` | none | 0 | — |
| CONTROL | — | `test/prompt-budget.test.mjs` | none | 0 | — |
| R01 | C31-1 | coordinator-queue | queue wording "scan lists" instead of "finds" | 1 | C31-1 the Coordinator prompt names the review queue once and states its duties |
| R02 | C31-1 | coordinator-queue | a second mention of `swarm_review` appended | 1 | C31-1 the Coordinator prompt names the review queue once and states its duties |
| R03 | C31-2 | coordinator-queue | closure sentence no longer says every row is closed | 1 | C31-2 the Coordinator prompt states who closes the board row and how a lane reads it |
| R04 | C31-4 | coordinator-queue | old preset-gating claim restored | 1 | C31-4 the README says what is preset-gated and that the primitives and skills load globally |
| R05 | C31-4 | coordinator-queue | old restricted-Reviewer paragraph restored | 1 | C31-4 the README lists the Reviewer's real tools, its one queue write and its refused board writes |
| R06 | C31-4 | coordinator-queue | old unqualified `swarm_task` row restored | 1 | C31-4 the README primitives table says who updates the board and the review queue |
| R07 | C31-7 | coordinator-queue | overlay paragraph with a fourth severity restored | 1 | C31-7 the overlay classifies findings with exactly the three queue severities and scopes out-of-scope as scope |
| R08 | C31-7 | coordinator-queue | craft reviewer scope statement replaced by a fourth bold severity label | 1 | C31-7 the craft reviewer classifies findings with exactly the three queue severities and scopes out-of-scope as scope |
| R09 | C31-7 | coordinator-queue | one paragraph appended to the overlay (grows it to 5,059 B) | 1 | C31-7 neither the overlay nor the craft reviewer grew beyond its pre-round bytes |
| R10 | C31-8 | coordinator-queue | one literal row made stale in the corpus, header untouched | 1 | C31-8 the pinned-literal corpus is the generator's current output |
| R11 | C31-8 | coordinator-queue | header count changed 279→278, 201→200, rows untouched | 1 | C31-8 the pinned-literal corpus is the generator's current output; C31-8 the pinned-literal header agrees with the generator counts and the rows the file holds |
| R12 | C31-5 | prompt-budget | a line added to `worker-prompt.md` in the shipped corpus copy | 1 | the corpus the repository ships is inside the recorded budget; the corpus the checker measures is the corpus the budget records |
| R13 | C31-3 | prompt-budget | the library's refusal of a grown duplicate is removed | 1 | a duplicated sentence restored into the seven shipped files is refused |
| R14 | C31-3 | prompt-budget | recorded-group occurrence equality disabled in the library | 1 | a recorded duplicate group with a stale occurrence count is refused |
| R15 | C31-3 | prompt-budget | recorded-group all-occurrence byte equality disabled in the library | 1 | a recorded duplicate group with a stale byte count is refused |
| R16 | C31-5 | prompt-budget | corpus per-file equality removed, shipped-side equality kept | 1 | a recorded byte count that is larger than the measurement is refused |
| R17 | C31-3 | prompt-budget | the duplicated worker-handoff sentence restored in the developer and tester role files | 1 | the seven shipped prompt files hold no duplicated sentence (also the budget's shipped-duplicate checks) |
| R18 | C31-3 | prompt-budget | the heading-skipping line removed from the copy's oracle (heading-blind regression) | 1 | a sentence written directly under a heading is measured without the heading |
| R19 | C31-3 | prompt-budget | the same heading-blind regression in the copy's oracle | 1 | a duplicated sentence restored into the seven shipped files is refused (the restored Reviewer copy is glued to its heading, so the strengthened three-occurrence assertion fails) |
| R20 | C31-3 | reviewer-tools | the Reviewer pointer shortened so the amended pinned phrase is absent | 1 | the reviewer role skill follows the skill discovery rule |

R12–R19 are self-proofs of the budget suite itself: the library or a corpus copy is
mutated so the named behavioural check must go red; the unmutated control is green. R18
and R19 mutate the same line for two distinct changed checks. R20 proves that updating the
pinned phrase in `test/reviewer-tools.test.mjs` did not turn its check into one that cannot
fail. The Tester's independent mutation evidence is in the verdicts below.

### C31-7 — one severity vocabulary

`prompt-overlay.md` classifies findings as exactly **blocking**, **material** and
**non-blocking**, and says "Out of scope is not a severity: it is unrelated to the
change." `skills/swarm-engineering/reviewer.md` §7 uses the same three ("Use these three
only.") and ends "Out of scope is unrelated work, not a severity." The queue in
`tools/review/item.mjs:23`, `:38` accepts only those three; the Reviewer role file already
carried them. Neither edited file grew: overlay 4,990 → 4,989 B (two small cuts paid for
the rewording), craft reviewer 5,388 → 5,367 B. The two checks are anchored on the
classification paragraph and the §7 list respectively, so restoring a fourth bold
severity fails the check named for its file. The amendment did not change these files.

### C31-8 — the pinned-literal corpus is the generator's own output

The fresh generator reported **271 rows, 75 present in shipped prompt and skill files,
196 not found** against the committed file whose header claimed 276 rows / 79 present /
197 not found. After the round's tests were final, `node .agents/pinned-literals.mjs
--write` exited 0 and wrote **279 rows, 78 present, 201 not found**. The suite compares
the committed corpus with the generator's stdout, parses the header it prints, and
requires the header counts to equal both the generator and the rows the file holds. The
counts moved because the round changed both the shipped prompt text and the literals the
suites assert; the before/after figures are measurements of the generator, not an
attribution of each row to a cause. The amendment changed the Reviewer's pinned pointer,
so the corpus was regenerated once more after the final tests: it again reports the
same 279 / 78 / 201 counts, and the committed file is byte-equal to the generator's
output. R10, R11 and R20 prove that the corpus checks and the updated pin can fail.

## Verification

### Coordinator's own runs at the final candidate `cea8a08`

- `cmd /c "node test\run.mjs > D:\project\.swarm-work\lead\c3\candidate-r2-full.log 2>&1"`
  at `cea8a08c563b470799fa511ebe8090d0f1eb5bd7`: **exit 0**, "39 test suites, 2234 checks
  executed", "ALL SUITES PASSED (39 suites, 2234 checks)". The base had 38 suites and 2218
  checks; the new `coordinator-queue.test.mjs` contributes 10 checks and
  `prompt-budget.test.mjs` moves from 7 to 13. The first candidate's full run at
  `07819b9` was exit 0 with 39 suites and 2233 checks; the one-check difference is the
  added named heading check.
- Targeted runs (`--only`) over the prompt, craft, README, registration, runner and host
  suites: exit 0; the budget suite 13 checks, the new suite 10 checks,
  `reviewer-tools.test.mjs` 87 checks with the updated pinned pointer.
- `node .agents/pinned-literals.mjs --write` at the final tests: exit 0; a fresh generator
  run prints header 279 / 78 / 201 and matches the committed corpus.
- Red proofs at `cea8a08`: control ×2 exit 0; R01–R20 exit 1 with the named check among
  the failing checks; record in `D:\project\.swarm-work\lead\c3-red2\red-proofs.json`,
  driver `prove.mjs`, log `prove.log`.

### Independent verdicts

#### First candidate `07819b9` — reports that led to the amendment

- **Reviewer `plugin-review-c3` (static; nothing executed or written): ACCEPT WITH
  RESERVATIONS.** No blocking defect. **F1 material:** the old sentence survived verbatim
  in `skills/roles/reviewer.md` and the duplicate oracle was blind to it, so C31-3's
  ownership clause was only partly realised. **F2 material, procedural:** one edited file
  (`test/run.mjs`) lay outside the literal write scope. Non-blocking: **F3** inaccurate
  rationale comment on the Fault G check; **F4** several new equality branches had no
  falsifying proof of their own; **F5** the README queue-ownership wording is a role norm,
  not an enforced refusal; **F6** the Coordinator prompt compression thinned several
  words/qualifiers.
- **Tester `plugin-test-c3` (independent detached worktrees; no edit to the repository or
  shared files): COMPLETE.** T0–T9 reported; candidate full suite exit 0, 39 suites / 2233
  checks, base b67f1a3 38 suites / 2218 checks; an independent arithmetic script built
  only on Node built-ins matched the candidate's recorded numbers; the rendered
  Coordinator prompt was inspected; 28 independent mutation cases (13 coordinator-queue
  CQ01–CQ13, 15 prompt-budget PB01–PB15) each exited non-zero with the intended named
  check, plus four checker-sensitivity proofs. Its non-blocking observations: the role
  norm "may not pass `accepted`" is not technically enforced (the tool's enum and store
  accept the value; the guard names tools); and the stale-group diagnostic is correct
  but does not print the differing after-first byte number. Its candidate measurement of
  the corpus was made with the repository's own oracle, whose heading blind spot was
  then exposed by the Reviewer's F1 and by the Tester's restore experiment; the corrected
  oracle and the final figures are those recorded above.

The Coordinator upheld F1 and F2, did not accept `07819b9` as the round's result, and
recorded the disposition in the requirement's amendment section. F3 was fixed in code
and comment. F4 is a non-blocking improvement that remains open (see below). F5 is
accepted as a documented limitation. F6 was accepted: no hard rule, pinned promise or
owned phrase was lost.

#### Final candidate `cea8a08` — delta verdicts

- **Reviewer `plugin-review-c3` delta re-review (static; nothing executed or written).**
  **F1 — CLOSED**: the Reviewer role file carries the distinct short pointer, the old
  literal is gone from the shipped files, the amendment records the corrected fact and
  the strengthened acceptance. **F2 — CLOSED by explicit scope waiver**: the amendment
  authorizes the one-line runner registration and the header plus one pinned phrase in
  `test/reviewer-tools.test.mjs`, and the Reviewer found no other changed surface beyond
  the evidence read. The corrected oracle is judged correct for the 21-file corpus; the
  old `35502f8c` block is corroborated as the five language files' sentence with the
  heading text glued in front, and swapping it for `05a8ee6c` explains the new fixture
  exactly. Fault D and the new named check are judged discriminating. C31-1, C31-2,
  C31-4, C31-7 and C31-8 hold; C31-3 and C31-5 hold as amended. **F7 — material
  (evidence, not code):** at the time of that re-review the round report and
  `c3-red\red-proofs.json` still described `07819b9`, had no proof entry for the new
  named check, and did not record the amended figures; the Reviewer held unconditional
  acceptance until the proofs were rerun at `cea8a08` and this report rewritten. **Delta
  verdict: ACCEPT WITH RESERVATIONS**, the single outstanding material item being F7.
  Non-blocking: prior **F4** remains open (the shipped-side/total equality branches and
  the per-group after-first/files comparisons still lack isolating fault injections);
  the oracle's robustness limits listed below are recorded.
- **Tester `plugin-test-c3` delta verification (independent detached worktrees at
  `cea8a08`; no edit to production code, tests or the shared checkout): completed, no
  blocking or material defect found against the reviewed requirements.** The amended
  candidate "satisfies the reviewed C31 delta". T0–T9:
  - **T0 revision — PASS.** Shared checkout and both tester worktrees reported
    `cea8a08c563b470799fa511ebe8090d0f1eb5bd7`; `git diff --name-status 07819b9 cea8a08`
    returned exactly seven files (Reviewer role skill, requirement, pinned corpus,
    fixture, oracle, prompt-budget test, reviewer-tools test) and no other production
    file changed.
  - **T1 control suites — PASS.** Full suite at the candidate: exit 0, 39 suites / 2,234
    checks, "ALL SUITES PASSED", 185.9 s, no skipped or failed markers. Parent `07819b9`
    measured 39 / 2,233; the net increase is the one new prompt-budget check.
  - **T2 bytes and duplicates — PASS.** An independent census importing only Node
    built-ins matched every recorded figure: corpus 162,834 B across 21 files; seven
    shipped files 27,926 B; Reviewer role 2,900 B LF-normalised (raw CRLF file 2,957 B);
    all 21 per-file values and both totals. It found 12 duplicate groups, all matching
    recorded kind, label, files, occurrences and both byte accountings: paragraphs
    2 / 1,000 B all occurrences / 681 B after first; sentences 10 / 3,319 B / 2,353 B.
    Shipped paragraph and sentence duplicate totals are zero; rowMismatch=0,
    unrecorded=0, recordedNotMeasured=0.
  - **T3 rendered Coordinator prompt — PASS for the unchanged delta, carried forward.**
    Prompt, overlay and queue/board sentences are unchanged from `07819b9`, where the
    Tester inspected the actual composed text: `swarm_review` occurred once and both
    clauses appeared verbatim. The delta full suite passed coordinator-queue 10 and
    render-prompt 28 checks; the manual rendered-text inspection was not repeated.
  - **T4 README and Reviewer guidance — PASS.** README was untouched by the amendment and
    the first-round evidence carries forward. Reviewer skill line 14 now carries the new
    pointer; the updated reviewer-tools pin passes and restoring the old pointer makes
    that named check fail (DR06). The corrected Fault G comment and test were inspected.
  - **T5 duplicate removal and corrected oracle — PASS.** Zero shipped duplicated
    sentences. Restoring the old literal into all three positions yields one group of 3
    occurrences across 3 files, 66 B each, 198 B all occurrences, 132 B after first.
  - **T6 changed and new checks can fail — PASS.** Seven independent red proofs (below)
    each exit 1; clean targeted control exit 0, 4 suites / 215 checks, 31.6 s.
  - **T7 pins regenerated — PASS.** Fresh generator exit 0, stderr 0 B; independent count
    found header 279 = 78 present + 201 not found, with 279 counted rows = 78 + 201 in
    both committed corpus and fresh output; their trimmed text is equal. `--write` in
    the tester's mutable copy exited 0, left SHA-256 unchanged (`88803816…`) and no diff.
  - **T8 read-only shared checkout — PASS.** Shared HEAD remained `cea8a08…`; porcelain
    showed only the five pre-existing `c3-*` scratch files plus this report, which the
    Tester did not read or create.
  - **T9 cost — recorded.** Delta round approximately 25 tool calls and 7 min 13 s wall
    clock (10:30:52–10:38:05 local); whole session including first round about 30 min.

  The Tester's independent corrected census also re-measured main `b67f1a3`. On main,
  the corrected rules find the legacy role sentence in three files, 66 B each, 198 B
  total, while its own implementation of the old punctuation-only split finds only
  developer and tester, 132 B — independently confirming Reviewer F1. Corrected rules
  find the previously hidden five-language sentence on main: 5 occurrences / 5 files /
  174 B each / 870 B all / 696 B after first; old rules produced the heading-glued
  artefact "How to use this file The active role…", 195 B each. The five language files
  have no diff from main to the candidate. On the candidate the new group is recorded
  under key `05a8ee6c` with those five owners, and the old `35502f8c` artefact and its
  975 B cost are absent from the amended fixture.

  Tester's red proofs on its own external mutable checkout, all mutations restored
  byte-for-byte, ambient TEMP, `node test/run.mjs --only <suite>`: **DR01** actual role
  copies — append the old sentence to developer and tester and restore it directly under
  the Reviewer heading while retaining the amended pointers → prompt-budget exit 1,
  failing "the corpus the repository ships is inside the recorded budget", "the corpus
  the checker measures is the corpus the budget records", "a duplicated sentence
  restored into the seven shipped files is refused", "every duplicate the corpus holds
  is recorded in the budget" and "the seven shipped prompt files hold no duplicated
  sentence". Before the suite ran, the oracle measured the mutated copy as one group
  `a68e4243`, 3 occurrences, 3 files, 198 B all, 132 B after first; internal Fault D
  reports 6 occurrences in DR01 because it injects again into the already-mutated tree,
  so DR07 is the clean sensitivity proof for that assertion. **DR02** the parent's
  fixture restored → exit 1, stale totals and old duplicate rows reported (reviewer
  measures 2,900 / records 2,908; corpus 162,834 / 162,842; shipped 27,926 / 27,934;
  sentence costs 3,319 / 3,424 and 2,353 / 2,437; new `sentence|05a8ee6c` unrecorded;
  old artefact no longer held). **DR03** `05a8ee6c` all-occurrence bytes loosened
  870 → 871 → exit 1, only the first budget check fails with recorded 5 occurrences /
  871 bytes against measured 5 / 870. **DR04** Reviewer role record loosened
  2,900 → 2,901 → exit 1, "skills/roles/reviewer.md measures 2900 bytes, the budget
  records 2901". **DR05** Reviewer skill grows one trailing newline byte → exit 1,
  reviewer 2,901 vs 2,900, corpus 162,835 vs 162,834, shipped 27,927 vs 27,926, plus
  the checker-measured mismatch. **DR06** old pointer restored in place of the new
  Reviewer sentence → reviewer-tools exit 1, sole failing check "the reviewer role
  skill follows the skill discovery rule" reports the expected amended phrase. **DR07**
  checker-only regression replacing `sentences()` with the parent's heading-gluing
  implementation → prompt-budget exit 1; strengthened Fault D fails with groups 1,
  occurrences 2, and the new heading check fails showing
  `"## Bound the review Before you plan, follow the worker handoff's skill discovery
  rule."`; the other failures are cascades from the rebudgeted fixture. Artifacts:
  `D:\project\.swarm-work\plugin-test-c3\logs\delta-red-results.json`,
  `delta-full.log`, `delta-measure-delta-amended.txt`, `delta-pinned-generated.txt`.

  Tester findings: blocking none; material none against the amended requirement;
  non-blocking: no new defect in the delta, the previously accepted limitations remain
  (norm not technically enforced; stale-group diagnostic omits the differing after-first
  byte). NOT CHECKED: it did not read this report or the acceptance-evidence log, so
  the claimed cuts paying for additions and the Coordinator's before/after pin figures
  remain not independently checked; it did not repeat manual rendered-prompt/README
  inspection at `cea8a08` (unchanged paths, suite passed); it did not rerun the full
  base suite during the delta (earlier run at identical main SHA stands); oracle
  boundary inputs beyond the corpus, suite case and own probes were not exhaustively
  enumerated. Skill candidate: none.

#### Closure of F7

F7 concerned stale round evidence, not shipped code. The Coordinator reran every proof
against a fresh archive of `cea8a08` in `D:\project\.swarm-work\lead\c3-red2` (controls
green, R01–R20 red with their named checks) and rewrote this report to the amended
candidate, figures and verdicts. The stale `c3-red` record is retained only as the
history of the superseded first candidate. In a read-only re-check the Reviewer found
F7 **closed** by the refreshed artifact and report, and raised one further material
report-accuracy finding, **F8**: an earlier draft of the C31-3 paragraph listed fault
injections for after-first bytes, corpus total and shipped-side total that the suite
does not contain. The Coordinator replaced that list with the actual 13 check names and
purposes, stated explicitly which equalities are not individually isolated, and
narrowed the F4 limitation wording. The Reviewer's second read-only re-check found
**F8 closed**, with no remaining material inaccuracy and no remaining material finding;
F4 remains non-blocking and disclosed. The Tester's delta verdict above was returned
independently without reading this report. The Coordinator's acceptance rests on the
refreshed evidence; no code changed after the Reviewer's delta review.

## Decisions and limits

- **Implemented by the Coordinator.** The Developer lane stopped before committing; the
  Coordinator wrote both candidates directly and used the independent Reviewer and
  Tester lanes for assessment. The amended implementation was prompted by their findings.
  The Coordinator's checks and red proofs are self-assessment, not independent evidence;
  the independent evidence is the lanes' verdicts above.
- **The first candidate was superseded, not silently patched.** It is `07819b9`; the final
  result is `cea8a08`, whose parent is the first candidate. No force-push or history
  rewrite occurred. The first candidate's partial facts remain in the amendment's
  historical note; the oracle bug it exposed is fixed in the final tree.
- **README was found modified concurrently.** While the Coordinator was editing other
  files in the first implementation pass, `README.md` already held a partial correction
  of the Reviewer paragraph and the two table rows; its writer is unidentified (no other
  lane was running). The Coordinator inspected that diff, refined the `swarm_task` row to
  name who closes rows, verified every statement against `index.js`, `role-policy.js`
  and the shipped tests, and committed the whole README change in the first candidate.
  This report does not claim the README wording was authored solely by the Coordinator.
  No further unexplained change appeared after the first candidate commit.
- **The corrected oracle is metadata-aware, not a general Markdown parser.** It skips
  front matter and drops ATX heading lines; it does not insert a hard sentence boundary
  after a heading, so a sentence following a closing code fence, a table row or
  unpunctuated text could still be glued to that preceding text. It is not fence-aware,
  does not handle Setext headings, and recognises front matter only when the first line
  is exactly `---`. None of these is triggered by the current corpus. The pre-existing
  five-language duplicate it revealed is recorded, not edited.
- **README's queue wording is normative where noted.** "The Reviewer may not pass
  `accepted`" and the board ownership rules are role norms stated in shipped prose. The
  role guard refuses the operations a role's allow-list excludes (including board
  writes), but it does not inspect a `record` call's `state` value and does not
  technically prevent a Reviewer from passing `accepted`. Enforcing that in code is
  outside C-3's write scope; recorded for a later round.
- **Prompt edits are textual.** The new queue and board sentences and the tightened
  paragraphs are verified by the suite, by LF byte measurement and by the rendered
  prompt; no model conversation was re-run to measure behaviour change. The running host
  reflects the edited prompt files at render time and rendered the new Coordinator text
  identically to the candidate.
- **Equality checks are intentionally strict.** Any legitimate future change to a
  recorded count or duplicate group requires re-recording the fixture; a stale or looser
  fixture now fails instead of silently passing. The non-blocking F4 gap is that several
  newly added equalities have no separate isolating fault injection or named suite check.
  Among the unisolated equalities are the new shipped-side per-file check, the
  aggregate duplicate-total checks (group count, all-occurrence bytes and after-first
  bytes), the per-group after-first byte and files checks, and the corpus/shipped totals;
  they are enforced in the library and exercised through the general budget checks
  (R12–R19 cover growth, stale occurrences, stale bytes, loose corpus per-file ceiling
  and the restored duplicate). Any independent mutation evidence from the Tester is
  reported in its verdict below.
- **Pinned literals.** The corpus counts reflect the suites at the final candidate; later
  rounds adding or removing `.includes('…')` literals of eight characters or more must
  regenerate it with `node .agents/pinned-literals.mjs --write`.
- **Not changed.** No shipped JavaScript runtime, `index.js`, `role-policy.js`,
  `tools/**`, `skills/roles/coordinator.md`, `worker-prompt.md`, the language files or the
  health baseline moved. The running host's tool registry was not re-probed for this
  round: it changed no registration. B-1 and B-2 (the Coordinator preset's lane-control
  cognition and the remaining `swarm_child` prompt home) remain for later rounds.

## Files for review

Final candidate `cea8a08` against base `b67f1a3`: `swarm-prompt.md`, `prompt-overlay.md`,
`README.md`, `skills/swarm-engineering/reviewer.md`, `skills/roles/developer.md`,
`skills/roles/reviewer.md`, `skills/roles/tester.md`, `test/fixtures/prompt-budget.json`,
`test/lib/prompt-budget.mjs`, `test/prompt-budget.test.mjs`,
`test/coordinator-queue.test.mjs`, `test/run.mjs`, `test/reviewer-tools.test.mjs`,
`.agents/pinned-literals.txt`, `.agents/requirements/coordinator-queue-and-readme.md`
(with its amendment section). Records commit additions: this report and the round's
ledger row. Not committed: the stopped lane's five `.agents/scratch/c3-*` probes. Proof
artifact outside the repository: `D:\project\.swarm-work\lead\c3-red2\red-proofs.json`.
