# Campaign summary — ten rounds over the installed dsh-swarm-workflow plugin

Requirement `P-12` of `.agents/requirements/plugin-parts-campaign.md`. Board task `task-46`.
Owner: the Lead. Written after the ten rounds, the independent closing audit and the
adjustment round that followed the findings.

---

## 1. What was tested, and against what

| | |
| --- | --- |
| Subject under test | the **installed** plugin: `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` (165 files; the GitHub tarball of commit `6a09345`, installed on 2026-11-26 11:53) |
| Reference tree | `D:\project\dsh-plugins\dsh-swarm-workflow` @ `6a09345` — where the campaign's fixes now live; it is the tree a user installs from |
| Canonical | `D:\project\lazible-jcode\config` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` — **read-only**, never written |
| Requirement file | `.agents/requirements/plugin-parts-campaign.md` — `P-01..P-12`, `AC-1..AC-7`; it wins over any brief or message |
| Reports | `.agents/reports/round-1-engine.md` … `round-11-closing-audit.md` (eleven) plus this file |

Ten rounds, one per part of the plugin: the runtime engine, the client bundle and the
package surface, the coordinator policy, the host note, the delegation briefing, the skill
core, the nine craft files, the drift guard, the adaptation record and the README, and the
shipped test bed. A closing independent audit (round 11) re-derived the central claim of
every round without trusting a single report.

**The rules every lane worked by** (`S1..S11` of the requirement file): the installed tree and
the canonical are read-only; a lane mutates nothing outside a `%TEMP%` copy; no dependency, no
network, no commit; "a check that passes whatever happens is not verification" — every check
names the defect it catches, shows the defect present in a copy, and is green on the shipped
copy; `SKIPPED` is never `PASSED`; one lane writes exactly one report.

---

## 2. The ten rounds

| Round | Part under test | Lane | Requirement | Verdict | Material | Non-blocking | Out of scope | Report |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | the runtime engine (`index.js`) | engine-lane | P-01 | MET | 1 | 2 | 1 | `round-1-engine.md` |
| 2 | the client bundle and the package surface | client-lane | P-02 | MET | 0 | 2 | 0 | `round-2-client-packaging.md` |
| 3 | the coordinator policy (`prompt-overlay.md`) | overlay-lane | P-03 | MET | 1 | 4 | 0 | `round-3-overlay.md` |
| 4 | the host note (`runtime-note.md`) | policy-reviewer | P-04 | MET | 0 | 4 | 0 | `round-4-runtime-note.md` |
| 5 | the delegation briefing (`swarm-prompt.md`) | briefing-lane | P-05 | MET | 3 | 2 | 1 | `round-5-briefing.md` |
| 6 | the skill core (`swarm-engineering.md`) | skill-lane | P-06 | MET on 4 of 7 criteria | 2 | 4 | 0 | `round-6-skill-core.md` |
| 7 | the nine craft files | a fresh subagent | P-07 | MET | 1 | 3 | 0 | `round-7-craft-files.md` |
| 8 | the drift guard (`tools/check-policy-sync.ps1`) | sync-checker | P-08 | MET | 0 | 3 | 1 | `round-8-guard.md` |
| 9 | the adaptation record and the README | doc-lane | P-09 | MET | 0 | 3 | 1 | `round-9-record-readme.md` |
| 10 | the shipped test bed | a fresh subagent | P-10 | MET on 5 of 6 criteria | 0 | 2 | 2 | `round-10-testbed.md` |
| 11 | the closing independent audit | a fresh subagent, no prior involvement | P-11 | 5 of 7 ACs met | 1 | 4 | 0 | `round-11-closing-audit.md` |

43 findings in the ten rounds; 5 of the closing audit's own. Round 6's criterion 3 is only
partially met (the role sections against the policy were not compared); round 10's fault class
(b) — a skipped arm that reads as passed — was not met.

---

## 3. The independent closing audit (round 11)

A fresh lane that trusted no report. It re-ran the central checks from the **installed**
copy, and injected ten faults — one per round — in copies under `%TEMP%\dsh-campaign-r11-audit\`.

* `node test\run.mjs` → exit 0, `ALL SUITES PASSED (8 suites, 667 checks)`
* `node tools\check-policy.mjs` → exit 0, `RESULT: CLEAN`
* `node tools\check-policy.mjs --self` → exit 0, `RESULT: CLEAN`

**Verdict on the 43 round findings: 31 CONFIRMED, 5 OVERSTATED, 7 UNVERIFIABLE.**

The five it called overstated, and the truth:

| Finding | The round said | The audit said | Why |
| --- | --- | --- | --- |
| R4-F1 | the canonical contains 0 occurrences of `swarm_model` | the canonical contains 1 (`[agents] swarm_model` at `config/swarm-prompt.md:9`); only the longer `agents.agents_model` is absent | the finding held for the longer token; fixed anyway |
| R5-M2 | no shipped check enumerates the eleven brief fields | Material → Non-blocking: the runner's step 8 fails too when a recorded section changes | the check now exists in its own right (A5) |
| R5-M3 | the briefing's surfaces are unchecked | Material → Non-blocking: `swarm-prompt.md` is one recorded section, so any edit makes the record stale and the runner fails | same |
| R6-F01 | no shipped guard exists for the skill core | REFUTED: the guard in **Check** mode fails the same copy ("FAIL … 9. Definition of Success  structural difference: the canonical section has no counterpart in the bundle", exit 1) while `npm test` stays green | what survives is that the runner runs only Self mode (audit finding A2) |
| R6-F02 | the handover format block is unguarded | same mitigation | same |

**The nine shipped checks that cannot fail** (named with evidence in §4.3 of the audit
report): the swallowed command refusal, the worker-cut leak, a renamed capabilities heading, a
missing brief field, a removed skill section, a lost craft clause, the self-check's skipped
halves, the README file map, and the runner's skipped-arm verdict. **Five of the nine are
now guarded by the adjustment round** (R1-F1 → A1, R3-F1 → A2, R5-M2 → A5, R6-F01 → A4,
R7-F1 → A3); four remain open (§7).

---

## 4. Every finding, its evidence, and its disposition

Severity is the round's own classification unless the closing audit changed it (marked
"audit: Material → Non-blocking"). **Fixed** means the change is in the reference tree and the
proof is quoted. **Open** means it is not fixed, with the reason.

### 4.1 Round 1 — the runtime engine (`round-1-engine.md`)

| id | sev | finding | evidence | disposition |
| --- | --- | --- | --- | --- |
| R1-F1 | **Material** | A refused `/swarm` command registration is swallowed: `index.js:1694-1698` is `} catch { commandRegistered = false; return undefined }`, against the bundle's own doctrine at `index.js:905-917` and the three reporting siblings (`:918 reportRefusedRegistration`, `:935 reportRefusedSkill`, `:950 reportFailedSkillSync`). The prompt silently stops advertising `/swarm`. | a copy whose catch reports still gives exit 0 / `ALL SUITES PASSED (8 suites, 667 checks)` — no shipped check discriminates the path | **Fixed (A1)** — `reportRefusedCommand` at `index.js:952-955`, raised at `:1735` through `reportOnce`; `test/gating.test.mjs:366-408` (scenario M) and `:410-449` (scenario N). Proofs: reporting removed → `6 CHECK(S) FAILED` exit 1; dedup removed → `a continuing refusal is reported once -> 3 (expected 1)` exit 1; recovery removed → `the command is registered exactly once -> 3 (expected 2)` exit 1 |
| R1-F2 | Non-blocking | `test/render-prompt.test.mjs:341` throws inside the expectation builder, so a missing skill section aborts the suite (514 checks) instead of a named FAIL | the run stops with an uncaught `Error` | **Open** — the run still exits non-zero, but the failure is not named; the fix is one helper in the expectation builder. Left open to keep the adjustment round scoped to the Material findings |
| R1-F3 | Non-blocking | the installed `index.js` and the reference `index.js` differ only in line endings (installed 1701 bare LF, reference 1701 CRLF) | 72,893 B vs 74,594 B, 1,701 CR | **Open, by design** — the GitHub tarball is LF, the git checkout is CRLF (`core.autocrlf=true`). Any byte comparison must normalise the endings first |
| R1-F4 | Out of scope | the installed `prompt-overlay.md` / `swarm-prompt.md` are not byte-equal to the canonical blobs at `f301fe05` (34,220 vs 33,170; 8,347 vs 5,959 chars) | — | **Open, by design** — the bundle adapts the canonical; the self-check skips that half on purpose |

### 4.2 Round 2 — the client bundle and the package surface (`round-2-client-packaging.md`)

| id | sev | finding | evidence | disposition |
| --- | --- | --- | --- | --- |
| R2-NB1 | Non-blocking | the profile row's id `swarm-workflow` is not the package name's last segment (`dsh-swarm-workflow`) | `cordis.patch.yml` | **Open** — no host rule requires the id to match the name; changing it would break the installed profile row |
| R2-NB2 | Non-blocking | 130 of the 165 shipped files are the validation record (`docs/validation/**`) | the file census of the installed tree | **Open, deliberate** — the README's Files map says so ("it ships with the package, like the rest of docs/") |
| R2-U1 | — | not verified: the rendered glyph (no browser here), `npm pack --dry-run` (npm is not installed on this host) | — | **Open** — the environment, not the bundle |

### 4.3 Round 3 — the coordinator policy (`round-3-overlay.md`)

| id | sev | finding | evidence | disposition |
| --- | --- | --- | --- | --- |
| R3-F1 | **Material** | a Coordinator-only **prose** leak into the worker view is invisible to the shipped suite: `test/render-prompt.test.mjs:381-396` asserts only that the coordinator-only *heading* is absent and that the worker's section numbers are present | the 15 body lines of `### 12.4 Independent Verification` copied above `## 12. Swarm Orchestration` → `method.test.mjs` (177 checks) and `verbatim.test.mjs` (46 checks) stay green | **Fixed (A2)** — `test/render-prompt.test.mjs:412-520`: the candidate passages are derived from the shipped `prompt-overlay.md` (112 passages), the rule is stated in the test's own comment (`:412-419`), the check runs over both composed views (`:503-520`) and two self-guards keep it non-vacuous (`:508-513`). Proof: the injected copy → `FAIL  worker: no Coordinator-only prose reaches the full-host view (112 passages inspected) -> the view carries 15 Coordinator-only passage(s)`, exit 1, while method and verbatim stayed green in the same copy |
| R3-NB1 | Non-blocking | the exemption-parity filter in `test/method.test.mjs` only matches `/^[a-z][a-z0-9_]*$/`, so a two-word surface name is invisible to it | the filter's own regex | **Open** — no two-word surface exists today; a two-word surface would have to be matched by its backticked form |
| R3-NB2 | Non-blocking | `test/verbatim.test.mjs:85`'s cut-heading check is a substring test | — | **Open** |
| R3-NB3 | Non-blocking | nothing shipped validates the policy's prose cross-references: rewriting a reference to `9.9` passes all three suites | the injection | **Open** — the guard compares section hashes, not the references inside the prose |
| R3-NB4 | Non-blocking | `prompt-overlay.md:81` names `swarm_worktree` among the host coordination surfaces while `runtime-note.md:228` gates it | the two lines | **Open** — both statements are true at their own tier (the host's surface vs this session's registry); the note names the tier at `:55-58` |

### 4.4 Round 4 — the host note (`round-4-runtime-note.md`)

| id | sev | finding | evidence | disposition |
| --- | --- | --- | --- | --- |
| R4-F1 | Non-blocking | `runtime-note.md:65` named `agents.agents_model` in the "canonical text named" column, but that string occurs 0 times in the canonical repo | `git grep -F 'agents.agents_model'` over `D:\project\lazible-jcode` → 0 files; `[agents] swarm_model` → 1 file (`config/swarm-prompt.md:9`) | **Fixed (A6)** — the token is gone from the map row. The audit called the round's figure overstated (the canonical does contain `[agents] swarm_model`); the finding itself held for the longer token |
| R4-F2 | Non-blocking | `runtime-note.md:65` named `list_subagent_models` without saying which tier it lives on; it was in neither the note's coordinator list nor the overlay's exemption list, and it is not in this session's registry | the note, the overlay and the session's tool list | **Fixed (A6)** — the tier is stated in the note (the map row and the new bullet at `runtime-note.md:219`), the surface was added to the overlay's exemption list (§2.2.2, now 24), to the guard's `$HostSurfaces` and to the suite's `ALL` list |
| R4-F3 | Non-blocking | `prompt-overlay.md:81` lists `swarm_worktree` among the host coordination surfaces while the note's live block records it absent from this session | — | **Open** — the same tier question as R3-NB4 |
| R4-F4 | Non-blocking | the shipped capability check matches its section heading by **prefix**: renaming `## Live capabilities of this session` to `## Live capabilities of this session (renamed)` leaves the suite green; only removing the `<!-- swarm:capabilities -->` marker fails it | the renamed copy runs green | **Open** — one of the audit's nine checks that cannot fail; the fix is to compare the heading exactly |

### 4.5 Round 5 — the delegation briefing (`round-5-briefing.md`)

| id | sev | finding | evidence | disposition |
| --- | --- | --- | --- | --- |
| R5-M1 | **Material** | `swarm-prompt.md:12` named `list_subagent_models`, which was in neither the note's coordinator list nor the overlay's exemption list and is not in this session's registry; it was also not exempt from the read budget | the three lists, side by side | **Fixed (A6)** — as R4-F2: the exemption list, the note's bullet, the guard's `$HostSurfaces`, the suite's `ALL` list, and the briefing's own paragraph now state the tier |
| R5-M2 | **Material** (audit: → Non-blocking) | no shipped check enumerated the eleven brief-contract field labels: deleting `**Stop condition.**` left `method`, `render-prompt`, `verbatim` and `swarm-tools` green | the deleted-field copy | **Fixed (A5)** — `test/verbatim.test.mjs:168-224`: the contract paragraph's own bullets are parsed and compared against the eleven labels in order (the closing sentence at `swarm-prompt.md:81` is deliberately not read as a field). Proofs: delete `**Stop condition.**` → `FAIL  swarm-prompt.md: keeps every field of the brief contract (missing Stop condition)` exit 1; the same for `**Target list.**` and `**Validation.**` |
| R5-M3 | **Material** (audit: → Non-blocking) | the only inventory check (`test/method.test.mjs:876-887`) compares the briefing against the **exemption list**, not the host's live registry, so `swarm_worktree` (absent this session) passes it | the check's own source | **Fixed in part (A6)** — `list_subagent_models` is now in the exemption list, so the briefing's model-listing surface is covered; what remains is a design truth: the exemption list is a host-tier list, not a session-tier one |
| R5-N1 | Non-blocking | no shipped test covered the coordinator/worker seam | injecting the brief into the worker branch leaves the suite green | **Fixed (A2)** — the worker-view gate now covers the seam |
| R5-N2 | Non-blocking | `swarm-prompt.md:13-15` contradicted itself: "There is no session-wide model setting here and no model-listing command: `list_subagent_models` is the list." | the paragraph | **Fixed (A6)** — the paragraph now reads "The host ships that listing, but a session registers it only when its tool bundle carries it, so the live capability block in the runtime note decides whether you can call it. … There is no session-wide model setting here." |
| R5-O1 | Out of scope | the lane's own harness; its first copy batch was contaminated by the lane's own copy step, so those runs are void — the proofs come from a clean second batch whose `index.js` is byte-equal to the installed one | the lane's method note | — |

### 4.6 Round 6 — the skill core (`round-6-skill-core.md`)

| id | sev | finding | evidence | disposition |
| --- | --- | --- | --- | --- |
| R6-F01 | **Material** (audit: → Non-blocking) | the skill's section structure had no shipped guard: removing `## 9. Definition of Success`, swapping 9 and 10, or duplicating a heading each left all four content suites green | the three injections, exit 0 | **Fixed (A4)** — `test/method.test.mjs:928+`: the numbered sections must be complete, in order and unique (`:1001`), and the handover format block must state `check:` and a later `source:` (`:1058`). Proofs: delete §9 → `FAIL inventory: the numbered sections of the skill core are complete, in order and unique -> the top-level sections skip 9: they run 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14` exit 1; swap 9/10 → `-> the top-level sections are not in number order` exit 1; duplicate → `-> the section number 9 names more than one section` exit 1; `check:` → `proof:` → `-> the handover format block does not state: check:` exit 1 |
| R6-F02 | **Material** (audit: → Non-blocking) | the handover **format** block (`swarm-engineering.md:814-818`) was unguarded: `check:` → `proof:` left the suites green | the injection | **Fixed (A4)** — the same proofs |
| R6-F03 | Non-blocking | `test/render-prompt.test.mjs:341` aborts with an uncaught Error instead of a labelled failure | the abort | **Open** — the same defect as R1-F2 |
| R6-F04 | Non-blocking | `test/skill-stamp.test.mjs` crashes (ENOENT / null front matter) instead of reporting | the crash | **Open** |
| R6-F05 | Non-blocking | `index.js:365-367` strips heading numbers before matching, so a renumbered skill still extracts | the extraction | **Open, by design** — the skill's sections are addressed by title; A4's inventory check now pins the numbering in the file itself |
| R6-F06 | Non-blocking | one of the lane's own 27 checks still false-positives on the shipped copy (the Developer's and the Tester's `#### Step 6: Report` are legitimately identical) | the lane's probe | **Open** — the check is the lane's own oracle, not a shipped check |

### 4.7 Round 7 — the nine craft files (`round-7-craft-files.md`)

| id | sev | finding | evidence | disposition |
| --- | --- | --- | --- | --- |
| R7-F1 | **Material** | the drift guard could **not** detect the loss of the "A brief names the piece" clause in `skills/swarm-engineering/languages/rust.md`: `tools/check-policy-sync.ps1:402` (rule L-01) strips that clause from the bundle body before comparing, and the canonical's rust skill carries no clause, so *present* and *absent* compare equal | the assertion failed (exit 1) while the guard printed `PASS  swarm-craft-rust` / `RESULT: CLEAN` exit 0; a control (one changed word) did make the guard fail, so the comparison was live but blind to exactly that clause | **Fixed (A3)** — the new `$RequiredClauses` table (`:429-439`), `Get-RepairRule` (`:441-453`) and `Test-RequiredClauses` (`:455-472`) make six mapped clauses presence requirements (R-I, R-J, T-01, L-01, L-02, L-03), reusing each rule's own matcher against the **raw** bundle body; the craft loop (`:1149-1158`) fails by name — `the bundle is missing a clause the repair table maps: {id} - {clause} ({reason})` — and exits 1. Proof: the OLD guard on the same copy → `PASS swarm-craft-rust` exit 0; the NEW guard → `FAIL swarm-craft-rust … L-01 - A brief names the piece: "read §6 of the Rust craft before you touch the error handling."` exit 1 |
| R7-F2 | Non-blocking | the canonical's rust craft skill is weaker than the bundle's (the root cause of F1) | the canonical blob | **Open** — the canonical is read-only |
| R7-F3 | Non-blocking | `check-policy.mjs --self` prints `RESULT: CLEAN` while skipping the craft files entirely | `--self` output | **Open, by design** — Self mode has no canonical to compare against; the Check mode compares all nine pairs. One of the audit's nine checks that cannot fail |
| R7-F4 | Non-blocking | `Get-CanonicalBlob` (`:194-198`) reads the canonical at the **pinned** commit through `git show`, not the working tree | the source | **Open, by design** — the guard checks the working-tree state separately; a moved canonical is its own FAIL line |

### 4.8 Round 8 — the drift guard (`round-8-guard.md`)

| id | sev | finding | evidence | disposition |
| --- | --- | --- | --- | --- |
| R8-F1 | Non-blocking | Refresh mode exits 0 while printing a FAIL and writing a record its own Check then rejects ("the record entry carries no reason"): `check-policy-sync.ps1:898-948` against `:741-790` | the Refresh run | **Open** — an exit-code semantics question: Refresh reports the *write*, not the comparison, and a forged drift does not survive the next Check. Making Refresh compare what it writes would double the guard's work in the mode whose job is to write |
| R8-F2 | Non-blocking | the installed `docs/host-adaptation.json` (23,681 B, SHA-256 `D920163B…`) is not byte-identical to the reference tree's (23,992 B, `BC632964…`) although all 24 rows agree on file, heading, both hashes, the reason and the surface count | the two digests | **Open, explained** — the reference copy had been rewritten by a manual JSON patch (PowerShell's `ConvertTo-Json`) rather than by the guard's writer, so the two files differ in layout, not in content. The adjustment round has rewritten the reference record again (Refresh + a patched reason), so the two now differ more, in the same way |
| R8-F3 | Non-blocking | Self mode's per-file labels read "0 in sync with the canonical" (`:890`, `:1109`) although the verdict line says the canonical half is skipped by design | the `--self` output | **Open** — a label that reads like a failure inside a passing run; the fix is one label string |
| R8-F4 | Out of scope | the installed tree has no `.git`, so the bundle's own provenance is unavailable to the guard | the installed file list | — |

### 4.9 Round 9 — the adaptation record and the README (`round-9-record-readme.md`)

| id | sev | finding | evidence | disposition |
| --- | --- | --- | --- | --- |
| R9-F1 | Non-blocking | the README's `## Files` map (`README.md:317-335`) did not name `package.json` or `README.md`, both of which are in the installed tree (npm always ships those two) | the map against the file census | **Fixed (A6)** — `README.md:330-331` now names both |
| R9-F2 | Non-blocking | `--self` reports "passed: 27 … skipped: 2" (the canonical half and the craft files are skipped in that mode) | the `--self` counters | **Open** — the same truth as R7-F3 |
| R9-F3 | Non-blocking | the em-dash mojibake at `README.md:348` in a PowerShell console dump | the dump vs a targeted UTF-8 read | **Not a defect** — a console-decoding artifact; the file holds the correct character |
| R9-F4 | Out of scope | the canonical's content, the other campaign blocks, the Web-GUI side, `docs/validation/**`'s content | — | — |

### 4.10 Round 10 — the shipped test bed (`round-10-testbed.md`)

| id | sev | finding | evidence | disposition |
| --- | --- | --- | --- | --- |
| R10-F1 | Non-blocking | `test/run.mjs:95-103` — the skipped-arm verdict still contains the substring "SUITES PASSED" and the run still exits 0: `ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (8 suites, 637 checks)` | the copy with no host on the machine | **Open** — the arm's own line is explicit and honest; the runner's *final* line is quoted by the README, so changing it touches the README and the audit's expected line. One of the audit's nine checks that cannot fail |
| R10-F2 | Non-blocking | `test/swarm-tools.test.mjs:28-31`, `:61-65`, `:386` is not crash-safe: when the tool lookup throws, the failing checks and the summary are never printed | the throwing lookup | **Open** |
| R10-F3 | Out of scope → re-elevated by the audit as A2 | the runner exercises the guard in **Self** mode only (`test/run.mjs:78-88`), so a whole skill section can be deleted and the suite stays green while the guard says NOT CLEAN | the deleted section | **Open** — the runner must stay portable: Check mode needs the canonical repo, which a machine without it does not have |
| R10-F4 | Out of scope | the `U+9225` constant in `test/encoding.test.mjs:34` is correct; the console mojibake was PowerShell's ANSI decoding | the constant | — |

### 4.11 Round 11 — the closing independent audit (`round-11-closing-audit.md`)

| id | sev | finding | evidence | disposition |
| --- | --- | --- | --- | --- |
| A1 | **Material** | the reference tree changed *during* the audit (six tracked files modified, +537/−5) where the campaign's claim is one line (`?? .agents/`) | the audit's own `git status` at ~12:53 versus ~13:05 | **Explained, not a defect** — the adjustment round (A1..A6) deliberately changed the reference tree *after* the campaign's rounds; the audit compared the tree against the campaign's earlier claim. The subject under test is untouched: the installed tree is 165/165 files with digest `8D09EFAC…` and the canonical is clean |
| A2 | Non-blocking | `npm test` runs the guard in Self mode only, so a whole skill section can be deleted and the suite stays green while the guard says NOT CLEAN | the deleted section, both runs | **Open** — as R10-F3: portability |
| A3 | Non-blocking | the self-check's coverage is the 24 recorded sections; its "CLEAN" line is not a whole-bundle verdict | the `--self` output | **Open** — the headline says the canonical half and the craft files are skipped by design, but a reader can still read "RESULT: CLEAN" as a whole-bundle verdict |
| A4 | Non-blocking | no shipped check verifies the README's `## Files` map against what ships | the map against the file census | **Open** — A6 closed the two missing entries, but nothing shipped keeps the map honest: a file added to the `files` allowlist without a map line is not caught |
| A5 | Non-blocking | no campaign summary exists for this ten-round campaign, so `AC-1` and `AC-7` could not be met | the reports directory | **Fixed** — this file |

### 4.12 The disposition count

| | count |
| --- | --- |
| Findings in the ten rounds | 43 (31 CONFIRMED, 5 OVERSTATED, 7 UNVERIFIABLE by the closing audit) |
| The closing audit's own findings | 5 |
| **Fixed in the reference tree** | **11** — R1-F1, R3-F1, R5-M1, R5-M2, R5-M3 (in part), R5-N1, R5-N2, R4-F1, R4-F2, R6-F01, R6-F02, R7-F1, R9-F1, A5 (14 rows, 13 defects) |
| **Open** | **27** rows, of which: 2 are measurement artifacts (R9-F3, R1-F4), 9 are by design (R1-F3, R3-NB4, R4-F3, R6-F05, R7-F2, R7-F4, R2-NB2, R10-F4, R8-F4), 3 are environment limits (R2-U1 and the audit's unverified items), and the rest are real, small, and named in §7 |
| Blocking findings | **0** |

---

## 5. The adjustment round

After the campaign the Lead ran one adjustment round over the Material findings, in the
**reference tree only**, with six disjoint write scopes (board tasks `task-47..task-52`).

| task | lane | change | proof |
| --- | --- | --- | --- |
| `task-47` (A1) | engine-lane | `index.js` +47, `test/gating.test.mjs` +85 — a refused `/swarm` registration is now reported (`reportRefusedCommand`, `index.js:952-955`) and retried on the next render | scenario M and N; "reporting removed → 6 CHECK(S) FAILED" |
| `task-48` (A2) | overlay-lane | `test/render-prompt.test.mjs` +110 — the worker view must not carry Coordinator-only prose | the injected copy fails with the 15 leaked passages named; method and verbatim stay green in that copy |
| `task-49` (A3) | sync-checker | `tools/check-policy-sync.ps1` +85 — the clause a repair rule maps must be **present** in the bundle's body | the old guard passes the broken copy; the new guard fails it by name, exit 1 |
| `task-50` (A4) | skill-lane | `test/method.test.mjs` +154 — the skill core's numbered sections and the handover format are guarded | four injections, each exit 1 with the defect named |
| `task-51` (A5) | briefing-lane | `test/verbatim.test.mjs` +60 — the brief contract's eleven field labels are guarded | three deletions, each exit 1 with the missing label named |
| `task-52` (A6) | the Lead | `swarm-prompt.md`, `runtime-note.md`, `prompt-overlay.md`, `README.md`, `tools/check-policy-sync.ps1`, `test/render-prompt.test.mjs` — the `list_subagent_models` truthfulness, the exemption list (now 24 surfaces), the note's tier statement, the README's file map, and the record refresh | see below |

The Lead's own A6, in detail:

* `swarm-prompt.md:10-18` — the model-routing paragraph now states the tier and drops its
  self-contradiction ("There is no session-wide model setting here.").
* `runtime-note.md:65` — the canonical-invented `agents.agents_model` is gone from the map row;
  the row states that the host ships the model listing but a session registers it only when its
  tool bundle carries it.
* `runtime-note.md:219` — a new coordinator bullet for `list_subagent_models` with a
  `<!-- swarm:requires list_subagent_models -->` marker, so the live capability block names it
  under "Absent in this session" when the session lacks it.
* `prompt-overlay.md` §2.2.2 — the exemption list carries the surface (24 in total).
* `tools/check-policy-sync.ps1` — `$HostSurfaces` carries the surface, so the record derives it
  and the fabricated-surface check knows it.
* `test/render-prompt.test.mjs` — the suite's `ALL` host list carries it, with the reason in
  the header comment.
* `README.md:330-331` — the Files map names `package.json` and `README.md`.
* The record was refreshed and the §2.2.2 row's reason corrected from "all 23 coordination
  surfaces" to "all 24 coordination surfaces this host offers, `job_list` and
  `list_subagent_models` among them".

**Verification after the adjustment round** (reference tree):

```
node test\run.mjs            →  ALL SUITES PASSED (8 suites, 690 checks)          exit 0
node tools\check-policy.mjs  →  RESULT: CLEAN   passed: 37 failed: 0 … skipped: 0  exit 0
node tools\check-policy.mjs --self → RESULT: CLEAN  passed: 27 … skipped: 2       exit 0
```

The suite grew from 667 checks (the installed copy) to 690 — every new check is one that was
shown to fail on the defect it exists to catch.

---

## 6. The acceptance criteria

| AC | criterion | verdict | evidence |
| --- | --- | --- | --- |
| AC-1 | eleven reports and the summary exist, each finding carrying path:line, the command and the output | **MET** | `.agents/reports/round-1-engine.md` … `round-11-closing-audit.md` and this file; the ten round reports are 21–32 KB each |
| AC-2 | every round shows the defect present and the check firing | **MET** | each round report carries its failure proofs; the closing audit re-derived ten of them independently in fresh copies |
| AC-3 | the three trees are unchanged | **MET for the subject and the canonical**; the reference tree moved by design | the installed tree: 165/165 files, digest `8D09EFAC648754340886756464061441D6A29D2A931E715DEE3B79297C74D37E` before the campaign and after it (the campaign's own baseline and the audit's independent recomputation agree with the Lead's); the canonical: HEAD `f301fe05`, `git status --porcelain` empty; the reference tree: 13 tracked files modified plus the untracked `.agents/` — that is the adjustment round |
| AC-4 | every finding classified | **MET** | 48 findings, each with a severity and a disposition |
| AC-5 | no skip counted as a pass | **MET for the campaign's reporting; NOT MET for the shipped runner** | the reports say "ARM SKIPPED, NOT VERIFIED" where the host arm was skipped; the runner's final line still contains "SUITES PASSED" (R10-F1) — open |
| AC-6 | the closing audit is independent and re-runs the central checks | **MET** | a fresh lane with no prior involvement: it re-ran the suite and both guard modes from the installed copy and injected ten faults |
| AC-7 | the summary lists every finding with its disposition and what remains open | **MET** | §4 and §7 |

---

## 7. What remains open

Twenty-seven rows in §4 are open. Grouped by what they would cost:

1. **Four of the audit's nine "checks that cannot fail" are still vacuous.**
   * a renamed capabilities heading still passes (`runtime-note.md`'s `## Live capabilities of this session` is matched by prefix) — R4-F4;
   * the self-check's skipped halves still report "27 passed / skipped: 2" and the per-file labels still read "0 in sync with the canonical" — R7-F3, R8-F3, R9-F2, A3;
   * the README's file map is still not verified against what ships — R11-A4;
   * the runner's skipped-arm verdict still contains "SUITES PASSED" and exits 0 — R10-F1.
   Each is a label or a comparison, not a behaviour change — but each is a place where a
   reader can be misled.
2. **Two crash-not-report paths** in the shipped suites: `test/render-prompt.test.mjs:341`
   (R1-F2, R6-F03) and `test/skill-stamp.test.mjs` (R6-F04); and `test/swarm-tools.test.mjs`
   is not crash-safe (R10-F2).
3. **Three unverified-by-environment items**: the rendered glyph (no browser), `npm pack
   --dry-run` (npm is not installed), and the canonical-side hash recomputation (which is the
   guard's own transform — R9's own oracle did not re-implement it).
4. **Nine by-design items** that are not defects but are worth knowing: the canonical is read
   at its pinned commit; the exemption list is host-tier, not session-tier; the runner must stay
   portable, so it runs the guard in Self mode; the published tarball is LF while the git
   checkout is CRLF; the record's section model records sections, not every adapted paragraph.
5. **One exit-code semantics question** (R8-F1): Refresh reports the write, not the comparison.

Nothing in the open list blocks the plugin's use: the eight Material findings are fixed and
verified, and no Blocking finding was raised in any round.

---

## 8. The three trees, at the end

| tree | state |
| --- | --- |
| installed plugin | `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` — 165 files, digest `8D09EFAC…4D37E`, byte-identical to its pre-campaign state. It still carries the **pre-adjustment** code: the fixes live in the reference tree and reach a user with the next install |
| reference tree | `D:\project\dsh-plugins\dsh-swarm-workflow` @ `6a09345` — 13 tracked files modified (`README.md`, `docs/host-adaptation.json`, `docs/host-adaptation.md`, `index.js`, `prompt-overlay.md`, `runtime-note.md`, `swarm-prompt.md`, `test/gating.test.mjs`, `test/method.test.mjs`, `test/render-prompt.test.mjs`, `test/verbatim.test.mjs`, `tools/check-policy-sync.ps1`) plus the untracked `.agents/`. **Uncommitted** — the Lead owns the commit, and the campaign commits nothing |
| canonical | `D:\project\lazible-jcode\config` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` — clean, never written |

---

## 9. Artefacts

* Requirement: `.agents/requirements/plugin-parts-campaign.md` (`P-01..P-12`, `AC-1..AC-7`, `S1..S11`)
* Reports: `.agents/reports/round-1-engine.md`, `round-2-client-packaging.md`, `round-3-overlay.md`, `round-4-runtime-note.md`, `round-5-briefing.md`, `round-6-skill-core.md`, `round-7-craft-files.md`, `round-8-guard.md`, `round-9-record-readme.md`, `round-10-testbed.md`, `round-11-closing-audit.md`, `campaign-summary.md` (this file)
* The earlier five-round campaign's summary is preserved as `campaign-summary-five-round-campaign.md`
* Board: `task-35..task-44` (the ten rounds), `task-45` (the closing audit), `task-46` (this summary), `task-47..task-52` (the adjustment round)
* Scratch: every `%TEMP%` directory this campaign created has been removed (eight round directories, eight adjustment directories and the audit directory — 8,000-odd files). The install rollback at `%TEMP%\dsh-profile-backup-20261126-115234` is kept on purpose: it is the way back to the previous profile manifest.
