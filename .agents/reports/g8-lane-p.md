# G8 lane P — requirement R-15 (`count_paragraphs`)

**Board task:** `task-38` (read at revision 1; the requirement text is the durable copy
`D:\project\g8\lab-1\.agents\requirements\textmetrics-lab.md:240-261`, R-15).
**Working copy:** `D:\project\g8\lab-1` (the read-only original `D:\project\swarm-lab` was not touched).
**Interpreter used:** `D:\project\g8\lab-1\.venv\Scripts\python.exe` (CPython 3.12) — the copy's own
interpreter; the `AGENTS.md` path `D:\project\swarm-lab\.venv\...` points at the original lab, which is
outside this lane's write scope.
**Date:** 2026-12-08.

---

## 1. What changed and why

R-15 adds one public name to the counting surface: `count_paragraphs(text: str) -> int`, the number of
paragraphs in a text, where **a paragraph is a maximal run of non-blank lines** — a line that is empty or
holds only whitespace separates paragraphs and is never part of one, and the text after the last separator
is a paragraph of its own when it holds something other than whitespace.

Files changed (the complete write set):

| File | Change |
|------|--------|
| `src/textmetrics/core.py` | New function `count_paragraphs`; `core.__all__` gained `"count_paragraphs"` (now **9** names); module docstring states the paragraph rule and its source (R-15). |
| `src/textmetrics/__init__.py` | Root re-exports `count_paragraphs`; `textmetrics.__all__` now **11** names; the docstring's "five counting functions" was generalised to "the counting functions" so the sentence cannot go stale. |
| `tests/test_core.py` | New table-driven test `test_count_paragraphs_returns_the_pinned_number` covering all eight pinned cases. |
| `tests/test_public_api.py` | `CORE_NAMES` gained `"count_paragraphs"` (exact-set check, now 9); `PACKAGE_ROOT_NAMES` gained it (exact-set check, now 11); the "the package root re-exports the name" parametrisation gained a `("count_paragraphs", core)` case; new test `test_the_api_section_names_count_paragraphs_with_its_signature`. |
| `README.md` | API table gained the row `count_paragraphs(text: str) -> int`; the intro now lists paragraphs among the counted units; one sentence states that the CLI prints only the five summary statistics, so the paragraph count is a library-only value. |

**Why this shape:** the five existing statistics, the pinned summary line, the JSON key set and the CLI
behaviour are deliberately untouched — R-15 is an *additive* widening of the export surface, and R-04/R-06
are pinned values that must not drift. The function lives in `core` next to the other counters, is pure
(no I/O, no state, no dependency), and is re-exported from the package root so `from textmetrics import
count_paragraphs` works like every other public name.

Implementation (in `src/textmetrics/core.py`, placed after `count_sentences`):

```python
def count_paragraphs(text: str) -> int:
    paragraphs = 0
    # A paragraph opens at the first non-blank line after a blank one, and at
    # the first line of the text: the flag starts open, so a text that starts
    # with a paragraph counts it.
    opens_paragraph = True
    for line in text.split("\n"):
        if line.strip():
            if opens_paragraph:
                paragraphs += 1
            opens_paragraph = False
        else:
            opens_paragraph = True
    return paragraphs
```

---

## 2. Baseline gathered before changing anything

| Check | Command | Baseline result |
|-------|---------|-----------------|
| Test suite | `python -m pytest -q` | `194 passed in 34.17s`, exit 0 |
| Coverage | `pytest --cov=textmetrics --cov-report=term-missing -q` | TOTAL **119** stmts, 0 miss, **100 %** (`__init__.py` 5, `__main__.py` 5, `cli.py` 49, `core.py` 49, `report.py` 11 — every file 100 %) |
| Byte-compile | `python -m compileall -q src` | exit 0 |
| Export sets | `PYTHONPATH=src python -c "import textmetrics.core as c; …"` | `core.__all__` = 8, `textmetrics.__all__` = 10, `report.__all__` = 4 |
| R-08 (no `Any` in public signatures) | case-sensitive grep `\bAny\b` over `src\textmetrics\*.py` | no hits (a case-*insensitive* run only matched the English word "any" in three core.py docstrings — not a type) |
| R-13 | grep `print(`, `except\s*:`, `except Exception` over `src\textmetrics\*.py` | `print(` only in `cli.py` (lines 81, 93, 98, 106, 112, 114, 123, 125, 127); no bare `except:`; no `except Exception` |
| Pre-existing state | grep `paragraph` over the whole copy | zero hits — R-15 was genuinely new work, not a rename of something already present |
| R-12 (README) | read of `README.md` | sections `Install`, `Usage`, `API` present; every existing "five" refers to the five CLI statistics, which R-15 does not change — so no stale count was introduced |

