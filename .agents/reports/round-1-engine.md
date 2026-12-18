# Round 1 — the runtime engine (P-01)

**Lane:** `engine-lane` (Tester) · **Board task:** `task-35` · **Requirement:** `P-01`
**Subject under test (READ-ONLY):** `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`
**Reference tree (compare only):** `D:\project\dsh-plugins\dsh-swarm-workflow`
**Scratch (all mutation):** `C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r1-engine\`
**Node:** `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe` (v24.21.0; not on PATH)

---

## 1. Verdict

| # | Acceptance criterion (from the P-01 block) | Verdict | The one command that proves it |
|---|---|---|---|
| 1 | (a) every claim cites `index.js:line` in the **installed** tree plus the command and output that observed it | **MET** | `node probe.mjs <root> base` + `node probe-sentinel.mjs <root> inject-f` + `Get-FileHash` on `index.js` (see §2.5, §2.6) |
| 2 | (b1) **broken worker cut** injected into a `%TEMP%` copy — the engine's observable behaviour changes AND the round's check fires | **MET** | `node test\run.mjs` in `…\inject-a` → `EXIT=1`, `FAIL worker: the bundle cuts the policy where the note says the Coordinator takes over -> the bundle cuts the policy at "11. Policy and Tool Boundaries", the note gives the Coordinator section 12 "Swarm Orchestration"` |
| 3 | (b2) **broken skill-section extraction** injected — observable behaviour changes AND the check fires | **MET** | `node test\run.mjs` in `…\inject-b` → `EXIT=1`, `Error: the skill has no section "13. Requirement Handover"`; probe: `worker has skill section 13 heading: false`, `worker has the missing-section notice: true` |
| 4 | (b3) **swallowed registration error** at `index.js:918` (`reportRefusedRegistration`) — the check fires | **MET** | `node test\run.mjs` in `…\inject-c1` → `EXIT=1`, `FAIL [host runtime] J the refusal is reported -> false (expected true)` (same on the local model) |
| 5 | (b3) **swallowed registration error** at `index.js:935` (`reportRefusedSkill`) — the check fires | **MET** | `node test\run.mjs` in `…\inject-c2` → `EXIT=1`, `FAIL [host runtime] K the refusal is reported -> false (expected true)` + `K a continuing refusal is reported once -> 0 (expected 1)` |
| 6 | (b3) **swallowed registration error** at `index.js:950` (`reportFailedSkillSync`) — the check fires | **MET** | `node test\run.mjs` in `…\inject-c3` → `EXIT=1`, `FAIL [host runtime] L the catalog failure is reported -> false (expected true)` |
| 7 | (b3) **swallowed registration error** in the **residual catch near `index.js:1635`** — the check fires | **MET** | `node test\run.mjs` in `…\inject-c4` → `EXIT=1`, the same two `L` failures; the probe shows `warnings: 0` while the prompt still composes |
| 8 | (b4) **a swallowed registration error on the `/swarm` command path** (`index.js:1694-1698`) — the check fires | **NOT MET** | `node test\run.mjs` in `…\inject-c5` (the copy that *reports* the refusal) → `EXIT=0`, `ALL SUITES PASSED (8 suites, 667 checks)`; `node probe-cmd.mjs <root> base` → `warnings: 0` |
| 9 | **registers the swarm primitives** — covered by a check that discriminates | **MET** | `node test\run.mjs` in `…\inject-g` → `EXIT=1`, `FAIL [host runtime] A services-before-apply registers all three primitives -> ["swarm_child","swarm_worktree"] (expected ["swarm_child","swarm_task","swarm_worktree"])` + `Error: no tool named swarm_task` |
| 10 | **registers the `/swarm` command** — covered by a check that discriminates | **MET** | `node test\run.mjs` in `…\inject-i` → `EXIT=1`, `FAIL [host runtime] E the late command registry registers the command -> [] (expected ["swarm"])` + `FAIL [host runtime] E the prompt advertises /swarm once the command exists -> false (expected true)` |
| 11 | **keeps the skill catalogue in sync** — covered by a check that discriminates | **MET** | `node test\run.mjs` in `…\inject-h` → `EXIT=1`, `FAIL a change to runtime-note.md alone re-registers the skills -> 0 (expected 20)` (127 FAIL lines) |
| 12 | **composes the coordinator + worker prompt from the installed copy's own markdown** | **MET** | `node probe-sentinel.mjs <root> inject-f` → `the copy's overlay carries the sentinel: true`, `the coordinator prompt carries it: true`, `the worker prompt carries it: true`; `base` → all three `false` |
| 13 | (c) **the shipped copy is green on the same checks** | **MET** | `node test\run.mjs` in the installed tree → `EXIT=0`, `ALL SUITES PASSED (8 suites, 667 checks)`; the byte-identical `%TEMP%` copy (`base`) → same |

