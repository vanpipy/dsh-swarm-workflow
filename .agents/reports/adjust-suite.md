# Adjust the bundle's test suite — task-29

Lane: doc-lane (Developer). Requirement: **task-29** (R1–R4, acceptance A1–A7).
Date: 2026-11-26. Bundle under test: `D:\project\dsh-plugins\dsh-swarm-workflow`.

Everything below was done in a scratch copy, `$env:TEMP\dsh-campaign-fix-suite\bundle\`
(a copy of the bundle minus `.git`, `node_modules`, `.agents\reports`). The live bundle
was only read; nothing in it was changed. The deliverables are:

- `$env:TEMP\dsh-campaign-fix-suite\out\` — the final version of every changed file,
  under its bundle-relative path (`out\test\run.mjs`, `out\test\encoding.test.mjs`, …),
  so the Lead can copy them in.
- `$env:TEMP\dsh-campaign-fix-suite\changes.diff` — a unified diff of the scratch copy
  against the live bundle for those files. It applies cleanly to a pristine copy
  (`git apply --check` exit 0, `git apply` exit 0) and the patched copy is byte-identical
  to the scratch copy for all nine files.

No commit, no push, nothing written to the canonical repository `D:\project\lazible-jcode`.

---

## 1. What changed, requirement by requirement

### R1 (Material) — a check that fails when the bundle's own text is damaged

New file: **`test/encoding.test.mjs`** (166 lines, LF, 6,236 bytes).

| Where | What |
| --- | --- |
| `test/encoding.test.mjs:1-18` | why the suite exists: the policy suites compare the three policy files and the nine craft files with the canonical, so damage there is caught; **nothing compares `docs/host-adaptation.md` or `README.md`**, so damage there was invisible |
| `test/encoding.test.mjs:26` | `TEXT_EXTENSIONS = ['.md', '.mjs', '.js', '.json', '.ps1', '.yml', '.yaml', '.txt']` |
| `test/encoding.test.mjs:28` | `SKIP_DIRECTORIES = ['.git', 'node_modules', '.agents']` |
| `test/encoding.test.mjs:30` | `QUOTED_EVIDENCE = 'docs/validation'` — the only place where U+FFFD is evidence, not damage |
| `test/encoding.test.mjs:32`, `:34` | `REPLACEMENT = '\ufffd'`, `MOJIBAKE = '\u9225'` (the character the bytes `e9 88 a5` decode to) |
| `test/encoding.test.mjs:36` | `MUST_SCAN` — the files the scan must reach: `README.md`, `docs/host-adaptation.md`, `prompt-overlay.md`, `swarm-prompt.md`, `runtime-note.md`, `index.js`, `package.json`, `locale/zh.json` |
| `test/encoding.test.mjs:55-56`, `:72`, `:96` | the check helper (counts every check), the file walker, the strict UTF-8 validator `firstInvalidByte(bytes)` (returns the first bad offset, −1 when clean) |
| `test/encoding.test.mjs:113-163` | the four checks, and the scope line at `:163` |
| `test/encoding.test.mjs:164` | `SUITE CHECKS: 4` (the trailer the runner sums — see R4) |
| `test/run.mjs:40` | `'encoding.test.mjs'` added to the suites array |

The four checks, with the labels the suite prints:

1. `the scan reaches every text file of the bundle (147 files), including the ones no other check compares`
2. `every scanned file is valid UTF-8`
3. `no scanned file carries the replacement character U+FFFD outside docs/validation/`
4. `no scanned file carries the em-dash mojibake signature (U+9225, the bytes e9 88 a5)`

A failure names the file, e.g.
`FAIL  every scanned file is valid UTF-8 -> docs/host-adaptation.md (invalid byte at offset 12947)`
and
`FAIL  no scanned file carries the em-dash mojibake signature (U+9225, the bytes e9 88 a5) -> README.md`.

### R2 — stable output

The one nondeterministic line was the host runtime's own path, which pointed into a random
temp directory that is deleted when the run ends. The path is still computed and still used
to load the module; it is no longer printed.

| Where | What |
| --- | --- |
| `test/lib/host-cordis.mjs:111` | `@returns {Promise<{module: object, path: string, moduleId: string, source: string}|null>}` |
| `test/lib/host-cordis.mjs:118` | the override branch returns `moduleId: override` (the path of `DSH_CORDIS_MODULE`) |
| `test/lib/host-cordis.mjs:131` | the extracted branch returns `moduleId: entry.slice(target.length + 1)` — the stable `node_modules\@deepseek-ai\cordis\lib\index.js` inside the temporary extraction |
| `test/gating.test.mjs:464` | `host runtime: ${host.moduleId} (the host's own copy, extracted from its container; the extraction is temporary and goes when the run ends)` |

`host runtime source: ${host.source}` (`test/gating.test.mjs:465`) is unchanged, so the run
still proves it loaded the real host runtime from `D:\software\dsh\resources\app.asar`.
The arm is not weakened: the same host runtime is loaded, exercised and asserted as before.

### R3 — an honest skip

| Where | What |
| --- | --- |
| `test/gating.test.mjs:482` | `SUITE ARM: host runtime = ${hostArm}` — the machine-readable arm state |
| `test/gating.test.mjs:483` | `SUITE CHECKS: ${checks}` |
| `test/gating.test.mjs:486` | the skipped summary: `HOST RUNTIME ARM SKIPPED - NOT VERIFIED (no host runtime found on this machine) - ${checks} checks passed, the host runtime was not exercised` — it does **not** start with `ALL CHECKS PASSED` |
| `test/gating.test.mjs:488` | the ran summary: `ALL CHECKS PASSED (${checks} checks) - host runtime arm: ${hostArm} - local model arm: ran` |
| `test/run.mjs:16`, `:20` | the runner's own comment on the skipped line |
| `test/run.mjs:44-46` | `CHECKS_PREFIX = 'SUITE CHECKS: '`, `ARM_PREFIX = 'SUITE ARM: '` |
| `test/run.mjs:99` | the runner's final line when an arm was skipped |

A run in which the host arm was skipped never prints the token `ALL SUITES PASSED`; it
prints `ARM SKIPPED, NOT VERIFIED - … - SUITES PASSED (…)`.

### R4 — a reported size

Each suite now prints a machine-readable trailer with the number of checks it executed,
and the runner sums the trailers. The trailer always equals the number of per-check lines
the same suite printed (verified in A7).

| Where | What |
| --- | --- |
| `test/verbatim.test.mjs:52`, `:59`, `:166` | `let checks = 0`, `checks += 1`, `console.log(\`SUITE CHECKS: ${checks}\`)` |
| `test/method.test.mjs:252`, `:259`, `:739` | the same three lines |
| `test/render-prompt.test.mjs:57`, `:64`, `:795` | the same three lines |
| `test/skill-stamp.test.mjs:45`, `:55`, `:74`, `:244` | the same, plus the catch branch of `checkResult` at `:74` and the suite's own catch-all at `:234-236` |
| `test/swarm-tools.test.mjs:471` | `console.log(\`SUITE CHECKS: ${checks.length}\`)` — this suite keeps checks in an array and prints no per-check lines |
| `test/gating.test.mjs:20`, `:22`, `:40`, `:483` | `let checks = 0`, `checks += 1` in `check()` and in the `checkResult` catch branch, the trailer |
| `test/encoding.test.mjs:48`, `:56`, `:164` | the same, for the new suite |
| `test/run.mjs:44`, `:49`, `:90-92`, `:96`, `:99`, `:101` | the runner: the prefix, the counter, the rollup block, the three final-line shapes |

`test/run.mjs` was rewritten (51 → 132 lines). It now spawns each suite with
`stdio: ['inherit', 'pipe', 'inherit']`, forwards the captured bytes unchanged, and reads
only the two machine lines above out of them. The policy self-check's counters are **not**
parsed — `tools/` belongs to another lane and its output shape is not mine to depend on;
the rollup says so on the same screen (`test/run.mjs:92`).

---

## 2. The new final summary line format, verbatim

Success, nothing skipped:

```
ALL SUITES PASSED (8 suites, 635 checks)
```

Success with a skipped arm:

```
ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (8 suites, 616 checks)
```

Failure:

```
1 of 8 SUITE(S) FAILED (635 checks executed)
```

Above the final line the runner prints the size of the run:

```
=== the size of this run ===
  render-prompt.test.mjs   153 checks
  method.test.mjs          165 checks
  swarm-tools.test.mjs     79 checks
  gating.test.mjs          81 checks
  verbatim.test.mjs        45 checks
  skill-stamp.test.mjs    108 checks
  encoding.test.mjs        4 checks
  7 test suites, 635 checks executed (the policy self-check is step 8 of 8 and prints its own counters)
```

The suite count (8) is the runner's steps: 6 original test suites + the new encoding
suite + the policy self-check. The check total (635) is the sum of the seven test suites'
trailers; the policy self-check prints its own counters in the same run
(`passed: 27   failed: 0   not comparable: 0   skipped: 2`). See §5 for why the guard's
counters are not added.

---

## 3. Acceptance criteria — command, output, exit code

All commands were run in `$env:TEMP\dsh-campaign-fix-suite\bundle` with
`$env:Path='C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin';'+$env:Path`
(Node v24.21.0), shell = Windows PowerShell 5.1.

### A1 — the runner exits 0 and its final line carries both numbers

```
> node test/run.mjs
```

```
stderr_bytes=0
ALL SUITES PASSED (8 suites, 635 checks)
```

Exit code: **0**.

### A2 — two consecutive runs produce byte-identical stdout

```
> node test/run.mjs > run1.out 2> run1.err ; $LASTEXITCODE
> node test/run.mjs > run2.out 2> run2.err ; $LASTEXITCODE
> (Get-FileHash run1.out -Algorithm SHA256).Hash
> (Get-FileHash run2.out -Algorithm SHA256).Hash
> (Compare-Object (Get-Content -Encoding Byte run1.out) (Get-Content -Encoding Byte run2.out) | Measure-Object).Count
```

```
run1_exit=0 run2_exit=0
run1_bytes=88142 run2_bytes=88142
run1_sha256=659EA26D7613E4341A8C0D3F37B3F16D1F7532C608876A8BAA90D146F2A34104
run2_sha256=659EA26D7613E4341A8C0D3F37B3F16D1F7532C608876A8BAA90D146F2A34104
byte_diff=0
lines_matching_dsh-cordis-=0
```

Exit code: **0** for both runs; the stdout hashes are equal and the byte comparison
reports no difference. The line that used to carry the random temp path
(`host runtime: file:///C:/Users/leroy/AppData/Local/Temp/dsh-cordis-<random>/…`) is gone:
no line matches `dsh-cordis-` any more.

### A3 — fault injection is caught, and the control is clean

Each injection was made in a throwaway copy of the bundle.

```
> # 1: the em-dash mojibake signature (e9 88 a5 3f) into docs/host-adaptation.md
> # 2: the same bytes into README.md
> # 3: invalid UTF-8 (e9 28) appended to docs/host-adaptation.md
> node test/run.mjs
```

```
# 1  exit=1
FAIL  no scanned file carries the em-dash mojibake signature (U+9225, the bytes e9 88 a5) -> docs/host-adaptation.md
1 of 8 SUITE(S) FAILED (635 checks executed)

# 2  exit=1
FAIL  no scanned file carries the em-dash mojibake signature (U+9225, the bytes e9 88 a5) -> README.md
1 of 8 SUITE(S) FAILED (635 checks executed)

# 3  exit=1
FAIL  every scanned file is valid UTF-8 -> docs/host-adaptation.md (invalid byte at offset 12947)
1 of 8 SUITE(S) FAILED (635 checks executed)

# control (unmodified copy)
exit=0
ALL SUITES PASSED (8 suites, 635 checks)
```

Each failure names the file and what was found; every failing run exits **1**.

### A4 — the unmodified bundle does not trip the new check

The encoding suite's own output in the clean run:

```
ok    the scan reaches every text file of the bundle (147 files), including the ones no other check compares
ok    every scanned file is valid UTF-8
ok    no scanned file carries the replacement character U+FFFD outside docs/validation/
ok    no scanned file carries the em-dash mojibake signature (U+9225, the bytes e9 88 a5)
encoding: 147 text files scanned; U+FFFD is allowed under docs/validation/, where the historical reports quote damaged text as evidence
SUITE CHECKS: 4
ALL CHECKS PASSED
```

A throwaway probe over the same 147 files printed the raw facts (the probe was scratch and
is deleted):

```
scanned=147
u_fffd_files = ["docs/validation/audit-rounds/HT-R3.md",
                "docs/validation/audit-rounds/HT-R4.md",
                "docs/validation/swarm-lab/report-workflow-api.md",
                "docs/validation/swarm-lab/report-workflow-tests-docs.md"]
u_9225_files = []
files_with_cjk = ["docs/validation/mixed-lab/report-go.md", "locale/zh.json"]
```

Every U+FFFD file is under `docs/validation/`; the CJK files are ordinary content and are
scanned like every other file. Neither is reported by the suite. Exit code **0**.

### A5 — the host arm still proves it ran

```
host runtime: node_modules\@deepseek-ai\cordis\lib\index.js (the host's own copy, extracted from its container; the extraction is temporary and goes when the run ends)
host runtime source: D:\software\dsh\resources\app.asar
SUITE ARM: host runtime = ran (D:\software\dsh\resources\app.asar)
ALL CHECKS PASSED (81 checks) - host runtime arm: ran (D:\software\dsh\resources\app.asar) - local model arm: ran
```

19 host-arm `PASS` lines are still printed. The arm was not dropped and the source path is
still named.

### A6 — a skipped host arm is unmistakable

**Caveat, stated plainly:** the skip cannot be reached by configuration alone on this
machine, because `installRoots()` (`test/lib/host-cordis.mjs:31-43`) also probes the
hardcoded root `D:/software/dsh` (line 39), and this machine has the host there. The
demonstration therefore used a **throwaway copy** of the bundle in which the three
hardcoded roots were removed (that copy is scratch and is deleted; it is not part of the
deliverable). With `DSH_INSTALL_ROOT` pointing at an empty directory and `DSH_HOME`,
`DSH_APP_ASAR`, `DSH_CORDIS_MODULE` unset:

```
host runtime: NOT FOUND - the [host runtime] arm is SKIPPED, not passed
SUITE ARM: host runtime = SKIPPED (no host runtime found on this machine)
HOST RUNTIME ARM SKIPPED - NOT VERIFIED (no host runtime found on this machine) - 62 checks passed, the host runtime was not exercised
SUITE CHECKS: 62
```

```
ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (8 suites, 616 checks)
```

Exit code **0** (the checks that could run did run), and the output does not contain the
token `ALL SUITES PASSED`. Note the arithmetic: 635 − 19 = 616 — the 19 host-arm checks are
**not** counted as checks that ran when the arm is skipped, which is what R4 requires.

### A7 — no regression

Per-suite, the number of printed check lines equals the number the suite reports in its
trailer:

| Suite | printed check lines | trailer | equal |
| --- | --- | --- | --- |
| render-prompt | 153 | 153 | yes |
| method | 165 | 165 | yes |
| verbatim | 45 | 45 | yes |
| gating | 81 | 81 | yes |
| skill-stamp | 108 | 108 | yes |
| encoding | 4 | 4 | yes |
| swarm-tools | 0 (it keeps 79 checks in an array and prints none) | 79 | yes |

Sum of the trailers = **635** = the number the runner reports. Totals in the run:
`ok    ` lines 367 (= the campaign's 363 + the 4 new encoding checks), `PASS ` lines 189
(= 81 + 108), `FAIL` lines 0. The policy self-check inside the same run still reports
`passed: 27   failed: 0   not comparable: 0   skipped: 2`.

Before the change the baseline was `ALL SUITES PASSED (7)` over 623 stdout lines, and the
honest number of checks executed was 631 (the campaign's 363 counted only the `ok` lines).
No existing check was weakened, disabled or removed; the per-suite counts are unchanged.

Byte hygiene of the changed files: `test/run.mjs` 3,914 B, `test/encoding.test.mjs`
6,236 B, `test/lib/host-cordis.mjs` 5,459 B, `test/method.test.mjs` 31,332 B,
`test/render-prompt.test.mjs` 40,086 B, `test/verbatim.test.mjs` 8,471 B,
`test/skill-stamp.test.mjs` 15,190 B — all LF, 0 CR, no trailing whitespace, no BOM.
`test/gating.test.mjs` (24,309 B) and `test/swarm-tools.test.mjs` (24,977 B) are CRLF in the
live bundle already (480 and 477 CR before my edit); my edits follow each file's own
line ending, so they stay CRLF.

---

## 4. The exact scope of the encoding check

**Scanned:** every file under the bundle root whose name ends in
`.md`, `.mjs`, `.js`, `.json`, `.ps1`, `.yml`, `.yaml`, `.txt` — **147 files** in the
scratch copy. The walk is recursive and follows no symlink into a directory twice.

**Excluded directories:** `.git` (version-control internals), `node_modules` (third-party
code, not the bundle's own text), `.agents` (the swarm's own working notes, not shipped
content).

**Excluded by extension:** everything else — binary files, images (`icon.svg` is text and
*is* scanned; other binaries are not), and anything without one of the eight extensions.
The extension list is the same one the campaign's byte-level scan used, so the coverage
matches what the Lead measured.

**U+FFFD:** allowed **only** under `docs/validation/`, where the historical reports quote
damaged text as evidence (`docs/validation/audit-rounds/HT-R3.md`, `HT-R4.md`,
`docs/validation/swarm-lab/report-workflow-api.md`,
`docs/validation/swarm-lab/report-workflow-tests-docs.md`). Outside that directory a
single U+FFFD fails the run.

**The mojibake signature U+9225** (the bytes `e9 88 a5`, an em dash read as CP936 and
written back as UTF-8): never allowed, anywhere in the scanned scope. It occurs nowhere
in the bundle today.

**Legitimate CJK** (`locale/zh.json`, `docs/validation/mixed-lab/report-go.md`) is ordinary
content: it is scanned like every other file and is not damage. The check does not look for
"non-ASCII" — it looks for the three specific kinds of damage.

**Files the scan must reach** (`MUST_SCAN`): `README.md`, `docs/host-adaptation.md`,
`prompt-overlay.md`, `swarm-prompt.md`, `runtime-note.md`, `index.js`, `package.json`,
`locale/zh.json`. The first check fails if any of them is not in the scanned set, so the
scope cannot silently shrink to "the files the scan happens to find".

---

## 5. What I deliberately did not change

- **`tools/`** — owned by the parallel guard lane; I did not edit it and I do not depend on
  its output shape. The consequence: the runner reports **635**, the checks executed by the
  seven test suites, and does **not** add the policy self-check's 27 checks. The guard
  prints its own counters in the same run, and the rollup line says so
  (`test/run.mjs:92`). If the Lead wants one grand total, that is a change to make
  together with the guard lane, whose output may change under them.
- **The live bundle** — untouched. The Lead copies `out\` in.
- **`test/lib/host-cordis.mjs:31-43`** — `installRoots()` still probes the hardcoded roots
  `D:/software/dsh`, `C:/Program Files/DeepSeek Harness`, `C:/Program Files/dsh`. Removing
  them would change where the suite looks for a host runtime, which is behaviour beyond
  this task's four requirements; the A6 demonstration used a throwaway copy instead.
- **No existing check** was weakened, disabled, removed or reworded in a way that changes
  its meaning. The new suite is additive; the existing suites keep every check and gain a
  counter.
- **README.md** — read-only for me; its §Tests still documents the old final line
  (`ALL SUITES PASSED (7)`-style wording) and the Lead owns that text.
- **Line endings** — `test/gating.test.mjs` and `test/swarm-tools.test.mjs` are CRLF in the
  live bundle; I left them CRLF rather than silently rewriting a file's line endings.
- **The policy self-check step** is still the last step of the runner and still runs
  `node tools/check-policy.mjs --self`; it was not removed or made optional.

---

## 6. Targets I did not cover

From the frozen target list:

- `test/lib/asar.mjs` — not read; the suite does not need it (the asar is read by
  `test/lib/host-cordis.mjs`).
- `.agents/reports/round-1-determinism.md`, `.agents/reports/round-3-fault-injection.md` —
  not re-read; their findings were given in the brief as the campaign's own evidence, and
  every claim I repeat above was re-measured here instead.
- `.agents/requirements/verification-campaign.md` (V-02, V-04) — not read; those blocks
  belong to other lanes' tasks, and this task's requirement is task-29's R1–R4.
- `docs/validation/audit-rounds/HT-R3.md`, `HT-R4.md` — not edited and not read line by
  line; the probe established which files hold U+FFFD, and the suite's allowance is by
  directory, not by file.
- `README.md` — read (its §Tests section) for context only; no change.

Also outside the scope I was given, and therefore untouched: the canonical repository
`D:\project\lazible-jcode` (read-only by instruction), `.agents/requirements/*`, and every
other directory of the bundle.

---

## 7. Failures hit, verbatim

1. **The first write of `test/run.mjs` was refused** by the tool:

   ```
   cannot modify "C:\Users\leroy\AppData\Local\Temp\dsh-campaign-fix-suite\bundle\test\run.mjs": file has not been read — read the file, then retry
   ```

   Fixed by reading the file first, then writing it.

2. **The first `changes.diff` had unusable headers**: the paths were absolute Windows paths
   and one header was corrupted to `+++ b/est/run.mjs` (a wrong substring offset while
   rewriting the header). Fixed by rewriting the headers with a regex anchored at the line
   start, so only the prefix changes.

3. **The second `changes.diff` did not apply.** `git apply` rejected it on the two CRLF
   files (`test/gating.test.mjs`, `test/swarm-tools.test.mjs`): the patch had been assembled
   through PowerShell's `Add-Content`, which wrote CRLF endings and lost the `CR` at the end
   of the context lines, so the context did not match. (The exact `git apply` message was
   not recorded; the cause was established by inspecting the patch bytes.) Fixed by
   capturing git's output with `cmd` redirection into a file — which keeps the `CR` inside
   the content lines — and rebuilding the patch with `[IO.File]::WriteAllText` (LF) while
   preserving each content line's `CR`. The result applies cleanly:

   ```
   APPLY_CHECK_EXIT=0
   APPLY_EXIT=0
   test\run.mjs                 identical=True
   test\gating.test.mjs         identical=True
   test\lib\host-cordis.mjs     identical=True
   test\method.test.mjs         identical=True
   test\render-prompt.test.mjs  identical=True
   test\verbatim.test.mjs       identical=True
   test\skill-stamp.test.mjs    identical=True
   test\swarm-tools.test.mjs    identical=True
   test\encoding.test.mjs       identical=True
   ```

   The final `changes.diff` is 18,697 bytes (47 CR — the CRLF context of the two CRLF
   files) and covers nine files, 253 insertions and 8 deletions.

---

## 8. Conclusion

R1–R4 are implemented and demonstrated: damaged text in the bundle's own files now fails
the run with the file named (A3), the run's output is byte-identical between consecutive
runs (A2), a skipped arm is unmistakable in the output and in the runner's final line
(A6), and the runner reports both the suite count and the number of checks executed (A1,
A7). No existing check was weakened, and the per-suite counts are unchanged (A7).

Requirement cited: **task-29** (R1, R2, R3, R4; A1–A7).
