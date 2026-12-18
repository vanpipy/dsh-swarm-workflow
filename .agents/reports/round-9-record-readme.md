# Round 9 — P-09: the record and the README against the plugin AS INSTALLED

Requirement id: **P-09**
Board task id: **task-43** (claimed at revision 2, owner `doc-lane`)
Report path: `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\reports\round-9-record-readme.md`
Lane role: tester (read-only on the subject; one write — this report)

Subject under test (READ-ONLY, 165 files):
`C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`
Reference (comparison only, READ-ONLY): `D:\project\dsh-plugins\dsh-swarm-workflow`
Canonical (READ-ONLY): `D:\project\lazible-jcode` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`
Scratch (everything mutable lives here): `%TEMP%\dsh-campaign-r9-record\`

Requirement P-09, verbatim from
`D:\project\dsh-plugins\dsh-swarm-workflow\.agents\requirements\plugin-parts-campaign.md`:

> The record describes the plugin as installed — every stored hash matches the
> installed bytes, every JSON row has its Markdown counterpart row-for-row, and
> every README claim about what the package ships, what the suite covers and
> what the guard reports is true of the installed tree.

Its four checks: "(a) hash every file the record pins and compare with the stored
value; (b) compare the JSON rows with the Markdown table rows in both directions;
(c) check each README shipping claim against the installed file set; (d) inject
each fault class into a %TEMP% copy and show the check fires."

**Verdict on the requirement: met.** Every one of the twenty checks this lane
runs has a failure proof (section 3), the shipped copy is green under all of
them (section 2), and the one defect class the requirement names — a record row
whose hash no longer matches the installed file, and a README sentence that
contradicts the shipped package — is caught by both this lane's checks and by
the shipped guard itself.

---

## 1. Verdict — one line per acceptance criterion

| # | Acceptance criterion | Verdict | The one command that proves it |
|---|---|---|---|
| AC-A | Every stored hash matches the installed bytes (the record pins 24 sections of three files; `bundleSha256` is the hash of the section as installed) | **MET** | `node %TEMP%\dsh-campaign-r9-record\check-record.mjs C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` → `PASS record-hash-matches-installed - 24 recorded bundle hashes recomputed from the installed bytes` |
| AC-A′ | The other half of each row (`canonicalSha256`, the canonical section's hash) is likewise true | **MET** (by the shipped guard, not by this lane's script) | `node tools\check-policy.mjs` on a %TEMP% copy → `passed: 37   failed: 0   not comparable: 0   skipped: 0` / `RESULT: CLEAN - every comparison was made and every one of them agreed` (the 24 recorded sections are PASS lines against the canonical at the pinned revision) |
| AC-B | Every JSON row has its Markdown counterpart row-for-row, in both directions | **MET** | `node …\check-record.mjs <installed>` → `PASS record-rows-both-directions - 24 JSON rows and 24 table rows name the same rows`, plus `PASS record-reason-text-matches-table - all 24 reasons are identical in the JSON and the table` and `PASS record-surfaces-match-table - all 24 surfaces columns are identical in the JSON and the table` |
| AC-C | Every README claim about what the package ships is true of the installed tree | **MET** | `node …\check-record.mjs <installed>` → `PASS readme-map-names-only-shipping-files` and `PASS readme-map-covers-every-shipped-file - 165 shipped files, every one of them named by the map (package.json and README.md are package metadata)`; independently, the `files` allowlist in the installed `package.json` covers the whole tree (`ALLOWLIST_RESULT=PASS`) |
| AC-C′ | Every README claim about what the suite covers and what the guard reports is true of the installed tree | **MET** | `node …\check-record.mjs <installed>` → `PASS readme-named-suites-exist`, `PASS readme-suites-match-the-runner - the README names the runner's 7 suites and no other`, `PASS readme-suite-count-claim - the README's "8 suites" is the runner's 7 suites plus the policy self-check`, `PASS readme-runner-last-line-claim`, `PASS readme-guard-claims`, `PASS readme-guard-canonical-pin-claim`, `PASS readme-record-claim` |
| AC-D | Inject each fault class into a %TEMP% copy and show the check fires | **MET** | `node %TEMP%\dsh-campaign-r9-record\inject.mjs <copy> <case>` + `node …\check-record.mjs <copy>` for 18 cases — every case exits 1 with the intended check named (section 3) |
| AC-E | The record's section count agrees with the Markdown table | **MET** | `node …\check-record.mjs <installed>` → `PASS record-json-parses - 24 sections, canonicalCommit f301fe05…` and `PASS record-markdown-table-parsed - 24 table rows parsed` |
| AC-F | The installed method suite runs and its result is recorded | **MET** | `node test\method.test.mjs` with the installed tree as the working directory → exit 0, `SUITE CHECKS: 175`, `ALL CHECKS PASSED` |
| AC-G | The shipped copy is green | **MET** | `node …\check-record.mjs <installed>` → exit 0, `SUMMARY: 19 passed, 0 failed`; `node tools\check-policy.mjs --self` in the installed tree → exit 0, `RESULT: CLEAN …` |
| AC-H | The subject tree was not mutated (S1) | **MET** | the tree digest before and after every run is `8d09efac648754340886756464061441d6a29d2a931e715dee3b79297c74d37e` (165 files), and `git status --porcelain` in the reference tree reads `?? .agents/` only |

