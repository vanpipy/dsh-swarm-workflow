# Campaign summary — five-round verification of the fix round on the `dsh-swarm-workflow` bundle

**Requirement:** `task-27` / V-07 (durable copy: `.agents/requirements/verification-campaign.md`, 74 lines — it wins over
the board task's text; the two agree). **Predecessor work item:** `.agents/requirements/swarm-plugin-consistency-fixes.md`
(F-01..F-29).

**Subject under verification:** the bundle `D:\project\dsh-plugins\dsh-swarm-workflow` (git, branch `main`, HEAD
`765390313854f23e2fde07a552a91c55e70f3670`), whose working tree carries the fix round and every adjustment the campaign
accepted — **all of it uncommitted**. **Canonical (read-only):** `D:\project\lazible-jcode` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.

**Who wrote this:** the lane that closes the campaign (task-27). Read-only on the bundle except this file; no commit; no
deletion; the canonical was never written to.

**Dispositions are not repeated here.** Every finding's disposition (fixed / accepted with a reason / rejected with a
reason) and where each fix landed is recorded in
`.agents/decisions/2026-11-26-campaign-findings-dispositions.md` (91 lines). This document states what the campaign was,
what each round found, what the tree looks like now, and what is still open.

---

## 1. What the campaign was, and what it set out to prove

The fix round repaired a plugin bundle that had been adapted from another host's prompt stack without a machine-checked
record of what changed. The fix round produced that record (`docs/host-adaptation.md` / `.json`), a drift guard that
compares the bundle against the canonical section by section, a README that tells the truth about what the package ships,
and an encoding scan. Each of those is a *check*, and a check that has only ever been observed green is not a check.

So the campaign did not ask "is the bundle green?" — it asked "does each check fail when it should?" The durable
requirement `.agents/requirements/verification-campaign.md` states seven requirements:

- **V-01** — an independent audit of the whole fix-round diff, with a verdict per F-01..F-29 and the findings grouped
  Blocking / Material / Non-blocking / Out of scope.
- **V-02** (round 1) — determinism: at least three consecutive suite runs and three guard runs, interleaved, must give the
  same verdict, the same failing set, the same exit code. *A difference in any reported count is a finding.*
- **V-03** (round 2) — environment independence: the same answer from (a) a different working directory, (b) a minimal
  environment with no `DSH_*` variables and a fresh `TEMP`/`TMP`, (c) an absent canonical — which must be counted as
  **skipped, never passed** — (d) a canonical at another path, and (e) a wrapper that finds Windows PowerShell where no
  `pwsh` exists. For (a) and (b) the suite count and the check count must equal the baseline.
- **V-04** (round 3) — fault injection: every check class must be shown to *fail* against the defect it claims to catch,
  in throwaway copies; the live tree is never mutated.
- **V-05** (round 4) — the drift guard's own failure taxonomy, states (a)..(i): missing canonical, canonical HEAD ≠ pinned,
  dirty canonical tree, missing record file, stale hash, renamed section without `canonicalHeading`, added/removed section,
  craft file edited without a repair rule, surfaces list contradicting the passage.
- **V-06** (round 5) — regression after the adjustments, plus the closing audit. *A fix that turns a red check green by
  weakening the check is a regression.*
- **V-07** — hygiene: no mojibake introduced by the campaign, no scratch directory left behind, the canonical clean, and the
  bundle's `git status` listing only the expected paths.

Acceptance criteria 1..7 are the seven artefacts (`:74`): this summary, the audit, and the five round reports.

Two constraints shaped every lane and are worth naming because they are why the evidence is trustworthy: **the canonical
is read-only** (fault injection that needed a different canonical revision used a clone inside scratch), and **no lane may
mutate the live bundle tree** (every injection ran in a copy). The shared constraints also forbid a check that passes
whatever happens, and they say `SKIPPED` is never `PASSED`.

---

## 2. The rounds

### 2.1 V-01 — the independent audit (`.agents/reports/audit-fix-round.md`, 241 lines)