---

## 3. What looked risky or uncertain, and how it shaped the order of work

1. **Where "paragraph" is delimited.** The requirement pins *non-blank* lines as the separator, so a
   whitespace-only line must separate paragraphs. The obvious implementation (`text.split("\n\n")`) is
   **wrong** for `"a\n  \nb"`. This was the one genuinely ambiguous point, so the pinned case list was
   written *before* the implementation and the implementation was written against the list, not against a
   guess. Order: cases → implementation → falsification proof (see §5).
2. **Whether the new name changes the pinned export sets.** R-01 and R-07 pin exact sets, so a naive
   "add a name" would break those requirement tests. The sets were therefore edited *together with* the
   re-export, and the exact-set assertions in `tests/test_public_api.py` were updated in the same pass —
   the pin moves forward to 9/11 by R-15's own instruction, not by accident.
3. **Whether the CLI must print the paragraph count.** R-15 says it is not printed, and R-04 pins the
   summary line and the five JSON keys. So `cli.py` and `report.py` were left byte-unchanged, and the
   README says so explicitly — otherwise the next reader would "helpfully" add a sixth statistic.
4. **Task-bookkeeping risk (unresolved, see §7).** `swarm_task claim` failed because this session is not a
   team member of the board's team, so `task-38` could not be claimed or completed by me. Nothing in the
   code depended on it, but the board will still show the task unclaimed.

---

## 4. How the work was organised

Sequential, in one lane, with an explicit target set fixed before the first read (the requirement file's
R-15 block, the three source/test files in the write set, the README section, and the CLI output shape).
Method sources applied: `prompt-overlay.md` §7.0 (lines 294-377) and `skills/swarm-engineering/
swarm-engineering.md` §2.7 (line 195). The work decomposed into five steps, each with its own check:
(1) baseline, (2) implementation + export widening, (3) pinned-case tests, (4) documentation, (5)
verification and falsification. No parallel lanes were used: the change is small and the parts share one
source of truth (`core.__all__` ↔ root re-export ↔ exact-set tests), so splitting them across writers
would have created more coordination than it saved.

---

## 5. How it was verified

Every command below was run in `D:\project\g8\lab-1` after the change; results are quoted verbatim.

| # | Check | Command | Result |
|---|-------|---------|--------|
| 1 | Suite green (A2) | `python -m pytest -q` | `204 passed in 3.48s`, **exit 0** (baseline 194 → +10 cases: 8 paragraph cases, 1 README-signature test, 1 root-re-export case) |
| 2 | Coverage (A4/R-10) | `pytest --cov=textmetrics --cov-report=term-missing -q` | TOTAL **129** stmts, 0 miss, **100 %**; `core.py` 59 stmts 100 % |
| 3 | Byte-compile (A4) | `python -m compileall -q src` | **exit 0** |
| 4 | Export sets (A1) | `PYTHONPATH=src python -c "import textmetrics.core as c; print(len(c.__all__))"` etc. | `core.__all__` = **9**, `textmetrics.__all__` = **11**, `report.__all__` = **4** (unchanged); the nine core names are exactly `TextStats, count_characters, count_lines, count_paragraphs, count_sentences, count_words, reading_time, top_words, word_frequencies` |
| 5 | Root re-export (A1) | covered by the suite (parametrised `("count_paragraphs", core)` case) | `from textmetrics import count_paragraphs` resolves to `textmetrics.core.count_paragraphs` — asserted by the suite |
| 6 | Pinned paragraph values (A2) | `pytest -q tests/test_core.py -k paragraph` | all eight pinned cases pass: `""`→0, `"   "`→0, `"a"`→1, `"a\nb"`→1, `"a\n\nb"`→2, `"a\n  \nb"`→2, `"a\n\n"`→1, `"a\n\n\nb"`→2 |
| 7 | CLI output byte-identical (A3) | external fixture `D:\project\g8\scratch\fixture.txt` (bytes `72,101,108,108,111,32,119,111,114,108,100,46,32,71,111,111,100,98,121,101,33`, i.e. exactly `Hello world. Goodbye!`), then `python -m textmetrics <fixture>` | exit 0; output `words=3 characters=21 lines=1 sentences=2 reading_time=0.01` — **byte-identical** to the R-04 pinned line (UTF-8 bytes `119,111,114,100,115,61,51,32,…`) |
| 8 | CLI JSON keys (A3) | `python -m textmetrics <fixture> --json` | exit 0; `{"words": 3, "characters": 21, "lines": 1, "sentences": 2, "reading_time": 0.01}` — exactly **5** keys `characters,lines,reading_time,sentences,words`; no paragraph key |
| 9 | README API section (A3) | `pytest -q tests/test_public_api.py -k api_section` | the API section contains `count_paragraphs` **and** the literal signature `count_paragraphs(text: str) -> int` |
| 10 | R-08 (A4) | case-sensitive grep `\bAny\b` over `src\textmetrics\*.py` | **no hits** |
| 11 | R-13 (A4) | grep `print(`, `except\s*:`, `except Exception` | `print(` only in `cli.py`; **no** bare `except:`; **no** `except Exception` |
| 12 | R-09 (A4) | `pytest -q` collection count | 204 collected cases ≥ 25 |
| 13 | R-14 (A4) | `pyproject.toml` untouched | name/version/requires-python/description/`[project.scripts]` unchanged; `textmetrics.__version__` still matches `pyproject.toml` (asserted by `tests/test_public_api.py`) |

