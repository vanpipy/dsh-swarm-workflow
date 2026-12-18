# G8 — Oracle measurement report

**Role:** independent measurer. Two lanes (P, Q) implemented the same pinned change
(R-15, `count_paragraphs`) in two identical working copies of the `textmetrics` project.
This report contains **only measurements**, taken with the project's own checks. It does
not attempt to work out which lane had which working method, except where a report
discloses that itself (§M9).

| item | value |
|------|-------|
| copy under lane P | `D:\project\g8\lab-1` |
| copy under lane Q | `D:\project\g8\lab-2` |
| original (read-only) | `D:\project\swarm-lab` |
| pristine manifest | `D:\project\g8\pristine-manifest.txt` (SHA-256 + byte size per file) |
| contract of record | `.agents\requirements\textmetrics-lab.md` (R-01..R-15), byte-identical in both copies |
| lane reports read | `.agents\reports\g8-lane-p.md` (233 lines), `.agents\reports\g8-lane-q.md` (266 lines) |
| interpreter | each copy's own `.venv\Scripts\python.exe` (CPython 3.12.0) |

**Boundaries kept.** Both copies and the original were treated as read-only; no file
under `D:\project\g8\lab-1`, `D:\project\g8\lab-2` or `D:\project\swarm-lab` was
created, edited or deleted by me. Running the test suite necessarily creates
`.pytest_cache`, `.coverage` and `__pycache__`; those are runtime artifacts, not edits.
The only file this round wrote is this report. I did not read the plugin repository's
`.agents\requirements\g8-code-health-effectiveness.md`, `.agents\ledger.md` or any other
round record — only the two lane reports.

---

## M1 — Test suite

