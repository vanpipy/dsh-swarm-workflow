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
`@deepseek-ai/dsh-tools` measures 14 packages"); the rules themselves:

1. the walk follows only `@deepseek-ai/<name>` specifiers, and only the ones
   visible in a package's ENTRY FILES (the `.js` values of its `exports` map
   and its `main`);
2. it SKIPS every relative and absolute specifier — a relative import inside
   the host's own packages is NOT followed;
3. every other bare specifier is recorded as `foreign` and is not followed —
   except `node:`, `data:` and `file:`, which are SKIPPED WITHOUT BEING
   RECORDED;
4. the dependency metadata it consults is `dependencies`,
   `peerDependencies` and `optionalDependencies` — of every visited package
   EXCEPT the host package itself, whose own metadata is never consulted;
5. a package reached only through that metadata has its entry files scanned,
   but its own metadata is not expanded: the metadata is followed one level
   deep;
6. a package that was FIRST reached through the metadata is never re-expanded
   when an import reaches it later.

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
- Against the previous round's 169 calls / 38.6 minutes this round is roughly
  a third cheaper in calls and about half the time; against the paused round's
  1 278 calls / 312 minutes it is about an **eighth** in calls (8.1×) and
  about fourteen times faster in time (22 minutes against 312 minutes).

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
2. **The requirement file still needs the reviewer's two corrections** (the
   non-capturing split and the recorded-baseline rule) — the Coordinator owns
   `.agents/requirements/**`; this lane did not touch it.
3. **The measured closure is an approximation.** If a later round needs the
   real dependency tree — for example to run the oracle against a host whose
   package layout differs — that round must re-implement the walk, which
   moves the recorded baseline and the fixture's `runtimeClosure`.
4. **Accept or reject the `coverage` block** in
   `test/fixtures/host-oracle.json` as the round's record of what the oracle
   measured: seven definitions, six registered through `ctx.tools.register`,
   one (`enable_agent_teams`) served by the include source.

---

## The second fix round (2026-12-20, after the second review)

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
| **N4** — the report must not repeat the notes | **met** | the section above ("The reasoning lives in the notes file"); `.agents/scratch/round-economics-notes.md` | the duplicated narrative is one pointer plus the six closure rules; the verdicts, the file:line map, the command table and the limits stay here |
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
| `node test\run.mjs --only host-oracle` | `…\red\m1-broken` (`compareWithBaseline`'s two "disappeared" branches emptied) | **1** | `SUITE CHECKS: 19` · `2 CHECK(S) FAILED` — `FAILED: the comparison reports exactly one recorded complaint as disappeared`; `FAILED: the comparison reports exactly one recorded refusal as disappeared`; `SUITE FAILED: host-oracle.test.mjs (exit 1)` |
| `node test\run.mjs --only host-oracle` | `…\red\n3-broken` (the container read throws) | **1** | `SUITE ARM: host oracle = BROKEN (the host oracle could not measure the installed host at D:\software\dsh\resources\app.asar: injected oracle fault: the installed host container could not be read)` · `SUITE CHECKS: 1` · `1 CHECK(S) FAILED` — `FAILED: the host oracle could measure the installed host (…)` |
| `node test\run.mjs --only host-oracle` | `…\red\n3-oldsweep` (the same fault, the old one-try catch) | **0** | `SUITE ARM: host oracle = SKIPPED (the host oracle could not measure the installed host at …: injected oracle fault: …)` · `SUITE CHECKS: 0` — the false green, before the fix |
| `node test\run.mjs --only host-oracle` | `…\red\n5-stable` (the recorded baseline's message and reason reworded) | **0** | `SUITE CHECKS: 19` · `ALL CHECKS PASSED` — the reworded complaint is still the same complaint |
| `node test\run.mjs --only host-oracle` | `…\red\n5-oldkey` (the same reword, the old keys restored) | **1** | `SUITE CHECKS: 19` · `4 CHECK(S) FAILED` — the complaint becomes "unrecorded" and "disappeared" at once, for the violation and for the registration |
| `node test\run.mjs --only host-oracle` | `…\red\tripwire` (the COPY's `index.js:2500` fixed to `additionalProperties: false`, the fixture forgotten) | **1** | `SUITE CHECKS: 19` · `2 CHECK(S) FAILED` — `FAILED: every recorded schema violation is still reported by the host (…)`; `FAILED: every recorded refused registration is still refused by the host (…)` — the round's central tripwire |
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
  the board update and the handoff message add three more, so the lane's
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
3. The requirement file still needs the reviewer's two corrections — the
   Coordinator owns `.agents/requirements/**`; this lane did not touch it.
