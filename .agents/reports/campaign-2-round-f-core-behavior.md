# Campaign 2 — Round F: core behaviour regression on the installed copy

**Requirement:** task-66 / V2-06 (`.agents/requirements/campaign-2.md:89-98`)
**Subject under test (read-only):** `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`
**Lane:** 2 (engine lane) · role Tester · board task `task-66` (revision 2, in_progress, owner `engine-lane`)
**Date:** 2026-11-26
**Node:** `D:\software\dsh\resources\runtime\primary-runtime\dependencies\node\bin\node.exe` (v24.21.0) · shell Windows PowerShell 5.1

## 1. Verdict

| # | Acceptance criterion (task-66) | Verdict | The one command that proves it |
|---|---|---|---|
| 1 | The installed package's own shipped suite is run and quoted | **MET** | `node test\run.mjs` in the installed tree → `ALL SUITES PASSED (11 suites, 739 checks)`, exit 0 |
| 2 | The **worker overlay cut** is asserted, and the check fails with the defect present | **MET** | probe check `C1c`/`C1f`; mutation `M1-cut-moved` → `FAIL C1c the worker prompt carries every policy section the note promises -> ["## 11. Policy and Tool Boundaries"]`, exit 1 |
| 3 | The **skill sections** are asserted, and the check fails with the defect present | **MET** | probe check `C2a`/`C2b`; mutation `M2-skill-renamed` → `FAIL C2a the worker carries every skill section the bundle names -> ["13. Requirement Handover"]`, exit 1 |
| 4 | The **refused-registration report** is asserted, and the check fails with the defect present | **MET** | probe check `C3a`; mutation `M3-refusal-silent` → `FAIL C3a the refused tool is reported by name -> false (expected true)`, exit 1 |
| 5 | The **gating scenarios** are asserted, and the check fails with the defect present | **MET** | probe check `C8a`/`C8c`; mutation `M8-fiber-never` → `FAIL C8c a tool registry that arrives late still gets every primitive -> [] (expected ["swarm_child","swarm_task","swarm_worktree"])`, exit 1 |
| 6 | The **prompt rendering** is asserted, and the check fails with the defect present | **MET** | probe check `C4c`; mutation `M4-marker-broken` → `FAIL C4c no raw capability marker survives in the prompt -> true (expected false)`, exit 1 |
| 7 | The **verbatim policy text** is asserted, and the check fails with the defect present | **MET** | probe check `C5a`; mutation `M5-overlay-trunc` → `FAIL C5a the Coordinator prompt carries the shipped policy text verbatim -> false (expected true)`, exit 1 |
| 8 | The **skill stamps** are asserted, and the check fails with the defect present | **MET** | probe check `C6b`; mutation `M6-craft-renamed` → `FAIL C6b every shipped craft file has a registered skill -> ["swarm-craft-golang"]`, exit 1 |
| 9 | The **encoding guarantee** is asserted, and the check fails with the defect present | **MET** | probe check `C7a`/`C7e`; mutation `M7-bom-added` → `FAIL C7e no shipped text file outside docs/validation/ carries a byte-order mark -> ["runtime-note.md"]`, exit 1 |
| 10 | Every independent probe names the defect it catches and shows the failure with the defect present | **MET** | `node …\mutate.mjs` → eight proofs, each naming its defect, the failing check and exit 1 (section 4) |

**Conclusion:** every behaviour V2-06 names is asserted by an independent probe that fails when the defect is present and passes when it is not, and the installed copy's own shipped suite is green. **0 Blocking / 0 Material / 2 Non-blocking / 2 Out of scope** findings (section 5).

## 2. What was run, and what it printed

### 2.1 The installed copy's own shipped suite

```
cd C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow
node test\run.mjs
```

```
  render-prompt.test.mjs   155 checks
  method.test.mjs          177 checks
  swarm-tools.test.mjs     79 checks
  gating.test.mjs          121 checks
  verbatim.test.mjs        46 checks
  skill-stamp.test.mjs     108 checks
  encoding.test.mjs        4 checks
  capability-probe.test.mjs 22 checks
  client-registration.test.mjs 10 checks
  host-surface.test.mjs    17 checks
  10 test suites, 739 checks executed (the policy self-check is step 11 of 11 and prints its own counters)

ALL SUITES PASSED (11 suites, 739 checks)
INSTALLED_SUITE_EXIT=0
```

Notable lines from that run (the behaviours V2-06 names, as the shipped suite asserts them):

