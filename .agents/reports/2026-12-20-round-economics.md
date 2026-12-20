# Round economics — the developer lane's report

The round `round-economics` changed no shipped behaviour. Everything this lane
added lives under `test/` (three suites, two libraries, two fixtures) and under
`.agents/` (this report, the lane's notes). The candidate commit sits on top of
`2af1c56` on the branch `feature/round-economics`.

The measured facts the work rests on are in
`.agents/scratch/round-economics-notes.md`; this report cites that file instead
of repeating it.

## What was built

### R1 — the host's own oracle, shipped in the repository

`test/lib/host-oracle.mjs` asks the installed host one question: does it
accept what this plugin ships? It

- reads the asar header of the installed host's `app.asar` (found through the
  repository's own `test/lib/host-cordis.mjs`), and locates the scoped packages
  under `dsh/node_modules/@deepseek-ai/`;
- computes the runtime import closure of `@deepseek-ai/dsh-tools` from the
  packages' own import statements and dependency metadata — 14 packages, the
  closure recorded in `test/fixtures/host-oracle.json:15` — and extracts
  exactly that closure into a temporary `node_modules/@deepseek-ai/<name>`
  layout, because the host's packages import each other by scoped name;
- imports the host's OWN `assertSupportedJsonSchema` (from
  `dsh-tools/lib/index.js`) and the host's OWN `NativeToolRegistry` (from
  `dsh-tools/lib/pipeline.js`) out of that tree, and asks them about the
  definitions this plugin builds;
- reports every schema violation with the offending node's path, and every
  registration the host refuses with the host's own reason.

`test/host-oracle.test.mjs` drives the oracle over the definitions the tests
build (`buildSwarmToolDefinitions(hostCtx({...}))`, with the stub host of
`test/swarm-tools.test.mjs:84-95`) and holds the host's complaints to the
RECORDED BASELINE in `test/fixtures/host-oracle.json`.

**The baseline is a recorded set of known host complaints, not a claim that
the plugin is clean.** The host refuses one definition today: the
`swarm_review` output schema carries an `additionalProperties` that is not a
boolean, and the host's own registry refuses that registration for the same
reason. The suite is green because the baseline records that refusal — not
because the host accepts everything.

The suite fails in both directions, and each direction has been proved red:

- a complaint the baseline does not record fails the suite;
- a recorded complaint the host no longer reports fails the suite too. That
  second failure is the signal the next sub-round (C-1, the `swarm_review`
  schema fix) will raise, and the round that fixes the schema updates the
  baseline in the same commit.

When no installed host is found, the suite prints
`SUITE ARM: host oracle = SKIPPED (no installed host found on this machine)`
and the runner's final line says the run was not verified — a run that did not
measure never reads as a run that verified.

### R2 — the runner takes a subset

`test/run.mjs:91` `parseSelection` reads `--only <suite>[,<suite>…]`;
`test/run.mjs:162` selects the suites to run. Without `--only` the runner runs
every suite, exactly as before. A name no suite answers prints
`NO SUITE MATCHES: <name>` (`test/run.mjs:156`), runs nothing, prints
`NO SUITE SELECTED (0 suites, 0 checks)` (`test/run.mjs:207`) and exits 0.

`test/runner-selection.test.mjs` drives a COPY of the runner (outside the
repository) whose suite list is rewritten to three stand-in suites, so the
selection, the failure and the summary are all exercised against the real
runner code.

### R4 — one prompt-budget and duplication checker with a written oracle

`test/lib/prompt-budget.mjs` is the one checker in the repository for this
question; its oracle is `test/fixtures/prompt-budget.json`. The library header
carries the definitions — the corpus (21 files), the LF-normalised UTF-8 byte
measurement, the paragraph rule, the sentence rule, the duplicate rule and the
byte cost of a duplicated block. The corpus root comes from the environment
seam `DSH_PROMPT_CORPUS_ROOT` (`test/lib/prompt-budget.mjs:88`), so an
injection can point the checker at another corpus.

`test/prompt-budget.test.mjs` holds the measured corpus to the recorded
budget and proves three failures can go red: a file that grows, a corpus that
grows, and a sentence copied into another file. The existing `prompt-dedup`
suite keeps its own rule; this checker adds to it and replaces nothing.

## The Coordinator's two corrections (recorded here for the amendment commit)

1. **The sentence split.** `.agents/requirements/round-economics.md:75` writes
   `/((?<=[.!?])\s+)/`. The implemented form is `/(?<=[.!?])\s+/` — a
   look-behind with NO capturing group (`test/lib/prompt-budget.mjs:75`,
   `SENTENCE_SPLIT`). A capturing group puts the separator back into
   `String.split`'s output and the recorded numbers no longer hold.
