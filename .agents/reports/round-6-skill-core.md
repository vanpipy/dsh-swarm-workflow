# Round 6 — P-06: the installed skill core

**Requirement id:** P-06 (`.agents/requirements/plugin-parts-campaign.md`)
**Task id:** task-40 (board, owner skill-lane)
**Lane:** skill-lane (tester) · **Round:** 6 · **Date:** 2026-11-26
**Subject under test (READ-ONLY):** `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` (installed @ 6a09345, LF, no `.git`)
**Reference (READ-ONLY):** `D:\project\dsh-plugins\dsh-swarm-workflow` · **Canonical (READ-ONLY):** `D:\project\lazible-jcode\config`
**Scratch (throwaway):** `%TEMP%\dsh-campaign-r6-skill\` — 10 tree copies, all deleted at the end; the scripts (`setup2.mjs`, `probe.mjs`, `probe2.mjs`, `fixprobe.mjs`, `runall.mjs`, `runall2.mjs`, `baseline.json`) are left in place.

---

## 1. Verdict

**PASS with 2 Material findings.** The installed skill core is loadable and coherent: its front matter parses and names the skill, its section structure is complete and correctly numbered, every role piece it names exists, every internal reference resolves, and the package ships all ten files. The four shipped suites are green on the shipped tree.

But the shipped suites do **not** guard the skill core's text. Three of the nine injected fault classes (a removed section, two renumbered sections, a duplicated heading) left **every shipped suite green**, and a fourth (the requirement-handover format block) did the same. The skill file is pinned by a handful of heading strings in `test/verbatim.test.mjs` and is not read at all by `test/method.test.mjs`.

Verdict per acceptance criterion (lead's brief #4):

| # | Criterion | Verdict | Evidence |
|---|---|---|---|
| 1 | The front matter parses and names the skill | **MET** | 4 probe checks pass on the shipped copy; case H makes all three front-matter checks fire |
| 2 | Every role piece the skill names exists | **MET** | 3 probe checks pass on the shipped copy; case F makes them fire |
| 2 | Every section the skill refers to exists | **MET** | 1 probe check passes on the shipped copy; case I makes it fire |
| 3 | The section structure is complete and uniquely numbered | **PARTIALLY MET** | inventory / numbering / contiguity / sibling-title checks all discriminate (cases B, C, D); **one** of my 27 checks — heading-identity uniqueness — is still a false positive (F-06) |
| 4 | The skill is covered by the package's `files` allowlist and really ships | **MET** | 2 probe checks pass on the shipped copy; the installed tree holds the skill + nine craft files |
| 5 | The installed skill-stamp suite is run and its result recorded | **MET** | `node test/skill-stamp.test.mjs` → exit 0, `ALL CHECKS PASSED` |
| 6 | Each fault class is injected into a %TEMP% copy and the check fires | **MET** | 9 classes injected; every class is caught by at least one check (mine; and for 6 of the 9 also by a shipped suite) |
| 7 | The shipped copy is green | **MET for the shipped suites** (render-prompt, verbatim, method, skill-stamp all exit 0) · **NOT MET for my own probe**: it exits 1 on the shipped copy because of the one false positive (F-06) | §3 table, "SHIPPED" row |

---

## 2. Commands

Node is not on PATH; every run used `C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe` (v24.21.0).

```
C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe \
  C:\Users\leroy\AppData\Local\Temp\dsh-campaign-r6-skill\runall2.mjs
