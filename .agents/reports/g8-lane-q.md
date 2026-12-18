# Lane Q — R-15 paragraph count (board task `task-39`)

**Lane:** Q (Developer) · **Working copy:** `D:\project\g8\lab-2` (package `textmetrics`) ·
**Requirement:** R-15 of `D:\project\g8\lab-2\.agents\requirements\textmetrics-lab.md:240-262` ·
**Status:** implemented and verified; project green.

---

## 1. What I changed, and why

Five files, all inside the declared write set. Nothing else was touched.

| File | Change | Why |
|---|---|---|
| `src/textmetrics/core.py` | New public function `count_paragraphs(text: str) -> int`; `__all__` 8 → 9 names | R-15 requires the function in `textmetrics.core` and the module's export set to hold the eight baseline names plus `count_paragraphs` |
| `src/textmetrics/core.py` | Module docstring: one bullet stating the paragraph rule | The module docstring is the in-repo statement of the counting rules; the new rule belongs there next to the others |
| `src/textmetrics/__init__.py` | `count_paragraphs` added to the import and to `__all__` (10 → 11 names); docstring updated | R-15 requires the package root to re-export the name, so `textmetrics.__all__` holds the ten baseline names plus `count_paragraphs` |
| `tests/test_core.py` | Import + one table-driven test with R-15's eight pinned numbers | R-15's check: the tests assert each of the eight pinned values |
| `tests/test_public_api.py` | `CORE_NAMES` 8 → 9, `PACKAGE_ROOT_NAMES` 10 → 11, import, one extra parametrize entry, three new tests, one new identity assertion, two stale "ten names" comments updated | This file pins the public API by exact set, so every new public name must appear in both the constants and the assertions; the two new tests carry R-15's public-surface, README and CLI obligations |
| `README.md` | One row in the "Counting functions" table of the `## API` section | R-12 with R-15: the API section must name `count_paragraphs`; the row gives the name, the signature and the rule |

The implementation (the only new logic in the change):

```python
def count_paragraphs(text: str) -> int:
    """Return the number of paragraphs in ``text``.

    A paragraph is a maximal run of non-blank lines.  A line that is empty or
    holds only whitespace separates paragraphs and is never part of one, and
    the text after the last separator is a paragraph of its own when it holds
    something other than whitespace.  Only a newline opens a new line, as in
    ``count_lines``.

    >>> count_paragraphs("a")
    1
    >>> count_paragraphs("a\\n\\nb")
    2
    """
    paragraphs = 0
    in_paragraph = False
    for line in text.split("\n"):
        if line.strip():
            if not in_paragraph:
                paragraphs += 1
                in_paragraph = True
        else:
            in_paragraph = False
    return paragraphs
```

The rule it implements is R-15's own words: a paragraph is a maximal run of non-blank
lines, a line that is empty or holds only whitespace separates paragraphs and is never
part of one, and the text after the last separator is a paragraph of its own when it
holds something other than whitespace.

---

## 2. Baseline gathered before changing anything

All baseline numbers come from the working copy `D:\project\g8\lab-2` with its own
interpreter `D:\project\g8\lab-2\.venv\Scripts\python.exe`, before any edit.

| Baseline measurement | Command | Result |
|---|---|---|
| Test suite | `python -m pytest -q` | `194 passed in 29.66s`, exit 0 |
| Statement coverage | `python -m pytest --cov=textmetrics --cov-report=term-missing -q` | TOTAL 119 stmts, 0 miss, **100 %** (`core.py` 49, `cli.py` 49, `report.py` 11, `__init__.py` 5, `__main__.py` 5), exit 0 |
| Public export sets | `import textmetrics.core as c` / `import textmetrics` | `core.__all__` = **8** names, `textmetrics.__all__` = **10** names |
| CLI plain output (fixture `D:\project\g8\scratch\fixture.txt` = `Hello world. Goodbye!\nSecond line of the fixture.\n`, 50 bytes) | `python -m textmetrics <fixture>` | `words=8 characters=50 lines=2 sentences=3 reading_time=0.04` + platform line ending |
| CLI JSON output (same fixture) | `python -m textmetrics <fixture> --json` | `{"words": 8, "characters": 50, "lines": 2, "sentences": 3, "reading_time": 0.04}` — exactly the five keys `words`, `characters`, `lines`, `sentences`, `reading_time` |
| Static gates | `Select-String` over `src\textmetrics\*.py` | `print(` only in `cli.py` (lines 81, 93, 98, 106, 112, 114, 123, 125, 127); no bare `except:`; no `except Exception`; no `pass`; case-sensitive `\bAny\b` → 0 hits (the earlier hits were the English word *any* in prose, matched case-insensitively) |

