# Audit C — the craft layer: inventory, counts and cross-references

Lane: **audit-craft-layer** (Reviewer role, read-only).
Requirement carrier: shared task **`task-11`** (cited as `task-11` below).
Requirement set of record: `.agents/requirements/swarm-plugin-consistency-audit.md` — R-C1, R-C2, R-C3, R-C4.
Repo: `D:\project\dsh-plugins\dsh-swarm-workflow`, git HEAD `7653903`, working tree with 14 modified files plus untracked `docs/host-adaptation.md`, `docs/host-adaptation.json`, `.agents/`.
Parent agent: `session-9db56cb5-e0d6-4c5f-a1a3-4b1df5bac80e`.

**Nothing was modified.** The only file this lane wrote is this report. `git status --porcelain` was not run to avoid touching git state; no write operation was issued against the repo except this file.

## Verdicts

| Requirement | Verdict | One-line evidence |
| --- | --- | --- |
| **R-C1** — the craft inventory is stated once, correctly | **met** | Every inventory statement in scope says **nine craft files / nine craft skills (ten registrations)**: `runtime-note.md:150-158,163-171,223,237`; `README.md:20-28,42-49,58,104-118,331-333,343`; `index.js:77-87,1427`; `test/method.test.mjs:10-18,27-224`; `test/skill-stamp.test.mjs:32-42,141-144`; `shared.md:17-28`. `node test/method.test.mjs` → `ALL CHECKS PASSED`, exit 0. |
| **R-C2** — section-count claims are true | **met** | Every craft-layer count resolves to a heading count I enumerated myself: three checks (`shared.md:44,61,75`), twelve pieces (`shared.md:98…234` = 3.1–3.12), nineteen numbered sections + `## 0.` in each language file (20 level-2 headings each), nine craft files, ten skills, five languages. One **non-craft** count claim is false — see **F1**. |
| **R-C3** — craft cross-references resolve | **met (in scope)** | 31 references enumerated in the nine craft files and `runtime-note.md`; every one whose target is in scope resolves (§-references, file paths, skill names, `{{swarm:…}}` tokens). Four references point into `prompt-overlay.md` / `swarm-engineering.md`, which this lane is forbidden to read — listed under **Not covered**. |
| **R-C4** — the five item-6 fixes landed | **met** | All five confirmed with `file:line` — see the table under *R-C4*. |

**Finding count:** 0 Blocking · 2 Material · 4 Non-blocking · 3 Out of scope.

---

## Ground truth (computed, not recalled)

Heading enumeration over the nine craft files (own enumeration, PowerShell):

| File | Lines | Level-2 headings | Level-3 headings |
| --- | --- | --- | --- |
| `skills/swarm-engineering/shared.md` | 300 | 5 (`## 1` L8 … `## 5` L289) | 3 checks (2.1 L44, 2.2 L61, 2.3 L75) + 12 pieces (3.1 L98 … 3.12 L234) |
| `skills/swarm-engineering/developer.md` | 142 | 6 (§1 L8 … §6 L129) | — |
| `skills/swarm-engineering/tester.md` | 137 | 6 (§1 L8 … §6 L119) | — |
| `skills/swarm-engineering/reviewer.md` | 124 | 7 (§1 L8 … §7 L107) | — |
| `skills/swarm-engineering/languages/python.md` | 219 | 20 (`## 0.` L8, §1 L20 … §19 L202) | — |
| `skills/swarm-engineering/languages/java.md` | 222 | 20 (`## 0.` L9, §1 L21 … §19 L209) | — |
| `skills/swarm-engineering/languages/go.md` | 222 | 20 (`## 0.` L9, §1 L25 … §19 L204) | — |
| `skills/swarm-engineering/languages/typescript.md` | 202 | 20 (`## 0.` L9, §1 L24 … §19 L186) | — |
| `skills/swarm-engineering/languages/rust.md` | 227 | 20 (`## 0.` L9, §1 L18 … §19 L210) | — |

Totals: **9 craft files**, **9 craft skills + 1 role-methods skill = 10 registrations**, **5 languages**, **3 role crafts + 1 shared core**, **3 checks**, **12 pieces**, **19 numbered sections per language file**.

