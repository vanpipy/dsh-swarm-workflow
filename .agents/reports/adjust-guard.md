# Adjust the policy drift guard so it fails loudly and truthfully

**Requirement:** `task-28` (Lead's brief, board task-28, Round 5 of the consistency campaign).
**Lane:** `sync-checker` (Developer). **Date:** 2026-11-26.
**Files I own:** `tools/check-policy-sync.ps1`, `tools/check-policy.mjs`.
**Durable requirement copies read:** `.agents/requirements/verification-campaign.md` (V-03, V-05), `.agents/requirements/swarm-plugin-consistency-fixes.md` (F-16, F-19, F-20).
**Campaign evidence read:** `.agents/reports/round-2-environment.md` (via the brief), `.agents/reports/round-3-fault-injection.md` (read in full), `.agents/reports/round-4-guard-failures.md` (read in full).

**The live bundle was never modified in this task.** Everything was done in
`$env:TEMP\dsh-campaign-fix-guard\`. The canonical repository was read-only
(`git status --porcelain` empty before and after).

---

## 0. Summary

| file | change | lines (final file) |
|---|---|---|
| `tools/check-policy-sync.ps1` | 997 -> 1107 lines, 46,063 -> 51,913 B | see §1 |
| `tools/check-policy.mjs` | 46 -> 94 lines, 1,933 -> 3,787 B | see §1 |

Both files are LF-terminated, BOM-less and pure ASCII (Windows PowerShell 5.1
decodes a BOM-less UTF-8 `.ps1` as ANSI, so every new string is ASCII-only).

The final versions are in `$env:TEMP\dsh-campaign-fix-guard\out\tools\`, and the
diff against the live bundle is `$env:TEMP\dsh-campaign-fix-guard\changes.diff`
(`git diff --no-index` per file, 15 hunks, 16,818 B).

---

## 1. R1 .. R4: what changed

### R1 - the canonical's working tree is its own state (no more silent pass)

**What changed.** A new block runs after the canonical block and asks git about
the canonical's **working tree**, separately from its HEAD:

* `tools/check-policy-sync.ps1:648-696` - the new block `== canonical working tree ==`.
* `tools/check-policy-sync.ps1:655-664` - `git -C <canonical> status --porcelain`
  (tracked modifications, staged changes, deletions, renames) and
  `git -C <canonical> diff --name-only <pinned>` (the working tree against the
  pinned revision).
* `tools/check-policy-sync.ps1:686` - the failing line:
  `Check 'the canonical working tree' $false "the canonical has moved away from the pinned revision ${pinnedCommit}: ..."`
* `tools/check-policy-sync.ps1:691-693` - the clean case prints
  `working tree: matches the pinned revision <sha> (...)` and **adds no comparison**,
  so the passing count does not move.
* `tools/check-policy-sync.ps1:1092` - the summary carries `| working tree: clean|moved`.

**Why a distinct FAIL and not a SKIP/GAP.** A4 requires the run to *not* exit 0
when the canonical's working tree has moved, and F-20 asks for "a distinct
failing state". The state is distinct from the HEAD state: the HEAD check still
prints `PASS  the canonical revision` while the working-tree check fails, so the
two never read alike.

**Why git's own comparison and not a byte comparison.** I first compared the
working-tree file with the pinned blob byte for byte. That is wrong on Windows:
a fresh `git clone` checks the tree out with CRLF while the blobs are LF, so
every compared file looked "moved" (the false alarm is quoted in §6).
`git diff --name-only <pin>` compares through git's filters, so a CRLF checkout
is not a difference and a real edit is. The live canonical is byte-identical to
its blobs, so the two agree there.

**Untracked files** are reported but do not fail the run
(`tools/check-policy-sync.ps1:655`, `:685`): they are not part of the pinned
revision and the guard does not compare them.

### R2 - the summary never reads clean on a run that failed or could not compare

**What changed.**

* `tools/check-policy-sync.ps1:1081-1093` - the headline now carries the whole
  split: `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped`
  plus ` (N blocking: a required comparison was not made)` when a comparison was
  blocked. The Self headline reads `SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (...)`.
* `tools/check-policy-sync.ps1:1094-1097` - a final verdict line that cannot be
  mistaken for a pass: `RESULT: NOT CLEAN - <f> failed, <g> not comparable, <s> skipped (<b> blocking)`
  (exit 1) or `RESULT: CLEAN - ...` (exit 0).
* `tools/check-policy-sync.ps1:717-718` - a bundle file that cannot be read is
  now a **failure**, not a gap: `Check $p.Label $false "the bundle file could not be read: ..."`,
  and the sections of that file are recorded as a blocked comparison
  (`Block $p.Label "the sections of this file were not compared (the file could not be read)"`).
* `tools/check-policy-sync.ps1:709-711` - the same for a bundle file that is not
  there at all.
* `tools/check-policy-sync.ps1:1015` - the same for a bundle craft file that
  cannot be read (the canonical side stays a gap, which is a different thing).

**Evidence.** A5 in §2: the unreadable file is `FAIL`, the summary reads
`1 drifted, 0 not comparable, 1 skipped (1 blocking)` and `RESULT: NOT CLEAN`.
Before this change the same state read `passed: 26   failed: 0   not comparable: 1`
(round-3, case 11c) - a reader who scanned the summary saw "failed: 0".

### R3 - an absent canonical is `skipped`, never `passed`, and the run is not clean

**What changed.** A new outcome kind, **BLOCK**: a comparison that was needed
and could not be made.

* `tools/check-policy-sync.ps1:156` - `function Block([string]$name, [string]$reason) { $script:skip++; $script:blocked++; "  BLOCK $name  $reason" }`.
* `tools/check-policy-sync.ps1:95` - the counter `$script:blocked = 0`.
* `tools/check-policy-sync.ps1:618` - the canonical is not there:
  `Block 'the canonical half of the check' "the canonical repository is not there: <path> (nothing was compared with the canonical)"`.
* `tools/check-policy-sync.ps1:622` - the canonical is not a git repository:
  `Block 'the canonical half of the check' "<path> is not a git repository (git rev-parse HEAD failed; is git on PATH?) (nothing was compared with the canonical)"`.
* `tools/check-policy-sync.ps1:636` - the record carries no `canonicalCommit`:
  `Block 'the canonical half of the check' 'the record carries no canonicalCommit, so there is no revision to compare against'`.
* `tools/check-policy-sync.ps1:1000` - the nine craft comparisons need a
  canonical revision: `Block $p.Skill "no canonical revision to compare against (...)"`.
* `tools/check-policy-sync.ps1:1098` - the exit rule now includes blocks:
  `if ($script:fail -gt 0 -or $script:gap -gt 0 -or $script:blocked -gt 0) { ... exit 1 }`.

**Counted under `skipped`, never under `passed`** (`Block` increments `skip` and
`blocked`, never `pass`), and the blocked count is printed in the headline.

**Self mode is unchanged**: it still skips the canonical half and the craft
files by design and still exits 0 (`tools/check-policy-sync.ps1:616-617`, `:1043-1044`).

### R4 - the exit codes match reality, and the wrapper refuses what it does not know

**What changed.**

* `tools/check-policy-sync.ps1:70-72` - the documented exit codes now describe
  what the script does:
  `#   0  every comparison clean: nothing failed and nothing was left uncompared` /
  `#   1  at least one drift, failure, gap, or a comparison that could not be made` /
  `#   2  the guard could not run: the bundle tree is not there`.
* `tools/check-policy-sync.ps1:105-109` - the exit-2 case is implemented: when
  the bundle tree is not there the guard prints
  `RESULT: NOT CLEAN - the guard could not run: the bundle tree is not there: <path>` and exits 2.
* `tools/check-policy.mjs:22-26` - the wrapper documents the same three codes.
* `tools/check-policy.mjs:43-47` - `refuse(message)` prints
  `the policy guard: <message>` plus the usage on **stderr** and exits 2.
* `tools/check-policy.mjs:49-71` - the argument loop accepts `--self`,
  `--canonical <repo>`, `--canonical=<repo>`, `--help`/`-h`; **anything else is
  refused** (`refuse(\`unknown argument '${arg}'\`)`), a `--canonical` without a
  value is refused, and `--self` together with `--canonical` is refused as
  contradictory.
* `tools/check-policy.mjs:77` - the canonical is passed to the guard as
  `-Canonical <repo>`; the guard's resolution order is unchanged
  (`-Canonical` wins, no fallback), so a wrong path can never quietly compare
  against a different canonical - it is a blocked comparison and a non-zero exit.

---

## 2. A1 .. A7: the evidence

All runs: Node v24.21.0 from
`C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin`
(prepended to `$env:Path`), Windows PowerShell 5.1 as the shell, working
directory `$env:TEMP\dsh-campaign-fix-guard\bundle` (a copy of the live bundle).

### A1 - the clean run still exits 0 with the same shape

```
> node tools\check-policy.mjs
POLICY DRIFT CHECK: mode Check | bundle C:\Users\leroy\AppData\Local\Temp\dsh-campaign-fix-guard\bundle | canonical D:\project\lazible-jcode | record C:\Users\leroy\AppData\Local\Temp\dsh-campaign-fix-guard\bundle\docs\host-adaptation.json
  PASS  the canonical revision
   working tree: matches the pinned revision f301fe05eecf69b41913efe00b6f3a33b1c2af1b (git status --porcelain names no tracked change and git diff --name-only against the pin names no file)
...
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b | working tree: clean
  policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical
  passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
exit=0
```

The required shape `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted` is
unchanged; the additions are the honest counts, the pin/HEAD clause (which was
already there) and `| working tree: clean`.

### A2 - the self-check still exits 0

```
> node tools\check-policy.mjs --self
POLICY DRIFT CHECK: mode Self | bundle C:\Users\leroy\AppData\Local\Temp\dsh-campaign-fix-guard\bundle | canonical (none needed in this mode) | record C:\Users\leroy\AppData\Local\Temp\dsh-campaign-fix-guard\bundle\docs\host-adaptation.json
  SKIP  the canonical half of the check  Self mode compares the record against the bundle's own text; no canonical repository is used
  SKIP  the craft files  the canonical craft skills live in the canonical repository; Self mode does not use one
SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
  policy sections: 24 adapted (each recorded with a reason), 0 in sync with the canonical
  passed: 27   failed: 0   not comparable: 0   skipped: 2
RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are skipped by design
exit=0
```

`passed: 27   failed: 0   not comparable: 0   skipped: 2` and `canonical: SKIPPED`
are exactly as the criterion asks.

### A3 - the canonical is not there

```
> node tools\check-policy.mjs --canonical C:\Users\leroy\AppData\Local\Temp\nope-does-not-exist
  BLOCK the canonical half of the check  the canonical repository is not there: C:\Users\leroy\AppData\Local\Temp\nope-does-not-exist (nothing was compared with the canonical)
  BLOCK swarm-craft-shared  no canonical revision to compare against (the canonical repository is missing, is not a git repository, or the record carries no canonicalCommit)
  BLOCK swarm-craft-developer  no canonical revision to compare against (...)
  BLOCK swarm-craft-tester  no canonical revision to compare against (...)
  BLOCK swarm-craft-reviewer  no canonical revision to compare against (...)
  BLOCK swarm-craft-python  no canonical revision to compare against (...)
  BLOCK swarm-craft-java  no canonical revision to compare against (...)
  BLOCK swarm-craft-go  no canonical revision to compare against (...)
  BLOCK swarm-craft-typescript  no canonical revision to compare against (...)
  BLOCK swarm-craft-rust  no canonical revision to compare against (...)
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 10 skipped (10 blocking: a required comparison was not made)
  passed: 27   failed: 0   not comparable: 0   skipped: 10
RESULT: NOT CLEAN - 0 failed, 0 not comparable, 10 skipped (10 blocking)
exit=1
```

The canonical comparison is counted under `skipped` (10 = 1 canonical half + 9
craft pairs) and never under `passed`; the 27 passes are the bundle-side
comparisons that could be made; the run exits 1; the summary names the
non-comparison three times (headline, counters, verdict).

### A4 - a copy of the canonical with one tracked modification

```
> Add-Content <scratch>\canonical-copy\config\prompt-overlay.md "<!-- one tracked modification, added by the task-28 lane to prove the working-tree state is its own -->"
> node tools\check-policy.mjs --canonical <scratch>\canonical-copy
  PASS  the canonical revision
== canonical working tree ==
  FAIL  the canonical working tree  the canonical has moved away from the pinned revision f301fe05eecf69b41913efe00b6f3a33b1c2af1b: differs from the pinned revision: config/prompt-overlay.md; working tree: M config/prompt-overlay.md (the comparison itself was made at the pinned revision)
DRIFT CHECK: 3 policy files, 9 craft files, 1 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b | working tree: moved
  passed: 37   failed: 1   not comparable: 0   skipped: 0
RESULT: NOT CLEAN - 1 failed, 0 not comparable, 0 skipped (0 blocking)
exit=1
```

`git status --porcelain` in the copy printed ` M config/prompt-overlay.md`.
The HEAD state still reads `PASS  the canonical revision` and the working-tree
state reads `FAIL  the canonical working tree` - two different lines, two
different states. The exit is 1, not 0.

### A5 - a bundle file that cannot be read

```
> <append the invalid bytes 0A C3 28 A9 to the copy's prompt-overlay.md>
> node tools\check-policy.mjs --canonical <scratch>\canonical-copy
  FAIL  prompt-overlay.md  the bundle file could not be read: Exception calling "GetString" with "1" argument(s): "Unable to translate bytes [C3] at index 34217 from specified code page to Unicode."
  BLOCK prompt-overlay.md  the sections of this file were not compared (the file could not be read)
DRIFT CHECK: 3 policy files, 9 craft files, 1 drifted, 0 not comparable, 1 skipped (1 blocking: a required comparison was not made) | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b | working tree: clean
  passed: 26   failed: 1   not comparable: 0   skipped: 1
RESULT: NOT CLEAN - 1 failed, 0 not comparable, 1 skipped (1 blocking)
exit=1
```

It is a **failure** (`failed: 1`), not a gap (`not comparable: 0`), and the
summary does not read clean.

### A6 - an unknown argument, and the documented exit codes

```
> node tools\check-policy.mjs --bogus
the policy guard: unknown argument '--bogus'
usage: node tools/check-policy.mjs [--self] [--canonical <repo>]

  --self              the bundle-local self-check; it needs no canonical repository
  --canonical <repo>  compare against this canonical repository (the default is
                      $env:SWARM_POLICY_CANONICAL, else the record's canonicalRepo,
                      else the built-in default)
  --help              print this message
exit=2
```

The usage went to stderr and the guard never ran (no `POLICY DRIFT CHECK` line
appears in the output).

The documented exit code 2 now exists in the guard itself:

```
> powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools\check-policy-sync.ps1 -Bundle C:\Users\leroy\AppData\Local\Temp\no-such-bundle
POLICY DRIFT CHECK: mode Check | bundle C:\Users\leroy\AppData\Local\Temp\no-such-bundle | canonical (not resolved) | record (not resolved)
RESULT: NOT CLEAN - the guard could not run: the bundle tree is not there: C:\Users\leroy\AppData\Local\Temp\no-such-bundle
exit=2
```

So: 0 = clean, 1 = drift/failure/gap/blocked comparison, 2 = the guard could
not run (bundle tree missing) or could not be started (no shell; unknown
argument). The header, the wrapper and the behaviour now agree.

### A7 - no regression

* `passed: 37   failed: 0   not comparable: 0   skipped: 0` - the same 37
  comparisons as the live guard reports: 1 canonical revision + 11
  `prompt-overlay.md` (10 sections + the file) + 2 `swarm-prompt.md` + 14
  `swarm-engineering` (13 sections + the file) + 9 craft pairs.
* No comparison was removed or weakened: the clean working tree adds a printed
  line but **no** comparison, and every `Check`/`Gap`/`Skip` that existed
  before still exists; the only ones that changed kind are the ones R2 and R3
  name.
* No check that used to fail now passes. The campaign's own fault injections
  still fail: the stale-hash case (round-3 case 7), the surfaces case (case 8),
  the canonical-moved case (case 9, `FAIL  the canonical revision`), the craft
  body case (case 10) and the mojibake cases (11e, 11f) all still take their
  intended check.
* The record was refreshed by the Lead in the meantime, so the live tree is
  clean; before that refresh the same tree reported 16 drifts and my changes
  do not turn any of them green.

---

## 3. The final summary formats, verbatim

Check mode:

```
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b | working tree: clean
  policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical
  passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
```

Self mode:

```
SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
  policy sections: 24 adapted (each recorded with a reason), 0 in sync with the canonical
  passed: 27   failed: 0   not comparable: 0   skipped: 2
RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are skipped by design
```

Not clean (the shapes the campaign produced):

```
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 10 skipped (10 blocking: a required comparison was not made)
  passed: 27   failed: 0   not comparable: 0   skipped: 10
RESULT: NOT CLEAN - 0 failed, 0 not comparable, 10 skipped (10 blocking)
```

```
DRIFT CHECK: 3 policy files, 9 craft files, 1 drifted, 0 not comparable, 1 skipped (1 blocking: a required comparison was not made) | canonical @ f301fe05... , HEAD f301fe05... | working tree: clean
  passed: 26   failed: 1   not comparable: 0   skipped: 1
RESULT: NOT CLEAN - 1 failed, 0 not comparable, 1 skipped (1 blocking)
```

The first line of every run is unchanged in shape:

```
POLICY DRIFT CHECK: mode <Check|Self> | bundle <path> | canonical <path|(none needed in this mode)> | record <path>
```

---

## 4. What I deliberately did NOT change, and why

* **The record** (`docs/host-adaptation.json` / `.md`) is the Lead's. It is stale
  by design while the text lanes work, and the guard now *reports* the
  staleness instead of the Lead's record being quietly rewritten by the guard.
  The Refresh mode still derives `canonicalCommit` from HEAD and derives the
  `surfaces` column; it does not invent reasons.
* **`test/**` belongs to the parallel lane.** I did not touch the suite, and I
  did not run it (the Lead asked me not to while other lanes are in flight).
  `test/run.mjs` still runs `node tools/check-policy.mjs --self` as its seventh
  suite; with my changes that call still exits 0 (A2), so the suite's contract
  is unchanged.
* **`README.md` belongs to the README lane.** I did not touch it. Its guard
  section (README.md:371-385) says "the command exits 0 when nothing drifted and
  1 when something did"; the guard now also exits **2** when it could not run
  at all, and exits 1 when a required comparison could not be made. That one
  sentence is the Lead's to write.
* **The `GAP` outcome stays a gap** where the gap is about the *canonical* (a
  canonical frontmatter that cannot be parsed). Only the cases the campaign
  named change kind: an unreadable **bundle** file is a failure, and a missing
  canonical is a blocked comparison.
* **The craft comparison rules, the port transformation, the surfaces rule and
  the `canonicalHeading` mapping** are untouched. This task changes what the
  guard *reports about itself*, not what it compares.
* **Round-3's F-01 (encoding damage in `docs/host-adaptation.md` and
  `README.md` is invisible to every check)** is out of scope for task-28: it is
  about files the guard does not hash and about the test suite's coverage, and
  the record's markdown twin belongs to the Lead. I did not add a hash check
  for the record's markdown twin, because that would change what the guard
  compares and the Lead owns that file's contract. Flagged, not fixed.
