# Campaign 2 — fix round (non-blocking) — lane report

Lane: `skill-lane` (Developer, test bed). Round: E2 follow-up on finding **E-F-1** ("the bundle ships no way to run the host's own loader path").

## 0. Status in one line

**This lane changed nothing under `D:\project\dsh-plugins\dsh-swarm-workflow`.** The Lead's stop order arrived during the
investigation phase, before the first edit to any bundle file. Everything below is evidence, not a delivery.

## 1. Files I changed in this lane

None. The only writes were three disposable scratch scripts under `%TEMP%\dsh-e2\`:

| scratch file | what it does | state |
|---|---|---|
| `%TEMP%\dsh-e2\list.mjs` | first lister: walks the asar header, prints every package root | written; superseded |
| `%TEMP%\dsh-e2\list2.mjs` | fixed lister: one `openSync`, one `readSync` per entry; prints name@version, path, main | written; ran successfully |
| `%TEMP%\dsh-e2\extract1.mjs` | extracts the host's loader packages and the service packages into `%TEMP%\dsh-e2\host\node_modules\@deepseek-ai\<name>` and lists their files | written; **never run** (the round stopped here) |

No file under the bundle was written in this lane: not `test/lib/host-cordis.mjs`, not `test/gating.test.mjs`,
not any other test file, not the policy files, not `tools/`, not `README.md`.

## 2. Files I changed in EARLIER lanes (still physically in the tree)

| file | what I changed (current line numbers as of my read today) | acceptance evidence |
|---|---|---|
| `test/method.test.mjs` §8 — task-32 (F-24, the coordination-call exemption list) | section header `// --- 8. the coordination-call exemption list is complete ---` at `:813`; the first check `inventory: the policy states which coordination calls do not draw on the read budget` at `:857`, plus four further checks in the same section | `node test\method.test.mjs` → `SUITE CHECKS: 171`, `ALL CHECKS PASSED`, exit 0. Discrimination proof on a throwaway copy: `FAIL  inventory: the exemption list names every coordination surface the runtime note lists -> the exemption list does not name job_list` → `1 CHECK(S) FAILED`, exit 1; the control copy exited 0. `node test\run.mjs` → `ALL SUITES PASSED (8 suites, 641 checks)`. `node tools\check-policy.mjs` → `RESULT: CLEAN`, `passed: 37 failed: 0`. |
| `test/method.test.mjs` §11 — task-50 (A4, the skill core's structure and handover format) | section header `// --- 11. the skill core's structure and its handover format are guarded ---` at `:964`; `inventory: the numbered sections of the skill core are complete, in order and unique` at `:1037`; `inventory: the handover section states the format the skill mandates` at `:1094` | method suite 175 → 177 checks, `ALL CHECKS PASSED`, exit 0. Four negative proofs on a throwaway copy, each exit 1 with the defect named: `the top-level sections skip 9: they run 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14`; `the top-level sections are not in number order: 1, 2, 3, 4, 5, 6, 7, 8, 10, 9, 11, 12, 13, 14`; `the section number 9 names more than one section`; `the handover format block does not state: check:`. `node test\run.mjs` → `ALL SUITES PASSED (8 suites, 680 checks)`. |
| `skills/swarm-engineering/swarm-engineering.md` — task-16 (F-09/F-10) | §14 title `## 14. The Verification Paths This Host Offers` (`:845`) and §14.1 title `### 14.1 No End-of-Turn Trigger Exists on This Host` (`:867`); two body lines reworded (`:855-856`, `:869-871`) | `node test\verbatim.test.mjs` → `ALL CHECKS PASSED`, exit 0. Failure proof: with both titles reverted → `FAIL … keeps the adapted §14 heading` / `FAIL … keeps the adapted §14.1 heading`, `2 CHECK(S) FAILED`, exit 1. |
| `test/verbatim.test.mjs` — task-16 | `ADAPTED_SKILL_HEADINGS` (the two adapted §14 titles) | as above (the pins are what made the revert fail loudly). |
| `tools/check-policy-sync.ps1`, `skills/swarm-engineering/languages/typescript.md`, `test/method.test.mjs` (the five-language §0 check) — task-30 (F-22) | **delivered as scratch copies + `changes.diff`, not written by me into the tree**: the task's write scope was "only inside a scratch copy"; the final files were `%TEMP%\dsh-campaign-fix-craft\out\…` + `changes.diff`, for the Lead to apply. The Lead's message records that this guard patch is accepted and verified (a Refresh on a copy writes 23,840 B / 0 CR and is byte-stable on the second run). | from that round: `node tools\check-policy.mjs` → `passed: 37 failed: 0`, `node tools\check-policy.mjs --self` → `passed: 27 failed: 0 not comparable: 0 skipped: 2`, `node test\run.mjs` → `ALL SUITES PASSED (8 suites, 636 checks)`, plus four failure proofs (delete9 / swap910 / dup9 / proof). |

### 2a. On the duplicate declarations the Lead reported

The Lead's message states that `test/method.test.mjs` holds three copies of `inventory: the README states the number of suites
the runner runs` (lines 705, 742, 782) and declares `runner`, `runnerSuites`, `README_SUITES`, `STEP_WORDS` and
`readmeSuiteCounts` more than once, which would be a SyntaxError.

**Two read-only greps of the file, run just now (no edit), show a different state:**

```
grep -n "runnerSuites|README_SUITES|STEP_WORDS|readmeSuiteCounts|the README states the number of suites the runner runs" test/method.test.mjs
:698: const runnerSuites = suiteList === null ? 0 : (suiteList[1].match(/\.test\.mjs/g) ?? []).length
:700: const expectedSuites = runnerSuites + 1
:705: check('inventory: the README states the number of suites the runner runs', () => {
:712:       + `(${runnerSuites} test suites and the policy self-check)`,
```

i.e. **one** copy of the check (`:705`), **one** `const runnerSuites` (`:698`), and no occurrence at all of `README_SUITES`,
`STEP_WORDS` or `readmeSuiteCounts`. My own additions are present and intact: the section comments run `:328` (1) → `:349` (2)
→ `:397` (3) → `:441` (4) → `:498` (5) → `:562` (6) → `:616` (7) → `:813` (8) → `:898` (9) → `:925` (10) → `:964` (11),
with my labels at `:857`, `:1037` and `:1094`.

Two honest readings, and I cannot choose between them from here: either the duplicates were removed between the Lead's
message and my grep (the Lead's own reconciliation, or another lane's edit), or the Lead read an intermediate state. What
I can state as fact: **I made no edit to `test/method.test.mjs` in this lane**, and the identifiers my two additions use
(`SURFACE_NAME`, `skillCoreSections`, `NUMBERED_SECTION`, `numberedSections`, `parentOfHeading`) are not among the names the
Lead listed. I did not run the suite, so I cannot certify that the module loads — see §5.

## 3. What I was in the middle of changing when the Lead's message arrived

**Planned, not started (zero lines written):**

- `test/lib/host-cordis.mjs` — extend it beyond `:22` `PACKAGES = ['cordis', 'cosmokit']` and `:82-102` `extractRuntime`
  so it can also provide the host's **real** service packages from the packed asar, not just the real cordis runtime.
- `test/gating.test.mjs` (host arm only, `:648-686`) — install those real services instead of the fake `hostServices()`
  (`:92-105`), observe the plugin's registrations in the real registries, and print the `SUITE ARM: host asar = …` line plus
  the service set that was actually observed.

**In flight in `%TEMP%`:** `extract1.mjs` — written, not run. It extracts
`dsh/node_modules/@deepseek-ai/{dsh-app-boot,dsh-plugin-manager,cordis-plugin-loader,dsh-system-prompt,dsh-skill,dsh-tools,dsh-commands}`
into `%TEMP%\dsh-e2\host\node_modules\@deepseek-ai\<name>` and lists their files, so that the host's own loader source
could be read and cited by `file:line`.

**Undecided:** the branch. AC1 offers (1) provide the host's real service packages and observe the registrations, or
(2) prove with a `file:line` that the loader cannot be reproduced outside the host process and make the suite say so.
The evidence needed for that decision — the loader's own source — had not been read when the stop order arrived.

## 4. Evidence already in hand (hand-over for the next attempt)

**The container and how to read it:** `D:\software\dsh\resources\app.asar`. The bundle's own reader
`test/lib/asar.mjs` reads it in place — `readAsarHeader(asarPath)` → `{header, base}` (`:32-45`),
`findPackageRoots(header, scope, names)` (`:54-67`), `extractAsarTree(asarPath, header, base, sourcePath, destDir)`
(`:77-102`, writes the CONTENTS of one container directory to disk, skips `unpacked` entries). No copy of the container is needed.

**Container layout** (from my `list2.mjs`): top level `dsh/ node_modules/ lib/ package.json renderer/`; **794** package
roots in total (nested `node_modules` included).

**The host's loader packages — their real names and their paths inside the container:**

| package | version | path in the container | main |
|---|---|---|---|
| `@deepseek-ai/cordis-plugin-loader` | 1.0.6 | `dsh/node_modules/@deepseek-ai/cordis-plugin-loader` | `lib/index.js` |
| `@deepseek-ai/dsh-plugin-manager` | 0.2.1-rc.5 | `dsh/node_modules/@deepseek-ai/dsh-plugin-manager` | `lib/index.js` |
| `@deepseek-ai/dsh-app-boot` | 0.2.1-rc.5 | `dsh/node_modules/@deepseek-ai/dsh-app-boot` | `lib/index.js` |
| `@deepseek-ai/dsh-client-ui-plugin-manager` | 0.2.1-rc.5 | `dsh/node_modules/@deepseek-ai/dsh-client-ui-plugin-manager` | `lib/index.js` |

**The service packages found under `dsh/node_modules/@deepseek-ai/`:** `dsh-system-prompt`, `dsh-skill`, `dsh-tools`,
`dsh-commands`, `dsh-subagent`, `dsh-subagent-fork-in-process`, `dsh-subagent-spawn-in-process`,
`dsh-experimental-worktree`, `dsh-experimental-tool-worktree`, `dsh-experimental-agent-team`,
`dsh-experimental-tool-agent-team`, `dsh-experimental-agent-team-profile`, `dsh-tool-subagent`,
`dsh-tool-subagent-control`, `dsh-skill-filesystem`, `dsh-skill-office`, `dsh-skill-badge`, `dsh-client-ui-subagent`,
`dsh-client-ui-settings-subagent`, `dsh-client-ui-agent-team` — all at `0.2.1-rc.5`, each with `main=lib/index.js`.
**Unresolved:** the package that provides the `agents` service (`AgentRegistry`) — no package named `dsh-agent` exists under
that scope, so the next attempt must resolve it (it may be nested, or named differently).

**What the bundle does today (the gap E-F-1 names):**

- `test/lib/host-cordis.mjs:22` — `const PACKAGES = ['cordis', 'cosmokit']`; `:82-102` `extractRuntime` extracts exactly
  those two into `<target>/node_modules/@deepseek-ai/` and returns the cordis entry; `:113-134` `loadHostCordis()` returns
  `{module, path, moduleId, source}` or `null`; the temp dir goes at process exit.
- `test/gating.test.mjs:648-686` — the host arm loads that real cordis and then installs the **fake** services from
  `hostServices()` (`:92-105`: `systemPrompt.section`, `agents`, `skills.register`, `tools.register`, `teams`,
  `worktrees`, `subagents`). So the host's real service packages are never installed, and the plugin's registrations land
  in the fakes, not in a host registry. The absent-asar path prints
  `host runtime: NOT FOUND - the [host runtime] arm is SKIPPED, not passed` and
  `HOST RUNTIME ARM SKIPPED - NOT VERIFIED (no host runtime found on this machine) - …`; the summary line today is
  `SUITE ARM: host runtime = ${hostArm}`.

**Round E's evidence, re-read (target list item 5):** `.agents/reports/campaign-2-round-e-host-composition.md` (150 lines) —
V2-05 **NOT MET**, 0 Blocking / 2 Material / 3 Non-blocking. Its container was the defect, not the plugin: the service
packages export their service CLASS as the package default, so its direct apply threw
`Class constructor SystemPrompt cannot be invoked without 'new'`, `systemPrompt` never materialised, the plugin's `apply`
never ran, and 13 of 19 assertions failed for that reason. Its own negative proof was inconclusive.

## 5. What I did NOT cover — and what is UNVERIFIED

- **The branch decision (AC1) — not made.** The loader source was never read, so the "can the bundle reproduce the host's
  convention?" question is unanswered.
- **AC1, AC2, AC3, AC4 — none verified.** No new check was added; no service was provided; no registration was observed;
  no negative proof was produced; the absent-asar behaviour was not exercised.
- **AC5 — not verified.** I did **not** run `node test\run.mjs` in this lane, so I cannot certify that the suite loads or
  that it exits 0. The grep in §2a is a static read, not a run.
- **`test/lib/host-cordis.mjs` and `test/gating.test.mjs` — unchanged** by this lane.
- **The `agents` service package** (`AgentRegistry`) — its package name inside the container is unresolved.
- **The report the Lead originally named for this round**, `.agents/reports/campaign-2-round-e2-host-services.md`, was **not
  written**: the stop order redirected the report to `.agents/reports/campaign-2-fix-round-nb.md` (this file).
- **The board task** — there is none for this lane: `team_task_list` (all pages) plus a grep of the full listing spill for
  `Round E2|host services|E2-01|V2-09` returned no match, and the newest task on the board is task-68 (Round H, completed).
  The requirement is therefore cited from the Lead's brief and round E's finding E-F-1; no task id is claimed here.
- **Two defects in my own scratch lister** (not the bundle's): `list.mjs` opened and read the whole 180 MB container once
  per package (794 times) and never finished — fixed in `list2.mjs` by opening the container once and reading only the bytes
  of each entry; and `pkg.exports` may be a string rather than an object, which threw
  `TypeError: Cannot read properties of undefined (reading 'join')` on the first run.

## 6. The threshold that ended the work

**Instruction, not budget.** The Lead's stop order ("Stop editing the tree now, and report what you have") arrived while the
loader packages were being staged for reading; the 35-call investigation budget was not the limit — about 8 of the 35
investigation calls had been spent (3 of them are the read-only attribution greps in §2a, run after the stop order to make
this report accurate rather than to continue the work).

## 7. What the next attempt should start from

1. Run `%TEMP%\dsh-e2\extract1.mjs` (already written) and read, with `file:line`, the host's own convention for applying a
   service package — `dsh-app-boot/lib/index.js`, `dsh-plugin-manager/lib/index.js`, `cordis-plugin-loader/lib/index.js`,
   and the default export of `dsh-system-prompt/lib/index.js`.
2. Decide the branch on that evidence: if a class-style service plugin can be applied with the host's own loader inside a
   plain cordis context, take branch 1; otherwise take branch 2 and cite the step that needs the app-boot/plugin-manager
   context, then make `test/lib/host-cordis.mjs` print a named SKIP that says exactly which host services it could not
   provide (SKIPPED is never PASSED).
3. Resolve the `agents` service package name before expecting the plugin's third injected service (`index.js:49`
   `inject = ['systemPrompt', 'agents', 'skills']`) to materialise.