An independent Reviewer audited the fix round as one change and modified nothing. Per-requirement verdicts: **F-01..F-21
met; F-22 not met; F-23..F-27 met; F-28 met on substance with its check still open; F-29 met.** The one failing
requirement was **F-22**: `skills/swarm-engineering/languages/typescript.md:16-17` does not carry the "A brief names the
piece" framing that the other four language files carry — and the audit showed that the TypeScript wording is
canonical-verbatim, so giving it the example is an *adaptation* F-22 never asked for. The audit also found that the only
§0 checks in the suite (`test/method.test.mjs:441`, `:451-456`) were python-only, so a missing §0 example in the other
four files would have gone unnoticed.

Its own mutation battery (M1..M7b, G1..G3, each in a throwaway copy) showed every check class failing as it should:
a `jcode` token in `reviewer.md` (M1), README claims of byte-for-byte shipping (M2, M3a, M3b), a wrong test-bed count
(M4), a truncated overlay (M5a, M5b), a fabricated record surface (M7), a passage-named surface missing from the record
(M7b), a moved canonical commit (M6b), an unrecorded adaptation (G1), a stale recorded hash (G2) — and G3, the guard run
from a copy of the bundle at another path, which correctly exits 0. Its independent re-derivation (its own splitter and
SHA-256, not the guard's) found **24 record entries, every `bundleSha256` equal to a recomputed hash, 0 problems**, and
**131 sections across the three shipped files: 107 byte-identical to the canonical and 24 differing — exactly the 24
recorded adaptations.**

### 2.2 V-02 — round 1, determinism (`.agents/reports/round-1-determinism.md`, 138 lines)

Nine interleaved runs (suite, guard, suite, guard, suite, guard, a fourth pair, plus an extra self-check): **all exit 0,
the same seven suites, the same per-suite result lines, the same 363 per-check `ok` lines, the same guard counters
(`passed: 37 failed: 0 not comparable: 0 skipped: 0`), and an empty failing-check set.** Verdict: deterministic in verdict,
exit code, suite count, check count and failing-check set. In raw bytes exactly **one line of 623** differed per run:
**N-1**, the host-runtime path printed with a random `mkdtemp` suffix (`test/lib/host-cordis.mjs:123`, `:126`). **N-2**: the
suite printed no total check count. **N-3** — the guard's output was byte-identical across runs — was a positive finding
with no action. The canonical's `git status` was empty at the end; the scratch directory `dsh-campaign-r1` was deleted with
its logs.

### 2.3 V-03 — round 2, environment independence (`.agents/reports/round-2-environment.md`, 370 lines)

Baseline at the bundle root with the ambient environment: suite exit 0, guard exit 0 (`0 drifted`), self-check exit 0.
Scenario (a) — the suite run from `%TEMP%` instead of the bundle root — exit 0 with the same counts. The remaining
scenarios (b)..(e) — minimal environment, absent canonical, canonical at another path, and the wrapper finding Windows
PowerShell where no `pwsh` exists — follow in the report; the absent-canonical case is reported as **skipped, never
passed**, per the shared constraint. The scratch root `dsh-campaign-r2` was deleted at the end.

### 2.4 V-04 — round 3, fault injection (`.agents/reports/round-3-fault-injection.md`, 125 lines)

Every injection ran in a copy under `%TEMP%\dsh-campaign-r3`; the live tree's `git status` was snapshotted before the
first injection and after the last (25 lines before, 25 after, no difference). **Ten of the eleven required check classes
failed as they should**: the composed-view section-set comparison (1a, 1b), the worker cut (2), the registry-throws path
(3), the README truth checks (5), craft neutrality (6), the guard's stale-hash detection (7), its surfaces rule (8), its
canonical-moved detection (9), its craft comparison (10), and the encoding class — with one exception that became a
finding rather than a pass. The host-arm skip class (4) asserts *behaviour*, not a defect, and correctly printed
`host runtime: NOT FOUND - the [host runtime] arm is SKIPPED, not passed`.

**F-01 (Material)** — encoding damage in `docs/host-adaptation.md` and `README.md` was invisible to every check: the
bytes `e9 88 a5 3f` decode as *valid* UTF-8, and those two files are compared by no hash, so the suite still printed
`ALL SUITES PASSED (7)` with the damage in place. The same bytes in `prompt-overlay.md` and `shared.md` *were* caught.
**F-02 (Non-blocking)** — a bundle file the guard cannot read was counted as a GAP, not a failure, so the summary read
`failed: 0` on a run that exited 1. **F-03 (Non-blocking)** — the wrapper silently ignored an argument it did not
recognise. **F-04** — a skipped arm was not announced.

### 2.5 V-05 — round 4, the guard's failure taxonomy (`.agents/reports/round-4-guard-failures.md`, 268 lines)

With a control run first (an unperturbed copy: exit 0, `passed: 37`), each of the nine states was produced deliberately.
**Eight of nine had a distinct, correct outcome. State (c) had none**: a canonical whose *working tree* had moved away
from the pinned revision was reported as **PASS**, exit 0, "0 drifted" — the silent pass V-05 forbids. Verdict:
**0 Blocking / 1 Material / 2 Non-blocking.**

### 2.6 V-06 — round 5, regression (`.agents/reports/round-5-regression.md`, 129 lines)

Against the adjusted tree: **A1** the disposition table cross-checked (yes as round 5 found it, with two gaps in the
record itself and three stale anchors — since corrected in the record, see below), **A2** the re-run evidence (suite green
at 657 checks, guard green at 37 passed / 0 failed / 0 not comparable / 0 skipped, self-check at 27 passed / 2 skipped,
encoding scan at 4 checks), **A3** the fault-injection proof for every touched check class — seven classes, all still
failing as expected, plus one extra state (a renamed section with no `canonicalHeading`) — and **A4** the closing
statement: **no fix weakened a check**. The round's own verdict table records exactly one thing it does not clear: as it
stood when round 5 ran, the dispositions record did not name two of the audit's observations (**O-1**, superseded by the
F-22 fix; **O-3**, true by design because `test/encoding.test.mjs` skips `.agents/`, where the campaign's own reports quote
the mojibake bytes as evidence) and quoted a stale check count (635 where the tree prints 657); it also named three
citations whose line numbers had drifted because the guard grew. **The Lead corrected all of that in the record at 03:08** —
O-1 and O-3 are named rows now (`:73` and `:74`), the N-2 row quotes 657, F-02 cites the live guard's `:724` (the failure)
and `:725` (the note), and F-3 cites `:1113-1119` (the verdict lines). This summary re-read the record and confirmed that
state.

