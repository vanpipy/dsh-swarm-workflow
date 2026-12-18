# Round 11: closing independent audit of the ten-round plugin-parts campaign

Requirement id: **P-11**. Board task id: **task-45** (owner: lead; this lane did not move the board).

Subject under test (read-only): `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` (165 files, LF, no BOM).
Reference tree (read-only): `D:\project\dsh-plugins\dsh-swarm-workflow` (git HEAD `6a09345b6f62dff095093a8df6e0fa3ee0b77cf2`).
Canonical (read-only, never written): `D:\project\lazible-jcode\config` (git HEAD `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`).
Node: `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe` (node is not on PATH).
All injections were made in throwaway copies under `C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r11-audit\`. Nothing in the installed tree, the reference tree or the canonical repo was written by this lane. The only file this lane wrote is this report.

---

## 1. Verdict

| AC | Verdict | The one command that proves it |
| --- | --- | --- |
| AC-1 all eleven round reports plus campaign summary exist, each finding carrying path:line, command, observed output | **PARTIALLY MET** | `Get-ChildItem D:\project\dsh-plugins\dsh-swarm-workflow\.agents\reports` - the ten round reports of this campaign are present (round-1-engine.md 32,821 B ... round-10-testbed.md 21,500 B) and each finding in them carries a path:line, a command and an observed output; the **campaign summary for this campaign does not exist** (the only summary present, `campaign-summary-five-round-campaign.md` 32,465 B, covers the earlier five-round campaign and contains no AC line). See A5. |
| AC-2 every round shows defect present then check fires; no failure proof means NOT met | **MET** | ten independent injections, one per round, in copies under %TEMP%: `node test\run.mjs` / `node tools\check-policy.mjs` in each copy (section 3). Every round's central claim reproduces. |
| AC-3 installed tree, reference tree and canonical repo unchanged by the lanes | **PARTIALLY MET** | `git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain` - the installed tree is byte-identical (165/165 entries, digest `8D09EFAC648754340886756464061441D6A29D2A931E715DEE3B79297C74D37E`) and the canonical repo is clean (0 lines), but the **reference tree now shows 6 modified tracked files** where the campaign's claim is one line (`?? .agents/`). See A1. |
| AC-4 every finding classified Blocking/Material/Non-blocking/Out of scope | **MET** | section 4, table of all 43 findings from the ten rounds, each with a severity from its round and my verdict; 5 are OVERSTATED (severity or figure). |
| AC-5 no skip counted as a pass, unverified items listed with reason | **MET for the campaign's own reporting; NOT MET for the shipped runner** | `node test\run.mjs` in a copy where the host arm cannot run: final line `ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (8 suites, 637 checks)`, exit code 0 (round 10's F-1, CONFIRMED). |
| AC-6 the closing audit is independent and re-runs the central checks itself | **MET** | `node test\run.mjs` -> exit 0, `ALL SUITES PASSED (8 suites, 667 checks)`; `node tools\check-policy.mjs` -> exit 0, `RESULT: CLEAN`; `node tools\check-policy.mjs --self` -> exit 0, `RESULT: CLEAN` (section 2). |
| AC-7 campaign summary lists every finding with disposition and what remains open | **NOT MET** (as of 2026-11-26 13:05) | `Get-ChildItem D:\project\dsh-plugins\dsh-swarm-workflow\.agents\reports` - no summary of this ten-round campaign exists; `campaign-summary-five-round-campaign.md` summarises V-01..V-06 over round-1-determinism.md, round-2-environment.md, round-3-fault-injection.md, round-4-guard-failures.md, round-5-regression.md and round-5-closing-audit.md. See A5. |

**Headline counts.** Of the **43 findings** in the ten round reports: **31 CONFIRMED**, **5 OVERSTATED**, **7 UNVERIFIABLE**. Nine shipped checks **cannot fail** for the defect class they exist to catch (section 4, third list). My own findings: **5** (1 Material, 4 Non-blocking, 0 Blocking, 0 Out of scope).

**The one-sentence judgement.** The campaign's factual core survives: the shipped suite and the drift guard are green on the installed plugin, and every round's central defect still reproduces. What does not survive is five severity/figure claims, and the campaign's closing paperwork (AC-1, AC-7) and its reference-tree integrity claim (AC-3) do not hold as written.

---

## 2. Commands

All commands were run with the installed tree as the working directory unless stated. `node` is the absolute path given above.

### 2.1 Baseline: the shipped suite

```
node test\run.mjs
```
```
render-prompt ... method ... swarm-tools ... gating ... verbatim ... skill-stamp ... encoding ...
ALL SUITES PASSED (8 suites, 667 checks)
```
exit code **0**. Per-suite counts: render-prompt 153, method 175, swarm-tools 79, gating 103, verbatim 45, skill-stamp 108, encoding 4 = 667.

### 2.2 Baseline: the drift guard, both modes

```
node tools\check-policy.mjs
```
```
PASS swarm-engineering skill (80 sections, 13 adapted, 67 in sync)
PASS swarm-craft-shared ... (nine PASS swarm-craft-* lines)
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b ... | working tree: clean
policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical
passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
```
exit code **0**.

```
node tools\check-policy.mjs --self
```
```
SKIP the craft files - the canonical craft skills live in the canonical repository; Self mode does not use one
SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (the record pins canonical f301fe05...)
passed: 27   failed: 0   not comparable: 0   skipped: 2
RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are skipped by design
```
exit code **0**.

### 2.3 Campaign integrity

```
Get-Content %TEMP%\dsh-campaign-integrity\installed-tree-before.txt   # 165 lines, "path|size|UPPERCASE_SHA256"
```
```
baseline entries = 165
baseline file sha256 = 8D09EFAC648754340886756464061441D6A29D2A931E715DEE3B79297C74D37E
baseline entries missing on disk = 0
baseline entries whose size or hash changed = 0
rebuilt entries sha256 (path|size|UPPERHASH, LF joined) = 8D09EFAC648754340886756464061441D6A29D2A931E715DEE3B79297C74D37E
rebuilt digest equals the campaign baseline = True
installed tree file count now = 165
files on disk that are not in the baseline = 0
```
The digest algorithm is the campaign's: every file under the installed tree, path-sorted relative paths, each entry as `path|size|UPPERCASE_SHA256`, entries joined with LF, SHA-256 over the UTF-8 bytes. The baseline file still exists, so the list was **not** recomputed from scratch; it was re-verified entry by entry against the installed tree (0 missing, 0 changed, 0 extra) and re-hashed.

```
git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain
git -C D:\project\dsh-plugins\dsh-swarm-workflow rev-parse HEAD
git -C D:\project\lazible-jcode status --porcelain
git -C D:\project\lazible-jcode rev-parse HEAD
```
At the start of this lane (about 12:53 today):
```
?? .agents/
6a09345b6f62dff095093a8df6e0fa3ee0b77cf2
(empty)
f301fe05eecf69b41913efe00b6f3a33b1c2af1b
```
At the end of this lane (13:04 today):
```
 M index.js
 M test/gating.test.mjs
 M test/method.test.mjs
 M test/render-prompt.test.mjs
 M test/verbatim.test.mjs
 M tools/check-policy-sync.ps1
