# Closing the audit's NB-1: a check for the skill-catalog failure path

**Task:** task-34 — "Close the closing audit's NB-1: cover the skill-catalog failure path with a check that can fail"
**Requirement:** cited as `task-34` (board task, revision 2, claimed by `doc-lane`).
**Lane:** Developer (test) — the change is confined to `test/gating.test.mjs`.
**Disposition:** the check is shipped. No production seam was added to `index.js`.

## 1. What the finding was

The closing audit (.agents/reports/round-5-closing-audit.md, lines 213 and 229) found that
`index.js`'s `reportFailedSkillSync` path — the `catch` around `syncSkills()` — was covered by no
suite:

> `index.js`'s `reportFailedSkillSync` (the catch around `syncSkills()`) is not exercised by any
> suite (grep over `test/*.mjs` for `synchroniz` → 0 hits). The refusal path next to it *is* covered
> (scenario K, proven by S5). Removing the sync-level reporting would leave the suite green.

The sibling refusal path was covered by scenario K (`registerSkill`'s own catch,
`index.js:1506-1518`). The path this lane closes is the residual catch in the prompt section
effect, `index.js:1635-1639`:

```js
      try {
        syncSkills()
      } catch (error) {
        // A skill that cannot be re-registered must not break the prompt, and it
        // must not vanish either: the failure is reported.
        reportOnce('the skill catalog', error, reportFailedSkillSync)
      }
```

## 2. How the residual catch is reached

### 2.1 The reachability analysis

Every step inside `syncSkills` (`index.js:1541-1584`) swallows its own errors, so the only
unguarded call inside it that can throw is the disposer loop at `index.js:1563`:

```js
    for (const disposer of skillDisposers) disposer()
```

That line runs only on a **full** re-sync, and a full re-sync happens only when the stamp
changes — the stamp is built from `readText`'s cache entries, each of which is
`${info.mtimeMs}:${info.size}` (`index.js:269-288`). The first sync is the apply-time one
(`index.js:1586-1592`), where `skillDisposers` is still empty; every later render takes the
`if (stamp === skillStamp) { retryPendingSkills(); return }` branch.

So the failure that reaches the residual catch is: **a host whose skill registry accepts a skill
and then fails to release it, at the moment the bundle's files change.**

### 2.2 The trigger used by the check

The check does not change the bundle. It changes the **copy** it runs:

1. `test/gating.test.mjs` builds a sandbox copy of the bundle under `%TEMP%`
   (`mkdtempSync(join(tmpdir(), 'swarm-sync-failure-'))`) — `index.js` → `swarm-bundle.mjs`, plus
   `runtime-note.md`, `prompt-overlay.md`, `swarm-prompt.md` and the `skills/` tree. This is the
   recipe already used by `test/skill-stamp.test.mjs:98-114`: the copy of `index.js` resolves its
   markdown relative to itself, so it reads the sandbox's files.
2. The host's `skills.register` returns a **disposer that throws**
   (`new Error('this host cannot release a skill')`).
3. The first render registers the ten skills and collects their disposers.
4. `utimesSync` moves the sandbox's own `runtime-note.md` ten seconds into the future, so the
   bundle's stamp changes. The next render therefore takes the full re-sync path.
5. The disposer loop throws → the residual catch fires →
   `reportOnce('the skill catalog', error, reportFailedSkillSync)` prints
   `swarm: the skills could not be synchronized: this host cannot release a skill` → the prompt
   still composes.

The shipped files are never touched: the file that moves is the sandbox's own, and the sandbox is
removed in a `finally`.

### 2.3 No production seam was needed

Because the sandbox is built **at run time from the bundle's `index.js`**, the check exercises the
shipped reporting code without a seam. That also makes the discrimination proof work without
touching the live tree: replacing the report call in the bundle's `index.js` propagates into the
sandbox the check builds (see evidence item 2). `index.js` is unchanged by this lane.

## 3. The check

**Label prefix:** `L` — the scenario is `--- L: the catalog cannot be re-synchronized ---`, placed
inside `scenarios()`, so it runs in both arms (the host-runtime arm and the local-model arm).

**Checks (five per arm, ten in the suite):**

