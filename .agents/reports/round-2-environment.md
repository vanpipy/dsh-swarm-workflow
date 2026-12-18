# Round 2 — environment independence (V-03)

**Lane:** doc-lane (native teammate, tester role) · **Board task:** `task-23`
**Requirement:** `V-03` in `.agents/requirements/verification-campaign.md:34-38` (durable copy — it
wins over the task description; they agree).
**Bundle under test:** `D:\project\dsh-plugins\dsh-swarm-workflow` (git HEAD `7653903`, fix round
uncommitted). **Canonical:** `D:\project\lazible-jcode` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`
(read-only; never written in — a scratch **copy** was used where a scenario needed one).
**Environment:** Windows PowerShell 5.1; Node v24.21.0 (not on PATH; prepended
`C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin`); git
`C:\Program Files\Git\cmd\git.exe`; ambient `DSH_*` variables present:
`DSH_HOME, DSH_PROFILE, DSH_PROFILE_DIR, DSH_SESSION_ID, DSH_SHELL, DSH_WEB_URL`;
ambient `TEMP=TMP=C:\Users\leroy\AppData\Local\Temp`.
**Scratch:** everything under `%TEMP%\dsh-campaign-r2\` — **deleted at the end** (see §6).

---

## 0. Baseline (bundle root, ambient environment) — confirmed first, as the brief requires

```
cd D:\project\dsh-plugins\dsh-swarm-workflow
node test/run.mjs                -> SUITE_EXIT=0
node tools/check-policy.mjs      -> GUARD_EXIT=0
node tools/check-policy.mjs --self -> SELF_EXIT=0
```

`baseline-suite.log` (excerpt, verbatim):

```
=== render-prompt.test.mjs ===          … ALL CHECKS PASSED
=== method.test.mjs ===                 … ALL CHECKS PASSED
=== swarm-tools.test.mjs ===            … ALL CHECKS PASSED (79)
=== gating.test.mjs ===                 … ALL CHECKS PASSED - host runtime arm: ran (D:\software\dsh\resources\app.asar)
=== verbatim.test.mjs ===               … ALL CHECKS PASSED
=== skill-stamp.test.mjs ===            … ALL CHECKS PASSED
=== policy self-check ===
POLICY DRIFT CHECK: mode Self | bundle D:\project\dsh-plugins\dsh-swarm-workflow | canonical (none needed in this mode) | record D:\project\dsh-plugins\dsh-swarm-workflow\docs\host-adaptation.json
   SKIP  the canonical half of the check  Self mode compares the record against the bundle's own text; no canonical repository is used
   SKIP  the craft files  the canonical craft skills live in the canonical repository; Self mode does not use one
SELF CHECK: 24 recorded section(s), 0 drifted, canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
  passed: 27   failed: 0   not comparable: 0   skipped: 2