### 2.7 The closing independent audit

`.agents/reports/round-5-closing-audit.md` (39,851 B) is present and its verdict is **"No fix weakened a check"** —
0 Blocking, 0 Material. A lane that had not touched the diff re-injected every pre-campaign check and watched it still
fail loudly (the composed view truncated → `coordinator: the view carries exactly the sections of the files it is composed
from -> missing: 8. Verification and Review Discipline`; the worker cut moved → `the bundle cuts the policy at "11. Policy
and Tool Boundaries"`; a swallowed tool refusal → `[host runtime] J the refusal is reported -> false`; a swallowed skill
refusal → four `K` failures), and watched every new check fail on the defect it exists to catch and pass clean — the
encoding suite, the gating scenarios `K` and `L`, the five-language §0 check, the exemption-list check, the
package-shipping check, the guard's `BLOCK` bucket, the canonical-working-tree state, exit 2 through both the wrapper
(`--bogus`) and the guard's own `-Bundle <missing>`, and rule `L-03` neutralised (2 drifted, exit 1). It also checked the
runner's green line is unreachable when it should be: a failing suite exits 1 with `2 of 8 SUITE(S) FAILED` and no
`ALL SUITES PASSED`, and a skipped host arm prints `ARM SKIPPED, NOT VERIFIED - … - SUITES PASSED (8 suites, 632 checks)`.
Its four findings (NB-1..NB-4) are dispositioned in the record; **NB-1 was closed afterwards by task-34**, whose check
(`test/gating.test.mjs:353-357`) is shown to fail when the reporting is removed.