Machine check run by this lane (not quoted from the repo):
```
node test/method.test.mjs   ->  ALL CHECKS PASSED   (exit 0)
```
(the last lines: `ok inventory: the README states the craft count the method suite asserts`, `ok inventory: the README names every craft skill`, `ok inventory: the README craft row names every language skill`, `ok inventory: the dated tester report declares what superseded it`).

---

## Findings

### F1 — MATERIAL — `README.md` counts the validation record as **two** test beds; the tree under `docs/validation/` holds **three** labs

* `README.md:211-214` — "This bundle has been run against **two test beds**: one that asked whether a lane which loads the craft guidance produces a different artefact from a lane that does not, and one that asked whether the workflow holds when the same contract is implemented across five languages."
* `README.md:311` — "`docs/validation/`  the validation record: **the two test beds'** evidence (not shipped in the package)".
* `README.md:215` links that sentence to `docs/validation/README.md`.

Tree side (directory listing of `docs/validation/`, taken by this lane): `audit-rounds`, `craft-lab`, `mixed-lab`, `provenance`, `swarm-lab` — i.e. **three** lab directories (craft-lab, mixed-lab, swarm-lab) beside the audit round and the provenance folder. The sibling validation-record lane reports the same count in the record's own words (`docs/validation/README.md:3` — "Three test beds were run against this bundle"); **that line is second-hand here — this lane did not read `docs/**`, which another lane owns.**

Why they cannot both hold: the README describes the record it links to and gives it a size of two; the record it links to holds three labs, and the one the README omits (`swarm-lab`) is the lab that tested **the plugin's own behaviour** — the record's own `swarm-lab/acceptance.md:21` states "R1–R10 all `met`", with a live plugin defect found and fixed. A reader of the README concludes the bundle was never exercised against its own prompt composition.