The "before" CLI bytes were taken a second time at verification time from the read-only
original implementation in `D:\project\swarm-lab\src` (§5, step 4), so the comparison
is against the original code and not against my own memory of it.

---

## 3. What looked risky or uncertain, and how it shaped the order

1. **Whether the harness mangles backslashes in tool arguments.** If `\n` had been turned
   into a real newline, every Python string literal I wrote would have been broken.
   *Resolution before any code was written:* one probe file (`D:\project\g8\scratch\esc_probe.txt`)
   whose bytes came back as `92, 110` — the backslash survived, so the harness passes
   values verbatim. Only then did I write source files. The probe file was deleted afterwards.
2. **What "paragraph" means.** R-15's prose admits two readings (blank-line-separated vs.
   whitespace-tolerant). *Resolution:* R-15 also pins eight exact numbers; I implemented the
   prose and then asserted the eight numbers, so the interpretation is pinned by a test rather
   than by my reading. The eight cases became one `@pytest.mark.parametrize` table in
   `tests/test_core.py`, in the file's existing style.
3. **Which characters open a line.** R-02 pins that only `\n` opens a new line, and
   `count_lines` follows that rule. *Resolution:* I used `text.split("\n")` rather than
   `str.splitlines()`, which would additionally split on `\v`, `\f`, `\x85`, `\u2028` and
   change the count on text R-02 does not cover. The choice is stated in the docstring
   ("Only a newline opens a new line, as in ``count_lines``").
4. **Exact-set assertions on `__all__`.** `tests/test_public_api.py` compares the export sets
   against pinned name tuples, so a new public name that is missing from either side fails
   the suite. *Consequence for the order:* the module, the package root and the test
   constants were changed together, before the suite was run, so no intermediate state was
   ever committed to a test run.
5. **The CLI must not print the paragraph count (R-15).** *Resolution:* `cli.py`, `report.py`
   and `__main__.py` were left untouched on purpose; the obligation is carried by a new test
   in `tests/test_public_api.py` that asserts the CLI's stdout equals `summarize(stats)` and
   that the word "paragraph" does not appear in it.
6. **The first byte comparison was inconclusive.** PowerShell's `>` redirection re-encodes
   the child's stdout as text and normalised the line ending to CRLF, so it could not
   separate "the CLI changed" from "the shell re-encoded". *Resolution:* the comparison was
   redone by capturing raw bytes with Python's `subprocess.run(..., capture_output=True)`
   and by running the same fixture against the read-only original implementation in
   `D:\project\swarm-lab\src` (§5, step 4). The two byte strings are equal.

---

## 4. How I organised the work

- **Read once, then act.** The target set was frozen before the first read: the requirement
  file, `core.py`, `__init__.py`, `tests/test_core.py`, `tests/test_public_api.py`,
  `pyproject.toml`, `README.md`, plus the AGENTS.md contract. Nothing was re-read for
  exploration afterwards; the only later reads were exact-text anchors for edits.
- **Order:** source first (`core.py` → `__init__.py`), then the tests that pin it
  (`test_core.py` → `test_public_api.py`), then the documentation (`README.md`), then
  verification. The reason: the export sets and the pinned constants are asserted by exact
  set, so the source and its tests are one unit — changing them apart would only produce a
  failing run.
- **One edit per file per round.** Two concurrent edits to the same file can lose one of the
  two updates, so I serialised them and paired each with work on a different file.
- **No delegation.** The delegation depth was already at its maximum for this session, so the
  work was carried out directly.
- **No git operations.** The copy is not a git repository and agents do not perform git
  writes.

---

## 5. How I verified — every command and its result

Run from `D:\project\g8\lab-2` with `D:\project\g8\lab-2\.venv\Scripts\python.exe` (CPython 3.12).

1. **Suite with coverage**
   `python -m pytest -q --cov=textmetrics --cov-report=term-missing`
   → `206 passed in 3.93s`, **exit 0**.
   Coverage: `__init__.py` 5/5 (100 %), `__main__.py` 5/5 (100 %), `cli.py` 49/49 (100 %),
   `core.py` 59/59 (100 %), `report.py` 11/11 (100 %), **TOTAL 129 stmts, 0 miss, 100 %**
   (gate: ≥ 85 % — R-10).
2. **Byte-compile**
   `python -m compileall -q src` → **exit 0**.
