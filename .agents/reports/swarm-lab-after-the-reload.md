# The testing of swarm-lab after the reload

Date: 2026-12-12. The subject: `D:\project\swarm-lab` (the textmetrics lab, a src-layout Python project with a `sdd/` subtree and the `javago` fixtures under `.agents/probes/`). The tool under test: the installed package `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` (version 2.0.0, installed 16:46:39) and the host that reloaded it at 16:57:56.

This is the first pass of the testing the user asked for after the restart. It asks one question — does the shipped plugin behave correctly on the lab, with the bytes the host is now running? — and answers it with the lab's own suite, the plugin's own suites, the style tool measured over the whole lab tree, and the host's own language server answering on lab files.

## The lab's own suite

`.\.venv\Scripts\python.exe -m pytest -q` in the lab: **194 passed in 2.79s**, exit 0. The subject project is healthy, so the plugin's answers about it can be judged.

## The plugin's own suites, run from the installed copy

`node test/run.mjs` in the installed package: **ALL SUITES PASSED (24 suites, 2032 checks)**, exit 0. The arms RAN: the Go front end (`C:\Program Files\Go\bin\go.exe`), the Python runtime (`C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe`), the compiler seam, and the rest. The two suites that carry the round's hardest guarantees, run alone: `test/lsp-go.test.mjs` → 7 checks, all passed; `test/lsp-seam.test.mjs` → 24 checks, all passed.

## The style tool over the whole lab tree

`node <installed>\tools\code-style\check.mjs . --json`, invoked with the lab as the working directory: exit 1 (findings present), **14 501 ms**.

| | |
|---|---|
| measured files | 112 |
| measured lines | 34 735 |
| findings | 398 |
| not measured files | 331 |
| open rules | 14 |

