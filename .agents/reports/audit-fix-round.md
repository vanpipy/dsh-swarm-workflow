# Audit — fix round of the `dsh-swarm-workflow` bundle

**Role:** independent Reviewer (assess only — nothing in the bundle was modified by this audit)
**Subject:** the fix-round working tree of `D:\project\dsh-plugins\dsh-swarm-workflow`, audited as ONE change
**Requirement set:** `.agents/requirements/swarm-plugin-consistency-fixes.md` (F-01..F-29, plus work-item acceptance criteria 1..7)
**Canonical source (read-only):** `D:\project\lazible-jcode` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` (HEAD, clean tree)
**Date:** 2026-11-26

The reports under `.agents/reports/` are the claim under audit, not the evidence. Every verdict below rests on a file:line in
the tree as it stands, on a command I ran myself, or on a byte-level/structural re-derivation I performed with my own
PowerShell code (deliberately not the guard's). Where a line number could not be re-verified in this session I cite the
construct's output instead of a number.

> Line-number note: `tools/check-policy-sync.ps1` is **1107 lines**. Every guard reference below was re-verified against
> the file in this session; an earlier note of mine that put `$script:HostSurfaces` at `:241-251` was wrong — the literal is
> at **`:274-284`** (`job_list` at **`:277`**). The verified numbers are the ones used here.

## 1. What I ran, and what it printed

| Command | Result |
|---|---|
| `node test/run.mjs` (bundle root) | `ALL SUITES PASSED (7)`, exit 0 — includes the in-suite `=== policy self-check ===` block (`test/run.mjs:37-47`) |
| `node tools/check-policy.mjs` (bundle root) | exit 0 — `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted \| canonical @ f301fe05… (the revision the record was written against), HEAD f301fe05…`; `policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical`; `passed: 37  failed: 0  not comparable: 0  skipped: 0` |
| `node tools/check-policy.mjs --self` | exit 0 — `SELF CHECK: 24 recorded section(s), 0 drifted`; `passed: 27 failed: 0 not comparable: 0 skipped: 2` |
| `node test/gating.test.mjs` | exit 0 — `host runtime: file:///…/Temp/dsh-cordis-…/node_modules/@deepseek-ai/cordis/lib/index.js`, `host runtime source: D:\software\dsh\resources\app.asar`, `ALL CHECKS PASSED - host runtime arm: ran (D:\software\dsh\resources\app.asar)`; 19 `[host runtime]` PASS lines and 19 `[local model]` PASS lines, including `J the refusal is reported -> true` in both arms |
| `git -C D:\project\lazible-jcode status --short` / `rev-parse HEAD` | empty; `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` |