**Requirement-level verdict: MET with one Material finding (F1).** Every behaviour the P-01 requirement names is demonstrated *and* covered by a check that demonstrably fires. The single exception is the `/swarm` command-registration refusal: the shipped code swallows it silently and **no shipped check can tell the difference** between the shipped behaviour and a reporting one (criterion 8 — NOT MET). That is finding **F1**, not a criterion the requirement names; the requirement's own fault class names `:918/:935/:950` and the residual catch near `:1635`, and all four of those are covered.

**Findings by severity: 1 Material (F1), 2 Non-blocking (F2, F3), 1 Out of scope (F4).**

---

## 2. Commands

All commands are verbatim. `$node` is the runtime binary above; `$root` is the scratch root; `$installed` is the subject under test.

### 2.1 Baseline — the shipped copy, in place (read-only)

```powershell
$node='C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
Push-Location $installed
& $node 'test\run.mjs' *> (Join-Path $root 'suite-installed.txt')
$code=$LASTEXITCODE
Pop-Location
"EXIT=$code"
Get-Content -LiteralPath (Join-Path $root 'suite-installed.txt') -Tail 6
```

```
EXIT=0
  verbatim.test.mjs        45 checks
  skill-stamp.test.mjs     108 checks
  encoding.test.mjs        4 checks
  7 test suites, 667 checks executed (the policy self-check is step 8 of 8 and prints its own counters)

ALL SUITES PASSED (8 suites, 667 checks)
```

Per-suite counts: `render-prompt 153 · method 175 · swarm-tools 79 · gating 103 · verbatim 45 · skill-stamp 108 · encoding 4`.

The gating suite's host arm ran against the **real** cordis, not a stand-in:

```
host runtime source: D:\software\dsh\resources\app.asar
SUITE ARM: host runtime = ran (D:\software\dsh\resources\app.asar)
ALL CHECKS PASSED (103 checks) - host runtime arm: ran (D:\software\dsh\resources\app.asar) - local model arm: ran
```

### 2.2 Scratch copies (all mutation happens here)

```powershell
robocopy $installed (Join-Path $root 'inject-i') /E /XD node_modules /NFL /NDL /NJH /NJS /NP | Out-Null
```

Eight copies (`base`, `inject-a`, `inject-b`, `inject-c1…c5`, `inject-f`, `inject-g`, `inject-h`, `inject-i`), each 165 files / 2,413,341 bytes, copied from the **installed** tree with `node_modules` excluded. `base` is byte-identical to the installed tree for every checked file.

### 2.3 Injection (each edit asserts its anchor line first — a silent no-op would prove nothing)

```powershell
& $node (Join-Path $root 'inject.js') $root
```

```
injected edits:
  inject-a/index.js:98 WORKER_OVERLAY_CUT -> '11. Policy and Tool Boundaries'
  inject-b/skills/swarm-engineering/swarm-engineering.md:801 '## 13. Requirement Handover' -> '## 13. Requirement Handover (renamed)'
  inject-c1/index.js:920 reportRefusedRegistration no longer reports
  inject-c2/index.js:937 reportRefusedSkill no longer reports
  inject-c3/index.js:952 reportFailedSkillSync no longer reports
  inject-c4/index.js:1638 the residual catch drops reportOnce('the skill catalog', ...)
  inject-c5/index.js:1695-1698 the refused command registration now reports
INJECT EXIT=0
```

```powershell
& $node (Join-Path $root 'inject-f.mjs') $r2   # sentinel into the copy's own prompt-overlay.md
& $node (Join-Path $root 'inject-gh.mjs') $r2
& $node (Join-Path $root 'inject-g2.mjs') $r2
```