---

## 3. What was adjusted, and where each adjustment landed

The full table is in `.agents/decisions/2026-11-26-campaign-findings-dispositions.md`. In short:

- **task-28 — the guard (`tools/check-policy-sync.ps1`, now 1121 lines; `tools/check-policy.mjs`, 94 lines).** A new
  outcome kind `BLOCK` at `tools/check-policy-sync.ps1:156`, so a comparison that could not be made is blocking rather
  than a gap, and a missing canonical exits non-zero with `RESULT: NOT CLEAN`; the unreadable-bundle-file case is a
  **failure** at `:724` with the note at `:725`; the canonical's *working tree* is its own state at `:648-696`, so a moved
  tree prints `FAIL … the canonical has moved away from the pinned revision <sha>` and exits 1; the documented exit 2 is
  reachable at `:105-109` and described in the header at `:70-72`; the verdict lines (`RESULT: CLEAN` / `RESULT: NOT CLEAN`)
  sit at `:1113-1119`; and the wrapper `tools/check-policy.mjs:43-71` refuses an argument it does not know, prints usage on
  stderr and exits 2.
- **task-29 — the suite (`test/**`).** `test/lib/host-cordis.mjs` gives the extracted cordis runtime a stable
  `moduleId`, so two consecutive runs are byte-identical (SHA-256 `659EA26D…4104`, 88,142 B, diff 0) — **N-1**; every
  suite prints `SUITE CHECKS: <n>` and `test/run.mjs` sums them into `ALL SUITES PASSED (8 suites, 657 checks)` — **N-2**;
  the new `test/encoding.test.mjs` scans every text file for invalid UTF-8, for U+FFFD outside `docs/validation/`, and for
  the U+9225 mojibake signature — **F-01**; and a skipped arm now prints `ARM SKIPPED, NOT VERIFIED - …` instead of a line
  starting `ALL CHECKS PASSED` — **F-04**.
- **task-30 — the craft files and the README.** The five language files' §0 now carry the same clause and example
  (including `skills/swarm-engineering/languages/typescript.md`), the guard carries the repair rule, and the §0 check
  covers all five — **F-22**; each policy file shows its own adapted/in-sync count — **NB-1**; the guard names only ids it
  implements — **NB-2**; `README.md:362` states the section count correctly — **O-4**.
- **task-31 — the skill sync.** A skill-sync failure is reported on the same channel as `reportRefusedRegistration`, once
  per failing sync, and the prompt still composes; a new check in `test/gating.test.mjs` is shown to fail when the
  reporting is removed — **O-2**.
- **task-32 — the exemption list.** A new check in `test/method.test.mjs` holds the exemption list to F-24 in **both**
  directions, and the Lead closed the third source F-24 names: `swarm-prompt.md`'s delegation list is now compared
  against the exemption list too, so all three lists are held to each other — **M-2**.
- **task-33 — the closing independent audit.** A second lane that had not touched the diff re-injected every check and
  re-verified every finding; its verdict is "No fix weakened a check" (0 Blocking, 0 Material) — see §2.7 and
  `.agents/reports/round-5-closing-audit.md`.
- **task-34 — the skill-catalog failure.** The closing audit's NB-1 found that `index.js`'s `reportFailedSkillSync` path
  had no check. The check now lives in `test/gating.test.mjs:353-357` (scenario L, five checks per arm): a sandbox copy
  whose skill registry hands back a disposer that throws, so the release fails, and the bundle must report the failure
  once while the prompt still composes — the gate suite is 103 checks per arm and the run is
  `ALL SUITES PASSED (8 suites, 667 checks)`.
- **Fixed by the Lead.** **M-1**: the README's packaging claim versus `package.json:17` — the README now states what the
  package really contains, and `test/method.test.mjs:889-903` ("the package ships what an install needs") asserts that
  `files[]` ships `docs/host-adaptation.md`, `docs/host-adaptation.json` and `tools/check-policy-sync.ps1`, and that the
  paths exist. **M-2**: `job_list` joined the exemption list — `prompt-overlay.md:79`, `runtime-note.md:227` (with its
  `<!-- swarm:requires job_list -->` marker), the suite's full-host model, and the record's §2.2.2 row, which now names
  **23** coordination surfaces.
