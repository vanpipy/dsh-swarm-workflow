# Requirements — the round's own economics (work item: `round-economics`)

Work item: a round in this repository costs far more than the change it delivers. This
round ships the three instruments that make the *next* rounds cheap and adopts the four
rules that make the *dispatch* cheap. It changes no shipped behaviour: everything it adds
lives under `test/`, so the shipped module set, the health baseline and the seven shipped
prompt files stay exactly as they are.

The request behind the round (user, 2026-12-20): land R1–R8 before continuing the
`swarm_child` / `swarm_review` prompt round.

## The facts the round starts from, measured rather than assumed

The cost of the paused round (`feature/prompt-preset-align`, base `0f08622`):

- the Developer lane ran 312 minutes and 1 278 tool calls, and wrote 39 scratch files
  (27 `.mjs` probes and 12 `.txt` captures) into the repository;
- 17 of those probes answered ONE question — how much the shipped prompt and skill files
  duplicate each other — and 10 rebuilt the host oracle;
- the facts were handed over in a chat message and a file outside the repository, so the
  lane re-derived them and reached a different number: its corpus header says "264 lines"
  where the measurement says 237 rows / 263 lines;
- the host-oracle rebuild occupied 18:37–20:01 and the prompt-measurement loop
  15:33–20:47; in 312 minutes the lane made 3 `apply_patch` calls for a 10-line change;
- the lane wrote no commit. Its work is parked outside the repository.

The cost of the suite, measured per suite (`node test/run.mjs`, 184.9 s for 35 suites,
each in its own process):

| suite | seconds | suite | seconds |
| --- | --- | --- | --- |
| style-check | 39.5 | review-queue | 3.7 |
| skills | 30.2 | style-report | 3.3 |
| eval-runner | 28.7 | lsp-go | 3.1 |
| lsp-java | 26.1 | task-graph-cli | 2.2 |
| lsp-provider | 25.3 | lsp-python | 2.0 |
| workflow-skills | 13.0 | everything else | 0.2 – 1.3 |

The five slowest suites are 149.8 s, 75 % of the whole run. The five suites this round
can fail are worth 1.1 s, 31.3 s with `skills.test.mjs`. This session ran the full suite
120 times (6.2 h) and single suites 138 times.

The cost of the reading: 833 reads over 61 files (13.7 reads per file); `index.js` was
read 162 times, `role-policy.js` 41, `test/prompt-dedup.test.mjs` 34, `swarm-prompt.md`
32, `skills/roles/coordinator.md` 32, `cordis.patch.yml` 31.

The cost of the records: 267 records in `.agents/` weigh 4 783 746 B against 16 972 lines
of shipped JavaScript; the average requirement file is 9.4 KB and the average report
22.8 KB.

The host's schema rule, which the plugin's own suite cannot reach today:

- the host rejects any JSON-schema node whose `additionalProperties` is not a boolean
  (`dsh-tools/src/json-schema.ts:221-222`; `assertSupportedJsonSchema` at
  `src/json-schema.ts:385`);
- the host's registry validates a definition when it is registered: `ToolEntries.register`
  calls `assertToolDefinition`, which calls `assertSupportedJsonSchema(output.schema)`
  (`dsh-tools/lib/shared-DQyaYz78.js:813`, `:693-701`);
- the plugin's `swarm_review` declares `counts.additionalProperties: { type: 'number' }`
  (`index.js:2497-2501`) inside its output schema, so the host refuses that registration
  and the tool is missing from the live registry. The plugin's own suite cannot see it,
  because it asserts against a fake host (`test/host-runtime.test.mjs:176-180`).