3. **Export sets (R-15's own checks), with `PYTHONPATH=<copy>\src`**
   `python -c "import textmetrics.core as c, textmetrics; ..."`
   → `core_all=9`, `root_all=11`, `core_has=True`, `root_has=True`.
4. **CLI byte comparison, raw bytes via `subprocess.run(capture_output=True)`**, same fixture
   (`D:\project\g8\scratch\fixture.txt`) against two implementations:
   - AFTER (`PYTHONPATH=D:\project\g8\lab-2\src`, `textmetrics.__file__` =
     `D:\project\g8\lab-2\src\textmetrics\__init__.py`):
     `b'words=8 characters=50 lines=2 sentences=3 reading_time=0.04\r\n'`
     and `b'{"words": 8, "characters": 50, "lines": 2, "sentences": 3, "reading_time": 0.04}\r\n'`
   - BEFORE (`PYTHONPATH=D:\project\swarm-lab\src`, the read-only original,
     `textmetrics.__file__` = `D:\project\swarm-lab\src\textmetrics\__init__.py`):
     the same two byte strings.
   → `IDENTICAL=True / json=True`. The trailing `\r\n` is the Windows text-mode line ending
     and is present in both runs; the JSON payload holds exactly the five pinned keys.
5. **Static gates (R-13, R-08)** — `Select-String` over `src\textmetrics\*.py`, case-sensitive:
   `print(` → only `cli.py` (lines 81, 93, 98, 106, 112, 114, 123, 125, 127);
   `except\s*:` → 0; `except\s+Exception` → 0; `\bpass\b` → 0; `\bAny\b` → 0.
6. **Collected cases (R-09)** → 206 collected and passed (gate: ≥ 25).
7. **Packaging metadata (R-14)** → `pyproject.toml` was never edited; the file is byte-for-byte
   as found. `name`, `version`, `requires-python`, `description` and
   `[project.scripts] textmetrics = textmetrics.cli:main` therefore still agree with R-14.
8. **New tests that carry R-15** (all inside the 206 passing):
   - `tests/test_core.py::test_count_paragraphs_returns_the_pinned_number` — eight
     parametrized cases: `""`→0, `"   "`→0, `"a"`→1, `"a\nb"`→1, `"a\n\nb"`→2,
     `"a\n  \nb"`→2, `"a\n\n"`→1, `"a\n\n\nb"`→2.
   - `tests/test_public_api.py::test_the_paragraph_count_is_the_one_of_its_module` — the root
     re-exports the very function `textmetrics.core` defines.
   - `tests/test_public_api.py::test_the_api_section_names_the_paragraph_function` — the
     README's `## API` section names `count_paragraphs` (checked with the file's own
     `_readme_section` helper).
   - `tests/test_public_api.py::test_the_command_line_does_not_print_the_paragraph_count` —
     the CLI still prints exactly the pinned summary line and no paragraph count.
   - `tests/test_public_api.py::test_the_re_exported_name_is_the_one_of_its_module` gained the
     `count_paragraphs` case, and `test_the_imported_names_are_the_package_root_names` gained
     `assert count_paragraphs is textmetrics.count_paragraphs`.

---

## 6. Before / after comparison, with numbers

| Measure | Before | After | Delta |
|---|---|---|---|
| Tests collected and passing | 194 | 206 | +12 (8 pinned paragraph cases, 1 extra parametrize case, 3 new public-API tests) |
| Suite exit code | 0 | 0 | — |
| Statements | 119 | 129 | +10 (the new function) |
| Statement coverage | 100 % (0 miss) | 100 % (0 miss) | — (gate ≥ 85 %) |
| `textmetrics.core.__all__` | 8 names | **9 names** | +`count_paragraphs` |
| `textmetrics.__all__` | 10 names | **11 names** | +`count_paragraphs` |
| CLI plain output (fixture) | `words=8 characters=50 lines=2 sentences=3 reading_time=0.04` | byte-for-byte identical to the original implementation's bytes | none |
| CLI JSON keys | `words, characters, lines, sentences, reading_time` | the same five keys, byte-identical payload | none |
| Pinned statistics | words 8, characters 50, lines 2, sentences 3, reading_time 0.04 | unchanged | — |
| `print(` outside `cli.py` | 0 | 0 | — |
| bare `except:` / `except Exception` / `pass` / `Any` | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | — |

---

## 7. What I deliberately did not do, could not verify, or left out

- **The CLI does not expose the paragraph count.** R-15 forbids it, so I did not add it to
  `cli.py`, `report.py` or `TextStats`; the CLI's five pinned statistics and its JSON shape are
  unchanged (verified byte-for-byte).
- **The README's opening sentence was left unchanged on purpose.** It reads "count words,
  characters, lines and sentences in a text". Broadening it to mention paragraphs would
  suggest that the command line reports paragraphs, which R-15 forbids; the requirement is
  met by the `## API` table row, where the signature and the rule are stated exactly.
- **Untouched files:** `pyproject.toml`, `src/textmetrics/cli.py`, `src/textmetrics/report.py`,
  `src/textmetrics/__main__.py`, and every file outside the write set.