- **Accepted with a reason, deliberately not "fixed".** **F-R2-03** (the host arm's absolute path is machine-specific —
  `DSH_APP_ASAR` / `DSH_INSTALL_ROOT` / `DSH_CORDIS_MODULE` override it); **F-R2-04** (the guard's message names git when
  git is missing); **NB-3** (two sections share the heading "Step 6: Report"; nothing keys on them and the guard's
  `Split-Sections` disambiguates); **F-28** (there is no npm on this host, so the requirement's own `npm pack --dry-run`
  check could not run and the substitute check in `test/method.test.mjs` holds instead); **O-3** (the mojibake bytes
  survive inside `.agents/reports/` as quoted evidence, and the encoding suite skips `.agents/` by design).

---

## 4. The final state, as measured by this lane

Every number below comes from a command this lane ran at the bundle root (`D:\project\dsh-plugins\dsh-swarm-workflow`),
with node v24.21.0 from `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin` (node is not on
PATH on this host).

| command | exit | decisive output |
|---|---|---|
| `node test\run.mjs` | **0** | `ALL SUITES PASSED (8 suites, 667 checks)` — per suite: render-prompt 153, method 175, swarm-tools 79, gating 103, verbatim 45, skill-stamp 108, encoding 4 (the policy self-check is step 8 of 8 and prints its own counters) |
| `node tools\check-policy.mjs` | **0** | `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05… | HEAD f301fe05… | working tree: clean`; `policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical`; `passed: 37  failed: 0  not comparable: 0  skipped: 0`; `RESULT: CLEAN - every comparison was made and every one of them agreed` |
| `node tools\check-policy.mjs --self` | **0** | `SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (the record pins canonical f301fe05…)`; `passed: 27  failed: 0  not comparable: 0  skipped: 2`; `RESULT: CLEAN` (the canonical half and the craft files are skipped by design) |
| `node test\encoding.test.mjs` | **0** | `encoding: 147 text files scanned; U+FFFD is allowed under docs/validation/, where the historical reports quote damaged text as evidence`; `SUITE CHECKS: 4`; `ALL CHECKS PASSED` |

The canonical is untouched: `git -C D:\project\lazible-jcode status --porcelain` prints **no lines**, and its HEAD is still
`f301fe05eecf69b41913efe00b6f3a33b1c2af1b`. The bundle's HEAD is still `765390313854f23e2fde07a552a91c55e70f3670` — the
campaign made **no commit**.