Where the host's own code lives: `D:\software\dsh\resources\app.asar` (243 496 048 B).
Its header holds `dsh/node_modules/@deepseek-ai/` with 380 packages; the runtime import
closure of `dsh-tools` is 14 of them (measured by hand from those packages' own
import statements; the oracle's walk is a scoped approximation of it - see R1)
(`cordis`, `cordis-plugin-include`,
`cordis-plugin-loader`, `cosmokit`, `dsh-brand`, `dsh-error`, `dsh-llm`, `dsh-scope`,
`dsh-timeout`, `dsh-tools`, `dsh-typert-protocol`, `dsh-util-crypto`, `dsh-util-values`,
`schemastery`). `dsh-tools` ships `lib/index.js` (39 358 B), `lib/shared-DQyaYz78.js`
(80 498 B) and `lib/pipeline.js`; the last one exports `NativeToolRegistry`,
`AgentToolRegistry`, `ToolEntries` and `ToolStep`.

The prompt corpus, measured with the definitions this round writes down (LF-normalised
UTF-8 bytes; a paragraph is a blank-line-separated block with collapsed whitespace of at
least 100 characters; a sentence is a split on `/(?<=[.!?])\s+/` — look-behind with no
capturing group, because `String.split` keeps the separator when the pattern captures —
with collapsed whitespace of at least 60 characters; a duplicate is one normalised block
that occurs in two different files; the byte cost of a duplicate block is the bytes of
every occurrence after the first):

- the corpus is 21 files: `prompt-overlay.md`, `swarm-prompt.md`, `worker-prompt.md`,
  `craft/craft-notice.md`, `skills/roles/*.md` (4), `skills/swarm-engineering/*.md` (4),
  `skills/swarm-engineering/languages/*.md` (5), `skills/workflow/*.md` (4) — 162 909
  bytes in total;
- the seven shipped prompt files (`prompt-overlay.md`, `swarm-prompt.md`,
  `worker-prompt.md`, `skills/roles/*.md`) hold 27 980 bytes;
- the corpus carries 2 duplicated paragraphs (1 000 wasted bytes) and 11 duplicated
  sentences (3 622 wasted bytes); the seven shipped prompt files carry 0 duplicated
  paragraphs and 1 duplicated sentence (132 wasted bytes): "Before you plan, follow the
  worker handoff's skill discovery rule." in `skills/roles/developer.md`,
  `skills/roles/reviewer.md` and `skills/roles/tester.md`.

Two accountings of the same corpus, both recorded in the budget fixture: the corpus-wide
figures above count EVERY occurrence of a duplicated block, the first one included, while
the definition above counts the occurrences after the first — under that definition the
corpus-wide figures are 681 wasted bytes over 2 paragraphs and 2 569 wasted bytes over
11 sentences. The seven-file figure (132 wasted bytes over one duplicated sentence) counts
the occurrences after the first and is the same under both accountings, because the
duplicated sentence occurs once in each of the three files.

The shipped-module rule this round must not disturb: `test/module-coverage.test.mjs`
measures the JavaScript files under `package.json`'s `files` list and excludes the
`test/` subtree ("a test is not a module"), so every file this round adds under `test/`
is outside the health baseline.

## R1 — the host's own oracle is shipped in the repository

`test/lib/host-oracle.mjs` extracts the host's packages out of the installed `app.asar`
and drives the host's own code, so a lane measures against the host instead of writing
its own probe. It answers one question: does the host accept what this plugin ships?

- it reads the asar header, finds `dsh/node_modules/@deepseek-ai/`, computes a SCOPED
  import closure of `@deepseek-ai/dsh-tools` from the packages' own import statements
  (the entry files only; the relative and the absolute specifiers skipped; the
  dependency metadata of every visited package except the host package, one level
  deep) and extracts exactly that set - a scoped approximation of the runtime import
  closure measured above, not the runtime import closure itself - into a temporary
  `node_modules/@deepseek-ai/<name>` layout — the layout the host's own packages need,
  because their import statements are scoped — and imports
  `@deepseek-ai/dsh-tools/lib/index.js` and `@deepseek-ai/dsh-tools/lib/pipeline.js`
  from it. A package that is imported but not extracted is the failure this round's
  earlier attempt hit: `Cannot find package '@deepseek-ai/dsh-scope'`;
- it runs the host's own `assertSupportedJsonSchema` over every schema this plugin
  ships — the `parameters` of every built tool definition and the `output.schema` of
  every one of them — and reports every violation with the path of the offending node;
- it drives the host's own `NativeToolRegistry` (from `lib/pipeline.js`): it registers
  every built tool definition and reports which registration the host refuses and why;
- the oracle reads the installed host. When no host is found it says so and the suite
  that uses it reports `SUITE ARM: host oracle = SKIPPED (no installed host found on
  this machine)`, so a run that did not measure never reads as a run that verified.

- check: a new suite drives the oracle over the built tool definitions and holds the
  host's complaints to a RECORDED BASELINE in both directions — every complaint the host
  makes today must still be reported, and a complaint that appears without being
  recorded fails the suite. The baseline is a record of known host complaints, not a
  claim that the plugin is clean: the host still refuses `swarm_review` today, for the
  `counts.additionalProperties` node at `index.js:2497-2501`, and fixing that node is
  not this round's work. A fault injection puts the shape the host rejects — an
  `additionalProperties` that is not a boolean — back into the `swarm_review` output
  schema and the suite goes red with the host's own message; a second injection replaces
  that node with `additionalProperties: false` and the suite goes red because a
  recorded complaint disappeared without the baseline being re-recorded. The injected
  tree is a copy outside the repository; the repository's own `index.js` is not edited
  by the injection.
- source: `test/lib/asar.mjs` (the asar reader this oracle builds on),
  `test/lib/host-cordis.mjs` (the extraction layout this oracle follows),
  `index.js` (`buildSwarmToolDefinitions` and the registration path in `apply`), the
  definitions the plugin registers with the host — the swarm tools through
  `ctx.tools.register` and the teams switch through `ctx.tools.include`
  (`index.js:3017`), which `buildSwarmToolDefinitions` does not return — and the stub
  host the suite drives them with.

## R2 — the runner takes a subset

`node test/run.mjs --only <suite>[,<suite>…]` runs the named suites and nothing else.
Without `--only` the runner runs everything, exactly as it does today.

- check: a suite that fails is still a failed run when it is selected with `--only`, and
  the runner's exit code is non-zero. A suite that is not selected does not run and does
  not appear in the run's summary. `--only` with a name that no suite answers runs
  nothing and says so. The named suites run in the runner's own order, not in the order
  the names are given. The full run without `--only` is unchanged: the same 35 suites,
  plus the suites this round adds, the same per-suite checks for the 35, and a final
  line that names the suites and the checks the tree now holds.
- source: `test/run.mjs`.

## R3 — the round's measured facts are written down before the lane starts

This file is that writing down: the numbers, the commands and the red proofs above were
measured before the Developer lane was dispatched, and the lane reads them here instead
of deriving them again.

- check: the file exists in the branch the lane commits on, and every number in it is
  traceable to a command or a file in the tree. The lane's report cites this file
  instead of restating the numbers.
- source: this file.

## R4 — one prompt-budget and duplication checker with a written oracle

One checker measures the shipped prompt and skill files and holds them to a recorded
budget. The definitions are the ones written down above; the checker implements them
once, in the repository, so no lane writes a seventeenth script for the same question.

- the checker measures every file of the corpus (21 files, LF-normalised UTF-8 bytes),
  the total, and the per-file bytes;
- it finds the duplicated sentences and paragraphs across different files and the byte
  cost of each duplicated block;
- it holds the corpus to a recorded budget: the per-file bytes, the total, the number of
  duplicated sentences and paragraphs and their byte cost. A file that grows, a total
  that grows, or duplication that grows, fails the check. The recorded budget is the
  measurement above, and the sanctioned mirrors are the duplicate groups the record
  names with their file lists (the craft files' shared core is one of them), so a later
  round can tell a sanctioned mirror from a new copy;
- the checker is a library plus a suite under `test/`, and it reads a corpus root from
  an environment seam, so a fault injection can point it at a corpus with one file grown
  or one sentence copied, and the check must go red.

- check: the suite measures the shipped corpus and asserts it against the recorded
  budget; a fault injection proves each of the three failures — a grown file, a grown
  total, a copied sentence — can go red. The old prompt-dedup check stays: this adds to
  it and does not replace the rule that the three prompt documents hold no duplicated
  paragraph.
- source: `test/prompt-dedup.test.mjs`, `test/fixtures/` (the recorded budget).

## R5 — the round is split into named sub-rounds of at most four items

A round carries one theme and at most four items. A theme that needs more is split
before it starts, and the split is written down.

- check: this round holds one theme with three code items (R1, R2, R4). The parked
  `swarm_child` / `swarm_review` round is re-planned after this round as named
  sub-rounds of at most four items; the plan is in
  `.agents/decisions/2026-12-20-round-economics.md` and each sub-round names its own
  requirement ids, its own candidate and its own pair of verdicts.
- source: `.agents/decisions/2026-12-20-round-economics.md`.

## R6 — the Reviewer and the Tester start in the same minute, from the same candidate

Both lanes are dispatched together and both name one exact commit.

- check: the two delegation calls that open the Reviewer and the Tester carry the same
  full commit SHA, and the round's report records it. A verdict that names another
  revision is not a verdict for this round.
- source: `.agents/reports/2026-12-20-round-economics.md`.

## R7 — one report per round

A round writes one report. The requirement file holds the acceptance conditions; the
report holds the implementation, the evidence and the verdicts. A sentence that belongs
in one of them does not appear in both.

- check: the round has exactly one report file, `.agents/reports/2026-12-20-round-
  economics.md`; the Developer writes it, and the Coordinator appends the Reviewer's and
  the Tester's verdict sections to it. The report states the commands, their exit codes
  and the outcomes, and it does not restate the acceptance conditions of this file.
- source: `.agents/reports/2026-12-20-round-economics.md`.

## R8 — a lane's reading is bounded

The brief names the files the lane reads, once. The lane keeps what it finds in a
scratch notes file instead of reading the same file again.

- check: the brief names at most six files; the lane's findings are written to
  `.agents/scratch/round-economics-notes.md`; the lane's report cites the notes file
  rather than repeating it. The reads this round's lane makes are counted and reported
  next to the 833 reads of the paused round.
- source: the Developer brief for this round, `.agents/scratch/round-economics-notes.md`.

## The write scope of this round

`test/run.mjs`, `test/lib/**`, `test/*.test.mjs`, `test/fixtures/**`, `.agents/scratch/**`,
`.agents/reports/2026-12-20-round-economics.md`.

Nothing else. In particular: no shipped file (`index.js`, `client.js`, `role-policy.js`,
`role-registry.js`), no prompt file, no skill file, no `tools/**` module, no
`package.json`, no `cordis.patch.yml`, and no change to `test/fixtures/health-baseline.json`
— the shipped module set does not move, because the files this round adds live under
`test/`.

The Coordinator may amend this file itself, in a records-only commit, when the shipped
checker and this file disagree: this file holds the acceptance conditions, so it is the
one that moves. Two of its sentences were amended on 2026-12-20, after the Developer
lane delivered its candidate: the sentence-split pattern above (a stray pair of
parentheses around the look-behind) and the R1 check (the suite holds the host's
complaints to a recorded baseline, because the plugin ships one schema the host rejects
today and the fix for that node belongs to a later round).

Four more of its sentences were amended in the Coordinator's records commit on
2026-12-20, after the round's two review rounds: the measured closure is a SCOPED
approximation of the runtime import closure (the sentence above it and the R1 bullet),
the runner's named suites run in the runner's own order and the full run's final line
names the suites and the checks the tree now holds (R2), and the sanctioned mirrors
are the duplicate groups the record names with their file lists (R4).