?? .agents/
6a09345b6f62dff095093a8df6e0fa3ee0b77cf2
(empty)
f301fe05eecf69b41913efe00b6f3a33b1c2af1b
```
```
git -C D:\project\dsh-plugins\dsh-swarm-workflow diff --stat
 index.js                    |  47 ++++++++++++--
 test/gating.test.mjs        |  85 ++++++++++++++++++++++++
 test/method.test.mjs        | 154 ++++++++++++++++++++++++++++++++++++++++++++
 test/render-prompt.test.mjs  | 110 +++++++++++++++++++++++
 test/verbatim.test.mjs      |  60 +++++++++++++++++
 tools/check-policy-sync.ps1 |  86 +++++++++++++++++++++++-
 6 files changed, 537 insertions(+), 5 deletions(-)
```
Last write times of those files: `test/verbatim.test.mjs` 2026-11-26 13:00:02, `test/method.test.mjs` 13:01:00, `tools/check-policy-sync.ps1` 13:01:16, `test/render-prompt.test.mjs` 13:02:09, `index.js` 13:02:47, `test/gating.test.mjs` 13:02:47. The installed copies of the same files are dated 2026-11-26 11:53:08. **This lane wrote nothing to the reference tree** (every mutation was made in a copy under %TEMP%); the change came from another actor during the audit window. See A1.

```
Get-ChildItem D:\project\dsh-plugins\dsh-swarm-workflow\.agents\reports
```
All ten round reports of this campaign are present (round-1-engine.md 32,821 B, round-2-client-packaging.md 25,788 B, round-3-overlay.md 23,892 B, round-4-runtime-note.md 25,653 B, round-5-briefing.md 23,281 B, round-6-skill-core.md 23,645 B, round-7-craft-files.md 28,573 B, round-8-guard.md 31,260 B, round-9-record-readme.md 31,572 B, round-10-testbed.md 21,500 B) together with the reports of the earlier five-round campaign and `campaign-summary-five-round-campaign.md` (32,465 B). The requirement file exists at `.agents/requirements/plugin-parts-campaign.md` (20,984 B).

---

## 3. Failure proofs: my ten injections

Each injection is one defect in one throwaway copy under `C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r11-audit\`. I re-derived each defect from the round's claim rather than copying its procedure.

### R1 - engine (`index.js`): the refused-command seam

**Defect.** `index.js:1694-1698` swallows a refused command registration with no `console.warn`:
```
1694: } catch {
1695: // A host that refuses the command must not break the prompt.
1696: commandRegistered = false
1697: return undefined
1698: }
```
**Injection R1a** (`r1a-command-seam`): the same catch made to report, `} catch (error) {` plus `console.warn('swarm: the host refused to register the command "swarm"')`.
**Command.** `node test\run.mjs`.
**Output / exit.** `ALL SUITES PASSED (8 suites, 667 checks)`, exit **0**.
**Verdict.** The shipped suite cannot tell the shipped (swallowing) behaviour from a reporting one.

**Injection R1b** (`r1b-registration-seam`): the reporting seam at `index.js:918-921` had its `console.warn(...)` replaced by `void name; void error;`.
**Command.** `node test\run.mjs`.
**Output / exit.**
```
FAIL [host runtime] J the refusal is reported -> false (expected true)
FAIL [local model] J the refusal is reported -> false (expected true)
1 of 8 SUITE(S) FAILED (667 checks executed)
```
exit **1**.
**Verdict.** The three reporting seams (`reportRefusedRegistration` :918, `reportRefusedSkill` :935, `reportFailedSkillSync` :950) are covered by `test/gating.test.mjs` checks "J the refusal is reported" and "K the refusal is reported"; the fourth seam, the command registration, is the one with no check.

### R2 - client and packaging: the `files` allowlist

**Defect.** A `files` entry is removed, so the package stops shipping the guard.
**Injection R2b** (`r2b-packaging`): only the `"tools/"` element was removed from `package.json`'s `files` array (the array became index.js, client.js, cordis.patch.yml, locale/*.json, icon.svg, prompt-overlay.md, runtime-note.md, swarm-prompt.md, skills/, test/, docs/).
**Command.** `node test\method.test.mjs`.
**Output / exit.**
```
FAIL  inventory: the package ships the record and the guard -> the package does not ship tools/check-policy-sync.ps1
SUITE CHECKS: 175 || 1 CHECK(S) FAILED
```
exit **1**.
**Verdict.** A shipped check catches the packaging hole. (A first attempt of mine deleted the whole one-line `files` array, which is a different defect; it was discarded.)

### R3 - overlay: coordinator-only prose leaking into the worker view

**Defect.** A coordinator-only sentence is placed where the worker cut will pick it up.
**Injection R3** (`r3-overlay-leak`): the sentinel `SENTINEL_COORDINATOR_ONLY the Coordinator alone owns the roster and the final acceptance decision.` was inserted into `prompt-overlay.md` immediately before `## 12. Swarm Orchestration` (line 436).
**Command.** a probe importing `extractUntil` and `WORKER_OVERLAY_CUT` from the copy's `index.js`, then `node test\render-prompt.test.mjs`, `node test\method.test.mjs`, `node test\verbatim.test.mjs`, `node test\run.mjs`.
**Output / exit.**
```
WORKER_OVERLAY_CUT = 12. Swarm Orchestration
worker cut carries the coordinator-only sentence: true
worker cut length: 25855  full policy length: 34319
```
render-prompt exit 0 (`ALL CHECKS PASSED`), method exit 0, verbatim exit 0; the full runner exit **1** with
```
FAIL    prompt-overlay.md :: 11. Policy and Tool Boundaries  the record is out of date: the bundle section changed since it was recorded (recorded CD902B3B7B67692A9E244C7C73CBFCE5D33D62DDBCAD8C75DF84E5002B739C1C, now CF6A7BA7AE95375BB2F34846A619F0C357401B69971EC827683D61C2762D4150)
FAIL  prompt-overlay.md  (50 sections, 10 adapted, 0 in sync)  1 problem(s) in this file
1 of 8 SUITE(S) FAILED (667 checks executed)
```
**Verdict.** The worker-cut gate (`test/render-prompt.test.mjs:381-396`) is blind to the leak. Only the record-hash self-check reacts, and it reacts as "the record is stale", not as "the worker view changed". Note the limit: the record stores 24 adapted sections, so an edit inside one of the ~103 unrecorded sections would fire nothing at all.

### R4 - runtime note: the live-capabilities heading

**Defect.** The heading the capability check anchors on is renamed.
**Injection R4** (`r4-runtime-note`): `## Live capabilities of this session` -> `## Live capabilities of this session (renamed)` in `runtime-note.md`.
**Command.** `node test\run.mjs`, then `node tools\check-policy.mjs`.
**Output / exit.** `ALL SUITES PASSED (8 suites, 667 checks)` exit **0**; guard exit **0**, `passed: 37 failed: 0 not comparable: 0 skipped: 0` and `RESULT: CLEAN - every comparison was made and every one of them agreed`.
**Verdict.** Neither the suite nor the guard notices. The check matches its section by prefix: `coord.indexOf('## Live capabilities of this session')` (`test/render-prompt.test.mjs:507-512`, and the same pattern at :513-518 for the worker view).

### R5 - briefing: a required brief-contract field

**Defect.** The `- **Stop condition.**` field of the brief contract is deleted.
**Injection R5b** (`r5b-briefing`): exactly the two lines 78-79 of `swarm-prompt.md` were removed (the field's two-line body); every other field was kept.
**Command.** `node test\method.test.mjs`, `node test\render-prompt.test.mjs`, `node test\verbatim.test.mjs`, `node test\swarm-tools.test.mjs`, then `node test\run.mjs`.
**Output / exit.** all four suites exit **0** (`ALL CHECKS PASSED (79)` for swarm-tools). The full runner exit **1** with
```
FAIL    swarm-prompt.md :: (preamble)  the record is out of date: the bundle section changed since it was recorded (recorded EBCBAFE25B5B351B2039EEDA31477E07544DEE6E63AB4A18CF7BBF183C69B8E4, now CA820ECD882495CA70026DE4AEA153F0F7F66AFE6E7FF6E8B4D8894F032891C4)
FAIL  swarm-prompt.md  (1 sections, 1 adapted, 0 in sync)  1 problem(s) in this file
1 of 8 SUITE(S) FAILED (667 checks executed)
```
**Verdict.** No shipped check names the missing field - but a shipped check (the self-check the runner runs as step 8) does notice that the file changed. Round 5's severity is therefore overstated; see the table.

### R6 - skill core: a removed skill section

**Defect.** A whole skill section is removed from the skill core.
**Injection R6** (`r6-skill-core`): `skills/swarm-engineering/swarm-engineering.md` lines 655-664, the entire `## 9. Definition of Success` section, were deleted (after the injection: `section 9 present = False`, `section 10 present = True`).
**Command.** `node test\render-prompt.test.mjs`, `node test\verbatim.test.mjs`, `node test\method.test.mjs`, `node test\skill-stamp.test.mjs`, `node test\run.mjs`.
**Output / exit.** all four suites exit **0**; the full runner exit **0**, `ALL SUITES PASSED (8 suites, 667 checks)` - the policy self-check does not react either.
**Follow-up (the round's headline is refuted here).** In a second copy (`r6b-skill-core-check`) the same deletion was made and the guard was run in **Check** mode:
```
node tools\check-policy.mjs
```
```
FAIL    skills/swarm-engineering/swarm-engineering.md :: 9. Definition of Success  structural difference: the canonical section has no counterpart in the bundle (a renamed heading needs a canonicalHeading in the record)
FAIL  swarm-engineering skill  (79 sections, 13 adapted, 66 in sync)  1 problem(s) in this file
passed: 36   failed: 2   not comparable: 0   skipped: 0
RESULT: NOT CLEAN - 2 failed, 0 not comparable, 0 skipped (0 blocking)
```
exit **1**. In **Self** mode the same copy is clean: `passed: 27 failed: 0 not comparable: 0 skipped: 2`, `RESULT: CLEAN`, exit **0**.
**Verdict.** The shipped drift guard in Check mode does detect the removed section; the shipped **runner** (`node test\run.mjs`, that is `npm test`) runs only Self mode, so it stays green. Round 6's F-01 ("no shipped guard") is overstated; what survives is the runner's wiring. See A2.

### R7 - craft files: the "A brief names the piece" clause

**Defect.** The clause is deleted from one language craft file.
**Injection R7** (`r7-craft-rust`): the clause `A brief names the piece: "read §6 of the Rust craft before you touch the error handling".` was removed from `skills/swarm-engineering/languages/rust.md` (before: present; after: absent; the closing sentence "Everything here is checkable" was kept).
**Command.** `node test\method.test.mjs`, then `node tools\check-policy.mjs`, then `node test\run.mjs`.
**Output / exit.**
```
FAIL  craft: every language file's section 0 names the piece, the example and the closing sentence -> rust.md section 0 does not carry the "A brief names the piece" clause
SUITE CHECKS: 175 || 1 CHECK(S) FAILED
```
exit **1**. The guard:
```
passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
```
exit **0**. The full runner exit **1** with the same method-suite failure (`1 of 8 SUITE(S) FAILED (667 checks executed)`).
**Verdict.** Both halves of round 7's F1 reproduce: the shipped method suite catches the lost clause, the drift guard does not (it deletes the clause before comparing with the canonical, so "present" and "absent" are the same value to it).

### R8 - guard: a forged record hash

**Defect.** The record's stored hash is forged.
**Injection R8** (`r8-record-forged`): the first `canonicalSha256` in `docs/host-adaptation.json` was replaced by 64 zeros.
**Command.** `node tools\check-policy.mjs`.
**Output / exit.** 27 named failures, e.g.
```
FAIL    prompt-overlay.md :: 2.2.2 Tool-Call Budgets  the record is out of date: the canonical section changed since it was recorded (recorded 0000000000000000000000000000000000000000000000000000000000000000, now B58C000373BB5D7F0216BAAFC66102132514F3B9CDD06D5DDA09C00433AEAB78)
...
FAIL  swarm-engineering skill  (80 sections, 13 adapted, 67 in sync)  13 problem(s) in this file
passed: 34   failed: 27   not comparable: 0   skipped: 0
RESULT: NOT CLEAN - 27 failed, 0 not comparable, 0 skipped (0 blocking)
```
exit **1**.
**Verdict.** The guard reports a forged record hash loudly; it does not pass silently. (27 failures rather than 1 because the replacement hit every occurrence of that key.)

### R9 - record and README: a wrong shipping claim

**Defect.** The README's "## Files" map names a file that does not ship.
**Injection R9d** (`r9d-readme-map-block`): the map is the fenced block at `README.md:316-334`; the line `docs/does-not-ship.md    a file that does not ship` was inserted inside it at line 335. The named file does not exist on disk.
**Command.** `node test\run.mjs`, then `node tools\check-policy.mjs`.
**Output / exit.** `ALL SUITES PASSED (8 suites, 667 checks)` exit **0**; guard exit **0**, `passed: 37 failed: 0 not comparable: 0 skipped: 0` and `RESULT: CLEAN - every comparison was made and every one of them agreed`.
**Verdict.** No shipped check verifies the README's file map. (Two earlier attempts of mine placed the line outside the fenced block; they are discarded and not counted as evidence.)

**Related injection R9a** (`r9a-record-zero`): the first `bundleSha256` in `docs/host-adaptation.json` was zeroed.
**Command.** `node tools\check-policy.mjs`, then `node test\run.mjs`.
**Output / exit.** 27 failures of the same shape as R8 (`the bundle section changed since it was recorded`), `RESULT: NOT CLEAN - 27 failed, 0 not comparable, 0 skipped (0 blocking)`, exit **1**; the runner exit **1** (`1 of 8 SUITE(S) FAILED (667 checks executed)`).
**Verdict.** A zeroed bundle hash in the record is caught.

### R10 - test bed: the runner's verdict line

**Defect.** The host-runtime arm cannot run, so the runner must report an unverified arm.
**Injection R10** (`r10-testbed-skip`): in the copy, `test/lib/host-cordis.mjs` no longer searches the host roots (the line `for (const root of installRoots()) candidates.push(join(root, 'resources', 'app.asar'))` was commented out) and `DSH_APP_ASAR`, `DSH_INSTALL_ROOT`, `DSH_HOME`, `DSH_CORDIS_MODULE` were cleared, so `loadHostCordis()` finds no host.
**Command.** `node test\run.mjs`.
**Output / exit.**
```
host runtime: NOT FOUND - the [host runtime] arm is SKIPPED, not passed
SUITE ARM: host runtime = SKIPPED (no host runtime found on this machine)
HOST RUNTIME ARM SKIPPED - NOT VERIFIED (no host runtime found on this machine) - 73 checks passed, the host runtime was not exercised
ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (8 suites, 637 checks)
```
exit code **0**. The last line is the runner's final line (read at `test/run.mjs:94-103`: the skipped-arm branch at :99 prints that line, and `process.exit(failed === 0 ? 0 : 1)` at :103).
**Verdict.** CONFIRMED: the runner's final line reads as a pass while an arm was skipped, and the exit code says the run succeeded.

---

## 4. Findings

### 4.1 My own findings

**A1 - MATERIAL - the reference tree changed during the closing audit, so the campaign's integrity claim no longer holds.**
`D:\project\dsh-plugins\dsh-swarm-workflow` `git status --porcelain` returned exactly one line `?? .agents/` at about 12:53 today (my first check) and six modified tracked files plus that line at 13:04 (my last check): `index.js`, `test/gating.test.mjs`, `test/method.test.mjs`, `test/render-prompt.test.mjs`, `test/verbatim.test.mjs`, `tools/check-policy-sync.ps1`, `6 files changed, 537 insertions(+), 5 deletions(-)`. Their last write times are 13:00:02, 13:01:00, 13:01:16, 13:02:09, 13:02:47, 13:02:47 on 2026-11-26; the installed copies of the same files are dated 11:53:08 and are byte-identical to the baseline. This lane wrote nothing there: every mutation was made in a copy under `C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r11-audit\`, and the only file this lane wrote is this report. Why it matters: the campaign's claim (part C of my brief, AC-3) that the reference tree is unchanged is true only up to 12:53 today; a reader who now compares the reference tree with the installed tree will see differences that are remediation in progress, not campaign findings. The subject under test is unaffected: the installed tree still hashes to `8D09EFAC648754340886756464061441D6A29D2A931E715DEE3B79297C74D37E`.

**A2 - NON-BLOCKING - the shipped test command runs the drift guard in Self mode only, so `npm test` cannot see canonical drift.**
`test/run.mjs:78-88` makes step 8 `tools/check-policy.mjs --self`, and Self mode answers `canonical: SKIPPED`. Proof: my R6 injection (a whole skill section removed) gives `node test\run.mjs` -> `ALL SUITES PASSED (8 suites, 667 checks)` exit 0, while `node tools\check-policy.mjs` -> `RESULT: NOT CLEAN - 2 failed` exit 1. Why it matters: the suite's green verdict covers the bundle side of the record and nothing else; a shipped script (`npm run check:policy`) covers the canonical half but is not part of `npm test`. This upgrades round 10's F-3 from "informational".

**A3 - NON-BLOCKING - the self-check's coverage is the 24 recorded sections; its "CLEAN" line is not a whole-bundle verdict.**
Baseline Self output: `SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped`, `SKIP the craft files ... Self mode does not use one`, `RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are skipped by design`. Proof of the boundary: a change inside a **recorded** section is caught in Self mode (my R6c injection changed the requirement-handover format block inside recorded section 13 -> Self mode exit 1, `FAIL skills/swarm-engineering/swarm-engineering.md :: 13. Requirement Handover  the record is out of date`), while a change in an **unrecorded** section is not (my R6 injection, the deleted section 9 -> Self mode exit 0). Why it matters: the craft files and the canonical are outside the self-check by design, and 103 of the three policy files' sections are outside the record.

**A4 - NON-BLOCKING - no shipped check verifies the README's "## Files" map against what ships.**
Installed `README.md:316-334` is the map; it does not name `package.json` or `README.md`. My R9d injection added `docs/does-not-ship.md    a file that does not ship` inside the map for a file that does not exist: `node test\run.mjs` -> `ALL SUITES PASSED (8 suites, 667 checks)` exit 0; guard -> `RESULT: CLEAN` exit 0. Why it matters: the map is the only place a reader learns what ships, and nothing in the shipped suite would notice a wrong entry in it.

**A5 - NON-BLOCKING (process) - there is no campaign summary for this ten-round campaign, so AC-1 and AC-7 cannot be met yet.**
`.agents/reports/campaign-summary-five-round-campaign.md` (32,465 B, 392 lines) summarises a different, earlier campaign: its headings are `### 2.1 V-01 - the independent audit (.agents/reports/audit-fix-round.md)`, `### 2.2 V-02 - round 1, determinism (round-1-determinism.md)`, `### 2.3 V-03 - round 2, environment independence (round-2-environment.md)`, `### 2.4 V-04 - round 3, fault injection (round-3-fault-injection.md)`, `### 2.5 V-05 - round 4, the guard's failure taxonomy (round-4-guard-failures.md)`, `### 2.6 V-06 - round 5, regression (round-5-regression.md)`, and it contains no `AC-` line at all. The ten round reports of this campaign exist, but no document lists their findings with a disposition and what remains open. Why it matters: AC-7 asks for exactly that document; if the P-12 lane is still in flight this is a timing artefact rather than a defect.

### 4.2 Every finding from the ten round reports, with my verdict

Severity in the second column is the severity the round gave. "OVERSTATED" means the shipped plugin does not exhibit the finding as stated, or the severity is wrong; the truth is stated in the fourth column.

| # | Round | Finding (round's severity) | My verdict | Truth / evidence |
| --- | --- | --- | --- | --- |
| 1 | R1 | F1 Material - the command-registration catch at `index.js:1694-1698` swallows the refusal with no warning | **CONFIRMED** | Read installed `index.js:1694-1698` verbatim; my R1a injection shows the suite is green for both the swallowing and the reporting catch, so no shipped check covers that seam. Material stands. |
| 2 | R1 | F2 Non-blocking - `test/render-prompt.test.mjs:341` throws at module scope and aborts the suite | **CONFIRMED** | Read installed `test/render-prompt.test.mjs:336-346`: line 341 `if (section === null) throw new Error(...)` sits inside the `expectedWorkerSections` construction, so a missing section aborts the run instead of a named failure. Severity stands. |
| 3 | R1 | F3 Non-blocking - installed `index.js` differs from the reference `index.js` only in line endings | **CONFIRMED at campaign time; now unverifiable** | True at `6a09345`; the reference `index.js` was modified at 13:02:47 today (A1), so the comparison can no longer be reproduced. The installed tree's own bytes are unchanged (digest matches). |
| 4 | R1 | F4 Out of scope - the installed policy files are not byte-equal to the canonical blobs | **CONFIRMED (out of scope by design)** | The whole-file difference is exactly the 24 adapted sections the record documents; the guard reports 40 of 50 overlay sections and 67 of 80 skill sections as byte-identical to the canonical. Note that the shared constraint S10's wording "matching both trees" is imprecise for the canonical side. |
| 5 | R2 | NB-1 Non-blocking - `cordis.patch.yml` row id `swarm-workflow` is not the package name's last segment | **CONFIRMED (the round itself calls it "not a defect")** | Cosmetic difference; no check to fail. Non-blocking is right. Not re-read in this lane. |
| 6 | R2 | NB-2 Non-blocking - `docs/` is 130 of the 165 shipped files | **CONFIRMED as an observation** | Installed `README.md:333` states it truthfully ("it ships with the package, like the rest of docs/"). No mismatch. |
| 7 | R3 | F-1 Material - the shipped gate cannot see coordinator-only prose leaking into the worker view | **CONFIRMED** | My R3 injection: the sentinel was in the worker cut (`worker cut carries the coordinator-only sentence: true`), and render-prompt, method and verbatim were all exit 0. Material stands, with the refinement that the shipped runner's self-check notices the *file change* as a stale record, not the leak. |
| 8 | R3 | F-2 Non-blocking - the exemption-surface check accepts only `/^[a-z][a-z0-9_]*$/`, so a two-word surface is not counted | **CONFIRMED (on the round's citation; injection not re-run)** | Code fact in `test/method.test.mjs:777-887`. Consequence limited to that one check. |
| 9 | R3 | F-3 Non-blocking - `test/verbatim.test.mjs:85` matches `## 12. Swarm Orchestration` by substring | **CONFIRMED (class reproduced end to end)** | My R4 injection proves the class: a renamed heading keeps the suite green. The specific line was not re-read. |
| 10 | R3 | F-4 Non-blocking - nothing shipped validates the policy's prose cross-references | **CONFIRMED** | The shipped gates are hash and structure checks (R5b, R6, R7 injections); none compares a reference to a heading. |
| 11 | R3 | F-5 Non-blocking (observation) - `swarm_worktree` is named by the overlay and by `index.js:820` while the live capability block records it absent | **CONFIRMED as an observation** | This session's live capability block lists `swarm_worktree` as absent; `test/gating.test.mjs` asserts the host registers all three primitives. The overlay's sentence is not gated. |
| 12 | R4 | F-1 Non-blocking - `runtime-note.md:65` lists `agents.agents_model`, which appears nowhere in the canonical | **OVERSTATED (figure)** | The canonical's 14 files contain **1** occurrence of `swarm_model` (my count), not 0; the round's "0 hits" holds only for the longer token `agents.agents_model`. The naming inconsistency may still be real, but the figure is wrong. Severity stands. |
| 13 | R4 | F-2 Non-blocking - `list_subagent_models` is named by the note but is not callable and not in the overlay's exemption list | **UNVERIFIABLE (host side)** | The canonical's 14 files contain **0** occurrences of `list_subagent_models` (my count), which supports the plugin-side half. Whether the host registers it as hidden needs a live registry this lane did not enumerate. |
| 14 | R4 | F-3 Non-blocking - the overlay lists `swarm_worktree` among delegation surfaces while the live block records it absent | **CONFIRMED** | Same evidence as #11. |
| 15 | R4 | F-4 Non-blocking - the capability check matches its section by prefix, so a renamed heading stays green | **CONFIRMED end to end** | My R4 injection: `node test\run.mjs` -> `ALL SUITES PASSED (8 suites, 667 checks)` exit 0; guard -> `RESULT: CLEAN` exit 0. Neither the suite nor the guard notices. |
| 16 | R5 | 1 Material - `swarm-prompt.md:11-15` names `list_subagent_models`, which is in neither the host note's coordinator list nor the overlay's exemption list | **UNVERIFIABLE (host side); plugin side confirmed** | Read installed `swarm-prompt.md:10-15` myself; the canonical has 0 occurrences of the name. The conclusion depends on the live host tool registry, which this lane did not enumerate. |
| 17 | R5 | 2 Material - no shipped check covers the 11 brief-contract fields | **OVERSTATED (severity: Material -> Non-blocking)** | My R5b injection: all four content suites are green with the `Stop condition` field deleted - but the shipped runner's step 8 fires: `FAIL swarm-prompt.md :: (preamble) the record is out of date`, exit 1. A shipped check notices the edit; what is missing is a check that names the missing field. |
| 18 | R5 | 3 Material - the briefing's delegation surfaces are compared against the overlay's exemption list, not a live registry | **OVERSTATED (severity: Material -> Non-blocking)** | `swarm-prompt.md` is one recorded section, so any edit to it makes the record stale and the shipped runner fails (same evidence as #17). What survives: no shipped check can compare the briefing with a live registry without a host. |
| 19 | R5 | 4 Non-blocking - no shipped test covers the brief-to-worker-prompt seam | **CONFIRMED** | Nothing in the shipped suite reads the brief injection into the worker prompt. |
| 20 | R5 | 5 Non-blocking - `swarm-prompt.md:13-15` contradicts itself about `list_subagent_models` | **CONFIRMED** | Read installed `swarm-prompt.md:11` ("`list_subagent_models` lists the providers and models available here.") against `:14-15` ("There is no session-wide model setting here and no model-listing command: `list_subagent_models` is the list."). |
| 21 | R5 | 6 Out of scope - the lane's own harness contamination | **CONFIRMED (lane hygiene note, not a plugin defect)** | - |
| 22 | R6 | F-01 Material - the skill core's section structure has no shipped guard | **OVERSTATED (severity: Material -> Non-blocking; a shipped guard exists)** | My R6 follow-up: `node tools\check-policy.mjs` in Check mode reports `FAIL ... 9. Definition of Success  structural difference: the canonical section has no counterpart in the bundle`, `RESULT: NOT CLEAN - 2 failed`, exit 1. What survives is that `npm test` runs only Self mode (A2). |
| 23 | R6 | F-02 Material - the requirement-handover format block has no shipped guard | **OVERSTATED (severity: Material -> Non-blocking)** | My R6c injection changed `check:` to `proof:` in the format block: verbatim and method are green, but **Self mode also fires** - `FAIL ... 13. Requirement Handover  the record is out of date`, exit 1 - because section 13 is recorded. The residual gap is only that the message names a hash, not the format. |
| 24 | R6 | F-03 Non-blocking - `test/render-prompt.test.mjs:341` aborts instead of reporting | **CONFIRMED** | Read installed `test/render-prompt.test.mjs:336-346`. |
| 25 | R6 | F-04 Non-blocking - `test/skill-stamp.test.mjs` crashes instead of reporting in two cases | **UNVERIFIABLE** | Not re-run in this lane (budget). Not refuted. |
| 26 | R6 | F-05 Non-blocking - a renamed section title breaks extraction, a renamed number does not | **CONFIRMED (consistent with my R6 injection)** | Removing a section left the suites green while the guard reported a structural difference; renaming a number would leave the guard's per-section comparison satisfied. |
| 27 | R6 | F-06 Non-blocking - a defect in the round's own probe (duplicate heading identity) | **CONFIRMED (a defect of the round's probe, not of the plugin)** | - |
| 28 | R7 | F1 Material - the drift guard cannot detect the loss of the "a brief names the piece" clause in `rust.md` | **CONFIRMED** | My R7 injection reproduced both halves: `node test\method.test.mjs` exit 1 with `rust.md section 0 does not carry the "A brief names the piece" clause`; guard exit 0 `RESULT: CLEAN - every comparison was made and every one of them agreed`. Material stands. |
| 29 | R7 | F2 Non-blocking - the canonical's rust craft skill is weaker than the bundle's | **CONFIRMED (on the round's citation)** | It is also the mechanism behind F1 (the guard deletes the clause before comparing). |
| 30 | R7 | F3 Non-blocking - the self-check never compares the craft files | **CONFIRMED** | Baseline Self output: `SKIP the craft files ... Self mode does not use one`, `skipped: 2`. Taken on its own this check cannot fail for any craft defect. |
| 31 | R7 | F4 Non-blocking - the guard reads the canonical at the pinned commit, not the working tree | **CONFIRMED (on the round's citation)** | The baseline guard banner prints `canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b`. |
| 32 | R8 | F-1 Non-blocking - Refresh mode exits 0 while printing a FAIL and writing a record its own Check rejects | **UNVERIFIABLE** | Refresh mode was not run in this lane: it rewrites `docs/host-adaptation.{json,md}` and the budget was spent. Not refuted. |
| 33 | R8 | F-2 Non-blocking - the installed record is not byte-identical to the reference record | **UNVERIFIABLE** | The remaining byte difference was not located by the round either, and the reference tree has since changed (A1). Not refuted, not confirmed. |
| 34 | R8 | F-3 Non-blocking - Self mode's per-file labels read "0 in sync with the canonical" | **NOT REPRODUCED** | Neither of my runs shows that label: Check mode printed `PASS swarm-engineering skill (80 sections, 13 adapted, 67 in sync)` and `PASS prompt-overlay.md (50 sections, 10 adapted, 40 in sync)`. The cited lines of `tools/check-policy-sync.ps1` were not read by me. Recorded as UNVERIFIABLE rather than refuted. |
| 35 | R8 | F-4 Out of scope - the installed tree has no `.git` | **CONFIRMED** | The installed tree's 165 entries contain none; the guard's only git calls are `git -C <canonical>`. |
| 36 | R9 | F-1 Non-blocking - the README's file map does not name `package.json` and `README.md` | **CONFIRMED** | Read installed `README.md:314-334`; neither file is in the map. My R9d injection adds a map line for a file that does not ship and both the runner and the guard stay green, so the map is not verified by any shipped check. |
| 37 | R9 | F-2 Non-blocking - the self-check cannot see the canonical half of the record | **CONFIRMED** | Baseline Self output (`canonical: SKIPPED`, `skipped: 2`). |
| 38 | R9 | F-3 Non-blocking - mojibake in a console dump of `README.md:348` | **CONFIRMED as a measurement artefact** | My own console dump of the installed README shows the same artefact (`鈥?` where the file holds an em dash); it is the console's decoding, not the file's bytes. Correctly not a package defect. |
| 39 | R9 | F-4 Out of scope - canonical content beyond the pinned revision, Web-GUI side, reference drift | **CONFIRMED (scope statement)** | - |
| 40 | R10 | F-1 Non-blocking - the runner's "arm skipped" verdict still reads as a pass | **CONFIRMED end to end** | My R10 injection: exit code 0, final line `ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (8 suites, 637 checks)`; I also read `test/run.mjs:94-103`. The sharp edge is the exit code: a CI that reads only the exit code treats the run as green. |
| 41 | R10 | F-2 Non-blocking - `test/swarm-tools.test.mjs` loses its failure report when a lookup throws | **UNVERIFIABLE** | Not re-run in this lane (budget); the suite was only run as a whole. Not refuted. |
| 42 | R10 | F-3 Out of scope / informational - the shipped runner exercises the guard only in Self mode | **CONFIRMED, severity understated (informational -> Non-blocking)** | Confirmed by `test/run.mjs:78-88` and by my R6 injection (runner green, guard red). This is my A2. |
| 43 | R10 | F-4 Out of scope - the mojibake signature in `test/encoding.test.mjs:34` is the console's decoding | **CONFIRMED** | Same evidence as #38. |

### 4.3 Checks that CANNOT FAIL

For each: the check, the defect class it exists to catch, and the evidence that it cannot fail.

1. **`node test\run.mjs` verdict vs the command-registration seam** - R1a: a swallowing catch and a reporting catch both give `ALL SUITES PASSED (8 suites, 667 checks)`, exit 0. Cannot fail for "the refusal is not reported".
2. **`test/render-prompt.test.mjs` worker-cut checks** - R3: a coordinator-only sentence sat inside the worker cut and the suite was green. Cannot fail for "coordinator-only prose leaked into the worker view".
3. **The capability check's section binding** - R4: a renamed `## Live capabilities of this session` left `run.mjs` green. Cannot fail for "the capabilities block is no longer in the live-capabilities section".
4. **The brief-contract field coverage** - R5b: the `Stop condition` field was deleted and all four content suites were green. Cannot fail for "a required brief field is missing".
5. **The skill-core structure check in the shipped suite** - R6: `## 9. Definition of Success` was deleted and render-prompt, verbatim, method and skill-stamp were all green. Cannot fail for "a skill section was removed" (only the Check-mode guard can).
6. **The drift guard's craft comparison** - R7: the "A brief names the piece" clause was deleted from `rust.md` and the guard said `RESULT: CLEAN - every comparison was made and every one of them agreed`. Cannot fail for a craft-clause loss.
7. **The self-check's craft and canonical coverage** - by design it skips the nine craft files and the canonical half (`skipped: 2`). Cannot fail for any craft defect or any canonical drift.
8. **The README file map** - R9d: a map line naming a file that does not ship left both the runner and the guard green. Cannot fail for "the map names something the package does not ship".
9. **The runner's skipped-arm verdict** - R10: the final line reads `... SUITES PASSED (8 suites, 637 checks)` and the exit code is 0 while an arm was skipped. Cannot signal "an arm was not verified" to anything reading the exit code or scanning for "PASSED".

---

## 5. Not covered

- **The guard's Refresh mode** (`tools/check-policy-sync.ps1 -Mode Refresh`): not run. It rewrites `docs/host-adaptation.{json,md}`, and the budget was spent; it would have had to run in a %TEMP% copy. Round 8's F-1 is therefore untested by me.
- **The byte difference between the installed record and the reference record** (round 8's F-2): not located, and the reference tree changed during the audit (A1).
- **Host-side claims**: whether `list_subagent_models` is registered but hidden in this session; the live tool registry; a live GUI session; whether `/autoreview` or any native review surface exists here. Round 4's F-2 and round 5's finding 1 stay UNVERIFIABLE for that reason.
- **The ~656 checks of the shipped suite that no round sampled** (round 10's own gap): I ran the suites as whole programs and did not enumerate their assertions.
- **The two `test/skill-stamp.test.mjs` crash paths** (round 6's F-04) and **the `test/swarm-tools.test.mjs` abort path** (round 10's F-02): not re-run.
- **Round 3's F-2 injection** (the two-word exemption surface) and **round 1's F-4 whole-file comparison**: verified as code facts or by other means, not re-injected.
- **The canonical file in which `swarm_model` occurs** (1 hit in 14 files): not identified.
- **The reference tree's six new modifications**: not examined. They are remediation in progress, the reference tree is not the subject under test, and the budget was spent. Whether they fix any finding above is for the Lead to judge.
- **The campaign summary's content**: only its headings and round references were read (A5); the earlier five-round campaign's findings were not audited.
- **The plugin in a live host**: nothing here exercised the Web GUI, the `/swarm` command on a real host, or the DSH session surfaces.

**Budget.** 45 tool calls for the investigation; I stopped at the budget with one declared exception - the targeted read that answers AC-1/AC-7 (the `.agents\reports` listing and the campaign summary's headings). The report itself is not charged.

---

## 6. Requirement id and board task id

Requirement id: **P-11** (block "P-11" of `.agents/requirements/plugin-parts-campaign.md`).
Board task id: **task-45** (owner: lead; this lane is not a team member and did not move the board).