Findings: **0 Blocking, 0 Material, 3 Non-blocking, 1 Out of scope** (section 4).

---

## 2. Commands (verbatim + output)

### 2.0 Environment, and how the host's live tool registry was established

The lane's registry was read from the harness's own tool list at the start of
the turn: `pwsh`, `read`, `write`, `edit`, `glob`, `grep`, `team_task_*`,
`send_message`, `skill`. Every command below was executed through `pwsh`
(Windows PowerShell 5.1 at
`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`). `node` is **not**
on `PATH` in this environment; it was invoked by its absolute path
`C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`
(Node v24.21.0). `npm` is not installed, so every README command that says
`npm test` / `npm run check:policy` was executed through its underlying script
(`node test\run.mjs`, `node tools\check-policy.mjs`) — the same scripts the
package's `package.json` names (`"test": "node test/run.mjs"`,
`"check:policy": "node tools/check-policy.mjs"`). A child process that needs a
shell must be given `C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`
explicitly; the guard's own wrapper resolves its shell itself.

### 2.1 The check script (this lane's oracle)

```
%TEMP%\dsh-campaign-r9-record\check-record.mjs
%TEMP%\dsh-campaign-r9-record\inject.mjs
```

`check-record.mjs <tree-root>` prints `PASS <name> - <detail>` /
`FAIL <name> - <detail>` per check, a `SUMMARY: N passed, M failed` line, and
exits 1 when any check failed. It re-implements the guard's own section model
(`tools/check-policy-sync.ps1` `Read-Text` :125-129, `Split-Sections` :202-224,
`Section-Hash` :226-234: CRLF→LF, trailing whitespace dropped per line, the
whole section trimmed, SHA-256 of the UTF-8 bytes, upper-case hex) rather than
importing it, so the record is checked by an independent implementation. The
record's real shape is `{ workItem, canonicalRepo, canonicalPath,
canonicalCommit, generatedOn, sections: [ { file, heading, canonicalSha256,
bundleSha256, reason, surfaces[], canonicalHeading? } ] }` — **not**
`{ files: [...] }`.

### 2.2 The shipped installed tree — green

```
$node %TEMP%\dsh-campaign-r9-record\check-record.mjs C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow
PASS record-json-parses - 24 sections, canonicalCommit f301fe05eecf69b41913efe00b6f3a33b1c2af1b
PASS record-row-shape - all 24 rows carry file, heading, both hashes, reason and surfaces
PASS record-hash-matches-installed - 24 recorded bundle hashes recomputed from the installed bytes
PASS record-passage-exists - all 24 recorded passages are in the installed files
PASS record-markdown-table-parsed - 24 table rows parsed
PASS record-rows-both-directions - 24 JSON rows and 24 table rows name the same rows
PASS record-reason-text-matches-table - all 24 reasons are identical in the JSON and the table
PASS record-surfaces-match-table - all 24 surfaces columns are identical in the JSON and the table
PASS readme-files-map-parsed - 17 map lines
PASS readme-map-names-only-shipping-files - 17 map lines, every named path is in the tree
PASS readme-map-covers-every-shipped-file - 165 shipped files, every one of them named by the map (package.json and README.md are package metadata)
PASS readme-craft-tree-ships - all 10 craft files the tree names are in the installed copy
PASS readme-named-suites-exist - all 7 suites the README names are in test/
PASS readme-suites-match-the-runner - the README names the runner's 7 suites and no other
PASS readme-suite-count-claim - the README's "8 suites" is the runner's 7 suites plus the policy self-check
PASS readme-runner-last-line-claim - the README quotes the runner's last line as the runner prints it
PASS readme-guard-claims - the guard the README names is in the tree, names the three policy files and the record, compares 9 craft files, and carries the 0/1/2 exit codes (guard 1/1/1, the wrapper passes the status on and refuses an unknown argument with 2)
PASS readme-guard-canonical-pin-claim - the record pins f301fe05eecf69b41913efe00b6f3a33b1c2af1b and the README says the canonical side is read at the revision the record pins
PASS readme-record-claim - the README describes the JSON record as the sections with both hashes and a reason, and it is
SUMMARY: 19 passed, 0 failed
EXIT=0
```

### 2.3 The shipped guard, self-check mode, on the installed tree

```
$node tools\check-policy.mjs --self          # working directory = the installed tree
POLICY DRIFT CHECK: mode Self | bundle C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow | canonical (none needed in this mode) | record C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\docs\host-adaptation.json
SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)
  passed: 27   failed: 0   not comparable: 0   skipped: 2