```
injected sentinel into inject-f/prompt-overlay.md (34220 -> 34248 chars)
  inject-g/index.js: export const SWARM_TOOL_SERVICES = {  ->  export const SWARM_TOOL_SERVICES = { swarm_task: 'a_service_that_never_arrives',
  inject-h/index.js: if (stamp === skillStamp) {  ->  if (stamp === skillStamp || true) {
inject-g/index.js patched: export const SWARM_TOOL_SERVICES = { swarm_task: 'a_service_that_never_arrives',
```

`inject-i` (the `/swarm` command never registers) was applied with a one-shot patch that asserts the anchor:

```powershell
$anchor="registerWhenAvailable(ctx, 'commands', 'swarm-command', (childCtx) => {"
if(-not $t.Contains($anchor)){ throw "anchor not found: $anchor" }
```

```
injected: the /swarm command now waits for a service that never arrives
INJECT-I EXIT=1
```

### 2.4 Suite run over every copy

`run-suites.ps1` runs, per copy, `& $node 'test\run.mjs' *> $out` and records the exit code. Results (`suite-runs.txt`):

| copy | exit | tail |
|---|---|---|
| `base` | **0** | `ALL SUITES PASSED (8 suites, 667 checks)` |
| `inject-a` | 1 | `1 of 8 SUITE(S) FAILED (667 checks executed)` |
| `inject-b` | 1 | `3 of 8 SUITE(S) FAILED (514 checks executed)` |
| `inject-c1` | 1 | `1 of 8 SUITE(S) FAILED (667 checks executed)` |
| `inject-c2` | 1 | `1 of 8 SUITE(S) FAILED (667 checks executed)` |
| `inject-c3` | 1 | `1 of 8 SUITE(S) FAILED (667 checks executed)` |
| `inject-c4` | 1 | `1 of 8 SUITE(S) FAILED (667 checks executed)` |
| `inject-c5` | **0** | `ALL SUITES PASSED (8 suites, 667 checks)` ← the inverse fault stays green |
| `inject-g` | 1 | `2 of 8 SUITE(S) FAILED (588 checks executed)` |
| `inject-h` | 1 | `3 of 8 SUITE(S) FAILED (667 checks executed)` |
| `inject-i` | 1 | `2 of 8 SUITE(S) FAILED (564 checks executed)` |

### 2.5 Behaviour probes

```powershell
& $node (Join-Path $root 'probe.mjs')          $root 'base'
& $node (Join-Path $root 'probe-sentinel.mjs')  $root 'inject-f'
& $node (Join-Path $root 'probe-refusal.mjs')   $root 'base'
& $node (Join-Path $root 'probe-l.mjs')         $root 'base'
& $node (Join-Path $root 'probe-cmd.mjs')       $root 'base'
& $node (Join-Path $root 'diff-coord.mjs')      $root 'base' 'inject-a'
```

```
copy: base
  coordinator length: 59236
  worker length: 42866
  worker has overlay section 1: true
  worker has overlay section 11: true
  worker has overlay section 12 (Coordinator only): false
  worker has skill section 8: true
  worker has skill section 12: true
  worker has skill section 13 heading: true
  worker has the handover body: true
  worker has the missing-section notice: false
```

```
copy: inject-f
  the copy's overlay carries the sentinel: true
  the coordinator prompt carries it: true
  the worker prompt carries it: true
```

```
copy: base            (probe-refusal.mjs)
  registered tools: swarm_worktree, swarm_child
  registered skills: 9 (swarm-craft-python refused)
  prompt length: 59053
  prompt composes: true
  warnings: 2
  | swarm: the host refused to register the skill "swarm-craft-python": this host refuses swarm-craft-python
  | swarm: the host refused to register the tool "swarm_task": this host refuses swarm_task

copy: base            (probe-l.mjs)
  prompt composes: true
  warnings: 1
  | swarm: the skills could not be synchronized: this host cannot release a skill

copy: base            (probe-cmd.mjs)
  warnings: 0
```

### 2.6 Provenance and integrity of the installed tree

```powershell
foreach($f in 'index.js','runtime-note.md','prompt-overlay.md','swarm-prompt.md','skills\swarm-engineering\swarm-engineering.md','test\render-prompt.test.mjs','test\gating.test.mjs','test\skill-stamp.test.mjs','test\lib\host-cordis.mjs'){
  $h=(Get-FileHash -LiteralPath (Join-Path $installed $f) -Algorithm SHA256).Hash
  $t=(Get-Item -LiteralPath (Join-Path $installed $f)).LastWriteTime.ToString('yyyy-MM-dd HH:mm:ss')
  "{0,-48} {1}  {2}" -f $f,$h.Substring(0,16),$t
}
```

