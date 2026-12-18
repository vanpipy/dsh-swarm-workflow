# Round G — the guard and the shipped documents

Requirement: **task-67 / V2-07** (durable copy wins: `.agents/requirements/campaign-2.md:100-110`).
Role: Tester. Every tree read-only; the only file written is this report; probe trees lived under `%TEMP%` and are deleted.

Subject under test: the installed copy `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`
(168 files, 2,485,085 B; the GitHub tarball of commit `98b187a0f3012a2e5bad1558ef3698e00c91f822`).
Canonical (read-only): `D:\project\lazible-jcode` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.
Reference tree (read-only): `D:\project\dsh-plugins\dsh-swarm-workflow` @ the same commit `98b187a`.

Tools: `D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe` (v24.21.0, not on PATH),
Windows PowerShell 5.1 (`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`), no npm, no network.

---

## 1. Verdict

| # | Check | Verdict | The command that proves it | The defect it catches |
|---|---|---|---|---|
| A | Guard, **Check** mode, against the canonical repository | **MET** | `node tools/check-policy.mjs` → exit 0, `passed: 37 failed: 0 not comparable: 0 skipped: 0`, `RESULT: CLEAN` | a shipped policy section that drifted from the canonical; an adapted section the record does not list; a recorded hash that no longer matches the file; a canonical HEAD that moved off the pin; a canonical working tree that moved off the pin |
| B | Guard, **Self** mode | **MET** | `node tools/check-policy.mjs --self` → exit 0, `passed: 27 failed: 0 not comparable: 0 skipped: 2`, `RESULT: CLEAN` | a record that no longer agrees with the bundle's own text (the canonical half is reported SKIPPED, never passed) |
| C | A **Refresh is idempotent** | **MET, with one qualification** (finding N1) | Refresh twice in a copy: run 1 → `82D4BCBB…` → `213A3F6C…`, run 2 → `213A3F6C…` → `213A3F6C…` | a refresh that rewrites the record differently on every run (a churning record that never settles), and a record whose content no longer matches the tree it describes |
| D | The **README's suite-count claim** matches the suite that actually runs | **MET** | suite run → `ALL SUITES PASSED (11 suites, 739 checks)`; README:347 claims `(11 suites, N checks)`; mutated README (`12 suites`) → the comparison fires | a README that names a suite count the runner does not produce, or a suite that silently loses a file |
| E | **No shipped file carries mis-decoded bytes** | **MET for the shipped text** (one documented exemption, finding N2) | independent scan of all 168 files → `invalid UTF-8 0 | U+FFFD 4 (all under docs/validation/) | U+9225 0 | a-euro mojibake 0`; the bundle's own `test/encoding.test.mjs` → exit 0, `SUITE CHECKS: 4`, `ALL CHECKS PASSED` | an invalid byte or a mojibake signature in any shipped file; proven by appending `0xFF` to `runtime-note.md` in a copy → `FAIL every scanned file is valid UTF-8 -> runtime-note.md (invalid byte at offset 24038)`, exit 1 |

Checks A, B, C, D, E each have a **failure proof** in §3: the defect present makes the check red, the defect absent makes it green.

---

## 2. Commands (verbatim, with output)

### 2.1 Guard — Check mode (installed tree)

```
$node='D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe'
Set-Location 'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow'
$out = & $node tools\check-policy.mjs 2>&1 | Out-String -Width 220
```