```
SUITE ARM: host runtime = ran (D:\software\dsh\resources\app.asar)
host runtime: node_modules\@deepseek-ai\cordis\lib\index.js (the host's own copy, extracted from its container; the extraction is temporary and goes when the run ends)
PASS [host runtime] J the refusal is reported -> true
PASS [host runtime] K a continuing refusal is reported once -> 1
PASS [host runtime] M the refusal is reported -> true
PASS [host runtime] N the command is registered exactly once -> 2
PASS [local model] M the refusal is reported -> true
ok    worker: the bundle cuts the policy where the note says the Coordinator takes over
ok    worker: the assignment contract body is in it
ok    worker: the matching section body is in it
ok    worker: the handover section body is in it
ok    the catalog line keeps the user's own description byte for byte -> true
ok    every scanned file is valid UTF-8
SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
  passed: 27   failed: 0   not comparable: 0   skipped: 2
RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are skipped by design
```

The policy self-check's own counters are the guard's: 27 passed / 0 failed / 2 skipped by design (the canonical half and the craft files are skipped in `Self` mode).

### 2.2 The independent probe, control run (the installed copy, unmutated)

```
node C:\Users\leroy\AppData\Local\Temp\dsh-campaign2-rf\probe.mjs C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow
```

```
PASS C1a the note states which sections a worker gets -> {"from":1,"to":11}
PASS C1b the note names the section that stays with the Coordinator -> {"number":12,"title":"Swarm Orchestration"}
PASS C1c the worker prompt carries every policy section the note promises -> []
PASS C1d no policy section from the Coordinator's manual reaches the worker -> []
PASS C1e the Coordinator prompt keeps the manual the note reserves for it -> true
PASS C1f the bundle's cut names the section the note reserves -> "Swarm Orchestration"
PASS C2a the worker carries every skill section the bundle names -> []
PASS C2b no missing-section notice reaches the worker -> false
PASS C2c no skill section the bundle did not name reaches the worker -> []
PASS C3a the refused tool is reported by name -> true
PASS C3b the refused tool is not left registered -> false
PASS C3c the other primitives still register -> ["swarm_child","swarm_worktree"]
PASS C4a the Coordinator prompt carries the probed capability block -> true
PASS C4b the worker prompt carries the probed capability block -> true
PASS C4c no raw capability marker survives in the prompt -> false
PASS C4d an unprobed registry says it was not probed -> true
PASS C5a the Coordinator prompt carries the shipped policy text verbatim -> true
PASS C5b the worker prompt carries the policy text up to the cut verbatim -> true
PASS C6b every shipped craft file has a registered skill -> []
PASS C6c every registered craft skill still carries the heading of its file -> []
PASS C7a every shipped text file is valid UTF-8 -> []
PASS C7b no shipped text file outside docs/validation/ carries the replacement character U+FFFD -> []
PASS C7c no shipped text file carries the em-dash mojibake signature U+9225 -> []
PASS C7d the scan reached the whole bundle -> true
PASS C7e no shipped text file outside docs/validation/ carries a byte-order mark -> []
PASS C8a a host that offers no service registers no primitive -> []
PASS C8b nothing registers before the tool registry arrives -> []
PASS C8c a tool registry that arrives late still gets every primitive -> ["swarm_child","swarm_task","swarm_worktree"]
INFO  byte-order marks under docs/validation/ (not part of the shipped encoding guarantee): docs/validation/audit-rounds/tools/minimal-probe.mjs, docs/validation/swarm-lab/quality-r2.json, docs/validation/swarm-lab/quality-r2b.json
INFO  replacement characters under docs/validation/ (documented evidence): 4 file(s)
PROBE CHECKS: 28
ALL PROBE CHECKS PASSED
CONTROL_EXIT=0
```

The probe is a standalone script under `%TEMP%` (not in any repository). It imports the bundle's own `index.js` and the bundle's own host stand-in `test/lib/cordis-model.mjs` from whatever root it is pointed at, so it drives a throwaway copy exactly as it drives the installed tree.

**Where the expectations come from.** They are derived from the shipped *text*, not from the bundle's own tables:

- `C1` parses the shipped note's own sentence (`runtime-note.md:38-41`: "sections 1 to 11 into every worker's prompt … Section 12, Swarm Orchestration, is the Coordinator's operating manual"), takes the worker's expected section set from it, and matches that against `prompt-overlay.md`'s own level-2 headings. `C1f` then cross-checks the bundle's `WORKER_OVERLAY_CUT` against the note, so a cut that moves away from the note is caught.
- `C2` takes the section titles from the bundle's `WORKER_SKILL_SECTIONS` and asserts each section's body (extracted from the shipped skill file itself) arrives **verbatim** in the worker prompt.
- `C3` builds a host whose tool registry throws for `swarm_task` and reads `console.warn`.
- `C4`–`C5` compare the composed prompt against the shipped files byte for byte.
- `C6` walks the shipped craft files and requires a registered `swarm-craft-<name>` skill for each, and requires each registered skill to still carry its file's level-1 heading.
- `C7` decodes every shipped text file itself (a `TextDecoder` with `fatal: true`, not the shipped suite's byte scanner).
- `C8` drives the three registration paths against a host model: no service, a late tool registry, and a late service.

## 3. The behaviours, one by one

| Behaviour V2-06 names | Probe checks | What the check asserts | The defect it catches |
|---|---|---|---|
| worker overlay cut | C1a–C1f | the worker prompt carries exactly the policy sections the note promises, and the Coordinator's manual stays with the Coordinator | the cut moves, so a worker loses the policy that binds delegated work, or receives the Coordinator's operating manual |
| skill sections | C2a–C2c | each named skill section arrives verbatim; no "no longer contains the section" notice; no unnamed skill section leaks in | the skill file is renamed or truncated, so a worker gets a notice instead of the contract |
| refused-registration report | C3a–C3c | a refused tool registration is reported **by name**; the tool is not left registered; the other two primitives still register | the host refuses a primitive and the refusal is swallowed, or the tool is half-registered |
| gating scenarios | C8a–C8c | no service ⇒ no primitive; nothing registers before the tool registry arrives; a late tool registry still gets all three primitives | the registration fiber waits for the wrong service, so a late host registers nothing (or registers too early) |
| prompt rendering | C4a–C4d | the capability block is substituted into both views; no raw marker survives; an unprobed registry says so | the marker no longer matches the note, so the prompt keeps a raw `<!-- swarm:capabilities -->` |
| verbatim policy text | C5a–C5b | the Coordinator prompt contains `prompt-overlay.md` verbatim; the worker prompt contains the overlay up to the cut verbatim | the composition truncates, rewrites or drops a paragraph of the shipped policy |
| skill stamps | C6b–C6c | every shipped craft file has a registered skill, and the registered skill still carries its file's heading | a craft file is renamed, missing or emptied, so its skill is never registered |
| encoding guarantee | C7a–C7e | valid UTF-8 everywhere; no U+FFFD outside `docs/validation/`; no U+9225 mojibake; no BOM outside `docs/validation/`; the scan reaches the whole bundle | a shipped text file is mis-decoded, mojibaked, or carries a byte-order mark |

## 4. The failure proofs (the defect present)

Each proof: the installed tree is **copied** to `%TEMP%\dsh-campaign2-rf\mut\<id>\`, exactly one defect is injected with a byte-faithful Node rewrite (the replacement is asserted to have applied exactly once — a mutation that does not apply throws rather than producing a void proof), and the probe is run against the copy.

Driver: `node C:\Users\leroy\AppData\Local\Temp\dsh-campaign2-rf\mutate.mjs C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow C:\Users\leroy\AppData\Local\Temp\dsh-campaign2-rf\probe.mjs C:\Users\leroy\AppData\Local\Temp\dsh-campaign2-rf` (the driver prints each proof's exit status; the driver's own exit code is 0 because the driver only does the work).

```
===== M1-cut-moved =====
defect: the worker overlay cut moves to section 11, so a worker loses policy section 11 and gains the Coordinator manual
applied: cut -> '11. Policy and Tool Boundaries'
  FAIL C1c the worker prompt carries every policy section the note promises -> ["## 11. Policy and Tool Boundaries"] (expected [])
  FAIL C1f the bundle's cut names the section the note reserves -> "Policy and Tool Boundaries" (expected "Swarm Orchestration")
  PROBE CHECKS: 28
  2 PROBE CHECK(S) FAILED
  exit: 1

===== M2-skill-renamed =====
defect: the skill heading "## 13. Requirement Handover" is renamed, so the worker gets a notice instead of the section
applied: skill heading renamed
  FAIL C2a the worker carries every skill section the bundle names -> ["13. Requirement Handover"] (expected [])
  FAIL C2b no missing-section notice reaches the worker -> true (expected false)
  PROBE CHECKS: 28
  2 PROBE CHECK(S) FAILED
  exit: 1

===== M3-refusal-silent =====
defect: reportRefusedRegistration no longer warns, so a refused tool registration is swallowed
applied: warn line replaced: console.warn(`swarm: the host refused to register the tool "${name}": ${reason}`)
  FAIL C3a the refused tool is reported by name -> false (expected true)
  PROBE CHECKS: 28
  1 PROBE CHECK(S) FAILED
  exit: 1

===== M4-marker-broken =====
defect: the capability marker no longer matches the note, so the raw marker survives in the prompt
applied: capability marker broken
  FAIL C4c no raw capability marker survives in the prompt -> true (expected false)
  PROBE CHECKS: 28
  1 PROBE CHECK(S) FAILED
  exit: 1

===== M5-overlay-trunc =====
defect: the coordinator prompt truncates the overlay, so the shipped policy text is no longer verbatim
applied: coordinator overlay truncated
  FAIL C1e the Coordinator prompt keeps the manual the note reserves for it -> false (expected true)
  FAIL C5a the Coordinator prompt carries the shipped policy text verbatim -> false (expected true)
  PROBE CHECKS: 28
  2 PROBE CHECK(S) FAILED
  exit: 1

===== M6-craft-renamed =====
defect: skills/swarm-engineering/languages/go.md is renamed, so the go craft skill is never registered
applied: go.md renamed
  FAIL C6b every shipped craft file has a registered skill -> ["swarm-craft-golang"] (expected [])
  PROBE CHECKS: 28
  1 PROBE CHECK(S) FAILED
  exit: 1

===== M7-bom-added =====
defect: a UTF-8 byte-order mark is prepended to runtime-note.md
applied: BOM prepended
  FAIL C7e no shipped text file outside docs/validation/ carries a byte-order mark -> ["runtime-note.md"] (expected [])
  PROBE CHECKS: 28
  1 PROBE CHECK(S) FAILED
  exit: 1

===== M8-fiber-never =====
defect: the registration fiber is asked to wait for no service, so a late tool registry registers nothing
applied: the fiber waits for no service
  FAIL C8a a host that offers no service registers no primitive -> ["swarm_worktree","swarm_task","swarm_child"] (expected [])
  FAIL C8c a tool registry that arrives late still gets every primitive -> [] (expected ["swarm_child","swarm_task","swarm_worktree"])
  PROBE CHECKS: 28
  2 PROBE CHECK(S) FAILED
  exit: 1
```

Eight defects, eight proofs, eight exit-1 runs, and each proof's failing check is the check that carries the behaviour the defect breaks. The copies were deleted afterwards (`mut copies removed: True`).

## 5. Findings

**F1 (Non-blocking) — three shipped documentation artefacts carry a UTF-8 byte-order mark.**
`docs/validation/audit-rounds/tools/minimal-probe.mjs`, `docs/validation/swarm-lab/quality-r2.json`, `docs/validation/swarm-lab/quality-r2b.json`.
*Command:* `node …\probe.mjs <installed copy>` → `INFO  byte-order marks under docs/validation/ … : docs/validation/audit-rounds/tools/minimal-probe.mjs, docs/validation/swarm-lab/quality-r2.json, docs/validation/swarm-lab/quality-r2b.json`.
*Why it is only non-blocking:* the bundle's own encoding guarantee (shipped `test/encoding.test.mjs:26-34`) scans for invalid UTF-8, U+FFFD and the U+9225 mojibake signature, and it deliberately allows U+FFFD under `docs/validation/`, where the historical reports quote damaged text as evidence. A byte-order mark is not part of that guarantee at all, and a BOM in a JSON file or in a Node script is inert here. It is reported because a BOM is a symptom of a file that was written by a different tool than the rest of the tree.

**F2 (Non-blocking) — the shipped encoding guarantee cannot see a byte-order mark, so a BOM on a shipped policy file would pass the shipped suite.**
*Evidence:* the shipped suite's four checks are "the scan reaches every text file of the bundle (150 files)", "every scanned file is valid UTF-8", "no scanned file carries the replacement character U+FFFD outside docs/validation/", "no scanned file carries the em-dash mojibake signature (U+9225, the bytes e9 88 a5)" — there is no BOM check, and a BOM is valid UTF-8 by every one of them.
*Proof that the gap is real:* mutation `M7-bom-added` prepends a BOM to `runtime-note.md` and the shipped suite's rules do not object, while the independent probe's `C7e` fails: `FAIL C7e no shipped text file outside docs/validation/ carries a byte-order mark -> ["runtime-note.md"]`, exit 1.
*Recommendation (not applied — the installed tree is read-only for this lane):* add the BOM check to `test/encoding.test.mjs`, scoped the way the U+FFFD check is scoped.

**F3 (Out of scope) — the installed copy is newer than the canonical, and the guard says so by design.**
The installed `prompt-overlay.md` is 34,256 B against the canonical's 33,180 B; the guard's `Self` mode prints `canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)` and `RESULT: CLEAN … the canonical half and the craft files are skipped by design`. The canonical half of the relation belongs to another lane; this lane only records that the installed copy's own self-check is clean (27 passed / 0 failed / 2 skipped).

**F4 (Out of scope) — the refusal reports the shipped suite covers are wider than the ones this lane probes.**
The installed copy reports three refusals — a refused **tool** (`reportRefusedRegistration`, `index.js:972`), a refused **skill** (`reportRefusedSkill`, `index.js:989`) and a refused **command** (`reportRefusedCommand`, `index.js:1006`). The independent probe asserts the tool path (`C3a`–`C3c`); the skill and command paths are asserted only by the shipped suite's scenarios K and M (both green in the shipped run). Those two paths were not re-proved by an injected defect here, because the V2-06 check names "the refused-registration report" once and the shipped suite already covers all three.

## 6. Checks that could not fail — and the void runs

Recorded because a check that passes whatever happens is not verification, and because two of my own runs were void:

1. **The first mutation driver was void.** It did the surgery in PowerShell (`Get-Content -Raw` → `Set-Content`), which re-encoded the em dash in `index.js` as the U+9225 mojibake signature and broke the capability block in the same file. Four of the eight proofs in that run therefore carried failures that came from the tool, not from the injected defect (`FAIL C7c … -> ["index.js"]`, `FAIL C4a/C4b … -> false`). That run is void and is not quoted above; the proofs in section 4 were produced by the Node driver, in which every byte that is not the defect is untouched. The probe's own mojibake check is what exposed the damage — it failed on the driver's output.
2. **The probe's first run had two probe bugs**, both fixed before the proofs: the note's section title was captured across a line break (`"Swarm\nOrchestration"`), and the encoding walk joined an absolute path onto an absolute path. The first run's `C1b`/`C1f` failures were the probe's fault, not the bundle's.
3. **The probe's first encoding scope was wrong** and was corrected: it failed on U+FFFD inside `docs/validation/` and on BOMs. The shipped guarantee documents U+FFFD under `docs/validation/` as quoted evidence, and a BOM is not part of it, so the scope was split: U+FFFD and BOM are hard failures outside `docs/validation/` (`C7b`, `C7e`), and the three BOM files under `docs/validation/` are reported as an INFO line and as finding F1.

## 7. Targets not covered

- **The client half.** `client.js` and its suite (`client-registration.test.mjs`, 10 checks) are green in the shipped run; no independent probe was written for them — the client half needs the web app, not a host model.
- **The note's own claims against the host inventory.** The shipped `host-surface.test.mjs` (17 checks, "host asar = ran") asserts that the note names every model-facing tool the host ships; I read its result but did not re-derive the inventory (that was task-54's work item, already reported).
- **The refusal paths for skills and commands** — see finding F4.
- **The canonical half of the drift guard** — skipped by design in `Self` mode (finding F3).
- **The behaviour under a real GUI session.** Everything here runs against the shipped code in Node, against the host's own cordis extracted from `D:\software\dsh\resources\app.asar` (the shipped suite's host-runtime arm) and against the bundle's local host model (my probe). No browser session was opened.
- **Per-tool parameter schemas** of the host's tools, and the host's runtime plugin registry.
- The probe does not prove that the bundle's *lists* are complete — only that what they name arrives intact and that what the shipped text promises arrives. Completeness of `WORKER_SKILL_SECTIONS` and of the craft-skill registration list is asserted by the shipped suites (`render-prompt`: "the worker: the assignment contract body is in it" / "the matching section body is in it" / "the handover section body is in it"; `skill-stamp`: 108 checks), which are green in the shipped run.

## 8. State of the trees

The installed tree was read only. Its three files this lane touched most keep the mtime of the install, which is before this lane's first read:

```
2026-11-26 14:32:36  76830  index.js
2026-11-26 14:32:36  24038  runtime-note.md
2026-11-26 14:32:36  34256  prompt-overlay.md
```

All injections lived in `%TEMP%\dsh-campaign2-rf\mut\` and were deleted afterwards. The reference tree was not written to either: `git status --porcelain` in `D:\project\dsh-plugins\dsh-swarm-workflow` prints `?? .agents/` only. `D:\project\lazible-jcode\config` was not touched. No commit, no push, no install, no network.

## 9. Conclusion

The behaviours the plugin ships still hold on the installed copy: its own suite is green (11 suites, 739 checks, exit 0) and eight independent probes re-assert the eight behaviours V2-06 names, each of them failing when its defect is injected and passing when it is not. Two non-blocking findings (a byte-order mark in three documentation artefacts; the shipped encoding guarantee having no BOM rule at all) and two out-of-scope notes (the installed copy is newer than the canonical, and two refusal paths are covered by the shipped suite only). The targets listed in section 7 were not covered and are named there.