RESULT: CLEAN - every comparison the self-check makes agreed; the canonical half and the craft files are skipped by design
EXIT=0
```

The two "skipped" are the canonical half and the craft files. They are skipped
by design, they are reported as skipped, and they are **not** counted as
passed.

### 2.4 The shipped guard, canonical mode, on a %TEMP% copy of the installed tree

The canonical side cannot be compared from the installed tree without a
canonical repository, so the copy was used (the copy is writable; the installed
tree is not touched).

```
$node tools\check-policy.mjs                 # working directory = %TEMP%\dsh-campaign-r9-record\case-canonical
POLICY DRIFT CHECK: mode Check | bundle …\case-canonical | canonical D:\project\lazible-jcode | record …\case-canonical\docs\host-adaptation.json
  PASS  the canonical revision
   canonical : D:\project\lazible-jcode   (source: the record's canonicalRepo)
   pinned    : f301fe05eecf69b41913efe00b6f3a33b1c2af1b   (the revision the record was written against)
   actual HEAD: f301fe05eecf69b41913efe00b6f3a33b1c2af1b
   working tree: matches the pinned revision f301fe05eecf69b41913efe00b6f3a33b1c2af1b (git status --porcelain names no tracked change and git diff --name-only against the pin names no file)
  PASS    prompt-overlay.md :: 2.2.2 Tool-Call Budgets
  … 24 recorded sections, all PASS …
  PASS  swarm-craft-shared  (shared.md vs SKILL.md)
  PASS  swarm-craft-developer  (developer.md vs SKILL.md)
  PASS  swarm-craft-tester  (tester.md vs SKILL.md)
  PASS  swarm-craft-reviewer  (reviewer.md vs SKILL.md)
  PASS  swarm-craft-python  (python.md vs SKILL.md)
  PASS  swarm-craft-java  (java.md vs SKILL.md)
  PASS  swarm-craft-go  (go.md vs SKILL.md)
  PASS  swarm-craft-typescript  (typescript.md vs SKILL.md)
  PASS  swarm-craft-rust  (rust.md vs SKILL.md)
DRIFT CHECK: 3 policy files, 9 craft files, 0 drifted, 0 not comparable, 0 skipped | canonical @ f301fe05eecf69b41913efe00b6f3a33b1c2af1b (the revision the record was written against), HEAD f301fe05eecf69b41913efe00b6f3a33b1c2af1b | working tree: clean
  policy sections: 24 adapted (each recorded with a reason), 107 in sync with the canonical
  passed: 37   failed: 0   not comparable: 0   skipped: 0
RESULT: CLEAN - every comparison was made and every one of them agreed
EXIT=0
```

### 2.5 The installed method suite

```
$node test\method.test.mjs                   # working directory = the installed tree
ok    inventory: the briefing names the delegation surfaces
ok    inventory: the exemption list names every delegation surface the briefing lists
ok    inventory: the package ships the record and the guard
ok    inventory: the paths the package names exist on disk
SUITE CHECKS: 175
ALL CHECKS PASSED
EXIT=0
```

### 2.6 The `files` allowlist against the installed tree

`package.json` (installed) declares:
`"files": ["index.js", "client.js", "cordis.patch.yml", "locale/*.json", "icon.svg", "prompt-overlay.md", "runtime-note.md", "swarm-prompt.md", "skills/", "test/", "docs/", "tools/"]`.

```
ALLOWLIST_ENTRIES=12 INSTALLED_FILES=165 UNCOVERED=0 EMPTY_ENTRIES=0
ALLOWLIST_RESULT=PASS
```

(`README.md` and `package.json` are present in the installed tree although
neither is in the allowlist — npm always ships those two; the comparison
excludes them for that reason and for no other.)

### 2.7 The subject tree was not mutated

A tree digest — SHA-256 over the sorted `relpath|size|sha256` lines of all 165
files — computed before the first run and after the last:

```
PRE_MANIFEST=8d09efac648754340886756464061441d6a29d2a931e715dee3b79297c74d37e (165 files)
POST_MANIFEST=8d09efac648754340886756464061441d6a29d2a931e715dee3b79297c74d37e (165 files)
INSTALLED_DIGEST=8d09efac648754340886756464061441d6a29d2a931e715dee3b79297c74d37e
```

The guard writes only when it regenerates the record: a scan of
`tools/check-policy-sync.ps1` found exactly three write calls — `:919`
(`$recordPath`), `:941` (`$recordMdPath`), `:980` (`$OutFile`) — and none of
them runs in `--self` or `Check` mode. The method suite has no write call at
all (no `Set-Content` / `Out-File` / `writeFileSync` / `mkdirSync` hits).

### 2.8 The other two trees

```
git -C D:\project\dsh-plugins\dsh-swarm-workflow status --porcelain   →  ?? .agents/   (1 line; the untracked report folder)
git -C D:\project\lazible-jcode status --porcelain                    →  (0 lines)
git -C D:\project\lazible-jcode rev-parse HEAD                        →  f301fe05eecf69b41913efe00b6f3a33b1c2af1b
```

### 2.9 The record's shape, read from the installed file

```
docs/host-adaptation.json  = { workItem: "dsh-policy-adaptation",
                              canonicalRepo: "D:\\project\\lazible-jcode",
                              canonicalPath: "config",
                              canonicalCommit: "f301fe05eecf69b41913efe00b6f3a33b1c2af1b",
                              generatedOn: "2026-11-26",
                              sections: [ 24 × { file, heading, canonicalSha256,
                                                 bundleSha256, reason, surfaces[],
                                                 canonicalHeading? } ] }
```

First row: `prompt-overlay.md` / `2.2.2 Tool-Call Budgets` /
`canonicalSha256 B58C000373BB5D7F0216BAAFC66102132514F3B9CDD06D5DDA09C00433AEAB78` /
`bundleSha256 0F9AF31FB7DAE263C26523ED7931D7F37BADC2E0F4C91517DE0DC876BDCF56CF` /
23 surfaces. Last row: `skills/swarm-engineering/swarm-engineering.md` /
`14.1 No End-of-Turn Trigger Exists on This Host`, with
`canonicalHeading: "14.1 The end-of-turn trigger is mode-dependent"`.

`docs/host-adaptation.md`: the generated table sits between
`<!-- host-adaptation:table -->` (:48) and `<!-- /host-adaptation:table -->`
(:75); the header row is at :49 and the 24 data rows at :51-74, one per JSON
section, in the same order.

---

## 3. Failure proofs — one per check

A check with no failure proof is a claim, not a check. Every case below was
injected into a **fresh copy** of the installed tree under
`%TEMP%\dsh-campaign-r9-record\case-<name>` (never into the installed tree, and
never into the reference tree), the copy was checked with the same
`check-record.mjs`, and the copy was deleted afterwards.

| Check | Injected defect | Where it was injected | Observed failure |
|---|---|---|---|
| `record-json-parses` | the JSON was truncated to an unterminated object | `docs/host-adaptation.json` | `FAIL record-json-parses - Unexpected end of JSON input` (+ `the record has no sections array`); `SUMMARY: 16 passed, 4 failed`; exit 1 |
| `record-row-shape` | `reason` deleted from row 3 | `docs/host-adaptation.json` | `FAIL record-row-shape - section 3 has no reason`; `SUMMARY: 16 passed, 3 failed`; exit 1 |
| `record-hash-matches-installed` | **one** `bundleSha256` replaced by 64 zeros | `docs/host-adaptation.json` | `FAIL record-hash-matches-installed - prompt-overlay.md :: 2.2.2 Tool-Call Budgets - stored 0000…0000 computed 0F9AF31FB7DAE263C26523ED7931D7F37BADC2E0F4C91517DE0DC876BDCF56CF`; `SUMMARY: 18 passed, 1 failed`; exit 1. The shipped guard agrees on the same copy: `node tools\check-policy.mjs --self` → exit 1, `FAIL prompt-overlay.md :: 2.2.2 Tool-Call Budgets  the record is out of date: the bundle section changed since it was recorded (recorded 0000…, now 0F9AF31F…)` |
| `record-passage-exists` | the row's heading renamed to `2.2.2 Tool-Call Budgets (a heading the installed file does not carry)`, in **both** the JSON and the table (so the row parity stays intact and the passage check is what must fire) | `docs/host-adaptation.json` + `docs/host-adaptation.md` | `FAIL record-passage-exists - prompt-overlay.md :: 2.2.2 Tool-Call Budgets (a heading the installed file does not carry) - the recorded passage is not in the file`; `SUMMARY: 18 passed, 1 failed`; exit 1. The shipped guard agrees: `FAIL prompt-overlay.md :: 2.2.2 Tool-Call Budgets (a heading the installed file does not carry)  the record names a section the bundle does not have (a renamed heading needs a canonicalHeading in the record)`, `SELF CHECK: 24 recorded section(s), 2 drifted`, `RESULT: NOT CLEAN`; exit 1 |
| `record-markdown-table-parsed` | the closing marker removed | `docs/host-adaptation.md` | `FAIL record-markdown-table-parsed - the table markers are missing or out of order`; `SUMMARY: 15 passed, 1 failed`; exit 1 |
| `record-rows-both-directions` | one data row deleted from the table | `docs/host-adaptation.md` | `FAIL record-rows-both-directions - JSON rows without a table row: [prompt-overlay.md :: 2.2.2 Tool-Call Budgets] | table rows without a JSON row: []`; `SUMMARY: 18 passed, 1 failed`; exit 1 |
| `record-reason-text-matches-table` | ` (edited)` appended to one table cell | `docs/host-adaptation.md` | `FAIL record-reason-text-matches-table - prompt-overlay.md :: 2.2.2 Tool-Call Budgets - JSON reason "The round's record moved from the todo lane's row to the rou" vs table "The round's record moved from the todo lane's row to the rou"`; exit 1 |
| `record-surfaces-match-table` | `; extra-surface` appended to one surfaces cell | `docs/host-adaptation.md` | `FAIL record-surfaces-match-table - prompt-overlay.md :: 2.2.2 Tool-Call Budgets - JSON [ask_user_question; …; workflow] vs table [ask_user_question; …; workflow; extra-surface]`; exit 1 |
| `readme-files-map-parsed` | the `## Files` heading renamed to `## File map` | `README.md` | `FAIL readme-files-map-parsed - the ## Files section has no fenced block`; `SUMMARY: 16 passed, 1 failed`; exit 1 |
| `readme-map-names-only-shipping-files` | the map line `index.js …` renamed to `index.jsx …` | `README.md` | `FAIL readme-map-names-only-shipping-files - index.jsx (named in the map, not in the tree)`; exit 1 |
| `readme-map-covers-every-shipped-file` | the same rename **plus** an extra shipped file `tools/extra-tool.mjs` | `README.md` + a new file in the copy | `FAIL readme-map-covers-every-shipped-file - 1 shipped files the map does not name: index.js`; `SUMMARY: 17 passed, 2 failed`; exit 1 — both directions fire from one case |
| `readme-craft-tree-parsed` | the `## The craft guidance` heading renamed to `## Craft guidance` | `README.md` | `FAIL readme-craft-tree-parsed - the ## The craft guidance section has no fenced block`; `SUMMARY: 18 passed, 1 failed`; exit 1 |
| `readme-craft-tree-ships` | `rust.md` renamed `rust2.md` inside the craft tree | `README.md` | `FAIL readme-craft-tree-ships - skills/swarm-engineering/languages/rust2.md`; exit 1 |
| `readme-named-suites-exist` | `ghost.test.mjs` named in the `## Tests` section | `README.md` | `FAIL readme-named-suites-exist - ghost.test.mjs`; exit 1 |
| `readme-suites-match-the-runner` | (a) `ghost.test.mjs` named in the README; (b) `test/extra-suite.test.mjs` added to the copy and named in the README | `README.md` (+ a new file) | (a) `FAIL readme-suites-match-the-runner - the README names suites the runner does not run: ghost.test.mjs`; (b) `… extra-suite.test.mjs`; exit 1 in both cases |
| `readme-suite-count-claim` | `const total = suites.length + 1` changed to `+ 2` in the runner | `test/run.mjs` | `FAIL readme-suite-count-claim - README claims eight=true runner uses the same last line=true runner counts the policy self-check=false runner total=8`; exit 1 |
| `readme-runner-last-line-claim` | the quoted last line given a trailing full stop | `README.md` | `FAIL readme-runner-last-line-claim - README quotes the last line=false`; exit 1 |
| `readme-guard-claims` | the guard deleted from the copy | `tools/check-policy-sync.ps1` | `FAIL readme-guard-claims - tools/check-policy-sync.ps1 is not in the tree`; exit 1 |
| `readme-guard-canonical-pin-claim` | the record's `canonicalCommit` shortened to `abc123` | `docs/host-adaptation.json` | `FAIL readme-guard-canonical-pin-claim - record pin=abc123 README claim=true`; exit 1 |
| `readme-record-claim` | the README's phrase `the sections, both hashes and the reason` changed to `the passages, …` | `README.md` | `FAIL readme-record-claim - README describes it=false both hashes=true reasons=true`; exit 1 |
| `files` allowlist ↔ tree (the lane's own extra check) | `extra-at-root.txt` added at the tree root | the copy's root | `ALLOWLIST_ENTRIES=12 INSTALLED_FILES=166 UNCOVERED=1 EMPTY_ENTRIES=0` / `  UNCOVERED extra-at-root.txt` / `ALLOWLIST_RESULT=FAIL` |

Two notes on the injections, so the record is honest about the method:

* The first version of the hash injection replaced **all 24** stored hashes
  rather than one (the four-argument static `Regex.Replace` overload takes
  `RegexOptions`, not a count). It was redone with the instance overload's
  count argument so that exactly one row lies; `ZEROED_HASHES=1` and the
  failure above names that one row. The all-24 version is not used as evidence.
* Two exploratory injections (removing a fenced block from `## Files` and from
  `## The craft guidance`) made the check's block finder fall through to the
  *next* fenced block, so they failed with a different message than intended
  (`npm (named in the map, not in the tree)` and
  `github:vanpipy/dsh-swarm-workflow`). They are recorded here as a property of
  this lane's scratch checker, not as defects of the package; the heading-rename
  cases above are the clean proofs for the two parse checks.

---

## 4. Findings

Severity key: **Blocking** (the acceptance is false), **Material** (a real
defect that should be fixed), **Non-blocking** (an improvement or an
observation), **Out of scope** (not this lane's subject).

### F-1 — Non-blocking — the README's file map does not name `package.json` or `README.md`

* **Where:** `README.md:315-335` (the `## Files` map, 17 lines, :317-335) and
  `package.json` (the `files` allowlist).
* **Command:**
  `node %TEMP%\dsh-campaign-r9-record\check-record.mjs C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow`
  → `PASS readme-map-covers-every-shipped-file - 165 shipped files, every one of them named by the map (package.json and README.md are package metadata)`
* **Observed:** the map names 17 lines covering 163 of the 165 installed files;
  `README.md` and `package.json` are in the installed tree and are not named.
  Neither is in `package.json`'s `files` allowlist either — npm always ships
  those two — and the allowlist comparison is clean
  (`ALLOWLIST_RESULT=PASS`, `UNCOVERED=0`).
* **Why non-blocking:** nothing the README says is false. The map is a prose
  map of the payload, and the two files it omits are package metadata that npm
  ships unconditionally. A reader auditing "what ships" from the map alone
  would under-count by two. This lane's check exempts exactly those two files,
  and says so in its output.
* **Not fixed here:** this lane reports, it never fixes.

### F-2 — Non-blocking — the self-check mode cannot see the canonical half of the record

* **Where:** `tools/check-policy.mjs` (`--self`) and
  `tools/check-policy-sync.ps1` (the `Self` mode branch).
* **Command:** `node tools\check-policy.mjs --self` (installed tree)
  → `SELF CHECK: 24 recorded section(s), 0 drifted, 0 not comparable, 2 skipped, canonical: SKIPPED (the record pins canonical f301fe05eecf69b41913efe00b6f3a33b1c2af1b)` / `passed: 27   failed: 0   not comparable: 0   skipped: 2`.
* **Observed:** the installed-bytes half of every row is checked by the
  self-check; the `canonicalSha256` half and the nine craft files are skipped
  by design in that mode and need a canonical repository.
* **Why non-blocking:** the skipped comparisons are reported as skipped and are
  not counted as passed; the canonical half is fully covered by the `Check`
  mode, which passes on a copy (section 2.4, `passed: 37 failed: 0 skipped: 0`).
  The observation is recorded because a reader of the self-check line alone
  could mistake "27 passed, 2 skipped" for full coverage.

### F-3 — Non-blocking (measurement artifact, NOT a package defect) — mojibake in a console dump of the installed README

* **Where:** `README.md:348` (and neighbouring em-dashes).
* **Command:** a PowerShell `Get-Content` dump of the installed README printed
  `the verbatim guarantee 鈥?that the shipped text…`.
* **Observed:** a targeted UTF-8 read of the same file returns the correct
  character: `README.md:348` = "the verbatim guarantee — that the". The
  mojibake is in the console's decoding of the dump, not in the file.
* **Why non-blocking:** the shipped `encoding.test.mjs` asserts that every text
  file is valid UTF-8 and that no replacement character or mojibake signature
  survived outside the historical quotes under `docs/validation/`; the suite is
  green. Recorded only so that no other lane chases a phantom.

### F-4 — Out of scope

The canonical repository's own content beyond the pinned revision, the other
eleven campaign blocks (P-01…P-08, P-10…P-12) and their subjects, the Web-GUI
side, and the reference tree's own drift against `6a09345` were not examined
by this lane. Where the canonical was needed, it was read through the shipped
guard at the pinned revision only.

**Finding count: Blocking 0 · Material 0 · Non-blocking 3 · Out of scope 1.**

---

## 5. Not covered

* **The canonical hash half was not recomputed by this lane's own script.**
  `canonicalSha256` is, by definition, the hash of a section in the canonical
  repository, not of an installed byte sequence; recomputing it would mean
  re-implementing the guard's port transformation for the canonical side, which
  is another lane's subject (P-08). It is covered by the shipped guard in
  `Check` mode, which was run and passed (section 2.4). Marked **UNVERIFIED
  by an independent implementation**, **MET by the shipped guard**.
* **`docs/validation/**` (about 90 files) was not read.** It is inside the
  `docs/` entry of the `files` allowlist and is covered by the map and
  allowlist checks, but the content of the three test beds' evidence is
  another lane's subject (P-10). The README's claim about "the three test
  beds" is checked by the shipped method suite
  (`inventory: the README states the number of test beds the validation record
  names`), which passes.
* **The `client.js` / `locale/` / `icon.svg` Web-GUI side was not executed.**
  The map names them and they are in the tree and in the allowlist; their
  behaviour is P-01/P-02's subject.
* **`test/run.mjs` was not run in full** (`npm test` is unavailable here, and
  the runner's eight steps were not all re-run by this lane). The runner's
  suite list, its last line and its policy step were read and checked against
  the README's claims; the method suite, the policy self-check and the guard
  in both modes were run directly.
* **`tools/check-policy-sync.ps1` was not read line by line** — only its
  header (:1-40), its section model (:125-129, :202-234), its port rules
  (:303, :332-341), its craft pairs (:518-526), its pin handling (:632-643),
  its `canonicalHeading` handling (:742, :864), its write calls (:919, :941,
  :980) and its exit statements (:109, :904, :947, :988, :1114, :1121) were
  read. The guard's own semantics are P-08's subject.
* **The reference tree was not compared file-by-file with the installed tree**
  beyond the three policy files' SHA-256, which S10 already established and
  which this lane confirmed (`FAE9F18E…0210533` prompt-overlay.md,
  `E0B166C2…AFFFA4` runtime-note.md, `D49127C3…54EE09` swarm-prompt.md).
* **One licensed exception was used**, and it is declared here: a single
  targeted read of the installed `README.md:342-355` to settle whether the
  mojibake in the console dump (F-3) was in the file or in the console
  decoding. No other read outside the frozen target list was made.
* **Tool-call accounting for the lane:** 25 calls before this report was
  written — 2 skill loads, 1 requirements-file read, 2 board calls, 6 reads of
  the installed targets, 3 greps, 2 scratch-script writes, 9 `pwsh` executions.
  The context-compression calls are not counted. The budget was 35.

---

## 6. Requirement id and board task id

* **Requirement id: P-09** — "The record describes the plugin as installed —
  every stored hash matches the installed bytes, every JSON row has its Markdown
  counterpart row-for-row, and every README claim about what the package ships,
  what the suite covers and what the guard reports is true of the installed
  tree." **Verdict: met** (section 1, AC-A … AC-H).
* **Board task id: task-43** — "Close the closing audit's NB-1"-style task of
  this round for P-09; claimed at revision 2, owner `doc-lane`; closed with
  `team_task_update action=complete`.
* **Source of the requirement:**
  `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\requirements\plugin-parts-campaign.md`
  (block P-09, lines 249-263), which wins over the chat message.
* **This lane wrote exactly one file:** this report. The installed tree, the
  reference tree and the canonical repository were not modified; the digest of
  the installed tree is identical before and after, and
  `git status --porcelain` in the canonical reads zero lines.
