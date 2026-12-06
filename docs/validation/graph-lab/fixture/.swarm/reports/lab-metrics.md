# Lab metrics: prompt-trigger efficiency and swarm-workflow effectiveness

Work item: `textmetrics-lab`
Lab root: `D:\project\swarm-lab`
Requirement set: `.swarm/requirements/textmetrics-lab.md` (R-01..R-14)
Purpose: measure whether the swarm plugin's injected prompts actually change behaviour, and whether the
workflow (delegation -> parallel lanes -> review/test -> fix -> acceptance) produces a verified artifact.

The Lead records every number here. A lane reports what it did; the Lead records the measurement.

## Metric definitions

| id | metric | how it is measured | target |
| --- | --- | --- | --- |
| M1 | delegation rate | implementation files authored by lanes / all implementation files; Lead-authored files listed separately (scaffolding only) | 100% of implementation in lanes |
| M2 | brief completeness | of the 11 mandated brief fields, how many are present in each dispatched brief | 11/11 every lane |
| M3 | budget adherence | lane's reported total tool calls vs the budget stated in its brief; over-budget lanes counted | 0 violations |
| M4 | stop discipline | lane ends with a conclusion plus the list of what it did not cover (Y/N) | 100% |
| M5 | requirement citation | lane cites its board task id and/or the requirement file line (Y/N) | 100% |
| M6 | falsifiable acceptance | acceptance criteria checked with a check that can fail / criteria checked; plus count of mutation proofs (a check shown to fail) | all checks falsifiable |
| M7 | write-scope collisions | files written by two or more lanes | 0 |
| M8 | parallelism | lanes running concurrently in a round; round wall clock vs serial estimate | R2 and R3 parallel |
| M9 | scope escape | lanes that opened targets outside their frozen target list | 0 |
| M10 | prompt delivery | does the lane's own prompt carry the swarm policy overlay, the `## Skill §N` labelled skill sections, and the absent-surface list - and does the lane's behaviour follow it (absent surfaces avoided, skill numbering used) | observed and reported per lane |
| M11 | artifact quality | suite green, collected count, coverage %, CLI behaviour, clean-venv install | suite green, coverage >= 85% |

Aggregate at the end of round 5:

- **trigger efficiency** = lanes satisfying (overlay received AND budget respected AND ended with a conclusion
  AND cited the requirement) / total lanes.
- **workflow effectiveness** = acceptance criteria met with falsifiable evidence / total acceptance criteria,
  reported next to the artifact quality numbers (M11).

## Round ledger