```
guard_exit=0
POLICY DRIFT CHECK: mode Check | bundle C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow | canonical D:\project\lazible-jcode | record C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\docs\host-adaptation.json

== canonical ==
   canonical : D:\project\lazible-jcode   (source: the record's canonicalRepo)
   pinned    : f301fe05eecf69b41913efe00b6f3a33b1c2af1b   (the revision the record was written against)
   actual HEAD: f301fe05eecf69b41913efe00b6f3a33b1c2af1b
  PASS  the canonical revision

== canonical working tree ==
   working tree: matches the pinned revision f301fe05eecf69b41913efe00b6f3a33b1c2af1b (git status --porcelain names no tracked change and git diff --name-only against the pin names no file)

== policy files (section by section, against the adaptation record) ==
  PASS    prompt-overlay.md :: 2.2.2 Tool-Call Budgets
  PASS    prompt-overlay.md :: 2.2.3 The End Event Binds the Next Action
  PASS    prompt-overlay.md :: 2.2.4 Bounding the Read Phase of a Direct Task
  PASS    prompt-overlay.md :: 2.2.5 Bounding the Verification Phase
  PASS    prompt-overlay.md :: 11. Policy and Tool Boundaries
  PASS    prompt-overlay.md :: 12. Swarm Orchestration
  PASS    prompt-overlay.md :: 12.4 Independent Verification
  PASS    prompt-overlay.md :: 12.5 Assignment Brief
  PASS    prompt-overlay.md :: 12.7 Parallelism, Waiting, and Recovery
  PASS    prompt-overlay.md :: 12.8 Enforcing a Lane's Bound
  PASS    prompt-overlay.md  (50 sections, 10 adapted, 40 in sync)
  PASS    swarm-prompt.md :: (preamble)
  PASS    swarm-prompt.md  (1 sections, 1 adapted, 0 in sync)
  PASS    skills/swarm-engineering/swarm-engineering.md :: (preamble)
  PASS    skills/swarm-engineering/swarm-engineering.md :: 1. Purpose
  PASS    skills/swarm-engineering/swarm-engineering.md :: 2.3.3 The End Event Binds the Next Action
  PASS    skills/swarm-engineering/swarm-engineering.md :: 2.3.5 Bounding the Verification Phase
  PASS    skills/swarm-engineering/swarm-engineering.md :: 2.4 Phase Progression
  PASS    skills/swarm-engineering/swarm-engineering.md :: 8. Assignment and Reporting Contract
  PASS    skills/swarm-engineering/swarm-engineering.md :: 10. Skill Availability and Execution
  PASS    skills/swarm-engineering/swarm-engineering.md :: 11. Coordinator Practice
  PASS    skills/swarm-engineering/swarm-engineering.md :: 11.1 Stopping a Lane That Overran Its Brief
  PASS    skills/swarm-engineering/swarm-engineering.md :: 12. Requirement Matching
  PASS    skills/swarm-engineering/swarm-engineering.md :: 13. Requirement Handover
  PASS    skills/swarm-engineering/swarm-engineering.md :: 14. The Verification Paths This Host Offers
  PASS    skills/swarm-engineering/swarm-engineering.md :: 14.1 No End-of-Turn Trigger Exists on This Host
  PASS    swarm-engineering skill  (80 sections, 13 adapted, 67 in sync)

== craft files (normalised: the documented port transformation, D-C2 + D-C3) ==
  PASS  swarm-craft-shared  (shared.md vs SKILL.md)
  PASS  swarm-craft-developer  (developer.md vs SKILL.md)
  PASS  swarm-craft-tester  (tester.md vs SKILL.md)
  PASS  swarm-craft-reviewer  (reviewer.md vs SKILL.md)
  PASS  swarm-craft-python  (python.md vs SKILL.md)
  PASS  swarm-craft-java  (java.md vs SKILL.md)
  PASS  swarm-craft-go  (go.md vs SKILL.md)
  PASS  swarm-craft-typescript  (typescript.md vs SKILL.md)
  PASS  swarm-craft-rust  (rust.md vs SKILL.md)

DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b | working tree: clean
  policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical
  passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
```

### 2.2 Guard — Self mode

```
$out = & $node tools\check-policy.mjs --self 2>&1 | Out-String -Width 220
```

```
self_exit=0
POLICY DRIFT CHECK: mode Self | bundle C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow | canonical (none needed in this mode) | record C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\docs\host-adaptation.json

== canonical ==
   canonical : (none needed in this mode)
  SKIP  the canonical half of the check  Self mode compares the record against the bundle's own text; no canonical repository is used
  …
  SKIP  the craft files  the canonical craft skills live in the canonical repository; Self mode does not use one

SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
  policy sections: 24 adapted (each recorded with a reason), 0 in sync with the canonical
  passed: 27   failed: 0   not comparable: 0   skipped: 2
RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are skipped by design
```

The two skips are the canonical half and the craft files, both reported as SKIPPED and counted under `skipped`, never under `passed` — the rule the record's own prose states.

