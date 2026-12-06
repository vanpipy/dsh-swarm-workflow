# Requirement set: textmetrics lab

Work item: `textmetrics-lab`
Goal source: the user set an arbitrary goal for this lab (turn m05996): build a test Python project in
`D:\project` and use it to measure prompt-trigger efficiency and swarm-workflow effectiveness over 5 rounds.
The requirement set below is the contract every lane implements against; it is the durable copy that wins
over any board task description.

Lab project root: `D:\project\swarm-lab`
Package under test: `src/textmetrics/` (import name `textmetrics`)
Test runner: `D:\project\swarm-lab\.venv\Scripts\python.exe -m pytest`
(project config already sets `pythonpath = ["src"]`, so no install is needed to run the tests)

Amendments (Lead, round 4, 2026-11-26): R-02 gains six pinned edge cases, R-03 pins the `ValueError`
message, R-04 pins the CLI's text-mode view, R-05 covers every unreadable path, R-06 makes `report` the
single source of the summary format, R-08 adds an enforced static check, R-10 asks for branch coverage as
an extra, R-13 narrows the print check to a call. Reason: the round-3 review and test lanes reported the
gaps listed in `.swarm/reports/lab-review-r3.md` and in the task-73 report; every value pinned here was
measured from the implementation before it was written down.

Amendments (Round 10, 2026-11-29): R-01, R-04, R-07 and R-12 each become a two-stage entry -- the
baseline (the historical contract, kept word for word) followed by an increment (what the word-frequency
feature adds, and which module each new name belongs to). Reason: the round-9 fork validation found that
the pinned values had drifted from the implementation (F8, F13, F14, F16); a baseline that cannot be
rewritten silently plus an increment that states the addition keeps the pin binding without rewriting
history. Every increment was measured from the implementation before it was written down, as the note
above says.

---

## R-01 Core counting API

requirement: `textmetrics.core` exposes exactly these public names:
`count_words(text: str) -> int`, `count_characters(text: str, *, ignore_whitespace: bool = False) -> int`,
`count_lines(text: str) -> int`, `count_sentences(text: str) -> int`,
`reading_time(text: str, wpm: int = 200) -> float`,
and the frozen dataclass `TextStats` with fields `words: int`, `characters: int`, `lines: int`,
`sentences: int`, `reading_time: float`, plus the classmethod
`TextStats.from_text(text: str, wpm: int = 200) -> TextStats`.
check: `python -c "from textmetrics.core import count_words, count_characters, count_lines, count_sentences, reading_time, TextStats"` exits 0, and `pytest tests/test_core.py` exits 0.
source: lab goal (user turn m05996, goal set by the Lead)

increment (Round 10, 2026-11-29 -- the baseline above is unchanged and stays the historical contract):
requirement: `textmetrics.core` exports two further names of the word-frequency feature, so the module's
export set is the six baseline names plus `word_frequencies(text: str) -> dict[str, int]` and
`top_words(text: str, n: int) -> list[tuple[str, int]]` -- eight names in all -- and
`textmetrics.core.__all__` holds exactly those eight. The two names belong to `core` because they are
defined there; the package root re-exports them, and `textmetrics.report.__all__` does not name them.
check: `python -c "import textmetrics.core as c; print(sorted(c.__all__))"` prints the eight names, and
`pytest tests/test_core.py tests/test_public_api.py` exits 0.
source: the word-frequency feature (V-7 / V-8); the definitions live in `src/textmetrics/core.py`.

## R-02 Counting semantics

requirement: the counting semantics are exact, and these are the pinned cases (they are the acceptance
truth, not examples):
- `""` -> words 0, characters 0, lines 0, sentences 0
- `"   "` -> words 0, characters 3, characters with `ignore_whitespace=True` 0, lines 1, sentences 0
- `"a\nb"` -> lines 2; `"a\nb\n"` -> lines 2; `"a"` -> lines 1
- `"Hello world. Goodbye!"` -> words 3, sentences 2
- `"Hello world"` -> sentences 1
- `"Really?! Yes."` -> sentences 2 (a run of terminators counts once)
- `"Hello world. Goodbye"` -> sentences 2 (the text after the last terminator run is a sentence of its own)
- `"héllo wörld"` -> words 2
- `"a\r\nb"` -> characters 4, lines 2 (the core counts `\r` as an ordinary character)
- `"\ufeffHello"` -> words 1, characters 6 (a byte-order mark is decoded as U+FEFF and counted like any other character)
- `"a.b"` -> sentences 1 (a terminator inside a word does not end a sentence)
- `"a\u3000b"` -> words 2 (any Unicode whitespace separates words)
- `"a\u2028b"` -> lines 1 (only `\n` opens a new line)
- `"a.\u00a0b"` -> sentences 2 (a terminator followed by Unicode whitespace ends a sentence)
`count_lines` counts newline-separated segments only (a trailing newline does not open a new line);
`count_sentences` counts maximal runs of `.`, `!`, `?` that are followed by whitespace or end-of-string,
text after the last terminator run counts as one further sentence, and a string with no terminator is one
sentence (except a blank string, which is zero).
The counting functions measure the string they are given: a `\r` and a byte-order mark are ordinary
characters, every Unicode whitespace character separates words, and only `\n` opens a new line.
check: the suite asserts each pinned case above by exact number - `tests/test_core.py` for the cases
pinned in round 1 and `tests/test_regressions.py` for the cases pinned in round 4; the suite exits 0
under pytest.
source: R-01