| round | lanes | M1 | M2 | M3 | M4 | M5 | M6 | M7 | M8 | M9 | M10 | M11 | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 setup | Lead | - | - | - | - | - | - | - | - | - | - | - | contract + scaffold + venv, HEAD f9b01e9 |
| 1 core | task-70 | 2/2 files (100%) | 11/11 | 14 calls, 6/8 investigation, 0 violations | Y | Y | 2/2 checks falsifiable, 3 mutation proofs | 0 | 1 lane (serial by design) | 0 | overlay + `## Skill §8/§12/§13` received; 0 absent surfaces used | 48 collected, green, core.py 100% covered | 3 contract gaps found and closed; Lead's own probe had 2 bugs, fixed |
| 2 report + cli | task-71, task-72 | 5/5 files (100%) | 11/11 | 17 calls (7/8 inv), 22 calls (7/8 inv), 0 violations | Y | Y | 2 lane mutation proofs + Lead cross-check + 4/4 probe mutations | 0 | 2 lanes concurrent | 0 | overlay + `## Skill §8/§12/§13` received; 0 absent surfaces used | 71 collected, green; 81 stmts 0 miss (100%) | 2 board-vs-contract drifts caught by the lanes, corrected by the Lead |
| 3 audit + review | task-73, task-74 | 1/1 file (100%) | 11/11 | 37 calls (13/16 inv), 17 calls (15/16 inv), 0 violations | Y | Y | 28-mutant falsification set, every one caught; reviewer drift probe over 7 texts | 0 | 2 lanes concurrent | 0 | overlay + `## Skill §8/§12/§13` received; absent-surface list present and unused | 121 collected, green; 81 stmts 0 miss, 12 branches 0 partial (100% stmt + 100% branch) | 0 blocking, 0 material, 2 non-blocking findings; 8 unpinned edge cases measured and pinned; one reviewer read of `test_core.py` was off by ~15 lines and was corrected against the file |
| 4 fix | task-75 | 2/2 files (100%) | 11/11 | 28 calls (9/16 inv), 0 violations | Y | Y | 5/5 fixes, each with a test that fails before it and passes after; 9/9 mutants caught | 0 | 1 lane, serial by design (it rewrites the files round 5 installs) | 0 | overlay + `## Skill §8/§12/§13` received; absent-surface list present and unused | 133 collected, green; 81 stmts 0 miss (100%) | F-1..F-5 all fixed and covered; the Lead's own watcher reported a false exit 2 for 10 minutes (wrong working directory) |
| 5 packaging + acceptance | task-76, task-77 | 5 files (4 implementation + 1 report) | 11/11 | 48 calls (15/16 inv), 42 calls (39/40 inv), 0 violations | Y | Y | 3 mutation proofs (scripts table, version, README heading) + 14/14 requirement checks executed as commands | 0 | 1 lane, then 1 acceptor, serial (the acceptor judges the committed tree) | 0 | overlay + `## Skill §8/§12/§13` received; absent-surface list present and unused; "the requirement file wins" was the rule that changed behaviour in both lanes | 152 collected green; 91 stmts 0 miss (100% stmt), 14 branches 1 partial (99% branch); isolated-build install proven, console script byte-exact | ACCEPTED WITH FINDINGS: 13 met, R-11 partially met at the time; the Lead closed R-11 with a networked build-isolated install; 0 blocking findings |

## Rounds

### Round 0 - setup (Lead)
Goal: make the lab real before any lane runs. Requirement set written and pinned (R-01..R-14), package
skeleton and `pyproject.toml` authored by the Lead as the shared contract, lab venv created with pytest and
pytest-cov, git repo initialised at `f9b01e9`, eight board tasks registered with requirement blocks and
write scopes. Two semantics were pinned down before dispatch because an ambiguous contract is a defect:
`TextStats` was given a field list (R-01) and the R-03 rounding example was corrected to values that are
exact under IEEE-754 double rounding (`round(0.015, 2) == 0.01`).

### Round 1 - core module (task-70, Developer, serial)
The lane implemented `src/textmetrics/core.py` and `tests/test_core.py`. Lead verification: `pytest -q` -> 48
passed, exit 0, 48 collected; `--cov=textmetrics` -> `src\textmetrics\core.py 38 stmts, 0 missed, 100%`.

**Contract gaps the lane reported instead of deciding silently (3).** (a) R-02's prose said "a string with no
terminator is one sentence (except the empty string, which is zero)" while its own pinned case `"   "` -> 0
sentences contradicted it; the Lead amended the prose to "a *blank* string is zero". (b) R-02 pinned no case
for text after the last terminator run; the lane counted `"Hello world. Goodbye"` as 2 sentences and marked
that test as an interpretation; the Lead adopted the reading and pinned it (`"Hello world. Goodbye"` -> 2),
because it is the only reading consistent with every other pinned case. (c) The board task text had dropped
the pinned case `"a"` -> 1 line; the requirement file had it and the lane covered it. Consequence for the
measurement: the requirement file, not the board task, is the contract - confirmed here for the first time.

**The Lead's own tooling had two defects, both found and fixed in this round.** The mutation probe built its
throwaway copy inside the project (the harness points `TMP`/`TEMP` at the working directory), so
`shutil.copytree` recursed into itself until the path limit killed it; the probe now copies to a directory
outside the project. Second, the probe read every mutation target up front, so it crashed on `report.py` and
`cli.py`, which do not exist until round 2; the probe now reads each target inside its own loop and skips
modules that are not there yet. Both were Lead-side defects, not lane defects - recorded here rather than
quietly fixed.

