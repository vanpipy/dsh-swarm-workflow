# Consistency audit of the dsh-swarm-workflow bundle

**Work item:** `swarm-plugin-consistency-audit` · **Requirement file:** `.agents/requirements/swarm-plugin-consistency-audit.md`
**Subject:** `D:\project\dsh-plugins\dsh-swarm-workflow` at git HEAD `7653903` with 14 modified files and 24 untracked files in the tree
**Requested by:** the user (`m01534`: "进行swarm plugin 一致性审计")
**Mode:** audit only. Nothing in the bundle was modified by this round. The findings below are a fix plan, not applied changes.

**Headline:** the bundle's *mechanics* are sound - the cold-boot fix holds, the suite is green on the real cordis, the craft layer is consistent, and the adaptation record is complete and faithful on every property it defines. The *claims* are not: six documents make assertions about this bundle that the bundle's own records and code contradict, two skill headings contradict the bodies under them, and the drift guard that was built to catch exactly this class of drift cannot be run by anyone who clones the repository.

---

## 1. Method

Five read-only lanes, one requirement file, one shared board.

| Lane | Task | Requirements | Report | Calls used |
|---|---|---|---|---|
| A policy coherence | task-9 | R-A1..R-A3 | `.agents/reports/audit-policy-coherence.md` | 27 / 40 |
| B adaptation record | task-10 | R-B1..R-B3 | `.agents/reports/audit-adaptation-record.md` | within 40 |
| C craft layer | task-11 | R-C1..R-C4 | `.agents/reports/audit-craft-layer.md` | within 35 |
| D code / tests / docs | task-12 | R-D1..R-D4 | `.agents/reports/audit-code-docs.md` | 31 / 45 |
| E encoding (Lead) | task-13 | R-E1 | `.agents/reports/audit-encoding-integrity.md` | 4 tool calls |

Shared constraints given to every lane: audit only, own report is the only writable file, historical records are not to be rewritten, every claim must be cited on both sides (`file:line`), and a lane ends with a conclusion plus the list of items it did not cover.

Independent verification performed by the Lead after the lanes reported:
- the full suite was re-run against the **real cordis** extracted from the packed `D:\software\dsh\resources\app.asar` (`DSH_CORDIS_MODULE=file:///...`) -> `ALL SUITES PASSED (6)`, exit 0;
- the three headline defects were re-read directly from the files (`swarm-prompt.md:2-3` vs `index.js:542-556`; `README.md:10-12` vs `docs/host-adaptation.md:9-11`; `README.md:211` vs `docs/validation/README.md:3`);
- the whole tree was re-scanned byte by byte for encoding (183 text files).

## 2. Requirement verdicts

| Req | Subject | Verdict |
|---|---|---|
| R-A1 | one coherent fact set across the four documents | **met** (two non-blocking qualifications) |
| R-A2 | a title states what its body says | **NOT met** (2 headings) |
| R-A3 | every cross-reference resolves | **met** |
| R-B1 | the drift guard runs | **met** (exit 0, and it discriminates) |
| R-B2 | the adaptation record is faithful | **met** on every enumerated property; one unenumerated field is not faithful (B-M1) |
| R-B3 | the guard's reach | **met** (two material findings about *where* it lives and *what* it pins) |
| R-C1 | the craft inventory is complete | **met** |
| R-C2 | every count claim is true | **met** |
| R-C3 | the craft cross-references resolve | **met** |
| R-C4 | the item-6 fixes are landed | **met** (all five) |
| R-D1 | the composed views match what they describe | **NOT met** |
| R-D2 | the tests assert the behaviour and can fail | **NOT met** |
| R-D3 | the current documentation is true | **NOT met** (4 false claims) |
| R-D4 | the cold-boot fix is sound and covered | **met** (one uncovered branch) |
| R-E1 | no shipped file carries mojibake | **NOT met** (1 file, 4 lines) |

**10 met, 5 not met.** No blocking finding; no requirement failed on a defect that makes the plugin unsafe to run. Every "not met" is a defect in a statement, a title, or a check.

## 3. Material findings (12)