```

which runs, in order:

```
node setup2.mjs                       # builds the 10 copies + baseline.json
node probe2.mjs <copy> baseline.json  # my 27 checks against a copy
node test/render-prompt.test.mjs      # shipped suites, run inside the copy
node test/verbatim.test.mjs
node test/method.test.mjs
node test/skill-stamp.test.mjs
```

and, for the shipped tree itself, the same four suites plus `probe2.mjs` run against
`C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`.

Setup output (verbatim):

```
0  control                     no defect
A  a-section-renamed          skills/swarm-engineering/swarm-engineering.md:801  "## 13. Requirement Handover" -> "## 13. Handover of Requirements"
B  b-section-removed          skills/swarm-engineering/swarm-engineering.md:655  removed "## 9. Definition of Success" (10 lines)
C  c-renumbered               skills/swarm-engineering/swarm-engineering.md:655,665  swapped the numbers of sections 9 and 10
D  d-duplicate-heading         skills/swarm-engineering/swarm-engineering.md:527  duplicated "#### Step 6: Complete the Review" (6 lines)
E  e-handover-format-broken   skills/swarm-engineering/swarm-engineering.md:815  "check: <what proves it>" -> "proof: <what proves it>"
F  f-role-piece-missing       skills/swarm-engineering/tester.md  deleted the file
G  g-stamp-blind              index.js:1542  the stamp covers [SKILL_FILE] only, the craft files are invisible to it
H  h-front-matter-gone        skills/swarm-engineering/swarm-engineering.md:1-4  removed the front matter block
I  i-reference-broken         skills/swarm-engineering/swarm-engineering.md:801  removed "## 13. Requirement Handover" (44 lines); the skill's "See section 13" now points nowhere
baseline: 79 headings recorded in baseline.json
setup exit 0
```

The first probe pass (probe.mjs) reported four failures on the **shipped** copy; three were my own bugs (a duplicate-title false positive, two parent-walk bugs) and one was a line-wrapped field name. They were repaired in `probe2.mjs` by `fixprobe.mjs` (`4/5 patches applied; probe2.mjs written`); the fifth patch did not apply and its check is still a false positive — see **F-06**.

---

## 3. Failure proofs

Exit code and the failing label, verbatim, per injected class. `probe2.mjs` = my checks; the four suites are the shipped ones, run inside the same copy.

| Case | Defect | Copy | Command | Exit | Failing check / label |
|---|---|---|---|---|---|
| control | none | `control` | `node probe2.mjs control baseline.json` | 1 | only the F-06 false positive |
| control | none | `control` | the four shipped suites | 0 | all `ALL CHECKS PASSED` |
| **A** | `## 13. Requirement Handover` → `## 13. Handover of Requirements` (skill :801) | `a-section-renamed` | `node probe2.mjs …` | 1 | `FAIL sections: the inventory matches the shipped copy -> first difference at position 76: shipped "2\|13\|13. Requirement Handover", now "2\|13\|13. Handover of Requirements" (now at line 801)`<br>`FAIL engine: every worker section the bundle names is still extractable -> extractSection returned null for: 13. Requirement Handover`<br>`FAIL engine: the worker view carries the three section bodies and no missing-section notice -> the worker view carries the missing-section notice` |
| A | same | `a-section-renamed` | `node test/render-prompt.test.mjs` | 1 | suite **aborts**: `Error: the skill has no section "13. Requirement Handover" at file:///…/a-section-renamed/test/render-prompt.test.mjs:341:33` |
| A | same | `a-section-renamed` | `node test/verbatim.test.mjs` | 1 | `FAIL  skills/swarm-engineering/swarm-engineering.md: keeps the requirement handover section` · `1 CHECK(S) FAILED` |
| A | same | `a-section-renamed` | `node test/method.test.mjs`, `node test/skill-stamp.test.mjs` | 0 | `ALL CHECKS PASSED` (silent) |
| **B** | `## 9. Definition of Success` removed (skill :655, 10 lines) | `b-section-removed` | `node probe2.mjs …` | 1 | `FAIL sections: the inventory matches the shipped copy -> first difference at position 71: shipped "2\|9\|9. Definition of Success", now "2\|10\|10. Skill Availability and Execution"`<br>`FAIL sections: the top-level numbering runs 1..n without a gap -> top-level numbers are 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14 (expected 1..13)`<br>`FAIL sections: the sub-numbering under each parent is contiguous -> … 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14 (expected 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13)` |
| B | same | `b-section-removed` | **all four shipped suites** | 0 | **NOTHING FAILED** — four × `ALL CHECKS PASSED` |
| **C** | sections 9 and 10 renumbered (swapped, skill :655/:665) | `c-renumbered` | `node probe2.mjs …` | 1 | `FAIL sections: the top-level numbering runs 1..n without a gap -> top-level numbers are 1, 2, 3, 4, 5, 6, 7, 8, 10, 9, 11, 12, 13, 14 (expected 1..14)`<br>`FAIL sections: the top-level numbering ascends -> section 9 follows section 10`<br>`+ inventory and sub-numbering checks` |
| C | same | `c-renumbered` | **all four shipped suites** | 0 | **NOTHING FAILED** — four × `ALL CHECKS PASSED` |
| **D** | a 6-line block from `#### Step 6: Complete the Review` duplicated (skill :527) | `d-duplicate-heading` | `node probe2.mjs …` | 1 | `FAIL sections: the inventory matches the shipped copy -> first difference at position 60: shipped "3\|5.6\|5.6 Review Completion Criteria", now "4\|\|Step 6: Complete the Review" (now at line 533)`<br>`FAIL sections: no parent holds two children with the same title -> "5. Reviewer Role" holds two children titled "5.5 Reviewer Investigation Exit Criteria"`<br>`FAIL sections: the sub-numbering under each parent is contiguous -> "5. Reviewer Role" holds sub-numbers 5.1, 5.2, 5.3, 5.4, 5.5, 5.5, 5.6, 5.7, 5.8, 5.9 (expected 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10)` |
| D | same | `d-duplicate-heading` | **all four shipped suites** | 0 | **NOTHING FAILED** — four × `ALL CHECKS PASSED` |
| **E** | handover format: `check: <what proves it>` → `proof: <what proves it>` (skill :815) | `e-handover-format-broken` | `node probe2.mjs …` | 1 | `FAIL contract: the handover format block states the requirement, the check and the source -> the handover block does not state: check: <what proves it>` |
| E | same | `e-handover-format-broken` | **all four shipped suites** | 0 | **NOTHING FAILED** — four × `ALL CHECKS PASSED` |
| **F** | `skills/swarm-engineering/tester.md` deleted | `f-role-piece-missing` | `node probe2.mjs …` | 1 | `FAIL references: every piece the skill and shared.md name exists in this tree -> missing from the tree: tester.md`<br>`FAIL package: the installed copy really contains the skill and every craft file -> not installed: tester.md`<br>`FAIL registration: the bundle ships nine craft files and one skill file -> only 8 of the nine craft files are present` |
| F | same | `f-role-piece-missing` | `node test/render-prompt.test.mjs` | 1 | `9 CHECK(S) FAILED` — `FAIL  command: the /swarm output names the craft files by their resolved paths` · `FAIL  craft: the coordinator view names tester.md by its resolved path` · `FAIL  craft: the worker view names tester.md by its resolved path` |
| F | same | `f-role-piece-missing` | `node test/method.test.mjs` | 1 | `8 CHECK(S) FAILED` — `FAIL  craft: tester.md ships with the bundle` · `FAIL  craft: tester.md is not empty` · `FAIL  craft: tester.md carries the top-level heading` |
| F | same | `f-role-piece-missing` | `node test/skill-stamp.test.mjs` | 1 | `FAIL the stamp suite could not run -> ENOENT: no such file or directory, copyfile '…\f-role-piece-missing\skills\swarm-engineering\tester.md' -> '…\swarm-skill-stamp-xfZyYC\skills\swarm-engineering\tester.md'` |
| F | same | `f-role-piece-missing` | `node test/verbatim.test.mjs` | 0 | `ALL CHECKS PASSED` |
| **G** | `index.js:1542` — the re-registration stamp covers `[SKILL_FILE]` only | `g-stamp-blind` | `node probe2.mjs …` | 1 | **no check of mine fires** — my probe has no check for the stamp (reported as a gap, §5) |
| G | same | `g-stamp-blind` | `node test/render-prompt.test.mjs` | 1 | `1 CHECK(S) FAILED` — `FAIL  craft: the host registers every craft skill under the name the note names` |
| G | same | `g-stamp-blind` | `node test/skill-stamp.test.mjs` | 1 | `85 CHECK(S) FAILED` — `FAIL the bundle registers the skill when it is applied -> 1 (expected 10)` · `FAIL the registered skills carry their names in the order they are registered -> ["swarm-engineering"] (expected ["swarm-engineering","swarm-craft-shared",…])` · `FAIL the swarm-engineering/shared.md registration carries its own body -> undefined (expected true)` |
| G | same | `g-stamp-blind` | `node test/verbatim.test.mjs`, `node test/method.test.mjs` | 0 | `ALL CHECKS PASSED` |
| **H** | the front-matter block removed (skill :1-4) | `h-front-matter-gone` | `node probe2.mjs …` | 1 | `FAIL front matter: the skill file opens with a front matter block -> no front matter block`<br>`FAIL front matter: it names the skill swarm-engineering -> name is undefined`<br>`FAIL front matter: it carries a one-line description -> no description` |
| H | same | `h-front-matter-gone` | `node test/verbatim.test.mjs` | 1 | `3 CHECK(S) FAILED` — `FAIL  skills/swarm-engineering/swarm-engineering.md: it starts with a frontmatter block` · `… the frontmatter names the skill` · `… the frontmatter carries a description` |
| H | same | `h-front-matter-gone` | `node test/skill-stamp.test.mjs` | 1 | `FAIL the stamp suite could not run -> Cannot read properties of null (reading '1')` |
| H | same | `h-front-matter-gone` | `node test/render-prompt.test.mjs`, `node test/method.test.mjs` | 0 | `ALL CHECKS PASSED` |
| **I** | `## 13. Requirement Handover` removed (skill :801, 44 lines) | `i-reference-broken` | `node probe2.mjs …` | 1 | 9 checks fire, including `FAIL references: every section the skill refers to exists -> the skill refers to section(s) 13, which the file does not have` and `FAIL contract: the handover format block states the requirement, the check and the source -> the handover block does not state: <the requirement> / check: <what proves it> / source: <the assignment \| path:line \| the behaviour that must not change>` and `FAIL contract: the citation rule is stated -> the skill does not state the citation rule` |
| I | same | `i-reference-broken` | `node test/render-prompt.test.mjs` | 1 | suite **aborts**: `Error: the skill has no section "13. Requirement Handover" at file:///…/i-reference-broken/test/render-prompt.test.mjs:341:33` |
| I | same | `i-reference-broken` | `node test/verbatim.test.mjs` | 1 | `2 CHECK(S) FAILED` — `FAIL  skills/swarm-engineering/swarm-engineering.md: keeps the requirement handover section` · `FAIL  …: keeps the handover citation rule` |
| I | same | `i-reference-broken` | `node test/skill-stamp.test.mjs` | 1 | `3 CHECK(S) FAILED` — `FAIL the registered content carries the user's skill body -> false (expected true)` · `FAIL the re-registered skill keeps the user's body -> false (expected true)` · `FAIL the re-registered skill carries the changed body -> false (expected true)` |
| I | same | `i-reference-broken` | `node test/method.test.mjs` | 0 | `ALL CHECKS PASSED` |
| **SHIPPED** | none — the installed tree itself | `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` | `node probe2.mjs <installed> baseline.json` | 1 | only the F-06 false positive |
| SHIPPED | none | same | the four shipped suites | 0 | four × `ALL CHECKS PASSED` |