### 2.3 Refresh — idempotence (on a copy under `%TEMP%`)

```
Copy-Item -Recurse -Force -LiteralPath $inst -Destination "$work\tree-refresh"
$ps='C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe'
$r1 = & $ps -NoProfile -ExecutionPolicy Bypass -File "$work\tree-refresh\tools\check-policy-sync.ps1" -Mode Refresh 2>&1 | Out-String
$r2 = & $ps -NoProfile -ExecutionPolicy Bypass -File "$work\tree-refresh\tools\check-policy-sync.ps1" -Mode Refresh 2>&1 | Out-String
```

```
before_json=82D4BCBB8CBB2C98092334986C16AC436BD232D291AA2A166ECD01425B554B26
before_md=83A3F55433AFFA140348E6D03C8386153CA48C6B5EBFE237B8C0B042ED9A123B
refresh1_exit=0
after1_json=213A3F6C487B3A4A156F89AD84F2835226AA4CF9F9402ECE2C98499ACE16ABBF
after1_md=83A3F55433AFFA140348E6D03C8386153CA48C6B5EBFE237B8C0B042ED9A123B
refresh2_exit=0
after2_json=213A3F6C487B3A4A156F89AD84F2835226AA4CF9F9402ECE2C98499ACE16ABBF
after2_md=83A3F55433AFFA140348E6D03C8386153CA48C6B5EBFE237B8C0B042ED9A123B

--- refresh run 1 ---
RECORD WRITTEN: …\tree-refresh\docs\host-adaptation.json  (24 adapted section(s), canonicalCommit f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
RECORD TABLE WRITTEN: …\tree-refresh\docs\host-adaptation.md
--- refresh run 2 ---
RECORD WRITTEN: …\tree-refresh\docs\host-adaptation.json  (24 adapted section(s), canonicalCommit f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
RECORD TABLE WRITTEN: …\tree-refresh\docs\host-adaptation.md
```

- **Run 2 changes nothing** — `after1_json == after2_json` and `after1_md == after2_md`. The refresh is idempotent.
- The regenerated **table** (`docs/host-adaptation.md`) is **byte-identical to the shipped one** (`83A3F55…` before and after) — the shipped prose table is exactly what the guard generates.
- The regenerated **JSON** differs from the shipped one **only in line endings** (finding N1): content is identical.

Content comparison (independent, node):

```
installed top-level keys: workItem | canonicalRepo | canonicalPath | canonicalCommit | generatedOn | sections
refreshed top-level keys: workItem | canonicalRepo | canonicalPath | canonicalCommit | generatedOn | sections
same: workItem
same: canonicalRepo
same: canonicalPath
same: canonicalCommit
same: generatedOn
same: sections

=== JSON BYTE DIFF: shipped vs refreshed ===
shipped bytes 23840 CR 0 LF 314 BOM false
refreshed bytes 24153 CR 313 LF 314 BOM false
first differing byte offset 1
shipped  window: "{\n    \"workItem\":  \"dsh-policy-adaptation\",\n    \"canonicalRepo\":  \"D:\\\\project\\\\lazible-jco"
refreshed window: "{\r\n    \"workItem\":  \"dsh-policy-adaptation\",\r\n    \"canonicalRepo\":  \"D:\\\\project\\\\lazible-j"
same after normalising CRLF->LF: true
```

### 2.4 The suite that actually runs (in a copy of the installed tree)

```
Copy-Item -Recurse -Force -LiteralPath $inst -Destination "$work\tree"
Set-Location "$work\tree"
$out = & $node test\run.mjs 2>&1 | Out-String -Width 220
```

```
suite_exit=0
SUITE CHECKS: 155      (render-prompt)
SUITE CHECKS: 177      (method)
SUITE CHECKS: 79       (swarm-tools)
SUITE CHECKS: 121      (gating)
SUITE CHECKS: 46       (verbatim)
SUITE CHECKS: 108      (skill-stamp)
SUITE CHECKS: 4        (encoding)
SUITE CHECKS: 22       (capability-probe)
SUITE CHECKS: 10       (client-registration)
SUITE CHECKS: 17       (host-surface)
  passed: 27   failed: 0   not comparable: 0   skipped: 2
  10 test suites, 739 checks executed (the policy self-check is step 11 of 11 and prints its own counters)
ALL SUITES PASSED (11 suites, 739 checks)
```

