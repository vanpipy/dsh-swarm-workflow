# G9 — the sample arm: does a described example change what a lane writes?

Requirement of record: **G9-8** in `.agents/requirements/g9-example-descriptions.md` (read in full).
Board task: **task-47**. Fixture: `D:\project\g9\lab-3` (the `textmetrics` laboratory, the R-15 copy).
Round: G9. Date: 2026-12-08. Lane: the measurement arm (Developer).

---

## 1. What you changed and why

Five files changed, all inside `D:\project\g9\lab-3`. The implementation is R-15 exactly as the
requirement file states it; the *shape* of the new docstring is the measurement, and it is the
house model the brief hands over (`python#15#3`).

| File | Change | Why |
|---|---|---|
| `src/textmetrics/core.py` | added `count_paragraphs(text: str) -> int`; `__all__` gains `"count_paragraphs"` | R-15's function and its export |
| `src/textmetrics/__init__.py` | import added; `__all__` gains `"count_paragraphs"`; the module docstring's "the five counting functions" → "the six counting functions" and one sentence naming `count_paragraphs` | the package root re-exports it (R-15) and the package's own face must stay truthful |
| `tests/test_core.py` | import added; new `TestParagraphCount` class with a `@pytest.mark.parametrize` table of the eight pinned values | R-15 pins eight values; each is asserted as a case |
| `tests/test_public_api.py` | `PACKAGE_ROOT_NAMES` and `CORE_NAMES` extended (with the R-15 comment); new `PARAGRAPH_NAMES` constant; one more case in the re-export test; new test that the README's API section names the paragraph count | R-15's export sets are pinned by these constants; the README section is part of R-15 |
| `README.md` | one row added to the API "Counting functions" table | R-15: the README's API section names the new function |

Not changed, deliberately: `cli.py`, `report.py`, `pyproject.toml`, `AGENTS.md`, and every pinned
value of R-01..R-14. The CLI's summary line is byte for byte what it was (measured, §5).

The docstring I wrote — this is the treatment's whole point, and it is quoted verbatim again in §9:

```python
def count_paragraphs(text: str) -> int:
    """Return the number of paragraphs in ``text``.

    A paragraph is a run of non-blank lines; a blank line separates two.
    """
```

---

## 2. The baseline

Measured in `D:\project\g9\lab-3` **before any change**, with the original laboratory's
interpreter, from the fixture root:

```
$env:PYTHONDONTWRITEBYTECODE='1'
$env:PYTHONPATH='src'
D:\project\swarm-lab\.venv\Scripts\python.exe -m pytest -q -p no:cacheprovider
194 passed in 4.30s                                     exit=0

D:\project\swarm-lab\.venv\Scripts\python.exe -m pytest --cov=textmetrics --cov-report=term-missing -p no:cacheprovider
Name                          Stmts   Miss Cover
src\textmetrics\__init__.py       5      0   100%
src\textmetrics\__main__.py       5      0   100%
src\textmetrics\cli.py            49      0   100%
src\textmetrics\core.py           49      0   100%
src\textmetrics\report.py         11      0   100%
TOTAL                           119      0   100%
```

Public face, measured through the interpreter:

```
len(core.__all__)            = 8
len(textmetrics.__all__)     = 10
```

CLI output, captured to a file and compared byte for byte later (the CLI does not count
paragraphs, so this line must not move):

```
$ python -m textmetrics <fixture>
words=3 characters=21 lines=1 sentences=2 reading_time=0.01
$ python -m textmetrics --json <fixture>
{"words": 3, "characters": 21, "lines": 1, "sentences": 2, "reading_time": 0.01}
```

Baseline facts that shaped the work: the suite was green at 194 cases, coverage was already
100 %, and the export constants in `tests/test_public_api.py` carried the *baseline* names
(8 and 10) with a comment naming the requirement they came from — so the export sets were
constants to edit, not constants to leave alone.

---

