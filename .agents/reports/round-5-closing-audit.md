# Round 5 — closing audit of the adjusted diff (V-06)

**Requirement audited against:** `V-06` — `.agents/requirements/verification-campaign.md:52-56` (the durable copy; it wins over any wording in the brief):

> every finding the campaign produces must be evaluated (fixed, accepted with a reason, or rejected with a reason), the fixes must land, and the whole matrix must then be re-run against the adjusted tree … A fix that turns a red check green by weakening the check is a regression, not a fix.

Its check clause requires the closing audit to *"state that no fix weakened a check, with the file:line evidence for each fix"*.

**Bundle:** `D:\project\dsh-plugins\dsh-swarm-workflow` — git repo, branch `main`, HEAD `765390313854f23e2fde07a552a91c55e70f3670`. Every campaign change (fix round **and** adjustments) is **uncommitted** in the working tree. There is therefore no VCS boundary between "the fix round" and "the campaign's adjustments"; the attribution below comes from the campaign's own disposition record `.agents/decisions/2026-11-26-campaign-findings-dispositions.md` (read in full) plus the per-round reports.

**Canonical:** `D:\project\lazible-jcode` — READ-ONLY. Verified untouched: `git -C D:\project\lazible-jcode status --porcelain` → empty; HEAD `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` (the revision the record pins). A **clone** of it was used wherever a scenario needed a canonical.

**Environment:** Windows PowerShell 5.1; Node **v24.21.0** (`node --version`), not on PATH — `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin` prepended to `$env:Path` in every shell. npm is not installed. The host runtime is the packed `D:\software\dsh\resources\app.asar`.

**Method.** Every injection experiment ran in a throwaway copy under `$env:TEMP` (the bundle minus `.git`, `node_modules`, `.agents`, copied with `robocopy`), with the copy as the process working directory. **No bundle file was modified by this audit**: `git status --porcelain` in the live bundle reads 29 entries before and after this audit (23 ` M` + `?? docs/host-adaptation.json` + `?? docs/host-adaptation.md` + `?? test/encoding.test.mjs` + `?? test/lib/asar.mjs` + `?? tools/` + `?? .agents/`), identical to the list this audit started from. Nothing was committed.

**How to read this report.** Every claim marked **[executed]** was produced by a command whose output and exit code are quoted below. Every claim marked **[read]** comes from reading the source and could not be exercised here; each is named again in *Not covered*. Per the brief: *SKIPPED is never PASSED*, and a proof is only cited when it was actually run.

---

## 0. Baseline of the adjusted tree **[executed]**

```
> node --version
v24.21.0
> node test/run.mjs
RUNNER_EXIT=0
SUITE CHECKS: 153   (render-prompt.test.mjs)
SUITE CHECKS: 175   (method.test.mjs)
SUITE CHECKS: 79    (swarm-tools.test.mjs)
SUITE CHECKS: 93    (gating.test.mjs)
SUITE CHECKS: 45    (verbatim.test.mjs)
SUITE CHECKS: 108   (skill-stamp.test.mjs)
SUITE CHECKS: 4     (encoding.test.mjs)
SUITE ARM: host runtime = ran (D:\software\dsh\resources\app.asar)
ALL SUITES PASSED (8 suites, 657 checks)
```

```
> node tools/check-policy.mjs
GUARD_CHECK_EXIT=0
  policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b | working tree: clean
  passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed

> node tools/check-policy.mjs --self
GUARD_SELF_EXIT=0
SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
  passed: 27   failed: 0   not comparable: 0   skipped: 2
RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are skipped by design
```

**37 Check comparisons and 27 Self comparisons are still all made** — the same numbers the campaign recorded before its adjustments (`round-1-determinism.md:21,28,53`; `round-2-environment.md:53,67`). A copy of the tree reproduces the same result (`COPY_RUN_EXIT=0`, `ALL SUITES PASSED (8 suites, 657 checks)`; guard `passed: 37   failed: 0   not comparable: 0   skipped: 0`).

---

## (a) The adjusted diff, file by file

`git status --porcelain` + `git diff --numstat` (HEAD `7653903`): **23 modified**, **6 untracked paths**, `23 files changed, 2860 insertions(+), 1086 deletions(-)`.

