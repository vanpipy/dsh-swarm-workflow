# Plugin-parts test campaign — the newly installed plugin, 10 rounds

## What this campaign is

The subject under test is the **installed plugin** — the artifact the user's DSH now runs:

- **Installed tree (subject):** `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`
  (installed 2026-11-26 from `github:vanpipy/dsh-swarm-workflow` @ `6a09345`; a real directory, 165 files, no `.git`, LF line endings).
- **Reference tree (comparison only):** `D:\project\dsh-plugins\dsh-swarm-workflow` @ `6a09345` (working copy, CRLF endings).
- **Canonical policy source (READ-ONLY):** `D:\project\lazible-jcode\config` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.

Ten rounds, one per part of the plugin. Every round is a test round: it must produce evidence that
the part behaves, and it must prove its checks can fail.

## Shared constraints (bind every round)

- **S1 — The installed tree is READ-ONLY.** pnpm materialises `node_modules` from a global store via
  hardlinks; writing into it can corrupt that store. Any mutation happens in a copy under `%TEMP%`.
- **S2 — The reference tree is NOT mutated by a lane.** The only file a lane writes is its own report.
- **S3 — The canonical repo is READ-ONLY.** Never write to `D:\project\lazible-jcode`.
- **S4 — No new dependency, no network fetch, no commit, no push.** The Lead owns commits.
- **S5 — A check that passes whatever happens is not verification.** Every round must (a) name the
  defect each check is meant to catch, (b) show the observed behaviour **with that defect present**
  (inject it into a `%TEMP%` copy, never into the installed or reference tree), and (c) show the check
  green on the shipped copy. A round that only reports the shipped copy as green has NOT met its
  requirement.
- **S6 — SKIPPED is never PASSED.** A check that could not run is reported as skipped/unverified with
  the reason. Never count a skip as a pass.
- **S7 — Environment.** `node` is NOT on PATH: use
  `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`.
  The only working shell is `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`
  (Windows PowerShell 5.1; `pwsh` and `powershell.exe` are not on PATH). `npm` is not installed.
- **S8 — One write per lane.** The lane's only write is its own report file. Lanes do not fix
  anything, do not edit the requirement file, the board, or another lane's report.
- **S9 — Facts, not impressions.** Every finding carries `path:line` (path relative to the tree it is
  in), the exact command, and the observed output. A claim without a reproducible command is not a
  finding.
- **S10 — Already established; do not re-derive.** The installed copy's content is byte-identical to
  `6a09345` for the three policy files (SHA-256 `FAE9F18E…0210533` prompt-overlay.md,
  `E0B166C2…AFFFA4` runtime-note.md, `D49127C3…54EE09` swarm-prompt.md — matching both trees);
  `node test\run.mjs` there gives `ALL SUITES PASSED (8 suites, 667 checks)` exit 0;
  `node tools\check-policy.mjs --self` gives exit 0 `RESULT: CLEAN` (27 passed / 0 failed /
  2 skipped by design); the record's stored hashes match both copies.
  **The record's JSON shape is not `{files:[...]}` — read the real shape before asserting on it.**
- **S11 — No lane reads another lane's report before writing its own.** Cross-talk defeats
  independence. Write the report first; you may read other reports afterwards only to avoid duplicating
  a finding, and you must then say so.

---

## LANE BRIEFING (read this before your P-XX block)

**Subject under test (READ-ONLY for every lane):**
`C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`
— a real directory installed 2026-11-26 from `github:vanpipy/dsh-swarm-workflow` @ `6a09345`;
165 files; **no `.git`**; LF line endings (the reference tree is CRLF).

**Reference tree (comparison only, READ-ONLY for every lane):**
`D:\project\dsh-plugins\dsh-swarm-workflow` — git HEAD `6a09345`, working copy in CRLF.

**Canonical policy source (READ-ONLY, never write):**
`D:\project\lazible-jcode\config` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.

**Hard rules (a lane that breaks one has failed the round):**