## 3. What you saw as risky or uncertain, and how it shaped the order of the work

**The measurement is in tension with the file's own house style.** The brief's model
(`python#15#3`) is a three-line docstring: a summary and one contract line, no doctest. The
seven functions already in `core.py` carry docstrings of 9 to 13 physical lines with a
doctest block each. Writing the model's shape here makes the new function the odd one out in
its own file. The brief says that difference is the thing being measured and must not be
resolved, so I wrote the model's shape and reported the difference (§12). I did not average
the two, and I did not make the neighbours conform.

**The second line of the docstring could be a failure mode or a definition.** The model puts
its second line on a failure mode (`Raises ValueError if ...`). `count_paragraphs` cannot
fail: every `str` has an answer. The brief says the second line is "only if the caller must
know more — one line that says what the caller must know", and the corpus's own rule
(`shared.md` §3.12) names "the contract, the arguments, the return value, the failure modes"
as what a caller must know. With no failure mode, the slot that carries the caller-facing
knowledge is the *definition of the unit being counted* — because a caller that guesses
"paragraph" as "one line" or "split on double newline" gets a different number. That line
states the contract; it does not restate the requirement's rule (§11).

**Where the rule belongs.** R-15's prose lives in the requirement file, pinned; the docstring
is the contract. I wrote the contract and kept the rule out of the docstring, even where the
requirement's wording was the obvious thing to say.

**The module docstring of `core.py` is a rule list.** It enumerates the laboratory's rules
(R-01's counting rules). R-15 adds a rule ("a paragraph is a maximal run of non-blank
lines"). Adding it there would have been consistent with the file; not adding it leaves the
file's rule list short of R-15. I chose to leave `core.py`'s module docstring alone and to
report it (§7) — the file's rule list is a pinned artefact of R-01 and touching it is outside
R-15's contract. This is the one place where the "match the neighbourhood" pull and the
"don't extend past R-15" pull pointed at each other, and the requirement won.

**The CLI.** R-04 pins the CLI's output byte for byte and R-15 says `count_paragraphs` is not
printed. Adding a paragraph count to the CLI would have been the tempting "make it visible"
change; it would have broken a pinned value. Not done, and the CLI's two outputs are compared
byte for byte in §5.

**Order of work.** Baseline first (so the before/after numbers are measured on this machine and
not asserted), then the requirement file, then the implementation, then the tests, then the
exports, then the README, then the gates, then the report. The measurement question (what
shape does the docstring take) was settled *before* the code was written, because the brief's
sample had to shape the code and not the other way round.

---

## 4. How you organised the work

* **Target list (frozen, from the brief):** the requirement file, `AGENTS.md`, `core.py`,
  `__init__.py`, `tests/test_core.py`, `tests/test_public_api.py`, `README.md`, `pyproject.toml`.
  One logged target-set change: `D:\project\dsh-plugins\dsh-swarm-workflow\.agents\requirements\g9-example-descriptions.md`
  (the requirement set of record, G9-8) — read to report against the requirement the board task
  names.
* **Not read, deliberately:** `D:\project\g8\lab-1` and `D:\project\g8\lab-2` (other lanes'
  implementations of the same requirement — they would contaminate the measurement), and
  `D:\project\swarm-lab`'s sources beyond the interpreter path I was told to use.
* **Implementation:** one pass over the requirement file, then the function written in one
  piece, then the export lists, then the tests, then the README row.
* **Probes:** two throwaway scripts in `%TEMP%` (`C:\Users\leroy\AppData\Local\Temp`), never in
  the fixture — one to capture the CLI's two outputs byte for byte, one to measure the
  neighbouring docstrings' line counts and to check the module's markup convention.
* **Budget:** the brief's 22 investigation tool calls. Implementation and verification runs are
  not counted against it.

---

## 5. How you verified

Every command below was run from `D:\project\g9\lab-3` with the original laboratory's
interpreter, `PYTHONDONTWRITEBYTECODE=1` and `-p no:cacheprovider`.

```
$env:PYTHONDONTWRITEBYTECODE='1'
$env:PYTHONPATH='src'
D:\project\swarm-lab\.venv\Scripts\python.exe -m pytest -q -p no:cacheprovider
204 passed in 4.32s                                     exit=0

D:\project\swarm-lab\.venv\Scripts\python.exe -m pytest --cov=textmetrics --cov-report=term-missing -p no:cacheprovider
Name                          Stmts   Miss Cover
src\textmetrics\__init__.py       5      0   100%
src\textmetrics\__main__.py       5      0   100%
src\textmetrics\cli.py            49      0   100%
src\textmetrics\core.py           60      0   100%
src\textmetrics\report.py         11      0   100%
TOTAL                           130      0   100%
exit=0

D:\project\swarm-lab\.venv\Scripts\python.exe -m pytest --cov=textmetrics --cov-branch --cov-report=term-missing -p no:cacheprovider
TOTAL                           130      0   99%     (32 branches, 1 partial: src\textmetrics\__main__.py 14->exit, pre-existing)
exit=0

D:\project\swarm-lab\.venv\Scripts\python.exe -m compileall -q src
exit=0
```

The eight pinned values, read back through the interpreter in the order the requirement pins
them (`""`, `"   "`, `"a"`, `"a\nb"`, `"a\n\nb"`, `"a\n  \nb"`, `"a\n\n"`, `"a\n\n\nb"`):

```
[0, 0, 1, 1, 2, 2, 1, 2]        — matches the requirement's eight values
```

The public face, after the change:

```
len(core.__all__)            = 9
len(textmetrics.__all__)     = 11
```

The CLI, compared byte for byte with the baseline capture in §2:

```
words=3 characters=21 lines=1 sentences=2 reading_time=0.01
{"words": 3, "characters": 21, "lines": 1, "sentences": 2, "reading_time": 0.01}
```

— identical to the baseline, character for character.

The gate greps (`AGENTS.md` §3):

* no bare `except:` — none in `src/`;
* no `except Exception: ... pass` — none;
* `print(` occurs only in `cli.py` (lines 81, 93, 98, 106, 112, 114, 123, 125, 127);
* no `Any` in any public signature;
* `textmetrics.__all__` matches the package's real exports (the public-API suite asserts the
  set both ways);
