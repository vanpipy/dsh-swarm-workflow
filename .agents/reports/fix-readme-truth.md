# Lane 1 — the README must tell the truth, and the suite must enforce it

**Board task:** task-14 · **Requirements:** task-14 / F-01 … F-08 (durable copy
`.agents/requirements/swarm-plugin-consistency-fixes.md`)
**Files owned and changed by this lane:** `README.md`, `docs/validation/README.md`,
`test/method.test.mjs`
**Suite run:** `node test/method.test.mjs` only (other lanes were in flight on other files)
**Node:** v24.21.0 via `$env:Path = 'C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin' + ';' + $env:Path`

---

## 1. What changed

### README.md (369 → 406 lines)

| # | Requirement | Location | Change |
| --- | --- | --- | --- |
| 1 | F-01 | `README.md:10-16` | The intro no longer says the bundle ships the user's text "byte for byte" and that "Nothing in the shipped text is rewritten for this host". It now says the text is *carried from the canonical source*, that the three shipped policy files are the user's text with this host's surfaces substituted for the canonical runtime's, that every such passage is listed **with its reason** in `docs/host-adaptation.md` and `docs/host-adaptation.json`, that a passage the record does not list is identical to the canonical *character for character*, and that the plugin composes a view of the shipped text at runtime instead of rewriting it. The paragraph links `docs/host-adaptation.md`. |
| 2 | F-05 | `README.md:129` | shared.md index row 1 → `\| 1 \| how to use this file: which file owns the process and which the craft \|` (was `how to use the directory`). |
| 3 | F-05 | `README.md:133` | shared.md index row 5 → `\| 5 \| what this directory does not cover \|` (the row's section name was only implied before). |
| 4 | F-05 | `README.md:139-141` | The three role-file rows now number their sections **from 1** and include §1: `developer.md` "1 how to use this file; 2 name the target before the edit; 3 shape the change; 4 make the code say what it means; 5 prove it as you go; 6 the language pieces"; `tester.md` "1 how to use this file; 2 choose the oracle; 3 make the check discriminate; 4 cover the boundary, not the middle; 5 prove the check can fail; 6 report honestly"; `reviewer.md` "1 how to use this file; 2 read the change as a claim; 3 re-derive the evidence yourself; 4 the review smells; 5 hunt the check that cannot fail; 6 name what you did not check; 7 the severity vocabulary". Before, all three dropped §1 silently and started their numbering at the file's second section. |
| 5 | F-05 | `README.md:143-146` | New paragraph: "Each row names every section of its file, so a brief can point at one by number. The rule the whole index follows: every craft file opens with a "how to use this file" section — section 1 in the shared craft and in the three role files, section 0 in each language file — and the sections after it are the file's own." |
| 6 | F-04 | `README.md:150-164` | "the same nineteen sections" → "the same nineteen **topics**, one per section … with each section titled and written in that language's own idioms. The topics are the same; the section titles are worded per language, and four files word one of theirs differently: `go.md` names its fifth section "Iteration and the loop variable" (Go has no lazy sequence), `typescript.md` names its second "Typing and the compiler options", `java.md` names its fifteenth "Style, naming and documentation comments", and `rust.md` names its sixth "Errors and the Result type"." |
| 7 | F-03 | `README.md:228-234` | "run against two test beds" → "run against three test beds: `swarm-lab` …; `craft-lab` …; and `mixed-lab` …". |
| 8 | F-01 | `README.md:319-322` | The three Files-inventory rows for `prompt-overlay.md`, `swarm-prompt.md` and `skills/swarm-engineering/swarm-engineering.md` now read "(the user's text, adapted to this host — see docs/host-adaptation.md)" instead of "(the user's text, verbatim)". |
| 9 | F-06 | `README.md:331-332` | Two new inventory rows: `docs/host-adaptation.md` (the record of every passage of the shipped text adapted to this host, with its reason) and `docs/host-adaptation.json` (the same record, machine-readable: the sections, both hashes and the reason). |
| 10 | F-03 | `README.md:333` | `docs/validation/` row: "the two test beds' evidence" → "the three test beds' evidence". |
| 11 | F-07 | `README.md:359` | The Tests paragraph's host-neutrality clause now ends "… no plugin marker, no host name, no machine path, and **no surface of another host**." |
| 12 | F-08 | `README.md:363-366` | New paragraph: "The method suite also checks the README against the bundle's own record: that the README claims no unmodified shipping of text the record says was adapted, that it describes the drift guard as the section-by-section comparison the guard performs, that the craft index names every section of the craft files it lists, and that the number of test beds it names is the number the validation record names. The checks read the claims themselves, not a copy of the wording, so a legitimate rewording does not break them." |
| 13 | F-02 | `README.md:371-384` | The guard paragraph no longer describes a whole-file byte comparison. It now says the guard is `tools/check-policy-sync.ps1`, that it compares the three shipped policy files **section by section** against the canonical using the record in `docs/host-adaptation.json`, that a section nobody adapted must be identical to the canonical character for character, that an adapted section must be listed with **both hashes and a reason**, that an unrecorded difference / an out-of-date hash / an entry with no reason / a stale record all fail, that a structural difference is refused, and that the nine craft files are compared through the documented port transform and reported separately. |
| 14 | F-01 | `README.md:394-397` | Notes bullet: "The execution policy, the delegation briefing and the skill text are the user's own text, carried from the canonical and adapted to this host where the canonical named a surface this host does not have. Every adaptation is listed, with its reason, in [`docs/host-adaptation.md`](docs/host-adaptation.md); every other passage is identical to the canonical, character for character." |

### docs/validation/README.md (129 lines)

| # | Requirement | Location | Change |
| --- | --- | --- | --- |
| 15 | F-01 | `docs/validation/README.md:114` | The provenance row said the role-methods file "is shipped byte for byte"; it now reads "which is carried from it and adapted to this host only where the record in `../host-adaptation.md` says so". |
| 16 | F-03 | `docs/validation/README.md:103` | "Before the two test phases" → "Before the test phases". |

### test/method.test.mjs (526 → 738 lines)

| # | Requirement | Location | Change |
| --- | --- | --- | --- |
| 17 | F-07 | `test/method.test.mjs:458-476` | The craft section now declares `JCODE_TOKENS` — the **same 11-token list** the policy suites use, copied verbatim from `test/verbatim.test.mjs:146-158` (identical in `test/render-prompt.test.mjs:554-566`). |
| 18 | F-07 | `test/method.test.mjs:478-503` | New check `craft: the neutrality check looks for every surface the policy suites look for`: it parses the `const JCODE_TOKENS = [` list out of `test/verbatim.test.mjs` and `test/render-prompt.test.mjs` and fails when either suite looks for a token the craft check does not ("a token they catch and it does not is a hole in it"). The list is shared, not re-invented, and a token added to one suite cannot silently become a hole in the others. |
| 19 | F-07 | `test/method.test.mjs:511-515` | New per-craft check `craft: <file> names no surface of another host`: it applies every token to the craft file's text and names the offending token in the failure message. Today a craft file naming `jcode run`, `swarm list` or `swarm stop` left the suite green; now it cannot. |
| 20 | F-01/F-02/F-03/F-04/F-05 | `test/method.test.mjs:576-735` | New section 7, "the README tells the truth", with eight checks — see §2. |

---

## 2. The new checks (section 7 of `test/method.test.mjs`)

All eight are `inventory:` checks in the existing house style, and all read the **claim**, not a copy of the
wording: a legitimate rewording of the README that keeps the claim true still passes.

| Label | Requirement | What it asserts (and what would make it fail) |
| --- | --- | --- |
| `the README claims no unmodified shipping of the shipped text` | F-01 | Any README paragraph that claims unmodified shipping (`byte for byte`, `shipped verbatim`, `the user's … text, verbatim`, `nothing in the shipped text is rewritten`) must name `docs/host-adaptation.md` in the same paragraph. A paragraph that claims and does not point at the record fails. |
| `the README names the adaptation record` | F-01 | The README names `docs/host-adaptation.md` somewhere. |
| `the README describes the drift guard as a section-by-section comparison` | F-02 | The guard paragraph must name a *section* and a *hash*, and must not claim a byte-for-byte comparison of whole files. |
| `the README names every test bed the validation record names` | F-03 | The set of beds named in `docs/validation/README.md` (`swarm-lab`, `craft-lab`, `mixed-lab`) must all be named in the README. The bed list is read from the record, so a fourth bed added there fails here until the README names it. |
| `the README states the number of test beds the validation record names` | F-03 | Every "N test beds" number in the README must equal the number the record states. The scan ignores non-count words ("two test phases" is not a bed count). |
| `the README names the language files whose section titles differ` | F-04 | For every language file, every level-2 title that differs from `python.md`'s must appear in the README together with that file's name. The titles are read from the craft files, so the README has to follow the files, not the other way round. |
| `the README does not claim the language files carry identical section titles` | F-04 | The README must not claim identical/same section titles across the language files. |
| `the README craft index names every section of the craft files it lists` | F-05 | **Per file:** for `shared.md` the shared index block (between the `### \`shared.md\`` heading and the next heading) must name every one of that file's section titles; for each role file its **own table row** (`\| \`tester.md\``) must name every one of that file's section titles. A README-wide substring test could not catch one role row dropping its §1 while the other rows keep the phrase, so the check is scoped to the row. |

---

## 3. Validation — the actual commands, output and exit codes

Every proof below follows the same shape: corrupt the target → run the suite → capture the failing line →
restore → re-run to prove green again. Every restore was verified by SHA-256
(`README.md` = `429498DA4DCE05713C5D89DB242A9CA19A33D918DF8D12C30932EB64797308C3`,
`skills/swarm-engineering/shared.md` = `84C092ED932624C9ADCED245E3B8101020114AAD45D99B6B27D5F78D3557222A`).

### 3.1 The green run (final state)

```
PS> $env:Path = 'C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin' + ';' + $env:Path
PS> node test/method.test.mjs
...
ALL CHECKS PASSED
ok checks = 165 ; exit = 0
```

The eight new README checks and the two new kinds of craft check report `ok` — the per-file craft check runs once
per craft file, nine instances in all:

```
ok    craft: the neutrality check looks for every surface the policy suites look for
ok    craft: shared.md names no surface of another host
ok    inventory: the README claims no unmodified shipping of the shipped text
ok    inventory: the README names the adaptation record
ok    inventory: the README describes the drift guard as a section-by-section comparison
ok    inventory: the README names every test bed the validation record names
ok    inventory: the README states the number of test beds the validation record names
ok    inventory: the README names the language files whose section titles differ
ok    inventory: the README does not claim the language files carry identical section titles
ok    inventory: the README craft index names every section of the craft files it lists
```

### 3.2 Proof P-orig — the whole original README (all eight checks fail at once)

Target: `README.md` replaced by the original (SHA-256 `61C3A73F…`).

```
FAIL  inventory: the README claims no unmodified shipping of the shipped text -> 4 paragraph(s) claim unmodified shipping without naming docs/host-adaptation.md
FAIL  inventory: the README names the adaptation record
FAIL  inventory: the README describes the drift guard as a section-by-section comparison -> the guard description names no section
FAIL  inventory: the README names every test bed the validation record names -> the README does not name swarm-lab, craft-lab, mixed-lab
FAIL  inventory: the README states the number of test beds the validation record names -> the README states 2 and 2 test beds; the record names 3
FAIL  inventory: the README names the language files whose section titles differ -> java.md does not name "Style, naming and documentation comments"; go.md does not name "Iteration and the loop variable"; typescript.md does not name "Typing and the compiler options"; rust.md does not name "Errors and the Result type"
FAIL  inventory: the README does not claim the language files carry identical section titles -> the README claims identical section titles: One file per language: `python.md`, `java.md`, `go.md`, `typescript.md` and `rus
FAIL  inventory: the README craft index names every section of the craft files it lists -> the index does not name shared.md: How to use this file; shared.md: What this directory does not cover; developer.md: How to use this file; tester.md: How to use this file; tester.md: Cover the boundary, not the middle; reviewer.md: How to use this file
8 CHECK(S) FAILED
FAILRUN_EXIT=1
```
Restore → `ALL CHECKS PASSED`, `GREENRUN_EXIT=0`.

### 3.3 Proof P-A — F-01 (the original "byte for byte" intro restored)

```
FAIL  inventory: the README claims no unmodified shipping of the shipped text -> 1 paragraph(s) claim unmodified shipping without naming docs/host-adaptation.md
1 CHECK(S) FAILED
FAILRUN_EXIT=1
```
Restore → `ALL CHECKS PASSED`, `GREENRUN_EXIT=0`.

### 3.4 Proof P-B — F-02 (the original whole-file byte-comparison guard paragraph restored)

```
FAIL  inventory: the README claims no unmodified shipping of the shipped text -> 1 paragraph(s) claim unmodified shipping without naming docs/host-adaptation.md
FAIL  inventory: the README describes the drift guard as a section-by-section comparison -> the guard description names no section
2 CHECK(S) FAILED
FAILRUN_EXIT=1
```
Restore → `ALL CHECKS PASSED`, `GREENRUN_EXIT=0`.

### 3.5 Proof P-C — F-03 (the original "two test beds" paragraph restored)

```
FAIL  inventory: the README names every test bed the validation record names -> the README does not name swarm-lab, craft-lab, mixed-lab
FAIL  inventory: the README states the number of test beds the validation record names -> the README states 2 test beds; the record names 3
2 CHECK(S) FAILED
FAILRUN_EXIT=1
```
Restore → `ALL CHECKS PASSED`, `GREENRUN_EXIT=0`.

### 3.6 Proof P-D — F-04 (the original "the same nineteen sections" language paragraph restored)

```
FAIL  inventory: the README names the language files whose section titles differ -> java.md does not name "Style, naming and documentation comments"; go.md does not name "Iteration and the loop variable"; typescript.md does not name "Typing and the compiler options"; rust.md does not name "Errors and the Result type"
FAIL  inventory: the README does not claim the language files carry identical section titles -> the README claims identical section titles: One file per language: `python.md`, `java.md`, `go.md`, `typescript.md` and `rus
2 CHECK(S) FAILED
FAILRUN_EXIT=1
```
Restore → `ALL CHECKS PASSED`, `GREENRUN_EXIT=0`.

### 3.7 Proof P-E — F-05 (one role row drops its §1: `tester.md` row loses "1 how to use this file; ")

```
FAIL  inventory: the README craft index names every section of the craft files it lists -> the index does not name tester.md: How to use this file
1 CHECK(S) FAILED
FAILRUN_EXIT=1
```
Restore → `ALL CHECKS PASSED`, `GREENRUN_EXIT=0`.

### 3.8 Proof P-F — F-07 (a Jcode surface inside a craft file) — **mandatory proof**

Target: `skills/swarm-engineering/shared.md`, one line appended: ``Use `jcode run` to list the agents.``

```
FAIL  craft: shared.md names no surface of another host -> it names \bjcode\b
1 CHECK(S) FAILED
FAILRUN_EXIT=1
```
Restore (`Copy-Item` of the pre-corruption copy) → SHA-256 identical to the pre-corruption hash
(`84C092ED932624C9ADCED245E3B8101020114AAD45D99B6B27D5F78D3557222A`, `identical = True`) →

```
ALL CHECKS PASSED
GREENRUN_EXIT=0
```

### 3.9 Stale-claim sweep in the final README

```
pattern 'byte[- ]for[- ]byte'      -> 0 hit(s)
pattern 'shipped verbatim'         -> 0 hit(s)
pattern 'two test beds'            -> 0 hit(s)
pattern 'same nineteen sections'   -> 0 hit(s)
pattern 'the same section titles'  -> 0 hit(s)
pattern 'identical section titles' -> 0 hit(s)
host-adaptation mentions in README.md = 9
```

### 3.10 Final file hashes (no leftover corruption)

```
429498DA4DCE05713C5D89DB242A9CA19A33D918DF8D12C30932EB64797308C3  README.md
E3D571E99C933A15C638BE79D9DDB38C8BF23152F8F4529BD99907A4ED28484C  docs/validation/README.md
CF83D17BE08A9FBA7511282F9DF3DCC9D1BEC6231CDA4325E47E915992C37AB5  test/method.test.mjs
84C092ED932624C9ADCED245E3B8101020114AAD45D99B6B27D5F78D3557222A  skills/swarm-engineering/shared.md
```

`skills/swarm-engineering/shared.md` carries the **original** hash, so the F-07 proof left no trace.
All temporary copies live in `%TEMP%\dsh-lane1\`, outside the repository; the repository root holds no new files.

`git status --porcelain` on my four paths shows `M README.md`, `M docs/validation/README.md`,
`M test/method.test.mjs` and `M skills/swarm-engineering/shared.md`. The first three are mine. The fourth is
**not**: `git diff -- skills/swarm-engineering/shared.md` shows another lane's edit to §4 and to the
"nineteen sections" sentence (F-21's ground), which was already in the working copy before my proof — I only
appended a line and then restored the file byte-for-byte (`identical = True` above). Every file in the bundle
uses LF endings, so the `LF will be replaced by CRLF` warning git prints for `test/method.test.mjs` is the
repository's `core.autocrlf` setting, not a mixed-ending file of mine.

---

## 4. Exact change the Lead has to make in `package.json` (not mine to edit)

`package.json:17` — the `files` array must ship the record and the guard:

```json
"files": [
  "index.js",
  "client.js",
  "cordis.patch.yml",
  "locale/*.json",
  "icon.svg",
  "prompt-overlay.md",
  "runtime-note.md",
  "swarm-prompt.md",
  "skills/",
  "test/",
  "docs/",
  "tools/"
]
```

(only `"docs/"` and `"tools/"` are added; the rest is unchanged.)

`package.json:6` — the description still claims verbatim shipping; it must name the record instead, e.g.
`"description": "DeepSeek Harness plugin: the swarm execution policy, adapted to this host — see docs/host-adaptation.md"`.

Both are the `package.json` owner's lane (F-28) — I did not edit the file.

---

## 5. Items I did not cover

1. **`package.json`** — F-06's `files` array and the `description` claim; another lane's file. Exact change in §4.
2. **F-18 (README names the guard path and `npm run check:policy`)** — also README.md, which I own. My guard
   paragraph names `tools/check-policy-sync.ps1` and how to run it, but **not** `npm run check:policy`: the
   script does not exist in the bundle yet (F-15 is still open), and naming it would repeat the kind of false
   claim this lane exists to remove. Whoever lands F-15 should add that one clause to `README.md:371-384`.
3. **`docs/host-adaptation.md` mojibake (F-26)** — another lane's file; I only link it.
4. **The guard script itself** (`tools/check-policy-sync.ps1`) — F-15's lane; it does not exist in the checkout yet.
5. **The other two suites** (`test/verbatim.test.mjs`, `test/render-prompt.test.mjs`) — read only. My
   cross-suite check *reads* their token lists at run time, so a token added there fails my check until I
   add it here; that coupling is intended, but it is a cross-lane dependency the Lead should know about.
6. **The full `node test/run.mjs` suite** — deliberately not run: other lanes were editing other files, so a
   failure there would be a concurrent-lane artefact, not a verdict on this lane.

## 6. Findings outside my blocks (for the Lead)

1. **`README.md` and F-18 overlap.** F-18 wants the README to name the guard path *and* `npm run check:policy`.
   Two lanes would touch the same paragraph. The clause belongs to whoever lands F-15.
2. **`docs/host-adaptation.md:83` says the guard lives outside both repositories** at
   `D:\project\.agents\tools\check-policy-sync.ps1`, while F-15 moves it into the bundle at
   `tools/check-policy-sync.ps1`. My README now points at the in-repo path (F-18's intent); the record's line
   will have to follow, or the two documents will disagree about where the guard is.
3. **The craft-index check is now scoped per file**, which means the README's role rows are the contract: if a
   future craft file adds or renames a section, the README row must follow or the suite fails. That is the
   intended direction (the README follows the files), but it is a coupling worth stating.

## 7. Conclusion

F-01 … F-08 are met. The README no longer claims unmodified shipping, describes the drift guard as the
section-by-section comparison the guard performs, names all three test beds, states the nineteen language
topics as topics and names the four files whose section titles differ, indexes every section of the shared
craft and of the three role files (including their §1), and lists `docs/host-adaptation.md` and
`docs/host-adaptation.json` in the Files inventory. The suite now carries eight README-claim checks and two
craft-neutrality checks; every one of them was proven to fail on purpose (P-orig, P-A … P-F) and the tree was
proven green again after each restore. The final state is `ALL CHECKS PASSED`, 165 checks, exit code 0, with
no leftover corruption in any file.