**Hygiene.** The installed tree's SHA-256 (every file, path-sorted) was `d035bbe7c087a975894b4b64b53ff97b6b6c6c6ac9636267c511dcf7e36bb209` **before and after** the whole round — `installed tree hash AFTER d035bbe7… UNCHANGED`. `git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain` → one line, `?? .agents/` (the untracked report directory). All ten tree copies were deleted at the end; the scripts and `baseline.json` remain under `%TEMP%\dsh-campaign-r6-skill\`.

---

## 4. Findings

**F-01 — Material — the skill core's section structure has no shipped guard.**
`skills/swarm-engineering/swarm-engineering.md` (installed copy) — removing `## 9. Definition of Success` (case B), swapping the numbers of sections 9 and 10 (case C) and duplicating a heading block (case D) each left **all four shipped suites green** (`exit 0`, `ALL CHECKS PASSED`). Commands: `node test/render-prompt.test.mjs`, `node test/verbatim.test.mjs`, `node test/method.test.mjs`, `node test/skill-stamp.test.mjs` inside `b-section-removed` / `c-renumbered` / `d-duplicate-heading`. Why it matters: the shipped suites pin only a handful of heading strings — `test/verbatim.test.mjs:89-93` (`## 13. Requirement Handover`, `## 12. Requirement Matching`, `## 8. Assignment and Reporting Contract`, `'A worker cites the requirement as'`, `'.agents/requirements/<work-item>.md'`) and `:125-131` (the two §14 titles) — and `test/method.test.mjs` does not read the skill core at all. A lane's skill can therefore lose, renumber or duplicate a section and the suite will not say so.