### M1 - the skill's section 14 title contradicts its body
`skills/swarm-engineering/swarm-engineering.md:845` reads "## 14. Native Verification Surfaces"; the body at `:847-851` says "This host has no native review command ... there is no native reviewer to prefer over a worker." The canonical (`config/skills/swarm-engineering/SKILL.md:812-815`, commit `f301fe0`) had title and body in agreement. **Introduced by the adaptation round**: the heading was frozen by the "do not rename" constraint while the body was rewritten for this host. Recorded as adapted at `docs/host-adaptation.md:74`.

### M2 - the skill's section 14.1 title contradicts its body
`skills/swarm-engineering/swarm-engineering.md:866` reads "### 14.1 The end-of-turn trigger is mode-dependent"; the body at `:868-871` says "There is no end-of-turn trigger on this host ... Nothing fires automatically at the end of a turn, in any mode." Canonical `SKILL.md:832-839` matched. Same origin as M1. Recorded at `docs/host-adaptation.md:75`.

### M3 - the shipped briefing claims to be in every session; the worker never receives it
`swarm-prompt.md:2-3`: "The host composes it into the Coordinator's prompt, so it is always-on context in every session, including worker sessions." `index.js:542-556` (`composeWorkerPrompt`) assembles the worker view from the runtime-note blocks, `prompt-overlay.md` up to the worker cut, and the skill sections `WORKER_SKILL_SECTIONS`; `swarm-prompt.md` is read only on the Coordinator branch (`index.js:1517-1522`). The record notes the preamble as adapted (`docs/host-adaptation.md:61`) but not this clause, so the clause is both false and unrecorded. **The shipped policy and the code disagree about what a worker can see.**

### M4 - the README claims byte-for-byte shipping; the bundle's own record lists 24 adaptations
`README.md:10-12` (repeated at `:300-303` and `:361-363`): "The bundle ships the user's own text **byte for byte** ... Nothing in the shipped text is rewritten for this host." Against it: `docs/host-adaptation.md:9-11`, the 24-row table at `:42-75` (10 overlay sections + 1 swarm-prompt + 13 skill), `docs/host-adaptation.json` (`sections: 24`), and `test/verbatim.test.mjs:6-7` ("adapted to this host's surfaces and carriers"). The README is the only place that still says the pre-adaptation thing.

### M5 - the README describes the guard as a whole-file byte comparison; it is a section-by-section comparison
`README.md:343-345` says the guard compares "the three policy files byte for byte (SHA-256 and length)". `docs/host-adaptation.md:86-93` says "section by section ... a section nobody adapted must be byte-identical". The second is the true description and it is the one that makes the 24 adapted sections legal.

### M6 - "two test beds" versus three
`README.md:211` ("This bundle has been run against two test beds") and `README.md:311` ("the two test beds' evidence") against `docs/validation/README.md:3` ("Three test beds were run against this bundle") and the three bed paths at `docs/validation/README.md:11-13` (`craft-lab`, `mixed-lab`, `swarm-lab`). The missing one is `swarm-lab` - the bed that exercised the plugin's own primitives.

### M7 - the shared craft file still carries a five-file-layout test
`skills/swarm-engineering/shared.md:245-247`: "When the repository is not Python, these are the pieces to read." That contradicts `shared.md:25-28` (five language files ship) and `shared.md:297-298` (the language file owns the idioms): with five language files, "not Python" selects four. `test/method.test.mjs:386-388` only asserts that section 4 mentions TypeScript, Go, Rust and Java, so the suite is green over the contradiction.