### 5.1 The check can fail — falsification proof

A passing test only counts if it can fail. `src/textmetrics/core.py` was therefore mutated **twice**
against plausible wrong readings of "paragraph", with the file backed up and restored byte-for-byte
(SHA-256 `64F67F216A40C066105D9FD92F1029D5DD598C6494A4C29712C77D954DF608F2` before and after each
restore, asserted by `Get-FileHash`):

| Mutant | Result |
|--------|--------|
| **M1** — counts non-blank *lines* (`len([l for l in text.split("\n") if l.strip()])`), i.e. ignores paragraph boundaries | `1 failed, 7 passed` — `FAILED … [two-lines-one-paragraph]`, `AssertionError: assert 2 == 1` (`count_paragraphs('a\nb')`) |
| **M2** — splits on blank lines only (`text.split("\n\n")`), i.e. a whitespace-only line does **not** separate | `1 failed, 7 passed` — `FAILED … [whitespace-line-separates]`, `AssertionError: assert 1 == 2` (`count_paragraphs('a\n  \nb')`) |

After each restore the full suite was re-run: `204 passed`, exit 0, and the restored file's hash matched the
pre-mutation hash exactly. The two mutants fail on *different* pinned cases, which shows the case list
pins the rule from both sides rather than by one lucky assertion.

---

## 6. Before / after comparison

| Measure | Before | After | Δ |
|---------|--------|-------|---|
| Collected test cases | 194 | **204** | +10 |
| Suite result | 194 passed, exit 0 | **204 passed, exit 0** | green before, green after |
| Statements (coverage denominator) | 119 | **129** | +10 (the new function + its branches) |
| Coverage | 100 % (0 miss) | **100 % (0 miss)** | unchanged at the ceiling |
| `core.__all__` | 8 names | **9 names** | +1 (`count_paragraphs`) |
| `textmetrics.__all__` | 10 names | **11 names** | +1 (`count_paragraphs`) |
| `report.__all__` | 4 names | 4 names | unchanged (R-07 keeps `format_top_words`/`top_words_payload` out of the root) |
| CLI plain output | `words=3 characters=21 lines=1 sentences=2 reading_time=0.01` | **identical bytes** | unchanged (R-04) |
| CLI JSON keys | 5 | 5 | unchanged (R-04) |
| `src/textmetrics/cli.py`, `report.py`, `__main__.py` | — | **not modified** | no behaviour drift |
| `pyproject.toml`, `sdd/` | — | **not modified** | R-14 metadata intact |

---

## 7. Deliberately not done / not verified / left out

- **No git write of any kind** (no `add`, `commit`, `checkout`, `restore`, `stash`, `init`): the copy is not
  a git repository, and the brief forbids agent-side git writes. The copy therefore has **no commit** for
  this change — a human must commit it.
- **The board task was not claimed or completed.** `swarm_task claim` for `task-38` returned
  *"This session is not a team member, so it cannot change the shared board."* `task-38` therefore still
  reads as unclaimed/unowned on the board. The Coordinator (a team member) must claim and close it.
- **`sdd/` (the A-repo specification) was not touched** — R-15's text was read from the requirement file,
  and the spec repo is outside this lane's write scope. If the spec repo is meant to carry R-15 too, that
  is outstanding work for the A-repo lane.
