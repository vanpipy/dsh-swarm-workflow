# Decision: design of the textmetrics lab

Date: 2026-11-26
Work item: `textmetrics-lab`

## Context

The user asked for a new test Python project under `D:\project`, an arbitrarily chosen goal, and 5 rounds of
testing to measure prompt-trigger efficiency and swarm-workflow effectiveness. The lab must therefore be a
*real* project (so lanes do real work with real acceptance criteria) and *instrumented* (so the measurement
is evidence rather than impression).

## Options considered

1. **A toy project (one file, one function).** Rejected: there is nothing to parallelise, nothing to review,
   and no acceptance criteria that can discriminate. The measurement would report the workflow's behaviour
   when it is least likely to be exercised.
2. **A library plus a CLI plus packaging plus docs.** Chosen. It gives four natural lane deliverables with
   disjoint write scopes (core / report / cli / packaging-docs), a natural verification split (tests vs
   review), a natural fix round, and a natural acceptance round (install + CLI + suite). Every workflow
   mechanism the plugin defines gets exercised at least once.
3. **Reuse an existing project in `D:\project`.** Rejected: the lab must be disposable and its state
   observable; reusing an existing repo would mix the measurement with unrelated history.

## Decisions

- **Test framework: pytest + pytest-cov.** The user's machine has a real pytest 9.1.1 in
  `D:\project\.venv-win` and `uv` can provision one; pytest's `pythonpath = ["src"]` lets the suite run
  without installing the package, which keeps lane iteration fast. Coverage is a required acceptance
  criterion (R-10), so `pytest-cov` is provisioned in the lab's own venv.
- **Isolated venv at `swarm-lab\.venv`,** created with `uv venv --python C:\Python312\python.exe`. The
  `python` on PATH is a broken Microsoft Store stub, so every command in every brief names the absolute
  interpreter path. The lab venv is never shared with the user's other projects, and the packaging lane
  installs into a throwaway venv under `%TEMP%`.
- **Lead authors only the contract.** `pyproject.toml`, `.gitignore`, the README stub and the requirement
  file are Lead-authored scaffolding, because they are the interface every lane codes against. Every
  implementation file (`core.py`, `report.py`, `__init__.py`, `cli.py`, `__main__.py`, every test file, the
  final README) is lane-authored, which is what M1 (delegation rate) measures.
- **Semantics pinned before dispatch.** The first draft of the requirement set was ambiguous about
  `TextStats` and contained a rounding example that was wrong under IEEE-754 (`round(0.015, 2) == 0.01`).
  Both were fixed before any lane ran: an ambiguous contract produces disputes between lanes instead of
  measurement.
- **Round 1 resolved two contract gaps instead of leaving them to lane judgement.** The lane reported, rather
  than silently decided, that R-02's prose ("a string with no terminator is one sentence, except the empty
  string") contradicted its own pinned case (`"   "` -> sentences 0), and that R-02 pinned no case for text
  after the last terminator run. The Lead fixed the prose (a *blank* string is zero sentences) and pinned the
  missing case (`"Hello world. Goodbye"` -> 2 sentences: the tail after the last terminator run is a sentence
  of its own). The lane's implementation already matched both readings, so the amendment changed the contract,
  not the code.
- **The summary line is pinned as a literal before the two round-2 lanes run.** `summarize()` and the CLI both
  have to produce the same line, but the two lanes run in parallel and the CLI lane cannot import a module
  that may not exist yet. Pinning the exact format (`words=3 characters=21 lines=1 sentences=2
  reading_time=0.01`) removes the coupling: both lanes implement the same literal, and round 3 cross-checks
  that the CLI's output equals `summarize()` for the same input.
- **Five rounds, with parallelism only where the write scopes allow it.** R1 single lane (measure one lane
  cleanly), R2 two lanes (report + CLI, disjoint files), R3 two lanes (test audit + review, both read-mostly),
  R4 one lane (fix, because fixes touch the same files), R5 two lanes (packaging, then acceptance).

## Round 4 amendments (2026-11-26, Lead)

The round-3 lanes (task-73 tester, task-74 reviewer) reported the gaps that are now pinned in
`.swarm/requirements/textmetrics-lab.md`. Two decisions are worth writing down.

1. **CRLF: the CLI normalises line endings, the core does not.** `cli.py` reads the file in text mode,
   so a file containing `a\r\nb` measures 3 characters, while `count_characters("a\r\nb")` on the same
   text is 4. The alternative - making the CLI count raw bytes and the core translate - would have
   changed the public meaning of `count_characters` and would have contradicted the pinned case
   `"a\r\nb"` -> characters 4. Decision: keep both behaviours and document both (R-02 pins the core,
   R-04 pins the CLI) instead of forcing one view. A byte-order mark is treated the same way: it is
   decoded as U+FEFF and counted as an ordinary character, so the CLI and the core agree on it
   (6 characters for `"\ufeffHello"`).
2. **The requirement file is amended before the fix lane runs.** The tester deliberately left the eight
   unpinned edge cases alone, because pinning a contract is not a tester's call. The Lead measured every
   value from the implementation (scratch script `D:\project\.tmp-lead\probe_edges.py`) and pinned it in
   R-02, R-03, R-04, R-05, R-06, R-08, R-10 and R-13. The fix lane therefore implements a contract that
   already exists, instead of inventing behaviour and letting the contract follow it.