# Round economics — the developer lane's report

The round `round-economics` changed no shipped behaviour. Everything this lane
added lives under `test/` (three suites, two libraries, two fixtures) and under
`.agents/` (this report, the lane's notes). The branch is `feature/round-economics`;
the chain is `2af1c56` (the requirement and the decision) → `9202f3c` (the first
candidate) → `9b1b4de` (fix round 1) → `5b61dc7` (the records commit) → `fcadf71`
(fix round 2; see "The second fix round" below) → `9e8d16a` (the Coordinator's
records amendment) → **`9606667`** — the candidate the round delivered (see
"The third fix round" below).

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
`test/host-oracle.test.mjs:52-67`) and holds the host's complaints to the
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
2. **What the oracle suite asserts.** The requirement file's R1 check (now at
   lines 129-141) says the suite holds the host's complaints to a recorded
   baseline, in both directions, and that the shipped tree is green because
   the baseline records the one refusal the host makes. Before the correction
   it said that every shipped schema passes the host's own
   `assertSupportedJsonSchema` and that every definition registers — that
   cannot be true of the shipped tree today, and this round may not change
   `index.js`. Both corrections were applied in the Coordinator's records commit
   on 2026-12-20.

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

- **Tool calls:** **169** assistant tool invocations — 60 pwsh, 31 write,
  31 read, 13 grep, 6 apply_patch, 6 glob, 5 edit, 5 compress,
  3 team_task_get, 3 team_task_update, 2 skill, 2 decompress, 1 search_context,
  1 acp_status.
- **Runs:** three full-suite runs — 167.1 s + 157.5 s + 161.6 s.
- **Minutes:** about **31 minutes** of tool work, **38.6 minutes** to the
  handoff.
- Against the paused round's 1 278 calls and 312 minutes this round is about
  an **eighth** on both axes — 169 calls against 1 278 calls is 7.6×, and
  38.6 minutes against 312 minutes is 8.1×. The earlier estimate in this file
  ("about six times cheaper in calls and a third of the time") was wrong and
  is replaced here by the measured numbers.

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

---

## The fix round (2026-12-20, after the reviewer's verdict)

The reviewer accepted the previous candidate with no blocking defect and named
four material findings. This round closes all four. The rule that held for the
whole round: **nothing shipped moves.** `index.js` is byte-identical
(`git diff --quiet -- index.js` → exit 0), `test/fixtures/health-baseline.json`
is byte-identical (`git diff --quiet -- test/fixtures/health-baseline.json` →
exit 0), and the write scope is exactly the five files the brief names.

### The verdicts

| item | verdict | where it lives | the evidence |
|---|---|---|---|
| **F1** — the oracle must cover every definition the plugin registers | **met (primary route)** | `test/host-oracle.test.mjs:104-149` (`captureRegistrations`), `:441`, `:444`, `:447`; `test/fixtures/host-oracle.json` (`coverage`) | the coverage names `enable_agent_teams`; the recorded baseline names the seven checked definitions; the recorded COMPLAINT set is unchanged |
| **F2** — the written method must match the code, and an unimportable host must be reported | **met** | `test/lib/host-oracle.mjs:17-39` (header), `:41` (the three questions), `:203` (`openHostOracle`); `test/host-oracle.test.mjs:323-327` (the skip arm); `test/fixtures/host-oracle.json` (`method.closure`, `method.closureLimits`); `.agents/scratch/round-economics-notes.md` | the three descriptions agree with the code line by line; an unimportable host prints the skip arm and exits 0 |
| **F3** — the central proof must be reproducible from the repository | **met** | `test/host-oracle.test.mjs:245` (`copyBundle`), `:276` (`patchCopy`), `:366-421` (the two injections), `:429` (the byte-identity check) | the in-repo injection turns the suite red with the host's own message; `git status --porcelain` is empty after the run |
| **F4** — the records must say precisely what the oracle does | **met** | `test/fixtures/host-oracle.json` (`method.nodePath`, `method.closureLimits`); `test/lib/host-oracle.mjs:177` (`violationPath`) | the path is recorded as parsed from the host's message; the closure's limits sit next to the closure list |

### The reasoning lives in the notes file