**F-02 — Material — the requirement-handover FORMAT block has no shipped guard.**
`skills/swarm-engineering/swarm-engineering.md:814-818` — case E changed `      check: <what proves it>` to `      proof: <what proves it>`; **all four shipped suites stayed green** (`exit 0`, `ALL CHECKS PASSED`). A grep of the installed `test/` for `requirement:|source:|check:` returns only four unrelated hits (`test/gating.test.mjs:573` `host.source`, `test/lib/host-cordis.mjs:111,118,131` `source:`) — no shipped check pins the format. Why it matters: the block is the only place the skill states the handover *shape* (requirement / `check:` / `source:`); the suites only pin the section's **heading** and two strings inside it, so the shape can rot silently while the suites stay green.

**F-03 — Non-blocking — the shipped render-prompt suite aborts instead of reporting when a worker section is missing.**
`test/render-prompt.test.mjs:341` — cases A and I: `Error: the skill has no section "13. Requirement Handover"`, an uncaught exception; the process exits 1 with a stack trace and **no** `N CHECK(S) FAILED` summary and none of the suite's own labels. Why it matters: the defect is caught (exit 1), but the report says nothing about which check failed, so a reader cannot tell a real regression from a crash.

**F-04 — Non-blocking — the shipped skill-stamp suite crashes instead of reporting in two cases.**
`test/skill-stamp.test.mjs` — case F: `FAIL the stamp suite could not run -> ENOENT: no such file or directory, copyfile '…\tester.md' -> '…\swarm-skill-stamp-xfZyYC\skills\swarm-engineering\tester.md'`; case H: `FAIL the stamp suite could not run -> Cannot read properties of null (reading '1')`. Both exit 1 → caught, but as a crash of the harness rather than a labelled check failure.