```
index.js                                         31584C56560E8FDF  2026-11-26 11:53:08
runtime-note.md                                  E0B166C2E4C25FCA  2026-11-26 11:53:08
prompt-overlay.md                                FAE9F18E3F544243  2026-11-26 11:53:08
swarm-prompt.md                                  D49127C340884B51  2026-11-26 11:53:08
skills/swarm-engineering/swarm-engineering.md    BE81A3D527203A4D  2026-11-26 11:53:08
test/render-prompt.test.mjs                      AB226482C47FD7C4  2026-11-26 11:53:08
test/gating.test.mjs                             7B390238084355EA  2026-11-26 11:53:08
test/skill-stamp.test.mjs                        BB9DF90F5AE3DB65  2026-11-26 11:53:08
test/lib/host-cordis.mjs                         A6EC61E7B05A7B3B  2026-11-26 11:53:08
```

Every hash and every timestamp is unchanged from the start of the lane — **the installed tree was never written to**. (`fsutil hardlink list` shows `index.js` is a pnpm hardlink into `C:\Users\leroy\AppData\Local\pnpm\store\v11\files\1b\45949d…`; a write there would corrupt the global store — which is why every injection landed in `%TEMP%`.)

`diff-coord.mjs` shows the composed coordinator prompt of two copies differs **only** in the copy's own path inside the craft pointers:

```
A (base) length 59236   B (inject-a) length 59308
first difference at character 10164
A: "…- the core every lane uses: `C:\\…\\dsh-campaign-r1-engine\\base\\skills\\swarm-engineering\\shared.md`…"
B: "…- the core every lane uses: `C:\\…\\dsh-campaign-r1-engine\\inject-a\\skills\\swarm-engineering\\shared.md`…"
```

---

## 3. Failure proofs

Each proof: the defect, where it was injected, the command, and the observed failure (verbatim).

### 3.1 Broken worker cut — `WORKER_OVERLAY_CUT`

* **Injected at:** `inject-a/index.js:98` — `WORKER_OVERLAY_CUT` changed from `'12. Swarm Orchestration'` to `'11. Policy and Tool Boundaries'`.
* **Engine behaviour change** (`node probe.mjs $root inject-a`): `worker length: 42214` (base `42866`), and `worker has overlay section 11: false` — the worker view now stops before §11 and therefore loses it, while the note still promises the worker §§1–11.
* **Command:** `node test\run.mjs` in `…\inject-a` → **EXIT=1**
* **Observed failure (verbatim):**

```
FAIL  worker: the policy in the view has every section the note gives a worker -> the policy in the view is missing section 11
FAIL  worker: the bundle cuts the policy where the note says the Coordinator takes over -> the bundle cuts the policy at "11. Policy and Tool Boundaries", the note gives the Coordinator section 12 "Swarm Orchestration"
FAIL  worker: the note comes first, then the policy, then the skill
3 CHECK(S) FAILED
SUITE FAILED: render-prompt.test.mjs (exit 1)
1 of 8 SUITE(S) FAILED (667 checks executed)
```

### 3.2 Broken skill-section extraction — a renamed heading

* **Injected at:** `inject-b/skills/swarm-engineering/swarm-engineering.md:801` — `## 13. Requirement Handover` → `## 13. Requirement Handover (renamed)`.
* **Engine behaviour change** (`node probe.mjs $root inject-b`): `worker has skill section 13 heading: false`, `worker has the missing-section notice: true`, `worker length: 40791` (base `42866`). The worker view silently loses the handover section and substitutes the bundle's `missingSectionNotice` (`index.js:515-518`).
* **Command:** `node test\run.mjs` in `…\inject-b` → **EXIT=1**
* **Observed failure (verbatim):**

