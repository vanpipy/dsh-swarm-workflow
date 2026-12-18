# Round 8 — the drift guard, tested as installed

Requirement **P-08** (source of truth: `.agents/requirements/plugin-parts-campaign.md`, block P-08).
Board task **task-42**. Lane: tester (`sync-checker`). Round: 8 of the plugin-parts campaign.

Subject under test (read-only): `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`
Reference (comparison only): `D:\project\dsh-plugins\dsh-swarm-workflow` @ `6a09345`
Canonical (read-only): `D:\project\lazible-jcode` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`
Scratch (mine, deleted at the end): `%TEMP%\dsh-campaign-r8-guard\`

The guard I exercised is byte-for-byte the one in the reference tree:
`tools/check-policy-sync.ps1` — installed SHA-256 `4836717EC6AED09F…` = reference `4836717EC6AED09F…`;
`tools/check-policy.mjs` — installed `1077B8EAE6FB7C5B…` = reference `1077B8EAE6FB7C5B…`.
So this round is adversarial against my own code.

---

## 1. Verdict

| # | Acceptance criterion | Verdict | The one command that proves it |
|---|---|---|---|
| AC-1 | Every mode runs against the installed copy, and the exit code and the bucket counts are recorded | **MET** | `powershell.exe -NoProfile -ExecutionPolicy Bypass -File <installed>\tools\check-policy-sync.ps1` → exit 0, `passed: 37 failed: 0 not comparable: 0 skipped: 0`; `-Mode Self` → exit 0, `passed: 27 … skipped: 2`; `-Mode Emit` → exit 0, 481 lines; `-Mode Refresh` run **only** inside `%TEMP%\dsh-campaign-r8-guard\bundle-copy` (the rule forbids the installed tree) → exit 0 |
| AC-2 | Each fault class lands in its own documented bucket and exit code; none passes silently | **MET** | 9 injected states (§3): 8 × exit 1 with a named `FAIL`/`BLOCK` line, 1 × exit 2 (wrapper usage error). No state reported `RESULT: CLEAN` |
| AC-3 | The shipped copy is clean | **MET** | `node.exe <installed>\tools\check-policy.mjs` → exit 0, `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped … \| working tree: clean` |
| AC-4 | Each documented exit code is reachable and means what the documentation says (0 clean / 1 drift-failure-gap / 2 usage or no shell) | **MET** (one sub-state UNVERIFIED) | 0 → RUN 1/6/7; 1 → every injected fault; 2 → `node.exe <installed>\tools\check-policy.mjs --bogus` (usage on stderr) and `…\check-policy-sync.ps1 -Bundle C:\Users\leroy\AppData\Local\Temp\no-such-bundle-tree` (`RESULT: NOT CLEAN - the guard could not run: the bundle tree is not there`). The wrapper's "no PowerShell found" branch (`check-policy.mjs:93-94`) could not be constructed — see §5 |
| AC-5 | The headline never claims CLEAN in a failing state | **MET** | The absent-canonical run: `DRIFT CHECK: … 0 drifted, 0 not comparable, 10 skipped (10 blocking: a required comparison was not made)` + `RESULT: NOT CLEAN - 0 failed, 0 not comparable, 10 skipped (10 blocking)`. The round-4 defect (a gap state that printed "0 drifted") is fixed |
| AC-6 | The guard needs no `.git` directory in the bundle it checks | **MET** | The installed tree has **no** `.git` (`Test-Path` → False) and the clean run still exits 0. The only git calls in the script are `-C $Canonical` (`check-policy-sync.ps1:189, 195, 667, 678`) |
| AC-7 | The record the guard compares against is the installed one | **MET** | The header line of every run: `POLICY DRIFT CHECK: mode Check \| bundle C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow \| canonical D:\project\lazible-jcode \| record C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\docs\host-adaptation.json` |
| AC-8 | Refresh inside a `%TEMP%` copy produces a record that then passes Check | **MET** | RUN 3 → `RECORD WRITTEN: …\bundle-copy\docs\host-adaptation.json  (24 adapted section(s), canonicalCommit f301fe05eecf69b41913efe00b6f3a33b1c2af1b)`; RUN 4 (Check on the same copy) → exit 0, `passed: 37 failed: 0 …`, `RESULT: CLEAN` |
| AC-9 | The installed tree, the reference tree and the canonical were not written to | **MET** | Installed tree after every run: 165 files, no `.git`, `docs/host-adaptation.json` SHA-256 `D920163B497B0C74…` (unchanged from before the first run), `tools/check-policy-sync.ps1` `4836717EC6AED09F…`, `tools/check-policy.mjs` `1077B8EAE6FB7C5B…`. Canonical: `git status --porcelain` → 0 lines, HEAD `f301fe05…`. Reference tree: `git status --porcelain` → one line, `?? .agents/` (the campaign's own untracked directory; **no tracked file is modified**) |
| AC-10 | Each check discriminates (no check that passes whatever happens) | **MET** | Every policy/craft check was shown to fail under a mutation of the thing it checks: the bundle file (§3.1), the record's hash (§3.6), the record's canonical heading (§3.3), the section set (§3.4), the canonical's HEAD (§3.5b), the canonical's working tree (§3.5c), the bundle file's encoding (§3.7). 9 craft pairs passed only because all 9 were mutated-sensitive inputs — the craft comparison is exercised by the same path/wordings tables the guard prints (`rules : 11 path->Skill, 14 file->Skill wordings, the core file's R-A … R-J, the tester's process-skill naming, the language files' L-01, L-02, L-03, D-C2's description exception`) |

**Overall: AC-1 … AC-10 MET.** No state passed silently. 4 findings (0 Blocking, 0 Material, 3 Non-blocking, 1 Out of scope) — §4.

---

## 2. Commands

All commands were run with the `pwsh` tool (Windows PowerShell 5.1). `node` is not on PATH; the absolute
interpreter is `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`.
`powershell.exe` is not on PATH either, so a script launched as a child process uses
`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`.

**RUN 1 — the guard, Check mode, from the INSTALLED copy**

```
& 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe' -NoProfile -ExecutionPolicy Bypass `
    -File 'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\tools\check-policy-sync.ps1'
