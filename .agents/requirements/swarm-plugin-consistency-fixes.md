# Requirement set — consistency fixes for the dsh-swarm-workflow bundle

**Work item:** `swarm-plugin-consistency-fixes`
**Subject:** `D:\project\dsh-plugins\dsh-swarm-workflow` (git HEAD `7653903`, 14 modified files, untracked `.agents/`, `docs/host-adaptation.md`, `docs/host-adaptation.json`)
**Source of truth for the findings:** `.agents/reports/audit-summary.md` (the consolidated consistency audit) and the five lane reports it indexes.
**Authorised by:** the user (`m01732`: "优化，修复") — the audit's proposed fix plan (audit-summary.md §6) is now the work order.
**Canonical policy text:** `D:\project\lazible-jcode\config` (the user's own text, commit `f301fe0`). The bundle is a carrier; a change to a shipped policy file is an *adaptation* and must be recorded in `docs/host-adaptation.{md,json}`.

## Shared constraints

1. The bundle's own conventions win: the plugin marker, the section shape, the `{{swarm:*}}` placeholders, the English prose of the shipped documents.
2. A shipped policy file (`prompt-overlay.md`, `swarm-prompt.md`, `skills/swarm-engineering/swarm-engineering.md`) is **not** free text: it is the user's text carried verbatim except for recorded adaptations. Every change to one is an adaptation and must end up in the record with a reason.
3. Historical records are not rewritten (the `docs/validation/audit-rounds/*` reports, `test/method-report.md`'s dated body).
4. No new runtime dependency, no new npm package, no network access.
5. A check that passes whatever happens is not verification: every new check must be shown to fail against the defect it exists to catch (a deliberate temporary corruption, then reverted).
6. The working tree is not committed by this work item; the Lead owns the commit.

---

## F-01 — the README must not claim byte-for-byte shipping

**requirement:** `README.md` must not tell the reader that the bundle ships the user's text byte for byte and that "Nothing in the shipped text is rewritten for this host", where the bundle's own adaptation record lists 24 adapted sections. The README must state what is true: the shipped text is the user's own text carried from the canonical, with the host adaptations recorded in `docs/host-adaptation.md` / `.json`.
**check:** no "byte for byte" (or "byte-for-byte") claim about the shipped text survives in `README.md`; the three occurrences named in the audit (`:10-12`, `:300-303`, `:361-363`) are restated; a `README.md` sentence links `docs/host-adaptation.md`.
**source:** audit-summary.md M4; `docs/host-adaptation.md:9-11` and its 24-row table `:42-75`; `test/verbatim.test.mjs:6-7`.

## F-02 — the README must describe the guard as it works

**requirement:** `README.md` must describe the drift guard as a **section-by-section** comparison (a section nobody adapted must be byte-identical; an adapted section is compared against its recorded hashes), not as a whole-file byte-for-byte comparison.
**check:** the guard description in `README.md` names sections and recorded hashes; the sentence at the audited line is gone.
**source:** audit-summary.md M5; `docs/host-adaptation.md:86-93`.

## F-03 — the README must name three test beds

**requirement:** `README.md` must name the three test beds that were actually run (`craft-lab`, `mixed-lab`, `swarm-lab`), matching `docs/validation/README.md`.
**check:** `README.md` says three and names `swarm-lab`; no "two test beds" sentence survives.
**source:** audit-summary.md M6; `docs/validation/README.md:3` and `:11-13`.

## F-04 — the README must not overstate the craft section parity

**requirement:** `README.md` must not claim the nine craft files carry "the same nineteen sections" when four language files word their section titles differently and `go.md` has no lazy sequence section.
**check:** the claim is restated as "the same nineteen topics, worded per language" or equivalent, naming the four exceptions.
**source:** audit-summary.md NB3 (`go.md` section 5, `typescript.md` section 2, `java.md` section 15, `rust.md` section 6; `go.md:21-23`).

## F-05 — the README must index every role file section

**requirement:** the README's craft index must list the role files' section 1 as well as their trailing sections; no section may be dropped silently.
**check:** the index covers all 19 sections of `shared.md` and all sections of the four role files, or states the rule that covers them.
**source:** audit-summary.md NB4 (`README.md:122-128` vs `:134-136`).

## F-06 — the README's file inventory must list what the bundle ships

**requirement:** the README's Files inventory must list `docs/host-adaptation.md` and `docs/host-adaptation.json`, and `package.json`'s `files` array must ship `docs/` and the guard's `tools/`.
**check:** `grep host-adaptation README.md` is non-empty; `package.json` `files` contains `docs/` and `tools/`.
**source:** audit-summary.md NB11, NB8.

## F-07 — the craft neutrality check must be able to fail for a Jcode surface

**requirement:** the check that proves the craft files name no Jcode surface must include the Jcode token list the other suites use (`test/verbatim.test.mjs:132-148`, `test/render-prompt.test.mjs:554-570`); today a craft file naming `jcode run`, `swarm list` or `swarm stop` leaves the suite green.
**check:** deliberately inserting a Jcode token into a craft file makes the suite fail with a non-zero exit; the token is then reverted and the suite is green again.
**source:** audit-summary.md M8 (`test/method.test.mjs:458-469`).

## F-08 — the suite must catch the README's own false claims

**requirement:** the suite must contain checks that would have failed on F-01, F-02 and F-03 (the audit's Round 1 asks for inventory checks of this kind), so the README's claims are enforced rather than asserted.
**check:** each of the three checks fails when the offending README sentence is restored, and passes on the corrected README.
**source:** audit-summary.md M4, M5, M6 and the fix plan §6 Round 1.

## F-09 — the skill's section 14 title must state what its body says

**requirement:** `skills/swarm-engineering/swarm-engineering.md` §14's title must agree with its body (the body states that this host has no native review command and that the two verification paths the worker can use are "your own tree" and "a worker"). The title may not keep naming a native verification surface the body denies.
**check:** no title under §14 asserts a native command, a native reviewer, or a `/autoreview`-style surface that the body says does not exist; the title is recorded as an adapted section.
**source:** audit-summary.md M1 (`swarm-engineering.md:845` vs `:847-851`; canonical `config/skills/swarm-engineering/SKILL.md:812-815`).

## F-10 — the skill's section 14.1 title must state what its body says

**requirement:** `skills/swarm-engineering/swarm-engineering.md` §14.1's title must agree with its body (there is no end-of-turn trigger on this host, in any mode).
**check:** the title no longer claims the trigger is mode-dependent; the section is recorded as an adapted section.
**source:** audit-summary.md M2 (`swarm-engineering.md:866` vs `:868-871`; canonical `SKILL.md:832-839`).

## F-11 — the shipped briefing must not claim every session receives it

**requirement:** `swarm-prompt.md`'s preamble must describe this host's composition truthfully: the Coordinator's view carries the briefing; a worker's view carries the runtime-note blocks, the policy sections up to the worker cut, and the skill's worker sections — not the briefing. The claim "always-on context in every session, including worker sessions" must go.
**check:** the preamble's sentence matches `index.js`'s composition (`composeWorkerPrompt` vs the coordinator branch); the change is recorded as an adaptation with a reason.
**source:** audit-summary.md M3 (`swarm-prompt.md:2-3` vs `index.js:542-556`, `:1517-1522`).

## F-12 — the composed-view assertions must compare against their source

**requirement:** the composed-view checks must compare each view's section set against the section set of the file it is composed from, instead of pinning endpoints, so that truncating the coordinator's policy to sections 11-12 no longer leaves the suite green.
**check:** deliberately truncating the composed view makes the suite fail with a non-zero exit; the truncation is then reverted.
**source:** audit-summary.md NB7 (`test/render-prompt.test.mjs:177-178`, `:192`, `:196-197`).

## F-13 — a throwing tool registry must be covered

**requirement:** the gating suite must contain a scenario in which the host's tool registry throws while the primitives are registering, and the bundle's behaviour must be defined (the primitives must not register a half-built state, and the error must not be swallowed silently).
**check:** the scenario exists, is green on both runtimes, and the code path it covers is the one the scenario reaches.
**source:** audit-summary.md NB9 (`index.js:1492-1498`; `test/gating.test.mjs:71`).

## F-14 — the real-runtime arm must run without an environment variable

**requirement:** `test/lib/host-cordis.mjs` must locate the installed DSH's packed `app.asar`, extract `@deepseek-ai/cordis` (and the `@deepseek-ai/cosmokit` it needs) into a temporary directory, and point the suite at the extracted `lib/index.js`, so the `[host runtime]` arm runs by default on a machine that has the host installed. When the host cannot be found, the suite must say so loudly and report the arm as **skipped**, never as passed.
**check:** a run with no `DSH_CORDIS_MODULE` prints the `[host runtime]` scenario lines; the asar extraction is a fresh implementation inside the bundle's test library (no dependency on any scratch directory outside the repo).
**source:** audit-summary.md NB10 (`test/lib/host-cordis.mjs:13-17`); asar layout fact — u32 at offset 4 = header pickle size, u32 at offset 12 = JSON size, JSON at offset 16, payload at `8 + headerPickleSize`.

## F-15 — the drift guard must live inside the bundle, under version control

**requirement:** the guard script must be part of the bundle (at `tools/check-policy-sync.ps1` inside the repository) and must be invocable from a fresh clone. `docs/host-adaptation.md`, `docs/host-adaptation.json` and the guard must all be tracked by the bundle's git repository.
**check:** `git status --short` in the bundle lists the guard and the record among the tracked/untracked-but-to-be-committed files, and the guard runs from a copy of the bundle at a different path.
**source:** audit-summary.md M11, NB8 (the guard lives at `D:\project\.agents\tools\check-policy-sync.ps1`, which is in no git repository).

## F-16 — the recorded canonical commit must be derived, not literal

**requirement:** the record's `canonicalCommit` must be derived from the canonical repository (`git -C <canonical> rev-parse HEAD`) at record time, and the guard must detect that the canonical has moved since the record was written.
**check:** the guard's output names the canonical's actual HEAD sha; the recorded value equals it; moving the canonical (or pointing the guard at a different canonical) is reported as a distinct, failing state.
**source:** audit-summary.md M10 (`check-policy-sync.ps1:469` writes the constant `f301fe0`); canonical HEAD `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`.

## F-17 — the record's `surfaces` column must match its definition, and be checked

**requirement:** the record's `surfaces` column is defined as "the host surfaces the passage names"; every surface listed must actually be named in the passage or in the reason, and a passage that names no host surface must carry an empty list. The guard must validate the column and must be able to derive it.
**check:** every one of the 24 rows validates; a fabricated surface fails the guard; a passage that names 17 surfaces is not recorded with an empty list.
**source:** audit-summary.md M9 (`docs/host-adaptation.md:45-46`; `docs/host-adaptation.json:41`, `:52`, `:134`, `:227`; 10 rows carry an empty array).

## F-18 — the guard must be runnable as a documented command, and the README must name that command

**requirement:** `package.json` must expose the guard (a `check:policy` script, and the bundle-local self-check wired into `npm test`), and `README.md` must name the command and the path that exists in a clone (`tools/check-policy-sync.ps1`, not `.agents/tools/...`).
**check:** `npm run check:policy` runs the guard from the bundle root; `npm test` includes the bundle-local self-check; the README's path exists.
**source:** audit-summary.md NB8, M11 (`README.md:342-343`, `:347`, `:318` vs `test/run.mjs:13-20`, `package.json:17`).

## F-19 — the guard's comments must describe what the script does

**requirement:** the guard's comments about the craft port rules must match the code (the rules are literals inside the script, not read from six files), or the script must read the files it claims to read.
**check:** no comment names a source the script does not read.
**source:** audit-summary.md NB13 (`check-policy-sync.ps1:95-229` vs the comments at `:20`, `:98-104`).

## F-20 — the guard must compare against a pinned canonical revision, not a live tree

**requirement:** the guard must compare the bundle against the canonical revision the record pins (or must report, as a distinct failing state, that the canonical's working tree has moved away from the pinned revision).
**check:** the guard's report names the revision it compared against.
**source:** audit-summary.md NB15 (`check-policy-sync.ps1:33`).

## F-21 — the shared craft file must not carry the five-file-layout rule

**requirement:** `skills/swarm-engineering/shared.md` must not tell the reader that "when the repository is not Python, these are the pieces to read" while five language files ship and the language file owns the idioms.
**check:** the sentence is rewritten to name the language piece for the language in play; a check may enforce it.
**source:** audit-summary.md M7 (`shared.md:245-247` vs `:25-28` and `:297-298`).

## F-22 — every language file's section 0 must name the piece the same way

**requirement:** `skills/swarm-engineering/languages/rust.md` §0 must carry the same "a brief names the piece" example the other four language files carry, and the section sign style must be consistent across the five files.
**check:** the five language files' §0 each contain the example; the suite checks all five, not Python alone.
**source:** audit-summary.md NB5 (`rust.md:14-16` vs `python.md:15-16`, `java.md:16-17`, `typescript.md:16-17`, `go.md:16-17`; `test/method.test.mjs:451-456`).

## F-23 — "Team Lead" must be defined or replaced

**requirement:** the role names in the shipped documents must be consistent: `swarm-prompt.md` and `runtime-note.md` use "the Team Lead" where the model says "Only the Coordinator delegates". Either the two are the same role and that is stated once, or the documents use one name.
**check:** every occurrence of "Team Lead" in the bundle's documents is either defined on first use or replaced; no document asserts two different delegating roles.
**source:** audit-summary.md NB1 (`swarm-prompt.md:27` vs `:30-31`; `runtime-note.md:58` vs `:204`).

## F-24 — the coordination-call exemption list must be complete

**requirement:** the list of coordination calls that do not consume the read budget must name every delegation and coordination surface this host offers, including `subagent_fork`, `workflow`, `interrupt_agent`, `list_agents`, `swarm_task` and `job_kill`.
**check:** every surface named in `swarm-prompt.md`'s delegation list and in `runtime-note.md`'s coordinator surface list appears in the exemption list; the change is recorded as an adaptation.
**source:** audit-summary.md NB2 (`prompt-overlay.md:73-78` vs `swarm-prompt.md:27-31`, `runtime-note.md:210-212`, `prompt-overlay.md:518-523`, `:532-539`).

## F-25 — the runtime note must hold every host fact it claims to hold

**requirement:** `runtime-note.md` states that it holds every host fact; if `job_kill` is a host surface, it must appear in the note's surface list.
**check:** `grep job_kill runtime-note.md` is non-empty and the tool's own entry names what it does.
**source:** audit-summary.md NB12 (`docs/host-adaptation.json:118`, `:227` vs `runtime-note.md:37`, `:210-223`).

## F-26 — the adaptation record must carry no mojibake

**requirement:** `docs/host-adaptation.md` lines 1, 5, 6 and 7 must carry a proper em dash and space, not the GBK mis-decode `e9 88 a5 3f`.
**check:** a byte-level scan of the bundle's text files finds zero `e9 88 a5 3f` sequences, zero U+FFFD outside the historical validation quotes, and zero CJK characters in the bundle's documents.
**source:** audit-summary.md M12; `.agents/reports/audit-encoding-integrity.md`.

## F-27 — the record must match the text it records

**requirement:** after the text changes, `docs/host-adaptation.md` and `docs/host-adaptation.json` must describe the shipped text exactly: every adapted section is listed with a current hash and a reason, every renamed section is recorded under its new key with the old key noted, the `surfaces` column matches F-17, the `canonicalCommit` matches F-16, and the markdown table and the JSON agree row for row.
**check:** the guard exits 0 in Check mode, and its summary names 0 drifted / 0 failed.
**source:** audit-summary.md §2, §5, and the fix plan §6 Round 3.

## F-28 — the bundle must ship what it documents

**requirement:** `package.json`'s `files` array must include `docs/` and `tools/` alongside the shipped policy and skill files, so that a published bundle contains the adaptation record and the guard.
**check:** `npm pack --dry-run` lists `docs/host-adaptation.md`, `docs/host-adaptation.json` and `tools/check-policy-sync.ps1`.
**source:** audit-summary.md NB11, F-06.

## F-29 — the stale canonical snapshot must go

**requirement:** `D:\project\.agents\tools\baseline-349d065\` (a snapshot of the canonical at an older commit with no consumer, and different from the live canonical) must be removed, and its removal reported.
**check:** the directory no longer exists; the guard and the record contain no reference to it.
**source:** audit-summary.md NB14.

---

## Acceptance criteria for the work item

1. Every requirement F-01 .. F-29 is either **met** with evidence, or explicitly reported as not met with the reason.
2. The full suite (`node test/run.mjs`) is green on the **local model** and green on the **real cordis** extracted from the packed `app.asar`, with the `[host runtime]` arm running by default.
3. Every new check is proven to fail against the defect it exists to catch, and the proof is reverted.
4. The guard runs from the bundle root, exits 0, and reports 0 drifted / 0 failed.
5. The record (markdown and JSON) matches the shipped text, and the two agree row for row.
6. Nothing outside the bundle is modified except the removal in F-29 and the move of the guard in F-15; the canonical repository is not touched.
7. The Lead's own diff review finds no unrelated change and no regression.