```
SUITE FAILED: render-prompt.test.mjs (exit 1)
  Error: the skill has no section "13. Requirement Handover"
      at inject-b/test/render-prompt.test.mjs:341:33
FAIL V3 a section starts with its own heading -> threw: Cannot read properties of null (reading 'startsWith')
FAIL V3 a section carries the user prose under it -> threw: Cannot read properties of null (reading 'includes')
FAIL V3 a section stops before the next section of the same level -> threw: Cannot read properties of null (reading 'split')
FAIL V3 a title is matched without regard to case -> threw: Cannot read properties of null (reading 'startsWith')
FAIL V3 a title is matched with the number prefix stripped -> threw: Cannot read properties of null (reading 'startsWith')
5 CHECK(S) FAILED - host runtime arm: ran (D:\software\dsh\resources\app.asar) - local model arm: ran
SUITE FAILED: gating.test.mjs (exit 1)
SELF CHECK: 24 recorded section(s), 2 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
  passed: 25   failed: 2   not comparable: 0   skipped: 2
RESULT: NOT CLEAN - 2 failed, 0 not comparable, 2 skipped (0 blocking)
SUITE FAILED: policy self-check (exit 1)
3 of 8 SUITE(S) FAILED (514 checks executed)
```

### 3.3 Swallowed registration error — `reportRefusedRegistration` (`index.js:918-921`)

* **Injected at:** `inject-c1/index.js:920` — the `console.warn` of `reportRefusedRegistration` no longer fires.
* **Engine behaviour change** (`node probe-refusal.mjs $root inject-c1`): `warnings: 1` (base `2`); the tool-refusal line is gone, the skill-refusal line remains. The prompt still composes (`prompt composes: true`).
* **Command:** `node test\run.mjs` in `…\inject-c1` → **EXIT=1**
* **Observed failure (verbatim):**

```
FAIL [host runtime] J the refusal is reported -> false (expected true)
FAIL [local model] J the refusal is reported -> false (expected true)
2 CHECK(S) FAILED - host runtime arm: ran (D:\software\dsh\resources\app.asar) - local model arm: ran
SUITE FAILED: gating.test.mjs (exit 1)
1 of 8 SUITE(S) FAILED (667 checks executed)
```

### 3.4 Swallowed registration error — `reportRefusedSkill` (`index.js:935-938`)

* **Injected at:** `inject-c2/index.js:937`.
* **Engine behaviour change:** `node probe-refusal.mjs $root inject-c2` → `warnings: 1`, the skill-refusal line is gone.
* **Command:** `node test\run.mjs` in `…\inject-c2` → **EXIT=1**
* **Observed failure (verbatim):**

```
FAIL [host runtime] K the refusal is reported -> false (expected true)
FAIL [host runtime] K a continuing refusal is reported once -> 0 (expected 1)
FAIL [local model] K the refusal is reported -> false (expected true)
FAIL [local model] K a continuing refusal is reported once -> 0 (expected 1)
4 CHECK(S) FAILED - host runtime arm: ran (D:\software\dsh\resources\app.asar) - local model arm: ran
SUITE FAILED: gating.test.mjs (exit 1)
1 of 8 SUITE(S) FAILED (667 checks executed)
```

### 3.5 Swallowed catalogue failure — `reportFailedSkillSync` (`index.js:950-953`)

* **Injected at:** `inject-c3/index.js:952`.
* **Engine behaviour change:** `node probe-l.mjs $root inject-c3` → `warnings: 0` (base `1`), `prompt composes: true`.
* **Command:** `node test\run.mjs` in `…\inject-c3` → **EXIT=1**
* **Observed failure (verbatim):**

```
FAIL [host runtime] L the catalog failure is reported -> false (expected true)
FAIL [host runtime] L a continuing catalog failure is reported once -> 0 (expected 1)
FAIL [local model] L the catalog failure is reported -> false (expected true)
FAIL [local model] L a continuing catalog failure is reported once -> 0 (expected 1)
4 CHECK(S) FAILED - host runtime arm: ran (D:\software\dsh\resources\app.asar) - local model arm: ran
SUITE FAILED: gating.test.mjs (exit 1)
1 of 8 SUITE(S) FAILED (667 checks executed)
```

### 3.6 Swallowed registration error in the **residual catch near `index.js:1635`**

* **Injected at:** `inject-c4/index.js:1638` — `reportOnce('the skill catalog', error, reportFailedSkillSync)` dropped from the residual catch.
* **Engine behaviour change:** `node probe-l.mjs $root inject-c4` → `warnings: 0` (base `1`), `prompt composes: true` (42578 chars).
* **Command:** `node test\run.mjs` in `…\inject-c4` → **EXIT=1**
* **Observed failure (verbatim):** identical to §3.5 (`L the catalog failure is reported -> false`, `L a continuing catalog failure is reported once -> 0`) on both the host-runtime and the local-model arm.

