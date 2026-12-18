# Fix round — swarm-plugin consistency audit (F-01 … F-29)

Work item: `swarm-plugin-consistency-fixes`.
Requirement set: `.agents/requirements/swarm-plugin-consistency-fixes.md` (F-01 … F-29).
Requested by: the user — "优化，修复" (optimise, fix) of the audit in `.agents/reports/audit-summary.md`.
Bundle: `D:\project\dsh-plugins\dsh-swarm-workflow` (git HEAD `7653903`; **nothing committed by this work item**).
Canonical: `D:\project\lazible-jcode\config` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` (tree clean, not edited).

## 1. What was fixed

| Blocks | Lane | Files | Result |
| --- | --- | --- | --- |
| F-01 … F-08 | Lane 1 (subagent) | `README.md`, `docs/validation/README.md`, `test/method.test.mjs` | The README no longer claims byte-for-byte shipping, describes the guard as a section-by-section comparison, names the three test beds, stops claiming the nine craft files share nineteen section titles, indexes every role-file section (including §1), lists `docs/host-adaptation.md`/`.json`, and eight new checks now enforce those claims. |
| F-09, F-10 | Lane 3 | `skills/swarm-engineering/swarm-engineering.md`, `test/verbatim.test.mjs` | §14 → "The Verification Paths This Host Offers", §14.1 → "No End-of-Turn Trigger Exists on This Host"; the titles no longer assert a native command or an end-of-turn trigger the bodies deny. |
| F-11, F-23, F-25 | Lane 4 | `swarm-prompt.md`, `runtime-note.md` | The preamble states truthfully that the briefing reaches the Coordinator's prompt only; "Team Lead" is defined once as the Coordinator; `job_kill` (and, added by the Lead, `job_output`) appear in the runtime note's surface lists with an entry naming what they do. |
| F-12 … F-14 | Lane 2 (subagent) | `test/render-prompt.test.mjs`, `test/gating.test.mjs`, `test/lib/host-cordis.mjs`, `test/lib/asar.mjs` (new), `index.js` (declared breach) | The composed-view checks compare section sets against the files they are composed from (a truncated coordinator view now fails); a throwing registry is a defined, reported scenario, not a swallowed refusal; the `[host runtime]` arm extracts the packed `app.asar` and reports itself as **skipped, never passed**, when no host is found. |
| F-15 … F-20, F-28 | Lane 6 | `tools/check-policy-sync.ps1` (new), `tools/check-policy.mjs` (new), `package.json`, `test/run.mjs` | The guard now lives inside the bundle and runs from a fresh clone; `canonicalCommit` is derived from `git rev-parse HEAD`; the surfaces column is derived and validated; the canonical side is read at the pinned revision with `git show`; the comments name what the script actually reads; `package.json` ships `docs/` and `tools/` and exposes `npm run check:policy`. |
| F-21, F-22, F-24 | Lane 5 (+1 file of the Lead's approval) | `skills/swarm-engineering/shared.md`, `skills/swarm-engineering/languages/rust.md`, `skills/swarm-engineering/languages/go.md`, `prompt-overlay.md` | `shared.md` no longer says "when the repository is not Python"; all five language files carry the "a brief names the piece" example in one section-sign style; the policy's coordination-call list names all 22 host surfaces. |
| F-26, F-27 | Lead | `docs/host-adaptation.md`, `docs/host-adaptation.json` | The record was refreshed against the shipped text: 24 adapted sections, current hashes, a truthful reason per row, the surfaces column matching its definition, the renamed §14/§14.1 recorded with their canonical wording, `canonicalCommit` = the canonical's real HEAD, and the four mangled em dashes repaired. |
| F-29 | Lead | `D:\project\.agents\tools\` | The stale snapshot `baseline-349d065` and the old out-of-repo guard copy were deleted. |

## 2. Two defects found during the round (not in the audit)

1. **The guard re-created the mojibake it was supposed to catch.** `Refresh` read the record markdown with `Get-Content -Raw`; on Windows PowerShell 5.1 that decodes as the ANSI code page, and the rewrite re-mangled the four em dashes (bytes `e9 88 a5 3f`) that F-26 had just repaired. Fixed in `tools/check-policy-sync.ps1:522` and `:819` (`-Encoding UTF8` on both reads). The record was then repaired and re-verified after a further `Refresh`.
2. **The runtime note's surface map named `job_output`, its coordinator list did not.** Added the bullet with the same `<!-- swarm:requires job_output -->` marker as its siblings (flagged independently by two lanes). The insertion landed five times — five identical bullets at `runtime-note.md:225-229` — and was reduced to one. Neither the byte scan nor the suite caught it, because neither counts bullets; it was found by reading the composed list back.
3. **A first row-comparison script reported a false mismatch.** The predicate was wrong, not the files: a cell-wise parse shows the markdown table and the JSON carry the same 24 rows in the same order.

## 3. Verification (the Lead's own runs, after the last change)

* Guard, full mode (bundle against the canonical):
  `powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools\check-policy-sync.ps1 -Mode Check`
  → `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted | canonical @ f301fe05eecf… HEAD f301fe05eecf…`
  → `passed: 37   failed: 0   not comparable: 0   skipped: 0`, exit **0**.
* Guard, bundle half only: `node tools/check-policy.mjs --self`
  → `SELF CHECK: 24 recorded section(s), 0 drifted, canonical: SKIPPED` → `passed: 27   failed: 0 … skipped: 2`, exit **0**. The canonical half reports itself as skipped, never as passed.
* Suite: `node test/run.mjs` (Node v24.21.0) → `render-prompt` ALL CHECKS PASSED · `method` ALL CHECKS PASSED · `swarm-tools` ALL CHECKS PASSED (79) · `gating` ALL CHECKS PASSED — **host runtime arm: ran (D:\software\dsh\resources\app.asar)** · `verbatim` ALL CHECKS PASSED · `skill-stamp` ALL CHECKS PASSED · policy self-check → `ALL SUITES PASSED (7)`, exit **0**.
* Encoding scan (every file in the bundle, byte level): no invalid UTF-8; no `e9 88 a5` outside the two audit reports that quote those bytes as evidence; the U+FFFD occurrences (4 files under `docs/validation/`) sit inside historical console quotes that those documents themselves explain. The CJK hits sit in this work item's own `.agents/` records and in `locale/zh.json`.
* Working tree: 20 modified files + 5 new paths (`.agents/`, `docs/host-adaptation.{json,md}`, `test/lib/asar.mjs`, `tools/`). **No commit was made.**
* Canonical repository: `git -C D:\project\lazible-jcode status --porcelain` is empty — the user's text was not edited.

Each lane proved its own checks can fail (failure proofs on throwaway copies, then reverted): truncated coordinator view, moved worker cut, swallowed refusal, a nested heading inside §13, a dropped gated surface, a missing host runtime, a README claim restored, a Jcode token injected into a craft file, one line appended to a policy file, one line appended to a craft file.

## 4. Lane reports (the durable evidence)

`.agents/reports/fix-readme-truth.md` · `fix-check-gaps.md` · `fix-skill-headings.md` · `fix-briefing-and-runtime-note.md` · `fix-craft-and-coordination-list.md` · `fix-guard-in-bundle.md` · this file.

## 5. Left open (deliberate, and why)

* **Nothing is committed.** The requirement file forbids a commit by this work item; the working tree is the deliverable.
* **The two audit reports still contain the mangled bytes and CJK.** They quote the bytes as evidence of the finding; rewriting them would destroy the evidence they are.
* **`docs/validation/**` keeps its U+FFFD inside historical console quotes.** Those documents state that the mangling is the console code page, not the file.
* **`skills/swarm-engineering/developer.md:134` still uses "read §6 of the Python craft" as its brief example.** True for Python; a stylistic difference from the Rust example, and outside F-01 … F-29.
* **The `swarm_worktree` bullet stays in the runtime note.** `README.md:392-394` documents that a bullet whose tool is missing is dropped at composition time, so the marker is correct usage even though this session's registry lacks the tool.
* **The `[host runtime]` arm needs a host on the machine.** On this machine it ran against `D:\software\dsh\resources\app.asar`; elsewhere it prints `SKIPPED, not passed`.