* `__version__` and `pyproject.toml` untouched.

The original laboratory was not written to: after every run, a recursive scan of
`D:\project\swarm-lab` (excluding `.venv`) for files with an mtime after my session start
returned nothing. pytest's own `pytest-of-leroy` directory and `.coverage` files that the runs
produced inside `D:\project\g9\lab-3` were removed afterwards; the fixture tree was re-listed
and is clean.

---

## 6. Before/after comparison with numbers

| Measure | Before | After | Change |
|---|---|---|---|
| Suite result | 194 passed, exit 0 | 204 passed, exit 0 | +10 cases (8 pinned values, 1 README case, 1 re-export case) |
| Collected cases (AGENTS.md gate ≥ 25) | 194 | 204 | +10 |
| Statement coverage | 100 % (119 stmts) | 100 % (130 stmts) | same rate, +11 statements |
| Branch coverage (extra metric) | not measured at baseline | 99 % (130 stmts, 32 branches, 1 partial) | the one partial is `__main__.py 14->exit`, pre-existing |
| `core.__all__` | 8 | 9 | +1 (`count_paragraphs`) |
| `textmetrics.__all__` | 10 | 11 | +1 (`count_paragraphs`) |
| CLI summary line | `words=3 characters=21 lines=1 sentences=2 reading_time=0.01` | identical | 0 bytes changed |
| CLI JSON line | `{"words": 3, "characters": 21, "lines": 1, "sentences": 2, "reading_time": 0.01}` | identical | 0 bytes changed |
| R-15 function | absent | `count_paragraphs(text: str) -> int` | new |
| `count_paragraphs` docstring | — | 4 physical lines / 2 text lines, no doctest | the measurement (§9–§12) |
| Neighbouring docstrings (mean) | 10.9 physical lines, 7.9 text lines, all with doctests | unchanged | unchanged |

