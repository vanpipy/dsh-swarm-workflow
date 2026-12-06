# Round-3 independent review — `textmetrics` package

**Requirement set:** `.swarm/requirements/textmetrics-lab.md` (the contract; it wins over the brief and over the board text)
**Board task:** `task-74` (cited as `task-74`)
**Lane:** Reviewer, read-only. **Only file written:** this report.
**Baseline reviewed:** HEAD `2f64f6e`; working tree **not** clean at review time (see §0).
**Verdict:** the package satisfies every requirement I could execute. **0 blocking, 0 material, 2 non-blocking findings**, plus 3 unreproduced suspicions and 4 contract observations.

---

## 0. Method and two corrections I had to make first

Two things in the brief were wrong, and both would have produced a wrong report if I had trusted them.

1. **"working tree clean" was false.** At review time `git status --porcelain` showed
   `?? tests/test_edge_cases.py` (untracked, 16 702 B, written 18:40:42 — *during* my review) and
   ` M .swarm/reports/lab-metrics.md` (not written by me). The parallel lane's file landed between my
   first and second suite runs: **71 passed** at 18:40:3x, **120 passed** at 18:41:4x. HEAD `2f64f6e`
   matches the brief. I did not modify either file.
2. **The `read` tool returned a corrupted table for `tests/test_core.py`.** Its output showed the
   `ignore_whitespace` table with 6 rows and `pytest.param("a\nb", 3, id="two-lines")` at line 64 — a
   value the implementation does not produce (`count_characters("a\nb", ignore_whitespace=True)` is
   **2**, because `core.py:42` compiles `\s+` and `core.py:73` strips it). The real file has 7 rows and
   `pytest.param("a\nb", 2, id="two-lines")` at line 64 (grep-verified). My first instinct was a
   "failing test" finding; the suite was green all along. **Every line I cite below was re-derived
   from the file by grep or from runtime output, not from the first read.** This is a lab-relevant
   signal in its own right: a *read* of a file can be wrong, and only execution settles it.

Method: read the contract, the four source modules and the three committed test files; ran the suite
twice; ran one scratch probe (outside the repo, `C:\Users\leroy\AppData\Local\Temp\lab-r3-probe.py`)
that re-derives every pinned number from the implementation; grepped the package for the R-08/R-13
tokens. Nothing in `src/**`, `tests/**`, `pyproject.toml`, `README.md` or the requirement file was
touched; no git write command was run.

---

## 1. Findings

### F-1 — non-blocking — the pinned summary format is implemented twice, and the relation between the two copies is unasserted

- **Where:** `src/textmetrics/cli.py:53-64` (`_summary_line`) and `src/textmetrics/cli.py:67-75`
  (`_stats_payload`) versus `src/textmetrics/report.py:22-41` (`summarize`) and
  `src/textmetrics/report.py:44-60` (`stats_to_dict`).
- **Requirement:** **R-06** — "`textmetrics.report` exposes `summarize(stats: TextStats) -> str`
  returning exactly the pinned summary line … **(the same line the CLI prints, R-04)**".
- **Reproduction (drift measured today: zero).** Grep of `src/textmetrics` for the five format names
  returns two independent implementations. Probe section D compared the two on 7 texts
  (`"Hello world. Goodbye!"`, `""`, `"a\nb"`, `"w "*40`, `"héllo wörld"`, `"Really?! Yes."`,
  `"one two three"`): `drift count = 0`, `payload_equal=True` for all 7. The two copies agree today.
- **Why it still matters:** no test asserts the relation. `tests/test_cli.py::test_plain_run_prints_the_pinned_summary_line`
  asserts the *subprocess stdout* equals the literal `"words=3 characters=21 lines=1 sentences=2 reading_time=0.01"`;
  `tests/test_report.py::test_summarize_returns_the_pinned_summary_line` asserts `report.summarize(...)`
  equals **the same literal**. Two separate assertions of one constant are not a check on each other:
  if someone adds a sixth statistic to `_summary_line` and forgets `summarize`, both tests still pass
  while R-04 *and* R-06 break at once.
- **One-sentence fix:** delete `_summary_line` and `_stats_payload` from `cli.py`, call
  `report.summarize(stats)` / `report.stats_to_dict(stats)` there, and add one test asserting
  `main([...])`'s stdout equals `report.summarize(TextStats.from_text(text))` for the same text.

### F-2 — non-blocking — R-13's stated check is a substring scan that misfires on the compliant code

- **Where:** the module docstring sentence *"This is a library module: it never prints and never
  swallows an exception."* in `src/textmetrics/core.py` (docstring ends at line 20) and in
  `src/textmetrics/report.py` (line 12).
- **Requirement:** **R-13** — "check: a grep over `src/textmetrics` returns no `except:` and no
  `except Exception` followed by `pass`, and **`print` occurs only in `cli.py`**".
