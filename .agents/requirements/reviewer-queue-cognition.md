# The reviewer's queue cognition

C-1 made the host accept the `swarm_review` tool: the queue's output schema is now
what the host's own validator takes, the tool is registered in the host's registry,
and the queue's item shape is what `tools/review/item.mjs` writes. What is still
missing is the half that makes the tool usable: the Reviewer preset does not have
the tool, and the Reviewer's own method says nothing about the queue — it names no
queue tool, it offers four severities the queue refuses, it gives one verdict for the
whole review scope where the queue wants one claim per criterion, and it forbids
itself from writing any file while the queue's whole point is the one file the
Reviewer writes.

This round gives the Reviewer preset the queue. It is the Reviewer half of the
parked round: the Coordinator half — the sentence in `swarm-prompt.md`, the
Coordinator's queue duties, the README corrections and the seven-file byte ratchet —
is C-3 and is not in this round.

The requirement ids below are inherited from the parked round's brief so the two
halves keep one numbering. This round owns `C2`, the Reviewer half of `C3`, `C6b`,
`C6c`, `C7` and `C8`.

## The facts this round starts from

- The queue's vocabulary is `tools/review/item.mjs`: `SCHEMA = 'swarm.review/1'`
  (:14), `STATES = ['needs-review', 'in-review', 'changes-requested', 'accepted',
  'stale']` (:17), `VERDICTS = ['met', 'not-met', 'not-demonstrated', 'not-in-scope']`
  (:20), `SEVERITIES = ['blocking', 'material', 'non-blocking']` (:23),
  `SUBJECT_KINDS = ['requirement-set', 'reviewer-report']` (:26).
  `normalizeClaim` (:50-61) returns `{ id, verdict, evidence }` and refuses a claim
  without an id; `normalizeFinding` (:70-85) returns `{ id, severity, summary, open }`
  and refuses a severity outside the three; `normalizeSubject` (:94-106) and
  `normalizeProvenance` (:114-122) fill every field; `normalizeItem` (:133-147) is the
  shape the store writes.
  - source: `git show a54d932:tools/review/item.mjs`
- The tool's own contract, at the current tip: the definition at `index.js:2344`, the
  op enum `['scan', 'list', 'show', 'record']` at :2359, the `root` argument at :2362,
  the `state` property at :2370-2373 (its description says `op=record` needs it), the
  five states at :2372, the four claim verdicts at :2384, the three severities at
  :2402, the top-level `required: ['op']` at :2440, the record branch's
  `required: ['id', 'state']` at :2484, the items branch's `schema: { type: 'string' }`
  at :2476, and the counts node derived from `STATES` with `additionalProperties:
  false` at :2502-2503.
  - source: `git show a54d932:index.js`
- The one write: `op=record` writes exactly one file, `<root>/.agents/reviews/<id>.json`,
  where `<root>` is the argument the caller passes and `<id>` is the base name of the
  file. The lane learns the id from `op=scan` or `op=list` first. `op=scan` writes
  nothing.
  - source: `git show a54d932:tools/review/store.mjs`
- The Reviewer preset today: `role-policy.js:14` holds
  `const reviewTools = new Set(['read', 'grep', 'glob', 'skill', 'swarm_skills'])`;
  :100-102 is the guard that denies every other tool with the message "The Swarm
  Reviewer may only read, search, load, and list skills."; :114-118 is the allow-list,
  `available.filter((name) => reviewTools.has(name))`; :119-121 denies the three
  delegate tools to a subagent. The Reviewer therefore has no queue tool, no board
  read and no graph read today.
  - source: `git show a54d932:role-policy.js`
- The board and the delegated lanes: the Coordinator closes every handoff row it
  opened (the user's decision of 2026-12-20), because a delegated lane is not a team
  member — the plugin's board write refuses for one (`index.js:2060-2063`) and the
  board read refuses when no ancestor is recognised (:1830). A lane reads its own row
  and reports the row id; it never claims, completes or releases a row.
  - source: `git show a54d932:index.js`
- The Reviewer's method today (`skills/roles/reviewer.md`, 2 910 bytes): :9-12 says
  "Do not edit files, run candidate code, or install dependencies"; :36-41 lists four
  severities (blocking, material, non-blocking, **out of scope**); :49 says "State
  pass, fail, or unverified for the review scope"; :54-55 gives the acceptance
  decision to the Coordinator; no sentence names a queue tool.
  - source: `git show a54d932:skills/roles/reviewer.md`
- The byte ratchet: `test/fixtures/prompt-budget.json` records the corpus as 21 files
  and 162 909 bytes and the seven shipped prompt files as 27 980 bytes, with a
  per-file ceiling of 2 910 bytes for `skills/roles/reviewer.md`.
  `test/lib/prompt-budget.mjs` fails when a file grows past its ceiling (:261, :276),
  when a total grows (:263-264, :278-279) and when a duplicated block's group count
  or byte cost grows (:288-295). The new text therefore REPLACES prose inside the
  existing ceilings; it does not append to them.
  - source: `git show a54d932:test/fixtures/prompt-budget.json`
- The role-policy test today: its fake registry (`test/reviewer-tools.test.mjs:73-83`)
  holds only `read`, `grep`, `glob`, `skill`, `swarm_skills`, `write` and `bash`, so a
  grant of the queue tools is invisible to it, and :119-137 pins nothing about the
  denied set beyond `write` and `bash`.
  - source: `git show a54d932:test/reviewer-tools.test.mjs`
- The health baseline: the `role-policy.js` row of
  `test/fixtures/health-baseline.json` (:137-140) records the file's 128 lines and
  the top-level totals record the shipped JavaScript lines. A change to
  `role-policy.js` moves both, so the baseline is re-recorded — the one file this
  round moves beyond its write scope, as C-1 did.
  - source: `git show a54d932:test/fixtures/health-baseline.json`

## C2 the reviewer's queue cognition

`skills/roles/reviewer.md` gains the queue cognition: the four ops and when each is
used; the item's shape and the fields the Reviewer supplies; the four claim verdicts
`met`, `not-met`, `not-demonstrated`, `not-in-scope` and their relation to the
report's own verdicts (pass → `met`, fail → `not-met`, unverified →
`not-demonstrated`, an out-of-scope criterion → `not-in-scope`); the three severities
the queue accepts (`blocking`, `material`, `non-blocking`) beside the report's own
fourth, which stays a report severity and is written into the queue as the claim
verdict `not-in-scope`; the five states and who moves them (the Reviewer passes
`in-review` for a review it completed, or `changes-requested` when it holds a blocking
or a material finding; `accepted` belongs to the Coordinator); the one write it may
make and where it goes; the requirement ids every claim carries; and how it reads
its own board row.