**Why the numbers grew across the campaign.** Round 1's baseline was 7 suites and 363 per-check lines; the final state is
8 suites and 667 checks. That is not a contradiction — it is the adjustments: the encoding suite was added, every suite
started printing its own count, and the craft, packaging, exemption-list, skill-sync and skill-catalog checks were added.
(The last ten checks are task-34's scenario L: five checks in each of the two arms.)

---

## 5. The six hygiene checks

**All six pass**, with one item the Lead has to look at.

**(1) The seven campaign artefacts exist and are non-trivial — PASS.** Byte sizes measured with
`Get-ChildItem .agents\reports\*.md`:

| artefact | bytes |
|---|---|
| `audit-fix-round.md` | 35,329 |
| `round-1-determinism.md` | 11,420 |
| `round-2-environment.md` | 20,020 |
| `round-3-fault-injection.md` | 17,750 |
| `round-4-guard-failures.md` | 19,426 |
| `round-5-regression.md` | 25,836 |
| `campaign-summary.md` | (this file — 32,492 B at hand-off; its size moves with every edit) |

`round-5-closing-audit.md` (39,851 B) is **not** one of the seven, but it is present: it is the closing independent audit
described in §2.7. The six adjustment reports (`adjust-guard.md` 26,211 B, `adjust-suite.md` 22,679 B, `adjust-craft.md`
23,390 B, `adjust-exemptions.md` 14,042 B, `adjust-skill-sync.md` 14,938 B, `adjust-syncfail.md` 18,045 B) sit beside them.

**(2) Byte-level scan: zero invalid UTF-8, zero U+FFFD outside the documented historical quotes — PASS.** The bundle's own
scan: `node test\encoding.test.mjs` → exit 0, `encoding: 147 text files scanned`, `SUITE CHECKS: 4`, `ALL CHECKS PASSED`
— the four checks being that the scan reaches every text file, that every scanned file is valid UTF-8, that no scanned file
carries U+FFFD outside `docs/validation/`, and that no scanned file carries the U+9225 (bytes `e9 88 a5`) mojibake
signature.

This lane's **independent** scan (its own PowerShell/node walk, not the bundle's) agrees: **212** files under the bundle,
**167** text files scanned, **45** skipped (`.agents/` and binary extensions); **invalid UTF-8 files: 0**; **files
containing U+FFFD: 4**, all of them under `docs/validation/` — `audit-rounds\HT-R3.md`, `audit-rounds\HT-R4.md`,
`swarm-lab\report-workflow-api.md`, `swarm-lab\report-workflow-tests-docs.md` — which are the documented historical
quotes; **files containing U+9225: 0**. The two scans count a different number of text files (167 against the bundle's
147) because they define the file set differently; the verdicts are identical.

**The scan excludes `.agents/` by design.** The campaign's own reports quote the damaged bytes as evidence — the two
historical reports named in observation O-3 — so a scan that included `.agents/` would be reporting the evidence as the
defect. The bundle's `test/encoding.test.mjs` skips that tree for the same reason, and this lane's scan skips it for the
same reason. The exclusion is stated rather than silent.

**(3) Every campaign scratch directory is gone — PASS.** All **seventeen** named directories return `Test-Path` = false:
`dsh-campaign-r1`, `-r2`, `-r3`, `-r4`, `dsh-campaign-fix-guard`, `-fix-suite`, `-fix-craft`, `-fix-skill`, `-fix-syncfail`,
`dsh-round5`, `dsh-round5b`, `dsh-round5c`, `dsh-lane1`, `dsh-proof`, `dsh-proof2`, `dsh-record-backup`,
`dsh-campaign-lead-backup`.

The item this lane flagged for the Lead — `dsh-round5c`, the closing-audit lane's working copy — was removed by that lane
when it finished, and the Lead's own pass after task-34 removed the last two (`dsh-campaign-fix-syncfail` and the
remaining campaign scratch). Every campaign scratch directory is now gone.

What remains under `%TEMP%` with a `dsh-` prefix is **harness** traffic, not this campaign's: `dsh-acl-locks`,
`dsh-acl-skill-*`, `dsh-spill-*`, `dsh-subprocess-*`, `dsh-workspace-changes-*`, `dsh-sched-src`, `dsh-probe-*` (dated
2026-11-22) and a set of randomly named six-character directories. **None of them was deleted by this lane**, as
instructed.