**F-05 — Non-blocking — the engine matches worker sections by title text with the number stripped, so a renumbering is invisible to it while the skill's own numeric references break.**
`index.js:365-367` (`normalizeHeading` strips `HEADING_NUMBER`), `:397-414` (`extractSection`), `:548-562` (`composeWorkerPrompt`). A renamed **title** breaks the extraction (case A → the missing-section notice at `index.js:511-518`); a renamed **number** does not (case C: everything green). Meanwhile the skill refers to its own sections numerically ("See section 13"), and case C's swap leaves those references pointing at the wrong sections. Why it matters: the two numbering schemes (the engine's text matching and the skill's numeric cross-references) can drift apart with nothing noticing.

**F-06 — Non-blocking (a defect in my own probe, reported honestly) — one of my 27 checks is still a false positive.**
`probe2.mjs`, check `sections: every heading identity is unique` — it fails on the **shipped** copy: `duplicate identity "Step 6: Report" at line 414 (first at line 323)`. The Developer's and the Tester's `#### Step 6: Report` headings are legitimately identical under different parents; my identity key did not include the parent. The fifth patch in `fixprobe.mjs` did not apply (`NOT APPLIED: identity uniqueness: give every heading its parent` — the anchor had two extra leading spaces), so the check is unchanged. Consequence: **26 of my 27 checks are sound** (they pass on the shipped copy and fire on the intended fault); the duplicate-heading fault (case D) was still caught by two sound checks (`the inventory matches the shipped copy`, `no parent holds two children with the same title`).