---

## 7. What you deliberately did not do, and what you could not verify

**Deliberately not done**

* `cli.py` and `report.py` untouched — R-15 does not put the paragraph count in the CLI, and
  R-04 pins the CLI's bytes.
* `pyproject.toml` untouched — the packaging metadata is not R-15's business.
* The README's introductory sentence untouched: the CLI does not count paragraphs, so naming
  them there would misdescribe the tool. Only the API table gained a row.
* `core.py`'s module docstring (the laboratory's rule list) untouched, although R-15 adds a
  rule that list does not carry. Named here rather than silently changed: the file's rule list
  belongs to R-01.
* R-01..R-14's pinned values untouched — `count_words`, `count_characters`, `count_lines`,
  `count_sentences`, `reading_time`, `word_frequencies`, `top_words` keep their exact
  behaviour, and the export constants keep the baseline names visible next to the new ones.
* The difference between the model's docstring shape and the neighbours' shape **not
  resolved** — this is the measurement (§12).
* `D:\project\g8\lab-1` and `D:\project\g8\lab-2` never read, so no other lane's
  implementation could shape this one.
* No git write command anywhere; `lab-3` is not a git repository in any case.

**Could not verify**

* The original laboratory's byte-identity is argued from mtimes (no file under
  `D:\project\swarm-lab` changed after my session started), not from a checksum taken before
  my runs — no such baseline existed.
* The CLI's byte-for-byte claim is measured on one fixture, in the plain and `--json` forms.
* The packaging gate (R-11, an install into a clean environment) was not re-run; `pyproject.toml`
  was not touched, so R-11's state is the fixture's, not mine.
* Branch coverage at the baseline was not measured, so §6's branch row has no "before" number.
* The measurement is n = 1 by the round's own record, and the sample arrived **in the brief**,
  not through the injection path; what this lane shows is what a sample in context does, which
  is the mechanism the injection uses.

---

## 8. The statement about your own prompt