ALL SUITES PASSED (7)
```

`baseline-guard.log` (Check mode):

```
POLICY DRIFT CHECK: mode Check | bundle D:\project\dsh-plugins\dsh-swarm-workflow | canonical D:\project\lazible-jcode | record D:\project\dsh-plugins\dsh-swarm-workflow\docs\host-adaptation.json
   canonical : D:\project\lazible-jcode   (source: the record's canonicalRepo)
   pinned    : f301fe05eecf69b41913efe00b6f3a33b1c2af1b   (the revision the record was written against)
   actual HEAD: f301fe05eecf69b41913efe00b6f3a33b1c2af1b
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b
  passed: 37   failed: 0   not comparable: 0   skipped: 0
```

`baseline-self.log`: `SELF CHECK: 24 recorded section(s), 0 drifted, canonical: SKIPPED …` /
`passed: 27   failed: 0   not comparable: 0   skipped: 2`.

**Baseline numbers used for the comparisons**

| Quantity | Baseline value |
| --- | --- |
| Suite count | `ALL SUITES PASSED (7)` |
| Suite verdict lines | 6 × `ALL CHECKS PASSED` (one of them carries the only numeric check count: swarm-tools `(79)`) |
| Policy self-check inside the suite | `passed: 27   failed: 0   not comparable: 0   skipped: 2` |
| Guard, Check mode | `passed: 37   failed: 0   not comparable: 0   skipped: 0`, `0 drifted` |
| Guard, Self mode | `passed: 27   failed: 0   not comparable: 0   skipped: 2` |

---

## 1. Scenario (a) — the suite run from a different working directory

**Command** (cwd = `C:\Users\leroy\AppData\Local\Temp`):

```
node 'D:\project\dsh-plugins\dsh-swarm-workflow\test\run.mjs'
```

**Result:** `A_ALTCWD_EXIT=0` (log `a-altcwd.log`, 85,484 bytes). Verbatim summary lines:

```
ALL CHECKS PASSED
ALL CHECKS PASSED
ALL CHECKS PASSED (79)
ALL CHECKS PASSED - host runtime arm: ran (D:\software\dsh\resources\app.asar)
ALL CHECKS PASSED
ALL CHECKS PASSED
SELF CHECK: 24 recorded section(s), 0 drifted, canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
  passed: 27   failed: 0   not comparable: 0   skipped: 2
ALL SUITES PASSED (7)
```

**Comparison with the baseline:** suite count 7 = 7; the numeric check count 79 = 79; all six suite
verdict lines identical (including the gating host arm); the policy self-check counters identical
(27 / 0 / 0 / 2). **Verdict: met.**
Why it holds: `test/run.mjs:16` derives every path from `fileURLToPath(import.meta.url)`, and
`tools/check-policy.mjs:22-23` does the same for the guard — no path in either is relative to the
process's working directory.

## 2. Scenario (b) — the suite under a minimal environment

**Command** (bundle root; the six inherited `DSH_*` variables removed from the environment before
the run, `TEMP`/`TMP` pointed at a fresh empty directory of its own):

```
removed_DSH_vars=DSH_HOME,DSH_PROFILE,DSH_PROFILE_DIR,DSH_SESSION_ID,DSH_SHELL,DSH_WEB_URL
remaining_DSH_vars=0
TEMP=C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r2\freshtemp
fresh_temp_items_before=0
node test/run.mjs
B_MINENV_EXIT=0
fresh_temp_items_after=0
```

**Result** (`b-minenv.log`): `B_MINENV_EXIT=0`, and the summary lines are byte-identical to the
baseline and to (a):

```
ALL CHECKS PASSED / ALL CHECKS PASSED / ALL CHECKS PASSED (79) /
ALL CHECKS PASSED - host runtime arm: ran (D:\software\dsh\resources\app.asar) /
ALL CHECKS PASSED / ALL CHECKS PASSED
  passed: 27   failed: 0   not comparable: 0   skipped: 2
ALL SUITES PASSED (7)
```

**Comparison with the baseline:** suite count 7 = 7; check count 79 = 79; all six suite verdict lines
identical; self-check counters identical. The fresh `TEMP` was empty before **and** after the run
(0 items) — the suite leaves nothing behind in the temp directory, so a stale temp from a previous
run cannot influence a later one.
**Verdict: met.**

## 3. Scenario (c) — the canonical repository absent

Four runs; the counters are quoted verbatim.

### (c1) Check mode, `-Canonical` pointing at a path that does not exist

```
node tools/check-policy.mjs --canonical "$TEMP\dsh-campaign-r2\no-such-canonical"
C_MISSING_PARAM_EXIT=1
```

```
POLICY DRIFT CHECK: mode Check | bundle D:\project\dsh-plugins\dsh-swarm-workflow | canonical C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r2\no-such-canonical | record D:\project\dsh-plugins\dsh-swarm-workflow\docs\host-adaptation.json
   canonical : C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r2\no-such-canonical   (source: the -Canonical parameter)
   GAP   the canonical repository  not found: C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r2\no-such-canonical
   GAP   swarm-craft-shared  no canonical revision to compare against (the canonical repository is missing or has no recorded commit)
   GAP   swarm-craft-developer  … (same)
   GAP   swarm-craft-tester  … (same)
   GAP   swarm-craft-reviewer  … (same)
   GAP   swarm-craft-python  … (same)
   GAP   swarm-craft-java  … (same)
   GAP   swarm-craft-go  … (same)
   GAP   swarm-craft-typescript  … (same)
   GAP   swarm-craft-rust  … (same)
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted
  passed: 27   failed: 0   not comparable: 10   skipped: 0
```

### (c2) Check mode, the canonical removed from the discovery chain by the environment variable

```
$env:SWARM_POLICY_CANONICAL="$TEMP\dsh-campaign-r2\no-such-canonical"; node tools/check-policy.mjs
C_MISSING_ENV_EXIT=1
```

Identical output, with the source line `canonical : … (source: $env:SWARM_POLICY_CANONICAL)` and the
same counters `passed: 27   failed: 0   not comparable: 10   skipped: 0`.

### (c3) Check mode, the canonical path exists but is not a git repository

```
node tools/check-policy.mjs --canonical "$TEMP\dsh-campaign-r2\empty-dir"
C_EMPTYDIR_EXIT=1
```

```
   GAP   the canonical revision  git rev-parse HEAD failed in C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r2\empty-dir (is git on PATH? is it a git repository?)
…
  passed: 27   failed: 0   not comparable: 10   skipped: 0
```

### (c4) Self mode (the bundle-local mode that needs no canonical)

```
node tools/check-policy.mjs --self
C_SELF_EXIT=0
```

```
   canonical : (none needed in this mode)
   SKIP  the canonical half of the check  Self mode compares the record against the bundle's own text; no canonical repository is used
   SKIP  the craft files  the canonical craft skills live in the canonical repository; Self mode does not use one
SELF CHECK: 24 recorded section(s), 0 drifted, canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
  passed: 27   failed: 0   not comparable: 0   skipped: 2
```

### What the four runs establish

* **The record is still checked against the bundle's own text.** `passed: 27` in every run — the same
  27 bundle-half checks that the Self mode passes on its own (`check-policy-sync.ps1:634-687` runs
  them before the canonical half is reached). The bundle half does not depend on the canonical.
* **No comparison that was not made is counted as passed.** `failed: 0`, and the ten comparisons
  that could not be made (the canonical revision + the nine craft pairs) are all named in the output
  as GAP lines, never as passes.
* **The missing canonical is loud.** Every Check-mode run with a missing canonical exits **1**
  (`check-policy-sync.ps1:996`: `if ($script:fail -gt 0 -or $script:gap -gt 0) { exit 1 }`), and the
  self-check the suite runs (`test/run.mjs:37-47`) never needs a canonical at all.
* **The bucket differs from the requirement's wording.** V-03's check says the canonical comparison
  must be counted under `skipped`. In **Self** mode it is: `skipped: 2` and the summary reads
  `canonical: SKIPPED`. In **Check** mode with the canonical absent it is counted under
  `not comparable` (10) and `skipped` stays **0**. Both buckets are "not passed", so the shared
  constraint "SKIPPED is never PASSED" (`verification-campaign.md:16`) holds; what deviates is the
  bucket name and the headline line, which says `0 drifted` without disclosing the ten comparisons
  that were never made. Recorded as **F-R2-01**.

**Verdict (c): met** — the canonical half is skipped in the mode that ships for the no-canonical case
and is never counted as passed; with one deviation from the literal wording (F-R2-01).

## 4. Scenario (d) — the canonical present at a different path

**Commands:**

```
git clone --quiet 'D:\project\lazible-jcode' "$TEMP\dsh-campaign-r2\canonical-copy"
clone_exit=0
copy_HEAD=f301fe05eecf69b41913efe00b6f3a33b1c2af1b
node tools/check-policy.mjs --canonical "$TEMP\dsh-campaign-r2\canonical-copy"
D_ALTCANON_EXIT=0
```

**Result** (`d-altcanon.log`) — verbatim:

```
POLICY DRIFT CHECK: mode Check | bundle D:\project\dsh-plugins\dsh-swarm-workflow | canonical C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r2\canonical-copy | record D:\project\dsh-plugins\dsh-swarm-workflow\docs\host-adaptation.json
   canonical : C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r2\canonical-copy   (source: the -Canonical parameter)
   pinned    : f301fe05eecf69b41913efe00b6f3a33b1c2af1b   (the revision the record was written against)
   actual HEAD: f301fe05eecf69b41913efe00b6f3a33b1c2af1b
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b
  passed: 37   failed: 0   not comparable: 0   skipped: 0
```

**What it compared against:** the clone at `%TEMP%\dsh-campaign-r2\canonical-copy`, read at the
pinned revision `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` (`git show <commit>:<path>`, never a
working tree — `check-policy-sync.ps1:26-31`). The clone's HEAD equals the pin, so the
"the canonical has moved" state did not fire. The counters are identical to the baseline
(`37 / 0 / 0 / 0`, `0 drifted`) — the comparison does not depend on the canonical's location.
The source repository was not written in (it was cloned, and its working tree is still clean — §6).
**Verdict: met.**

## 5. Scenario (e) — a machine with only Windows PowerShell (no `pwsh` on PATH)

**Command** (PATH stripped to `C:\Windows\System32;C:\Windows;C:\Program Files\Git\cmd` — git is kept
so that the canonical half can still be compared; `pwsh` and `powershell.exe` are absent from it, and
`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe` is **not** on PATH either):

```
pwsh_on_PATH=False
powershell_exe_on_PATH=False
pwsh_at_C:\Program Files\PowerShell\7\pwsh.exe=False
System32\powershell.exe_exists=False
System32\WindowsPowerShell\v1.0\powershell.exe_exists=True
spawn pwsh -> ENOENT
spawn powershell.exe -> ENOENT
node.exe 'D:\project\dsh-plugins\dsh-swarm-workflow\tools\check-policy.mjs'
E_NOPWSH_EXIT=0
```

The two `spawn` lines are the wrapper's own two first candidates, exercised with the identical
`spawnSync` call (`tools/check-policy.mjs:39`): both return **ENOENT**, so the wrapper's
`continue` at line 41 moves on. The run then succeeded:

```
POLICY DRIFT CHECK: mode Check | bundle D:\project\dsh-plugins\dsh-swarm-workflow | canonical D:\project\lazible-jcode | record D:\project\dsh-plugins\dsh-swarm-workflow\docs\host-adaptation.json
   canonical : D:\project\lazible-jcode   (source: the record's canonicalRepo)
   pinned    : f301fe05eecf69b41913efe00b6f3a33b1c2af1b   (the revision the record was written against)
   actual HEAD: f301fe05eecf69b41913efe00b6f3a33b1c2af1b
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b
  passed: 37   failed: 0   not comparable: 0   skipped: 0
```

**Exit code 0 — not 2.** The message `the policy guard could not be started: no PowerShell found`
(`tools/check-policy.mjs:45`) did not appear; the guard ran to completion. Since `pwsh` and
`powershell.exe` both failed with ENOENT under this PATH, the only candidate that could have run the
guard is the third one, the absolute path
`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe` (`tools/check-policy.mjs:32-36`).
**Verdict: met.**

---

## 6. Summary table

| Scenario | Verdict | Exit code(s) | Evidence file (deleted with the scratch dir) | Key numbers |
| --- | --- | --- | --- | --- |
| (a) suite from another working directory | **met** | 0 | `a-altcwd.log` | `ALL SUITES PASSED (7)`, `ALL CHECKS PASSED (79)`, self-check 27/0/0/2 — identical to baseline |
| (b) suite under a minimal environment | **met** | 0 | `b-minenv.log` | identical to baseline; fresh `TEMP` empty before and after (0 items) |
| (c) canonical absent | **met** (one deviation → F-R2-01) | 1 (Check), 0 (Self) | `c-missing-param.log`, `c-missing-env.log`, `c-empty-dir.log`, `c-self.log` | Check: `passed: 27   failed: 0   not comparable: 10   skipped: 0`; Self: `passed: 27   failed: 0   not comparable: 0   skipped: 2`, `canonical: SKIPPED` |
| (d) canonical at a different path | **met** | 0 | `d-altcanon.log` | `passed: 37   failed: 0   not comparable: 0   skipped: 0`, `0 drifted`, compared against the clone at the pinned `f301fe05…` |
| (e) no `pwsh` on PATH | **met** | 0 (not 2) | `e-nopwsh.log` | `spawn pwsh -> ENOENT`, `spawn powershell.exe -> ENOENT`, guard ran to completion via the absolute Windows PowerShell path |

---

## 7. Findings

### Blocking

None.

### Material

**F-R2-01 — in Check mode, an absent canonical is counted under `not comparable`, not `skipped`.**
Evidence: `c-missing-param.log:11` `GAP   the canonical repository  not found: …`;
`c-missing-param.log:61` `passed: 27   failed: 0   not comparable: 10   skipped: 0`; the same in
`c-missing-env.log:61` and `c-empty-dir.log:61`. The Self-mode path does what the requirement names
(`c-self.log:11` `SKIP  the canonical half of the check …`, `c-self.log:47` `skipped: 2`,
`canonical: SKIPPED`), and the code path is `check-policy-sync.ps1:572-582`: `Self` calls `Skip`,
every other mode calls `Gap` when the canonical is not found.
Impact: nothing is falsely passed and the exit code is 1, so the guard is not silently green — but
V-03's check names the `skipped` bucket, and Check mode's headline
`DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted` does not disclose that ten comparisons were
never made. Two ways to close it: relax the requirement's wording to "skipped or not comparable",
or have the guard report a missing canonical in Check mode as a skip.
Disposition: for the Lead (round 5 / V-06). This lane changed nothing.

### Non-blocking

**F-R2-02 — the runner reports no aggregate check count.** Only `swarm-tools.test.mjs` prints one
(`ALL CHECKS PASSED (79)`); the other five suites print `ALL CHECKS PASSED` with no number, and
`test/run.mjs:50` prints only the suite count (`ALL SUITES PASSED (7)`). So "the check count" in
V-03's check is observable for one suite of six, and the comparisons in (a) and (b) had to be made
per-suite-line. Not a defect in the bundle's behaviour; a limit on what the requirement's evidence
can show.

**F-R2-03 — the gating suite's host arm resolves the host by absolute path.**
`ALL CHECKS PASSED - host runtime arm: ran (D:\software\dsh\resources\app.asar)` — the host is
found on this machine at a machine-specific path. On a machine without that host the arm is expected
to print *skipped* (the campaign's F-13), but the host cannot be removed here, so that path was not
exercised. Out of scope for V-03, listed for V-04/V-05.

**F-R2-04 — the canonical half of the guard needs `git` on PATH.** The guard says so itself
(`GAP   the canonical revision  git rev-parse HEAD failed in … (is git on PATH? is it a git
repository?)`, `c-empty-dir.log:11`). Documented behaviour, not a defect; recorded because scenario
(e)'s PATH was kept with `C:\Program Files\Git\cmd` for exactly this reason.

### Out of scope

Nothing was changed in the bundle. The canonical repository was not written in. No commit was made.

---

## 8. What I did not cover

1. **The host-arm skip path** — the host (`D:\software\dsh\resources\app.asar`) is present on this
   machine and cannot be removed, so "no host found → skipped" was not observed (F-R2-03).
2. **`test/lib/host-cordis.mjs`** — the requirement names it as a source, but it is outside the
   frozen target list (the target list is `test/run.mjs`, `tools/check-policy.mjs`,
   `tools/check-policy-sync.ps1`), so I did not read it. The (b) result is therefore empirical: with
   all `DSH_*` variables removed the gating arm still reported `ran`, but I did not establish *how* it
   finds the host.
3. **A second foreign working directory** — (a) used one foreign cwd (`%TEMP%`); the mechanism
   (`import.meta.url`) makes a second run redundant, and it was not run.
4. **A POSIX run** — the guard is a Windows PowerShell script; `pwsh` is not installed on this
   machine, so the PowerShell-Core path of the wrapper could not be exercised.
5. **`npm test`** — `npm` runs scripts with the cwd set to the package directory, so it cannot test
   cwd-independence; the runner was invoked by absolute path instead.
6. **Concurrency** — other campaign lanes were running on this machine during these runs. Every
   comparison that mattered (verdict, suite count, check count, guard counters) was re-derived from
   the logs, and no run needed a re-run to settle a difference.
7. **The `Refresh` and `Emit` guard modes** — out of V-03's scope (the requirement names the check
   and self-check paths); not exercised.