* **The untracked-files case** is reported but does not fail the run (see R1).

---

## 5. Targets I did not cover

The frozen target list had ten entries. I read or used all of them except:

* `README.md` - I read **only** the guard section (README.md:362-391), which is
  what the brief allowed ("the guard section only"). I did not read the rest of
  the file.
* `.agents/requirements/swarm-plugin-consistency-fixes.md` - I read **F-16,
  F-19 and F-20** only (lines 110-138), as the brief allowed.
* `.agents/requirements/verification-campaign.md` - I read **V-03 and V-05**
  only (lines 34-50), as the brief allowed.
* `.agents/reports/round-2-environment.md` - I did **not** open the file; the
  brief quoted the state it found (the canonical absent, `passed: 27 failed: 0
  not comparable: 10 skipped: 0`) and A3 reproduces that state with the new
  counting. The other states of that round are in round-3 and round-4, which I
  did read.

The live bundle's `tools/` directory is still the task-19 version
(`check-policy-sync.ps1` 46,063 B, `check-policy.mjs` 1,933 B) - I did not copy
my files into the live tree; the Lead integrates `out/`.

---

## 6. Failures I hit, verbatim

**1. A PowerShell parse error, on the first run.** The colon after a variable
is a drive scope in PowerShell:

```
At C:\Users\leroy\AppData\Local\Temp\dsh-campaign-fix-guard\bundle\tools\check-policy-sync.ps1:685 char:102
+ ... onical has moved away from the pinned revision $pinnedCommit: $($move ...
+                                                    ~~~~~~~~~~~~~~
Variable reference is not valid. ':' was not followed by a valid variable name character. Consider using ${} to
delimit the name.
    + CategoryInfo          : ParserError: (:) [], ParentContainsErrorRecordException
    + FullyQualifiedErrorId : InvalidVariableReferenceWithDrive
```

