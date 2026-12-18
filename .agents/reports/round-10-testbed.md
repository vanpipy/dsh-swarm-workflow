# Round 10 — the shipped test bed (P-10)

**Requirement:** `P-10` — *the suite that ships with the plugin really tests what it claims.*
**Board task:** `task-44` ("R10: the shipped test bed"), read read-only; this session is **not** a team member, so the task could not be claimed or completed from here — the Lead owns that move.
**Subject under test (READ-ONLY):** `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` — the plugin **as installed on this host**.
**Scratch (all mutations happened here):** `%TEMP%\dsh-campaign-r10-testbed\` = `C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r10-testbed\`.
**Node (not on PATH):** `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe` (v24.21.0).
**Shell:** the `pwsh` tool = Windows PowerShell 5.1. npm is not installed, so `npm test` was not run.
**Role:** Tester lane. I report; I fixed nothing.

> The installed tree, the reference tree (`D:\project\dsh-plugins\dsh-swarm-workflow`) and the canonical (`D:\project\lazible-jcode\config`) were **not modified**. Every injection was made in a throwaway copy under `%TEMP%`. The reference tree received exactly one file: this report.

---

## 1. Verdict

| # | Acceptance criterion | Verdict | The one command that proves it |
|---|---|---|---|
| C1 | For each sampled check: inject the defect it claims to catch into a `%TEMP%` copy, run the suite there, record a **non-zero exit** and a **named failing check** | **MET** | `& $node "$scratch\s3-method\test\method.test.mjs"` → exit **1**, `FAIL  craft: shared section 3 carries exactly the twelve pieces 3.1 to 3.12` — 11 such proofs in §3, spread over 8 of the 8 runner steps |
| C2 | Run the **same suite on the shipped copy** and record it green | **MET** | `& $node "$installed\test\method.test.mjs"` → exit **0**, `SUITE CHECKS: 175`, `ALL CHECKS PASSED` (all 7 suites green in one sweep, §2) |
| C3 | The sample is **documented**: how many, how chosen, spread across the suite files | **MET** | §3 (selection rule + table of 11 named-failure proofs over encoding ×2, verbatim ×2, method ×2, render-prompt, gating, swarm-tools, skill-stamp, and the runner's 8th step) |
| C4 | Fault class (a): hunt for a check that **cannot fail** (passes whatever happens) | **MET as a hunt, nothing found** | Every one of the 11 sampled defects produced a *named* failing check and exit 1 — no sampled check was shown to be unfailable. One adjacent weakness found and reported as F-2 (not a cannot-fail check: the run still fails, but the failing check is not named) |
| C5 | Fault class (b): a suite arm that reports **SKIPPED** in a way that reads as **PASSED** | **NOT MET** | `& $node "$scratch\s9-nohost\test\run.mjs"` → exit **0**, final line `ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (8 suites, 637 checks)` → finding **F-1** |
| C6 | The installed tree was left untouched; the shipped suite is green as shipped | **MET** | `& $node "$installed\test\run.mjs"` → exit **0**, `ALL SUITES PASSED (8 suites, 667 checks)`; the 7 per-suite runs in §2 are all exit 0 |

**Conclusion.** The shipped suite discriminates: for every defect I injected into the defect it claims to catch, the suite failed with a named check and a non-zero exit, and the same suite is green on the installed copy. Two residuals are reported: the runner's skipped-arm verdict still contains the substring `SUITES PASSED` and still exits 0 (**F-1**), and `test/swarm-tools.test.mjs` loses its failure diagnostics when a lookup throws before the report is printed (**F-2**).

---

## 2. Commands

All commands were executed in the `pwsh` tool (Windows PowerShell 5.1). `$node` and `$installed`/`$scratch` are bound exactly as below; the `node` invocations are verbatim.

### 2.1 Setup

```powershell
$node      = 'C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
$installed = 'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow'
$scratch   = Join-Path $env:TEMP 'dsh-campaign-r10-testbed'   # C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r10-testbed
$base      = Join-Path $scratch 'base'
```

`$base` is a full recursive copy of the installed tree (165 files) — the template for every sample. Each sample is a fresh copy of `$base`:

```powershell
function New-Sample([string]$name) { $d = Join-Path $scratch $name; if (Test-Path $d) { Remove-Item $d -Recurse -Force }; Copy-Item -LiteralPath $base -Destination $d -Recurse -Force; return $d }
```

Every mutation was written back as explicit UTF-8 (BOM preserved when present), never through `Set-Content`:

```powershell
function Edit-Utf8([string]$path, [scriptblock]$fn) {
  $bytes = [System.IO.File]::ReadAllBytes($path)
  $hasBom = ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF)
  $enc = New-Object System.Text.UTF8Encoding($hasBom)
  $text = $enc.GetString($bytes); if ($hasBom) { $text = $text.Substring(1) }
  [System.IO.File]::WriteAllText($path, (& $fn $text), $enc)
}
```

(Run each suite with `& $node (Join-Path $dir 'test\<suite>')`, capturing the exit code with `$LASTEXITCODE`.)

### 2.2 Baseline on the installed tree (read-only)

```powershell
& $node "$installed\test\run.mjs"
```

```
ALL SUITES PASSED (8 suites, 667 checks)
```

Per-suite green sweep on the installed tree (verbatim command):

```powershell
foreach ($s in @('encoding.test.mjs','verbatim.test.mjs','method.test.mjs','render-prompt.test.mjs','gating.test.mjs','swarm-tools.test.mjs','skill-stamp.test.mjs')) {
  & $node (Join-Path $installed ('test\' + $s)) *> (Join-Path $scratch ("green-" + $s + ".log"))
  ...
}
```

Output (exit code and the suite's own summary lines):

```
encoding.test.mjs      exit=0  SUITE CHECKS: 4 | ALL CHECKS PASSED
verbatim.test.mjs      exit=0  SUITE CHECKS: 45 | ALL CHECKS PASSED
method.test.mjs        exit=0  SUITE CHECKS: 175 | ALL CHECKS PASSED
render-prompt.test.mjs exit=0  SUITE CHECKS: 153 | ALL CHECKS PASSED
gating.test.mjs        exit=0  SUITE ARM: host runtime = ran (D:\software\dsh\resources\app.asar) | SUITE CHECKS: 103 | ALL CHECKS PASSED (103 checks) - host runtime arm: ran (D:\software\dsh\resources\app.asar) - local model arm: ran
swarm-tools.test.mjs   exit=0  SUITE CHECKS: 79 | ALL CHECKS PASSED (79)
skill-stamp.test.mjs   exit=0  SUITE CHECKS: 108 | ALL CHECKS PASSED
```

### 2.3 The injections (one line each; the exact before/after strings are in §3)

```powershell
# s1-encoding      U+FFFD into README.md
# s1b-mojibake     U+9225 into README.md
# s2-verbatim      rename '## 12. Swarm Orchestration' in prompt-overlay.md
# s2b-jcode        append 'jcode run' to prompt-overlay.md
# s3-method        delete the '### 3.6 ...' block from skills\swarm-engineering\shared.md
# s3b-pkgfiles     remove "docs/" from the package.json "files" array
# s4-render        truncate the coordinator overlay in index.js
# s5-gating        swallow the registration refusal again in index.js
# s6c-tools        empty the swarm_child description in index.js
# s6/s6b-tools     do not build swarm_child at all in index.js
# s7-stamp         make the skill stamp a constant in index.js
# s8-policy        corrupt the first bundleSha256 in docs\host-adaptation.json
# s9-nohost        make the host runtime undiscoverable in test\lib\host-cordis.mjs
```

### 2.4 The runner step that is not a suite

`node test/run.mjs` runs 8 steps (installed `test/run.mjs:33-41`): the 7 suites above plus the policy self-check `tools/check-policy.mjs --self` as step 8.

---

## 3. Failure proofs

**Selection rule (how the sample was chosen).** One check per runner step, taken as the most load-bearing claim that step makes about the *shipped artefacts* (not about the test's own internals), so the sample necessarily spans every suite file rather than several checks from one file. Where a suite offered a second, independent claim on the same artefact, I took it as well; that is why encoding, verbatim and method appear twice. Sample size: **8 steps → 11 named-failure proofs**, plus **1 extra probe** that produced a crash instead of a named check, plus **1 skip-path probe** for fault class (b) — **13 injections in total**.

### 3.1 The eleven named-failure proofs

| # | Suite / step | The claim the check makes | The defect injected (and where) | Exit | Observed failing line (verbatim) |
|---|---|---|---|---|---|
| 1 | `encoding.test.mjs` | no shipped text file carries the replacement character | U+FFFD appended to `README.md` | 1 | `FAIL  no scanned file carries the replacement character U+FFFD outside docs/validation/ -> README.md` |
| 2 | `encoding.test.mjs` | no shipped text file carries the em-dash mojibake signature | U+9225 appended to `README.md` | 1 | `FAIL  no scanned file carries the em-dash mojibake signature (U+9225, the bytes e9 88 a5) -> README.md` |
| 3 | `verbatim.test.mjs` | the policy keeps its orchestration section | `## 12. Swarm Orchestration` → `## 12. Swarm Coordination` in `prompt-overlay.md` | 1 | `FAIL  prompt-overlay.md: keeps the orchestration section` |
| 4 | `verbatim.test.mjs` | the policy names no surface of another host | appended the line `jcode run` to `prompt-overlay.md` | 1 | `FAIL  prompt-overlay.md: names no Jcode surface` |
| 5 | `method.test.mjs` | `shared.md` §3 carries exactly the twelve pieces 3.1–3.12 | the whole `### 3.6 Time, concurrency and ordering` block deleted from `skills/swarm-engineering/shared.md` | 1 | `FAIL  craft: shared section 3 carries exactly the twelve pieces 3.1 to 3.12` **and** `FAIL  craft: shared every piece carries at least one rule` |
| 6 | `method.test.mjs` | the package ships the adaptation record and the guard | `"test/", "docs/", "tools/"` → `"test/", "tools/"` in `package.json` `files` | 1 | `FAIL  inventory: the package ships the record and the guard -> the package does not ship docs/host-adaptation.md, docs/host-adaptation.json` |
| 7 | `render-prompt.test.mjs` | the coordinator view carries exactly the sections of the files it is composed from | in `index.js` `composeCoordinatorPrompt`: `input?.overlay ?? '',` → `(input?.overlay ?? '').split('## 12. Swarm Orchestration')[0],` | 1 | `FAIL  coordinator: the view carries exactly the sections of the files it is composed from -> missing: 12. Swarm Orchestration | missing: 12.1 Mission and Ownership | … | missing: 12.10 Completion Criteria` **and** `FAIL  coordinator: the policy in the view has every section the note says it has -> the policy in the view is missing section 12` |
| 8 | `gating.test.mjs` | a host that refuses a registration has the refusal reported | in `index.js`: `reportRefusedRegistration(definition.name, error)` → `void error` (the refusal swallowed again) | 1 | `FAIL [host runtime] J the refusal is reported -> false (expected true)` **and** `FAIL [local model] J the refusal is reported -> false (expected true)` (summary: `2 CHECK(S) FAILED - host runtime arm: ran (D:\software\dsh\resources\app.asar) - local model arm: ran`) |
| 9 | `swarm-tools.test.mjs` | every tool definition carries a description | in `index.js`: the `swarm_child` `description:` string → `''` | 1 | `FAILED 1 of 79 checks` / `  FAIL swarm_child carries a description` |
| 10 | `skill-stamp.test.mjs` | a change to a shipped file re-registers the skills | in `index.js`: the computed `stamp` (a `[ … ].join('\|')` expression) → the constant `'constant'` | 1 | `FAIL a change to runtime-note.md alone re-registers the skills -> 10 (expected 20)`, `FAIL the re-registered skill carries the changed note -> undefined (expected true)`, `FAIL the previous registrations are disposed when the skills are re-registered -> 0 (expected 10)`, `FAIL a change to the skill file alone re-registers the skills -> 10 (expected 30)`, `FAIL a change to a craft file alone re-registers the skills -> 10 (expected 40)`, … |
| 11 | runner step 8 (`tools/check-policy.mjs --self`) | every adapted section of the policy is still the section the record was written for | the first `bundleSha256` in `docs/host-adaptation.json` altered (first 8 hex → `DEADBEEF`) | 1 (runner) | `FAIL    prompt-overlay.md :: 2.2.2 Tool-Call Budgets  the record is out of date: the bundle section changed since it was recorded (recorded DEADBEEFB7DAE263C26523ED7931D7F37BADC2E0F4C91517DE0DC876BDCF56CF, now 0F9AF31FB7DAE263C26523ED7931D7F37BADC2E0F4C91517DE0DC876BDCF56CF)` → `SELF CHECK: 24 recorded section(s), 2 drifted, 0 not comparable, 2 skipped` → `RESULT: NOT CLEAN - 2 failed, 0 not comparable, 2 skipped (0 blocking)` → runner: `SUITE FAILED: policy self-check (exit 1)` → `1 of 8 SUITE(S) FAILED (667 checks executed)` |

(`…` above marks an elision by me; the logs hold the full list.)

### 3.2 The extra probe — a defect that fails the run *without* naming the check

| Probe | Suite | Defect | Exit | Observed |
|---|---|---|---|---|
| 12 | `swarm-tools.test.mjs` | in `index.js`, `swarm_child` is never built (filtered out of the tool list) | 1 | `Error: no tool named swarm_child` / `    at tool (file:///.../test/swarm-tools.test.mjs:63:34)` / `    at file:///.../test/swarm-tools.test.mjs:386:24` — **no** `FAIL …` line, **no** `SUITE CHECKS:` line, **no** summary line |

This is reported as **F-2**. It is not a cannot-fail check (the run does fail), but it destroys the evidence the check would have produced.

### 3.3 The skip-path probe (fault class b)

| Probe | What was done | Observed |
|---|---|---|
| 13 | copy `s9-nohost`: `test/lib/host-cordis.mjs` patched so no host root is found (`return roots` → `return []`), and `DSH_APP_ASAR` / `DSH_INSTALL_ROOT` / `DSH_HOME` / `DSH_CORDIS_MODULE` cleared | `node test\gating.test.mjs` → exit **0**, prints `host runtime: NOT FOUND - the [host runtime] arm is SKIPPED, not passed`, `SUITE ARM: host runtime = SKIPPED (no host runtime found on this machine)`, `SUITE CHECKS: 73`, `HOST RUNTIME ARM SKIPPED - NOT VERIFIED (no host runtime found on this machine) - 73 checks passed, the host runtime was not exercised`; **no** line begins `ALL CHECKS PASSED` (the suite's own wording is honest, `test/gating.test.mjs:592-597`) |
| 13b | the same copy, whole runner | `node test\run.mjs` → exit **0**, final line `ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (8 suites, 637 checks)` |

The suite is honest; **the runner's verdict line is not** — it still carries the substring `SUITES PASSED` and the process still exits 0 for a run that never exercised the host runtime (637 checks instead of 667). See **F-1**.

### 3.4 Green counterpart

For every proof above, the same suite on the **installed** tree is green (§2.2). The installed tree was never modified: the only writes in this session were under `%TEMP%\dsh-campaign-r10-testbed\` and this report file.

---

## 4. Findings

### F-1 — The runner's "arm skipped" verdict still reads as a pass (Non-blocking)

* **Where:** `test/run.mjs:95-103` (installed) — the skipped-arm branch (`:99`) and `process.exit(failed === 0 ? 0 : 1)` (`:103`); the arm is recognised at `:67-70` from the `SUITE ARM: ` line the suite prints.
* **Command:**
  ```powershell
  & $node "$scratch\s9-nohost\test\run.mjs"   # exit code and final line as captured in §3.3
  ```
* **Observed:** exit code **0**; final line
  `ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (8 suites, 637 checks)`
* **Why it matters:** the run's own header comment (`test/run.mjs:18-21`) says the skipped line "does not read 'ALL SUITES PASSED'". Literally true — but the line *does* contain `SUITES PASSED`, and the exit code is 0, so a machine consumer that greps for `PASSED` or trusts the exit status reads a run that never touched the host runtime as a green run. The human reader is not misled (the line leads with `ARM SKIPPED, NOT VERIFIED`, names the arm, and the check total drops from 667 to 637), which is why I rate this **Non-blocking** rather than Material.
* **Not fixed here** (Tester lane, and `test/run.mjs` was not in my ownership). A fix would make the verdict's last token `NOT VERIFIED` rather than `SUITES PASSED`, or make the exit code distinguish "no suite failed" from "everything was verified".

### F-2 — `test/swarm-tools.test.mjs` loses its failure report when a lookup throws (Non-blocking)

* **Where:** `test/swarm-tools.test.mjs:28-31` (the `check` helper only records into an array and prints nothing), the `tool()` helper at `:61-65` (`throw new Error(\`no tool named ${name}\`)`), the first use that throws at `:386`, and the summary printed only at the end of the file.
* **Command:**
  ```powershell
  & $node "$scratch\s6-tools\test\swarm-tools.test.mjs"
  ```
* **Observed:** exit code **1**, stderr `Error: no tool named swarm_child` with the stack `at tool (file:///.../test/swarm-tools.test.mjs:63:34)` / `at file:///.../test/swarm-tools.test.mjs:386:24`; **no** `FAIL …` line for the checks that had already failed, **no** `SUITE CHECKS:` count, **no** `ALL CHECKS PASSED` / `N CHECK(S) FAILED` summary.
* **Why it matters:** the run still fails loudly, so this is not a cannot-fail check; but the diagnostics that would say *which* check failed are lost, and the runner's per-suite check total disappears for that suite. The runner reports `SUITE FAILED: swarm-tools.test.mjs (exit 1)` — correct, but uninformative.
* **Not fixed here** (Tester lane; `test/swarm-tools.test.mjs` was not in my ownership).

### F-3 — The shipped runner exercises the policy guard only in *Self* mode (Out of scope / informational)

* **Where:** `test/run.mjs:33-41` (step 8 = `tools/check-policy.mjs --self`); the guard itself lives in `tools/check-policy.mjs` and `tools/check-policy-sync.ps1` (both present in the installed tree — verified).
* **Observed:** the baseline run prints `POLICY DRIFT CHECK: mode Self | … record …\docs\host-adaptation.json` and `policy sections: 24 adapted (each recorded with a reason), 0 in sync with the canonical`.
* **Reading:** the shipped suite proves that *the bundle still matches its own adaptation record*. It does **not** prove that the bundle matches the canonical at `D:\project\lazible-jcode\config` — the canonical comparison lives in the guard's other mode and is not part of `node test/run.mjs`. That is a scoping fact, not a defect, and it is consistent with the record's own wording ("0 in sync with the canonical" — every section is an adaptation, each recorded with a reason).
* **Not covered** (see §5): I did not run the guard in any other mode.

### F-4 — Reading, not a defect (Out of scope)

`test/encoding.test.mjs:34` defines the mojibake signature as `'\u9225'`, which is the character `鈥` (UTF-8 `E9 88 A5`) — the em dash read as CP936. Proof 2 injected exactly that character and the check fired, so the constant and its comment agree. The mojibake I saw while reading files in PowerShell 5.1 was my own console rendering (Get-Content decoding UTF-8 as the ANSI code page), not damage in the bundle.

---

## 5. Not covered

* **The remaining shipped checks.** The installed suite runs 667 checks in total; I sampled 11 of them (across 8 steps). Every other check was observed only through its suite's green total, not individually proved to discriminate. No claim is made about them beyond "the suite is green on the installed tree".
* **Fault class (a) inside the unsampled checks.** The hunt covered one to two checks per suite; a cannot-fail check could still live among the ~656 unproved checks.
* **The guard's other modes.** `tools/check-policy.mjs` / `check-policy-sync.ps1` were exercised only through the runner's `--self` step; the comparison against the canonical (`D:\project\lazible-jcode\config`) was **not** run, and the canonical was never written to.
* **A live GUI session.** The host-runtime arm was exercised through the packed asar at `D:\software\dsh\resources\app.asar` (the suite's own host arm, `ran`), not through a running DSH session in the Web GUI. Whether the *plugin as loaded by the live host* injects what the suite asserts was not tested.
* **`npm test` / `npm run check:policy`.** npm is not installed on this machine; the suite was invoked with the runtime's `node.exe` directly.
* **Comparison of the installed tree against the reference tree.** The reference tree was used only as the place to put this report; the two trees were not diffed line by line.
* **Mutation of test files.** One test file was mutated in a `%TEMP%` copy — `test/lib/host-cordis.mjs` in `s9-nohost` — and only to force the skip path so that the *wording* of the skip could be observed. That probe proves the runner's verdict shape; it does not prove that any shipped check discriminates.
* **Board movement.** `task-44` is `[pending]`, revision 1, unowned; `swarm_task` reported that this session is not a team member, so I could neither claim nor complete it. The Lead owns that.

---

## 6. Requirement id and board task id

* **Requirement id:** `P-10` (durable copy: `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\requirements\plugin-parts-campaign.md`, block P-10, lines 265-280).
* **Board task id:** `task-44` — "R10: the shipped test bed" (read read-only; pending, unowned).
* **Report:** `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\reports\round-10-testbed.md`.