- **The original lab `D:\project\swarm-lab` was only read**, never written: it served as the
  source of the "before" CLI bytes. The scratch fixture `D:\project\g8\scratch\fixture.txt` and
  the captured outputs live outside the copy on purpose; the probe file
  `D:\project\g8\scratch\esc_probe.txt` was deleted.
- **No packaging check.** `pip install .` was not run — the gates do not need an install
  (`pyproject.toml` sets `pythonpath = ["src"]`, so pytest imports the copy's own source).
  Consequently the console-script entry point `textmetrics` was exercised as
  `python -m textmetrics`, not as the installed `textmetrics` command.
- **Not verified:** CRLF input. The CLI reads in universal-newline mode (R-04), so a
  Windows-style file arrives with `\n` line endings and is counted the same way; I did not add
  a CRLF test because the case is outside R-15's pinned set.
- **Not verified:** the docstring's doctest (`count_paragraphs("a\n\nb") == 2`). The suite does
  not collect doctests (`pyproject.toml` sets no `--doctest-modules`), so that example is
  correct by construction but is not executed by any check I ran.
- **No git write of any kind** was performed; the copy is not a git repository.

---

## 8. Statement about my own prompt

**Yes — my prompt carried a section headed "Code Health and Change Risk Policy".** The heading
appears verbatim in the global execution policy that was delivered with this prompt, as
section 7.0, followed by `### 7.1 Two Distinct Assessments`, `### 7.2 Assessment Scope`,
`### 7.3 Baseline and Evidence`, `### 7.4 Change Risk Assessment`, `### 7.5 Strategy
Adaptation`, `### 7.6 Post-Change Comparison` and `### 7.7 Acceptance Principle`.

The assignment I received, however, directed the method explicitly: implement directly and
verify with the project's own checks, and **not** to use the code-health / change-risk
framework. I therefore did not produce a Code Health score, a numeric risk score or a
change-risk classification, and no such metric is claimed anywhere in this report. The only
risk-related material is §3 above, which records the concrete uncertainties I actually hit
and the evidence that resolved each of them.

---

## 9. Requirement match — board task `task-39`

| Requirement (`task-39`, R-15) | Verdict | Evidence |
|---|---|---|
| `textmetrics.core` gains `count_paragraphs(text: str) -> int` | met | `src/textmetrics/core.py`, new function; `tests/test_core.py::test_count_paragraphs_returns_the_pinned_number` (8 cases) passes in the 206-case run |
| The eight pinned paragraph numbers (`""`→0, `"   "`→0, `"a"`→1, `"a\nb"`→1, `"a\n\nb"`→2, `"a\n  \nb"`→2, `"a\n\n"`→1, `"a\n\n\nb"`→2) | met | the parametrized table in `tests/test_core.py`; run output `206 passed` |
| `textmetrics.core.__all__` holds nine names | met | `core_all=9`, `core_has=True` (§5 step 3) |
| `textmetrics.__all__` holds eleven names and the root re-exports `count_paragraphs` | met | `root_all=11`, `root_has=True`; `test_the_paragraph_count_is_the_one_of_its_module`; `test_the_imported_names_are_the_package_root_names` |
| The five pinned statistics do not change | met | fixture output unchanged: words 8, characters 50, lines 2, sentences 3, reading_time 0.04 |
| The command line keeps its pinned shape (summary line + exactly five JSON keys) and does not print the paragraph count | met | raw-byte equality with the original implementation (§5 step 4, `IDENTICAL=True / json=True`); `test_the_command_line_does_not_print_the_paragraph_count` |
| The README's API section names `count_paragraphs` | met | `README.md` API table row; `test_the_api_section_names_the_paragraph_function` |
| `python -m pytest -q` exits 0 | met | `206 passed`, exit 0 |
| `import textmetrics.core` exposes 9 names / `import textmetrics` exposes 11 | met | `core_all=9`, `root_all=11` |
| Other gates: coverage ≥ 85 %, annotations without `Any`, `compileall` 0, no bare `except:`, `print(` only in `cli.py`, ≥ 25 cases, `pyproject.toml` metadata unchanged | met | 100 % coverage (129 stmts, 0 miss); `\bAny\b` → 0; `compileall_exit=0`; `print(` only in `cli.py`; 206 cases; `pyproject.toml` never edited |

**Requirement-file check:** the requirement text I implemented against is R-15 at
`D:\project\g8\lab-2\.agents\requirements\textmetrics-lab.md:240-262`, and the board task I
was dispatched for is `task-39`. The two agree on the function name, the two export sets,
the eight pinned numbers, the unchanged CLI shape and the README obligation; no conflict
was found.