### 3.7 The `/swarm` command refusal — **the inverse fault stays green**

* **Injected at:** `inject-c5/index.js:1695-1698` — the shipped silent `catch` was changed to *report* the refusal. This is the inverse of the shipped behaviour: if any shipped check distinguished "silent" from "reported", this copy would fail.
* **Command:** `node test\run.mjs` in `…\inject-c5` → **EXIT=0**
* **Observed output (verbatim):**

```
ALL SUITES PASSED (8 suites, 667 checks)
```

* **Direct behavioural probe:** `node probe-cmd.mjs $root base` → `warnings: 0`; `node probe-cmd.mjs $root inject-c5` → `warnings: 1` / `| swarm: the host refused to register the command "swarm": this host refuses commands`.
* **Conclusion:** the shipped code swallows the refusal (§4, F1) and **no shipped check can tell the shipped behaviour from the corrected one**. No failure proof exists for this path, so criterion 8 is NOT MET.

### 3.8 The swarm primitives stop registering

* **Injected at:** `inject-g/index.js` — `SWARM_TOOL_SERVICES.agents_task` changed from `'agentTeams'` to `'a_service_that_never_arrives'` (the service never arrives, so the primitive never registers).
* **Command:** `node test\run.mjs` in `…\inject-g` → **EXIT=1**
* **Observed failure (verbatim):**

```
FAIL [host runtime] A services-before-apply registers all three primitives -> ["swarm_child","swarm_worktree"] (expected ["swarm_child","swarm_task","swarm_worktree"])
FAIL [host runtime] J the refusing registry was asked for the refused tool -> [] (expected ["swarm_task"])
  (the same pair on the local-model arm; scenarios B, C, G and H fail identically)
Error: no tool named swarm_task
    at tool (…/inject-g/test/swarm-tools.test.mjs:63:34)
    at file:///…/inject-g/test/swarm-tools.test.mjs:208:24
SUITE FAILED: swarm-tools.test.mjs (exit 1)
2 of 8 SUITE(S) FAILED (588 checks executed)
```

*Method note:* a first attempt inserted a **duplicate** `swarm_task:` key after the opening brace of `SWARM_TOOL_SERVICES`; the literal's own later key won, the file was unchanged, and the suite stayed green. That attempt proved nothing and was replaced by `inject-g2.mjs`, which replaces the existing key and verifies the result.

### 3.9 The `/swarm` command stops registering

* **Injected at:** `inject-i/index.js` — the command registration now waits for a service that never arrives (`'commands'` → `'a_service_that_never_arrives'`).
* **Command:** `node test\run.mjs` in `…\inject-i` → **EXIT=1**
* **Observed failure (verbatim):**

```
FAIL  command: the /swarm output names the craft files by their resolved paths
FAIL [host runtime] E the late command registry registers the command -> [] (expected ["swarm"])
FAIL [host runtime] E the prompt advertises /swarm once the command exists -> false (expected true)
SUITE FAILED: render-prompt.test.mjs (exit 1)
SUITE FAILED: gating.test.mjs (exit 1)
2 of 8 SUITE(S) FAILED (564 checks executed)
```

### 3.10 The skill catalogue stops being re-synchronized

* **Injected at:** `inject-h/index.js` — the stamp comparison `if (stamp === skillStamp)` became `if (stamp === skillStamp || true)`, so the catalogue is never rebuilt.
* **Command:** `node test\run.mjs` in `…\inject-h` → **EXIT=1**, 127 `FAIL` lines.
* **Observed failure (verbatim, a sample):**

```
FAIL the bundle registers the skill when it is applied -> 0 (expected 10)
FAIL a change to runtime-note.md alone re-registers the skills -> 0 (expected 20)
FAIL the previous registrations are disposed when the skills are re-registered -> 0 (expected 10)
FAIL a change to the policy alone does not re-register the skills -> 0 (expected 50)
```

(The green baseline for the same checks, from `suite-base.txt`: `PASS the bundle registers the skill when it is applied -> 10`, `PASS a change to runtime-note.md alone re-registers the skills -> 20`, `PASS a change to the policy alone does not re-register the skills -> 50`.)

---

## 4. Findings