**(4) The canonical is clean and unmoved — PASS.** `git -C D:\project\lazible-jcode status --porcelain` → no lines (exit 0);
`git -C D:\project\lazible-jcode rev-parse HEAD` → `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.

**(5) The bundle's working tree lists only the expected paths — PASS.** `git status --porcelain` prints exactly **29**
paths: **23 modified** — `README.md`, `docs/validation/README.md`, `index.js`, `package.json`, `prompt-overlay.md`,
`runtime-note.md`, `skills/swarm-engineering/developer.md`, `skills/swarm-engineering/languages/go.md`,
`skills/swarm-engineering/languages/rust.md`, `skills/swarm-engineering/languages/typescript.md`,
`skills/swarm-engineering/shared.md`, `skills/swarm-engineering/swarm-engineering.md`,
`skills/swarm-engineering/tester.md`, `swarm-prompt.md`, `test/gating.test.mjs`, `test/lib/host-cordis.mjs`,
`test/method-report.md`, `test/method.test.mjs`, `test/render-prompt.test.mjs`, `test/run.mjs`,
`test/skill-stamp.test.mjs`, `test/swarm-tools.test.mjs`, `test/verbatim.test.mjs` — and **6 untracked**: `.agents/`,
`docs/host-adaptation.json`, `docs/host-adaptation.md`, `test/encoding.test.mjs`, `test/lib/asar.mjs`, `tools/`.

Every one of the 29 is accounted for by the fix round or by an accepted adjustment:

| path | accountable to |
|---|---|
| `README.md` | fix round F-01..F-05 (README truth checks) + M-1 (packaging claim) + O-4 (section-count wording, `:362`) |
| `docs/validation/README.md` | fix round (the validation record's own index) |
| `index.js` | fix round F-11 (the two compose functions), F-13 (`reportRefusedRegistration`), F-14 (host-root discovery) |
| `package.json` | fix round F-18 (`check:policy`), F-28 (`files[]`) |
| `prompt-overlay.md` | fix round F-09/F-10/F-17 + M-2 (`job_list` at `:79`) — 10 adapted sections |
| `runtime-note.md` | fix round F-23 (the role name), F-25 (`job_output`/`job_kill`), M-2 (`job_list` at `:227`) |
| `skills/swarm-engineering/{developer,shared,swarm-engineering,tester}.md` + `languages/{go,rust,typescript}.md` | fix round F-09/F-10/F-21/F-22 (adapted sections, §0 shape, the `shared.md` wording) — 11 differing + 2 renamed sections |
| `swarm-prompt.md` | fix round F-11 (the preamble adaptation, 1 recorded section) |
| `test/gating.test.mjs` | fix round F-13/F-14 (scenario J, the host arm) + O-2 (the skill-sync reporting) |
| `test/lib/host-cordis.mjs` | N-1 (the stable `moduleId`) |
| `test/method-report.md` | fix round (the method report the suite checks against) |
| `test/method.test.mjs` | F-07 (craft neutrality), F-22 (§0 coverage), F-28's substitute check, M-2 (the exemption list, both directions) |
| `test/render-prompt.test.mjs` | F-12 (the composed-view section set) + M-2 (the full-host model) |
| `test/run.mjs` | N-2 (summing `SUITE CHECKS` into the headline) |
| `test/skill-stamp.test.mjs` | fix round |
| `test/swarm-tools.test.mjs` | fix round |
| `test/verbatim.test.mjs` | fix round (the verbatim needles) |
| `.agents/` | the campaign's own requirements, decisions and reports |
| `docs/host-adaptation.md` / `.json` | fix round F-15/F-16/F-17/F-27 (the record and its markdown twin) |
| `test/encoding.test.mjs` | F-01 (the encoding scan) |
| `test/lib/asar.mjs` | F-14 (the bundle's own asar reader) |
| `tools/` | fix round F-15/F-18 (the guard and its wrapper now live inside the bundle) |

**(6) No commit was made by the campaign — PASS.** `git -C D:\project\dsh-plugins\dsh-swarm-workflow rev-parse HEAD` →
`765390313854f23e2fde07a552a91c55e70f3670`, unchanged from the start of the campaign. Everything the campaign produced
lives in the working tree; the Lead's own commit is the last act of the work item (see §6).

---

## 6. What remains open, what was not verified, and what was deliberately not done

**Open**

1. **F-28's own check could not run on this host** — there is no npm binary, so `npm pack --dry-run` is unavailable. The
   substitute check (`test/method.test.mjs:889-903`) holds the manifest's `files[]` and the paths on disk instead, and it
   is part of the 175 method checks that ran.

**Closed since this summary was first written**

- **The closing independent audit** (item 1 above): `.agents/reports/round-5-closing-audit.md` is present (39,851 B) and
  its verdict is "No fix weakened a check" — 0 Blocking, 0 Material. See §2.7.
- **`%TEMP%\dsh-round5c`** (item 2 above): the closing-audit lane removed its own working copy when it finished, and the
  Lead's pass after task-34 removed the last campaign scratch. All seventeen campaign scratch directories are gone —
  see check (3).
- **The closing audit's NB-1**: the one finding the closing audit left open (the skill-catalog failure had no check) was
  closed by task-34 — `test/gating.test.mjs:353-357`, shown to fail when the reporting is removed.

**Corrected since round 5 — re-read and confirmed**

The dispositions record's self-consistency was the one item round 5 did not clear, and it is no longer open. Round 5 found
that the record did not name two of the audit's observations (**O-1**, superseded by the F-22 fix; **O-3**, true by design
because `test/encoding.test.mjs` skips `.agents/`, where the campaign's own reports quote the mojibake bytes as evidence),
quoted a stale check count (635 where the tree prints 657), and carried three citations whose line numbers had drifted
because the guard grew. **The Lead corrected the record at 03:08** — O-1 is a named row
(`.agents/decisions/2026-11-26-campaign-findings-dispositions.md:73`, **fixed — task-30**), O-3 is a named row (`:74`,
**accepted with reason**), the N-2 row quotes `ALL SUITES PASSED (8 suites, N checks)` with 657, F-02 cites
`tools/check-policy-sync.ps1:724` (the failure) and `:725` (the note), and F-3 cites `:1113-1119` (the verdict lines) — and
the record's R5 section carries the executed result: 657 checks, 37/0/0/0, 27/0/0/2, four encoding checks over 147 files,
eight injections for eight failures, "no fix weakened a check". This summary re-read the record in that state and confirmed
each of those lines, including the two guard anchors against the live file: `tools/check-policy-sync.ps1:724` is the
`Check … the bundle file could not be read` failure, `:725` the `Block … the sections of this file were not compared` note,
and `:1113-1119` the `RESULT: NOT CLEAN` and `RESULT: CLEAN` verdict lines.

**Not verified in this round** (round 5 listed these for itself; they are not regressions, they are gaps)

- N-1's byte-identity measurement was not re-run by round 5 — the two-run comparison belongs to the round-1 lane (task-22);
  the fix's evidence is the two consecutive runs recorded in the dispositions file.
- F-R2-04 — a PATH without git was not constructed.
- F-04 — the `ARM SKIPPED, NOT VERIFIED` line was read in the code, not observed in a run.
- M-2 — the new exemption-list check ran inside the 175 method checks, but it was not isolated by mutation in round 5
  (the dispositions file records the mutation proof from task-32).

**Deliberately not done**

- **No commit by the campaign.** The campaign's shared constraint 3 says so; the Lead's own commit is the last act of the
  work item, and it happens after every check in this document has run.
- **No deletion of anything outside the campaign's own scratch**, and no deletion of the harness's `%TEMP%` directories.
  The campaign's own scratch — including `dsh-round5c`, the closing-audit lane's working copy — was removed once its
  lane finished with it.
- **The canonical was never written to.** Where a scenario needed a different canonical revision, a clone was used.
- **The live bundle tree was never mutated by a test lane.** Every injection ran in a throwaway copy under `%TEMP%`.
- **The dispositions table was not repeated here.** This summary points at
  `.agents/decisions/2026-11-26-campaign-findings-dispositions.md` for it.
- **The `docs/validation/` historical records were not rewritten**, including the ones that carry U+FFFD; they are the
  evidence the encoding scan is allowed to skip.

---

*Requirement cited: `task-27` (V-07). Durable copy: `.agents/requirements/verification-campaign.md`. The six hygiene checks
above are answered with the commands and outputs this lane ran; every number in this document comes from one of them, or
is quoted from a campaign report with its file:line.*

*Refreshed by the Lead after the closing audit and task-34 landed: §2.7 now carries the closing audit's verdict instead of
the "not present" placeholder, §3 gained the task-33 and task-34 bullets, §4 and §5 carry the numbers re-measured after
task-34 (667 checks, the gate suite at 103 per arm), §5(3) lists all seventeen campaign scratch directories as gone, and
§6 records the closing audit, the scratch directory and the audit's NB-1 as closed. The six hygiene checks were re-run by
the Lead after this refresh and still pass.*