- check: the file names each of the four ops, each of the four claim verdicts, the
  mapping from the report's own verdicts, the three queue severities, the two states
  the Reviewer may pass and the one it may not, the one file it may write, and the
  board read — and a source check fails when any of them is missing.
- source: `skills/roles/reviewer.md`, checked by `test/reviewer-tools.test.mjs` (or a
  new suite in `test/`)

## C3a the tool name appears once in the reviewer's method

The literal `swarm_review` appears once in `skills/roles/reviewer.md`, in the one
sentence that names the queue. The Coordinator half of C3 — the same literal once in
`swarm-prompt.md` — belongs to C-3 and is not in this round.

- check: the number of occurrences of the literal in `skills/roles/reviewer.md` is
  exactly one, and the file names the queue in that one place.
- source: `skills/roles/reviewer.md`

## C6b the reviewer's allow-list, its guard and the denied set

`role-policy.js` gives the Reviewer preset the queue tool, the board read and the
graph read; its guard message names what the preset may now do, including the one
write; and the developer and tester presets are denied the same three tools. The
fake registry of `test/reviewer-tools.test.mjs` holds the three tools, so the grant
is visible to the test, and the guard message is pinned, so the check can fail.

- check: the allow-list holds `swarm_review`, `swarm_graph` and `swarm_task`; the
  guard message names the queue and the one write; the developer and tester presets
  are denied the three tools; the denied set and the guard message agree; and each of
  these fails when the change it names is undone in a copy.
- source: `role-policy.js:14`, `:100-102`, `:114-121`, checked by
  `test/reviewer-tools.test.mjs`

## C6c the shipped prompt names the queue

The shipped prompt names `swarm_review` in the reviewer's role skill. The
coordinator prompt's half of this requirement belongs to C-3.

- check: the literal is present in `skills/roles/reviewer.md`.
- source: `skills/roles/reviewer.md`

## C7 the byte ceiling

The seven shipped prompt files stay at or below 27 980 bytes and
`skills/roles/reviewer.md` stays at or below its own 2 910-byte ceiling. Every
addition is paid for by a cut of at least the same size, and the report names each
cut. If a required sentence cannot be written inside the ceiling, say so and propose
the cut instead of exceeding it.

- check: the ratchet suite passes; the report gives the per-file before and after
  table, the total before and after, and names every cut.
- source: `test/fixtures/prompt-budget.json`, `test/lib/prompt-budget.mjs`,
  `node test/run.mjs --only prompt-budget`

## C8 the round leaves the tree green

`node test/run.mjs` exits 0 with no skipped arm, and the health baseline is
re-recorded with `updatedBy`, `updatedAt` and `previous` for the moved module.

- check: the suite exits 0, the arm list shows no skipped arm, and the baseline's
  `role-policy.js` row matches the measured file.
- source: `test/run.mjs`, `test/fixtures/health-baseline.json`

## The write scope of this round

The round writes `skills/roles/reviewer.md`, `role-policy.js`,
`test/reviewer-tools.test.mjs`, any new suite under `test/`, the round's report under
`.agents/reports/`, the lane's scratch notes under `.agents/scratch/`, and the
pinned-literal corpus under `.agents/` when the shipped prompt files change. Two files
outside that scope had to move: `test/fixtures/health-baseline.json`, which the
module-coverage gate forces the round to re-record, and
`test/fixtures/specialization-llm.mjs`, whose recorded Reviewer tool list the grant
necessarily changes; the reason for each is recorded here and in the report.

Out of scope: `index.js`, `client.js`, `package.json`, `cordis.patch.yml`,
`prompt-overlay.md`, `swarm-prompt.md`, `worker-prompt.md`,
`skills/roles/coordinator.md`, `skills/roles/developer.md`,
`skills/roles/tester.md`, everything under `skills/swarm-engineering/`,
`skills/workflow/`, `craft/`, `locale/` and `tools/`, and the `.agents/ledger.md`
row, which the Coordinator writes.