| file | ± | what the change does |
|---|---|---|
| `README.md` | 109/46 | The bundle's own description. The fix round replaced the "byte for byte"/"nothing is rewritten" claims with the record-based wording, named the three test beds, listed every craft section and corrected the guard description; the campaign corrected the packaging claim (audit M-1). |
| `docs/validation/README.md` | 2/2 | The validation record's own README; aligned with the campaign's packaging wording. |
| `index.js` | 195/47 | The plugin runtime: exports `WORKER_OVERLAY_CUT` / `WORKER_SKILL_SECTIONS` (so the suite derives the worker's share from the bundle), waits for the tools registry, **reports** a refused tool / refused skill / failed skill-sync instead of swallowing them, and keeps prompt composition total. |
| `package.json` | 4/3 | `files` now ships `docs/` and `tools/`; the description names the record — the basis of the new package-shipping check. |
| `prompt-overlay.md` | 416/340 | The user's policy as adapted to this host; the campaign added `job_list` to the §2.2.2 coordination-call exemption list (audit M-2). |
| `runtime-note.md` | 55/36 | The note injected into every prompt; the campaign added `job_list` to the coordinator's surface list (audit M-2). |
| `skills/swarm-engineering/developer.md` | 2/1 | The developer's craft; §0 wording aligned with the other four language files. |
| `skills/swarm-engineering/languages/go.md` | 1/1 | The Go §0 framing (audit F-22). |
| `skills/swarm-engineering/languages/rust.md` | 6/3 | The Rust §0 framing + the example (audit F-22). |
| `skills/swarm-engineering/languages/typescript.md` | 4/3 | The TypeScript §0 gained the "A brief names the piece" clause — **the exact defect the independent audit found** (audit F-22). |
| `skills/swarm-engineering/shared.md` | 9/5 | The shared craft: the five-file inventory wording and the §4 "when the repository is not Python" wording. |
| `skills/swarm-engineering/swarm-engineering.md` | 602/434 | The process skill: the §14 headings, the "Coordinator" naming, the references to the nine craft skills. |
| `skills/swarm-engineering/tester.md` | 4/3 | The tester's craft: the cross-reference to where the review smells live. |
| `swarm-prompt.md` | 131/62 | The delegation briefing: the coordinator-only preamble, the delegation surfaces list (now compared by a check). |
| `test/gating.test.mjs` | 233/18 | Scenarios G/H/I (cold-boot registration), J (a throwing tool registry) and the campaign's new **K** (a refused skill). |
| `test/lib/host-cordis.mjs` | 116/31 | Resolves the host's **packed** `app.asar`, extracts `@deepseek-ai/cordis` + `cosmokit` into the OS temp dir, imports the extracted `lib/index.js`, and reports a **stable** module id (campaign task-29 / N-1). |
| `test/method-report.md` | 7/0 | A banner on the dated report marking it superseded (historical body untouched). |
| `test/method.test.mjs` | 465/5 | The inventory/claim checks: §7 "the README tells the truth", §8/§9 the coordination-call exemption list, §10 "the package ships what an install needs", and the five-language §0 check. |
| `test/render-prompt.test.mjs` | 351/39 | The composed-view checks: **section-set / mapping** comparisons derived from the sources and from the bundle's own cut, replacing the literal endpoint pins. |
| `test/run.mjs` | 71/2 | The runner (was 51 lines): runs 7 suites + the policy self-check, counts the checks, reports a skipped arm as *not verified*, and exits non-zero on any failure. |
| `test/skill-stamp.test.mjs` | 4/0 | The stamp checks + the `SUITE CHECKS:` line the runner parses. |
| `test/swarm-tools.test.mjs` | 1/0 | The `SUITE CHECKS:` line. |
| `test/verbatim.test.mjs` | 72/5 | The verbatim / Jcode-token checks + the `SUITE CHECKS:` line. |
| `docs/host-adaptation.json` | new | The adaptation record: 24 recorded sections with `canonicalSha256`, `bundleSha256`, `reason`, `surfaces[]`. |
| `docs/host-adaptation.md` | new | The human-readable twin of the record. |
| `test/encoding.test.mjs` | new | The campaign's encoding suite: scope, UTF-8 validity, U+FFFD outside `docs/validation/`, the U+9225 mojibake signature. |
| `test/lib/asar.mjs` | new | The packed-asar reader (header pickle → JSON tree → subtree extraction), Node stdlib only. |
| `tools/check-policy-sync.ps1` | new | The drift guard: per-section comparison against the canonical, the **BLOCK** bucket, exit codes 0/1/2, the canonical revision **and working-tree** checks, the craft-file comparison, the `L-03` repair rule. |
| `tools/check-policy.mjs` | new | The wrapper: `--self` / `--canonical` / `--help`, the unknown-argument refusal (exit 2), the PowerShell search order. |
| `.agents/` | new (untracked) | The requirement set, the decisions and the reports — the audit trail, not shipped code. |

---

## (b) The checks that existed before the campaign

The pre-campaign check inventory is recovered from the campaign's own pre-adjustment reports (`round-1-determinism.md` → 7 suites + the self-check; `round-3-fault-injection.md` → 11 injected classes; `round-4-guard-failures.md` → 9 guard states; `audit-fix-round.md` → its mutation battery). For every one of them the **same injection was re-applied to the adjusted tree** in a throwaway copy. A check that was deleted, weakened or made unreachable would be a **BLOCKING** finding.

**Pre-campaign suite checks — all still present and still discriminating [executed]**

| pre-campaign check | how it is proven to still discriminate on the adjusted tree | result |
|---|---|---|
| composed coordinator view = the sections of its sources (`render-prompt.test.mjs:348`) | S1: index.js truncates the coordinator view to §8 → `FAIL  coordinator: the view carries exactly the sections of the files it is composed from -> missing: 8. Verification and Review Discipline \| missing: 8.1 Verification \| … \| missing: 12.10 Completion Criteria` | EXIT=1, `3 CHECK(S) FAILED` |
| the policy in the view has every section the note says (`:353`) | S2: §8 deleted from `prompt-overlay.md` → `FAIL  coordinator: the policy in the view has every section the note says it has -> the policy in the view is missing section 8` and the worker twin | EXIT=1, `2 CHECK(S) FAILED` |
| the worker cut is where the note says the Coordinator takes over (`:388`) | S3: `WORKER_OVERLAY_CUT` moved to `'11. Policy and Tool Boundaries'` → `FAIL  worker: the bundle cuts the policy where the note says the Coordinator takes over -> the bundle cuts the policy at "11. Policy and Tool Boundaries", the note gives the Coordinator section 12 "Swarm Orchestration"` | EXIT=1, `3 CHECK(S) FAILED` |
| the worker's view carries exactly its sections (`:369`, `:374`) | S2 and S3 above (`FAIL  worker: the policy in the view has every section the note gives a worker -> the policy in the view is missing section 8` / `… section 11`) | EXIT=1 |
| a refused tool is reported, not swallowed (`gating.test.mjs:256`, scenario J) | S4: `reportRefusedRegistration(definition.name, error)` → `void error` → `FAIL [host runtime] J the refusal is reported -> false (expected true)` + `FAIL [local model] J the refusal is reported -> false (expected true)` | EXIT=1, `2 CHECK(S) FAILED` |
| the craft files name no surface of another host (`method.test.mjs`) | M1: `jcode` appended to `shared.md` → `FAIL  craft: shared.md names no surface of another host -> it names \bjcode\b` | EXIT=1 |
| the README claims no unmodified shipping (`method.test.mjs:629-644`) | S6: the byte-for-byte sentence restored → `FAIL  inventory: the README claims no unmodified shipping of the shipped text -> 1 paragraph(s) claim unmodified shipping without naming docs/host-adaptation.md` | EXIT=1 |
| the README describes the guard as a section-by-section comparison (`:652`) | M3a: `hash`→`byte` in the guard-description paragraph → `FAIL  inventory: the README describes the drift guard as a section-by-section comparison -> the guard description names no recorded hash` | EXIT=1 |
| the README states the number of test beds the record names (`:669/:680`) | M4: `three`→`two` → `FAIL  inventory: the README states the number of test beds the validation record names -> the README states 2 and 2 test beds; the record names 3` | EXIT=1 |
| the README's craft index names every section of the craft files (`:760`) | F5: the index entry `1 how to use this file` → `1 how to employ this file` → `FAIL  inventory: the README craft index names every section of the craft files it lists -> the index does not name developer.md: How to use this file; tester.md: How to use this file; reviewer.md: How to use this file` | EXIT=1 |
| the guard: the record is out of date (stale hash) | G6a: 24 `bundleSha256` values prefixed `DEADBEEF` → `FAIL    prompt-overlay.md :: 2.2.2 Tool-Call Budgets  the record is out of date: the bundle section changed since it was recorded (recorded DEADBEEF0F9AF31F…, now 0F9AF31F…)` (×10) | EXIT=1 |
| the guard: a renamed heading needs a `canonicalHeading` | G6b: `### 2.2.2 Tool-Call Budgets` → `### 2.2.2 Tool-Call Budgets (edited)` → `FAIL    prompt-overlay.md :: 2.2.2 Tool-Call Budgets  the record names a section the bundle does not have (a renamed heading needs a canonicalHeading in the record)` | EXIT=1 |
| the guard: an unrecorded adaptation is drift | G7: §8's heading renamed → `FAIL    prompt-overlay.md :: 8. Verification and Review Discipline  unrecorded adaptation: the section differs from the canonical and the record does not list it` | EXIT=1 |
| the guard: the craft files are compared | G9: `typescript.md` edited → `FAIL  swarm-craft-typescript  (typescript.md vs SKILL.md)  body differs after the D-C3 rewrite table` (`passed: 36   failed: 1`) | EXIT=1 |
| the guard: the passage names a surface the record does not list | G10′: the record's §2.2.2 `surfaces` list loses `job_list` → `FAIL    prompt-overlay.md :: 2.2.2 Tool-Call Budgets  the passage names 1 surface(s) the record does not list: job_list` | EXIT=1 |
| the guard: a fabricated surface is refused | G11′: the record lists `not_a_real_surface` → `FAIL    prompt-overlay.md :: 2.2.2 Tool-Call Budgets  fabricated surface 'not_a_real_surface': it is not a host surface name` | EXIT=1 |
| the guard: the canonical revision is pinned | G3: an empty commit in the clone → `FAIL  the canonical revision  the canonical has moved: the record pins f301fe05…, the canonical's HEAD is 891c39a0…` (`passed: 36   failed: 1`) | EXIT=1 |
| the runner runs every suite and propagates a failure | S13: the README claim restored, then the whole runner → `SUITE FAILED: method.test.mjs (exit 1)`, `SUITE FAILED: policy self-check (exit 1)`, `2 of 8 SUITE(S) FAILED (657 checks executed)`; the string `ALL SUITES PASSED` **does not appear** | EXIT=1 |
| the host arm is reported as skipped, never as passed | the no-host run (below) | EXIT=0 but never "ALL SUITES PASSED" |

**Pre-campaign guard states — all still present and still failing [executed]**

| pre-campaign state (round-4 taxonomy) | adjusted tree | result |
|---|---|---|
| canonical missing | G1 | EXIT=1, `10 skipped (10 blocking: a required comparison was not made)`, `RESULT: NOT CLEAN - 0 failed, 0 not comparable, 10 skipped (10 blocking)` |
| canonical is not a git repo | G2 | EXIT=1, same shape |
| canonical HEAD moved | G3 | EXIT=1, `1 drifted`, `passed: 36   failed: 1` |
| canonical working tree dirty | G4 | EXIT=1, `| working tree: moved`, `passed: 37   failed: 1` — **this state was a silent pass before the campaign (round-4 F-1)** |
| the record is missing | G5 | EXIT=1, `1 not comparable, 10 skipped (10 blocking)` |
| the record's hash is stale | G6a | EXIT=1, 10 × `the record is out of date` |
| a heading was renamed | G6b / G7 | EXIT=1, the two distinct messages above |
| a craft file was edited | G9 | EXIT=1, `body differs after the D-C3 rewrite table` |
| the passage names an unrecorded surface | G10′ | EXIT=1, `the passage names 1 surface(s) the record does not list: job_list` |

**Pre-campaign encoding checks** — did not exist before the campaign (see (c)); the pre-campaign state was "nothing failed" (`round-3-fault-injection.md`, class 11: `ALL SUITES PASSED (7)`, exit 0).

**Runner focus (the brief's first bullet) [executed]**

- *Still runs every suite*: the baseline prints a `SUITE CHECKS:` line for all seven suites (153/175/79/93/45/108/4 = **657**) and the policy self-check as the eighth step. Every suite in the tree prints such a line (grep: `skill-stamp.test.mjs:244`, `encoding.test.mjs:164`, `method.test.mjs:928`, `swarm-tools.test.mjs:471`, `gating.test.mjs:536`, `verbatim.test.mjs:166`, `render-prompt.test.mjs:795`).
- *Still propagates a failing suite to a non-zero exit*: S13 → EXIT=1, `2 of 8 SUITE(S) FAILED (657 checks executed)`.
- *The "ALL SUITES PASSED (8 suites, N checks)" line cannot be printed when a suite failed*: S13 → the line is absent (`THE_LINE_ALL_SUITES_PASSED_APPEARS=False`).
- *… nor when an arm was skipped*: the no-host run → `ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (8 suites, 632 checks)` — the green phrase is replaced, not prefixed.

**The `[host runtime]` arm, with no host [executed]**

The copy's `test/lib/host-cordis.mjs` install roots were pointed at non-existent paths and `DSH_INSTALL_ROOT` / `DSH_HOME` were set to bogus values:

```
host runtime: NOT FOUND - the [host runtime] arm is SKIPPED, not passed
host runtime: looked at …\no-such-install\resources\app.asar, …\no-such-home\dsh\resources\app.asar, D:\no-such-host\resources\app.asar, C:\no-such-host\resources\app.asar
host runtime: set DSH_APP_ASAR or DSH_INSTALL_ROOT to point the suite at an installed host
SUITE ARM: host runtime = SKIPPED (no host runtime found on this machine)
HOST RUNTIME ARM SKIPPED - NOT VERIFIED (no host runtime found on this machine) - 68 checks passed, the host runtime was not exercised
ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (8 suites, 632 checks)
EXIT=0
```

Note the check count drops from 657 to **632**: the skipped arm's 25 checks are not counted as executed, and the word "PASSED" is not used for the arm.

---

## (c) The new checks — the defect each catches, and the observed behaviour with that defect present

Every row is an **executed** proof in a throwaway copy. The "defect" column names what the check exists to catch; the "observed" column is the literal output with that defect present.

| new check | defect it catches | observed with the defect present | exit |
|---|---|---|---|
| `test/encoding.test.mjs` — "every scanned file is valid UTF-8" | a file with an invalid byte (the pre-campaign gap: class 11 of round 3 failed nothing) | S10 (bytes `0xFF 0x41` appended to README.md): `FAIL  every scanned file is valid UTF-8 -> README.md (invalid byte at offset 23932)` | 1 |
| `test/encoding.test.mjs` — "no scanned file carries the replacement character U+FFFD outside docs/validation/" | a replacement character introduced into a shipped file | S11 (U+FFFD appended to `docs/host-adaptation.md`): `FAIL  no scanned file carries the replacement character U+FFFD outside docs/validation/ -> docs/host-adaptation.md` | 1 |
| `test/encoding.test.mjs` — "no scanned file carries the em-dash mojibake signature (U+9225, the bytes e9 88 a5)" | the mojibake signature the fix round found | S12 (U+9225 appended to README.md): `FAIL  no scanned file carries the em-dash mojibake signature (U+9225, the bytes e9 88 a5) -> README.md` | 1 |
| `test/gating.test.mjs` scenario K — "the refusal is reported" / "a continuing refusal is reported once" / "the prompt still composes when a skill is refused" | a refused skill registration that leaves the skill half-registered, unreported, or breaks prompt composition (the old silent `catch { }`) | S5 (`reportRefusedSkill(...)` → `void error`): `FAIL [host runtime] K the refusal is reported -> false (expected true)`, `FAIL [host runtime] K a continuing refusal is reported once -> 0 (expected 1)`, `FAIL [local model] K the refusal is reported -> false (expected true)`, `FAIL [local model] K a continuing refusal is reported once -> 0 (expected 1)` | 1 |
| `test/method.test.mjs` — "every language file's section 0 names the piece, the example and the closing sentence" | a language file whose §0 does not carry the "A brief names the piece" clause (the audit's F-22) | S7: `FAIL  craft: every language file's section 0 names the piece, the example and the closing sentence -> typescript.md section 0 does not carry the "A brief names the piece" clause` | 1 |
| `test/method.test.mjs` — "the exemption list names every coordination surface the runtime note lists" | a coordination surface the note offers but the policy's exemption list does not name (the audit's M-2) | S8 (`job_list` removed from the exemption paragraph): `FAIL  inventory: the exemption list names every coordination surface the runtime note lists -> the exemption list does not name job_list` | 1 |
| `test/method.test.mjs` — "the package ships the record and the guard" | `package.json` no longer shipping `docs/` and `tools/`, so an install would lack the record and the guard (the substitute check for F-28) | S9: `FAIL  inventory: the package ships the record and the guard -> the package does not ship docs/host-adaptation.md, docs/host-adaptation.json, tools/check-policy-sync.ps1` | 1 |
| guard: the `BLOCK` outcome kind | a comparison that **could not be made** counted as a pass | G1/G2/G5: `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 10 skipped (10 blocking: a required comparison was not made)` … `RESULT: NOT CLEAN - 0 failed, 0 not comparable, 10 skipped (10 blocking)` | 1 |
| guard: the canonical working-tree check | a dirty canonical silently passing (round-4 F-1) | G4: `| working tree: moved`, `passed: 37   failed: 1`, `RESULT: NOT CLEAN - 1 failed…` | 1 |
| guard: exit code 2 | an unusable guard invocation reading as success | `node tools\check-policy.mjs --bogus` → `the policy guard: unknown argument '--bogus'`; and `powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools\check-policy-sync.ps1 -Mode Check -Bundle <missing>` → `RESULT: NOT CLEAN - the guard could not run: the bundle tree is not there: C:\…\no-such-bundle` | 2 / 2 |
| guard rule `L-03` (the typescript §0 repair rule) | the typescript craft comparison silently drifting once the rule is gone | neutralising the `rx` text (syntax kept valid) → `DRIFT CHECK: 3 policy files, 9 craft files, 2 drifted, 0 not comparable, 0 skipped`, `passed: 35   failed: 2` | 1 |
| runner: the `SUITE ARM:` line and "ARM SKIPPED, NOT VERIFIED" | a skipped host arm reading as a green runtime | the no-host run above: `ARM SKIPPED, NOT VERIFIED - … - SUITES PASSED (8 suites, 632 checks)` | 0 (and never "ALL SUITES PASSED") |
| runner: the per-suite `SUITE CHECKS:` counts and the total | a suite that silently did not run leaving the total unverifiable (round-1 N-2 / round-2 F-R2-02) | the baseline reports 153+175+79+93+45+108+4 = 657 and `ALL SUITES PASSED (8 suites, 657 checks)`; the no-host run reports 632, i.e. the skipped arm's checks are not counted as executed | 0 |
| `test/lib/host-cordis.mjs` — the stable module id | the host-runtime line carrying a per-run random temp path (round-1 N-1: `host runtime: file:///C:/Users/leroy/AppData/Local/Temp/dsh-cordis-XocAmV/node_modules/@deepseek-ai/cordis/lib/index.js`, four different suffixes in four runs) | the adjusted tree prints `host runtime: ran (D:\software\dsh\resources\app.asar)` / `SUITE ARM: host runtime = ran (D:\software\dsh\resources\app.asar)` — the resolved host path, not a temp path | 0 |

---

## (d) Does the adjusted tree close the campaign's own findings?

| round / finding | disposition | closed by the adjusted tree? |
|---|---|---|
| **Round 1 (V-02)** N-1 — the stdout carries a per-run random temp path | fixed (task-29) | **Yes [executed]** — the host line is now the resolved asar path; the random suffix is gone. |
| **Round 1** N-2 — no total check count | fixed (task-29) | **Yes [executed]** — per-suite `SUITE CHECKS:` lines and `ALL SUITES PASSED (8 suites, 657 checks)`. |
| **Round 1** N-3 — positive observation (the guard's Check output is byte-stable) | — | **Still true [executed]** — the baseline counters `passed: 37   failed: 0   not comparable: 0   skipped: 0` are identical to the pre-campaign run (`round-1-determinism.md:53`). |
| **Round 2 (V-03)** F-R2-01 (Material) — an absent canonical counted under "not comparable" and the headline saying `0 drifted` without disclosing that ten comparisons were never made | fixed (task-28: the `BLOCK` bucket + a non-zero exit) | **Yes [executed]** — G1/G2/G5 now print `10 skipped (10 blocking: a required comparison was not made)` and `RESULT: NOT CLEAN …` with exit 1. The headline discloses the skipped comparisons. |
| **Round 2** F-R2-02 — no aggregate check count | fixed (task-29) | **Yes [executed]** — see N-2 above. |
| **Round 2** F-R2-03 — the no-host path was never observed | closed by the campaign's F-04 | **Yes [executed]** — the no-host run above. |
| **Round 2** F-R2-04 — the canonical half needs `git` on PATH | documented, unchanged | Still documented **[read]** — `GAP   the canonical revision  git rev-parse HEAD failed in … (is git on PATH? is it a git repository?)` is the unchanged wording; I exercised the not-a-repo state (G2), which prints that line. |
| **Round 2** scenarios (a) alt cwd, (b) minimal env, (e) no `pwsh` on PATH | not findings | **Not re-run [read]** — `test/run.mjs` and `tools/check-policy.mjs` still derive every path from `import.meta.url` (read) and the wrapper's shell search order is still `pwsh` → `powershell.exe` → `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe` (read). My own exit-2 proof ran the guard through that third candidate. |
| **Round 3 (V-04)** F-01 — the encoding class of injected defects failed nothing | fixed (task-29: the new `test/encoding.test.mjs`) | **Yes [executed]** — S10/S11/S12. |
| **Round 3** the other 10 injected classes | (the classes that already failed) | **Yes [executed]** — the same defects were re-injected against the adjusted tree: S1≡1a, S2≡1b, S3≡2, S4≡3, no-host≡4, S6≡5, M1≡6, G6a≡7, G10′≡8, G3≡9, G9≡10. Every one still fails loudly, and each failure names the check that caught it. |
| **Round 4 (V-05)** F-1 (Material) — a dirty canonical working tree was a silent pass | fixed (task-28) | **Yes [executed]** — G4, exit 1, `| working tree: moved`. |
| **Round 4** F-2 — exit code 2 was unreachable | fixed (task-28) | **Yes [executed]** — the wrapper refuses an unknown argument with exit 2; the guard's own "bundle tree is not there" path exits 2. |
| **Round 4** F-3 — a gap state printed "0 drifted" without disclosing | fixed (task-28) | **Yes [executed]** — G1/G2/G5 print the skipped/blocking count in the headline and `RESULT: NOT CLEAN`. |
| **Round 4** verdict — "task-25 / V-05 **not met**" | — | **Now met [executed]** — every state in the taxonomy fails loudly with a non-zero exit. |
| **Audit of the fix round** F-22 (Material) — `typescript.md` §0 lacked the "A brief names the piece" clause, and the §0 checks were python-only | fixed (task-30: all five language files aligned + the guard rule `L-03` + the §0 check extended to all five) | **Yes [executed]** — S7 (the check fires) and the `L-03` neutralisation (the guard rule is load-bearing: 2 drifted, exit 1). |
| **Audit** M-1 — the README claimed `docs/validation` is not shipped while `package.json` ships `docs/` | fixed | **Yes [executed]** — the package-shipping check S9 proves the `files` array and the on-disk paths agree; the README wording itself was read (not re-mutated by me). |
| **Audit** M-2 — `job_list` missing from the note's surface list and from the policy's exemption list | fixed (task-32) | **Yes [executed]** — S8. The note now lists `job_list`, and the record's §2.2.2 `surfaces` list names 23 coordination surfaces (verified in `docs/host-adaptation.json`). |
| **Audit** NB-1 — the per-file "in sync" label used the running counter | fixed | **Yes [executed]** — the baseline prints a real per-file count: `policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical`. |
| **Audit** NB-2 — comments naming a non-existent rule `R-E` | fixed | **[read]** — not independently re-verified (a comment, not a check). |
| **Audit** NB-3 — the duplicate "Step 6: Report" headings | accepted with a reason (the guard's `Split-Sections` disambiguates) | **[read]** — the acceptance stands; not re-verified. |
| **Audit** O-2 — `index.js` wrapped `syncSkills()` in a silent `catch { }` | fixed (task-31: the refusal is reported on the same channel; the prompt still composes) | **Yes, with a residual gap [executed]** — S5 proves the refusal reporting is required by scenario K, and K also asserts the prompt still composes. **But**: the *sync-level* catch (`reportFailedSkillSync`, "the skills could not be synchronized") has **no** check — `Select-String` over `test\*.mjs` for `synchroniz|reportFailedSkillSync|skills could not` returns **0 hits**. Removing that reporting would leave the suite green. This path was equally untested before (it was the silent `catch { }`), so nothing was weakened — it is an uncovered error path, classified **Non-blocking**. |
| **Audit** O-4 — the README's "nineteen sections" wording | fixed | **[read]** — the claim is now "the same nineteen topics" with the four differently-worded titles named. |
| **Audit** O-1 / O-3 — `fix-summary.md` over-claims; the reports keep their mojibake as evidence | not fixed (historical records) | **[read]** — `fix-summary.md` is a historical report and still contains the over-claim; the encoding suite deliberately does not scan `.agents/` (skipped directory), so the evidence bytes are not flagged. Deliberate, and stated in the fix round's own summary. |

---

## (e) Closing statement

**No fix weakened a check.**

The evidence is the re-execution of the campaign's own failure proofs against the adjusted tree: every pre-campaign check that was proven to fail before the adjustments still fails after them — the composed-view checks (S1, S2, S3), the refusal report (S4, S5), the README truthfulness checks (S6, M3a, M4, F5), the packaging check (S9), the §0 check (S7), the craft-host-neutrality check (M1), the encoding checks (S10–S12), and the guard's whole failure taxonomy (G1–G11′, plus the `L-03` rule). Each of the campaign's new checks fails when its defect is injected and passes on the clean tree. The runner's green line is unreachable when a suite fails (S13) and when an arm is skipped (the no-host run). The guard still makes all 37 Check and 27 Self comparisons, still exits 1 on every failure state and 2 on an unusable invocation.

**Blocking findings: 0. Material findings: 0.**

**Non-blocking findings recorded for the Lead (not weakenings):**

1. **The skill-sync reporting path is uncovered** — `index.js`'s `reportFailedSkillSync` (the catch around `syncSkills()`) is not exercised by any suite (grep over `test/*.mjs` for `synchroniz` → 0 hits). The refusal path next to it *is* covered (scenario K, proven by S5). Removing the sync-level reporting would leave the suite green. `index.js` (the `try { syncSkills() } catch (error) { reportOnce('the skill catalog', error, reportFailedSkillSync) }` site).
2. **The craft-index check is containment-based** — appending a suffix to an index entry does not trip it (my first F5 mutation, `1 how to use this file` → `1 how to use this file (renamed)`, EXIT=0, `ALL CHECKS PASSED`); *replacing* the title does (`… the index does not name developer.md: How to use this file; tester.md: How to use this file; reviewer.md: How to use this file`). The check's stated claim is that the index "names every section", which a superset wording still satisfies — within the claim, but the boundary is worth knowing. `test/method.test.mjs:760`.
3. **The runner's headline mixes two units** — "8 suites" counts the 7 test suites plus the policy self-check step, while the 657 checks are the seven suites' own checks (the self-check contributes 0). The self-check's failure is nevertheless reported loudly (`SUITE FAILED: policy self-check (exit 1)`, seen in S13). `test/run.mjs:94-102`.
4. **The guard's exit-2 "bundle tree is not there" branch is only reachable by invoking `tools/check-policy-sync.ps1` directly**; the wrapper always passes a valid bundle root. Proven by invoking the `.ps1` with `-Bundle <missing>` → exit 2, `RESULT: NOT CLEAN - the guard could not run: the bundle tree is not there: …`.

---

## Not covered

- **Read but not exercised:** the `Refresh` and `Emit` guard modes; the wrapper's "no PowerShell found" exit-2 path (PowerShell is present on this machine); round 2's scenarios (a) alternate cwd, (b) minimal environment, (e) no `pwsh` on PATH; the `render-prompt.test.mjs` minimal-host bullet checks (`:427-443`); the individual checks inside `test/verbatim.test.mjs`, `test/skill-stamp.test.mjs` and `test/swarm-tools.test.mjs` (their suites were run and are green, but no defect was injected into them by me); the audit's NB-2 / NB-3 / O-1 / O-3 / O-4 items, which are prose or historical records rather than checks.
- **Not read at all:** `.agents/reports/round-5-regression.md` (a report that exists in the reports directory; it is not one of the campaign rounds this brief names, and I did not read it); the five `adjust-*.md` reports (`adjust-craft.md`, `adjust-exemptions.md`, `adjust-guard.md`, `adjust-skill-sync.md`, `adjust-suite.md`) that document the campaign's adjustments in prose; the seven `fix-*.md` fix-round reports beyond `fix-summary.md`; the first-round audit reports (`audit-adaptation-record.md`, `audit-code-docs.md`, `audit-craft-layer.md`, `audit-encoding-integrity.md`, `audit-policy-coherence.md`).
- **Environment limits:** Windows PowerShell 5.1 only — no PowerShell 7 (the `pwsh` candidate in the wrapper was not exercised), no POSIX, no npm (so `npm pack --dry-run` and `npm test` were not run), no network, no other shell.
- **Attribution limit:** because the fix round and the campaign's adjustments are both uncommitted, the split between "fix-round change" and "campaign adjustment" inside each file comes from the disposition record, not from a VCS boundary. Where the two cannot be separated by that record, the report says so rather than guessing.
- **The canonical was never written to**; every guard scenario used a clone under `%TEMP%`. The clone's HEAD was moved once (an empty commit) to produce G3 — in the clone, not in the canonical.

---

## Appendix A — the commands behind every proof

```
# baselines (live bundle, read-only)
node --version                                                   -> v24.21.0
node test/run.mjs                                                -> exit 0, ALL SUITES PASSED (8 suites, 657 checks)
node tools/check-policy.mjs                                      -> exit 0, passed: 37   failed: 0   not comparable: 0   skipped: 0
node tools/check-policy.mjs --self                               -> exit 0, passed: 27   failed: 0   not comparable: 0   skipped: 2

# staging (throwaway)
robocopy <bundle> %TEMP%\dsh-round5X\bundle /E /XD .git node_modules .agents
git clone --no-hardlinks --quiet D:\project\lazible-jcode %TEMP%\dsh-round5X\canonical
node %TEMP%\dsh-round5X\bundle\test\run.mjs                      -> exit 0, ALL SUITES PASSED (8 suites, 657 checks)

# every injection: mutate one file in the copy, run one suite with the copy as cwd, restore
S1  index.js       composeCoordinatorPrompt truncates the overlay at '8. Verification and Review Discipline' -> node test\render-prompt.test.mjs
S2  prompt-overlay.md  delete the '## 8. …' block                    -> node test\render-prompt.test.mjs
S3  index.js       WORKER_OVERLAY_CUT = '11. Policy and Tool Boundaries' -> node test\render-prompt.test.mjs
S4  index.js       reportRefusedRegistration(definition.name, error) -> void error   -> node test\gating.test.mjs
S5  index.js       reportRefusedSkill(definition.name, thrown)       -> void error   -> node test\gating.test.mjs
S6  README.md      += "The shipped text is shipped byte for byte, with nothing rewritten." -> node test\method.test.mjs
S7  typescript.md  remove the "A brief names the piece" clause       -> node test\method.test.mjs
S8  prompt-overlay.md  remove `job_list` from the exemption paragraph -> node test\method.test.mjs
S9  package.json   "docs/" -> "docs_removed/", "tools/" -> "tools_removed/" -> node test\method.test.mjs
S10 README.md      += bytes 0xFF 0x41                               -> node test\encoding.test.mjs
S11 docs/host-adaptation.md  += U+FFFD                              -> node test\encoding.test.mjs
S12 README.md      += U+9225                                        -> node test\encoding.test.mjs
S13 S6 + node test\run.mjs (whole runner)
M1  shared.md      += a `jcode` token                               -> node test\method.test.mjs
M3a README.md      guard-description paragraph: 'hash' -> 'byte'     -> node test\method.test.mjs
M4  README.md      'three' -> 'two' in the test-bed paragraph       -> node test\method.test.mjs
F5  README.md      '1 how to use this file' -> '1 how to employ this file' -> node test\method.test.mjs
G1..G11'  node tools\check-policy.mjs --canonical %TEMP%\dsh-round5X\canonical   (with the canonical or the record mutated)
L-03      tools\check-policy-sync.ps1  rx text A\s+brief\s+names\s+the\s+piece -> X\s+…  -> node tools\check-policy.mjs --canonical …
wrapper   node tools\check-policy.mjs --bogus                        -> exit 2
guard-2   powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools\check-policy-sync.ps1 -Mode Check -Bundle <missing> -> exit 2
no-host   copy's test/lib/host-cordis.mjs roots pointed at non-existent paths + bogus DSH_INSTALL_ROOT/DSH_HOME -> node test\run.mjs
```

**A note on two proofs that did not apply** (recorded because "a check that passed" would have meant nothing): the first F5 attempt and the first S7 attempt mutated strings that are not present in the files (`TITLE_PRESENT_IN_README=False`; the §0 clause is line-wrapped). Both were re-run with the exact strings and are reported above. A first batch of the whole matrix was also discarded: the helper invoked `node` with the session's working directory, so every run failed with `Error: Cannot find module 'D:\project\test\render-prompt.test.mjs'`. No result from that batch is cited.

## Appendix B — the evidence tree

All injection evidence lives in throwaway copies under `%TEMP%` (`dsh-round5*`). The live bundle was never modified; `git status --porcelain` reads 29 entries before and after, and nothing was committed.