The runner prints **10** suites and then `ALL SUITES PASSED (11 suites, 739 checks)`; the eleventh step is the policy self-check, which prints its own counters — the same sentence the README describes at :345-347.

### 2.5 The README's claims about the suite (installed `README.md`, lines 320-391)

```
320 swarm-prompt.md               the delegation briefing (the user's text, adapted to this host — see docs/host-adaptation.md)
332 test/                         the suite that travels with the bundle
333 tools/                        the drift guard: the section-by-section checker and its Node wrapper
339 ## Tests
345 The runner starts every suite in its own process and exits non-zero when one
346 fails, and its last line names how many suites ran and how many checks they
347 made (`ALL SUITES PASSED (11 suites, N checks)`).
365 the host's own tool inventory — that the note names every model-facing tool the host ships, or
366 lists the ones it does not with a reason (`host-surface.test.mjs`). The eleventh
367 step is the policy self-check, which compares the bundle against its own record
368 and needs no canonical repository.
```

Verified against the tree: `test/` **does** ship with the package (15 files; `package.json:17` lists `"test/"` in the `files` allowlist) — README:332 holds. The eleven steps named at :347-366 are the ten suite files plus the self-check — the runner's own "step 11 of 11" agrees. The suite count `11` matches the runner's `11 suites`; the check count is written as `N` in the README, so only the suite count is a number the README can get wrong.

### 2.6 Encoding scan (independent, over all 168 installed files)

```
ENCODING SCAN: files 168 | invalid UTF-8 0 | U+FFFD 4 | U+9225 0 | a-euro mojibake 0 | files containing em dash 106
  U+FFFD: …\docs\validation\audit-rounds\HT-R3.md
  U+FFFD: …\docs\validation\audit-rounds\HT-R4.md
  U+FFFD: …\docs\validation\swarm-lab\report-workflow-api.md
  U+FFFD: …\docs\validation\swarm-lab\report-workflow-tests-docs.md
record.md em dash count: 13 | replacement char: false | a-euro: false
```

The shipped record keeps its em dashes: `docs/host-adaptation.md` carries 13 U+2014, no U+FFFD, no `â€` sequence — the PS 5.1 encoding trap the campaign warned about is not present in the shipped bytes. The four U+FFFD files are all under `docs/validation/`, where the historical reports quote damaged text as evidence; the bundle's own `test/encoding.test.mjs` states exactly that exemption in its own output.

### 2.7 The guard's failure paths (the exit codes the record documents)

```
=== WRAPPER REFUSALS ===
arg='--bogus' exit=2 first=node.exe : the policy guard: unknown argument '--bogus'
arg='--canonical' exit=2 first=node.exe : the policy guard: --canonical needs the path of a canonical repository
arg='--self --canonical D:\project\lazible-jcode' exit=2 first=node.exe : the policy guard: --self and --canonical contradict each other: the self-check uses no canonical

=== WRONG CANONICAL ===
wrong_canonical_exit=1
  BLOCK the canonical half of the check  the canonical repository is not there: C:\no-such-canonical (nothing was compared with the canonical)
  BLOCK swarm-craft-shared  no canonical revision to compare against (the canonical repository is missing, is not a git repository, or the record carries no canonicalCommit)
  …
=== GUARD EXIT CODE 2: the bundle tree is not there ===
guard_missing_bundle_exit=2
RESULT: NOT CLEAN - the guard could not run: the bundle tree is not there: C:\no-such-bundle
```

A missing canonical is **blocked and counted under `skipped`**, never under `passed`, and the run is not clean — the wrapper's header claims exactly this (`tools/check-policy.mjs:17-20`).

---

## 3. Failure proofs (each check shown to fail with the defect present)