### M8 - the craft neutrality check cannot fail for "Jcode"
`test/method.test.mjs:458-469` checks a craft file for the plugin marker, the gating fragment, `deepseek harness`, `runtime-note`, an unresolved `{{swarm:` token, drive-letter paths and `D:\` / `C:\`. The Jcode token lists (`test/verbatim.test.mjs:132-148`, `test/render-prompt.test.mjs:554-570`) cover only the three policy files. A craft file could name a Jcode surface - `jcode run`, `swarm list`, `swarm stop` - and the suite would stay green. This is a check that cannot fail for the class of defect it exists to catch.

### M9 - the adaptation record's `surfaces` column does not match its definition, and nothing checks it
`docs/host-adaptation.md:45-46` defines the column as "the host surfaces it names". In 8 of 24 rows it names a surface that appears in neither the passage nor the reason - `docs/host-adaptation.json:41` lists `team_task_create` for overlay section 2.2.4, which appears in neither `prompt-overlay.md:111` nor the reason at `:40`; the same pattern at `:52` and `:242`. The preamble row `:134` lists nothing although the section names 17 host surfaces; `:227` omits `team_task_list` / `swarm_task` / `job_output`, all named at `skills/swarm-engineering/swarm-engineering.md:727`; 10 rows carry an empty array. `check-policy-sync.ps1:404-413` validates the hashes and the reason and never the surfaces, and `-Mode Refresh` copies the stored value over unchanged (`:434-435` -> `:444`), so the column cannot repair itself either.

### M10 - the recorded canonical commit is a hardcoded literal
`check-policy-sync.ps1:469` writes the constant `f301fe0` on every run, and Check mode never reads it (only `:469` matches). The record is correct today only because the canonical has not moved - its HEAD is `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` with a clean tree. The next canonical commit silently invalidates the record's provenance.

### M11 - the guard, the record and the table are all outside version control
The checker is `D:\project\.agents\tools\check-policy-sync.ps1`; `D:\project\.agents` is in no git repository (`fatal: not a git repository`). In the bundle, `docs/host-adaptation.md`, `docs/host-adaptation.json` and `.agents/` are all untracked, and `git grep` finds no invocation of the guard - only prose at `index.js:19` and `runtime-note.md:7`, `:23`, `:248`. A fresh clone receives the adapted text, the record, and no means to check either.

### M12 - mojibake in the adaptation record's own heading
`docs/host-adaptation.md:1`, `:5`, `:6`, `:7` contain `鈥?` where an em dash and a space belong (bytes `e9 88 a5 3f`; intended `e2 80 94 20`). The em dash *and* the space it carried were consumed by a GBK mis-decode. One file, four lines, in the heading of the record every adapted passage points at.

## 4. Non-blocking findings (15)

| # | Finding |
|---|---|
| NB1 | "Team Lead" is an undefined role synonym: `swarm-prompt.md:30-31` and `runtime-note.md:58` use it where `:27` says "Only the Coordinator delegates" (against `runtime-note.md:204`, `prompt-overlay.md:431-436`, `swarm-prompt.md:32`, skill `:687`). |
| NB2 | `prompt-overlay.md:73-78` (the coordination-calls-are-not-reads exemption) omits `subagent_fork` and `workflow` (named at `swarm-prompt.md:27-31`, `runtime-note.md:210-212`) and `interrupt_agent` / `list_agents` / `swarm_task` / `job_kill` (used at `prompt-overlay.md:518-523`, `:532-539`, skill `:732-752`). The rule survives because its categories cover the omissions. |
| NB3 | `README.md:141` "the same nineteen sections" overstates: four language files word their section titles differently (`go.md` section 5, `typescript.md` section 2, `java.md` section 15, `rust.md` section 6) and `go.md:21-23` has no lazy sequence, so the README's "iteration and laziness" topic does not exist in Go. |
| NB4 | `README.md:122-128` indexes `shared.md` as a full section index while `:134-136` lists the role files by their trailing sections only - section 1 is dropped silently. |
| NB5 | `languages/rust.md:14-16` is the only language file whose section 0 has no "a brief names the piece" example (`python.md:15-16`, `java.md:16-17`, `typescript.md:16-17`, `go.md:16-17` all have one); `go.md` writes "section 6" rather than "section 6" with the section sign; `test/method.test.mjs:451-456` asserts Python only. |
| NB6 | `test/method-report.md:6` still reads "Date of this revision: the five-file layout" above the banner added at `:10-15`. Historical record; a banner was the right fix. |
| NB7 | The composed-view assertions pin endpoints, not ranges: `test/render-prompt.test.mjs:177-178` asserts only that sections 11 and 12 are present and `:192`, `:196-197` only that 11 is present and 12 absent. Truncating the coordinator's policy to sections 11-12 leaves the suite green. |
| NB8 | The guard is outside the repo and outside `npm test`: `README.md:342-343`, `:347`, `:318` vs `test/run.mjs:13-20` and `package.json:17`. The README points at `.agents/tools/...`, a path that does not exist in the checkout; the real path is `D:\project\.agents\tools\check-policy-sync.ps1` (`docs/host-adaptation.md:83`). |
| NB9 | `index.js:1492-1498` swallows a throwing tool registry silently; `test/gating.test.mjs:71` stubs `register` as always successful. No scenario supplies a registry that throws. |
| NB10 | The real-runtime arm of the gating suite does not run on this machine by default: `test/lib/host-cordis.mjs:13-17` points at `<install>/resources/app.asar/node_modules/@deepseek-ai/cordis/lib/index.js`, which does not exist because the asar is packed. A no-env run prints "host runtime: not found on this machine" and zero `[host runtime]` lines; with `DSH_CORDIS_MODULE` set, every `[host runtime]` scenario passes. |
| NB11 | The README's Files inventory (`:296-313`) omits `docs/host-adaptation.md` and `docs/host-adaptation.json` (`grep host-adaptation` over README = 0 hits), and `package.json` ships no `docs/`. |
| NB12 | `job_kill` is recorded as a host surface (`docs/host-adaptation.json:118`, `:227`) but occurs zero times in `runtime-note.md`, whose `:37` says it "holds every host fact"; the coordinator surface list (`runtime-note.md:210-223`) omits it. |
| NB13 | The craft port rules are hardcoded literals at `check-policy-sync.ps1:95-229` while the script's own comments (`:20`, `:98-104`) name six "Sources, all inside this repo's .agents folder" that it never reads. |
| NB14 | `D:\project\.agents\tools\baseline-349d065\` is a snapshot with no consumer (zero matches for "baseline" in the script) and it differs from the live canonical (overlay 33,490 -> 33,180 B; swarm-prompt 5,999 -> 5,959 B; SKILL 37,091 -> 36,573 B). |
| NB15 | The guard compares the canonical's live working tree, not a pinned revision (`check-policy-sync.ps1:33`). |

**Out of scope, noted:** the constants "5 s TTL" and "8000" appear in none of the four documents nor in the canonical - their owning surface is `index.js`, which lane A was not given.

## 5. What is verified good

- **The cold-boot fix (R-D4) is sound.** `index.js:1486-1500` waits for `['tools', service]` inside a fiber created by `ctx.inject` (`index.js:881-898`), so the registry is read from a context where the provider is active; the pre-fix code sampled the registry once at apply time (`HEAD:877`, `HEAD:880`). Reverting `index.js` to HEAD in a throwaway copy makes gating scenarios **G** and **H** fail with exit 1, so the new scenarios discriminate. The one uncovered branch is the no-`ctx.inject` fallback (`index.js:896-897`).
- **The suite is green on the real cordis**: `DSH_CORDIS_MODULE=file:///.../@deepseek-ai/cordis/lib/index.js node test/run.mjs` -> `ALL SUITES PASSED (6)`, exit 0, with gating scenarios A, B, C, D, E, F3, G, H, I green under both the host runtime and the local model.
- **The adaptation record is complete and faithful on every property it defines** (lane B's independent recomputation with its own splitter and hasher): 24/24 adapted sections listed, 48/48 record hashes reproduce on both sides, 24/24 reasons non-empty, 0 missing / 0 stale / 0 unreasoned / 0 phantom records, 107/107 unadapted sections byte-identical, heading sets identical on both sides (overlay 50 sections, swarm-prompt 1, skill 80). The guard's discrimination was proven with five corruption runs, each exit 1.
- **The craft layer is consistent** (lane C): 9 craft files, 10 registrations, 5 languages, 3 checks at `shared.md:44,61,75`, 12 pieces at `shared.md:98-234`, 19 numbered sections plus "## 0." per language file, 0 host-marker hits across `skills/swarm-engineering/`.
- **All five item-6 fixes are landed** (R-C4): `tester.md:16-18` points at `reviewer.md` section 4; `developer.md:138-140` attributes the twelve pieces to the shared file; `README.md:331` and `:343` say nine; `test/method-report.md:10-15` carries the banner; `runtime-note.md:150-158`, `:163-171`, `:223`, `:237` name all nine, and `:178-183` names the language file for the language in play.
- **Encoding**: 183 text files scanned byte by byte; 0 invalid UTF-8; the only mojibake is M12.

## 6. Proposed fix plan (not applied)

Ordered by value per edit. Each step names the files it touches, so the rounds can be split across lanes without overlap.

**Round 1 - make the README tell the truth (M4, M5, M6, NB3, NB4, NB11).** Six edits in `README.md`: replace the byte-for-byte claim at `:10-12`, `:300-303`, `:361-363` with the adapted-and-recorded claim; restate the guard description at `:343-345` as section-by-section; change "two test beds" to three at `:211` and `:311`; soften "the same nineteen sections" at `:141`; index the role files' section 1 at `:134-136`; add `docs/host-adaptation.md` and `.json` to the Files inventory at `:296-313`. Then extend `test/method.test.mjs` with the inventory checks that would have caught M4-M6 (the suite already carries an "inventory: README.md states no stale craft count" style check).

**Round 2 - the two titles and the one clause (M1, M2, M3).** Rename `swarm-engineering.md:845` and `:866` to titles their bodies support, and re-point `swarm-prompt.md:2-3` at this host's composition (the Coordinator's view carries the briefing; the worker's carries the policy and the skill sections). Renaming a heading changes the section key in the adaptation record, so the record must be refreshed afterwards and the guard re-run - one coupled change, one verification.

**Round 3 - bring the guard inside the bundle (M9, M10, M11, NB8, NB13-NB15).** Move `check-policy-sync.ps1` into the bundle (`tools/`), derive `canonicalCommit` from `git -C <canonical> rev-parse HEAD` instead of the literal, make the `surfaces` column either derived from the passage or explicitly dropped from the definition, and wire the guard into `npm test` (or a `npm run check:policy` that `npm test` calls). The guard's logic itself does not need to change.

**Round 4 - close the check gaps (M8, NB7, NB9, NB10).** Extend the craft neutrality check with the Jcode token list; make the composed-view assertions compare each view's headings against its source rather than pinning endpoints; add a gating scenario whose `register` throws; make `test/lib/host-cordis.mjs` locate the packed asar and extract cordis, so the real-runtime arm runs without an env var.

**Round 5 - the small text fixes (M7, M12, NB1, NB2, NB5).** Rewrite `shared.md:245-247`; replace the four `鈥?` sequences in `docs/host-adaptation.md` with ` - ` or an em dash; settle "Team Lead" (define it in `runtime-note.md` or replace it with "Coordinator"); complete the coordination-call list at `prompt-overlay.md:73-78`; give `rust.md` section 0 the same "a brief names the piece" example as the other four language files.

## 7. Not covered

- The canonical repository `D:\project\lazible-jcode` was read for comparison only; it was not modified.
- `index.js`'s internal constants (TTL, section order) were not audited against the documents - lane A's target list excluded the owning source.
- The `swarm-lab` / `mixed-lab` / `craft-lab` validation records were read only where a claim about them was checked.
- Two binary files in the tree were skipped by the encoding scan.
- The host's own source (`D:\software\dsh\resources\app.asar`) is out of scope beyond extracting cordis for the verification run.

## 8. Evidence index

| Claim | Where |
|---|---|
| requirement set | `.agents/requirements/swarm-plugin-consistency-audit.md` (195 lines) |
| lane A | `.agents/reports/audit-policy-coherence.md` |
| lane B | `.agents/reports/audit-adaptation-record.md` |
| lane C | `.agents/reports/audit-craft-layer.md` |
| lane D | `.agents/reports/audit-code-docs.md` |
| lane E | `.agents/reports/audit-encoding-integrity.md` |
| board tasks | `task-9` .. `task-13` |
| adaptation record | `docs/host-adaptation.md`, `docs/host-adaptation.json` |
| guard | `D:\project\.agents\tools\check-policy-sync.ps1` (outside the bundle - see M11) |
| verification run | `DSH_CORDIS_MODULE=file:///... node test/run.mjs` -> ALL SUITES PASSED (6), exit 0 |