Fixed by writing `${pinnedCommit}:` (line 686). The run died loudly (exit 1,
nothing on stdout) rather than silently.

**2. The byte comparison against the pinned blob was a false alarm.** My first
working-tree check compared the working-tree file with the pinned blob byte for
byte. In a fresh `git clone` on Windows the checkout is CRLF while the blobs
are LF, so every compared file looked moved:

```
  FAIL  the canonical working tree  the canonical has moved away from the pinned revision f301fe05eecf69b41913efe00b6f3a33b1c2af1b: config/prompt-overlay.md (the canonical's working-tree copy differs from the pinned blob); config/swarm-prompt.md (...); config/skills/swarm-engineering/SKILL.md (...); config/skills/swarm-craft-shared/SKILL.md (...); ... (all 12 compared paths)
```

That is why the check now uses git's own filtered comparison
(`git diff --name-only <pin>` + `git status --porcelain`) instead of raw bytes.
The live canonical is not affected by this (its compared files are
byte-identical to the blobs, and `git status` there is empty).

**3. A stale copy in my own scratch.** The first A5 run used a bundle copy made
before I added the "the sections of this file were not compared" line, so the
run did not show it. I re-copied the bundle and re-ran; the final A5 evidence in
§2 shows the line. (This is the same lesson as the round-3 anchor no-op: a
negative test that does not exercise the new code proves nothing.)

---

## 7. What the Lead may want to put in README.md

The README's guard section currently ends with "the command exits 0 when nothing
drifted and 1 when something did". The exact command, first line and exit
codes, for the README's own wording:

```
> node tools/check-policy.mjs          (or: npm run check:policy)
POLICY DRIFT CHECK: mode Check | bundle <bundle root> | canonical <the canonical repository> | record <bundle root>\docs\host-adaptation.json
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ <sha> (the revision the record was written against), HEAD <sha> | working tree: clean
  passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
```

* exit **0**: every comparison was made and every one agreed.
* exit **1**: something drifted, something failed, a comparison could not be
  made, or a required comparison was blocked (the summary says which, and the
  last line reads `RESULT: NOT CLEAN - ...`).
* exit **2**: the guard could not run at all (the bundle tree is not there) or
  could not be started (an unknown argument; no PowerShell on the machine).

`node tools/check-policy.mjs --self` is the bundle half only: it needs no
canonical, exits 0 when the bundle agrees with its own record, and prints
`SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (...)`.

An argument the wrapper does not know is refused with the usage on stderr and
exit 2, without running the guard.