**Independent re-derivation of the record** (my own section splitter + SHA-256, not the guard's): 24 record entries; every
heading present in the bundle; every `bundleSha256` equal to my recomputed hash of that section; every reason non-empty (0
problems). The markdown table has 24 rows and agrees with the JSON row for row on file, heading, canonical heading and surfaces
set.

**Independent canonical comparison** (my own split, at the pinned revision): 131 sections across the three shipped files —
107 byte-identical to the canonical, 24 differing. The 24 differing are exactly the 24 recorded adaptations (10 in
`prompt-overlay.md`, 1 preamble in `swarm-prompt.md`, 11 differing + 2 renamed in the skill). These numbers agree exactly with
the guard's own `24 adapted … 107 in sync`.

**Mutation battery** (each mutation applied to a throw-away copy of the bundle in `%TEMP%`, the suite run from inside that
copy, the copy deleted afterwards; the bundle itself was never touched):

| # | Mutation | Outcome |
|---|---|---|
| M1 | append ``Run `jcode run` …`` to `skills/swarm-engineering/reviewer.md` | `method.test.mjs` exit 1 — `FAIL craft: reviewer.md names no surface of another host -> it names \bjcode\b` |
| M2 | append "The shipped policy text is shipped byte for byte." to README.md | exit 1 — `FAIL inventory: the README claims no unmodified shipping of the shipped text -> 1 paragraph(s) claim unmodified shipping without naming docs/host-adaptation.md` |
| M3a | README guard paragraph `**section by section**` → `byte for byte` | exit 1 — two failures: the unmodified-shipping claim, and `inventory: the README describes the drift guard as a section-by-section comparison -> the guard description claims a whole-file byte comparison` |
| M3b | README guard paragraph reduced to a one-liner with no "section"/"hash" | exit 1 — `FAIL inventory: the README describes the drift guard as a section-by-section comparison -> the guard description names no section` |
| M4 | README `three test beds` → `two test beds` | exit 1 — `FAIL inventory: the README states the number of test beds the validation record names -> the README states 2 test beds; the record names 3` |
| M5a | truncate `prompt-overlay.md` to sections 11-12 | `render-prompt.test.mjs` exit 1 — `FAIL coordinator: the policy in the view has every section the note says it has -> the policy in the view is missing section 1, 2, 3, 4, 5, 6, 7, 8, 9, 10` (same for the worker arm) |
| M5b | truncate `composeCoordinatorPrompt`'s overlay to its last two sections | exit 1 — `FAIL coordinator: the view carries exactly the sections of the files it is composed from -> missing: Global Execution Policy \| 1. Mission and Ownership \| … \| 10. Completion and Communication` |
| F5 | drop section 1 from README's `tester.md` index row | exit 1 — `FAIL inventory: the README craft index names every section of the craft files it lists -> the index does not name tester.md: How to use this file` |
| M7 | record: set `surfaces` of `2.2.5 Bounding the Verification Phase` to `["workflow"]` | guard exit 1 — `FAIL prompt-overlay.md :: 2.2.5 Bounding the Verification Phase surface 'workflow' is named in neither the passage nor the reason` (`tools/check-policy-sync.ps1:762`); `passed: 35 failed: 2` |
| M7b | record: drop `job_kill` from the surfaces of `2.2.2 Tool-Call Budgets` (the passage names it) | guard exit 1 — `FAIL prompt-overlay.md :: 2.2.2 Tool-Call Budgets the passage names 1 surface(s) the record does not list: job_kill` (`:770`) |
| M6b | record: `canonicalCommit` → `0123456789abcdef0123456789abcdef01234567` | guard exit 1 — `FAIL the canonical revision the canonical has moved: the record pins 0123…, the canonical's HEAD is f301fe05…` (`:633`), plus GAP lines for the unreadable pinned blobs; `passed: 27 failed: 1 not comparable: 12` |
| G1 | mutate an UNADAPTED canonical section (`1. Mission and Ownership`) | guard exit 1 — `FAIL prompt-overlay.md :: 1. Mission and Ownership unrecorded adaptation: the section differs from the canonical and the record does not list it`; `passed: 36 failed: 2` |
| G2 | mutate an ADAPPTED section body (`2.2.2`, `45 tool calls` → `44`) | guard exit 1 — `FAIL prompt-overlay.md :: 2.2.2 Tool-Call Budgets the record is out of date: the bundle section changed since it was recorded (recorded CF95C15F…, now 14EDF5B2…)` |
| G3 | unmodified guard, fresh copy of the bundle at a different path | exit 0 — `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted`; `passed: 37 failed: 0` |

## 2. Per-requirement verdicts

| F | Verdict | Evidence |
|---|---|---|
| F-01 | met | No `byte for byte` / `byte-for-byte` occurrence in README.md (grep empty); README.md:10-17 states the text is carried from canonical with adaptations recorded, and links both record files (README.md:14-15); mutation M2 fails the enforcing check with the named message. |
| F-02 | met | README.md:371-385 describes the guard as "compares the three shipped policy files **section by section** against the canonical, using the record in `docs/host-adaptation.json`", "an adapted section must be listed with both hashes and a reason"; mutations M3a and M3b each fail the enforcing check. |
| F-03 | met | README.md:228-233 names `swarm-lab`, `craft-lab`, `mixed-lab`; mutation M4 fails `inventory: the README states the number of test beds the validation record names -> the README states 2 test beds; the record names 3`. |
| F-04 | met | README.md:151-164 says "the same nineteen topics, one per section" and names all four differently-worded titles (`go.md` §5, `typescript.md` §2, `java.md` §15, `rust.md` §6); the enforcing check at `test/method.test.mjs:656-701` compares each language file's level-2 titles with `python.md` and rejects an identical-titles claim; suite green. |
| F-05 | met | README.md:115-146 index rows name section 1 of every role file (`developer.md | 1 how to use this file`, `tester.md | 1 …`, `reviewer.md | 1 …`); mutation F5 fails `inventory: the README craft index names every section of the craft files it lists`. |
| F-06 | met | README.md:330-331 lists `docs/host-adaptation.md` and `docs/host-adaptation.json`; `package.json:17` `files` contains `"docs/"` and `"tools/"`. (What else `docs/` drags in is Material finding M-1.) |
| F-07 | met | `test/method.test.mjs:464-476` holds the Jcode token list; `:480-503` asserts the neutrality check looks for every surface the policy suites look for; `:505-520` applies it per craft file. Mutation M1 (a `jcode` token in `reviewer.md`) fails the suite. |
| F-08 | met | M2, M3a/M3b and M4 each fail the enforcing check when the offending README sentence is restored, and the unmutated suite passes (`ALL SUITES PASSED (7)`). |
| F-09 | met | `skills/swarm-engineering/swarm-engineering.md:845` "## 14. The Verification Paths This Host Offers" vs body `:847-851` "This host has no native review command … no tool exposes one to a model"; recorded as adapted with the old key `14. Native Verification Surfaces` (`docs/host-adaptation.md` table; `docs/host-adaptation.json` entry). |
| F-10 | met | `swarm-engineering.md:867` "### 14.1 No End-of-Turn Trigger Exists on This Host" vs body `:869-871` "There is no end-of-turn trigger on this host … in any mode"; recorded with the old key `14.1 The end-of-turn trigger is mode-dependent`. |
| F-11 | met | `swarm-prompt.md:1-8` now says the briefing is composed into the Coordinator's prompt only and describes the worker's view (host facts + policy to the worker cut + skill worker sections), which is what `index.js:548-562` composes; `index.js:529-536` composes the brief into the coordinator view; the strings `always-on` and `including worker sessions` occur in none of README.md / prompt-overlay.md / swarm-prompt.md / runtime-note.md; recorded with a reason (`docs/host-adaptation.md:61`). |
| F-12 | met | `test/render-prompt.test.mjs:315-323` `sectionDiff` compares each view's section set against the section set of the file it is composed from (`:327-343` expected sets); `:346-378` applies it to both views. Mutations M5a and M5b each exit non-zero with the missing-section list. |
| F-13 | met | Scenario J exists at `test/gating.test.mjs:217-253` (the registry throws for `swarm_task`); it asserts the tool is not registered, the other primitives still register, and the refusal is reported; `index.js:1509-1528` catches the registration error and calls `reportRefusedRegistration` (`index.js:906`), so no error is swallowed. Green on both runtimes (host-runtime and local-model PASS lines for J). |
| F-14 | met | `test/lib/host-cordis.mjs:31-56` searches the install roots and `resources/app.asar`; `:82-102` extracts `@deepseek-ai/cordis` (+ cosmokit) into a temp dir and returns its `lib/index.js`; the run printed `host runtime source: D:\software\dsh\resources\app.asar` and 19 `[host runtime]` PASS lines, so the arm runs by default; the SKIP path prints `host runtime: NOT FOUND - the [host runtime] arm is SKIPPED, not passed` and reports `SKIPPED (no host runtime found on this machine)`. The asar reader is a fresh implementation in the bundle's own library (`test/lib/asar.mjs`, 118 lines, importing only `node:fs`/`node:path`). |
| F-15 | met | The guard lives inside the bundle at `tools/check-policy-sync.ps1` (paths derived from `$PSScriptRoot`); `git status --short` lists `?? tools/`, `?? docs/host-adaptation.md`, `?? docs/host-adaptation.json`; G3 ran the guard from a copy of the bundle at a different path → exit 0. (The commit itself is the Lead's — see the work item's shared constraint.) |
| F-16 | met | The record's `canonicalCommit` = `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` = the canonical's actual HEAD (verified with `git -C D:\project\lazible-jcode rev-parse HEAD`); the guard reads the canonical HEAD through `Get-CanonicalHead` (`tools/check-policy-sync.ps1:188`) and compares it with the pin (`:633`); mutation M6b produces the distinct failing state `the canonical revision — the canonical has moved: the record pins 0123…, the canonical's HEAD is f301fe05…` (exit 1). |
| F-17 | met | The column is defined at `docs/host-adaptation.md:95-107` ("a listed surface must occur in the passage or in the reason, and a surface the passage names must be listed"); the guard validates both directions (`tools/check-policy-sync.ps1:762`, `:766`, `:770`): M7 fails a fabricated surface, M7b fails a passage-named surface missing from the record. All 24 rows validate (guard Check exit 0; my own re-derivation found 0 problems); the `swarm-prompt.md` preamble row carries 17 surfaces, not an empty list. |
| F-18 | met | `package.json:20` `"check:policy": "node tools/check-policy.mjs"`; `test/run.mjs:37-47` runs the bundle-local self-check as the 7th suite, so `npm test` includes it; README.md:373 / :382-383 name `npm run check:policy`, `node tools/check-policy.mjs --self` and the clone-existing path `tools/check-policy-sync.ps1` (the file exists there). |
| F-19 | met | `tools/check-policy-sync.ps1:21-22` states the port rules are literals in the script and that the script reads no file outside the bundle and the canonical repository; `:305` repeats it for the rule tables; the rules are indeed literals (`Apply-PathRules` `:436`, `Apply-PhraseRules` `:441`, `Apply-LitRxRules` `:457`, `$SharedRepairs` `:363-381`, `Capitalise-SentenceStart` `:472`, `Port-Body` `:492`), and the canonical side is read with `git show <commit>:<path>` (`Get-CanonicalBlob` `:194`). No comment names a file the script does not read. (The R-A..R-E range gap inside the rule table is Non-blocking NB-2.) |
| F-20 | met | The canonical side is read at the pinned revision with `git show <commit>:<path>`; the report names the revision (`canonical @ f301fe05… (the revision the record was written against), HEAD f301fe05…`) and a moved canonical is its own failing state (`:633`, and `:686` for a moved working tree); mutation M6b exits 1. |
| F-21 | met | `skills/swarm-engineering/shared.md:245-247` now reads "The pieces for the language in play live in that language's own file under `languages/` — read the one that matches the repository you are working in."; the sentence "when the repository is not Python …" occurs nowhere in the bundle. The guard's craft half maps the new sentence back to the canonical's wording (rule R-I, `tools/check-policy-sync.ps1:380`) and the craft comparison passes (`9 craft files, 0 drifted`). |
| F-22 | **not met** | `skills/swarm-engineering/languages/rust.md:16-17` now carries the example (`Read the piece that matches what you are changing, before you change it. A brief names the piece: "read §6 of the Rust craft before you touch the error handling"`) and `python.md:15-17`, `java.md:16-18`, `go.md:16-18` carry it — but `typescript.md:16-17` does not: it reads `Read the piece that matches what you are changing, before you change it: "read §6 of the TypeScript craft before you touch the error handling"`, with no "A brief names the piece" framing. Two further points for the Lead: (a) that typescript wording is **canonical-verbatim** — `git -C D:\project\lazible-jcode show f301fe05…:config/skills/swarm-craft-typescript/SKILL.md` §0 reads exactly that, and the canonical's own python/java/go §0 *do* carry the "A brief names the piece" sentence, so the requirement's premise ("the other four language files carry" it) is false for typescript at the source; giving typescript the example would be an adaptation needing a record row, which F-22 did not ask for. (b) The check clause also fails on coverage: the only §0 checks are `test/method.test.mjs:441` and `:451-456`, both python-only (grep for `section 0|how to use this file` across `test/*.mjs` returns those two lines), so nothing in the suite would notice a §0 example going missing from the other four files. The lane's own summary asserts the opposite: `.agents/reports/fix-summary.md` (row F-21/F-22/F-24) claims "all five language files carry the 'a brief names the piece' example in one section-sign style". Section-sign style itself is consistent (`§6` in all five). |
| F-23 | met | `runtime-note.md:46` defines the name once — "The root agent is the Coordinator. The host calls that same agent the Team Lead in its own tool descriptions, so the two names are one role"; `swarm-prompt.md:29` uses the Coordinator only. No document asserts two different delegating roles. Remaining `Team Lead` occurrences are in the adaptation record's reason text (`docs/host-adaptation.md:61`, `docs/host-adaptation.json`) — a quotation of what the passage used to say — and in historical `.agents/` and `docs/validation/` records, which the work item's shared constraint forbids rewriting. |
| F-24 | met | `prompt-overlay.md:73-83` names 22 coordination surfaces; every name in `swarm-prompt.md`'s delegation list and in `runtime-note.md:215-230`'s coordinator list appears in it (checked in both directions; nothing missing). The list names `subagent_fork`, `workflow`, `interrupt_agent`, `list_agents`, `swarm_task`, `job_kill` as required, and the change is recorded (row `2.2.2 Tool-Call Budgets`). See Material finding M-2 for `job_list`, which the list omits although the bundle's own guard calls it a host surface. |
| F-25 | met | `runtime-note.md:225-226` carries `job_output` and `job_kill`, each with an entry naming what it does; `job_kill` occurs in `runtime-note.md` and in the record's surfaces column for the passages that name it. (The note's completeness claim is still imperfect — see M-2.) |
| F-26 | met | `docs/host-adaptation.md:1,5,6,7` carry a proper em dash and space ("# Host adaptation — the shipped text, adapted to DeepSeek Harness", "- `prompt-overlay.md` — the global execution policy"); byte scan of the record: 0 × `e9 88 a5`, 0 × U+FFFD, 0 CJK. Byte scan of the shipped documents (README.md, prompt-overlay.md, swarm-prompt.md, runtime-note.md, docs/host-adaptation.md/.json, package.json, index.js, all 9 skill files, tools/*, test/*): 0 × `e9 88 a5`, 0 × U+FFFD, 0 CJK. The remaining hits in the repo are the historical validation records (allowed by the requirement) and the Chinese locale `locale/zh.json` (legitimate). See observation O-3 for the two `.agents/` reports that quote the mojibake as evidence. |
| F-27 | met | My own re-derivation: 24/24 entries have a heading that exists in the bundle, a `bundleSha256` equal to my recomputed hash, and a non-empty reason; the two renamed sections are recorded under their new key with the old key in `canonicalHeading` (`14. The Verification Paths This Host Offers` ← `14. Native Verification Surfaces`; `14.1 No End-of-Turn Trigger Exists on This Host` ← `14.1 The end-of-turn trigger is mode-dependent`); the markdown table (24 rows) and the JSON agree row for row on file, heading, canonical heading and surfaces. Guard Check mode: exit 0, `0 drifted`, `failed: 0`. |
| F-28 | met on substance, **check open** | The requirement's substance holds: `package.json:17` `files` = `["index.js","client.js","cordis.patch.yml","locale/*.json","icon.svg","prompt-overlay.md","runtime-note.md","swarm-prompt.md","skills/","test/","docs/","tools/"]` — `docs/` and `tools/` are present, so `docs/host-adaptation.md`, `docs/host-adaptation.json` and `tools/check-policy-sync.ps1` are in the published set. The requirement's own check (`npm pack --dry-run` lists those three files) **could not be executed**: there is no npm binary on this host — no `npm.cmd` and no `npm-cli.js` under `C:\Users\leroy\.dsh`, `C:\Program Files\nodejs` or `C:\Program Files (x86)\nodejs`. The verdict rests on the manifest, not on a pack listing. |
| F-29 | met | `D:\project\.agents\tools\baseline-349d065\` no longer exists and `D:\project\.agents\tools\` now holds only `port-install-check.sh` (the old out-of-repo guard copy `D:\project\.agents\tools\check-policy-sync.ps1` is gone too — the F-15 move). Neither the guard nor `docs/host-adaptation.md`/`.json` references the snapshot; the removal is reported in `.agents/reports/fix-summary.md` (row F-29). |

**Totals: 28 met (one of them, F-28, met on substance with its check left open) · 1 not met (F-22) · 0 not demonstrated.**

## 3. Findings

### Blocking

None. Nothing I found makes the bundle unsafe to run, breaks the shipped policy text, or makes the guard pass regardless of
input: every defect-detection path I exercised (M1-M7b, G1-G3) failed when it should and passed when it should. The one
unmet requirement (F-22) is a requirement-level miss, carried in §2 and in the criterion-1 verdict below, not a defect in the
shipped behaviour.

### Material

**M-1 — README promises a packaging outcome the manifest does not produce.**
* Claim: `README.md:333` — "docs/validation/  the validation record: the three test beds' evidence (**not shipped in the
  package**)".
* Contradicted by: `package.json:17` — `files` contains `"docs/"`, and there is **no `.npmignore`** in the bundle (`.gitignore`
  contains only `node_modules/`), so npm's fallback to `.gitignore` excludes nothing: `npm pack` would include
  `docs/validation/**` as well. (`"test/"` is in `files` too, so the suite ships as well.)
* The diff shows this parenthetical survived the round untouched while the same line was edited ("the two test beds'" →
  "the three test beds'"), so the round had the line in front of it.

**M-2 — The host note claims completeness it does not have: `job_list` is missing.**
* Claim: `runtime-note.md:13` "This file is the host note: the plugin's own prose about this runtime."; `runtime-note.md:20-25`
  "Everything that depends on the runtime lives here."; `runtime-note.md:213` "The surfaces this host offers, and the Jcode
  surface each one replaces:" followed by the list at `:215-230`.
* Contradicted by: `tools/check-policy-sync.ps1:274-284` — the bundle's own `$script:HostSurfaces` literal lists 44 host
  surfaces **including `job_list`** (`:277`), and `job_list` exists on this host (it is in this session's tool registry).
* `job_list` appears in neither `runtime-note.md:215-230` nor the policy's coordination-call exemption list
  (`prompt-overlay.md:73-83`), while the analogous `job_output` and `job_kill` are in both — so the enumeration is
  inconsistent with itself as well as with the guard. (In the repo, `job_list` occurs only under `docs/validation/**` and in
  the guard's literal.)

### Non-blocking

**NB-1 — The guard's per-file "in sync" label prints a cumulative counter.**
`tools/check-policy-sync.ps1:877` formats the per-file label with the running `$policyInSync` (incremented as sections are
compared, never reset per file), so on the clean tree `swarm-prompt.md` prints "(1 sections, 1 adapted, **40 in sync**)" though
that file has 0 in-sync sections, and the skill prints "(80 sections, 13 adapted, **107 in sync**)" instead of 67. The summary
total at `:1095` (107) is correct; only the per-file numbers are wrong.

**NB-2 — The rule-id range in the guard's own comments names a rule that does not exist.**
`tools/check-policy-sync.ps1:313` says "the core craft file carries its own repairs (R-A..R-H);" and `:989` prints
"the core file's R-A..R-J," but `$SharedRepairs` (`:363-381`) holds R-A, R-B, R-C, R-D, R-F, R-G, R-H, R-I, R-J — there is no
R-E. The range notation implies a rule the script does not implement.

**NB-3 — Two sections of the skill carry the same heading text.**
`skills/swarm-engineering/swarm-engineering.md:323` and `:414` are both "#### Step 6: Report" (one in §4, one in §8). The
guard's splitter keys sections by heading text and appends a counter to a repeat — `Split-Sections` at
`tools/check-policy-sync.ps1:218` renames the second to "Step 6: Report (1)" — so the second section's key is **not** its
heading text. The record currently lists neither key (no `Step 6` and no `(1)` entry in `docs/host-adaptation.json`), so no row
mismatches today; the hazard is that a future row keyed "Step 6: Report" would silently address the wrong section.

### Out of scope

* The canonical repository's own content and history — read as a source only, at the pinned revision.
* The uncommitted state itself: `git status --short` shows the 20 modified files plus `?? .agents/`,
  `?? docs/host-adaptation.json`, `?? docs/host-adaptation.md`, `?? test/lib/asar.mjs`, `?? tools/`; committing is the Lead's,
  per the work item's shared constraint.
* `.agents/reports/audit-*.md` and the other historical reports — read only where I needed to locate a claim; they are the claim
  under audit, not evidence.
* `docs/validation/**` historical records and `locale/zh.json` (Chinese locale) — explicitly outside F-26's scan.
* `client.js`, `cordis.patch.yml`, `icon.svg`, `locale/` — untouched by the diff and outside my target list; the DSH GUI side
  was not exercised.

### Observations outside the three findings above (not counted in the groups)

**O-1 — F-22 is not met, and the round's own summary says it is.** `.agents/reports/fix-summary.md` (row F-21/F-22/F-24)
claims "all five language files carry the 'a brief names the piece' example in one section-sign style";
`skills/swarm-engineering/languages/typescript.md:16-17` contradicts it (no "A brief names the piece" framing), and the
suite's §0 coverage (`test/method.test.mjs:441`, `:451-456`) is python-only. Full evidence in the F-22 row of §2. The
canonical's own typescript §0 reads the same way, so the honest fix is either a recorded adaptation for
`typescript.md` §0 or a restatement of the requirement — and the suite must then check all five, not Python alone.

**O-2 — One silent catch remains next to the one F-13 fixed.** `index.js:1535-1539` wraps `syncSkills()` in `catch { }` with
the comment "A skill that cannot be re-registered must not break the prompt." The refusal path F-13 addressed is now reported
(`index.js:906` `reportRefusedRegistration`, `index.js:1509-1528`), but this sibling failure path discards the error with no
report at all.

**O-3 — The repo still contains the exact mojibake bytes F-26 was raised about, as quoted evidence.**
`.agents/reports/audit-encoding-integrity.md` contains 7 occurrences of the mis-decode and `.agents/reports/audit-summary.md` 2
(they quote `e9 88 a5 3f` to document the defect — unavoidable for that report, but it means a byte scan over the repo still
hits the sequence). Several `.agents/` requirement/report files also carry CJK. The shipped documents are clean; this is confined
to the work item's own historical records.

**O-4 — README wording that sits close to the claim F-04 removed.** `README.md:355` says the language files carry "the
nineteen sections in each language file", immediately after `README.md:151-164` explains that the titles are worded differently
in four files. The count is true (19 numbered sections plus §0 each) and the enforcing check rejects only the explicit "the
same nineteen sections" claim (`test/method.test.mjs:689-701`), but the phrasing can still be read as "identical sections".

## 4. Work-item acceptance criteria 1..7

| # | Criterion | Verdict | Evidence |
|---|---|---|---|
| 1 | every F-01..F-29 met with evidence, or reported not met with a reason | **not met** | F-22 is not met (§2) and is reported as met in `.agents/reports/fix-summary.md` (row F-21/F-22/F-24); `skills/swarm-engineering/languages/typescript.md:16-17` and the python-only §0 checks (`test/method.test.mjs:441`, `:451-456`) contradict that claim. All other 28 are met on the evidence in §2. |
| 2 | full suite green on the local model **and** on the real cordis extracted from the packed `app.asar`, with the `[host runtime]` arm running by default | met | `node test/run.mjs` → `ALL SUITES PASSED (7)`, exit 0; the gating run reports `host runtime source: D:\software\dsh\resources\app.asar` and 19 `[host runtime]` PASS lines alongside the 19 `[local model]` lines, including `J the refusal is reported -> true` in both arms. |
| 3 | every new check proven to fail against the defect it catches, proof reverted | not demonstrated (partial) | Independently re-proved by me on discarded copies: F-01 (M2), F-02 (M3a/M3b), F-03 (M4), F-05 (F5), F-07 (M1), F-12 (M5a/M5b), F-16 (M6b), F-17 (M7/M7b), plus the guard's drift and stale-record paths (G1/G2). Not re-proved by me: the F-13 refusal-swallow proof and the §14/§14.1 title proofs, which rest on `.agents/reports/fix-check-gaps.md` (the claim under audit) — I verified the F-13 path by reading `index.js:1509-1528` instead. The claim "every" is therefore not established on independent evidence. |
| 4 | the guard runs from the bundle root, exits 0, reports 0 drifted / 0 failed | met | `node tools/check-policy.mjs` at the bundle root: exit 0, `DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted`, `passed: 37  failed: 0  not comparable: 0  skipped: 0`. |
| 5 | the record (md and json) matches the shipped text, and the two agree row for row | met | My independent re-derivation: 24/24 headings exist, 24/24 `bundleSha256` equal my recomputed hashes, 24/24 reasons non-empty; md table 24 rows agreeing with the JSON on file, heading, canonical heading and surfaces; canonical side: 107 identical sections, 24 differing = exactly the recorded 24. |
| 6 | nothing outside the bundle modified except the F-29 removal and the F-15 guard move; canonical repo untouched | met | `git -C D:\project\lazible-jcode status --short` empty and HEAD still `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`; the newest files under `D:\project\.agents` are dated 2026-11-25 01:2x (before this round); `D:\project\.agents\tools\` now holds only `port-install-check.sh` — the stale snapshot and the out-of-repo guard copy are gone. (Scope note: I checked the canonical repo and `D:\project\.agents`; I did not hash every other directory under `D:\project`.) |
| 7 | the Lead's own diff review finds no unrelated change and no regression | not demonstrated | I cannot verify the Lead's own review act. My own diff review found no change outside F-01..F-29: every changed file traces to a requirement (`README.md`, `docs/validation/README.md`, `index.js` F-13, `package.json` F-06/F-18/F-28, `prompt-overlay.md` F-24, `runtime-note.md` F-11/F-23/F-25, `swarm-prompt.md` F-11/F-23, the skill + language files F-04/F-21/F-22, the six test files F-07/F-08/F-12/F-13/F-14, `test/method-report.md` banner). "No regression", however, is not established: M-1 and M-2 are claims the code does not honour, F-22 is unmet, and NB-1..NB-3 remain. |

## 5. Targets I did not cover

1. **Line-by-line prose review of the two largest diffs** — `prompt-overlay.md` (755 changed lines) and
   `skills/swarm-engineering/swarm-engineering.md` (1036 changed lines). Covered instead by my own section-by-section
   comparison against the pinned canonical (107 identical, 24 differing = the recorded 24); the sentences *inside* the 24 adapted
   passages were not reviewed word by word.
2. **`npm pack --dry-run`** — npm is not installed on this host (no `npm.cmd`/`npm-cli.js` under the DSH runtime,
   `C:\Program Files\nodejs`, or `C:\Program Files (x86)\nodejs`), so F-28's literal check was not executed; the packaging
   claim was assessed from `package.json:17` and the absence of `.npmignore` instead. This is also why M-1 is stated from the
   manifest rather than from a pack listing.
3. **`npm run check:policy` and `npm test`** — npm absent; I ran `node tools/check-policy.mjs` and `node test/run.mjs`, the
   commands those scripts map to.
4. **The guard's Refresh and Emit modes** — not run (they rewrite the record, which my scope forbids). The Refresh path that
   derives `canonicalCommit` from the canonical's HEAD was read in the source (`Get-CanonicalHead`,
   `tools/check-policy-sync.ps1:188`), not executed.
5. **The F-13 refusal-swallow mutation** — not re-run by me; that path was verified by reading `index.js:1509-1528` and the
   gating assertions at `test/gating.test.mjs:217-253`.
6. **The §14 / §14.1 title mutation proofs** — verified by reading the text and the record, not by re-running the predecessor's
   proof.
7. **`test/verbatim.test.mjs`, `test/swarm-tools.test.mjs`, `test/skill-stamp.test.mjs`, `test/lib/cordis-model.mjs`** — I read
   their check names from the suite output and grep-level views only, not their bodies.
8. **The guard's craft port rules in full** — I confirmed the comments match the literals and that the craft comparison reports
   0 drifted, but I did not re-derive each rule's transformation against the nine canonical craft files by hand.
9. **The rest of `D:\project`** — beyond the canonical repo and `D:\project\.agents`, no file-level audit of other directories.
10. **`.agents/reports/*.md` other than `fix-summary.md` and the `fix-check-gaps.md` excerpt** — not read; they are the claim
    under audit.
11. **The DSH GUI / client side** (`client.js`, `locale/`, the browser) — outside the target list, not exercised.
12. **The bytes inside `D:\software\dsh\resources\app.asar` beyond what the suite reports** — I confirmed the source path and the
    extracted module path, not the asar layout by hand.

## 6. Conclusion

The fix round delivers the substance it claims: the shipped policy text is the canonical text with 24 recorded, hash-verified
adaptations; the record's two forms agree row for row; the guard is inside the bundle, runs from any path, fails on an
unrecorded adaptation, on a stale record hash, on a moved canonical and on a wrong surfaces column, and passes on the clean
tree; and the suite enforces — rather than merely asserts — the README's claims about byte-for-byte shipping, the guard's shape,
the test-bed count and the craft index. Of the 29 requirements, **28 are met on the evidence I re-derived** (F-28 met on
substance with its `npm pack` check left open — no npm on this host), **F-22 is not met**, and **0 are `not demonstrated`**.

Two findings matter for acceptance: **M-1** (README's packaging claim the manifest does not honour — `README.md:333` against
`package.json:17` plus the absent `.npmignore`) and **M-2** (the host note's completeness claim, `job_list` —
`runtime-note.md:213-230` against `tools/check-policy-sync.ps1:274-284`). Neither is a defect in the guard's core logic or in the
policy text itself; both are claims the code does not honour — precisely the failure class this round was opened to close.
The single most serious item overall is **F-22**: `skills/swarm-engineering/languages/typescript.md:16-17` against the
requirement's own check and against the round's summary claim, with the suite covering only Python's §0
(`test/method.test.mjs:441`, `:451-456`).

No fix was applied by this audit; every defect above is reported, not repaired.