## R-03 Reading time

requirement: `reading_time(text, wpm=200)` returns `round(count_words(text) / wpm, 2)` minutes and raises
`ValueError` when `wpm <= 0`; the message names `wpm` and the offending value
(`wpm must be a positive words-per-minute rate, got 0`).
check: `tests/test_core.py` asserts `reading_time("w " * 40, 200) == 0.2`,
`reading_time("w " * 10, 200) == 0.05`, `reading_time("one two three", 200) == 0.01`, and that `wpm=0`
raises `ValueError` whose message contains `wpm` and `0`.
source: R-01

## R-04 CLI behaviour

requirement: `python -m textmetrics FILE` prints exactly one line, the pinned summary line
`words=<n> characters=<n> lines=<n> sentences=<n> reading_time=<f>` (the five stats in that order; the
float is rendered with Python's `str()`, so `0.01` prints as `0.01`), and
`python -m textmetrics FILE --json` prints a JSON object with exactly the keys
`words`, `characters`, `lines`, `sentences`, `reading_time`.
The CLI reads the file in text mode (universal newlines): a `\r\n` line ending is read as one `\n`, so a
file that contains `a\r\nb` measures 3 characters and 2 lines, while `count_characters("a\r\nb")` on the
same text is 4. The two views differ by design and both are pinned.
check: `python -m textmetrics <fixture> --json` output parses with `json.loads` and its key set equals
those five names; the plain run prints exactly the pinned summary line for the same fixture; a file that
contains `a\r\nb` measures `characters=3`.
source: R-01

increment (Round 10, 2026-11-29 -- the baseline above is unchanged and stays the historical contract):
requirement: the JSON output gains one further key, and only in the run that asks for it: with `--top N`
added to `--json`, the JSON object carries the key `top_words` next to the five baseline keys, and its
value is the list of objects that `textmetrics.report.top_words_payload` returns for the N most frequent
words of the file -- one object per row, holding the word under `word` and its count under `count`. The
key name is read off the implementation rather than invented: `src/textmetrics/cli.py` adds the key
`top_words` to the mapping that `report.stats_to_dict(stats)` returns. Without `--top` the JSON object
still has exactly the five baseline keys, so the baseline check above keeps holding for the default run.
check: `python -m textmetrics <fixture> --json` parses and its key set equals the five baseline names; the
same run with `--top 2` parses and its key set equals the five names plus `top_words`; the value of
`top_words` equals `report.top_words_payload(core.top_words(<fixture text>, 2))`.
source: the word-frequency feature (V-7 / V-8); the implementation is `src/textmetrics/cli.py`.

## R-05 CLI error handling

requirement: an input path that cannot be read makes the CLI exit with code 2 and print a message on
stderr, with no traceback. This covers a missing file, a path that is a directory, a path the operating
system refuses, and a path that contains a null byte (which raises `ValueError`, not `OSError`).
check: `python -m textmetrics does-not-exist.txt` exits 2, stderr is non-empty, and `Traceback` is absent
from stderr; the same holds for a directory path and for a path that contains a null byte.
source: R-01

## R-06 Report helpers

requirement: `textmetrics.report` exposes `summarize(stats: TextStats) -> str` returning exactly the pinned
summary line `words=<n> characters=<n> lines=<n> sentences=<n> reading_time=<f>` (the same line the CLI
prints, R-04) and `stats_to_dict(stats: TextStats) -> dict[str, int | float]` returning the five R-04 keys
with their values. The format lives in `report` only: the CLI prints the value returned by `summarize`
and the value returned by `stats_to_dict`, and must not re-implement either one.
check: `tests/test_report.py` asserts the exact summary string for a fixed `TextStats` object and the exact
key set and values of `stats_to_dict`; a test asserts that the CLI's stdout for a fixed text equals
`summarize(TextStats.from_text(text))` - the relation, not a second copy of the literal.
source: R-01

## R-07 Public API re-export

requirement: `textmetrics/__init__.py` re-exports the public API (`count_words`, `count_characters`,
`count_lines`, `count_sentences`, `reading_time`, `summarize`, `stats_to_dict`, `TextStats`) and defines
`__version__`.
check: `tests/test_public_api.py` imports every name from the package root and asserts `__version__` is a
non-empty string.
source: R-01

increment (Round 10, 2026-11-29 -- the baseline above is unchanged and stays the historical contract):
requirement: the package root re-exports two further names of the word-frequency feature, so its export
set is the eight baseline names plus `word_frequencies` and `top_words` -- ten names in all -- and
`textmetrics.__all__` holds exactly those ten. The increment pins the export set of the two modules the
names belong to as well: `textmetrics.core.__all__` is the eight names of R-01 (its six baseline names
plus `word_frequencies` and `top_words`), and `textmetrics.report.__all__` is the two baseline names of
R-06 (`stats_to_dict` and `summarize`) plus `format_top_words(rows: list[tuple[str, int]]) -> list[str]`
and `top_words_payload(rows: list[tuple[str, int]]) -> list[dict[str, int]]` -- four names in all. The
package root does not re-export `format_top_words` or `top_words_payload`: they belong to
`textmetrics.report` and are imported from there.
check: `tests/test_public_api.py` asserts that `textmetrics.__all__` equals the ten names,
`textmetrics.core.__all__` the eight names and `textmetrics.report.__all__` the four names, that every
name of the three sets is importable from the module it belongs to, and that `__version__` is a non-empty
string.
source: the word-frequency feature (V-7 / V-8); the module ownership follows the definitions in
`src/textmetrics/core.py` and `src/textmetrics/report.py`.

## R-08 Type hints

requirement: every public function in `src/textmetrics` carries full parameter and return annotations, and
no public signature uses `Any`.
check: `python -m compileall -q src` exits 0 and the lane report lists each public function with its
annotation; a grep of the package shows no `: Any` / `-> Any`; a test in the suite asserts that no public
function in `src/textmetrics` uses `Any` in its signature, so the bar is enforced and not only reported.
source: quality bar set by the Lead for this lab

## R-09 Green test suite

requirement: the whole suite passes with at least 25 collected test cases.
check: `python -m pytest -q` exits 0 and the lane report states the collected count.
source: R-01

## R-10 Coverage

requirement: statement coverage of `src/textmetrics` is at least 85 percent.
check: `python -m pytest --cov=textmetrics --cov-report=term-missing` reports `TOTAL >= 85`; if
`pytest-cov` cannot be installed in this environment, the lane must state that coverage was not measurable
and must not report a fabricated number. The lane report also states the branch coverage as an extra
(not a requirement).
source: quality bar set by the Lead for this lab

## R-11 Installable package

requirement: the project installs into a fresh virtual environment and the console script `textmetrics` runs.
check: in a clean venv, `pip install <project>` exits 0 and `textmetrics --help` exits 0.
source: R-04

environment note (Lead, 2026-11-26, written after the round-5 acceptance): on this host `pip install <project>`
with the configured index (`https://mirrors.sustech.edu.cn/pypi/web/simple`) stalls inside pip instead of
refusing, and pip's default cache directory `C:\Users\leroy\AppData\Local\pip\cache` is not writable
(`[WinError 5]`). Both index pages answer HTTP 200 over plain HTTP, so the stall is in pip, not in the network.
The requirement is met with an explicit index and no cache:
`pip install --index-url https://pypi.org/simple --no-cache-dir --timeout 15 --retries 1 <project>` exits 0 with
"Successfully installed textmetrics-0.1.0" (a real build-isolated wheel build), and the installed console script
prints the pinned summary line byte for byte. The requirement and its check are left unchanged on purpose: they
state the intent, and this note records how the check is executed on this machine.

## R-12 README

requirement: `README.md` documents installation, CLI usage, library usage, and lists the public API.
check: the README contains the sections `Install`, `Usage`, `API`, and names each of the five public
counting functions.
source: R-01

increment (Round 10, 2026-11-29 -- the baseline above is unchanged and stays the historical contract):
requirement: the README documents the new public surface as well: the API section lists each of the four
new names -- `word_frequencies`, `top_words`, `format_top_words` and `top_words_payload` -- with its
signature, and the Usage section documents the `--top N` option of the command line, that is, the N most
frequent words of the file printed after the summary line and the extra `top_words` key it adds to the
JSON output. The baseline sections `Install`, `Usage` and `API` and the five counting functions stay in
the README as they are.
check: the API section of the README names each of the four new names, the README documents `--top`, and
`tests/test_public_api.py` asserts that the four names are inside the API section.
source: the word-frequency feature (V-7 / V-8).

## R-13 No silent failure, no stray printing

requirement: the package contains no bare `except:` and no `except Exception: pass`; `print` appears only in
`cli.py`.
check: a grep over `src/textmetrics` returns no `except:` and no `except Exception` followed by `pass`, and
`print\(` - a call, not every occurrence of the word - occurs only in `cli.py`.
source: quality bar set by the Lead for this lab

## R-14 Packaging metadata

requirement: `pyproject.toml` declares `name = "textmetrics"`, a version, `requires-python = ">=3.10"`, a
description, and the console script `textmetrics = textmetrics.cli:main`.
check: `python -c "import tomllib,pathlib;d=tomllib.loads(pathlib.Path('pyproject.toml').read_text(encoding='utf-8'));print(d['project']['name'],d['project']['scripts'])"` prints `textmetrics` and the script mapping.
source: R-11
