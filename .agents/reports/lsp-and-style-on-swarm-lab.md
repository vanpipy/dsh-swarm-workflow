# The report — the LSP provider and the code style checker, measured on swarm-lab (2026-12-12)

Date: 2026-12-12
Work item: the user's instruction — "I have relaunched, please test the lsp provider and code style checker in D:\project\swarm-lab" (m20087)
Subject: `D:\project\swarm-lab` — read only; the tools wrote nothing into it
Tools measured: the PUBLISHED package, installed in the desktop profile — `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` (`github:vanpipy/dsh-swarm-workflow#6a8e83c`)
The records: this report, and the install's own decision record (`.agents/decisions/2026-12-12-local-install-the-published-package.md`). No ledger row: this is a measurement, not a round of the design work — the precedent of the two installs.

## 1. What was measured, and how

Two runs against the installed package, with the plugin's own corpus (`skills/swarm-engineering`, section 15 — the corpus the package ships; `STYLE_CHECK_CRAFT_DIR` points it elsewhere):

- **the code style checker** — `node <pkg>\tools\code-style\check.mjs 'D:\project\swarm-lab\src' 'D:\project\swarm-lab\tests'`, and the same with `--json`; 1 401 ms; exit 1 ("measured, and something was found"); stderr empty.
- **the LSP provider** — a scratch script under `%TEMP%` that imports the installed `tools/lsp/index.mjs`, drives `createCompilerProvider().query()` for the four questions the provider answers, and `askCompiler()` for `documentSymbols` — the question the style measurement asks in process. The positions were read out of the subject's own source first, so every question names a real identifier.

The subject tree was not written to: the tool has no write path into the tree it measures (the suite's own check), and the subject's modified files carry timestamps from 2026-11-28 and 2026-11-29 — two weeks before this measurement.

## 2. The code style checker, as measured

| | |
|---|---|
| files measured | 11 (5 under `src/textmetrics`, 6 under `tests`) |
| lines measured | 2 177 |
| findings | 109, in two rule groups |
| oracle | `python` → **compiler** (the provider answered for every Python file) |
| not measured (files) | 11 — every `__pycache__/*.pyc` |
| not measured (rules) | 14 open rules, each with its reason |

**python#15#1** — naming; 21 locations; oracle `compiler`; paths absolute.
**python#15#3** — docstrings; 88 locations; oracle `text`; paths relative to the process's working directory.
33 in `test_edge_cases.py`, 18 in `test_public_api.py`, 12 each in `test_cli.py` and `test_core.py`, 8 in `test_report.py`, 5 in `test_regressions.py`.

The docstring findings are true positives under the corpus's own clause: `python#15#3` decides "every public top-level `def` (name not starting with `_`) carries one (its first statement in the body is a string literal)", and the subject's test functions carry none — while the subject's library functions, which do carry docstrings, produce no finding. The measurement therefore shows the clause discriminating, not firing.

The naming findings are a different story: 20 of the 21 are false positives (section 4, D1), and the 21st (`__version__`) is the corpus's clause read literally.

The text report reads as intended — `STYLE MEASUREMENT`, `CORPUS:`, `MEASURED:`, `FINDINGS:`, and the `NOT MEASURED` list of open rules with their reasons at the end.

## 3. The LSP provider, as measured

Every question names a real identifier in `src/textmetrics/core.py`; the answers carry zero-based ranges, as the provider promises.

| question | position | answer | time |
|---|---|---|---|
| hover | `count_words` at the definition (core.py:47) | the signature and the whole docstring, with the doctests | 131 ms |
| hover | `TextStats` at the class (core.py:174) | `class TextStats` | 89 ms |
| goToDefinition | the call `count_words(text)` (core.py:196) | the definition (core.py:47) | 79 ms |
| goToImplementation | `TextStats` at the class | the class and its method | 92 ms |
| findReferences | `count_words` at the definition | 3 sites, all inside `core.py` | 83 ms |
| documentSymbols | core.py | 42 symbols, 6 comments, 9 kinds | 88 ms |
| unknown operation | `rename` | refused: `LSP_COMPILER_ERROR`, "unknown operation: rename" | 72 ms |
| a file the provider does not claim | `README.md` | refused: `LSP_COMPILER_ERROR`, "the compiler cannot parse this file: unterminated string literal (detected at line 50) (line 50)" | 80 ms |
| a position that is not on a name | a blank line | `hover: null` | 80 ms |
| a name inside a docstring | `count_words` in a doctest | no location | 129 ms |
| a string that names a function | `"count_words"` in `__all__` | no location | 79 ms |

The refusals are the two the seam expects, and the answers that should be empty are empty.

## 4. The defects the measurement found

**D1 — the naming clause calls compliant module-level constants violations.** 20 of the 21 naming findings are on names that PEP 8 calls constants and the corpus protects: `_SENTENCE_BOUNDARY` (core.py:41), `_WHITESPACE` (core.py:44), `PROJECT_ROOT`, `PINNED_STATS`, `JSON_KEYS`, `PYPROJECT`, `README`, `PUBLIC_NAMES`, `PACKAGE_ROOT_NAMES`, `CORE_NAMES`, `REPORT_NAMES`, `NEW_PUBLIC_NAMES`, `CONSOLE_SCRIPT`, `PACKAGE_ROOT`, `PINNED_KEYS` in the test files. The compiler's Python analyzer reports a module-level assignment as kind `variable`, and the tool applies the corpus's clause by kind (`tools/code-style/semantic.mjs:257-259`): "a variable is snake_case" — so an upper-case constant is told it is not snake_case. The corpus's clause (`tools/code-style/rules.mjs`, `python#15#1`) says "`UPPER_CASE` for constants", and PEP 8 says a module-level constant is upper case; the finding is wrong about the subject's code. The Java branch already has the escape hatch this needs — a declaration that is static and final is a constant whatever its kind (`semantic.mjs:316-328`); the Python branch has no equivalent, because Python's syntax does not mark a constant. The fix belongs in the Python front end (mark a module-level upper-case assignment as a constant — the analyzer's `constant` kind already exists) or in the tool's Python branch (a name that is already upper case is the constant form).