| # | Defect injected | Where | Observed failure |
|---|---|---|---|
| A | The record's recorded hash for one adapted section is wrong | `%TEMP%\dsh-c2-round-g\tree-corrupt\docs\host-adaptation.json` — the first `bundleSha256` replaced by 64 zeros | `corrupt_check_exit=1` · `FAIL prompt-overlay.md :: 2.2.2 Tool-Call Budgets the record is out of date: the bundle section changed since it was recorded (recorded 0000…0000, now 10CFC6D78EF8365516B67A52B445F46D22654632A1B0887044D091657F1C7B80)` · `FAIL prompt-overlay.md (50 sections, 10 adapted, 40 in sync) 1 problem(s) in this file` · `DRIFT CHECK: 3 policy files, 9 craft files, 2 drifted` · `passed: 35 failed: 2` · `RESULT: NOT CLEAN - 2 failed, 0 not comparable, 0 skipped (0 blocking)` |
| B | (covered by A: the same corrupted record fails the record-against-bundle comparison, which is what Self mode makes) | as above | the Self mode's comparison is the record against the bundle's own text; the corrupted hash is exactly a disagreement between the two |
| C | A refresh that keeps changing the record | two consecutive `-Mode Refresh` runs on one copy | run 1 changed the record's bytes, run 2 changed **nothing** (`after1_json == after2_json`); a churning refresh would show different hashes after run 2 — it did not |
| D | The README names a suite count the runner does not produce | `%TEMP%\dsh-c2-round-g\tree\README.md`, `ALL SUITES PASSED (11 suites, N checks)` → `(12 suites, N checks)` | `after_mutation_readme_suites=12 runner_suites=11 -> check_fires=YES` (before the mutation: `shipped_check_says=MATCH`) |
| E | An invalid byte in a shipped text file | `%TEMP%\dsh-c2-round-g\tree\runtime-note.md`, one `0xFF` appended | the bundle's own suite: `encoding_test_exit=1` · `FAIL every scanned file is valid UTF-8 -> runtime-note.md (invalid byte at offset 24038)` · `1 CHECK(S) FAILED`. My independent scan: `my_scan: INVALID UTF-8 -> runtime-note.md | The encoded data was not valid for encoding utf-8` |

---

## 4. Findings

### N1 — Non-blocking: a Refresh rewrites the record with CRLF, so the shipped record is not byte-reproducible by the guard on Windows

