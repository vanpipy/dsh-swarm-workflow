# Campaign findings and their dispositions

Date: 2026-11-26. Work item: the verification campaign for the fix round of
`dsh-swarm-workflow` (goal `goal-3638c570-f31d-41d6-a5b8-f3e3681671d4`).

Every finding the four test rounds and the independent audit produced, and what
the Lead decided to do with it. A disposition is one of:

- **fixed** — a change lands in the bundle and the finding's own check now
  fails on the defect and passes on the clean bundle.
- **accepted with reason** — the finding stands, the bundle keeps its
  behaviour, and the reason is written here.
- **rejected with reason** — the finding does not hold; the evidence is
  written here.

The requirement set lives in `.agents/requirements/verification-campaign.md`
(V-01..V-07). The evidence lives in `.agents/reports/round-1-determinism.md`,
`round-2-environment.md`, `round-3-fault-injection.md`,
`round-4-guard-failures.md`, `audit-fix-round.md`, `adjust-guard.md`,
`adjust-suite.md` and `adjust-craft.md`.

## R1 — determinism (`round-1-determinism.md`)

| Finding | Disposition | Where |
| --- | --- | --- |
| N-1 the suite's stdout is not byte-reproducible: the host arm printed a random temp directory that no longer existed at the end of the run | **fixed** | task-29: `test/lib/host-cordis.mjs` returns a stable `moduleId`; `test/gating.test.mjs` prints it. Two consecutive runs are byte-identical (SHA-256 `659EA26D…4104`, 88,142 B, diff 0) |
| N-2 the suite reports no total check count, so a reader cannot compare two runs | **fixed** | task-29: each suite prints `SUITE CHECKS: <n>`; `test/run.mjs` sums them and prints `ALL SUITES PASSED (8 suites, N checks)` (the count after task-31 landed is 657) |
| N-3 the guard's output is byte-identical across runs | no action — the finding is positive | — |

## R2 — environment independence (`round-2-environment.md`)

| Finding | Disposition | Where |
| --- | --- | --- |
| F-R2-01 **Material** an absent canonical was counted under `not comparable` while the requirement names `skipped` | **fixed** | task-28: a new outcome kind `BLOCK` (tools/check-policy-sync.ps1:156) is counted under `skipped` and separately as blocking, never under `passed`; a missing canonical exits non-zero with `RESULT: NOT CLEAN` |
| F-R2-02 no aggregate check count | **fixed** | task-29, as N-2 |
| F-R2-03 the host arm finds the host by the absolute path `D:\software\dsh` | **accepted with reason** | that is where the host is installed on this machine, and the arm is what tells the reader the host was exercised: it names the source path, and when it finds nothing it prints `HOST RUNTIME ARM SKIPPED - NOT VERIFIED` instead of a pass. `DSH_APP_ASAR`, `DSH_INSTALL_ROOT` and `DSH_CORDIS_MODULE` override the search |
| F-R2-04 the canonical half needs git on PATH | **accepted with reason** | the guard says so in the message it prints when git is missing or the path is not a repository (`GAP … (is git on PATH? is it a git repository?)`), so the reader is never left guessing |

## R3 — fault injection (`round-3-fault-injection.md`)

Ten of the eleven injected defects were caught by the check that was supposed to
catch them; the eleventh was not.

| Finding | Disposition | Where |
| --- | --- | --- |
| F-01 **Material** encoding damage in `docs/host-adaptation.md` and `README.md` was invisible to every check: neither file is compared by content, and the injected bytes (`e9 88 a5 3f`) are still valid UTF-8 | **fixed** | task-29: the new `test/encoding.test.mjs` scans every text file in the bundle for invalid UTF-8, for U+FFFD outside the historical quotes in `docs/validation/`, and for the mojibake signature U+9225; each injection now exits 1 and names the file |
| F-02 an unreadable file counted as a gap, not a failure, so the summary read "0 drifted" on a failing run | **fixed** | task-28: an unreadable bundle file is a FAILURE (tools/check-policy-sync.ps1:724) plus a note that its sections were not compared (:725) |
| F-03 `tools/check-policy.mjs` silently ignored an argument it did not know, so a wrong `--canonical` path gave a green run against another canonical | **fixed** | task-28: the wrapper refuses what it does not know, prints the usage on stderr and exits 2 without starting the guard (tools/check-policy.mjs:43-71) |
| F-04 a skipped arm still printed a line starting with "ALL CHECKS PASSED" | **fixed** | task-29: `ARM SKIPPED, NOT VERIFIED - …` replaces it, and the runner's final line says so too |