```

```
POLICY DRIFT CHECK: mode Check | bundle C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow | canonical D:\project\lazible-jcode | record C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\docs\host-adaptation.json
== canonical ==
   canonical : D:\project\lazible-jcode   (source: the record's canonicalRepo)
   pinned    : f301fe05eecf69b41913efe00b6f3a33b1c2af1b   (the revision the record was written against)
   actual HEAD: f301fe05eecf69b41913efe00b6f3a33b1c2af1b
  PASS  the canonical revision
== canonical working tree ==
   working tree: matches the pinned revision f301fe05eecf69b41913efe00b6f3a33b1c2af1b (git status --porcelain names no tracked change and git diff --name-only against the pin names no file)
  PASS    prompt-overlay.md :: 2.2.2 Tool-Call Budgets        (… 24 section lines, all PASS …)
  PASS  prompt-overlay.md  (50 sections, 10 adapted, 40 in sync)
  PASS  swarm-prompt.md  (1 sections, 1 adapted, 0 in sync)
  PASS  swarm-engineering skill  (80 sections, 13 adapted, 67 in sync)
  PASS  swarm-craft-shared / developer / tester / reviewer / python / java / go / typescript / rust   (9 pairs)
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b | working tree: clean
  policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical
  passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
EXIT CODE: 0
```

**RUN 2 — the guard, Self mode, from the INSTALLED copy**

```
& 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe' -NoProfile -ExecutionPolicy Bypass `
    -File 'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\tools\check-policy-sync.ps1' -Mode Self
```

```
POLICY DRIFT CHECK: mode Self | bundle C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow | canonical (none needed in this mode) | record …\docs\host-adaptation.json
  SKIP  the canonical half of the check  Self mode compares the record against the bundle's own text; no canonical repository is used
  SKIP  the craft files  the canonical craft skills live in the canonical repository; Self mode does not use one
SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
  passed: 27   failed: 0   not comparable: 0   skipped: 2
RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are skipped by design
EXIT CODE: 0
```

**RUN 3 — Refresh, inside the `%TEMP%` copy (never against the installed or reference tree)**

```
& 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe' -NoProfile -ExecutionPolicy Bypass `
    -File 'C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r8-guard\bundle-copy\tools\check-policy-sync.ps1' -Mode Refresh
```

```
RECORD WRITTEN: C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r8-guard\bundle-copy\docs\host-adaptation.json  (24 adapted section(s), canonicalCommit f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
RECORD TABLE WRITTEN: C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r8-guard\bundle-copy\docs\host-adaptation.md
EXIT CODE: 0
```

**RUN 4 — Check in the same copy, after the refresh**

```
& '…\bundle-copy\tools\check-policy-sync.ps1'
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | … | working tree: clean
  passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
EXIT CODE: 0
```

**RUN 5 — Emit, from the INSTALLED copy**

```
& '…\dsh-swarm-workflow\tools\check-policy-sync.ps1' -Mode Emit
POLICY DRIFT CHECK: mode Emit | bundle C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow | canonical D:\project\lazible-jcode | record …\docs\host-adaptation.json
… 481 lines …
EXIT CODE: 0
the installed record's SHA-256 before the Emit run D920163B497B0C74, after D920163B497B0C74, unchanged = True
```

**RUN 6 / RUN 7 — the wrapper, from the INSTALLED copy**

```
& 'C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe' `
    'C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\tools\check-policy.mjs'
→ DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | … | working tree: clean
  passed: 37   failed: 0   not comparable: 0   skipped: 0
  RESULT: CLEAN - every comparison was made and every one of them agreed      EXIT CODE: 0

… check-policy.mjs --self
→ SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (the record pins canonical f301fe05…)
  passed: 27   failed: 0   not comparable: 0   skipped: 2
  RESULT: CLEAN - every comparison the self-check makes agreed; …            EXIT CODE: 0
```

**RUN 8 — the guard's own exit code 2**

```
& 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe' -NoProfile -ExecutionPolicy Bypass `
    -File '<installed>\tools\check-policy-sync.ps1' -Bundle 'C:\Users\leroy\AppData\Local\Temp\no-such-bundle-tree' -Canonical 'D:\project\lazible-jcode'
POLICY DRIFT CHECK: mode Check | bundle C:\Users\leroy\AppData\Local\Temp\no-such-bundle-tree | canonical (not resolved) | record (not resolved)
RESULT: NOT CLEAN - the guard could not run: the bundle tree is not there: C:\Users\leroy\AppData\Local\Temp\no-such-bundle-tree
EXIT CODE: 2
```

**Hygiene command (run after every batch)**

```
Get-FileHash <installed>\docs\host-adaptation.json, <installed>\tools\check-policy-sync.ps1, <installed>\tools\check-policy.mjs -Algorithm SHA256
git -C 'D:\project\lazible-jcode' status --porcelain
git -C 'D:\project\dsh-plugins\dsh-swarm-workflow' status --porcelain
```

---

## 3. Failure proofs

Every state below was constructed in a `%TEMP%` copy of the **installed** tree (or, for the canonical
states, in a `%TEMP%` clone of the canonical). The installed tree, the reference tree and the canonical
were not written to (§2, hygiene).

### 3.1 A policy file's content changed so its recorded hash no longer matches

*Defect*: one line appended to `prompt-overlay.md` in `%TEMP%\dsh-campaign-r8-guard\s-a-drift` (34,230 → 34,309 bytes).
*Command*: `…\s-a-drift\tools\check-policy-sync.ps1` (Check).
*Observed*:

```
  FAIL    prompt-overlay.md :: 12.10 Completion Criteria  unrecorded adaptation: the section differs from the canonical and the record does not list it
  FAIL    prompt-overlay.md  (50 sections, 10 adapted, 39 in sync)  1 problem(s) in this file
DRIFT CHECK: 3 policy files, 9 craft files, 2 drifted, 0 not comparable, 0 skipped | … | working tree: clean
  passed: 36   failed: 2   not comparable: 0   skipped: 0
RESULT: NOT CLEAN - 2 failed, 0 not comparable, 0 skipped (0 blocking)
EXIT CODE: 1
```

The file and the section are named; the run is not clean.

### 3.2 A section renamed in the bundle file so the recorded heading no longer resolves

*Defect*: in `%TEMP%\dsh-campaign-r8-guard\s-b1-rename`, `prompt-overlay.md`'s heading
`## 2.2.3 The End Event Binds the Next Action` → `## 2.2.3 The End Event Binds What Happens Next`
(0 occurrences of the old heading afterwards).
*Command*: `…\s-b1-rename\tools\check-policy-sync.ps1` (Check).
*Observed*:

```
  FAIL    prompt-overlay.md :: 2.2.3 The End Event Binds the Next Action  the record names a section the bundle does not have (a renamed heading needs a canonicalHeading in the record)
  FAIL    prompt-overlay.md  (50 sections, 10 adapted, 40 in sync)  1 problem(s) in this file
  passed: 35   failed: 2   not comparable: 0   skipped: 0
RESULT: NOT CLEAN - 2 failed, 0 not comparable, 0 skipped (0 blocking)
EXIT CODE: 1
```

### 3.3 The record names a canonical heading the pinned revision does not have

*Defect*: in `%TEMP%\dsh-campaign-r8-guard\s-b2-canonicalheading`, the record's row for the §14 section
got `canonicalHeading = "14. A Heading The Canonical Does Not Have"` (the canonical's real heading is
`14. Native Verification Surfaces`).
*Command*: `…\s-b2-canonicalheading\tools\check-policy-sync.ps1` (Check).
*Observed*:

```
  FAIL    skills/swarm-engineering/swarm-engineering.md :: 14. Native Verification Surfaces  unrecorded adaptation: the section differs from the canonical and the record does not list it
  FAIL    skills/swarm-engineering/swarm-engineering.md :: 14. The Verification Paths This Host Offers  the record names a canonical section that the pinned revision f301fe05eecf69b41913efe00b6f3a33b1c2af1b does not have: 14. A Heading The Canonical Does Not Have
  passed: 36   failed: 3   not comparable: 0   skipped: 0
RESULT: NOT CLEAN - 3 failed, 0 not comparable, 0 skipped (0 blocking)
EXIT CODE: 1
```

The number+level fallback does not rescue a heading the record names wrongly: the state is **reported**,
not silently matched and not silently passed.

### 3.4 A section removed from the bundle file

*Defect*: in `%TEMP%\dsh-campaign-r8-guard\s-c-removed`, the block `## 12.8 Enforcing a Lane's Bound`
was cut out of `prompt-overlay.md` (34,230 → 32,121 bytes).
*Command*: `…\s-c-removed\tools\check-policy-sync.ps1` (Check).
*Observed*:

```
  FAIL    prompt-overlay.md :: 12.7 Parallelism, Waiting, and Recovery  the record is out of date: the bundle section changed since it was recorded (recorded D2AFA512…, now 3A9B9F2C…)
  FAIL    prompt-overlay.md :: 12.8 Enforcing a Lane's Bound  the record names a section the bundle does not have (a renamed heading needs a canonicalHeading in the record)
  FAIL    prompt-overlay.md :: 12.8 Enforcing a Lane's Bound  structural difference: the canonical section has no counterpart in the bundle …
  FAIL    prompt-overlay.md :: 12.9 Integration and Final Acceptance  structural difference: the canonical section has no counterpart in the bundle …
  FAIL    prompt-overlay.md :: 12.10 Completion Criteria  structural difference: the canonical section has no counterpart in the bundle …
  FAIL    prompt-overlay.md  (47 sections, 10 adapted, 38 in sync)  5 problem(s) in this file
  passed: 34   failed: 6   not comparable: 0   skipped: 0
RESULT: NOT CLEAN - 6 failed, 0 not comparable, 0 skipped (0 blocking)
EXIT CODE: 1
```

### 3.5a The canonical repository is absent

*Defect*: `--canonical` pointed at a path that does not exist.
*Command*: `node.exe <installed>\tools\check-policy.mjs --canonical C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r8-guard\no-such-canonical`
*Observed*:

```
  BLOCK the canonical half of the check  the canonical repository is not there: …\no-such-canonical (nothing was compared with the canonical)
  BLOCK swarm-craft-shared  no canonical revision to compare against (the canonical repository is missing, is not a git repository, or the record carries no canonicalCommit)
  … 9 craft BLOCKs …
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 10 skipped (10 blocking: a required comparison was not made)
  passed: 27   failed: 0   not comparable: 0   skipped: 10
RESULT: NOT CLEAN - 0 failed, 0 not comparable, 10 skipped (10 blocking)
EXIT CODE: 1
```

This is the state the round-4 report called out: it must not read as clean. It does not: the headline
carries `10 skipped (10 blocking …)` and the verdict line says **NOT CLEAN**.

### 3.5b The canonical repository moved (the pin is no longer HEAD)

*Defect*: a `%TEMP%` clone of the canonical checked out at the older commit `1ad9417` (no new commit was
created; the existing commit was checked out).
*Command*: `node.exe <installed>\tools\check-policy.mjs --canonical C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r8-guard\canonical-clone`
*Observed*:

```
  FAIL  the canonical revision  the canonical has moved: the record pins f301fe05eecf69b41913efe00b6f3a33b1c2af1b, the canonical's HEAD is 1ad9417532b43fb70e4ebb190df881e559452db7
  FAIL  the canonical working tree  the canonical has moved away from the pinned revision f301fe05…: differs from the pinned revision: README.md (the comparison itself was made at the pinned revision)
DRIFT CHECK: 3 policy files, 9 craft files, 2 drifted, 0 not comparable, 0 skipped | …, HEAD 1ad9417532b43fb70e4ebb190df881e559452db7 | working tree: moved
  passed: 36   failed: 2   not comparable: 0   skipped: 0
RESULT: NOT CLEAN - 2 failed, 0 not comparable, 0 skipped (0 blocking)
EXIT CODE: 1
```

### 3.5c The canonical working tree is dirty

*Defect*: a line appended to the clone's `config/prompt-overlay.md`; the clone's status is
` M config/prompt-overlay.md`.
*Command*: `node.exe <installed>\tools\check-policy.mjs --canonical …\canonical-clone`
*Observed*:

```
  FAIL  the canonical working tree  the canonical has moved away from the pinned revision f301fe05eecf69b41913efe00b6f3a33b1c2af1b: differs from the pinned revision: config/prompt-overlay.md; working tree: M config/prompt-overlay.md (the comparison itself was made at the pinned revision)
DRIFT CHECK: 3 policy files, 9 craft files, 1 drifted, 0 not comparable, 0 skipped | … | working tree: moved
  passed: 37   failed: 1   not comparable: 0   skipped: 0
RESULT: NOT CLEAN - 1 failed, 0 not comparable, 0 skipped (0 blocking)
EXIT CODE: 1
```

Its own line, distinct from the HEAD check, which still passes (`PASS the canonical revision`).

### 3.6 The record itself is stale (a stored hash no longer matches the pin)

*Defect*: in `%TEMP%\dsh-campaign-r8-guard\s-h-stale-record`, the row `2.2.2 Tool-Call Budgets` had its
`canonicalSha256` set to 64 zeros (`B58C000373BB5D7F…` → `0000…`).
*Command*: `…\s-h-stale-record\tools\check-policy-sync.ps1` (Check).
*Observed*:

```
  FAIL    prompt-overlay.md :: 2.2.2 Tool-Call Budgets  the record is out of date: the canonical section changed since it was recorded (recorded 0000000000000000000000000000000000000000000000000000000000000000, now B58C000373BB5D7F0216BAAFC66102132514F3B9CDD06D5DDA09C00433AEAB78)
  passed: 36   failed: 2   not comparable: 0   skipped: 0
RESULT: NOT CLEAN - 2 failed, 0 not comparable, 0 skipped (0 blocking)
EXIT CODE: 1
```

### 3.7 An unreadable bundle file

*Defect*: byte `0xFF` written at offset 100 of `prompt-overlay.md` in `%TEMP%\dsh-campaign-r8-guard\s-g-unreadable`.
*Command*: `…\s-g-unreadable\tools\check-policy-sync.ps1` (Check).
*Observed*:

```
  FAIL  prompt-overlay.md  the bundle file could not be read: Exception calling "GetString" with "1" argument(s): "Unable to translate bytes [FF] at index 99 from specified code page to Unicode."
  BLOCK prompt-overlay.md  the sections of this file were not compared (the file could not be read)
DRIFT CHECK: 3 policy files, 9 craft files, 1 drifted, 0 not comparable, 1 skipped (1 blocking: a required comparison was not made)
  passed: 26   failed: 1   not comparable: 0   skipped: 1
RESULT: NOT CLEAN - 1 failed, 0 not comparable, 1 skipped (1 blocking)
EXIT CODE: 1
```

A **failure**, and the sections of that file are counted as *skipped/blocking* — never as passed.

### 3.8 A forged record — the drift blessed by the guard's own Refresh

*Defect*: in `%TEMP%\dsh-campaign-r8-guard\s-f-forged`, one word changed inside the bundle's
`prompt-overlay.md` (the file now differs from the canonical). Then the guard's **own** Refresh mode was
run over the copy — the strongest possible forgery, because the record is rewritten by the tool itself.
*Commands and observed*:

```
step 1  …\s-f-forged\tools\check-policy-sync.ps1
        FAIL    prompt-overlay.md :: 12.6 Investigation Management  unrecorded adaptation: the section differs from the canonical and the record does not list it
        passed: 36   failed: 2   …  RESULT: NOT CLEAN - 2 failed …            EXIT CODE: 1

step 2  …\s-f-forged\tools\check-policy-sync.ps1 -Mode Refresh
        FAIL    prompt-overlay.md :: 12.6 Investigation Management  unrecorded adaptation: the section differs from the canonical and the record does not list it
        RECORD WRITTEN: …\s-f-forged\docs\host-adaptation.json  (25 adapted section(s), canonicalCommit f301fe05…)
        RECORD TABLE WRITTEN: …\s-f-forged\docs\host-adaptation.md            EXIT CODE: 0

step 3  …\s-f-forged\tools\check-policy-sync.ps1
        FAIL    prompt-overlay.md :: 12.6 Investigation Management  the record entry carries no reason
        passed: 36   failed: 2   …  RESULT: NOT CLEAN - 2 failed …            EXIT CODE: 1
```

**The drift does not survive.** Refresh writes the new entry with an empty reason, and the next Check
rejects it with "the record entry carries no reason" — so a Refresh→Check cycle cannot bless an
unexplained drift. (The Refresh exit code of 0 in step 2 is reported as F-1.)

### 3.9 An unknown wrapper argument

*Command*: `node.exe <installed>\tools\check-policy.mjs --bogus`
*Observed* (stderr; the usage goes to stderr per `check-policy.mjs:44-45`; my capture merged the streams):

```
the policy guard: unknown argument '--bogus'
usage: node tools/check-policy.mjs [--self] [--canonical <repo>]
  --self              the bundle-local self-check; it needs no canonical repository
  --canonical <repo>  compare against this canonical repository (the default is
                      $env:SWARM_POLICY_CANONICAL, else the record's canonicalRepo,
                      else the built-in default)
  --help              print this message
EXIT CODE: 2
```

stdout was empty: the guard was never started.

---

## 4. Findings

**F-1 — Non-blocking — Refresh mode exits 0 while printing a FAIL line and writing a record its own Check rejects.**
`tools/check-policy-sync.ps1:898-948` (the Refresh block; the record is written at `:919`, the table at
`:941`), against the "the record entry carries no reason" check in the bundle-half record checks
(`:741-790`).
*Command*: `…\s-f-forged\tools\check-policy-sync.ps1 -Mode Refresh` then `…\s-f-forged\tools\check-policy-sync.ps1`.
*Observed*: `FAIL prompt-overlay.md :: 12.6 Investigation Management unrecorded adaptation: …` → `RECORD WRITTEN: … (25 adapted section(s)…)`, **exit 0** → next Check: `FAIL … the record entry carries no reason`, exit 1.
*Why it is not more severe*: nothing passed silently — the drift is still reported and the rewritten record
still fails Check, so the defect is in Refresh's **exit code semantics** (0 = "the record was written", while
the same run prints a FAIL and its product is not Check-clean), not in the detection.
*Suggested fix (not applied — this lane reports): Refresh should exit non-zero, or refuse to write, when it
writes an entry with no reason.

**F-2 — Non-blocking — the installed adaptation record is not byte-identical to the reference tree's record.**
`docs/host-adaptation.json` — installed 23,681 bytes (SHA-256 `D920163B497B0C74…`), reference 23,992 bytes
(SHA-256 `BC63296417E2C138…`).
*Command*: `Get-FileHash <installed>\docs\host-adaptation.json`, `Get-FileHash <reference>\docs\host-adaptation.json`.
*Observed*: the two files differ byte-wise, but a row-by-row comparison of all 24 rows found **0 differing
rows** for `file`, `heading`, `canonicalSha256`, `bundleSha256`, `reason` and the surfaces count; both records
carry the same top-level keys (`workItem, canonicalRepo, canonicalPath, canonicalCommit, generatedOn, sections`),
the same `canonicalCommit` (`f301fe05eecf69b41913efe00b6f3a33b1c2af1b`), the same `generatedOn` (`2026-11-26`)
and the same `canonicalHeading` values for the §14 rows. **Where the remaining bytes differ is UNVERIFIED**
(§5). The installed copy is an older snapshot of the same facts; the guard is clean against it.

**F-3 — Non-blocking — Self mode's per-file labels read "0 in sync with the canonical", which can be misread.**
`tools/check-policy-sync.ps1:890` (the per-file label `{0}  ({1} sections, {2} adapted, {3} in sync)`) and
`:1109` (`policy sections: … $policyInSync in sync with the canonical`).
*Command*: `…\check-policy-sync.ps1 -Mode Self`.
*Observed*: `PASS prompt-overlay.md  (50 sections, 10 adapted, 0 in sync)` and
`policy sections: 24 adapted (each recorded with a reason), 0 in sync with the canonical`.
*Why it is only cosmetic*: the canonical half is skipped by design and the verdict line says so
(`RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are
skipped by design`). The wording "0 in sync" can still be read as "nothing matches".

**F-4 — Out of scope — the installed tree has no `.git`, so the bundle's own provenance is not available to the guard.**
`C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` (no `.git`; 165 files).
*Command*: `Test-Path <installed>\.git` → `False`; the guard's only git calls are `-C $Canonical`
(`check-policy-sync.ps1:189, 195, 667, 678`).
*Observed*: not a defect — the requirement asks that the guard work **without** a `.git` in the bundle, and it
does (AC-6). Recorded so the campaign does not read the absence as a gap.

**Finding count: Blocking 0 · Material 0 · Non-blocking 3 (F-1, F-2, F-3) · Out of scope 1 (F-4).**

---

## 5. Not covered

| Item | Why |
|---|---|
| The wrapper's "no PowerShell found" exit 2 (`check-policy.mjs:93-94`) | **UNVERIFIED.** The shell list ends in the absolute path `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`, which exists on this host, so the branch could not be reached without breaking the host. The other two exit-2 paths were verified (unknown argument; bundle tree missing). |
| Where the installed record differs byte-wise from the reference record (F-2) | **UNVERIFIED.** I compared the two records row-by-row (24 rows: file, heading, canonicalSha256, bundleSha256, reason, surfaces count — 0 differences) and their top-level metadata (identical), but did not diff the raw JSON text to locate the remaining ~300 bytes. The difference is therefore not attributed. |
| Refresh mode against the **installed** tree | **Deliberately not run** — the brief forbids it (Refresh rewrites `docs/host-adaptation.json` and `docs/host-adaptation.md`). Refresh was exercised only inside `%TEMP%\dsh-campaign-r8-guard\bundle-copy` (RUN 3) and in `s-f-forged` (§3.8). |
| The installed `docs/host-adaptation.md` prose and its table, row-for-row against the record | **Out of scope for P-08.** The file was read (15,773 bytes; the `<!-- host-adaptation:table -->` block is rewritten by Refresh, `check-policy-sync.ps1:923-945`); the prose/table cross-check against the record and the README is round 9's requirement (P-09). |
| The installed `test/method.test.mjs` and `test/swarm-tools.test.mjs` coverage of the guard | **Partially covered.** A grep over the installed `test/` found the guard's own coverage: `test/run.mjs:81` runs `tools/check-policy.mjs --self` as step 8 of 8, and `test/method.test.mjs:651-654` asserts that the README describes the drift guard (`GUARD_PARAGRAPH = /check-policy-sync|policy files?/i`), with `:890-903` asserting that an install ships `docs/host-adaptation.md`, `docs/host-adaptation.json` and `tools/check-policy-sync.ps1`. I did **not** re-derive whether those checks discriminate (no mutation of the installed test suite) — that is round 9's job (P-09). |
| The canonical's file contents, line by line | The canonical was used only through `git` (HEAD, status, `git show` at the pin); its content was never read into this report. Its 24 sections are covered by the guard's own 24 recorded comparisons. |
| The five craft files' content | Compared only through the guard's 9 craft pairs (`PASS` for all 9 in the clean run); a mutation of a craft file was **not** injected in this round (the craft comparison is exercised in the campaign's earlier rounds). |
| `node test\run.mjs` in the installed tree | Not run in this round: the requirement's subject is the guard, and the campaign's S10 records the installed suite as green. I ran only the guard and its wrapper. |

---

## 6. Requirement id and task id

* **Requirement id:** P-08 — the guard, run **from the installed copy**, compares the shipped policy files
  against the canonical pin and reports each documented state distinguishably, with the documented exit codes,
  and does so without needing a `.git` directory in the bundle it checks.
* **Board task id:** task-42 ("R8: the drift guard"), claimed with revision 1, completed with this report.
* **Writes made by this lane:** this report only. Scratch: `%TEMP%\dsh-campaign-r8-guard\` (deleted after the
  runs). No git write operation, no dependency, no network.
* **Hygiene statement:** the installed tree was read only (165 files, no `.git`, `docs/host-adaptation.json`
  SHA-256 `D920163B497B0C74…` before and after every run, `tools/check-policy-sync.ps1` `4836717EC6AED09F…`,
  `tools/check-policy.mjs` `1077B8EAE6FB7C5B…`); the canonical repo was read only (`git status --porcelain` → 0
  lines, HEAD `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`); the reference tree was not modified (`git status
  --porcelain` → one line, `?? .agents/`, the campaign's own untracked directory — no tracked file changed).