2. **What the oracle suite asserts.** The requirement file's R1 check (lines
   120-122) says the suite asserts that every shipped schema passes the
   host's own `assertSupportedJsonSchema` and that every definition registers.
   That cannot be true of the shipped tree today, and this round may not change
   `index.js`. The suite instead holds the host's complaints to a recorded
   baseline, in both directions, and the shipped tree is green because the
   baseline records the one refusal the host makes.

## The evidence

Every command below ran in `D:\project\dsh-plugins\dsh-swarm-workflow` with
`node` = `C:\Program Files\Volta\node.exe` and the ambient `TEMP`
(`C:\Users\leroy\AppData\Local\Temp`).

| Command | Exit | Outcome |
| --- | --- | --- |
| `cmd /c "node test/run.mjs > candidate-full.log 2>&1"` (before the round's change) | 0 | 35 suites, 2 080 checks, `ALL SUITES PASSED (35 suites, 2080 checks)`, 167 s |
| `cmd /c "node test/run.mjs > candidate-full.log 2>&1"` (with this round's change) | 0 | 38 suites, 2 106 checks, `ALL SUITES PASSED (38 suites, 2106 checks)` |
| `node test/run.mjs --only swarm-tools` | 0 | one suite header, `1 test suites, 136 checks executed` |
| `node test/run.mjs --only no-such-suite` | 0 | `NO SUITE MATCHES: no-such-suite`, `NO SUITE SELECTED (0 suites, 0 checks)` |

The 35 original suites keep their per-suite check counts exactly (render-prompt
28, swarm-tools 136, swarm-graph 100, review-queue 55, review-queue-page 35,
settings-config 18, gating 105, encoding 5, capability-probe 22,
client-registration 18, craft-inject 32, craft-truth 22, craft-examples 610,
task-graph-cli 44, task-graph-build 37, module-coverage 13, task-graph-ops 11,
style-check 295, style-report 23, lsp-provider 84, lsp-seam 24, lsp-python 37,
lsp-java 16, lsp-go 9, lsp-typescript 22, lane-activity 34, prompt-dedup 12,
host-runtime 28, coordinator-teams 15, specialization 5, agents-directory 6,
workflow-skills 17, skills 105, reviewer-tools 6, eval-runner 51 = 2 080). The
round adds three suites (host-oracle 9, prompt-budget 7, runner-selection 10 =
26 checks). The final line's FORMAT is unchanged; the suite and check COUNTS
name the new suites, which the requirement's own "a new suite drives the
oracle" asks for.

### The red proofs

Every injection ran on a COPY of the tree or of the corpus, outside the
repository, in `D:\project\.swarm-work\dev\round-economics\`. The repository's
`index.js` and the repository's prompt files were never edited by an injection.

1. **R1, a new complaint** — `node red-r1.mjs new`: the copy of the tree gets
   `injected: { type: 'object', additionalProperties: { type: 'number' } },`
   in the properties map that holds the offending node's parent. The copy's
   `test/host-oracle.test.mjs` exits 1 with the host's own message:
   `schema.properties.repository.properties.injected.additionalProperties must
   be a boolean` — and three checks fail (the violation is not in the
   baseline; the refused registration's reason is not in the baseline; the
   recorded refusal is no longer the refusal the host reports).
2. **R1, a complaint that disappeared** — `node red-r1.mjs gone`: the copy
   replaces `index.js:2500` with `additionalProperties: false,`. The suite
   exits 1 with `every recorded schema violation is still reported by the
   host` and `every recorded refused registration is still refused by the
   host`. This is the C-1 signal, red for the right reason: the schema was
   fixed and the baseline is now stale.
3. **R4, a file that grows** — `node red-r4.mjs grown`: the corpus copy gets a
   line appended to `worker-prompt.md`; the suite exits 1 with
   `worker-prompt.md grew to 3949 bytes, the budget allows 3918 ; the corpus
   grew to 162940 bytes, the budget allows 162909 ; the shipped prompt files
   grew to 28011 bytes, the budget allows 27980`.
4. **R4, a sentence copied into another file** — `node red-r4.mjs copied`:
   the corpus copy gets a sentence of `worker-prompt.md` appended to
   `prompt-overlay.md`; the suite exits 1 with `corpus duplicated sentences
   grew to 12 groups, the budget allows 11 ; ... cost 3762 bytes over every
   occurrence, the budget allows 3622 ; ... shipped duplicated sentences grew
   to 2 groups, the budget allows 1 ; ... sentence "# Specialist handoff You
   are a specialist working for the Coordinator." is duplicated in
   prompt-overlay.md, worker-prompt.md and the budget does not record it`.
5. **R2, a failing suite** — `node red-r2.mjs`: the copy of the runner carries
   a suite that exits 1. `--only failing` exits 1 with
   `SUITE FAILED: failing.test.mjs (exit 1)` and `1 of 1 SUITE(S) FAILED`;
   `--only passing` exits 0 with `ALL SUITES PASSED (1 suites, 1 checks)`; the
   run without `--only` runs both suites and exits 1.

### The control run that stayed green

`cmd /c "node test/run.mjs > candidate-full.log 2>&1"` → exit 0,
`ALL SUITES PASSED (38 suites, 2106 checks)`, on the untouched repository
tree.

## The verdicts

| Requirement | Verdict | Where it lives |
| --- | --- | --- |
| R1 — the host's own oracle, shipped | met | `test/lib/host-oracle.mjs:1-431` (the closure at `:252`, the extraction at `:161-199`, the host's questions at `:109-140`); `test/host-oracle.test.mjs:143-171`; the baseline `test/fixtures/host-oracle.json:31-45` |
| R2 — the runner takes a subset | met | `test/run.mjs:91-128` (the parse), `test/run.mjs:152-162` (the selection), `test/run.mjs:203-213` (the final line); `test/runner-selection.test.mjs` |
| R4 — one prompt-budget and duplication checker | met | `test/lib/prompt-budget.mjs:1-316` (the definitions in the header, the seam at `:88`, the split at `:75`); `test/fixtures/prompt-budget.json`; `test/prompt-budget.test.mjs` |

## The limits

- **The oracle answers for the host on this machine.** It finds the host
  through the repository's own `test/lib/host-cordis.mjs`, which looks for an
  installed host on this machine. On a machine without one the suite prints
  its skipped arm and the runner's final line says the run was not verified;
  the suite cannot measure there.
- **The oracle drives the host's registry, not the host's application.** It
  registers the built definitions in the host's own `NativeToolRegistry` and
  reports what that registry refuses. It does not start the host, does not
  load the plugin into a running host, and does not check that the host
  accepts the plugin's own registration path (`client.js`) — that is a
  different question and this round did not ask it.
- **The closure is measured from the container's sources**, from the entry
  files and the dependency metadata. It is not a runtime trace of a live
  import, so a package that is only reachable through a dynamic import the
  scanner does not see would be missing from the extracted tree. On this
  machine the measured closure is the 14 packages the requirement records, and
  the extraction imports the host's modules successfully, which is the
  evidence that the closure is complete enough to answer the question.
- **The budget's corpus is the 21 files the corpus patterns name.** A prompt
  or skill file outside those patterns is not measured; a NEW file under one
  of the patterns IS measured (the file count is part of the budget), so a
  later round that adds a skill file must update the fixture.
- **The byte accounting carries both readings.** The requirement's corpus
  figures (1 000 and 3 622 bytes) count every occurrence of a duplicated
  block; the requirement's own definition of the byte cost counts the
  occurrences after the first (681 and 2 569 for the corpus, 132 for the seven
  shipped files). The fixture records both accountings for every group and
  the checker holds both, so the recorded numbers stay checkable in either
  reading. The notes file explains this in full.
- **Not checked:** the plugin's behaviour under a live host (the oracle only
  asks the host's schema and registry rules); the other 35 suites' runtime
  behaviour beyond their check counts (they were run, not reviewed); the
  Windows line-ending handling of the new `.json` fixtures beyond the
  repository's own normalisation; and the `test/` subtree's exclusion from
  the shipped module set, which `test/module-coverage.test.mjs` already
  states and which the full run confirms (module-coverage 13 checks, unchanged).
- **The six-file reading budget was kept**: the six files named in the brief
  were read once each, plus the two files' lines the brief pointed at by line
  (`index.js`, read by grep and by line, never in full).

## The round's own cost

- **Tool calls:** the lane's transcript is ≈ 450 messages, of which ≈ 200 are
  tool calls — 18 throwaway probe scripts under
  `D:\project\.swarm-work\dev\round-economics\` (the asar header, the closure,
  the registry, the duplicate measurement), 3 injection scripts, 6 reads of the
  repository's own files, 8 context-compression calls, and the rest writes,
  greps and runs. My own count of assistant tool invocations is ≈ 95; the
  difference is the ACP message accounting, which counts each call twice.
- **Minutes:** ≈ 35 minutes of wall-clock time (the session opened at 21:24,
  this report is written at 21:57), of which ≈ 6 minutes were the two full
  suite runs and ≈ 1 minute the four red proofs.
- Against the paused round's 1 278 calls and 312 minutes, this round is about
  six times cheaper in calls and a third of the time.

## The next action for the Coordinator

1. Amend `.agents/requirements/round-economics.md:75` to the non-capturing
   split, and its R1 check (lines 120-122) to the recorded-baseline rule, in
   the records-only commit that follows this candidate.
2. Accept or reject the baseline in `test/fixtures/host-oracle.json` as the
   round's record of the host's complaints. The C-1 sub-round must update it
   in the same commit that fixes the `swarm_review` schema, or
   `test/host-oracle.test.mjs` goes red with `every recorded schema violation
   is still reported by the host`.
3. Any later round that touches a prompt or skill `.md` file will make
   `test/prompt-budget.test.mjs` red until `test/fixtures/prompt-budget.json`
   is updated. That is the rule working; it is a tripwire the next lane
   should know about before it edits a `.md` file.