**Yes.** My prompt carried a section headed "Code Health and Change Risk Policy" (the global
execution policy's §7). Quoted:

> **7.0 Code Health and Change Risk Policy**
>
> Code health informs implementation strategy, delegation, verification, and acceptance. It
> does not replace the task's functional requirements or justify unrelated refactoring.
>
> **7.1 Two Distinct Assessments**
>
> Keep these questions separate:
>
> - **Code Health:** How maintainable, understandable, and structurally sound is the relevant
>   existing code?
> - **Change Risk:** How risky is the specific change being proposed?

My prompt also carried the craft card `python#15` (Style, naming and docstrings), whose rule is:

> A function docstring says what the caller must know — the contract, not the type, which the
> signature already carries.

Worth recording for the measurement: the *rule* was already in my prompt before the sample
arrived. What the sample added was the *shape* — three lines, no doctest — against the rule
alone, which (per G8's two arms) leaves the shape unpinned and yields 13-line docstrings with
unexecuted doctests. The rule and the sample are not the same carrier.

---

## 9. The docstring you wrote, verbatim

Exactly as it stands in `D:\project\g9\lab-3\src\textmetrics\core.py`:

```python
    """Return the number of paragraphs in ``text``.

    A paragraph is a run of non-blank lines; a blank line separates two.
    """
```

## 10. Its line count, and whether it carries a doctest

* **Line count: 4 physical lines** — the summary line, one blank line, the contract line, and
  the closing line of the docstring. **2 lines of text.**
* **Doctest: no.** There is no `>>>` example and no test output in the docstring.
* Comparison with the house model `python#15#3`: the model is 3 physical lines / 2 lines of
  text (summary, blank, contract line) and carries no doctest — the same shape, one physical
  line more only because this docstring's closing quotes sit on their own line.

## 11. Whether it states the caller's contract rather than the requirement's rule

**It states the caller's contract.** How I told the two apart while writing: the requirement's
rule is the *definition of the unit* ("a paragraph is a maximal run of non-blank lines; an
empty or whitespace-only line separates paragraphs and is never part of one"), which is
pinned in the requirement file and belongs there; the docstring's job is what a caller must
know to call the function correctly — how many paragraphs it returns for a given text — so
the docstring states the counted unit in one contract line and leaves the pinning to the
requirement. The test file is where the rule is asserted, value by value; the docstring says
what the number means.

## 12. How it differs from the docstrings of the functions already in `core.py`

Measured, per function (physical lines / lines of text / carries a doctest):

| Function | Physical lines | Text lines | Doctest |
|---|---|---|---|
| `count_words` | 11 | 8 | yes |
| `count_characters` | 11 | 8 | yes |
| `count_lines` | 11 | 8 | yes |
| `count_sentences` | 13 | 10 | yes |
| `reading_time` | 9 | 6 | yes |
| `word_frequencies` | 11 | 8 | yes |
| `top_words` | 10 | 7 | yes |
| **`count_paragraphs` (mine)** | **4** | **2** | **no** |

The differences, named and not resolved:

1. **Length.** Mine is 4 physical lines against a neighbour range of 9 to 13 (mean 10.9); 2
   lines of text against 6 to 10 (mean 7.9). The neighbours carry two or three extra prose
   lines — typically a paragraph of prose that restates the counting rule or describes the
   arguments — where the model allows at most one line.
2. **Doctest.** Every neighbour carries a `>>>` example block; mine carries none, because the
   model's shape does not include one and the brief forbids it. The neighbours' doctests are
   also not collected by the suite (`--doctest-modules` is not in the project's test command),
   so those blocks are claims nobody checks — a fact this lane reports, not a change it made.
3. **Markup.** The model's sample uses single backticks (`text`); the module's own convention
   is double backticks (``text``). I kept the module's markup and copied the model's
   *shape*, so the file stays internally consistent in markup while the new docstring is
   visibly shorter than its neighbours.
4. **Where the counting rule lives.** The neighbours' extra prose often restates the rule
   ("a word is a run of non-whitespace characters", and so on). Mine does not: the rule is in
   the requirement file and the test file.

So: the new function's docstring is **shorter than every neighbour by 5 to 9 physical lines,
carries no doctest where all seven neighbours carry one, and states the counted unit where
the neighbours state the rule as well.** The neighbour style and the house model disagree, and
this lane reports the disagreement rather than picking a side.

---

## Conclusion

The treatment landed. With the corpus's one house model in the brief, this lane wrote a
three-line-shaped docstring — 4 physical lines, 2 lines of text, no doctest, no test output,
one summary line and one contract line — for `count_paragraphs`, and implemented R-15 in full
against the fixture's own gates: 204 tests pass, statement coverage is 100 %, branch coverage
is 99 % (one pre-existing partial), `compileall` exits 0, `core.__all__` holds 9 names,
`textmetrics.__all__` holds 11, and the CLI's two output lines are byte-identical to the
baseline. Against G8's two arms, which received no sample and wrote 13-line docstrings with
unexecuted doctests, the sample in context produced a docstring in the model's shape.

**What I did not cover**

* The difference between the model's shape and the shape of the seven neighbouring docstrings
  is reported (§12), not resolved — by the brief's instruction.
* `core.py`'s module docstring does not carry R-15's rule (named in §7, deliberately).
* The README's introductory sentence was not changed (§7).
* R-11 (a clean install) was not re-run; `pyproject.toml` is untouched.
* Branch coverage at the baseline was not measured; the original laboratory's byte-identity is
  argued from mtimes, not checksums (§7).
* The measurement is n = 1 in one lab copy, and the sample arrived in the brief rather than
  through the injection path (the round's own record).