**D2 — one report, two path bases.** The semantic pass's findings carry absolute paths (`D:\project\swarm-lab\src\textmetrics\core.py`); the text pass's carry paths relative to the process's working directory (`../../swarm-lab/tests/test_cli.py`); the measured list is relative to the working directory too. The same report names the same file two ways. The fix belongs in `tools/code-style/check.mjs` — one base for the whole report.

**D3 — the file walk has no skip list.** The 11 not-measured files are `__pycache__/*.pyc`, named "the corpus carries no rule set for this file type" — the walk went into the bytecode cache. On the whole repository root the walk would meet 261 `.py` files and 55 `.pyc` under depth 4, of which the project's own are 11: `.venv`, `.pytest_cache`, `.git` and `pytest-of-leroy` are all inside the tree. The fix belongs in `collectFiles` (`check.mjs:153`): skip `__pycache__`, `.venv`, `.git`, `node_modules`, `.pytest_cache`.

**D4 — the Python front end does not follow imports.** goToDefinition at a use site in `tests/test_public_api.py` (line 271, `assert count_words is textmetrics.count_words`) answered with the import statement's module name (`tests/test_public_api.py:36`) instead of the definition (`src/textmetrics/core.py:47`). And findReferences at the definition of `count_words` answered with three sites inside `core.py` and none of the test call sites (`test_core.py:42`, `test_edge_cases.py:86`, `test_edge_cases.py:283`, `test_public_api.py:271`) — the reference set is scoped to the defining module, so a workspace-level question ("where is this used") is answered incompletely. The fix belongs in the Python front end's resolution.

**O1 — an observation, not a defect.** A file the provider does not claim falls to the Python front end, which then refuses with a parse error about that file's 50th line. The behaviour is the documented one ("A file this provider does not claim falls to Python, which is the only path it had before Java, so the old behaviour is kept exactly" — `tools/lsp/index.mjs:1014-1022`), but the message a user reads is a confusing one.

**O2 — an observation, not a defect.** `__version__` (`src/textmetrics/__init__.py:50`) is reported as "constant `__version__` is not UPPER_CASE". The corpus's clause says upper case for constants, and PEP 8's dunder exception (`__version__` stays lower case) is not in the corpus. That is a question for the corpus, not a defect in the tool.