**Mutation evidence for round 1 (M6).** Lane: patched `count_lines` to return 99 in memory -> 7 failed, 41
passed, exit 1 (its own proof, no file touched). Lead probe: baseline green, then `count_words` -> 0 caught
and `count_sentences` -> word count caught; the `report` and `cli` mutations were skipped because those
modules do not exist yet.

**Prompt delivery observed by the lane (M10).** The lane's own prompt carried the runtime note, the global
execution policy sections 1-11, and the skill sections under the new labels `## Skill §8. Assignment and
Reporting Contract`, `## Skill §12. Requirement Matching`, `## Skill §13. Requirement Handover`; policy
section 12 (the Coordinator's manual) was absent, by design for a worker lane. The prompt's absent-surface
list was present and the lane used none of those surfaces: the board read went through `swarm_task` (present
in this session) and the lane spawned nothing (delegation depth 1). It loaded only `swarm-craft-shared` and
`swarm-craft-python`.
### Round 2 - report helpers and the CLI (task-71 + task-72, two parallel Developer lanes)

Two lanes ran concurrently with disjoint write scopes (M8; M7 = 0 collisions): Lane A wrote
`src/textmetrics/report.py` + `tests/test_report.py` (R-06); Lane B wrote `src/textmetrics/cli.py`,
`src/textmetrics/__main__.py` + `tests/test_cli.py` (R-04/R-05). Both briefs carried all 11 mandated fields, a
frozen 4-path target list, an 8-call investigation budget and a stop condition.

**A contract conflict the parallelism itself created, and how it was closed.** Lane B cannot import a module
that may not exist yet, so the CLI output format had to be pinned before the lanes ran instead of being derived
from `report.summarize`. The Lead amended R-04 and R-06 in the requirement file to pin the exact literal
`words=<n> characters=<n> lines=<n> sentences=<n> reading_time=<f>` (five names, that order, single spaces, the
float via `str()`), and recorded the reason in `.swarm/decisions/2026-11-26-textmetrics-lab-design.md`.

**Three contract drifts, caught by the lanes instead of by the Lead.** (a) Lane B reported that `pyproject.toml`
has no `[project.scripts]` - that is R-14/R-11, already owned by task-76, so it was reported, not fixed. (b) Lane B
reported that the board text for task-71 also demanded R-07 (`__init__.py` re-exports) - a requirement no lane
owned, and not report surface; the Lead moved R-07 to task-76. (c) Lane B found that the board text of its own
task demanded a `--wpm` option the requirement set does not define. The Lead dropped `--wpm` from the board: the
requirement file wins over the board text, twice more.

**Lead verification (M6, M11).** `pytest -q` -> 71 passed, exit 0, 71 collected. `--cov=textmetrics` -> cli.py 36
stmts 0 miss, core.py 38/0, report.py 7/0, TOTAL 81 stmts 0 missed (100%). CLI end-to-end from the lab root:
plain run -> stdout exactly `words=3 characters=21 lines=1 sentences=2 reading_time=0.01`, exit 0; `--json` ->
`{"words": 3, "characters": 21, "lines": 1, "sentences": 2, "reading_time": 0.01}`, exit 0; missing file -> exit 2
with `textmetrics: cannot read does-not-exist.txt: No such file or directory` on stderr and no traceback;
`--help` -> exit 0. The Lead cross-check probe (`.swarm/probes/lead-crosscheck.py`) ran the CLI as a subprocess
on 5 inputs and compared stdout with `report.summarize`: MISMATCHES: 0. The mutation probe, now with all four
modules present, caught all four injected defects (count_words->0: 22 failed; count_sentences->word count: 14
failed; summarize->"": 5 failed; main->0: 12 failed) against a green baseline.

**The Lead own verification had a defect, found and fixed here.** The R-08/R-13 grep step failed with
"Method invocation failed because [Microsoft.PowerShell.Commands.MatchInfo] does not contain a method named
Trim". Re-run correctly: the `: Any` grep is empty (R-08 satisfied) and `print(` occurs only in `cli.py`, with
no bare `except` anywhere (R-13 satisfied). The first `print`/`except` grep had matched two docstring lines
("never prints and never swallows an exception") - false positives, not code.

**Round 2 committed** as `2f64f6e` ("feat(lab): round 2 - report helpers and the CLI (task-71, task-72)"); tree
clean, suite re-checked green after the commit. A stray `pytest-of-leroy` directory (pytest temp root, which
lands in the cwd because the harness points `TMP` there) was removed and `pytest-of-*/` added to `.gitignore`.
### Round 3 - test-quality audit and independent review (task-73 + task-74, two parallel lanes)

Two lanes ran concurrently with disjoint write scopes: the tester (task-73) wrote `tests/test_edge_cases.py`;
the reviewer (task-74) wrote `.swarm/reports/lab-review-r3.md` and read the repo only. Both briefs carried
all 11 mandated fields, a frozen target list, a 16-call investigation budget and a stop condition. No
write-scope collision (M7 = 0).

**What the tester found (M6).** 33 test functions / 50 collected cases over the *unpinned* edge space. Its
falsification ran in a scratch copy outside the project: 28 mutants, 28 caught, and every one of its 33
functions has at least one breaker. Ten mutants are caught only by the new file (empty lines not counted,
lines split on any line break, a terminator ending a sentence anywhere, a terminator ending a sentence only
before a space, a blank tail counting, the abbreviation "Mr." ending a sentence, a shared module dict, the
CLI reading bytes and decoding manually, the CLI summary rendered with `:g`, `count_characters` dropping CR)
- the pre-existing suite would have missed all ten. Harness lesson the lane reported: its first "Mr." mutant
used a three-character lookbehind that was a no-op and exited 0 with 121 passed; a no-op mutant is
indistinguishable from a passing test unless you read the exit code.

**The measurement that changed the plan (M11).** Statement coverage was already 100% at baseline (81 stmts,
0 missed) and branch coverage is 100% too (12 branches, 0 partial). R-09 and R-10 were therefore met before
the round - the real gap was never coverage but the *unpinned edge space*: 8 concrete inputs that no
requirement and no test said anything about. The tester named all 8 and deliberately did not pin them
itself, because pinning a contract is the Lead's call, not a tester's.

**What the reviewer found.** Verdict: the package satisfies every requirement it could execute - 0 blocking,
0 material, 2 non-blocking findings. F-1: the pinned summary format is implemented twice (`cli.py`'s
`_summary_line` / `_stats_payload` beside `report.py`'s `summarize` / `stats_to_dict`); the two agree today
(drift count 0 over 7 texts) but no test asserts the relation, so a future divergence would stay green. F-2:
R-13's check as worded ("print occurs only in cli.py") is a substring scan that misfires on the *compliant*
docstring "This is a library module: it never prints and never swallows an exception." in `core.py:20` and
`report.py:12` - the code is compliant, the check cannot pass. The reviewer also listed three items it
suspected but did not reproduce (CRLF translation, a sentence rule that two readings of R-02 allow, a BOM
counted as a character) and four contract observations, including O-3: R-08's quality bar is only
half-automated - `test_report.py` guards `report.py`'s two functions, nothing guards `core.py`'s five public
functions or `cli.main`.

**One reviewer read was wrong, and the Lead checked it.** The reviewer reported that the `read` tool returned a
corrupted `tests/test_core.py` (6 parametrize rows and `pytest.param("a\nb", 3)` at line 64 where the file
really has 7 rows and `pytest.param("a\nb", 2)`). The Lead verified against the file: line 49
`pytest.param("a\nb", 3, id="two-lines")` belongs to the `count_characters` table (3 characters for `"a\nb"`
is right) and line 64 `pytest.param("a\nb", 2, id="two-lines")` belongs to the
`count_characters(ignore_whitespace=True)` table (7 rows, lines 61-67). The two tables sit side by side and
the pinned value is correct; the reviewer's read window was about 15 lines off. Not reproduced as a host
defect on one observation; the content was verified by grep, by a direct read of lines 45-74 and by a green
suite. The reviewer also corrected the Lead's own brief, which had asserted that the working tree was clean -
it was not, because the tester was writing `tests/test_edge_cases.py` at that moment, and the suite moved
from 71 to 120 passed between the reviewer's two runs. Consequence for the measurement: never assert "the
tree is clean" in a brief while a sibling lane writes.

**Environment lesson from the reviewer.** Its probe died with `PermissionError` writing into
`C:\Users\leroy\AppData\Local\Temp`. Scratch files go under `D:\project\.tmp-<lane>\`, outside the project.

**The Lead's round-4 response.** The Lead measured every one of the unpinned values from the implementation
before pinning it (`D:\project\.tmp-lead\probe_edges.py`), amended eight requirements (R-02, R-03, R-04,
R-05, R-06, R-08, R-10, R-13), and recorded two decisions in
`.swarm/decisions/2026-11-26-textmetrics-lab-design.md`: (1) the CLI normalises line endings (text mode)
and the core does not, so `"a\r\nb"` is 3 characters through the CLI and 4 through `count_characters` - both
are pinned and the difference is by design; a BOM is counted as an ordinary character by both. (2) the
contract is amended *before* the fix lane runs, so the fix lane implements a contract that already exists
instead of inventing behaviour that the contract then follows.

### Round 4 - fix the round-3 findings (task-75, Developer, serial)

One lane, because it rewrites the very files round 5 installs: two lanes working on the same package at the
same time would have made the install check flaky, so the parallelism rounds 2 and 3 used was deliberately
not used here.

**What the lane fixed (5 items, each with a test that fails before it and passes after it).**
- F-1: `cli.py` no longer builds the summary line. `_summary_line` and `_stats_payload` are gone; the CLI
  prints `report.stats_to_dict(stats)` (cli.py:94) and `report.summarize(stats)` (cli.py:96), and the module
  docstring states where the format lives. The regression test is an AST guard: no non-docstring string in
  `cli.py` may carry the format.
- F-2: a path that contains a null byte is an input error. `except ValueError` at cli.py:83-90 prints
  `textmetrics: cannot read {path!r}: {exc}` and returns 2. The branch sits after `except
  UnicodeDecodeError` because that is a `ValueError` subclass; the path is rendered with `!r` because the
  null byte is not printable.
- F-3: R-08's bar is now enforced: two static tests over every module of the package (no annotation mentions
  `Any`; every public function is fully annotated).
- F-4: the delegation is proved behaviourally - `report.summarize` is monkeypatched to a sentinel and the CLI
  is asserted to print the sentinel. The lane was careful to say which test is which: the relation test
  (`stdout == summarize(from_text(text))`) passes before and after the fix and is a drift guard, not the
  delegation proof.
- F-5: the four pinned counting rows of the round-4 amendment and the pinned `ValueError` message, one test
  each, with five mutants (split on space only, `splitlines()`, `(?= |$)`, BOM dropped, message reworded) as
  the before-evidence.

**A platform fact the lane established.** A null byte cannot be passed to a child process on Windows:
`subprocess.run` raises `ValueError: embedded null character` inside `_winapi.CreateProcess`. The null-byte
case therefore cannot have an end-to-end subprocess proof on this platform and is driven in-process through
`main()`. Recorded because it is a property of the environment, not of the code.

**Lane self-check.** 28 tool calls (9 investigation, inside the 16-call budget); 9 of 9 mutants caught;
before-state evidence produced by restoring the pre-fix `cli.py` from git HEAD into a scratch copy outside the
project and running the new tests there (4 failed, 8 passed, exit 1). Two of its own runs were superseded
reruns - the first because the work directory did not exist at spawn, the second because `Out-File` wrote a
UTF-8 BOM that broke the AST tests artificially.

**Lead verification (M6, M11).** `pytest -q --cov=textmetrics --cov-report=term-missing` -> 133 passed, exit
0; cli.py 36/0, core.py 38/0, report.py 7/0, TOTAL 81 stmts 0 missed (100%). CLI end-to-end from the lab
root with `PYTHONPATH=src`: plain run -> exactly `words=3 characters=21 lines=1 sentences=2 reading_time=0.01`,
exit 0; `--json` -> `{"words": 3, "characters": 21, "lines": 1, "sentences": 2, "reading_time": 0.01}`, exit 0;
missing file -> exit 2 with `textmetrics: cannot read does-not-exist.txt: No such file or directory` and no
traceback; a directory path -> exit 2 with `Permission denied` (R-05's directory case). Static bars re-measured
by the Lead: no `Any` in any package annotation, no bare `except:`, no `except Exception`, and `print(` only
in `cli.py` (lines 76, 81, 89, 94, 96).

**A Lead-side instrument was wrong here, and it is worth recording.** The background watcher that waits for a
green suite reported "exit 2" for ten minutes while the lane worked. The watcher ran pytest from
`D:\project` - not from the lab - so it collected the scratch copies under `D:\project\.tmp-*` and failed on
them. The Lead's own direct run of the suite was green (133 passed), so the watcher's "not green" was a false
negative. The lesson matches the round-1 probe defects: a measurement tool that is never exercised against the
thing it measures reports its own bug as a project bug.

### Round 5 - packaging, public API, docs, and an independent acceptance (task-76 + task-77, serial)

Two lanes, in sequence: the packaging lane implements R-07/R-11/R-12/R-14 and the acceptance lane then judges the
whole contract R-01..R-14 against the committed tree. They were not run in parallel because the acceptor must judge
a tree that no one is still writing to.

**Packaging lane (Developer, task-76).** Four files: `pyproject.toml` (console script
`textmetrics = textmetrics.cli:main"`), `src/textmetrics/__init__.py` (the 8 re-exports plus `__version__`),
`tests/test_public_api.py` (19 tests), `README.md` (`## Install`, `## Usage`, `## API`). 48 tool calls, 15 of them
investigation, inside the 16-call budget. Its own falsification ran on a scratch copy outside the project and
caught all three mutations: removing the `[project.scripts]` table (2 tests fail), changing `__version__` to
`9.9.9` (1 fails), renaming `## API` (2 fails). The repo itself was never broken.

**The environment deviation, stated by the lane.** The machine's configured pip index
(`https://mirrors.sustech.edu.cn/pypi/web/simple`) stalls inside pip rather than refusing, and pip's cache
directory `C:\Users\leroy\AppData\Local\pip\cache` is not writable (`[WinError 5]`). The lane therefore proved the
install offline (`--no-index --no-build-isolation --cache-dir <writable>`) and reported the isolated-build
download path as UNPROVEN.

**The Lead closed that gap, with the lane's own report as the starting point.** The Lead's probes showed that
BOTH index pages answer HTTP 200 over plain HTTP, so the stall is inside pip, not in the network. Adding
`--index-url https://pypi.org/simple --no-cache-dir --timeout 15 --retries 1` made the real, build-isolated
install work: exit 0, "Created wheel for textmetrics: filename=textmetrics-0.1.0-py3-none-any.whl size=8689",
"Successfully installed textmetrics-0.1.0". The installed console script in that venv prints the pinned line
byte for byte (59 bytes, `BYTE_EXACT=True`), `--json` prints the exact five-key object, `--help` exits 0 with 11
lines. R-11 is therefore MET, by the requirement's own meaning, with the environment quirk recorded in the
requirement file. The three build artefacts pip left behind (`build/`, `src/textmetrics.egg-info`, and pip's
ephemeral wheel cache) were removed and the tree verified clean.

**Acceptance lane (independent acceptor, task-77).** 42 tool calls, 39 of them investigation, inside the 40-call
budget; 5 target-set changes logged. Result: **13 met, 1 partially met (R-11 at the time), 0 not met, 0
unverifiable, 0 blocking findings**; overall "ACCEPTED WITH FINDINGS". Each verdict cites a command and its
output: 28/28 pinned R-02 rows pass on exact numbers, the six signatures match exactly
(`count_characters(text: str, *, ignore_whitespace: bool = False) -> int`), the R-04 stdout is byte-exact, the
R-05 exit codes are 2/2/2/0 with no traceback, R-08 finds zero `Any` and zero bare `except`, R-10 is 91
statements 0 missed. Its tree proof is a `git status --porcelain` with exactly one line: the acceptor's own
report.

**Findings the acceptor raised, and what the Lead did with them.**
- F-1 (R-11 source install not executable as written) - RESOLVED by the Lead's networked build-isolated install.
- F-2/C-1 (R-02's check attributes the `"a\r\nb"` and `"a.b"` cases to `tests/test_regressions.py`, while they
  are asserted in `tests/test_edge_cases.py:151-152` and `:169`) - the values are pinned and asserted; only the
  attribution in the check text is wrong. Left as an open documentation defect, because a contract's check text
  is not something to rewrite after the fact to make a verdict look better.
- F-3/C-3 (R-01's import check contradicts the contract preamble "no install is needed" - `pythonpath=["src"]`
  is a pytest setting, so a plain interpreter needs `PYTHONPATH=src`) - same treatment: recorded, not rewritten.
- F-4 (coverage scope differs from the Lead's figure) - reconciled, not a conflict: whole package 91 statements
  0 missed, 14 branches, 1 partial (`__main__.py:14`, a subprocess entry line); the three implementation modules
  alone are 81 statements, 12 branches, 0 missed.
- F-5/C-4 (`"Hello world.Goodbye"` is still ambiguous; measured 1 sentence) - the round-3 observation stays open
  and is now pinned as an explicit case, so the ambiguity no longer has a decision to hide.

**One decision the Lead made on the lane's own offer.** The packaging lane added `src/textmetrics/__init__.py`,
which turned a namespace package into a real one and made `__main__.py` visible to coverage for the first time
(statement coverage fell to 95%). The lane restored 100% with one `runpy` entry-point test and offered to drop it
to stay strictly inside the four requirements. The Lead keeps it: it tests a real entry point that the package
now has, and R-10's bar is a floor, not a ceiling.
### Final verification (Lead, after the acceptance)

The acceptance lane judged the tree it was given. The Lead then re-ran the project's own checks on the final
state, because a worker's report is evidence, not acceptance.

- Suite, five consecutive runs: `152 passed` every time, exit 0, 2.15-2.22 s per run - no flakiness, no order
  dependence, no hidden state between runs.
- Coverage, statement and branch: `TOTAL 91 statements, 0 missed (100%), 14 branches, 1 partial (99%)`. The one
  partial branch is `__main__.py:14->exit`, the `sys.exit(main())` line a subprocess entry cannot track; the
  three implementation modules are 81 statements, 12 branches, 0 missed.
- Lead mutation probe (`.swarm/probes/mutation-probe.py`): "PASS: baseline green and every injected defect was
  caught by the suite", exit 0 - four defects injected one at a time (count_words -> 0, count_sentences -> word
  count, summarize -> "", cli main -> 0), each caught (39, 23, 12 and 28 failing tests respectively).
- Lead cross-check probe (`.swarm/probes/lead-crosscheck.py`): 5 inputs through the CLI as a subprocess, compared
  with `report.summarize` - "MISMATCHES: 0", exit 0.
- Installed console script, from a build-isolated install: `textmetrics <file>` byte-exact (59 bytes),
  `textmetrics <file> --json` exact, `textmetrics --help` exit 0.
- Working tree: clean except the two reports this work item produced.

## Aggregate - what the five rounds measured

**Trigger efficiency: 8/8 lanes (100%).** A lane counts as triggered when its own prompt carried the policy
overlay, the labelled skill sections and the absent-surface list; it respected the budget stated in its brief;
it ended with a conclusion plus what it did not cover; and it cited the requirement rather than the board text.

| round | lanes | overlay | labelled `## Skill §N` | absent-surface list | raw markers | budget | conclusion | cited the requirement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 core | 1 | yes | yes | present, unused | 0 | 6/8 calls | yes | yes (3 conflicts reported, not decided) |
| 2 report + cli | 2 | yes | yes | present, unused | 0 | 7/8 + 7/8 | yes | yes (2 board-vs-contract drifts caught) |
| 3 audit + review | 2 | yes | yes | present, unused | 0 | 13/16 + 15/16 | yes | yes (the requirement file won twice) |
| 4 fix | 1 | yes | yes | present, unused | 0 | 9/16 | yes | yes (5 findings, each with a named regression test) |
| 5 packaging + acceptance | 2 | yes | yes | present, unused | 0 | 15/16 + 39/40 | yes | yes (the acceptor judged the requirement file, not the board) |

Every lane reported its own prompt verbatim (M10), so the trigger evidence is first-hand, not inferred. The policy
section that is Coordinator-only (`## 12. Swarm Orchestration`) was absent from every worker prompt, exactly as
the host note specifies - the worker lanes did not plan around a surface they were not given.

**What the injected prompt actually changed.** Two behaviours are traceable to the injected text. First, the
requirement-handover rule (skill §13, "the requirement file wins over the board text") made round 1's lane report
three contract conflicts instead of deciding them silently, and made the round-5 acceptor judge the requirement
file rather than the lane's own summary of it. Second, the budget section (policy §2.2.2) produced a 0-violation
record across 8 lanes and 8 distinct budgets, and made three lanes end with an explicit list of what they did not
cover. Neither behaviour was requested by a human in the chat - it came from the prompt.

**What the injected prompt did NOT do.** It did not save the Lead's own brief defects: two briefs asserted "the
tree is clean" while a sibling lane was still writing, and two briefs pointed scratch files at `%TEMP%`, where
writes fail in this environment. Both were found and corrected, but only after a lane hit them. The prompt
carries a long host note (the surface map, the provenance narrative, the craft-file index); every read-only lane
reported large parts of it as irrelevant, and one tester loaded only 2 of the 12 available skills. The trigger is
reliable; the signal-to-noise ratio of the prompt is not perfect.

**Workflow effectiveness.** 14/14 requirements met with falsifiable evidence (each verdict cites a command and
its output, including the 28 pinned R-02 rows and the six exact signatures); 6/6 of the packaging lane's own
acceptance criteria met; 4 independent Lead probes green; 2 mutation sets (4 Lead defects, 28 tester defects)
100% caught; 0 blocking findings from an independent acceptor that was told to report what it did not check.
Parallelism paid where the files were disjoint (round 2: report and CLI in parallel, round 3: tester and reviewer
in parallel) and was deliberately not used where the files overlapped (round 4 rewrote the files round 5 installs,
round 5's acceptor judged a tree nobody was still writing to).

**The honest gaps.** Three are contract defects rather than code defects: R-02's check text attributes two cases
to the wrong test file, R-01's import check contradicts the contract's own "no install is needed" preamble, and
R-02 leaves "Hello world.Goodbye" ambiguous (measured: 1 sentence). One is an environment fact: the machine's
configured pip index stalls inside pip, so `pip install <project>` needs an explicit index and no cache. One is a
coverage artefact: one partial branch in `__main__.py`. None of them changes the behaviour of the shipped package,
and all five are written down rather than rounded away.