- The installed tree is READ-ONLY. pnpm materialises it from a global store via hardlinks; a write
  into it can corrupt that store. Every mutation happens in a copy under
  `%TEMP%` = `C:\Users\leroy\AppData\Local\Temp`, in a directory named for your round alone
  (e.g. `%TEMP%\dsh-campaign-r3-overlay\`).
- The reference tree is not mutated by a lane. The only file a lane writes is its own report.
- The canonical repo is never written.
- No new dependency, no network fetch, no commit, no push.
- A check that passes whatever happens is not verification. For each check: name the defect it
  catches, show the behaviour **with the defect present** (inject into a `%TEMP%` copy), and show it
  green on the shipped copy. A round that only reports the shipped copy as green has NOT met its
  requirement.
- SKIPPED is never PASSED. A check that could not run is reported as skipped/unverified with the
  reason.
- A lane never reads another lane's report before writing its own.
- A lane reports; it never fixes. Do not edit anything you find.

**Environment:**

- `node` is NOT on PATH. Use
  `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`.
- The `pwsh` tool works as-is (the Lead used it successfully) and runs **Windows PowerShell 5.1**.
  `pwsh` and `powershell.exe` are NOT on PATH, so when a script must be launched as a **child
  process** use the absolute path
  `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`. The same applies to `node.exe`.
  `npm` is NOT installed.
- The host's live tool registry: establish it from the packed `D:\software\dsh\resources\app.asar`
  (`test/lib/host-cordis.mjs` already extracts from it) and/or the host's own plugin docs inside it.
  Say in your report how you established the registry.

**Craft to load before designing checks:** the skills `swarm-craft-tester` and `swarm-craft-shared`
(plus `swarm-craft-typescript` / another language piece if your round reads language files).
Apply them: choose the oracle, make the check discriminate, cover the boundary, prove the check can
fail, report honestly.

**Evidence budget:** the number of tool calls your brief gives. It bounds your investigation phase.
At the budget, stop investigating, write the report, and mark every item you did not cover as
UNVERIFIED with the reason. You cannot raise your own budget.

**Stop condition:** you end with a conclusion and the list of items you did not cover. A lane that
ends with a question has not finished.

**Report contract.** Your report has these sections, in this order:

1. **Verdict** — one line per acceptance criterion: MET / NOT MET / UNVERIFIED, with the one command
   that proves it.
2. **Commands** — what you ran, verbatim, with the output.
3. **Failure proofs** — for each check: the injected defect, where you injected it, and the observed
   failure. A check with no failure proof is NOT MET — write that down.
4. **Findings** — each with severity (Blocking / Material / Non-blocking / Out of scope), `path:line`,
   the command, and the observed output.
5. **Not covered** — every target you did not read or check, and why.
6. **Requirement id and board task id** you are citing.

Then reply to the Lead with: the requirement id, the verdict, the finding count by severity, and the
report path. Do not paste the report back.

---

## P-01 — the runtime engine (`index.js`)

- **requirement:** The shipped engine composes the coordinator prompt and the worker prompt from the
  **installed** copy's own markdown, extracts the worker cut and the skill sections, registers the
  swarm primitives and the `/swarm` command, and keeps the skill catalogue in sync — and each of those
  behaviours is covered by a check that discriminates.
- **fault class:** a broken worker cut or a broken skill-section extraction (an engine that silently
  composes the wrong text), and a swallowed registration error (the `reportRefusedRegistration` /
  `reportFailedSkillSync` seams around `index.js:918`, `:935`, `:950`, and the residual catch near
  `:1635`).
- **check:** (a) each claim cites `index.js:line` in the installed tree plus the command and output
  that observed it; (b) inject the fault class into a `%TEMP%` copy and show the engine's observable
  behaviour changes AND the round's check fires; (c) the shipped copy is green on the same checks.
- **source:** installed `index.js` (1701 lines); the host model in `test\lib\host-cordis.mjs`; the
  suites `test/gating.test.mjs`, `test/render-prompt.test.mjs`, `test/skill-stamp.test.mjs`.
- **report:** `.agents/reports/round-1-engine.md`

## P-02 — the client bundle and the package surface (`client.js`, `package.json`, `cordis.patch.yml`, `locale/`)

- **requirement:** The installed package exposes exactly the plugin the host expects — the client
  module registers the composer-dock slot under the right id, the manifest declares the plugin name
  and the injection surfaces, the cordis patch is valid, and the shipped file set matches the
  `files` allowlist exactly (nothing needed is missing, nothing undeclared is present).
- **fault class:** a file needed at runtime left out of the `files` allowlist (a package that installs
  and then breaks), and an extra file shipped that the README claims is not shipped (the class of the
  earlier `docs/validation` contradiction).
- **check:** (a) compare the installed file set against the `files` allowlist in the manifest, both
  directions, and compare every README claim about what ships against the installed tree; (b) inject
  each fault class into a `%TEMP%` copy of the manifest/tree and show the set comparison fires;
  (c) the shipped copy is green.
- **source:** installed `package.json`, `client.js`, `cordis.patch.yml`, `locale/en.json`,
  `locale/zh.json`, `icon.svg`; the manifest in
  `C:\Users\leroy\.dsh\profiles\desktop\package.json`.
- **report:** `.agents/reports/round-2-client-packaging.md`

## P-03 — the coordinator policy (`prompt-overlay.md`)

- **requirement:** The installed policy overlay carries the coordinator's rules, sections 1-12, with
  the worker cut at section 12 and an exemption list that agrees with the runtime note in both
  directions; every host surface it names is a surface this host actually offers.
- **fault class:** a Jcode-only surface leaking into the overlay (a name the host does not have), and
  the worker cut leaking past section 12 (a worker receiving coordinator-only rules).
- **check:** (a) parse the installed overlay's sections and the worker cut and compare them against
  the live capability list; (b) inject each fault class into a `%TEMP%` copy and show the check fires;
  (c) the shipped copy is green.
- **source:** installed `prompt-overlay.md` (565 lines), `runtime-note.md` (270 lines);
  `test/method.test.mjs`, `test/render-prompt.test.mjs`.
- **report:** `.agents/reports/round-3-overlay.md`

## P-04 — the host note (`runtime-note.md`)

- **requirement:** The installed host note describes THIS host: its surface map, its live capability
  block, and the `<!-- swarm:requires X -->` markers it feeds to the engine all name surfaces the
  host really offers, and the map's left-hand column (the Jcode surfaces) is accurately paired.
- **fault class:** a marker naming a tool the host does not have (the engine would then advertise a
  capability that does not exist), and a surface-map row whose right-hand side is not a real host
  surface (the map would teach a lane to call something that is not there).
- **check:** (a) read every `swarm:requires` marker and every right-hand column entry in the map and
  check it against the host's live tool registry, with the command that shows the registry;
  (b) inject each fault class into a `%TEMP%` copy and show the engine's capability block changes and
  the check fires; (c) the shipped copy is green.
- **source:** installed `runtime-note.md`; the engine's `parseRuntimeNote` / `capabilityBlock`
  (`index.js:337`, `:663`); the host's packed `app.asar` tool registry.
- **report:** `.agents/reports/round-4-runtime-note.md`

## P-05 — the delegation briefing (`swarm-prompt.md`)

- **requirement:** The installed briefing tells a Coordinator everything a lane brief must carry and
  every lane mechanic it may use, and each mechanism it names works on this host.
- **fault class:** a required brief-contract field missing from the briefing (a lane dispatched with
  an incomplete contract), and a lane mechanic named that this host does not offer (a lane that tries
  to steer a surface that is not there).
- **check:** (a) extract the briefing's brief-contract field list and compare it with the field list
  the briefing itself demands of a brief, and check each named mechanic against the host's live tool
  registry; (b) inject each fault class into a `%TEMP%` copy and show the check fires; (c) the shipped
  copy is green.
- **source:** installed `swarm-prompt.md` (144 lines); the host's live tool registry.
- **report:** `.agents/reports/round-5-briefing.md`

## P-06 — the skill core (`skills/swarm-engineering/swarm-engineering.md`)

- **requirement:** The installed skill states the method and the handover format, and the sections the
  engine hands to a worker are the sections the skill actually has — the skill file and the engine's
  extraction agree.
- **fault class:** the skill's heading renamed or removed so the engine's section extraction silently
  drops it (a worker gets a skill without its method), and the requirement format
  (`requirement:` / `check:` / `source:`) broken in the skill text.
- **check:** (a) compare the installed skill's headings with the engine's `WORKER_SKILL_SECTIONS`
  extraction and with the handover-format text; (b) inject each fault class into a `%TEMP%` copy and
  show the extraction/check fires; (c) the shipped copy is green.
- **source:** installed `skills/swarm-engineering/swarm-engineering.md` (889 lines);
  `index.js:109` `WORKER_SKILL_SECTIONS`; `test/render-prompt.test.mjs`, `test/skill-stamp.test.mjs`.
- **report:** `.agents/reports/round-6-skill-core.md`

## P-07 — the craft files (`skills/swarm-engineering/shared.md`, the three role files, the five language files)

- **requirement:** All nine craft files the engine registers are present in the installed copy, each
  carries the clauses the engine and the guard rely on, and the five language files hold the same
  section count as each other.
- **fault class:** a language file missing the "a brief names the piece" clause (the exact class the
  earlier audit missed in `typescript.md`), and a language file with a different section count from
  its four siblings.
- **check:** (a) assert, per file, the presence of each required clause and the section count, for all
  nine files; (b) inject each fault class into a `%TEMP%` copy and show the assertion fires;
  (c) the shipped copy is green on all nine files.
- **source:** installed `skills/swarm-engineering/{shared,developer,tester,reviewer}.md` and
  `skills/swarm-engineering/languages/{python,java,go,typescript,rust}.md`;
  `index.js:77` `CRAFT_FILES`; the guard's L-01/L-02/L-03 rules.
- **report:** `.agents/reports/round-7-craft-files.md`

## P-08 — the drift guard (`tools/check-policy-sync.ps1`, `tools/check-policy.mjs`)

- **requirement:** The guard, run **from the installed copy**, compares the shipped policy files
  against the canonical pin and reports each of its documented states distinguishably, with the
  documented exit codes, and it does so without needing a `.git` directory in the bundle it checks.
- **fault class:** a moved canonical, a dirty canonical working tree, an unreadable bundle file, an
  unknown wrapper argument, and the installed tree itself (no `.git`) — each must land in its own
  documented bucket and exit code, and none may read as a silent pass.
- **check:** (a) run the guard from the installed copy in every mode and record the exit code and
  bucket counts; (b) inject each fault class into a `%TEMP%` copy and show the outcome is
  distinguishable from the clean run; (c) the shipped copy is clean.
- **source:** installed `tools/check-policy-sync.ps1` (1121 lines), `tools/check-policy.mjs` (94 lines);
  the canonical repo (read-only).
- **report:** `.agents/reports/round-8-guard.md`

## P-09 — the adaptation record and the README (`docs/host-adaptation.json`, `docs/host-adaptation.md`, `README.md`)

- **requirement:** The record describes the plugin as installed — every stored hash matches the
  installed bytes, every JSON row has its Markdown counterpart row-for-row, and every README claim
  about what the package ships, what the suite covers and what the guard reports is true of the
  installed tree.
- **fault class:** a record row whose hash no longer matches the installed file (the record lies), and
  a README sentence that contradicts the shipped package (the earlier `docs/validation` class).
- **check:** (a) hash every file the record pins and compare with the stored value; (b) compare the
  JSON rows with the Markdown table rows in both directions; (c) check each README shipping claim
  against the installed file set; (d) inject each fault class into a `%TEMP%` copy and show the check
  fires.
- **source:** installed `docs/host-adaptation.json` (312 lines), `docs/host-adaptation.md` (157 lines),
  `README.md` (418 lines).
- **report:** `.agents/reports/round-9-record-readme.md`

## P-10 — the shipped test bed (`test/*.mjs`, `test/run.mjs`, `test/lib/*`)

- **requirement:** The suite that ships with the plugin really tests what it claims: for a sample of
  its checks, the defect the check claims to catch, injected into a `%TEMP%` copy, makes the suite
  fail — and without the defect the suite is green.
- **fault class:** a check that cannot fail (a test that passes whatever happens), and a suite arm
  that reports SKIPPED in a way that reads as PASSED (the class of the earlier "skipped arm still
  printed ALL CHECKS PASSED").
- **check:** (a) pick a documented sample across the suites, inject each sampled defect, run the suite
  on the `%TEMP%` copy, and record the non-zero exit and the named failing check; (b) run the same
  suite on the shipped copy and record the green result; (c) report the sample size and how the
  sample was chosen.
- **source:** installed `test/run.mjs` (103 lines), `test/method.test.mjs`, `test/render-prompt.test.mjs`,
  `test/gating.test.mjs`, `test/swarm-tools.test.mjs`, `test/verbatim.test.mjs`,
  `test/skill-stamp.test.mjs`, `test/encoding.test.mjs`, `test/lib/*`.
- **report:** `.agents/reports/round-10-testbed.md`

---

## P-11 — the closing independent audit

- **requirement:** An independent reader, with no stake in any round's conclusion, re-runs the
  campaign's central checks on the installed plugin and reports which findings survive, which are
  overstated, and which checks cannot fail.
- **fault class:** a finding that the shipped plugin does not actually exhibit (an overstatement).
- **check:** (a) re-run at least the guard, the suite and one fault injection per round from the
  installed copy; (b) name every finding it refutes, with the command that refutes it.
- **source:** all ten round reports, the installed tree, the canonical repo (read-only).
- **report:** `.agents/reports/round-11-closing-audit.md`

## P-12 — the campaign summary

- **requirement:** One file that names every finding of the campaign with its severity, its evidence
  and its disposition, states what was verified and what was not, and states what remains open.
- **check:** every finding in the ten round reports appears with a disposition; every disposition is
  either "fixed in the reference tree" (with the command that proves it) or "open" (with the reason).
- **source:** the ten round reports and the closing audit.
- **report:** `.agents/reports/campaign-summary.md`

---

## Campaign acceptance criteria

- **AC-1** All eleven round reports plus the campaign summary exist, each finding carrying `path:line`,
  the command, and the observed output.
- **AC-2** Every round shows the defect present -> the check fires (the failure proof). A round
  without a failure proof is NOT met.
- **AC-3** The installed tree, the reference tree and the canonical repo are unchanged by the lanes
  (proved by a hash of the installed tree and `git status` of the reference tree before and after).
- **AC-4** Every finding is classified Blocking / Material / Non-blocking / Out of scope.
- **AC-5** No skip is counted as a pass; unverified items are listed as unverified with the reason.
- **AC-6** The closing audit is independent and re-runs the central checks itself.
- **AC-7** The campaign summary lists every finding with its disposition and what remains open.