## 5. What this measurement did not cover

- **Java and Go.** The subject is a Python project (261 `.py` files; no `.java`, no `.go`), so the Java and Go front ends had nothing to serve there. Their own evidence is the r21 and r20 rounds. They were measured later, on fixtures built inside the same lab workspace: see [lsp-and-style-java-and-go-on-swarm-lab.md](lsp-and-style-java-and-go-on-swarm-lab.md).
- **The Go toolchain.** No Go question was asked, so `DSH_GO_HOME` was never exercised.
- **The subject's own corpus.** The measurement used the corpus the package ships. The subject carries its own corpus under `D:\project\swarm-lab\.agents`, and `STYLE_CHECK_CRAFT_DIR` points the tool at it; that run was not made.
- **The subject's own suite.** `pytest` was not run; the report says what the tool found, not whether the subject passes.
- **The published package's own suite.** It was measured in the install round (`19 test suites, 1938 checks executed, ALL SUITES PASSED`, exit 0, at 6a8e83c) and is recorded in the install's decision record.

## 6. The records

- This report: `.agents/reports/lsp-and-style-on-swarm-lab.md`.
- The install's decision record: `.agents/decisions/2026-12-12-local-install-the-published-package.md` (the published package runs; its own suite is green).
- No ledger row: a measurement is not a round, and the two installs set the same precedent.

## 7. The scores

The two tools scored out of 100, on the evidence of this measurement alone. The weights: correctness 30, coverage 20, usability 20, robustness 15, speed 15. Every deduction names the defect that would recover the points, so the weights can be argued with.

### The code style checker — 73/100

| dimension | weight | score | the deduction |
|---|---|---|---|
| correctness | 30 | 18 | 20 of the 21 naming findings are false positives on compliant module-level constants (D1) |
| coverage | 20 | 17 | the walk goes into `__pycache__` and names 11 bytecode files "not measured" (D3) |
| usability | 20 | 13 | one report carries two path bases (D2) |
| robustness | 15 | 14 | nothing is written into the subject tree, the exit codes are documented, the refusals are honest — the walk's noise is the only cost |
| speed | 15 | 11 | 1 401 ms for 11 files, ≈ 127 ms a file: a process launch per file, so a thousand-file Python tree costs minutes |

What earns the rest: the 88 docstring findings are true positives and the clause discriminates (the subject's library functions produce none); the 14 open rules are named with their reasons; the corpus, the measured set and the oracle are stated in the report.

With D1–D3 fixed the score rises to about 94; what is left is the per-file process cost and the rules the corpus has not decided.

### The LSP provider — 81/100

| dimension | weight | score | the deduction |
|---|---|---|---|
| correctness | 30 | 24 | goToDefinition across an import answers the import statement's module name instead of the definition; findReferences misses the four call sites in the tests (D4) |
| coverage | 20 | 15 | the reference set is scoped to the defining module; the Java and Go arms were not exercised here |
| usability | 20 | 16 | a wrong location is worse than an empty one; a file the provider does not claim is refused with a parse error about that file's 50th line (O1) |
| robustness | 15 | 14 | the refusals carry codes, the answers that should be empty are empty, nothing is written |
| speed | 15 | 12 | 72–131 ms a question, a process launch each |

What earns the rest: the hover answers carry the signature and the whole docstring with its doctests; documentSymbols answers 42 symbols across nine kinds and marks the prose comments as prose; the four seam questions all answer.

With D4 fixed the score rises to about 92.

### The limits of these scores

- The measurement covered the Python arm only: swarm-lab is a Python project, so the Java and Go front ends carry their own rounds' evidence, not this one's. They were measured afterwards, on fixtures built inside the lab workspace — [lsp-and-style-java-and-go-on-swarm-lab.md](lsp-and-style-java-and-go-on-swarm-lab.md) — and their scores stand apart from these.
- The corpus measured was the package's shipped one (section 15), not the subject's own corpus under `D:\project\swarm-lab\.agents`.
- The subject's own suite was not run, so the scores say nothing about the subject's correctness — only about the two tools' verdicts on it.
- These are a judgment on one measurement. The weights are stated so that a different weighting can be applied to the same evidence.