- **Where**: `tools/check-policy-sync.ps1:989-990`
  ```
  989:  $json = $doc | ConvertTo-Json -Depth 6
  990:  [System.IO.File]::WriteAllText($recordPath, ($json + "`n"), (New-Object System.Text.UTF8Encoding($false)))
  ```
  and the record write path for the table at `:1012` (`WriteAllText($recordMdPath, $newMd, …)`), which preserves the table's own bytes.
- **Evidence**: shipped `docs/host-adaptation.json` = 23,840 B, **0 CR / 314 LF**; after one `-Mode Refresh` in a copy = 24,153 B, **313 CR / 314 LF**; `same after normalising CRLF->LF: true` — the content is identical, only the line endings differ. The cause is `ConvertTo-Json` (PowerShell 5.1), which emits `Environment.NewLine` (CRLF) between members; the `+ "`n"` at :990 only fixes the final newline.
- **Why it matters**: the guard's own output does not reproduce the shipped bytes, so the Lead's next refresh produces a 313-line whitespace-only diff in a tracked file. Nothing drifts (the guard compares the bundle's *sections*, not the record file), and the second refresh changes nothing, so this is hygiene, not correctness. The `.md` table is unaffected (byte-identical after a refresh).
- **Suggested handling (not applied — this lane reports, it does not fix)**: either normalise the JSON's newlines to `"`n"` before writing, or state in the record's documentation that a refresh on Windows rewrites line endings.

### N2 — Non-blocking: four shipped files carry a replacement character (U+FFFD), by design and by the shipped rule, but V2-07's wording is broader than the rule

- **Where**: `docs/validation/audit-rounds/HT-R3.md`, `docs/validation/audit-rounds/HT-R4.md`, `docs/validation/swarm-lab/report-workflow-api.md`, `docs/validation/swarm-lab/report-workflow-tests-docs.md`.
- **Evidence**: independent scan `U+FFFD 4` (all four under `docs/validation/`); the bundle's own `test/encoding.test.mjs` prints `encoding: 147 text files scanned; U+FFFD is allowed under docs/validation/, where the historical reports quote damaged text as evidence` and exits 0; my scan finds the same four files and no U+9225 / `â€` signature anywhere in the tree.
- **Why it matters**: the requirement text says "no file carries mojibake"; the shipped rule is "no file outside `docs/validation/` carries mojibake". The four files are the historical reports quoting damaged text as evidence, so this is the intended state and the shipped gate enforces it — but a reader of V2-07 alone would call it a defect. Flagging it so the campaign's summary states the exemption rather than leaving the two wordings to collide.

### N3 — Non-blocking: the README's suite-count claim is held by no shipped check

- **Where**: `README.md:347` — "its last line names how many suites ran and how many checks they made (`ALL SUITES PASSED (11 suites, N checks)`)".
- **Evidence**: the method suite's README checks (as the README itself describes at :379-385) cover the adapted-text claims, the guard description, the craft index and the test-bed count — not the suite count. Nothing in the shipped tree fails if the `11` becomes a wrong number; my own comparison (README number vs. the runner's number) fires on a mutated README, but that comparison lives only in this report.
- **Why it matters**: the number is a documentation fact that drifts when a suite is added or removed, and the drift is silent. (The check count is written as `N`, so it cannot drift.) Recorded so the campaign summary can name it; the Lead may decide to add a check.

### Out of scope

- The substantive content of the 24 recorded adaptations, the capability block, the client registration and the host-surface inventory: rounds B, C, D own them. This round checked only that the guard, the record and the documents agree with each other and with the code.
- The canonical repository's contents were not re-derived by hand; the guard reads them with `git show <pinned>:<path>` and that comparison is the oracle here.

---

## 5. Not covered

- `README.md` beyond line 391 — in particular the rest of the guard section (:387 onward) was read only to :391; whether it documents `--canonical` / `SWARM_POLICY_CANONICAL` was **not** checked.
- `docs/host-adaptation.md` was read through targeted extraction (lines matching mode / exit code / Refresh / canonical / skipped) plus the byte-identity of its table with the guard's regenerated table — not line by line (~400 lines).
- The guard's internal comparison logic was read at :1-130 and at the mode/write sites; the 24 sections' hash comparisons were not re-derived by hand (the guard is the oracle; V2-09 re-derives the material claims).
- The reference tree's own working state was not exercised: the suite was run on a byte-identical copy of the **installed** tree, not on `D:\project\dsh-plugins\dsh-swarm-workflow`.
- The 4 `docs/validation/` files that carry U+FFFD were not inspected for whether each occurrence is genuinely a quoted historical defect (the bundle's rule says the whole directory is exempt; I verified the rule and the file list, not each occurrence).
- Whether the CRLF/Refresh difference is intentional: no decision about line endings is recorded in the record, the `.md` or the README — I report the fact, the decision is the Lead's.
- The install path, the profile manifest, the lockfile and the rollback: round H.

---

## 6. Requirement and task

- Requirement: **task-67 / V2-07** — "The divergence guard and the documents still agree with the code — the record is clean against the canonical repository, the self-check is clean, a refresh is idempotent, the shipped README's claims about the suite hold, and no file carries mojibake." (durable copy: `.agents/requirements/campaign-2.md:100-110`).
- Board task: **task-67** (claimed, revision 2).

### Trees left as found (AC-3, AC-4)

| Tree | Before | After |
|---|---|---|
| installed tree (168 files) | digest `41444B68B0057B35B0202E39E22233647A444439E241C60D35A1F5DF84CCC8ED`; `docs/host-adaptation.json` `82D4BCBB…`; `docs/host-adaptation.md` `83A3F55…` | digest `41444B68B0057B35B0202E39E22233647A444439E241C60D35A1F5DF84CCC8ED`; `82D4BCBB…`; `83A3F55…` — unchanged |
| canonical `D:\project\lazible-jcode` | HEAD `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`, `git status --porcelain` = 0 lines | HEAD `f301fe05…`, 0 lines — unchanged |
| reference tree | HEAD `98b187a0f3012a2e5bad1558ef3698e00c91f822`, status `?? .agents/` | HEAD `98b187a…`, status `?? .agents/` — unchanged |
| scratch `%TEMP%\dsh-c2-round-g` | — | deleted (`scratch_removed=True`) |

No file in the installed tree, the reference tree or the canonical repository was written by this round; the only file written is this report.