- **Reproduction:** `Select-String -Pattern 'print' src/textmetrics/*.py` matches those two docstring
  lines in addition to the four real calls; the same scan with the call form `print\(` matches
  **only** `src/textmetrics/cli.py:95, 100, 105, 107` and nothing in `core.py`/`report.py`.
- **Why it matters:** the requirement's own check, run as written, reports a violation on code that
  is compliant — the check cannot tell a call from the word "prints", so it is a check that cannot
  pass.
- **One-sentence fix:** state the check as `print\(` (or `\bprint\s*\(`) in R-13, or drop the word
  "prints" from the two docstrings so the plain grep is exact.

---

## 2. Requirement verdicts (`task-74`)

| Req | Verdict | Evidence |
|---|---|---|
| R-01 core API | **met** | `core.py:28-35` (`__all__` = exactly the six pinned names), `core.py:133-146` (frozen dataclass, five fields), `core.py:148-163` (`from_text` classmethod); `test_core.py::test_text_stats_is_frozen`, `::test_text_stats_from_text_is_a_classmethod` green. |
| R-02 counting semantics | **met** | Probe section B re-derived all pinned rows at runtime — every row `ok`: `""`→0/0/0/0 · `"   "`→w0 c3 l1 s0 · `"a\nb"`→l2 · `"a\nb\n"`→l2 · `"a"`→l1 · `"Hello world. Goodbye!"`→w3 s2 · `"Hello world"`→s1 · `"Really?! Yes."`→s2 · `"Hello world. Goodbye"`→s2 · `"héllo wörld"`→w2. |
| R-03 reading time | **met** | Probe section C: `0.2`, `0.05`, `0.01`, `0.0`, `1.0`; `wpm=0` → `ValueError: wpm must be a positive words-per-minute rate, got 0`; `wpm=-1` → same, `got -1`. |
| R-04 CLI line / `--json` | **met** | `test_cli.py::test_plain_run_prints_the_pinned_summary_line` (real subprocess, stdout == exact literal) and `::test_json_run_prints_exactly_the_five_keys` (`json.loads`, key set == the five names, values == the pinned stats) — green in the 120-passed run; probe section D confirms the CLI's line equals `report.summarize` on 7 texts. |
| R-05 CLI error path | **met** | `test_cli.py::test_missing_file_exits_two_with_a_message_and_no_traceback` green (exit 2, stderr non-empty, no `Traceback`, stdout empty); siblings cover a directory and a non-UTF-8 file. |
| R-06 report helpers | **met** | `report.py:22-41` and `report.py:44-60`; `test_report.py` green (exact string, exact key set, value types, `__all__` surface). |
| R-07 `__init__.py` re-export | **not met — known open, task-76** (listed once, as instructed; not a finding, not blocking). The package currently works as a namespace package: `from textmetrics import report` succeeded in my probe. |
| R-08 annotations, no `Any` | **met** | Scan for `: Any` / `-> Any` over `src/textmetrics/*.py`: **0 hits**. All public functions in the four modules carry full parameter and return annotations (`core.py:45,60,77,98,118,149`; `report.py:22,44`; `cli.py:33,53,67,78`). |
| R-09 ≥25 collected, green | **met** | **120 passed** (71 before the parallel lane's file landed), 2.19 s, exit 0. |
| R-10 coverage ≥85 % | **not demonstrated in this review** | I did not measure coverage (budget). The brief reports the Lead's measurement: 81 statements, 0 missed (100 % statement); **branch coverage was never measured by anyone** — see observation O-3. |
| R-11 install + console script | **not demonstrated** | No install performed, no clean venv created (out of scope and budget). `python -m textmetrics --help` exits 0 (`test_cli.py::test_help_exits_zero`), but the *installed* console script was never run. |
| R-12 README sections | **not met — known open, task-76** (as instructed). |
| R-13 no bare `except`, `print` only in cli.py | **met** | Scan for `except:` / `except Exception`: **0 hits**. `print(` occurs only at `cli.py:95, 100, 105, 107`. The check-precision caveat is F-2. |
| R-14 packaging metadata | **not demonstrated** | `pyproject.toml` is outside my frozen target list, so I did not read it; the brief reports no `[project.scripts]` entry yet — known open, task-76. |

---

## 3. Suspected, not reproduced (budget exhausted; each item is stated with the command that would settle it)

1. **CRLF translation may under-report `characters` on Windows.** `cli.py:90` uses
   `path.read_text(encoding="utf-8")`, and Python's text mode translates `\r\n` → `\n`, so a file
   containing `b"a\r\nb"` would be measured as 3 characters / 2 lines instead of 4 characters.
   Not executed (my probe's scratch-file write into the Windows temp dir was refused with
   `PermissionError`, and the budget was spent). Settle with:
   `python -c "import pathlib;from textmetrics.core import count_characters,count_lines;t=pathlib.Path(r'%TEMP%\crlf.txt');t.write_bytes(b'a\r\nb');s=t.read_text(encoding='utf-8');print(repr(s),count_characters(s),count_lines(s),len(b'a\r\nb'))"`
2. **`count_sentences("Hello world.Goodbye")` may read 1 while R-02 line 42 could be read as 2.**
   `core.py:39` compiles `[.!?]+(?=\s|$)`, so a terminator not followed by whitespace/EOS is not a
   boundary and the string is one sentence; the author's own comment at `core.py:37-38` states
   *'"a.b" is not two sentences'*, so this is a deliberate, documented reading — but R-02's two
   clauses can be read apart, and the pinned case list does not cover it. Settle with:
   `python -c "from textmetrics.core import count_sentences;print(count_sentences('Hello world.Goodbye'))"`
   (I expect 1; the point is that the contract does not pin it — see O-1.)
3. **A UTF-8 BOM would be counted as a character.** `read_text(encoding="utf-8")` keeps `\ufeff`,
   so a BOM-prefixed file reports one extra character and one extra "word". Not executed. Settle
   with the same one-liner shape as (1), on a file written as `b'\xef\xbb\xbfHello'`.

---

## 4. Contract observations (no requirement is violated by the code; the contract text is what I question)

- **O-1 — R-02's two sentence clauses can be read apart.** R-02 line 41 ("counts maximal runs …
  that are followed by whitespace or end-of-string") and line 42 ("text after the last terminator run
  counts as one further sentence") disagree for a string whose terminator is *not* followed by
  whitespace (`"Hello world.Goodbye"`): 1 sentence under line 41, 2 under line 42. The
  implementation follows line 41 and documents it at `core.py:37-38`. The pinned case list (R-02
  lines 32-39) does not cover it. *Suggested contract fix:* add the case to the pinned list rather
  than leave it to the reader.
- **O-2 — R-13's check is a substring scan** — see F-2.
- **O-3 — R-08's quality bar is half-automated.** `test_report.py::test_report_public_functions_are_fully_annotated_and_never_use_any`
  guards the two `report.py` functions; **no test guards the five public functions of `core.py` or
  `cli.main`**. The requirement is satisfied today (my scan found 0 `Any` hits), but a future
  `-> Any` in `core.py` would not be caught by the suite. R-08 itself asks for a grep, not a test, so
  this is not a violation — it is a gap in regression protection.
- **O-4 — the requirement set contradicts itself nowhere.** I compared R-01…R-14 for internal
  inconsistency and found no pair of conflicting statements. The only tensions are O-1 (R-02's
  sentence clauses) and F-2 (R-13's check wording).

---

## 5. What I did NOT check

- **`tests/test_edge_cases.py`** (untracked, 16 702 B, landed 18:40:42 during this review; 49 tests,
  suite 71 → 120). It is outside my frozen target list and owned by the parallel lane; I did not
  read it and I make no claim about it.
- **Branch coverage** — never measured, by me or (per the brief) by the Lead. R-10 is a statement
  threshold only.
- **R-07 / R-11 / R-12 / R-14** — the known-open items assigned to task-76; I did not read
  `pyproject.toml` or `README.md` (outside my target list) and did not create a clean venv or
  install the project.
- **`pyproject.toml`** (pytest configuration) — read only through the brief, not from the file.
- **The installed console script** (`textmetrics --help`) — R-11's check; only `python -m textmetrics --help` was exercised (exit 0, green test).
- **The end-to-end subprocess comparison of the CLI against `report.summarize`** — my probe's
  section E aborted on a `PermissionError` writing the scratch input file into
  `C:\Users\leroy\AppData\Local\Temp`. The equivalence is instead evidenced by two green tests that
  assert the *same* pinned literal (`test_cli.py::test_plain_run_prints_the_pinned_summary_line`,
  via a real subprocess, and `test_report.py::test_summarize_returns_the_pinned_summary_line`) plus
  my in-process comparison on 7 texts (probe section D, drift 0). I did not run the subprocess against
  `report.summarize` in one process.
- **Edge inputs not pinned by the contract**: very large files, UNC paths, paths with spaces and
  non-ASCII names, symlinks, read-only files, files with CRLF (see suspicion 1), BOM (suspicion 3),
  a text file whose content is only terminators (`"..."`, `"!"`), and a text with a terminator
  followed by no whitespace (`"a.b"`). None of these is pinned by R-02, so I record them as
  unpinned rather than as defects.
- **The `.swarm/reports/lab-metrics.md` modification** visible in `git status` — not mine, not read.

---

## 6. Threshold that ended the investigation

**Budget reached.** 15 of the 16 investigation calls were used (plus 1 skill load and 1 scratch-file
write outside the repo; 17 tool calls in total). At that point every in-scope requirement carried a
cited verdict (§2) — the *verdict established* threshold of the global policy was met at the same
call — and the remaining budget was not usable for anything else, because the last call had to
bundle three separate checks (probe re-run, R-08/R-13 token scan, final suite run) and the probe's
own scratch-file write was refused by the sandbox.