### F1 — Material — a refused `/swarm` command registration is swallowed, and no check can see it

* **Where:** `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\index.js:1694-1698` (the command-registration catch) — verbatim from the installed tree:

  ```
  1694:     } catch {
  1695:       // A host that refuses the command must not break the prompt.
  1696:       commandRegistered = false
  1697:       return undefined
  1698:     }
  ```

  and `index.js:1692-1693` above it:

  ```
  1692:       commandRegistered = true
  1693:       return typeof disposer === 'function' ? disposer : undefined
  ```

* **Command:** `node probe-cmd.mjs $root base` → `warnings: 0` (the host refuses the command; the bundle says nothing), and `node test\run.mjs` in `…\inject-c5` → `EXIT=0`, `ALL SUITES PASSED (8 suites, 667 checks)`.
* **Observed output:** `copy: base / warnings: 0` versus `copy: inject-c5 / warnings: 1 / | swarm: the host refused to register the command "swarm": this host refuses commands`.
* **Why it matters:** the bundle's own doctrine at `index.js:905-917` says *"A refusal nobody can see is a refusal that is swallowed … the refusal is reported, never hidden"*, and it implements that for three other seams (`reportRefusedRegistration` `:918`, `reportRefusedSkill` `:935`, `reportFailedSkillSync` `:950`). The `/swarm` command is the one refusal with **no report**, and `test/gating.test.mjs` never makes the command registry throw (the only `commands` registries in the shipped suites are working ones at `gating.test.mjs:127`, `:164`, `:377` and `render-prompt.test.mjs:122`). The user-visible effect: the prompt silently stops advertising `/swarm` and nothing tells the operator why.
* **Classification:** Material — the primitive that disappears is the user-facing entry point, and no test protects the fix.
* **Not mine to fix:** this lane reports; it does not change the bundle.

### F2 — Non-blocking — a missing skill section crashes the `render-prompt` suite instead of reporting a named failure