- **One path base.** All 112 measured entries are relative to the working directory; none starts with a drive letter or a slash. The `refused` entries and the finding locations carry the same base.
- **The refusals are named.** Two files are refused, each with the compiler's own diagnostic: `.agents/probes/javago/go/brokenpkg/broken.go` (the Go parser: `broken.go:3:14: expected ')', found '{'`) and `.agents/probes/javago/javabroken/Broken.java` (`Broken.java:3:23: illegal start of type; Broken.java:5:5: illegal start of expression`).
- **The oracles say what happened.** `go` → `mixed` ("the compiler refused on 1 of 6 files (…)"), `java` → `mixed` ("the compiler refused on 1 of 5 files (…)"), `python` → `compiler`. The refused file stays in `measured`; the oracle, not the file list, carries the refusal.
- **The skip list holds.** 0 of the 331 not-measured entries name `__pycache__`, `.venv`, `.git`, `node_modules`, `.pytest_cache` or a `.pyc` file. All 331 are files the corpus carries no rule set for (markdown, json, shell, and the pytest scratch files).
- The numbers match the r24 AFTER measurement exactly (112 files, 34 735 lines, 331 not measured). The findings count reads 398 where that measurement recorded 399: the recorded figure was taken while the style lane was still editing its own files, and the final tool produces 398. The lab tree did not change — the only files touched since the measurement are the pytest scratch files this pass created, which carry no rule and cannot hold a finding.

## What the tool says about the lab's own code

88 findings fall in the lab's own `src/` and `tests/`; the other 310 are in the `sdd/` subtree and the fixtures.

- **All 88 are `python#15#3`** — the docstring rule: "public function '…' carries no docstring".
- **The lab's `src/` is clean.** 0 findings in `src/textmetrics/*.py`.
- **0 naming findings.** `python#15#1` fires 43 times in the lab, every one of them in `sdd/scripts/` (`setUp`, `setUpClass`, `assertGate`, `class '_TaskAdvanceArgs'`). The false positives the old build produced on this tree (`variable 'LAB' is not snake_case` and its 1 369 siblings) are gone.
- The 88 are all in `tests/`: every `test_*` function carries no docstring (33 in `test_edge_cases.py`, 18 in `test_public_api.py`, 12 each in `test_cli.py` and `test_core.py`, 8 in `test_report.py`, 5 in `test_regressions.py`). The name of a test function is its specification, so this is the corpus reading "public function" rather than a defect in the lab's code. The corpus is fixed by the r24 rules; changing it is a separate decision.

## The host's own language server, on lab files

These answers come from the host running the installed plugin (`swarm_lsp` with the lab as the workspace root), not from a script:

| ask | answer |
|---|---|
| `goToDefinition` at the use site `tests/test_public_api.py:271:12` (`count_words`) | `src/textmetrics/core.py:47:5` — the definition, across the src layout and through the re-export |
| `goToDefinition` at `tests/test_public_api.py:271:39` (`textmetrics.count_words`) | `src/textmetrics/core.py:47:5` |
| `findReferences` at `src/textmetrics/core.py:47:5` | 12 locations: `core.py:47/132/196`, `__init__.py:22` (the re-export), `test_core.py:42/15`, `test_edge_cases.py:86/283/41`, `test_public_api.py:271:12`, `test_public_api.py:36:5`, `test_public_api.py:271:39` |
| `goToDefinition` at `.agents/probes/javago/java/EchoSpeaker.java:2:37` (`Speaker`) | `.agents/probes/javago/java/Speaker.java:2:18` |
| `goToDefinition` at `.agents/probes/javago/go/probe/words.go:7:13` (`strings`, the qualifier) | `.agents/probes/javago/go/probe/words.go:3:8` — the import statement, the definition of the package name |
| `goToDefinition` at `.agents/probes/javago/javabroken/Broken.java:1:14` | refused: `LSP_COMPILER_ERROR: … does not compile: Broken.java:3:23: illegal start of type; Broken.java:5:5: illegal start of expression (and 1 more errors)` |
| `goToDefinition` at `.agents/probes/javago/go/brokenpkg/broken.go:3:6` | refused: `LSP_COMPILER_ERROR: … is not in a package` |

## The task graph over the lab

`swarm_graph` with the lab as the root reads the lab's own swarm workspace: 14 requirement blocks, 1 requirement set, 14 written ids, 38 lane reports. `frontier` names 6 requirement ids with no task. The board denominator (89 tasks, 82 completed, 4 ready, 3 blocked) is the SESSION's board, not the lab's — the lab has no board of its own. Recorded, not chased.

## The observations this pass produced

1. **The name inside an import statement still answers "no place."** `goToDefinition` at `tests/test_public_api.py:40:5` (the `count_words` inside `from textmetrics import (…)`) returns "no place: the compiler bound the name nowhere in this file." The r24 defect named only the use-site answer and the reference set, both of which are fixed; this is the same residual the last round reported.
2. **The refusal message quotes an absolute path.** The report's own fields (measured, findings, refused) keep one base; the compiler's diagnostic inside the `reason` string carries `D:\project\swarm-lab\…`. Known and reported in r24.
3. **The docstring rule fires on every test function** (88 in the lab's own `tests/`). A corpus reading, not a defect — but it is the loudest thing the tool says about this project.
4. **The graph's board denominator follows the session, not the root.** With the lab as the root, the board numbers are this session's board. The requirement ids come from the lab's own files.

## What this pass did not cover

- The Go front end's cross-package answering on the lab itself: the lab's `go/` fixtures are two packages (`probe`, `util`) with no package importing the other, so the crossing was exercised by the installed suite (`test/lsp-go.test.mjs`, 7 checks) rather than by a lab file. The earlier `crosspkg` probe covered it on a temp fixture.
- `goToImplementation` and `hover` were not asked on lab files.
- The docstring findings were counted, not judged: the lab's own `tests/` are the subject of a decision the user owns (add docstrings, or narrow the rule's reach over test functions).
- The lab's working tree carries uncommitted modifications (its `src/`, `tests/`, `README.md` and requirement file are modified, and `.agents/probes/javago/` is untracked). This pass did not touch the lab's sources.
