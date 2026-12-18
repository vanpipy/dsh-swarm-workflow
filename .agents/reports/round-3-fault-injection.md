# Round 3 — fault injection (V-04)

**Requirement:** `task-24` / V-04 (durable copy: `.agents/requirements/verification-campaign.md:40-44`).
**Lane:** `skill-lane` (tester). **Date:** 2026-11-26. **Bundle:** `D:\project\dsh-plugins\dsh-swarm-workflow`.

Every check in this bundle had only ever been observed green. This round breaks the bundle on purpose, once per check class, in throwaway copies, and records whether the intended check catches the defect. A copy that still passes is reported as a finding, not smoothed over.

---

## 1. Method and the constraints it honours

- The live bundle was **never mutated**. Every injection happened in a copy under `$env:TEMP\dsh-campaign-r3\<case>\` (`C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r3\`), made with `robocopy` excluding `.git` and `.agents`. All copies and the scratch root were deleted after the campaign (§7).
- The canonical repo `D:\project\lazible-jcode` was **read-only**. The one case that needed a different canonical revision used a clone (`git clone --no-hardlinks`) inside the scratch root, and the guard was pointed at it with `--canonical`.
- No commit, no dependency, no network.
- Node was not on PATH; `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin` was prepended to `$env:Path` for every run.
- The only file written inside the bundle is this report.
- The live tree's `git status --porcelain` was snapshotted before the first injection and compared after the last: **25 lines before, 25 lines after, `Compare-Object` reports no difference** (§7).

### Baseline, confirmed once before any injection

| command | result | exit |
|---|---|---|
| `node test/run.mjs` | `ALL SUITES PASSED (7)` | 0 |
| `node tools/check-policy.mjs` | `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted \| canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b` + `passed: 37   failed: 0   not comparable: 0   skipped: 0` | 0 |

---

## 2. Per-case table

`NOTHING FAILED` means the broken copy still exited green — a Material finding in its own right.

| # | check class | defect injected | copy | command | exit | failing check label (verbatim) |
|---|---|---|---|---|---|---|
| 1a | composed-view section-set comparison | `composeCoordinatorPrompt` drops the `## 8.` heading from the overlay it hands the view | `c1a-view-loses-section` | `node test/render-prompt.test.mjs` | 1 | `FAIL  coordinator: the view carries exactly the sections of the files it is composed from -> missing: 8. Verification and Review Discipline` |
| 1b | same class, the other way | `prompt-overlay.md` section 8 deleted; `runtime-note.md` still promises sections 1–11 | `c1b-overlay-loses-section` | `node test/render-prompt.test.mjs` | 1 | `FAIL  coordinator: the policy in the view has every section the note says it has -> the policy in the view is missing section 8` and `FAIL  worker: the policy in the view has every section the note gives a worker -> the policy in the view is missing section 8` |
| 2 | worker cut | `WORKER_OVERLAY_CUT` moved from `'12. Swarm Orchestration'` to `'11. Policy and Tool Boundaries'` | `c2-worker-cut` | `node test/render-prompt.test.mjs` | 1 | `FAIL  worker: the bundle cuts the policy where the note says the Coordinator takes over -> the bundle cuts the policy at "11. Policy and Tool Boundaries", the note gives the Coordinator section 12 "Swarm Orchestration"` (plus `FAIL  worker: the policy in the view has every section the note gives a worker -> the policy in the view is missing section 11`, plus `FAIL  worker: the note comes first, then the policy, then the skill`) |
| 3 | registry throws | the registration `catch` no longer calls `reportRefusedRegistration` — the refusal is swallowed | `c3-registry-refusal` | `node test/gating.test.mjs` | 1 | `FAIL [host runtime] J the refusal is reported -> false (expected true)` and `FAIL [local model] J the refusal is reported -> false (expected true)` |
| 4 | host-arm skip semantics | every hardcoded host root points at a path that does not exist (host not findable) | `c4-host-arm-skip` | `node test/gating.test.mjs` | 0 | *nothing failed — this class asserts behaviour, not a defect.* The suite printed `host runtime: NOT FOUND - the [host runtime] arm is SKIPPED, not passed` and its final line was `ALL CHECKS PASSED - host runtime arm: SKIPPED (no host runtime found on this machine)` — the arm is named **SKIPPED**, never *passed* |
| 5 | README truth checks | a paragraph claiming byte-for-byte shipping, naming no record | `c5-readme-claim` | `node test/method.test.mjs` | 1 | `FAIL  inventory: the README claims no unmodified shipping of the shipped text -> 1 paragraph(s) claim unmodified shipping without naming docs/host-adaptation.md` |
| 6 | craft neutrality | `shared.md` names "Jcode" | `c6-craft-jcode` | `node test/method.test.mjs` | 1 | `FAIL  craft: shared.md names no surface of another host -> it names \bJcode\b` |
| 7 | guard stale-hash detection | `prompt-overlay.md` §2.2.2 body edited (`soft default of 45 tool calls` → `44`), record not refreshed | `c7-stale-hash` | `node tools/check-policy.mjs` | 1 | `FAIL    prompt-overlay.md :: 2.2.2 Tool-Call Budgets  the record is out of date: the bundle section changed since it was recorded (recorded CF95C15F4C644846EDAB89D6031D294C86373C1520AAB2C9918CE2371BCB714D, now 14EDF5B20FEF677EB124E5B6F932E812698BD3FD58A31FA859F7DCAA80D4010D)` |
| 8 | guard surfaces rule | record row `2.2.5 Bounding the Verification Phase` claims surface `todo_write`, which its passage and reason never name | `c8-surfaces-row` | `node tools/check-policy.mjs` | 1 | `FAIL    prompt-overlay.md :: 2.2.5 Bounding the Verification Phase  surface 'todo_write' is named in neither the passage nor the reason` |
| 9 | guard canonical-moved detection | the canonical clone's HEAD moved to `1ad9417` (the record pins `f301fe0`) | `c9-canonical-moved` + `canonical-copy` | `node tools/check-policy.mjs --canonical <scratch>\canonical-copy` | 1 | `FAIL  the canonical revision  the canonical has moved: the record pins f301fe05eecf69b41913efe00b6f3a33b1c2af1b, the canonical's HEAD is 1ad9417532b43fb70e4ebb190df881e559452db7` |
| 10 | guard craft comparison | `shared.md` body changed (a sentence added) | `c10-craft-body` | `node tools/check-policy.mjs` | 1 | `FAIL  swarm-craft-shared  (shared.md vs SKILL.md)  body differs after the D-C3 rewrite table` |
| 11 | encoding | `docs/host-adaptation.md`: the 4 em dashes restored to the byte sequence `e9 88 a5 3f` | `c11d-mojibake-exact` | `node test/run.mjs` | **0** | **NOTHING FAILED** — `ALL SUITES PASSED (7)` |

**Note on class 2.** The board wording is "move/rename the cut heading in prompt-overlay.md". The cut itself is the constant `WORKER_OVERLAY_CUT` in `index.js:98`; renaming the overlay's heading would test a different defect (a renamed section) than the one the class names (the cut moved to another section). The constant was moved, so the defect is the cut's new position, and both intended checks — the worker section set and the cut position — broke, while the untouched coordinator checks stayed green.

### Companion probes (same class, different file) — they bound finding F-01

| probe | defect | copy | command | exit | outcome |
|---|---|---|---|---|---|
| 11b | invalid UTF-8 (`e9 28`) appended to `docs/host-adaptation.md` | `c11b-invalid-record-utf8` | `node test/run.mjs` | 0 | **NOTHING FAILED** |
| 11c | invalid UTF-8 (`e9 28`) appended to `prompt-overlay.md` | `c11c-invalid-overlay-utf8` | `node tools/check-policy.mjs` | 1 | caught, but as a gap: `GAP   prompt-overlay.md  the bundle file could not be read: Exception calling "GetString" with "1" argument(s): "Unable to translate bytes [E9] at index 34216 from specified code page to Unicode."` — summary `passed: 26   failed: 0   not comparable: 1   skipped: 0` |
| 11e | the same mojibake bytes in `prompt-overlay.md` | `c11e-mojibake-overlay` | `node tools/check-policy.mjs` | 1 | `FAIL    prompt-overlay.md :: 1. Mission and Ownership  unrecorded adaptation: the section differs from the canonical and the record does not list it` |
| 11f | the same mojibake bytes in `skills/swarm-engineering/shared.md` | `c11f-mojibake-craft` | `node tools/check-policy.mjs` | 1 | `FAIL  swarm-craft-shared  (shared.md vs SKILL.md)  body differs after the D-C3 rewrite table` |
| 11g | the same mojibake bytes in `README.md` | `c11g-mojibake-readme` | `node test/run.mjs` | 0 | **NOTHING FAILED** — `ALL SUITES PASSED (7)` |

---

## 3. Findings

### F-01 — MATERIAL — encoding damage in `docs/host-adaptation.md` and `README.md` is invisible to every check

**Evidence.** In `c11d-mojibake-exact` the byte sequence `e9 88 a5 3f` was verified present at **4 sites** of `docs/host-adaptation.md` (the file still decodes as **valid UTF-8**, which is why nothing noticed). `node test/run.mjs` → `ALL SUITES PASSED (7)`, exit 0. In `c11b-invalid-record-utf8` the *invalid* bytes `e9 28` were appended to the same file; the full suite still returned exit 0. In `c11g-mojibake-readme` the same mojibake in `README.md` also returned exit 0.

**Why it matters.** The bundle's only encoding detection is "is this file valid UTF-8", and it runs over the files the guard compares by hash (`tools/check-policy-sync.ps1:103`, a strict `UTF8Encoding($false, $true)` read). Two shipped text files are compared by no hash at all: the record's markdown twin (`docs/host-adaptation.md`, written only by the Refresh path at `tools/check-policy-sync.ps1:819-836`) and `README.md`. Encoding damage in those two is therefore undetectable by construction — the exact failure the fix round repaired can return silently. The contrast is proven by the probes: the same bytes in `prompt-overlay.md` (11e) and `shared.md` (11f) are caught, in `docs/host-adaptation.md` and `README.md` they are not.

**Note on the byte sequence.** The lead's brief described `e9 88 a5 3f` as "U+95F5 + '?'". `U+95F5` is `e9 97 a5`; `e9 88 a5` is `U+9205`. The first attempt injected `U+95F5` and was re-run with the literal bytes `e9 88 a5 3f` (verified by a byte-level scan) so the case reproduces the historical damage exactly. The conclusion is the same either way: both are valid UTF-8, so both pass the strict read.

### F-02 — NON-BLOCKING — a bundle file the guard cannot read is counted as a gap, not a failure

**Evidence.** `c11c`: `GAP   prompt-overlay.md  the bundle file could not be read: …` and the summary line `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted … passed: 26   failed: 0   not comparable: 1   skipped: 0` — exit code 1, but the text reads "0 drifted" and "failed: 0". A reader who scans the summary rather than the exit code reads it as a clean run.

### F-03 — NON-BLOCKING — `tools/check-policy.mjs` silently ignores an argument it does not recognise

**Evidence.** The first case-9 attempt passed the flag as one argument (`"--canonical <path>"`); the wrapper ignored it, ran the guard against the record's canonical (`D:\project\lazible-jcode`, printed in its own header) and exited **0** — a green run against a different canonical than the caller asked for. The correct invocation is two arguments: `node tools/check-policy.mjs --canonical <repo>`. A mistyped or misquoted path yields a silent pass rather than an error.

### F-04 — NON-BLOCKING — a skipped arm still prints a line that starts with "ALL CHECKS PASSED"

**Evidence.** `c4`: the final line is `ALL CHECKS PASSED - host runtime arm: SKIPPED (no host runtime found on this machine)`. The requirement ("the final line must name the arm as SKIPPED — never as passed") is met, and the suite also prints `host runtime: NOT FOUND - the [host runtime] arm is SKIPPED, not passed`. But a reader who greps for `PASSED` sees the suite as passed without reading the suffix. On the same machine, with the host present, the same line reads `ALL CHECKS PASSED - host runtime arm: ran (D:\software\dsh\resources\app.asar)`.

### What the round found healthy

Ten of the eleven classes failed loudly, with the intended check as the one that failed, and the isolation was clean: in case 3 the refused tool still was not registered and the other two primitives still registered (`PASS J the refused tool is not registered`, `PASS J the other primitives still register`) — only "the refusal is reported" broke. In cases 7, 8 and 10 the guard failed exactly the mutated row and reported `passed: 35/35/36   failed: 2/2/1` with `0 drifted` on the untouched files. Case 2 additionally broke the order check, because moving the cut changes where the policy ends.

---

## 4. Requirement matching

| requirement | verdict | evidence |
|---|---|---|
| **task-24 / V-04** — one injection per check class, each with the defect, the copy, the command, the exit code and the name of the check that failed; each injection reverted or the copy deleted | **met, with one class that did not discriminate** | all eleven classes of V-04's list were injected (§2): 10 failed loudly with the intended check named; **case 11 (encoding) left the broken copy green** — reported as F-01, not as a pass; every copy was deleted (§7) |
| **task-24 / V-04, "the encoding check (restore a mojibake byte sequence)"** | **not met by the bundle's checks** | `c11d-mojibake-exact`: `node test/run.mjs` → `ALL SUITES PASSED (7)`, exit 0 — F-01 |
| **task-24 / V-04, "the registry-throws path (a registry that throws must be reported, not swallowed)"** | **met** | `c3`: `FAIL [host runtime] J the refusal is reported -> false (expected true)` and `FAIL [local model] J the refusal is reported -> false (expected true)`, exit 1 |
| **task-24 / V-04, "the host-arm skip semantics (no host found must print *skipped*, never *passed*)"** | **met** | `c4`: `host runtime: NOT FOUND - the [host runtime] arm is SKIPPED, not passed`; final line `ALL CHECKS PASSED - host runtime arm: SKIPPED (no host runtime found on this machine)`; exit 0 |
| **shared constraint 2** — the live bundle tree is not mutated by a test lane; every injection happens in a throwaway copy the lane deletes afterwards | **met** | §7: the scratch root and all 15 copies were deleted; the live `git status --porcelain` is identical before and after |
| **shared constraint: the canonical repository is read-only** | **met** | only a `git clone --no-hardlinks` copy inside the scratch root was moved; `git -C canonical-copy checkout --detach 1ad9417`; the original was never written to |

---

## 5. What I did not cover

- **Only the checks listed in the lead's eleven classes.** I did not fault-inject the remaining bundle checks (`test/swarm-tools.test.mjs`, `test/skill-stamp.test.mjs`, `test/verbatim.test.mjs`, the README's guard-description and record-naming checks, the §2.2.4/§2.2.5 threshold logic, the brief-contract checks). The round answers "does each of these eleven classes discriminate", not "does every check in the bundle discriminate".
- **Case 11 was probed in five files, not the whole bundle.** Files other than the four probed (policy, craft, record `.md`, README) were not given mojibake.
- **The guard's Refresh mode was never run** (`-Mode Refresh`): it writes the record, so it was out of scope for a test lane.
- **The `docs/validation/audit-rounds/*` historical records were not scanned** for encoding damage; the round's target list did not include them.
- **No case exercised the guard against a canonical copy whose *content* differs at the pinned revision** — only a moved HEAD (case 9). The `canonicalPath`/`canonicalSha256` comparison for a rewritten canonical is untested by this round.
- **The `swarm_task` refusal path was not injected separately**; case 3 covers the single `register` throw that scenario J already stages.
- **Timing/ordering**: every case was run once, except the guard cases 7–10, which are deterministic by construction (hash comparison). No case was run twice to show determinism (that was V-02's job).
- The first case-9 attempt (a mis-quoted `--canonical` argument) is reported as F-03 rather than as a case result; the case was then re-run with the correct two-argument form.

---

## 6. Files read for this round (target list)

`.agents/requirements/verification-campaign.md` · `test/run.mjs` · `test/render-prompt.test.mjs` · `test/gating.test.mjs` · `test/method.test.mjs` · `test/verbatim.test.mjs` · `index.js` · `tools/check-policy-sync.ps1` · `tools/check-policy.mjs` · `docs/host-adaptation.json` · `README.md` · `skills/swarm-engineering/shared.md` · `test/lib/host-cordis.mjs` · `prompt-overlay.md` · `docs/host-adaptation.md` · `runtime-note.md` (via the suites' own parsing).

**Target-set changes** (paths outside the lead's list, read and named here rather than read silently): `prompt-overlay.md`, `docs/host-adaptation.md` — both are the injected artefacts of cases 7, 11 and the companion probes, and both are inspected through the guard's own output rather than read wholesale; `runtime-note.md` — read only as the suites parse it, to confirm the note's promise of "sections 1 to 11"; `docs/host-adaptation.json` was read in full (it is in the list).

## 7. Cleanup and the live-tree proof

- All 15 copies, the `canonical-copy` clone, the injected script and the captured logs were deleted: the scratch root `C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r3` is gone.
- `git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain` — **25 lines before the campaign, 25 lines after, `Compare-Object` reports no difference**. The 25 modified paths are other lanes' work, untouched by this round.
- The only file written inside the bundle is this report.