| Check | What it asserts |
| --- | --- |
| `L the prompt composes before the catalog is released` | the first render produced a prompt (the baseline: the sandbox's copy works) |
| `L the prompt still composes when the catalog cannot be released` | the prompt survives the failed release |
| `L the catalog failure is reported` | a captured `console.warn` line contains both `could not be synchronized` and the host's message (`this host cannot release a skill`) |
| `L a continuing catalog failure is reported once` | the number of such warnings is exactly `1` |
| `L the prompt keeps composing after the failed release` | a further render still produces a prompt |

## 4. The change

**One file changed: `test/gating.test.mjs`** (CRLF preserved: CR=601, LF=601).

### 4.1 Hunk 1 — the imports (`@@ -9,8 +9,10 @@`)

```diff
-import { readFileSync } from 'node:fs'
-import { fileURLToPath } from 'node:url'
+import { cpSync, mkdtempSync, readFileSync, rmSync, utimesSync } from 'node:fs'
+import { tmpdir } from 'node:os'
+import { join } from 'node:path'
+import { fileURLToPath, pathToFileURL } from 'node:url'
```

### 4.2 Hunk 2 — the new scenario (`@@ -308,6 +310,59 @@`)

```diff
+  // --- L: the catalog cannot be re-synchronized -------------------------------
+  // A host can accept a skill and then fail to release it. The bundle releases
+  // the skills it registered when their files change, and a host disposer that
+  // throws must not take the prompt down with it: the failure has to be
+  // reported, and the prompt has to keep composing.
+  //
+  // The bundle cannot be changed to make this happen, so the COPY is changed:
+  // the bundle runs from a sandbox, the file that moves is the sandbox's own,
+  // and the shipped files are never touched.
+  {
+    const sandbox = mkdtempSync(join(tmpdir(), 'swarm-sync-failure-'))
+    try {
+      const root = fileURLToPath(new URL('..', import.meta.url))
+      cpSync(join(root, 'index.js'), join(sandbox, 'swarm-bundle.mjs'))
+      cpSync(join(root, 'runtime-note.md'), join(sandbox, 'runtime-note.md'))
+      cpSync(join(root, 'prompt-overlay.md'), join(sandbox, 'prompt-overlay.md'))
+      cpSync(join(root, 'swarm-prompt.md'), join(sandbox, 'swarm-prompt.md'))
+      cpSync(join(root, 'skills'), join(sandbox, 'skills'), { recursive: true })
+      const copy = await import(pathToFileURL(join(sandbox, 'swarm-bundle.mjs')).href)
+      const sections = []
+      const warnings = []
+      const originalWarn = console.warn
+      console.warn = (...args) => { warnings.push(args.map((arg) => String(arg)).join(' ')) }
+      try {
+        const ctx = makeHost([], sections, {
+          skills: { register: () => () => { throw new Error('this host cannot release a skill') } },
+        })
+        ctx.plugin({ inject: copy.inject, apply: copy.apply })
+        await tick()
+        const section = sections[0]
+        // The first render registers the skills and collects their disposers.
+        const before = section.text({ agent: { id: 'a1' } })
+        // The sandbox's own copy of the note moves, so the next render sees a
+        // changed stamp and releases the skills before it registers them again.
+        const note = join(sandbox, 'runtime-note.md')
+        const moved = new Date(Date.now() + 10000)
+        utimesSync(note, moved, moved)
+        const after = section.text({ agent: { id: 'a1' } })
+        const again = section.text({ agent: { id: 'a1' } })
+        const reports = () => warnings.filter((line) => line.includes('could not be synchronized')).length
+        check(prefix('L the prompt composes before the catalog is released'), typeof before === 'string' && before.length > 0, true)
+        check(prefix('L the prompt still composes when the catalog cannot be released'), typeof after === 'string' && after.length > 0, true)
+        check(prefix('L the catalog failure is reported'), warnings.some((line) => line.includes('could not be synchronized') && line.includes('this host cannot release a skill')), true)
+        check(prefix('L a continuing catalog failure is reported once'), reports(), 1)
+        check(prefix('L the prompt keeps composing after the failed release'), typeof again === 'string' && again.length > 0, true)
+      } finally {
+        console.warn = originalWarn
+      }
+    } finally {
+      rmSync(sandbox, { recursive: true, force: true })
+    }
+  }
```

## 5. Evidence

All commands ran in the **working copy**
`%TEMP%\dsh-campaign-fix-syncfail\bundle\` (a robocopy of the live bundle minus `.git`,
`node_modules` and `.agents\reports`), with Node v24.21.0 taken from
`C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin`.

### Evidence 1 — the suite passes with the reporting present

```
node test\gating.test.mjs
```

* exit code **0**
* new check lines:

```
PASS [host runtime] L a continuing catalog failure is reported once -> 1
PASS [host runtime] L the prompt keeps composing after the failed release -> true
PASS [local model] L the prompt composes before the catalog is released -> true
PASS [local model] L the prompt still composes when the catalog cannot be released -> true
PASS [local model] L the catalog failure is reported -> true
PASS [local model] L a continuing catalog failure is reported once -> 1
PASS [local model] L the prompt keeps composing after the failed release -> true
```

* tail:

```
SUITE ARM: host runtime = ran (D:\software\dsh\resources\app.asar)
SUITE CHECKS: 103
ALL CHECKS PASSED (103 checks) - host runtime arm: ran (D:\software\dsh\resources\app.asar) - local model arm: ran
```

93 checks before, 103 now: five checks × two arms.

### Evidence 2 — the check discriminates (the reporting removed)

The working copy was copied to `%TEMP%\dsh-campaign-fix-syncfail\proof\`; in **that copy** the
single occurrence of

```js
reportOnce('the skill catalog', error, reportFailedSkillSync)
```

was replaced with `void error` (match count: 1), and the suite was run there:

```
node test\gating.test.mjs
```

* exit code **1**
* the failing lines:

```
FAIL [host runtime] L the catalog failure is reported -> false (expected true)
FAIL [host runtime] L a continuing catalog failure is reported once -> 0 (expected 1)
FAIL [local model] L the catalog failure is reported -> false (expected true)
FAIL [local model] L a continuing catalog failure is reported once -> 0 (expected 1)
```

* tail:

```
4 CHECK(S) FAILED - host runtime arm: ran (D:\software\dsh\resources\app.asar) - local model arm: ran
```

* **the prompt still composed** without the reporting — the other three L checks still passed in
  that run:

```
PASS [host runtime] L the prompt still composes when the catalog cannot be released -> true
PASS [host runtime] L the prompt keeps composing after the failed release -> true
```

This is the audit's exact finding, inverted: removing the sync-level reporting now turns the
suite red, and it turns exactly the reporting checks red.

### Evidence 3 — the whole suite passes

```
node test\run.mjs
```

* exit code **0**
* per suite:

```
render-prompt.test.mjs 153 checks
method.test.mjs 175
swarm-tools.test.mjs 79
gating.test.mjs 103
verbatim.test.mjs 45
skill-stamp.test.mjs 108
encoding.test.mjs 4
7 test suites, 667 checks executed (the policy self-check is step 8 of 8 and prints its own counters)
```

* final line:

```
ALL SUITES PASSED (8 suites, 667 checks)
```

657 before this lane; 667 now (+10 = five checks × two arms).

### Evidence 4 — the policy guard is unaffected

```
node tools\check-policy.mjs
```

* exit code **0**
* summary:

```
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped
canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b
working tree: clean
policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical
passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
```

`index.js` and `test/gating.test.mjs` are not policy files, so **the adaptation record did not
change** and no record update is needed.

### Evidence 5 — the hand-back applies cleanly

`%TEMP%\dsh-campaign-fix-syncfail\changes.diff` (4,333 bytes) was produced with

```
git -c core.autocrlf=false -c core.safecrlf=false diff --no-index --no-color --src-prefix=a/ --dst-prefix=b/ -- "<live>\test\gating.test.mjs" "<scratch>\test\gating.test.mjs"
```

(`git diff --no-index` exits 1 when the files differ) and its three header lines were rewritten to
`diff --git a/test/gating.test.mjs b/test/gating.test.mjs`, `--- a/test/gating.test.mjs`,
`+++ b/test/gating.test.mjs`, so it applies with `-p1` at the bundle root. Verified in a throwaway
`git init` directory holding the live file:

```
git apply --check -p1  -> exit 0
git apply -p1          -> exit 0
PATCHED_MATCHES_SCRATCH=True
```

### Evidence 6 — the live tree is byte-identical

The baseline manifest `%TEMP%\dsh-campaign-fix-syncfail\live-manifest.txt` holds one
`<relpath>|<bytes>|<SHA256>` line per live file (214 files, `.git` and `node_modules` excluded).
Re-hashing the live tree against it:

```
MANIFEST_ENTRIES=214 MISMATCH=0 SIZE_DIFF=0 MISSING=0 UNPARSED=0
CURRENT_FILES=214
```

No live file was created, deleted or changed by this lane. The only file this lane adds to the
live tree is this report, under `.agents\reports\` — the artifact the brief asked for, outside the
shipped bundle (`\ .agents\` is untracked in the bundle's repository and is not a policy file, so no
gate reads it).

## 6. Deliberately not changed

- `index.js` — no production seam was needed; the reporting code is exercised as it ships.
- Every other test file — the audit's 29 re-injection proofs are the baseline, and none of them
  was weakened, removed or reworded. Scenario L only adds checks.
- `README.md`, `docs/host-adaptation.*`, `prompt-overlay.md`, `runtime-note.md`, `swarm-prompt.md`,
  `skills/**`, `tools/**` — out of scope.
- The live bundle tree — no file was mutated there; the change was made in the working copy and
  handed back.
- The canonical repository `D:\project\lazible-jcode` — read-only; not touched (it remains at
  `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`).
- No commit, no dependency, no network access.

## 7. Targets not covered

- **`index.js:1628-1650` — read, not changed.** The residual catch stays as it is.
- **`index.js:935-960`, `index.js:1489-1530` — read, not changed.** `reportFailedSkillSync`,
  `reportOnce`, `registerSkill`, `retryPendingSkills` are exercised, not modified.
- **`test/lib/cordis-model.mjs` — not changed.** The sandbox copy is applied to the same
  `ModelContext` the suite already uses; no helper was needed under `test/lib/`.
- **The audit report itself** was read for the NB-1 paragraph only.

## 8. Findings and remaining uncertainty

**No blocking or material finding.** Two observations, neither of which this lane changes:

1. *Reading the code* (not measured by the suite): the throw happens after `skillStamp = stamp`
   and before the registration loop, so the render after a failed release takes the
   `stamp === skillStamp` early-return branch and does not re-register the skills until the stamp
   changes again. Scenario L does not assert the catalog's contents after the failure, so this is
   a code reading, not a measured behaviour — and the recovery path is outside this task's scope
   (the task is the reporting path).
2. The check depends on the sandbox's stamp changing, which `utimesSync` guarantees by moving the
   sandbox's own file ten seconds into the future. It is a deterministic local mechanism, not a
   timing race.

## 9. Tool-call budget

30 tool calls were made in this lane, excluding 6 context-compression calls and 1 context-status
call. Against the 30-call budget that is exactly at the line; the **investigation** phase (the
reads and greps against the frozen target list) used 17 of them.

| Kind | Calls | Detail |
| --- | --- | --- |
| Reads and greps (investigation) | 17 | 12 `read` + 5 `grep`, all against the frozen target list (`index.js` at :935-960, :1489-1530, :1541-1584, :1628-1650; `test/gating.test.mjs`; `test/lib/cordis-model.mjs`; `test/skill-stamp.test.mjs` and `test/render-prompt.test.mjs` for the sandbox recipe; the audit's NB-1 paragraph) |
| Execution (pwsh) | 7 | 1 scratch-copy setup; 6 execution and verification runs (gating suite, full suite + policy guard, discrimination proof, out staging + patch apply-check, live-tree verification before and after the report) |
| Edits | 3 | 2 in the scratch copy of `test/gating.test.mjs` (the import line and the new scenario), 1 in this report (this table) |
| Report write | 1 | this file |
| Board | 2 | `team_task_get`, `team_task_update` (claim) |

The one licensed exception (a single targeted read answering a named acceptance criterion) was not
needed.

## 10. Hand-back

| Artifact | Path |
| --- | --- |
| Changed file | `%TEMP%\dsh-campaign-fix-syncfail\out\test\gating.test.mjs` (30,383 bytes) |
| Patch | `%TEMP%\dsh-campaign-fix-syncfail\changes.diff` (4,333 bytes, applies with `git apply -p1` at the bundle root) |
| This report | `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\reports\adjust-syncfail.md` |

**Requirement verdict — `task-34`: met.** The residual catch in `index.js:1635-1639` is now
exercised by a check that observes the failure being reported and the prompt still composing, and
that check fails when the reporting is removed (evidence item 2). The change is confined to
`test/gating.test.mjs`; the live tree is byte-identical.