* **Where:** `…\dsh-swarm-workflow\test\render-prompt.test.mjs:341` (inside `expectedWorkerSections`, `:336-345`) — `throw new Error(\`the skill has no section "${title}"\`)` runs while the expectation is being *built*, at module scope, so it aborts the whole suite.
* **Command:** `node test\run.mjs` in `…\inject-b` → **EXIT=1**
* **Observed output:**

  ```
  SUITE FAILED: render-prompt.test.mjs (exit 1)
    Error: the skill has no section "13. Requirement Handover"
        at inject-b/test/render-prompt.test.mjs:341:33
  3 of 8 SUITE(S) FAILED (514 checks executed)
  ```

  The suite executes 514 checks instead of 667 — the 153 `render-prompt` checks never run. The defect is still caught (exit 1, and the gating suite's `V3` checks report it as named `FAIL`s), so this is a diagnosability defect, not a hole.
* **Contrast:** `test/gating.test.mjs:37` (`checkResult`) catches a throwing expectation and reports `FAIL <label> -> threw: <msg>`. `render-prompt.test.mjs` has no equivalent.

### F3 — Non-blocking — the installed `index.js` and the reference tree's `index.js` differ **only** in line endings

* **Where:** `…\node_modules\dsh-swarm-workflow\index.js` (installed) vs `D:\project\dsh-plugins\dsh-swarm-workflow\index.js` (reference tree).
* **Command:** `Get-FileHash` + a byte scan + CRLF→LF normalisation comparison.
* **Observed output:**

  ```
  index.js  installed=31584C56560E8FDF  reference=56A8CD599076A05  equal=False
  installed  bytes=72893 CRLF=0 bareLF=1701 BOM=False
  reference  bytes=74594 CRLF=1701 bareLF=0 BOM=False
  equal after CRLF->LF normalisation: True
  ```

  The installed copy is LF-only (no BOM); the reference working tree is CRLF. Content is identical.
* **Why it is recorded:** a lane that compares the two trees by SHA-256 will report a false difference. Note also that a first comparison via PowerShell's default ANSI decoding showed a bogus "3 differing lines" with mojibake (`鈥?`); reading both files as UTF-8 shows the em dash is intact in both (`* catalog is rebuilt on every prompt, so the refusal is worth another try —`). The mojibake was the reader, not the file.
* The other four files (`runtime-note.md`, `prompt-overlay.md`, `swarm-prompt.md`, `skills/swarm-engineering/swarm-engineering.md`) are **byte-identical** between installed and reference tree.

### F4 — Out of scope — the installed policy files are not byte-equal to the pinned canonical blobs

* **Where:** `…\node_modules\dsh-swarm-workflow\prompt-overlay.md` / `swarm-prompt.md` vs the canonical `D:\project\lazible-jcode\config` at `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.
* **Command:** `git -C D:\project\lazible-jcode show f301fe05…:config/<file>` compared byte-wise and after CRLF→LF normalisation.
* **Observed output:**

  ```
  prompt-overlay.md  installed=FAE9F18E3F54  canonicalBlob=346883B9D9E6  equal=False
  swarm-prompt.md    installed=D49127C34088  canonicalBlob=697F3338CB37  equal=False
  prompt-overlay.md  content equal after CRLF->LF: False   installedChars=34220  canonicalChars=33170
  swarm-prompt.md    content equal after CRLF->LF: False   installedChars=8347   canonicalChars=5959
  ```

  The canonical tree also has no `runtime-note.md`.
* **Why it is out of scope for P-01:** the shipped self-check deliberately skips this half and says so — `canonical: SKIPPED (the record pins canonical f301fe05…)`, `passed: 27 failed: 0 … skipped: 2`, `RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are skipped by design`. **SKIPPED was never counted as PASSED.** The drift above is real but belongs to the policy-sync surface, not to the engine. Flagged for whichever lane owns `check-policy-sync.ps1`.

### Severity tally

| Severity | Count | Ids |
|---|---|---|
| Blocking | 0 | — |
| Material | 1 | F1 |
| Non-blocking | 2 | F2, F3 |
| Out of scope | 1 | F4 |

---

## 5. Not covered

* **No live GUI session.** The engine was exercised through the cordis `Context` extracted from the packed host (`D:\software\dsh\resources\app.asar`) and through the shipped model host; the actual desktop session was never driven, so the `/swarm` command was never clicked in the running application.
* **`test/lib/host-cordis.mjs` was read but not re-implemented.** I took the suite's own host-model as the seam to drive (it is the one the shipped suite uses); I did not write an independent asar reader, and I did not verify the asar header arithmetic against a second implementation.
* **`client.js`, `package.json`, `cordis.patch.yml`, `locale/`** — outside P-01's target list; untouched (another lane owns them).
* **The reference tree was never run.** It is a working copy with CRLF endings and an uncommitted state; every suite run was against the installed tree or a copy of it. The reference tree was used only for the byte comparison in F3.
* **The canonical repository was not written to.** It was read for the F4 comparison only (`git show` of the pinned blob).
* **The `swarm_task` / `swarm_child` / `swarm_worktree` tool *bodies* were not exercised.** This lane tested registration, composition, extraction and catalogue sync; the tool execution semantics (what a `swarm_task` call does once registered) were not tested.
* **The craft-layer content (nine `swarm-craft-*` files) was not audited** — this lane tested that the catalogue registers and re-registers (10 registrations, 10→20→30→40→50 on edits), not what the craft files say.
* **`tools/check-policy-sync.ps1` was not run in `Self` mode by hand** beyond what `test\run.mjs` step 8 does (`RESULT: CLEAN` on `base`; `RESULT: NOT CLEAN - 2 failed` on `inject-b`).
* **The one targeted exception read** (per the brief's one-exception rule) was `index.js:1690-1700` of the installed tree, to quote the command-registration `catch` exactly in F1.
* **Threshold that ended the investigation:** *verdict established* — the frozen target list was exhausted (all five target paths read) and every acceptance criterion had a cited verdict with a command and an observed output. The 40-call investigation budget was not the binding constraint; the remaining calls were execution (injections, suite runs, probes, hashes), which the brief does not charge to the investigation budget.

---

## 6. Requirement id and board task id

* **Requirement:** `P-01` — `.agents/requirements/plugin-parts-campaign.md`, block `P-01` (`:124-139`); shared constraints S1–S11 and the LANE BRIEFING (`:51-120`) applied.
* **Board task:** `task-35` — "R1: runtime engine (index.js)", owner `engine-lane`, claimed at revision 2, completed at the revision this report was written under.
* **Report path:** `.agents/reports/round-1-engine.md` (the only file this lane wrote).
* **Scratch:** `C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r1-engine\` (outside every repository; removable).