Smallest fix: change "two test beds" to "three test beds" at `README.md:211` and "the two test beds' evidence" to "the three test beds' evidence" at `README.md:311`, and add the third bed (the plugin's own behaviour) to the list at `:211-214`.

### F2 — MATERIAL — `shared.md` §4 still routes every non-Python reader to itself, contradicting §1 and §5 of the same file

* `shared.md:245-247` (§4 "The same piece in another stack") — "The craft is the same in every language; the idiom is not. **When the repository is not Python, these are the pieces to read.** A language that deserves its own file gets one, under `languages/`."
* `shared.md:25-28` (§1) — "The language files that ship with this bundle are `languages/python.md`, `languages/java.md`, `languages/go.md`, `languages/typescript.md` and `languages/rust.md`; **each one carries its own nineteen numbered sections** — that language's reading of the same ground, in its own idioms".
* `shared.md:297-298` (§5) — "The **language** — the idioms of the language you are writing in. **That is the language file under `languages/`**."

Why they cannot both hold: four of the five shipped languages (Java, Go, TypeScript, Rust) now have their own file, so §4's "not Python" test is stale — it is a leftover of the five-file layout. Read literally, a Go lane that opens `shared.md` is told the pieces to read are in §4 (`shared.md:258-262`, a 5-line Go paragraph), while §1 says `languages/go.md` carries the same ground in nineteen sections and §5 says the language file owns the idioms. §4 contains no pointer to the language files it duplicates, and no test watches for that duplication: `test/method.test.mjs:386-388` only asserts that §4 still contains `**TypeScript`, `**Go`, `**Rust`, `**Java`.

Why Material rather than blocking: the pipeline does not route lanes through §4 — `runtime-note.md:178-183`, `developer.md:28` and `tester.md:31` all point a lane at `languages/<language>.md` — so no lane is misrouted today; the cost is a reader-level contradiction inside the file a lane is told to load first, and the drift risk between §4's mini-guides and the four language files that supersede them. It is the same class of stale-layout sentence that the item-6 round fixed elsewhere.

Smallest fix: reword `shared.md:245-247` to "A language that does not have its own file under `languages/` gets its pieces here — TypeScript and JavaScript, Go, Rust, Java and Kotlin, C#, Ruby and Shell" and add a pointer to the language files.

### F3 — NON-BLOCKING — `README.md:141` says the language files carry "the same nineteen sections"; four of the five word a title differently

* `README.md:140-146` — "One file per language: `python.md`, `java.md`, `go.md`, `typescript.md` and `rust.md`. **Each carries the same nineteen sections**, one per topic — the surface and the version floor, typing, data modelling, collections, **iteration and laziness**, errors, resources, files and paths, the shell and the outside world, time and clocks, concurrency, testing, the command line, performance, **style and documentation**, dependencies and environments, logging and diagnostics, security, and the common traps".
* File side: `languages/go.md` §5 is "**Iteration and the loop variable**"; `languages/typescript.md` §2 is "**Typing and the compiler options**"; `languages/java.md` §15 is "**Style, naming and documentation comments**"; `languages/rust.md` §6 is "**Errors and the Result type**". The other fifteen titles are identical across the five files.

The topic sequence and the count (19, numbered 1–19) are true, and the README's own hedge "one per topic" is what actually holds; "the same nineteen sections" reads as identical titles. `languages/go.md:21-23` also states that "there is no exception, no null in the type system, **no lazy sequence**", so the README's shared topic name "iteration and laziness" names a topic Go does not have.

Smallest fix: "Each carries the same nineteen topics, one per section — worded in that language's own terms."

### F4 — NON-BLOCKING — `README.md:134-136` indexes the role files by their trailing sections only, while `README.md:122-128` indexes `shared.md` in full

* `README.md:122-128` is a **section index** for `shared.md`: rows `| 1 |` … `| 5 |`.
* `README.md:134-136` lists the three role files as prose summaries: `developer.md` five items, `tester.md` five items, `reviewer.md` six items — each file's §1 "How to use this file" is dropped without a word (developer.md §1 L8, tester.md §1 L8, reviewer.md §1 L8).

Nothing is wrong with the items listed; the inconsistency is the convention: one row is a full section index, the other three silently start at §2. A reader looking up "where does the Tester file start" finds nothing.

Smallest fix: add a column to the role-file table, or say in `README.md:134` that the rows start at §2.

### F5 — NON-BLOCKING — `languages/rust.md` §0 is the only language file without the "a brief names the piece" example

* `languages/python.md:15-16` — "A brief names the piece: "read §6 of the Python craft before you touch the error handling"."
* `languages/java.md:16-17` — "A brief names the piece: "read §6 of the Java craft before you touch the error handling"."
* `languages/typescript.md:16-17` — "read §6 of the TypeScript craft before you touch the error handling"."
* `languages/go.md:16-17` — "A brief names the piece: "read **section 6** of the Go craft before you touch the error handling"."
* `languages/rust.md:14-16` — "Read the piece that matches what you are changing, before you change it. Everything here is checkable: a rule you cannot check is advice, not guidance." — **no brief example**.

The rule itself still binds (the runtime note states it at `runtime-note.md:184-185`), and `test/method.test.mjs:451-456` asserts the §0 example **only for Python**, so the gap is invisible to the suite. `go.md` additionally writes "section 6" where the other four write "§6" — the reference resolves either way (`go.md` §6 is "Errors").

### F6 — NON-BLOCKING — `test/method-report.md` still carries the old layout above its banner

* `test/method-report.md:6` — "Date of this revision: **the five-file layout**, after the third restructure."
* `test/method-report.md:10-15` — the banner: "**This report records the five-file layout of its own round, and it is kept as that record.** The bundle now ships nine craft files under `skills/swarm-engineering/` and registers ten skills with the host; the contract of record is the one the suites assert in `test/method.test.mjs`."
* `test/method-report.md:25-26` — the body still describes "the five craft files themselves" and "the six registrations".

This is the intended design (`test/method.test.mjs:519-523` reads the head before the first `## ` and requires the banner; the check passes), so it is not a defect. The residual risk is reading order: the line that says "the five-file layout" is `test/method-report.md:6`, **above** the banner at `:10-15`.

---

## R-C4 — the five item-6 fixes

| # | Fix | Verdict | Evidence |
| --- | --- | --- | --- |
| a | `tester.md` points at `reviewer.md` §4 for the review smells, not at `shared.md` | **landed** | `skills/swarm-engineering/tester.md:16-18` — "`shared.md`, beside this file, holds the shared core: the three checks that hold in every language, and the twelve pieces. **The review smells live in `reviewer.md` §4**, beside this file." Target `skills/swarm-engineering/reviewer.md:52` = "## 4. The review smells" ✓. |
| b | `developer.md` does not claim a language file carries "the same twelve pieces" | **landed** | `skills/swarm-engineering/developer.md:138-140` — "A language that deserves its own file gets one, under `languages/`: the same ground, in that language's own idioms, under that file's own numbered sections. **The shared file's twelve pieces** stay the shared rules behind them." The sentence now attributes the twelve pieces to the shared file, not to a language file; the five language files carry nineteen sections (`shared.md:29`, `test/method.test.mjs:441`). |
| c | `README.md` says nine craft files where it means the craft files | **landed** | `README.md:331-333` — "it asserts that **each of the nine** still carries the sections its design names — the three checks and the twelve shared pieces in the shared craft, the nineteen sections in each language file"; `README.md:343` — "and **the nine craft files** after the documented port rewrites". `README.md:20-28` lists nine craft files, `README.md:42-49` names nine `swarm-craft-*` skills, `README.md:58` the craft row, `README.md:104-118` the tree. `test/method.test.mjs:505-508` asserts `/each of the nine\b/` and every skill name; both pass. |
| d | `test/method-report.md` carries a banner instead of a rewritten record | **landed** | `test/method-report.md:10-15` (banner quoted in F6). `test/method.test.mjs:519-523` reads the file's head before the first `## ` and requires "nine craft files" and "ten skills"; the check `inventory: the dated tester report declares what superseded it` passes. |
| e | `runtime-note.md` names all nine craft files and does not send a Go lane to the Python pieces | **landed** | Nine tokens: `runtime-note.md:150-158` (`{{swarm:shared}}` … `{{swarm:rust}}`), each key present in `index.js:77-87` and substituted by `index.js:485-493`. Nine skills: `runtime-note.md:163-171`, repeated at `:223` and `:237`. The rule: `runtime-note.md:178-183` — "A brief names the file and the piece that applies to the lane's role: the developer's craft for an implementation lane, the tester's craft for a verification lane, the reviewer's craft for a review lane, and **the language file for the language in play — Python, Java, Go, TypeScript or Rust**"; `runtime-note.md:223` — "**The language piece a brief names is the one for the language in play.**" No Go→Python misdirection remains. |

---

## R-C3 — reference resolution (every reference in the nine craft files and `runtime-note.md`)

| Reference (file:line) | Text | Target | Result |
| --- | --- | --- | --- |
| `shared.md:30` | "the twelve pieces in §3" | `shared.md:92` "## 3. The pieces that hold in every language" | resolves |
| `shared.md:32` | "read §3 of the tester's craft" | `tester.md:60` "## 3. Make the check discriminate" | resolves |
| `shared.md:202` | "see §2.1" | `shared.md:44` "### 2.1 Make the check falsifiable" | resolves |
| `shared.md:23` | "`languages/<language>.md`" | `skills/swarm-engineering/languages/` (5 files) | resolves |
| `shared.md:27-28` | the five language file names | all five exist | resolves |
| `shared.md:249-287` | §4 stacks: TypeScript and JavaScript, Go, Rust, Java and Kotlin, C#, Ruby, Shell | bold-labelled paragraphs inside §4 | resolves (see F2 for the routing problem) |
| `developer.md:15` | "`shared.md`" | `skills/swarm-engineering/shared.md` | resolves |
| `developer.md:24` | "§3 of the developer's craft" | `developer.md:51` "## 3. Shape the change" | resolves |
| `developer.md:61-89` | `shared.md` §3.2, §3.1, §3.3, §3.7, §3.5, §3.6, §3.4, §3.9, §3.10, §3.8, §3.11, §3.12 | the twelve piece headings `shared.md:98…234` | all twelve resolve (order of mention is narrative, not numeric — not a defect) |
| `developer.md:28`, `tester.md:31` | "The language file under `languages/`" | the five language files | resolves |
| `developer.md:134` | "§6 of the Python craft" | `languages/python.md` §6 "Errors" | resolves |
| `tester.md:18` | "`reviewer.md` §4" | `reviewer.md:52` "## 4. The review smells" | resolves |
| `tester.md:27` | "§3 of the tester's craft" | `tester.md:60` | resolves |
| `tester.md:79` | "Prove it — §5" | `tester.md:99` "## 5. Prove the check can fail" | resolves |
| `reviewer.md:15`, `reviewer.md:56` | "`shared.md`", "`shared.md` §2.1" | `shared.md`, `shared.md:44` | resolve |
| `reviewer.md:10` | "the `swarm-engineering` skill" | `skills/swarm-engineering/swarm-engineering.md` (existence only — not read) | resolves (existence) |
| `reviewer.md:109-117` | "Use these four, and no others" | Blocking / Material / Non-blocking / Out of scope | resolves |
| language files `:10-12` | "the `swarm-engineering` skill", "`../shared.md`" | `skills/swarm-engineering/swarm-engineering.md`, `skills/swarm-engineering/shared.md` | resolve |
| `python.md:16`, `java.md:17`, `typescript.md:16-17`, `go.md:17` | "§6 / section 6 of the X craft" | each file's §6 "Errors" | resolve |
| `go.md:29` | "(section 5)" | `languages/go.md` §5 "Iteration and the loop variable" | resolves |
| `rust.md:89` | "See §11" | `languages/rust.md` §11 "Concurrency" (`test/method.test.mjs:209-210`; suite passes) | resolves |
| `runtime-note.md:150-158` | nine `{{swarm:…}}` tokens | `index.js:77-87` `CRAFT_FILES`, substituted at `index.js:485-493` | all nine resolve |
| `runtime-note.md:163-171`, `:223`, `:237` | nine `swarm-craft-*` names | the nine frontmatter `name:` fields; registered at `index.js:1426-1462` | all nine resolve |
| `runtime-note.md:160` | "registered with the host the way `swarm-engineering.md` is" | `index.js:1427` (same registration loop) | resolves |
| `runtime-note.md:7`, `:248` | `docs/host-adaptation.md` | file exists (existence only — `docs/**` not read) | resolves (existence) |
| `runtime-note.md:37` | "Section 12, Swarm Orchestration" | `prompt-overlay.md` | **not verified — out of scope** |
| `runtime-note.md:86`, `:111`, `:256` | "section 13 of the skill" | `skills/swarm-engineering/swarm-engineering.md` | **not verified — out of scope** |
| `runtime-note.md:204` | "Section 12 of `prompt-overlay.md`" | `prompt-overlay.md` | **not verified — out of scope** |

Host-neutrality (the craft layer's own invariant): a literal search over `skills/swarm-engineering/` for `swarm:requires|swarm:note|\{\{swarm:|Jcode|DeepSeek|DSH|D:\\|C:\\|~/` returns **no matches** — 0 hits across all nine files (including `swarm-engineering.md`). `test/method.test.mjs:458-469` asserts the same invariants per file and the suite passes.

---

## R-C2 — count claims, claim side and computed side

| Claim | Where | Computed | Result |
| --- | --- | --- | --- |
| "the three checks that hold in every language" | `shared.md:39`, `README.md:125`, `runtime-note.md:186`, `developer.md:15`, `tester.md:16`, `reviewer.md:15` | 3 (`shared.md:44,61,75`) | true |
| "the twelve pieces" / "the twelve shared pieces" | `shared.md:30`, `developer.md:16,140`, `tester.md:17`, `README.md:126,332` | 12 (`shared.md:98…234`, 3.1–3.12) | true |
| "its own nineteen numbered sections" (per language file) | `shared.md:29` | 19 numbered (`§1`…`§19`) + a `## 0.` heading in each of the five files = 20 level-2 headings each | true |
| "the nineteen sections in each language file" | `README.md:333` | same as above | true |
| "each of the nine" craft files | `README.md:331`, `README.md:343` | 9 | true |
| "Nine craft files ship" / "ten skills" | `test/method.test.mjs:10-18` | 9 files, 10 registrations (`index.js:1427` = 1 + 9; `test/skill-stamp.test.mjs:141`) | true |
| "one per language (python, java, go, typescript, rust)" | `README.md:58`, `README.md:307`, `shared.md:27-28`, `runtime-note.md:181` | 5 | true |
| "the same contract is implemented across five languages" (validation labs) | `README.md:214` | five language craft files ship and the mixed lab implements the contract in five languages; **note**: the sibling validation-record lane reports that the Go implementation was never compiled or executed on this host (no Go toolchain), so the claim is about the contract's scope, not about five executed implementations | true as written |
| "four roles" | no count claim of that shape exists in any in-scope file | the four agent roles (Coordinator, Developer, Tester, Reviewer) map to **three** role craft files plus the shared core (`runtime-note.md:163-166`, `README.md:58`); no in-scope document conflates the two | no false claim |
| "two test beds" | `README.md:211`, `README.md:311` | **three** labs in `docs/validation/` | **false — F1** |

---

## Clean / verified

* Every craft file carries a frontmatter `name:` that equals the skill name the note and the suites use (`swarm-craft-shared`, `-developer`, `-tester`, `-reviewer`, `-python`, `-java`, `-go`, `-typescript`, `-rust`), and `index.js:200-204`'s fallback (`swarm-craft-<base>`) yields the same strings if a frontmatter were ever dropped.
* `index.js:1427` registers `[SKILL_FILE, ...CRAFT_FILES]` in insertion order — `swarm-engineering`, then shared, developer, tester, reviewer, python, java, go, typescript, rust — matching `test/skill-stamp.test.mjs:142-144` exactly.
* The craft layer carries no host marker, no host name and no machine path (0 hits, see above), and `test/method.test.mjs:458-469` enforces it.
* `shared.md:289-300` §5 names exactly five things the directory does not cover — **process** (`swarm-engineering` skill), **host** (the host note), **repository**, **language** (`languages/`), **role** (the file named after the role) — and each pointer resolves.
* `README.md:124-128`'s `shared.md` section index (1–5) matches the file's five sections and their content one for one, including the three checks and the twelve pieces.
* `runtime-note.md:178-189` and `:223`, `:237` state the craft inventory once, in the same shape, in all three scopes (note, coordinator, worker).
* No live file carries a stale craft count: the suite's stale-inventory scan (`test/method.test.mjs:471-502`) passes for `README.md`, `runtime-note.md`, the suite itself and all nine craft files.

## Not covered / out of scope

* `docs/**` — content not read (another lane owns it). The only evidence used from that tree is a **directory listing** of `docs/validation/` and the existence of `docs/host-adaptation.md`. The line `docs/validation/README.md:3` quoted in F1 comes from the sibling validation-record lane, not from this lane.
* `prompt-overlay.md` and `skills/swarm-engineering/swarm-engineering.md` — not read; the four references to their sections (`runtime-note.md:37,86,111,204,256`) are therefore **not demonstrated**, neither resolved nor broken.
* `test/gating.test.mjs`, `client.js`, `package.json` (the "files" list behind "not shipped in the package", `README.md:311`) — out of scope.
* The external drift checker `.agents/tools/check-policy-sync.ps1` (`README.md:342-348`, "the nine craft files after the documented port rewrites") — outside the repository; not run.
* The other four audits (tasks 9, 10, 12, 13) and the plugin's runtime behaviour — not audited here.
* I did not read the nine craft files' *bodies* line by line in this round beyond the passages cited; the structural claims (headings, bullets, host-neutrality) are backed by the enumeration and by `node test/method.test.mjs`, not by a prose read of every paragraph.

## Threshold that ended the investigation

**Stop condition — every requirement carries a verdict with citations** (R-C1 met, R-C2 met with F1 flagged, R-C3 met in scope, R-C4 met). The 35-tool-call evidence budget was not exhausted; the investigation ended at the *criteria checked* condition, not at the budget.

---

*Report written by lane `audit-craft-layer`. Files written by this lane: this report only.*