## R4 — the guard's failure taxonomy (`round-4-guard-failures.md`)

| Finding | Disposition | Where |
| --- | --- | --- |
| F-1 **Material** a canonical whose working tree had moved away from the pinned revision was a silent pass: the guard asked only `Test-Path` and `git rev-parse HEAD` | **fixed** | task-28: the canonical working tree is now its own state (tools/check-policy-sync.ps1:648-696). It is compared with git's filtered comparison — not byte-for-byte, because a fresh checkout is CRLF while the stored blobs are LF — and a moved tree prints `FAIL  the canonical working tree  the canonical has moved away from the pinned revision <sha>: …` and exits 1 |
| F-2 the documented exit code 2 was unreachable | **fixed** | task-28: exit 2 is implemented ("the bundle tree is not there", :105-109) and the header documents 0/1/2 (:70-72) |
| F-3 in a gap state the headline still read "0 drifted" | **fixed** | task-28: the headline carries the whole split and a verdict line `RESULT: CLEAN` / `RESULT: NOT CLEAN` follows it (tools/check-policy-sync.ps1:1113-1119) |

## V-01 — the independent audit (`audit-fix-round.md`)

| Finding | Disposition | Where |
| --- | --- | --- |
| F-22 **not met** — `languages/typescript.md` §0 carries the colon form the other four language files do not use, and the suite checked only Python's §0 | **fixed** | task-30: the five files' §0 have the same shape, the guard carries a repair rule for the difference from the canonical's own wording, and the §0 check now covers all five files and is shown to fail when one of them loses the clause |
| M1 **Material** — README.md:333 says `docs/validation/` is "not shipped in the package", while package.json ships `docs/` wholesale and there is no `.npmignore` | **fixed** | the Lead: the README now states what the package really contains (the validation record travels with it) |
| M2 **Material** — `job_list` is in the guard's own list of host surfaces and in the live registry, but no shipped document names it, so the exemption list and the host note were both incomplete | **fixed** | the Lead: `job_list` joins the exemption list in `prompt-overlay.md` §2.2.2, the host note's coordinator list gains the surface with its `<!-- swarm:requires job_list -->` marker, the suite's full-host model carries it, and the record's row for §2.2.2 names all 23 coordination surfaces |
| NB1 the guard's per-file label printed a running counter, so one file's "in sync" count was another file's | **fixed** | task-30: each policy file shows its own count, and the summary total is their sum |
| NB2 the guard's comments and summary named repair ids the guard does not implement (there is no R-E) | **fixed** | task-30: the guard names only ids that exist in its own table |
| NB3 the skill file has two sections with the same heading text ("Step 6: Report") | **accepted with reason** | no record entry names that heading, so nothing is keyed on it, and the guard's `Split-Sections` disambiguates duplicate headings before it compares. Renaming either section would change the user's own text for no gain |
| F-28 the check `npm pack --dry-run` could not be run: this host has no npm | **accepted with reason, with a substitute check** | the substance of F-28 is that the package ships `docs/` and `tools/`. The Lead added the substitute check to `test/method.test.mjs` (section "the package ships what an install needs"): it reads `package.json`, and asserts both that the `files` array ships `docs/host-adaptation.md`, `docs/host-adaptation.json` and `tools/check-policy-sync.ps1` (a directory entry ships what is under it) and that those paths exist on disk. The requirement is therefore falsifiable on a host with no npm |
| O-4 the README said "the nineteen sections in each language file", which a reader can take for "the same nineteen sections" | **fixed** | the Lead: README.md now says "the nineteen numbered sections each language file carries, which are the same count but not the same titles", which keeps the count true, keeps the suite's ban on the identical-title claim (test/method.test.mjs:729-741) satisfied, and says what the files actually are |
| O-2 `index.js:1535-1539` swallowed a skill re-registration failure in an empty `catch { }`, while the tool-registration path beside it reports through `reportRefusedRegistration` | **fixed** | task-31: the skill-sync failure is reported on the same channel, the prompt still composes, and the report is proportionate (it is printed once per failing sync, not on every render); the new check in `test/gating.test.mjs` is shown to fail when the reporting is removed |
| M-2 has no check behind it: the exemption list's completeness was prose-only, so the `job_list` fix could be undone silently | **fixed** | task-32: a new check in `test/method.test.mjs` holds the exemption list to F-24 — every coordination surface the runtime note marks is named in the list, and every name in the list is a surface the note marks — and the check is shown to fail when a name is deleted from the passage in a throwaway copy. The Lead closed the third source F-24 names: `swarm-prompt.md`'s delegation list is now compared against the exemption list as well, so all three lists in F-24 (the briefing's delegation list, the host note's coordinator list, the policy's exemption list) are held to each other |
| O-1 the fix round's own summary claimed F-22 was met while the bundle did not meet it | **fixed** | task-30: `languages/typescript.md` §0 now carries the same clause and example as the other four language files, the suite checks all five, and the check fails when one of them loses the clause. The fix round's summary is a historical record of that round; it is not rewritten here |
| O-3 the exact mojibake bytes F-26 was raised about survive inside `.agents/reports/` as quoted evidence | **accepted with reason** | the bytes live in the campaign's own evidence files, where they are the quoted proof of the defect; the shipped documents carry none (the encoding suite scans the shipped tree and finds none). The encoding suite deliberately skips `.agents/`, so this is by design and not a gap in the shipped text |

## R5 — the regression round

Every check touched by an adjustment is re-injected after the adjustment, and
the injection must still fail. The evidence is in
`.agents/reports/round-5-regression.md`; no adjustment may weaken a check.

Result (task-26, executed): the full suite is green at
`ALL SUITES PASSED (8 suites, 657 checks)`; the guard is green at
`passed: 37 failed: 0 not comparable: 0 skipped: 0` with `RESULT: CLEAN`; the
self-check is green at `passed: 27 … skipped: 2`; the encoding scan is green at
4 checks over 147 files. Eight fault-injection proofs, eight failures, each
with the defect still present: the canonical working tree, the missing
canonical, the unreadable bundle file, the unknown wrapper argument, the
encoding bytes in `docs/host-adaptation.md`, the encoding bytes in `README.md`,
the skill-sync refusal, and the TypeScript §0 clause. The closing statement:
no fix weakened a check.

## The closing audit (`round-5-closing-audit.md`)

A second, independent reading of the adjusted diff by a lane that had not
touched it: every pre-campaign check re-injected and still failing, every new
check failing on the defect it catches, every round finding closed, and the
closing statement "No fix weakened a check" — 0 Blocking, 0 Material.

| Finding | Disposition | Where |
| --- | --- | --- |
| NB-1 `index.js`'s `reportFailedSkillSync` path (the `catch` around `syncSkills()`) has no check, so removing that reporting would leave the suite green | **fixed** | task-34: a new check in `test/gating.test.mjs` observes the skill-catalog failure being reported while the prompt still composes, and it is shown to fail when the reporting is removed — `test/gating.test.mjs:353-357` (scenario L, five checks per arm; the suite is now 103 checks per arm and the whole run is `ALL SUITES PASSED (8 suites, 667 checks)`) |
| NB-2 the craft-index check is containment-based: appending " (renamed)" to an index entry does not trip it, while replacing the title does | **accepted with reason** | the check claims what it tests — that the index *names* every section — and it does. A renamed section is still named by the entry that names it; the check is not a title-equality oracle, and it is not weakened by this |
| NB-3 the runner's headline mixes units: "8 suites" counts the seven suites plus the policy self-check step, while the 657 checks are the seven suites' own | **accepted with reason** | the runner states both facts on the line above the summary ("7 test suites, 657 checks executed (the policy self-check is step 8 of 8 and prints its own counters)"), and a failing step is loud ("SUITE FAILED: policy self-check (exit 1)"). The wording is a unit mix, not a wrong count |
| NB-4 the guard's exit-2 "bundle tree is not there" branch is reachable only by invoking `tools/check-policy-sync.ps1` directly; the wrapper always passes a valid root | **accepted with reason** | it is the guard's own defensive path for a direct invocation, and the closing audit reached it that way and observed it. The wrapper cannot produce the state, so no wrapper-level check could |