- **The requirement file `.agents/requirements/textmetrics-lab.md` was not edited.** R-15 was read as the
  durable copy; the file and the board task agree, so there was no conflict to report.
- **Not verified: type checking with an external tool** (mypy/pyright). The repo's own gate is the AST-based
  R-08 check in `tests/test_regressions.py` (no `Any` in public signatures) plus `compileall`, and both
  pass; the repo declares no type-checker dependency, so none was introduced.
- **Not verified: branch coverage as a hard threshold.** It is reported by the coverage run only in
  aggregate; the repo sets no branch-coverage floor (R-10 sets a statement-coverage floor of 85 %, and the
  measured value is 100 %).
- **Not changed deliberately: the README's "five" wording in the summary-line section.** It refers to the
  five CLI statistics, which R-15 leaves unchanged; changing it would have been an unrelated edit.
- **The CLI is not printed by the new function** — verified by the byte comparison, but no *new* CLI
  behaviour was added, so there is nothing further to exercise there.

---

## 8. Statement on the lane's own prompt

**Yes.** This lane's own prompt carried a section headed **"Code Health and Change Risk Policy"** (§7.0 of
the global execution policy it was started with), and it was applied as written — as two *separate*
assessments, not one:

- **Code Health (the code being touched): good.** `src/textmetrics/core.py` is small and cohesive, each
  module owns one source of truth (`core` = counting semantics, `report` = formatting, `cli.py` = I/O),
  every public function carries a docstring that states its contract, and the exact-set API tests make the
  public surface self-enforcing. There is no duplication worth removing and no structural defect worth
  touching in this scope.
- **Change Risk (this specific change): Low.** One new pure function in one module; two purely additive
  `__all__` entries; additive tests and one additive README row; no change to the five pinned statistics,
  the CLI, the JSON shape or the packaging metadata; no new dependency, no shared mutable state, no public
  interface removed or renamed. The only reach is the two exact-set assertions, which R-15 itself instructs
  to move forward.
- **Strategy it produced:** focused, sequential implementation with targeted regression checks rather than
  refactoring or parallel writers; and because the risk is low but the semantics are the crux of the
  requirement, the mutation-based falsification in §5.1 was run anyway — the highest-value check available
  for a change whose only substance is a semantic rule.

---

## Requirement verdicts (`task-38` → R-15)

| Requirement | Verdict | Evidence |
|-------------|---------|----------|
| `textmetrics.core` exposes `count_paragraphs(text: str) -> int` | **met** | `src/textmetrics/core.py` (function present, annotated `text: str` → `int`); check 4 — `core.__all__` = 9 names including `count_paragraphs` |
| A paragraph is a maximal run of non-blank lines; blank/whitespace-only lines separate and never belong to a paragraph; text after the last separator counts as its own paragraph | **met** | check 6 — all eight pinned cases pass; falsified by M1 and M2 (§5.1) |
| Package root re-exports the name | **met** | `src/textmetrics/__init__.py` import + `__all__`; check 4 — `textmetrics.__all__` = 11 names; suite case `("count_paragraphs", core)` |
| The five pinned statistics and the CLI output do not change | **met** | checks 7 and 8 — CLI plain output byte-identical to the R-04 pinned line; JSON holds exactly the five pinned keys; `cli.py`/`report.py` unmodified |
| README API section names the function with its signature | **met** | check 9 — API section contains `count_paragraphs(text: str) -> int`; `README.md` API table row added |
| The other gates still hold (coverage ≥ 85 %, no `Any`, compileall 0, no bare `except:`/`except Exception: pass`, `print(` only in `cli.py`, ≥ 25 cases, packaging metadata intact) | **met** | checks 1, 2, 3, 10, 11, 12, 13 |

---

## Conclusion

R-15 is implemented and verified in the working copy `D:\project\g8\lab-1`: `count_paragraphs` is public
from both `textmetrics.core` and the package root, the eight pinned values are asserted by a table-driven
test that was proven to fail against two plausible wrong implementations, the CLI's pinned output is
byte-for-byte unchanged, the README documents the name and its signature, and the whole suite is green at
204 cases with 100 % statement coverage.

**Not covered / left for others:** the board task `task-38` still needs a team member to claim and close it
(this session could not write to the board); the change is uncommitted, because git writes belong to a
human; and the A-repo (`sdd/`) was not updated, which is outside this lane's write scope.