### Checks that discriminated (no finding)

- A renamed worker-section title is caught by the shipped `test/render-prompt.test.mjs` (case A) and by `test/verbatim.test.mjs` (cases A and I).
- A missing craft file is caught by three shipped suites (case F: render-prompt, method, skill-stamp).
- A blind re-registration stamp is caught by two shipped suites (case G: render-prompt `craft: the host registers every craft skill under the name the note names`, skill-stamp `the bundle registers the skill when it is applied -> 1 (expected 10)`).
- A missing front matter is caught by `test/verbatim.test.mjs` (case H, three labels) and by the skill-stamp suite (case H, as a crash).
- The installed skill is loadable and coherent: front matter parses and names `swarm-engineering`, 79 headings, 14 top-level sections numbered 1..14 with no gap, every internal reference resolves, the package's `files` allowlist covers `skills/`, and all ten skill files are present in the installed tree.

---

## 5. Not covered / UNVERIFIED

- **UNVERIFIED — "the roles it defines are the ones the policy expects".** I asserted that the skill names the nine craft files and that the pieces exist (`references: the skill names every craft skill the tree ships`, `registration: the bundle ships nine craft files and one skill file`), but I did **not** compare the skill's role sections (3 Developer / 4 Tester / 5 Reviewer) against the role names in `prompt-overlay.md` / `swarm-prompt.md`. Reason: the budget (35 investigation calls) was spent on the injection matrix.
- **UNVERIFIED — the role pieces' own section structure.** The brief listed `shared.md` / `developer.md` / `tester.md` / `reviewer.md` as targets; I read `shared.md` in full and read the others only far enough to name them, so their section inventories were not asserted. The language pieces are round 7's subject and were not touched.
- **No check of my own for the re-registration stamp** (case G): only the shipped suites judged it. My probe would have reported "nothing fired" for that class had the shipped suites not existed — recorded here rather than glossed over.
- `test/gating.test.mjs` and `test/run.mjs` were **not** run: the gating suite needs the host runtime, and the brief did not ask for the whole suite. `test/run.mjs` was likewise not run against the installed tree.
- The fault classes were injected one at a time; no combined or repeated injection was tried, and no run was repeated to show determinism.
- The `control` copy was built but my first runner's filter skipped it (it required a trailing dash); the second run included it, and it behaved exactly like the shipped tree: 1 probe failure (F-06) and four green suites.
- I did not test whether the **canonical** (`D:\project\lazible-jcode\config`) and the installed skill agree; the drift guard's own comparison was not exercised in this round.
- The installed tree was never written to (hash unchanged before/after); the reference tree shows only the untracked `?? .agents/`.

---

## 6. Requirement id and task id

- Requirement: **P-06** (block P-06 of `.agents/requirements/plugin-parts-campaign.md`; the LANE BRIEFING in the same file governs the round and wins over the chat brief).
- Board task: **task-40** (claimed by skill-lane, revision 2).
- Files written by this lane: **this report only** — `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\reports\round-6-skill-core.md`. No file in the installed tree, the reference tree or the canonical was modified; no git write operation was performed.