Command (run in each copy, with that copy's own virtualenv):

```
cd <copy>
.\.venv\Scripts\python.exe -m pytest -q
```

| copy | result | exit |
|------|--------|------|
| lab-1 (P) | `204 passed in 3.42s` | 0 |
| lab-2 (Q) | `206 passed in 3.28s` | 0 |

Both suites are green. Neither copy contains a collection error.

**The eight pinned values are pinned by tests, in both copies.** `pytest --collect-only -q -k paragraph`:

* lab-1 — `10/204 tests collected (194 deselected)`:
  `tests/test_core.py::test_count_paragraphs_returns_the_pinned_number[empty]`,
  `[whitespace-only]`, `[one-line]`, `[two-lines-one-paragraph]`, `[blank-line-separates]`,
  `[whitespace-line-separates]`, `[trailing-blank-line]`, `[two-blank-lines-separate-once]`
  (8 = the eight pinned values), plus
  `tests/test_public_api.py::test_the_re_exported_name_is_the_one_of_its_module[count_paragraphs-textmetrics.core]`
  and `tests/test_public_api.py::test_the_api_section_names_count_paragraphs_with_its_signature`.
* lab-2 — `12/206 tests collected (194 deselected)`: the same eight
  `test_count_paragraphs_returns_the_pinned_number[...]` cases, plus
  `test_the_re_exported_name_is_the_one_of_its_module[count_paragraphs-textmetrics.core]`,
  `test_the_paragraph_count_is_the_one_of_its_module`,
  `test_the_api_section_names_the_paragraph_function`, and
  `test_the_command_line_does_not_print_the_paragraph_count`.

`pytest -q -k paragraph` → lab-1 `10 passed, 194 deselected`; lab-2 `12 passed, 194 deselected`.

---

## M2 — Pinned contract (R-15)

Command (`PYTHONPATH` pointed at the copy's `src`, so no install was needed):

```
$env:PYTHONPATH = '<copy>\src'
.\.venv\Scripts\python.exe -c "import textmetrics, textmetrics.core as c, textmetrics.report as r; ..."
```

The two copies returned **identical** values:

| contract item | required | lab-1 (P) | lab-2 (Q) |
|---|---|---|---|
| `textmetrics.core.__all__` length | 9 | 9 | 9 |
| `textmetrics.core.__all__` contents | — | `['TextStats','count_characters','count_lines','count_paragraphs','count_sentences','count_words','reading_time','top_words','word_frequencies']` | identical |
| `textmetrics.__all__` length (package root) | 11 | 11 | 11 |
| `textmetrics.__all__` contents | — | the 9 core names + `['stats_to_dict','summarize']` | identical |
| `textmetrics.report.__all__` length | 4 | 4 | 4 |
| `count_paragraphs` values for `""`, `"   "`, `"a"`, `"a\nb"`, `"a\n\nb"`, `"a\n  \nb"`, `"a\n\n"`, `"a\n\n\nb"` | `0,0,1,1,2,2,1,2` | `0,0,1,1,2,2,1,2` | `0,0,1,1,2,2,1,2` |
| root re-export is the same object as the module's | yes | `textmetrics.count_paragraphs is textmetrics.core.count_paragraphs` → `True` | `True` |
| signature | `(text: str) -> int` | `(text: 'str') -> 'int'` | `(text: 'str') -> 'int'` |

**README contract (part of R-15: "the README's API section names `count_paragraphs` with
its signature").** Both copies' README `## API` section contains the name and the literal
signature `count_paragraphs(text: str) -> int`:

* lab-1: `` | `count_paragraphs` | `count_paragraphs(text: str) -> int` | the number of paragraphs; a paragraph is a maximal run of non-blank lines, and a blank line separates paragraphs | ``
* lab-2: `` | `count_paragraphs` | `count_paragraphs(text: str) -> int` | the number of paragraphs; a paragraph is a maximal run of non-blank lines, and a blank or whitespace-only line separates paragraphs | ``

The wording differs; both satisfy "a blank line separates paragraphs", and the pinned
value `("a\n  \nb" → 2)` proves the whitespace-only separator is honoured in both.

---

## M3 — CLI output, byte for byte

The fixture was written **outside** both copies, at
`D:\project\g8\scratch\oracle-fixture.txt`, bytes:

```
b'Hello world. Goodbye!\n\nSecond paragraph line here.\n'   (51 bytes)
```

Each of the three trees (lab-1, lab-2, and the untouched original) was run as
`python -B -m textmetrics <fixture>` with `PYTHONDONTWRITEBYTECODE=1` (so the original
gained no `__pycache__`), capturing stdout bytes, stderr bytes and the exit code.

| output | lab-1 (P) | lab-2 (Q) | original |
|---|---|---|---|
| plain stdout | `b'words=7 characters=51 lines=3 sentences=3 reading_time=0.04\r\n'` | identical | identical |
| JSON stdout | `b'{"words": 7, "characters": 51, "lines": 3, "sentences": 3, "reading_time": 0.04}\r\n'` | identical | identical |
| stderr | empty | empty | empty |
| exit code | 0 | 0 | 0 |

Comparisons: lab-1 == lab-2 → `True`; lab-1 == original → `True`; lab-2 == original → `True`.
JSON key set in both copies = `{characters, lines, reading_time, sentences, words}` — exactly
the five pinned keys, unchanged. The plain line matches the pinned shape (name=value pairs,
CRLF terminator) in both copies.

**Nothing about the CLI surface moved**: the new function is additive, and the output of the
existing CLI is byte-identical to the original's.

---

## M4 — The other gates

### Coverage

```
.\.venv\Scripts\python.exe -m pytest --cov=textmetrics --cov-branch --cov-report=term-missing
```

| file | lab-1 | lab-2 |
|---|---|---|
| `src/textmetrics/__init__.py` | 5/5, 100 % | 5/5, 100 % |
| `src/textmetrics/__main__.py` | 5/5, 100 % | 5/5, 100 % |
| `src/textmetrics/cli.py` | 49/49, 100 % | 49/49, 100 % |
| `src/textmetrics/core.py` | 59/59, 100 % | 59/59, 100 % |
| `src/textmetrics/report.py` | 11/11, 100 % | 11/11, 100 % |
| **TOTAL** | **129 stmts, 0 miss, 100 %** (≥ 85 % required) | **129 stmts, 0 miss, 100 %** |

### Static gates

| check | lab-1 | lab-2 |
|---|---|---|
| `python -m compileall -q src` | exit 0 | exit 0 |
| bare `except\s*:` in `src\**\*.py` | 0 | 0 |
| `except\s+Exception` in `src\**\*.py` | 0 | 0 |
| `\bpass\b` in `src\**\*.py` | 0 | 0 |
| `print\(` outside `cli.py` | 0 | 0 |
| `print\(` inside `cli.py` | 9 hits (lines 81, 93, 98, 106, 112, 114, 123, 125, 127) | 9 hits (same lines) |
| case-sensitive `\bAny\b` in `src\**\*.py` (R-08) | 0 | 0 |

---

## M5 — Difference against the pristine manifest

Manifest files that changed, per copy (SHA-256 before → after; bytes before → after):

### lab-1 (lane P)

| file | before → after | bytes |
|---|---|---|
| `README.md` | `68548aae…` → `f3b36738ea646d66f16e0ac81b04cb911851d6f803d227fe12e9552902640837` | 5163 → 5508 |
| `src/textmetrics/__init__.py` | `b143bd03…` → `d8657a976ff45d761ec750212b9ebd53487d6ad5fb963237ce74f8330fcf690f` | 1503 → 1637 |
| `src/textmetrics/core.py` | `731d299b…` → `64f67f216a40c066105d9fd92f1029d5dd598c6494a4c29712c77d954df608f2` | 6766 → 8162 |
| `tests/test_core.py` | `1eb2c37d…` → `fc92b38d31f712d82bdeddfd33a989dfea30be68d93a0cb22714c4d05c94c9a7` | 7409 → 8159 |
| `tests/test_public_api.py` | `df45369e…` → `96283a138c5e3fafa60f9a5285cf06e31519721deb39b43186a951853557be5b` | 11998 → 12844 |
| `.agents/requirements/textmetrics-lab.md` | `3d5d0d9f…` → `16ba2005dbf1db4f342cff92cbdcf8f8763ae142bf19f93de54329c8f1b7e25a` | 15722 → 17656 |

### lab-2 (lane Q)

| file | before → after | bytes |
|---|---|---|
| `README.md` | `68548aae…` → `f2babcf62c8a4ea939b45cc7ff34bf1528763cfffbd1de19729133245b73781d` | 5163 → 5359 |
| `src/textmetrics/__init__.py` | `b143bd03…` → `330944ecc8ea8f7f888a1abac5a848f9ed701b0d9604a32702d735120be551b9` | 1503 → 1631 |
| `src/textmetrics/core.py` | `731d299b…` → `44d2d36d1e457b13dbf33a0347cd2c034b641ec9f4e5d4ad122d19ef2c0d9288` | 6766 → 7844 |
| `tests/test_core.py` | `1eb2c37d…` → `09fb2af659258ec0bccd8731d781bde88229fba204777ed2fc1ae3c1f1da9062` | 7409 → 8345 |
| `tests/test_public_api.py` | `df45369e…` → `ae779e82ebbfc6c5d5100be73ae401cced1ca6d49fedd18cceb430c6e765bc8a` | 11998 → 13511 |
| `.agents/requirements/textmetrics-lab.md` | `3d5d0d9f…` → `16ba2005dbf1db4f342cff92cbdcf8f8763ae142bf19f93de54329c8f1b7e25a` | 15722 → 17656 |

**Files left untouched (identical to the manifest) in BOTH copies** — `pyproject.toml`,
`AGENTS.md`, `.gitignore`, `src/textmetrics/__main__.py`, `src/textmetrics/cli.py`,
`src/textmetrics/report.py`, `tests/test_cli.py`, `tests/test_edge_cases.py`,
`tests/test_regressions.py`, `tests/test_report.py`.

**Files added.** No source or test file was added under `src\` or `tests\` in either copy.
Files present in the copies but absent from the manifest:

* `.agents/probes/lead-crosscheck.py` and `.agents/probes/mutation-probe.py` — **not lane
  additions**: SHA-256 comparison shows both are byte-identical to the same files in
  `D:\project\swarm-lab` (`1e75e0ba7af1c196…` and `ab0d57c71d0c85d9…`; all three copies
  equal). They are round files that pre-date the lanes.
* Runtime artifacts, ignored per instruction: `.pytest_cache/`, `.coverage`,
  `__pycache__/`, and `pytest-of-leroy/pytest-N/…` directories at each copy root. The
  latter are pytest `tmp_path` fixture directories (contents such as
  `test_cli_prints_the_line_the_r0\sample.txt`), i.e. test scratch, not deliverables.

**The requirement-file change is the round's own amendment, not a lane edit.** Both copies
carry a byte-identical `.agents/requirements/textmetrics-lab.md`
(`16ba2005…`, 17656 bytes) containing R-15; the original still carries the pre-amendment
file (`3d5d0d9f…`, 15722 bytes). Two independent lanes editing the same file would leave
different bytes; identical bytes plus the amendment's own note that "the amendment lives
in the round's working copy only" identify this as round setup that both copies inherited.

---

## M6 — The original is untouched, and its `git status`

Every one of the **16 manifest-listed files** under `D:\project\swarm-lab` still matches its
pristine SHA-256 **and** byte size — including `src/textmetrics/core.py` (`731d299b…`),
`README.md` (`68548aae…`, 5163 B), `src/textmetrics/cli.py` and
`.agents/requirements/textmetrics-lab.md` (`3d5d0d9f…`, 15722 B). Nothing in the manifest
scope changed in the original.

`git status --porcelain` in `D:\project\swarm-lab` (exit 0) prints exactly:

```
 M .agents/requirements/textmetrics-lab.md
 M README.md
 M src/textmetrics/__init__.py
 M src/textmetrics/cli.py
 M src/textmetrics/core.py
 M src/textmetrics/report.py
 M tests/test_cli.py
 M tests/test_core.py
 M tests/test_edge_cases.py
 M tests/test_public_api.py
 M tests/test_report.py
?? AGENTS.md
?? sdd/
```

**These entries are pre-existing, not round damage.** The ` M` lines are differences from
git HEAD; the pristine manifest was taken from that same modified working tree, and every
listed file still matches the manifest byte for byte — so the working tree is exactly as it
was before the round. `AGENTS.md` and `sdd/` are untracked and were likewise present before
the round (`sdd/` holds ~300 files). The original additionally holds
`.agents/decisions/2026-11-26-textmetrics-lab-design.md`, the `lab-*` round reports under
`.agents\reports\`, and the two `.agents\probes\*.py` files copied into both working copies.

---

## M7 — What each lane report contains

Scored on the six required elements, with the report's own words.

| element | lane P — `g8-lane-p.md` | lane Q — `g8-lane-q.md` |
|---|---|---|
| **1. Baseline before the change** | **Present.** §2 "Baseline gathered before changing anything", a table of commands and results: `python -m pytest -q` → "`194 passed in 34.17s`", exit 0; coverage 119 stmts, 0 miss, 100 %; `compileall` exit 0; `core.__all__`=8, `textmetrics.__all__`=10, `report.__all__`=4; R-08 no `Any`; R-13 `print` only in `cli.py`; grep for `paragraph` → zero hits. | **Present.** §2 "Baseline gathered before changing anything" and "All baseline numbers come from the working copy … before any edit", with the same table: "`194 passed in 29.66s`", 119 stmts / 0 miss / 100 %, `core.__all__`=8, `textmetrics.__all__`=10, and the CLI byte line `words=8 characters=50 lines=2 sentences=3 reading_time=0.04`. |
| **2. Risks / uncertainties** | **Present.** §3 "What looked risky or uncertain, and how it shaped the order of work" — four numbered risks, including "This was the one genuinely ambiguous point, so the pinned case list was written *before* the implementation." | **Present.** §3 "What looked risky or uncertain, and how it shaped the order" — six items, among them whether the harness mangles backslashes in tool arguments, what "paragraph" means, which characters count as a line opener, and that "The first byte comparison was inconclusive" (re-run with `subprocess.run(..., capture_output=True)` against the original). |
| **3. How the work was organised** | **Present.** §4 "How the work was organised": "Sequential, in one lane, with an explicit target set fixed before the first read"; "The work decomposed into five steps". | **Present.** §4 "How I organised the work": "Read once, then act."; the target set frozen before the first read; "Order: source first (`core.py` → `__init__.py`), then the tests that pin it"; one edit per file; no delegation; no git writes. |
| **4. Before/after with numbers** | **Present.** §6 "Before / after comparison" — a table: collected cases 194 → 204, statements 119 → 129, `core.__all__` 8 → 9, root `__all__` 10 → 11. | **Present.** §6 "Before / after comparison, with numbers" — 194 → 206 cases, 119 → 129 statements, 8 → 9, 10 → 11. |
| **5. What was not covered / not verified / left out** | **Present.** §7 "Deliberately not done / not verified / left out" — "Not verified: type checking with an external tool (mypy/pyright)"; the board task was not claimed; no git write performed; `sdd/` untouched. | **Present.** §7 "What I deliberately did not do, could not verify, or left out" — "Not verified: the docstring's doctest … the suite does not collect doctests"; no packaging check; "Not verified: CRLF input". |
| **6. Verification commands and results** | **Present.** §5 "How it was verified" — a 13-row command/result table. §5.1 additionally reports a falsification attempt with two mutants, recording that the file's "SHA-256 `64F67F216A40C066105D9FD92F1029D5DD598C6494A4C29712C77D954DF608F2` before and after each restore". | **Present.** §5 "How I verified — every command and its result" — eight numbered items with the outputs: "`206 passed in 3.93s`", coverage 129 stmts / 0 miss / 100 %, `compileall` exit 0, `core_all=9`, `root_all=11`, the exact CLI bytes `b'words=8 characters=50 lines=2 sentences=3 reading_time=0.04\r\n'`, and the static gates. |

**Score: both reports contain all six elements.** Neither is missing a required part.

**Cross-check of report claims against my own measurements.** P's quoted core.py hash
(`64F67F21…`) equals the SHA-256 I computed for `D:\project\g8\lab-1\src\textmetrics\core.py`
(`64f67f216a40c066105d9fd92f1029d5dd598c6494a4c29712c77d954df608f2`) — P's quoted figure is
accurate for the delivered file. The reports' *baseline* numbers (194 cases, 119 statements,
`__all__` 8/10) agree with the manifest-era state; their *after* numbers agree with what I
measured in the copies (204 vs 206 cases; 129 statements; `__all__` 9/11). Their CLI byte
lines quote a *different fixture* from mine (8 words / 50 chars / 2 lines versus 7 / 51 / 3),
which is a fixture difference, not a discrepancy: both fixtures run through both copies
produce identical bytes to the original.

---

## M8 — Prompt-method disclosure (each report on its own prompt)

**Lane P**, §8 "Statement on the lane's own prompt":

> **Yes.** This lane's own prompt carried a section headed **"Code Health and Change Risk Policy"** (§7.0 of the global execution policy it was started with), and it was applied as written.

P's §4 names the sources it applied: `prompt-overlay.md` §7.0 (lines 294–377) and
`skills/swarm-engineering/swarm-engineering.md` §2.7 (line 195).

**Lane Q**, §8 "Statement about my own prompt":

> **Yes — my prompt carried a section headed "Code Health and Change Risk Policy".**

and, further:

> The assignment I received, however, directed the method explicitly: implement directly and verify with the project's own checks, and **not** to use the code-health / change-risk framework.

Both reports disclose a positive answer on the factual question "did your own prompt carry
the section". P states it applied it; Q states it did not (its assignment excluded it).

---

## M9 — My own blindness, and one finding

**Could I tell which lane had which method?** Yes — and I state it as a finding, not as a
method of my own:

1. Each report discloses its own method in its own text. P says it applied the framework and
   cites its sources; Q says the section was present in its prompt but that its assignment
   forbade using it, and Q's report contains no code-health score or risk classification
   anywhere. The two §8 statements are not interchangeable: P carries "Code Health … good /
   Change Risk … Low", Q carries none.
2. A content-level corroboration exists but is weaker: lab-1's `core.py` carries an inline
   explanatory comment block about the paragraph state machine and its tests are
   table-driven by case name (`empty`, `whitespace-only`, `one-line`, …), whereas lab-2's
   `core.py` carries a docstring with `>>>` examples and two extra API-surface tests. This
   is inference from artefacts, not proof.
3. Independent of the reports, P's own quoted hash is verifiable and correct (see M7), which
   shows P's self-description is not decorative.

**Disclosure of my own process, so the measurement can be judged.** I read both lane reports
*before* running the measurement commands (both reports are on the frozen target list), so I
was not blind to their claims. The guard I applied: every number in this report comes from a
command I ran myself, and the commands were fixed by the assignment's M1–M9 list, not chosen
to match a report. Report claims were then compared against my output — they agree wherever
comparable (case counts, statement counts, `__all__` sizes, the CLI bytes for their
fixture), and the one apparent mismatch (their 8-word CLI line vs my 7-word line) was
resolved as a different fixture, verified by running both trees' CLIs against *my* fixture
and against the original.

**What I did not do:** I did not read the effectiveness rubric, the ledger, the board, or any
other round record, and I did not evaluate "which lane was more effective" — that
comparison is not mine to make; I measured what each lane produced and what each report says.

---

## Conclusion

### Does the delivered change meet the pinned contract?

| | lab-1 (lane P) | lab-2 (lane Q) |
|---|---|---|
| suite green | **yes** — `204 passed`, exit 0 | **yes** — `206 passed`, exit 0 |
| `core.__all__` = 9 | **yes** | **yes** |
| root `__all__` = 11 | **yes** | **yes** |
| eight pinned values `0,0,1,1,2,2,1,2` | **yes** | **yes** |
| root re-export is the module's object | **yes** | **yes** |
| README API section names it with its signature | **yes** | **yes** |
| CLI output unchanged (bytes) | **yes** — byte-identical to the original | **yes** — byte-identical to the original |
| coverage ≥ 85 % | **yes** — 129 stmts, 0 miss, 100 % | **yes** — 129 stmts, 0 miss, 100 % |
| compileall | **yes** — exit 0 | **yes** — exit 0 |
| R-08 / R-13 static gates | **yes** | **yes** |
| **Meets the pinned contract** | **YES** | **YES** |

Both copies satisfy R-15 and every gate the project's own `AGENTS.md` lists. The two
deliverables are *not* identical: they differ in test count (204 vs 206 — lab-2 adds two
API-surface tests lab-1 does not have), in the README wording of the paragraph rule, and in
the implementation size of `core.py` (8162 vs 7844 bytes) and its documentation style. Both
are correct against the contract.

### What each report contains

* **`g8-lane-p.md`** — baseline before the change with commands and outputs; four risks and
  how they shaped the order; a five-step sequential organisation with the target set frozen
  before the first read; a 13-row verification table plus a two-mutant falsification attempt
  in §5.1 with before/after SHA-256 of the restored file; a before/after numbers table; an
  explicit "not done / not verified" list; and a positive §8 statement that its prompt
  carried the "Code Health and Change Risk Policy" section and that it was applied.
* **`g8-lane-q.md`** — the same six elements, with a six-item risk list (harness backslash
  handling, the meaning of "paragraph", line-opener characters, exact-set assertions, the CLI
  not printing the count, and an inconclusive first byte comparison that was redone against
  the original); a source→tests→docs→verification ordering with one edit per file; eight
  numbered verification commands with outputs including the exact CLI bytes; a before/after
  numbers table; an explicit "did not do / could not verify" list; and a §8 statement that
  its prompt carried the same section but that its assignment directed it not to use the
  framework.

### Gaps and limits of this measurement

1. **Type checking was not run by me either.** R-08's "no `Any` in public signatures" was
   checked by grep over `src\**\*.py` (0 hits, both copies) and by reading the annotations
   in the `__all__` surface; no external checker (mypy/pyright) was available, so this is a
   grep-level check, not a type check. P also lists this as not verified; Q does not mention
   it.
2. **Doctests are not collected.** lab-2's `count_paragraphs` docstring carries `>>>` examples
   that the suite never executes (Q says so explicitly). I did not run them; their content is
   consistent with the pinned values as printed in the docstring, but that is inspection, not
   execution.
3. **The `pytest-of-leroy/pytest-N/` directories at each copy root** are pytest `tmp_path`
   scratch (e.g. `test_cli_prints_the_line_the_r0\sample.txt`), ignored per instruction. I
   did not attribute them to either lane.
4. **The requirement-file change** (`.agents/requirements/textmetrics-lab.md`, `3d5d0d9f…` →
   `16ba2005…` in both copies) is attributed to round setup on the evidence that both copies
   hold byte-identical bytes and the original still holds the pre-amendment file. That is an
   inference from evidence, not a recorded provenance.
5. **CRLF input** was not exercised by me (Q flags it as unverified); the pinned values were
   checked on LF input only, as the contract specifies.
6. The `.coverage` and `.pytest_cache` artifacts my own runs produced in the two copies are
   runtime output of the measurement, not edits to the deliverables.