The four findings are worked out in
`.agents/scratch/round-economics-notes.md`, in the section "The fix round
(2026-12-20, after the reviewer's verdict)": F1 in "F1 — the coverage reaches
every definition the plugin registers", F2 in "F2 — the written method matches
the implemented method", F3 in "F3 — the central proof is reproducible FROM
the repository", F4 in "F4 — what the oracle does is said precisely". The
closure limits are written once, there; the file:line map is in the table
above. This report keeps the verdicts, the evidence and the limits — it does
not repeat the reasoning.

### The limits of the closure — the rules the walk obeys

The closure of `@deepseek-ai/dsh-tools` measures 14 packages, and the
measurement has limits that belong next to it. The full statement and the
reasoning are in `.agents/scratch/round-economics-notes.md` ("The closure of
`@deepseek-ai/dsh-tools` measures 14 packages"); the rules the walk obeys are
written down in the fixture's `method.closureLimits`
(`test/fixtures/host-oracle.json`) — this report names them, it does not repeat
them.

The walk was NOT re-implemented in this round: a deeper walk would measure a
different closure and move the recorded baseline, and that belongs to the
round that touches `index.js`.

### The evidence — every command, its exit code and what it printed

Node: `C:\Program Files\Volta\node.exe` (v26.13.1). Every run was
`cmd /c "node test\run.mjs … > <log> 2>&1"` with `$LASTEXITCODE` read
afterwards; `TEMP` was left at its ambient value.

| command | where | exit | what it printed |
|---|---|---|---|
| `node test\run.mjs --only host-oracle` | the repository, untouched tree | **0** | `SUITE CHECKS: 17` · `ALL CHECKS PASSED` · `ALL SUITES PASSED (1 suites, 17 checks)` |
| `node test\run.mjs` | the repository, full suite | **0** | `38 test suites, 2114 checks executed` · `ALL SUITES PASSED (38 suites, 2114 checks)` (167 s; the previous candidate's 38 suites / 2106 checks) |
| `node test\run.mjs --only host-oracle` | `D:\project\.swarm-work\econ\fix\red\control` (an untouched copy) | **0** | `ALL CHECKS PASSED` · `ALL SUITES PASSED (1 suites, 17 checks)` — the control stayed green |
| `node test\run.mjs --only host-oracle` | `…\red\injected` (the copy's `proposals` node carries a non-boolean `additionalProperties`) | **1** | `3 CHECK(S) FAILED` — `FAILED: every schema violation the host reports is recorded in the baseline (swarm_review output.schema schema.properties.proposals.items.additionalProperties: schema.properties.proposals.items.additionalProperties must be a boolean)`; `FAILED: every refused registration the host reports is recorded in the baseline (swarm_review: unsupported JSON schema: schema.properties.proposals.items.additionalProperties must be a boolean; schema.properties.counts.additionalProperties must be a boolean)`; `FAILED: every recorded refused registration is still refused by the host`; `SUITE FAILED: host-oracle.test.mjs (exit 1)` |
| `node test\run.mjs --only host-oracle` | `…\red\fixed` (the copy's `counts` node is `additionalProperties: false`) | **1** | `2 CHECK(S) FAILED` — `FAILED: every recorded schema violation is still reported by the host (swarm_review output.schema schema.properties.counts.additionalProperties: schema.properties.counts.additionalProperties must be a boolean)` and `FAILED: every recorded refused registration is still refused by the host` — the fix makes a recorded complaint disappear, which is exactly the tripwire the next round needs |
| `node test\run.mjs --only host-oracle` | `…\red\unimportable` (the host entry names a module the extracted tree lacks) | **0** | `SUITE ARM: host oracle = SKIPPED (the installed host at … could not be imported: Cannot find module '…\missing-index.js' imported from …)` · `SUITE CHECKS: 0` · `ARM SKIPPED, NOT VERIFIED - … - SUITES PASSED (1 suites, 0 checks)` |
| `node test\run.mjs --only host-oracle` | `…\red\absent` (no host on the machine) | **0** | `SUITE ARM: host oracle = SKIPPED (no installed host found on this machine)` · `SUITE CHECKS: 0` · `ARM SKIPPED, NOT VERIFIED - … - SUITES PASSED (1 suites, 0 checks)` |
| `git diff --quiet -- index.js` | the repository | **0** | `index.js` is unchanged — nothing shipped moved |
| `git diff --quiet -- test/fixtures/health-baseline.json` | the repository | **0** | the recorded health baseline is unchanged |
| `git status --porcelain` | the repository, after every run | — | only the in-scope files (` M .agents/scratch/round-economics-notes.md`, ` M test/fixtures/host-oracle.json`, ` M test/host-oracle.test.mjs`, ` M test/lib/host-oracle.mjs`), and the report file once it is written; nothing else, and after the commit nothing at all |

The red proofs ran on **copies** of the tree outside the repository, under
`D:\project\.swarm-work\econ\fix\red\`; the repository's own files were never
edited to inject a fault.

### What this round did NOT check

- **The closure was not re-implemented.** The measured closure is still the
  same 14 packages and the same runtime scan; a deeper walk would move the
  recorded baseline and belongs to the round that touches `index.js`. The
  closure the fixture records is therefore a **scoped approximation** of the
  host's real dependency tree, not the real tree.
- The oracle still does **not** ask whether the host accepts the plugin's own
  registration path (`client.js`); that question is still unanswered, as in
  the previous round.
- The host is still only the one installed on this machine; the suite was not
  run against a second host, a different host version, or a host without
  `NativeToolRegistry`.
- The live-host behaviour of the plugin is still not exercised (the oracle
  asks the host's schema and registry rules, nothing more).
- The other 37 suites were **run**, not reviewed; their check counts are
  unchanged from the previous candidate.
- `test/run.mjs`, `test/prompt-budget.*` and `test/runner-selection.test.mjs`
  were not touched — they are outside this lane's write scope — so the
  runner's skipped-arm wording is the repository's, not this round's.
- The host's `additionalProperties` **message wording** is the host's own, and
  the parsed path depends on it; a host that rewords the message would change
  the parsed path (the complaint set would not change).

### The round's own cost

- **Tool calls:** ≈ **158** assistant tool invocations.
- **Minutes:** ≈ **22 minutes** to the handoff (the session opened at 22:08),
  of which ≈ 4 minutes were the full suite run and the five proof runs.
- Against the previous round's 169 calls / 38.6 minutes this round used about
  7% fewer calls (158 against 169) and about 43% less time (22 minutes against
  38.6 minutes); against the paused round's 1 278 calls / 312 minutes it is
  about **8.1× fewer calls** and about **14× less time** (22 minutes against
  312 minutes).

### The next action for the Coordinator

1. **The `swarm_review` schema fix (C-1) can now be made inside the
   repository.** Replace the `additionalProperties: { type: 'number' }` in the
   `counts` node (`index.js:2500`) with `additionalProperties: false`; the
   in-repo injection makes `test/host-oracle.test.mjs` red with
   `every recorded schema violation is still reported by the host`, and the
   same commit must update `test/fixtures/host-oracle.json`'s
   `schemaViolations` and `refusedRegistrations` (the complaint disappears).
   The `fixed` proof above is the control for that round: two failures, the
   same two the fix will produce.
2. **The requirement file's two corrections are already made** — they are
   recorded at `.agents/requirements/round-economics.md:256-262` (amended on
   2026-12-20, after the Developer lane delivered its candidate). The
   Coordinator owns `.agents/requirements/**`; this lane did not touch it.
3. **The measured closure is an approximation.** If a later round needs the
   real dependency tree — for example to run the oracle against a host whose
   package layout differs — that round must re-implement the walk, which
   moves the recorded baseline and the fixture's `runtimeClosure`.
4. **Accept or reject the `coverage` block** in
   `test/fixtures/host-oracle.json` as the round's record of what the oracle
   measured: seven definitions, six registered through `ctx.tools.register`,
   one (`enable_agent_teams`) served by the include source.

---

## The second fix round (2026-12-20, candidate `fcadf71`, after the second review)

The reviewer read the candidate `5b61dc7` and reported ACCEPT WITH
RESERVATIONS — no blocking defect, one material finding (M1) and five
non-blocking ones (N1–N5). This round closes all six. The rule that held
again: **nothing shipped moves.** `index.js` is byte-identical
(`git diff --quiet -- index.js` → exit 0; SHA-256 `1D30739D…01E58` before and
after), `test/fixtures/health-baseline.json` is byte-identical
(`git diff --quiet -- test/fixtures/health-baseline.json` → exit 0), and the
write scope is exactly the five files the brief names.

The reasoning is in `.agents/scratch/round-economics-notes.md`, in the section
"The second fix round (2026-12-20, after the second review)": M1, N1/N2, N3, N4
and N5 each have their own subsection there, with the reasoning and the
couplings that remain. This report carries the verdicts, the evidence and the
measured cost.

### The verdicts

| item | verdict | where it lives | the evidence |
|---|---|---|---|
| **M1** — the "a recorded complaint disappeared" direction must be proved from the repository | **met** | `test/host-oracle.test.mjs:412` (the comparison of the patched copy), `:413-420` (the two new checks), `:405-407` (the raw-array assertion that stays) | the comparison reports exactly one disappeared violation (`schema.properties.counts.additionalProperties`) and one disappeared registration (`swarm_review`); the red proof `m1-broken` makes exactly those two checks fail |
| **N1** — `node:`, `data:` and `file:` are skipped without being recorded | **met (prose)** | `test/lib/host-oracle.mjs:24-25`; `test/fixtures/host-oracle.json` (`method.closureLimits`); `.agents/scratch/round-economics-notes.md` (rule 3) | the clause is in the three places the brief names; the walk itself is unchanged |
| **N2** — a package first reached through the metadata is never re-expanded | **met (prose)** | `test/lib/host-oracle.mjs:32-34`, `:349`, `:372`; `test/fixtures/host-oracle.json` (`method.closureLimits`); the notes (rule 6) | the limit is stated in the three places; the walk and the recorded 14-package closure are unchanged |
| **N3** — a broken oracle must never read as a green skip | **met** | `test/lib/host-oracle.mjs:77` (`ORACLE_BROKEN`), `:203` (`openHostOracle`, now two try blocks); `test/host-oracle.test.mjs:316-322` (the BROKEN arm) | the injected fault prints `SUITE ARM: host oracle = BROKEN (…)` and exits 1; the same fault under the old one-try catch exits 0 with zero checks |
| **N4** — the report must not repeat the notes | **met** | the section above ("The reasoning lives in the notes file"); `.agents/scratch/round-economics-notes.md` | the duplicated narrative is one pointer; the closure rules and the six red-proof rows were the last two duplicated blocks and were removed in the Coordinator's records commit on 2026-12-20 — the rules' home is the fixture's `method.closureLimits`, the proofs' home is the notes file |
| **N5** — the baseline must be keyed on stable identifiers | **met** | `test/host-oracle.test.mjs:163` (`violationKey`), `:177` (`registrationKey`); `test/fixtures/host-oracle.json` (`method.comparisonKey`, version 3) | the reworded recorded message keeps the suite green (19 checks); the same reword under the old keys fails four checks |

### The evidence — every command, its exit code and what it printed

Node: `C:\Program Files\Volta\node.exe` (v26.13.1). Every run was
`cmd /c "node test\run.mjs … > <log> 2>&1"` with `$LASTEXITCODE` read
afterwards; `TEMP` was left at its ambient value. The red proofs ran on six
COPIES of the working tree under `D:\project\.swarm-work\econ\fix2\red\`,
each patched in ONE place; the repository's own files were never edited to
inject a fault.

| command | where | exit | what it printed |
|---|---|---|---|
| `node test\run.mjs --only host-oracle` | the repository, after this round's edits | **0** | `SUITE CHECKS: 19` · `ALL CHECKS PASSED` · `ALL SUITES PASSED (1 suites, 19 checks)` |
| `node test\run.mjs` | the repository, full suite | **0** | `38 test suites, 2116 checks executed` · `ALL SUITES PASSED (38 suites, 2116 checks)` — the baseline candidate `5b61dc7` ran `38 test suites, 2114 checks executed`; the per-suite diff of the two full runs is exactly one line: `host-oracle.test.mjs` 17 → 19 checks, all 37 other suites kept their counts |
| `node test\run.mjs --only host-oracle` | the six red proofs, one patched copy each under `D:\project\.swarm-work\econ\fix2\red\` | **0 / 1** | the six proofs with their exits and their printed lines are in `.agents/scratch/round-economics-notes.md` ("The red proofs"); the `tripwire` proof is the round's central one — it is the control for the `swarm_review` fix |
| `git diff --quiet -- index.js` | the repository | **0** | `index.js` is unchanged — nothing shipped moved (SHA-256 `1D30739D…01E58` before and after) |
| `git diff --quiet -- test/fixtures/health-baseline.json` | the repository | **0** | the recorded health baseline is unchanged |
| `git status --porcelain` | the repository, after every run | — | only the in-scope files, and after the commit nothing at all |

### What this round did NOT check

- **The walk was not changed.** The closure is still the measured 14-package
  approximation; N1 and N2 state the limits instead of removing them. A
  deeper walk would move the recorded baseline and belongs to the round that
  touches `index.js`.
- The **path** is still parsed out of the host's message text
  (`test/lib/host-oracle.mjs:177`, `violationPath`), so a host that changes
  the node path in its message still turns the suite red. N5 removed the
  coupling to the message's WORDING, not to the path.
- A host that refuses the **same tool for a different reason** is not
  distinguished by the registration comparison: the key is the tool name.
- The **unimportable** arm was not re-proved in this round (the previous
  round's proof still holds); only the new `broken` arm was proved here.
- The oracle was not run against a **second host**, a different host version,
  or a host without `NativeToolRegistry`.
- The other 37 suites were **run**, not reviewed; their check counts are
  unchanged from the baseline candidate.
- `index.js`, `test/run.mjs`, `test/fixtures/health-baseline.json` and the
  shipped `.md` files were **not touched** — they are outside this lane's
  write scope.

### The round's own cost

- **Tool calls:** **153** assistant tool invocations, counted from the ACP
  transcript (15 in the first archived block, 29 in the second, 61 in the
  third, 43 in the live tail and 5 compress calls that carry no message id)
  — 58 pwsh, 27 read, 20 apply_patch, 14 grep, 8 acp_status, 8 write,
  6 decompress, 6 swarm_task, 5 compress, 1 skill. The amend of this commit,
  the final full-suite run and the board update add three more, so the lane's
  figure is **156**.
- **Runs:** the full suite on this tree — **147.5 s**, **155.5 s**, **150.2 s**
  and **173.8 s**, four runs over the same code — and **160.2 s** on the
  baseline copy of `5b61dc7`; the six red proofs and the copies that were
  patched took about **2 minutes**.
- **Minutes:** about **15 minutes** inside tool calls; about **35 minutes** of
  wall-clock time to this handoff (the session opened at 22:29, the handoff
  is at about 23:04).
- Against the paused round's 1 278 calls / 312 minutes this lane is about an
  eighth in calls; against the previous lanes' 169 calls / ≈ 158 calls it is
  the same order.

### The next action for the Coordinator

1. **The `swarm_review` schema fix (C-1) is now proved from the repository.**
   Replace the `additionalProperties: { type: 'number' }` in the `counts` node
   (`index.js:2500`) with `additionalProperties: false`; the same commit must
   update `test/fixtures/host-oracle.json`'s `schemaViolations` and
   `refusedRegistrations`. The `tripwire` proof above is the control: two
   failures, the same two the fix will produce.
2. **Accept or reject the `method.comparisonKey` block** in
   `test/fixtures/host-oracle.json`: the comparison is keyed on
   `tool|kind|path` and on the tool name, and the couplings that remain are
   written next to it.
3. **The requirement file's two corrections are already made** — they are
   recorded at `.agents/requirements/round-economics.md:256-262` (amended on
   2026-12-20, after the Developer lane delivered its candidate). The
   Coordinator owns `.agents/requirements/**`; this lane did not touch it.

---

## The third fix round (2026-12-20, after the review of fix round 2)

The reviewer read the candidate `fcadf71` and reported one material finding
(F1): the oracle's skip was wider than the requirement's skip. The
requirement (`.agents/requirements/round-economics.md:130-132`) allows exactly
ONE skip — "when no host is found" — but a host that WAS found and could NOT
be measured (a corrupt payload, a truncated container, an unimportable entry
module, a host without `@deepseek-ai/dsh-tools`) was reported as `SUITE ARM:
host oracle = SKIPPED (…)` and the run ended exit 0 with "SUITES PASSED (1
suites, 0 checks)". This round closes it. The rule that held again:
**nothing shipped moves** — `index.js` and `test/fixtures/health-baseline.json`
are byte-identical (`git diff --quiet -- index.js` → exit 0;
`git diff --quiet -- test/fixtures/health-baseline.json` → exit 0), and the
write scope is exactly the five files the brief names.

The candidate of this section is `96066674167cd882dbbc634ff489b5cdd1d98d91`
("Make a host that cannot be measured a failure, not a skip"), whose parent is
`9e8d16a8578e14b36be5b5ef80b2b475da8b2f2e` — the Coordinator's records commit,
which is the base of this round. The lane amended the same commit three times
while it worked: the reflog entries `17d0bf7`, `9a1edf3` and `9606667` are those
amends, not three commits — `git rev-list --count 9e8d16a..9606667` is 1.

The reasoning is in `.agents/scratch/round-economics-notes.md`, in the section
"The third fix round (2026-12-20, after the review of fix round 2)": N6 (the
one-skip rule) and N7 (the closure prose read against the code).

### The verdicts

| item | verdict | where it lives | the evidence |
|---|---|---|---|
| **F1** — SKIPPED is for exactly one case: no host was found | **met** | `test/lib/host-oracle.mjs:220` (a host that carries no `@deepseek-ai/dsh-tools` is `unimportable`, not `absent`), `:208` (the only `absent`), `:47-56` (the header); `test/host-oracle.test.mjs:317-333` (the skip arm), `:330-331` (the failure arm) | four fault shapes on COPIES of the installed container — corrupt payload, truncated container, unimportable entry module — plus the corrupt header all exit 1 with a failed check that names the reason; the no-host control exits 0 with the SKIPPED arm; the untouched tree exits 0 with "ALL SUITES PASSED (38 suites, 2116 checks)" |
| **F2** — the oracle's header and the fixture's `method.closureLimits` describe the code exactly | **met (prose)** | `test/lib/host-oracle.mjs:22-25` (reworded to the code's behaviour), `:345-347` (the walk it describes); `test/fixtures/host-oracle.json` (`method.closureLimits` — already exact, NOT changed) | the relative and the absolute specifiers are skipped WITHOUT being recorded (`:345`), `node:`/`data:`/`file:` are skipped without being recorded (`:346`), and every OTHER unscoped specifier is recorded as `foreign` and not followed (`:347`) |

### The independent lanes' verdicts

The Reviewer (`plugin-review-econ-fix3` — read-only, nothing executed and
nothing written) read this candidate and reported **ACCEPT WITH
RESERVATIONS**: 0 blocking, 1 material, 5 non-blocking, 1 out of scope. Its
material finding (F1) was that each cost section of this report carried only
its own lane's figure, so the round's three-lane sum could not be closed from
the record — the table at the end of this report closes it. Its
non-blocking findings: F2 (this section named neither its candidate nor its
parent), F3 (the next-action list omitted the still-open C-1), F4 (the
one-skip rule is enforced by control flow only — no in-repository check would
fail if a later edit widened the skip again), F5 (the "host without
`@deepseek-ai/dsh-tools`" shape was implemented but never exercised), F6 (the
no-host control is an injected condition, not a machine without DSH) and F7
(out of scope: the `node_modules` incident). F2 and F3 are closed by this
Coordinator's records commit; F5 is closed by the Tester's evidence below;
F4 and F6 are recorded as limits, not fixed.

The Tester (`plugin-test-econ-fix3` — dynamic, own checkouts, own copies) ran
this candidate and reported T0 PARTIAL, T1 MET, T2 MET, T3 MET, T4 MET, T5
MET, T6 PARTIAL, T7 MET, T8 MET. Its two findings: **F-1 material** — the
repository's working tree was dirty during its run because the COORDINATOR
amended this report at 00:02:52 while the lane ran; the lane proved that from
the file's own hashes (byte-identical to the committed blob at 23:56:43,
changed at 00:16:53), and this Coordinator's records commit closes it.
**F-2 non-blocking** — the citation `round-economics.md:129-131` in this
report was off by one line (the rule is at `:130-132`); this commit corrects
it.

The Tester's evidence, in its own words: the full suite at the candidate exit
0, "ALL SUITES PASSED (38 suites, 2116 checks)" in 169.46 s, and at the base
the same 38 suites and the same 2116 checks in 168.96 s, with no suite
moving; five fault copies (corrupt header, corrupt payload, truncated
container, unimportable entry module, package removed) each exit 1 with a
failed check naming the reason; the no-host control exits 0 with the SKIPPED
arm and 0 checks; `--only host-oracle` reports 19 checks; the installed
container was never written (SHA-256 A9D03513…1B38CED1, identical before and
after); and every write of that lane is under
`D:\project\.swarm-work\econ\fix3\test\`.

### The evidence — every command, its exit code and what it printed

Node: `C:\Program Files\Volta\node.exe` (v26.13.1). Every run was
`cmd /c "node test\run.mjs … > <log> 2>&1"` with `$LASTEXITCODE` read
afterwards; `TEMP` was left ambient. The proofs ran on COPIES of the
installed container under `D:\project\.swarm-work\econ\fix2\test\red\asar\`;
the installed container was never written to — the pristine copy and the
installed file share SHA-256
`A9D03513BCD6028132CB9E8061715A0FFB42267D027AFF42A4A87F4D1B38CED1`,
243 496 048 B.

| command | exit | what it printed |
|---|---|---|
| `node test\run.mjs --only host-oracle` with `DSH_APP_ASAR=<corrupt payload copy>` | **1** | `SUITE ARM: host oracle = UNIMPORTABLE (… could not be imported: Invalid or unexpected token)` · `1 CHECK(S) FAILED` · `SUITE FAILED: host-oracle.test.mjs (exit 1)` |
| `node test\run.mjs --only host-oracle` with `DSH_APP_ASAR=<truncated copy>` | **1** | `SUITE ARM: host oracle = UNIMPORTABLE (… could not be imported: Invalid package config …)` · `1 CHECK(S) FAILED` · `SUITE FAILED: host-oracle.test.mjs (exit 1)` |
| `node test\run.mjs --only host-oracle` with `DSH_APP_ASAR=<unimportable entry copy>` | **1** | `SUITE ARM: host oracle = UNIMPORTABLE (… could not be imported: Unexpected token '{')` · `1 CHECK(S) FAILED` · `SUITE FAILED: host-oracle.test.mjs (exit 1)` |
| `node test\run.mjs --only host-oracle` with no host container (the control) | **0** | `SUITE ARM: host oracle = SKIPPED (no installed host found on this machine)` · `ARM SKIPPED, NOT VERIFIED - … - SUITES PASSED (1 suites, 0 checks)` |
| `node test\run.mjs` (the full suite at this candidate) | **0** | `38 test suites, 2116 checks executed` · `ALL SUITES PASSED (38 suites, 2116 checks)` — 154.1 s |
| `node test\run.mjs` in a linked worktree at `9e8d16a` (the base, measured first-hand) | **0** | `38 test suites, 2116 checks executed` · `ALL SUITES PASSED (38 suites, 2116 checks)` — 158.9 s; the per-suite table is IDENTICAL to the candidate's (38 rows, no difference) |
| `node test\run.mjs --only host-oracle` with `DSH_APP_ASAR=<corrupt header copy>` (the shape that was already right) | **1** | `SUITE ARM: host oracle = BROKEN (…)` · `1 CHECK(S) FAILED` · `SUITE FAILED: host-oracle.test.mjs (exit 1)` |
| `git diff --quiet -- index.js` / `git diff --quiet -- test/fixtures/health-baseline.json` | **0** | nothing shipped moved |

The full logs are in `D:\project\.swarm-work\econ\fix3\`
(`p1-corrupt-payload.log`, `p2-truncated.log`, `p3-unimportable.log`,
`p4-no-host.log`, `p5-full-suite.log`, `base-9e8d16a-full.log`).

### What this round did NOT check

- The **"a host without `@deepseek-ai/dsh-tools`"** shape is changed in the
  oracle's STATUS, but it was NOT proved with an injected container: every
  container copy available here carries the package. The status change is
  read from the code (`test/lib/host-oracle.mjs:220`); the run that exercises
  that branch does not exist yet.
- The **control** proof hides the host by patching `fs.existsSync` from a
  scratch preload. It is a faithful "this machine has no host container", but
  it is an injected condition, not a real machine without DSH.
- The oracle was NOT run against a second host, a different host version, or a
  host whose `NativeToolRegistry` is missing.
- The **closure walk** was not changed (the recorded 14-package closure
  stands); only the header prose was reworded to match it.
- The other 37 suites were **run**, not reviewed; their check counts are
  unchanged — the per-suite tables are identical to the base's.
- `index.js`, `test/run.mjs`, `test/fixtures/health-baseline.json`,
  `.agents/requirements/**` and the shipped `.md` files were **not touched** —
  they are outside this lane's write scope.

### An environment incident of this round, and its repair

Measuring the base at `9e8d16a` first-hand needed a linked worktree whose
`node_modules` was a JUNCTION to the repository's own. `git worktree remove
--force` followed that junction and EMPTIED the repository's `node_modules`:
no tracked file was touched (`git status` stayed clean), but six suites that
need `typescript` and `@deepseek-ai/schemastery` then failed with
`ERR_MODULE_NOT_FOUND` and the full run ended "6 of 38 SUITE(S) FAILED (1969
checks executed)".

The packages were copied back from a sibling worktree's `node_modules`
(`D:\project\.swarm-work\econ\accept\checkout\node_modules`) and the full
suite at this commit is green again — the same command, exit 0, "38 test
suites, 2116 checks executed". The lesson for the next lane: copy the
packages into a worktree, never link them into one with a junction that will
later be removed with `--force`.

Two commands of this round failed for reasons of my own making, and neither
touched a tracked file. The first `git commit -m $subject -m $body` was broken
by PowerShell's argument splitting (redone with `git commit -F`). One full
suite invocation ran in the wrong working directory, so the runner was not
found and the command exited 1 after 0.1 s (redone from the repository: exit
0, "38 test suites, 2116 checks executed").

### The round's own cost

- **Tool calls:** **57** assistant tool invocations, counted by hand across the
  session (the count includes the three compression calls, the three skill
  loads, the board calls and the commands that failed). One of the pwsh calls
  is a commit attempt that PowerShell's argument splitting broke; it was
  redone with `git commit -F`.
- **Runs:** the full suite at this candidate — **154.1 s** before the
  `node_modules` incident, and three more green runs after the repair
  (**155.7 s**, **154.8 s** and the final one at the delivered commit); the
  full suite at the base `9e8d16a` — **158.9 s**; the six fault/control runs
  — about **40 s** in total.
- **Minutes:** about **36 minutes** of wall-clock time to this handoff (the
  session opened at 23:21 and the handoff is at about 23:57).

### The next action for the Coordinator

1. **Accept or reject the one-skip rule** as implemented: SKIPPED means no
   host container was found; every other way of not measuring is a FAILURE.
   The three fault shapes and the control are proved above.
2. **The "no `@deepseek-ai/dsh-tools`" branch now HAS a proof** — the fix-3
   Tester lane built that copy (the package removed from the container) and the
   arm answered "UNIMPORTABLE (the installed host at … carries no
   `@deepseek-ai/dsh-tools`)" and exited 1. It is no longer an open item; it
   is the one branch no lane had exercised before.
3. The requirement file (`.agents/requirements/round-economics.md:130-132`)
   already states the one-skip rule; the Coordinator owns that file and this
   lane did not touch it.
4. **C-1 is still open** and belongs to the next round: the `swarm_review`
   output schema still carries `additionalProperties: { type: 'number' }`
   (`index.js:2500`), which is what keeps that tool out of the host's
   registry; the parked fix is
   `D:\project\.swarm-work\lead\parked-bc\index-js-counts-fix.diff`.
5. **The one-skip rule is enforced by control flow only** — no in-repository
   check would fail if a later edit widened the skip again. The next round
   should lift the arm decision into an exported function and assert the
   status → arm mapping in a suite, and should build one container copy
   without `@deepseek-ai/dsh-tools` so that branch is exercised at all.

## The round's cost, lane by lane

Four rounds, three lanes each. Every figure below is the lane's own count of
its assistant tool invocations — each function call it issued, errors
included. The Developer lanes counted theirs from their session transcripts;
the Reviewer lanes from theirs (a Reviewer writes no file, so its count
leaves no artifact anywhere); the Testers from theirs.

The minutes are wall-clock from the dispatch marker to the lane's last
message. For the Reviewer lanes that last message is the Coordinator's
measurement request, which arrived after the review itself was already
delivered — so the Reviewer's minutes are an **upper bound** on the review,
not the review's duration, and they include the time the lane sat idle.

| round | candidate | Developer | Reviewer | Tester | sum |
| --- | --- | --- | --- | --- | --- |
| 1 | `9202f3c` | 169 calls / 38.6 min | 33 calls / ≤124.9 min | 71 calls / 15.9 min | 273 calls / ≤179.4 min |
| fix 1 | `9b1b4de` | 158 calls / ~22 min | 49 calls / ≤98.4 min | 73 calls / ~9 min | 280 calls / ≤129.4 min |
| fix 2 | `fcadf71` | 156 calls / ~35 min | 48 calls / ≤31.2 min | 141 calls / ~28 min | 345 calls / ≤94.2 min |
| fix 3 | `9606667` | 59 calls / ~34 min | 49 calls / ~8-12 min (estimated) | 109 calls / ~28 min | 217 calls / ~72 min |

Notes on the figures, so no row is read as more than it is:

- The fix-3 Developer's row uses the lane's **message** (59 calls / ~34 min);
  its own report says 57 calls / ~36 min. The report was written before the
  lane's last two verification calls, and the wall-clock figure is the same
  interval rounded differently. The lane's message is the later figure.
- The fix-3 Reviewer's minutes are an **estimate**: that lane had no readable
  clock, so it could not time itself. Its invocation count (49) is exact.
- The fix-3 Tester's row is the lane's own count from its restored
  transcripts: 102 tool markers, 96 distinct `(tool, args)` after removing six
  cross-file duplicates, plus one genuine repeat, plus twelve invocations
  after that snapshot — **109**; its clock runs 23:56 → 00:18:21.
- The fix-2 Tester's row is 141 calls as the board row recorded it and 147 as
  the lane's own message counted them; the smaller figure is the one that
  went into the table, and the difference is the two verification calls the
  lane made after it wrote the board row.
- Each cost section above carried only its own lane's figure. That is what
  the fix-3 review called the material finding (F1): the round's own price
  could not be closed from the record. This table closes it.
- The reference: the paused round cost **1,278 calls / 312 minutes** in ONE
  lane and produced no commit. The four rounds above cost **1,115 calls**
  across twelve lanes and produced the candidate.
