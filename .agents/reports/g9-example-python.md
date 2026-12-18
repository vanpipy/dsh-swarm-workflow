# G9 — the six Python worked examples now describe their API

Round G9, the Python lane. Board task: **task-42**. Requirement set of record:
`.agents/requirements/g9-example-descriptions.md` (G9-1, G9-2, G9-3, G9-4, G9-5, G9-6).
File owned: `skills/swarm-engineering/languages/python.md` — the only repository file changed.
Date: 2026-12-08. **Amended the same day after the lead falsified one of my descriptions by
execution** — see the correction note in element 5 and element 7.

House rules applied: `skills/swarm-engineering/shared.md:238-239` — *"A docstring says what the
caller must know: the contract, the arguments, the return value, the failure modes."* — and the
language's own §15 (`python.md:228-230`) — *"A function docstring says what the caller must know —
the contract, not the type, which the signature already carries."* The model copied is the house
reference `python#15#3`: one sentence of summary, and only when the caller must know more, one line
of contract.

## 1. What you changed and why

Five examples gained a description; one was left byte-identical. **Two of the five were rewritten
after the lead falsified them by running the code** — the current text is in the table, and the
correction note is in element 5. Line numbers are **after** this edit.

| rule id | the description, verbatim | what the caller now knows that they did not know before |
|---|---|---|
| `python#6#1` (`python.md:87-89`) | `"""Fetch every id concurrently.`<br>`One timed-out fetch cancels the rest; the timeouts are logged together.`<br>`"""` | The fetches run concurrently; **one timeout cancels the sibling fetches**, and the timeouts are reported in one log line rather than raised. Before, the caller could only guess whether the timeout surfaced — and my first wording guessed wrong (element 5). |
| `python#7#3` (`python.md:117-119`) | `"""Write the export header into a temporary directory.`<br>`The directory is removed when the block ends, so keep what you need inside it.`<br>`"""` | The directory does not outlive the block, so anything the caller wants to keep has to be written inside it. Before, the snippet's lifetime was unstated. |
| `python#11#5` (`python.md:176-178`) | `"""Return the text of every file in `paths`.`<br>`Results keep the order of `paths`; one unreadable file fails the call.`<br>`"""` | The return value is the file texts in the order of `paths`, and there is no partial result: one unreadable file fails the whole call. Before, neither the ordering nor the failure mode was stated. |
| `python#12#2` (`python.md:194`) | `"""The export writes its header row before any data row."""` | Which behaviour the test pins — the header row comes first. Nothing else was true of the caller, so there is no contract line (the brief: a contract line only *when the caller must know more*). |
| `python#18#2` (`python.md:278-280`) | `"""Return True when `given` matches `expected`.`<br>`Tokens with non-ASCII characters raise TypeError.`<br>`"""` | The return is True on equality, False otherwise, and **a non-ASCII token raises `TypeError`** — the failure mode a caller comparing user-supplied tokens hits first. Before, the function looked like a plain `==`, and my first wording promised a timing property it could not support (element 5). |
| `python#15#3` (`python.md:235-238`) | **untouched, byte-identical** | — it is the house model: the requirement file says of it *"this round does not touch it: `python#15#3` (`skills/swarm-engineering/languages/python.md:222-233`) is the house shape every other lane imitates"* (`.agents/requirements/g9-example-descriptions.md:90-92`), and it already carried a docstring. |

No rule text, meta line, floor, source, code body or section bullet was touched: `git diff
--numstat` reports **13 insertions, 0 deletions** — additions only (each correction replaced one
prose line with one prose line, so the line count did not move).

## 2. The baseline

Measured before the first edit, with the repository's own parser (`craft/parse-craft.mjs` →
`parseExamples`) and the gate's own block shape (`test/craft-examples.test.mjs:132-137`).

```
node test/craft-examples.test.mjs
  FAIL  the example describes its api: python#6#1
  FAIL  the example describes its api: python#7#3
  FAIL  the example describes its api: python#11#5
  FAIL  the example describes its api: python#12#2
  ok    the example describes its api: python#15#3
  FAIL  the example describes its api: python#18#2
  ... (java 6, typescript 6, rust 5 also failing at that moment)
  SUITE CHECKS: 601
  FAILURES: 22
  exit 1
```

| rule id | code lines | example chars | describes its API |
|---|---|---|---|
| python#6#1 | 7 | 336 | no |
| python#7#3 | 3 | 262 | no |
| python#11#5 | 4 | 271 | no |
| python#12#2 | 4 | 255 | no |
| python#15#3 | 9 | 355 | yes |
| python#18#2 | 2 | 235 | no |

`FILE_CHARS = 1714` (cap 2400), `EXAMPLE_COUNT = 6`, described **1 of 6**.
`git diff --numstat -- skills/swarm-engineering/languages/python.md` → empty (the file was clean);
`git status --porcelain -- craft/craft-map.json` → empty (the map was untouched before I started).

## 3. What you saw as risky or uncertain, and how that shaped the order of the work

* **The brief's premise about my file was one example too wide.** The lead's dispatch said "your
  file's six are among them" (the failing ones). Five are; `python#15#3` already passed and is the
  reference model that G9 explicitly exempts. I read the requirement file before editing
  (`:90-92`) and left that example byte-identical rather than "improving" the model the round
  measures against.
* **The character cap was the only thing that could have forced a rewrite.** 1714 of 2400 used; five
  docstrings cost about 560 characters. I measured the file *before* the first edit, so I knew the
  budget was there before I chose the wording — and the wording could be chosen for the contract
  rather than for the cap.
* **The line cap is stated twice and the two statements differ.** The requirement file (G9-6) says
  the per-example cap "does not move" at 12 lines; the gate's own `CAPS.perExampleLines` is 14
  (`test/craft-examples.test.mjs:80-85`), and the comment at `test/craft-examples.test.mjs:72-79`
  explains the move (12 → 14) that G9-6 does not record. I sized every example to satisfy **both**
  (longest is 10 lines), so the file passes under either reading and the round does not depend on
  who is right.
* **`python#7#3` has no function.** It is a module-level `with` block, so there is no `def` for a
  docstring to live in. Two house forms were available: a module docstring above the block, or
  wrapping the block in a `def`. The brief forbids changing the demonstrated API or rewriting the
  sample, and G9-3 lists no Python repair, so I chose the module docstring — Python's own form for
  "what this module is for" (`python.md:228`) — placed directly above the `with` block. **This is
  the one judgement call in the lane**, and it is disclosed here rather than buried.
* **The descriptions had to avoid the bound rule.** Each description states the contract in the
  caller's terms and does not repeat the bullet the example is bound to. The clearest case is
  `python#7#3`: the bound bullet (§7#3) says the directory "cleans up after itself, including when
  the body raises"; the description states the lifetime of the directory and what the caller must
  therefore do, and leaves the "including when the body raises" clause on the card where the rule
  lives.
* **The risk I did not act on — and should have.** The descriptions were written from the
  language's documented behaviour, and the round's whole claim is that a description is *true*.
  A documented behaviour I did not run is a belief, not a fact; `python#6#1` turned out to be one
  (element 5). The gate cannot catch this: it accepts any `"""` block, so "describes its API" and
  "is true" are different properties and only the second one matters. If I had executed each
  example's shape before writing its prose, the false clause would never have been written.

## 4. How you organised the work

* Budget: **22 calls** for the first pass — used **16** for the investigation phase (10 to read and
  measure, 5 to edit, 1 to verify), 3 for the report and the board, 3 unused. The correction pass
  the lead authorised had its own budget of **12 calls** — used **12**: 1 to write the probe file,
  1 to run the two probes, 1 to re-read the file, 2 edits, 1 to run the gate/suite/git, 3 to
  measure the cap convention (one of those three crashed on a bad `JSON.stringify` of an empty
  array and was re-run), 1 to re-read this report, 1 to write it, 1 to message the lead.
* The five edits were five surgical `edit` calls, each anchored on the `def`/`with` line it
  describes. Nothing else in the file could be rewritten by accident; the diff proves it (13
  insertions, 0 deletions, no line-ending churn).
* The measurement script of the first pass lives in `%TEMP%\g9py-measure.mjs`, **outside** the
  repository, and it imports the repository's own parser — so the numbers I report are the gate's
  numbers, not a re-implementation of them.
* The correction pass's probe files live in `D:\project\g9\` — `probe-taskgroup.py` (the lead's)
  and `probe-python-claims.py` (mine) — **outside** the repository, so no probe file is added to the
  plugin tree.
* No git write command was run. `git diff` and `git status` are read-only queries.
* The craft guidance delivered with this turn (`python#1`, `python#3`, `python#12`, `python#19`)
  was read before the edit; `python#12` (Testing) bears on `python#12#2` — *"Assert on the
  behaviour"* — which is exactly what that example's one-line description states.

## 5. How you verified

### 5a. The gate, after the correction

```
node test/craft-examples.test.mjs
  ok    the example describes its api: python#6#1
  ok    the example describes its api: python#7#3
  ok    the example describes its api: python#11#5
  ok    the example describes its api: python#12#2
  ok    the example describes its api: python#15#3
  ok    the example describes its api: python#18#2
  ok    the file's examples stay inside the character cap: skills/swarm-engineering/languages/python.md
  FAIL  the example describes its api: java#6#1 … java#18#3   (6, another lane)
  SUITE CHECKS: 601
  FAILURES: 6
  exit 1
```

All six of my rule ids print `ok the example describes its api` and **no FAIL line names
python.md**. The six remaining failures are the java lane's file (the rust lane has landed since
my first pass, so its five failures are gone). The suite still exits 1 — on java's file, not mine.

```
node test/run.mjs
  15 test suites, 1518 checks executed
  1 of 15 SUITE(S) FAILED (1518 checks executed)
  exit 1
```

```
git diff --numstat -- skills/swarm-engineering/languages/python.md   →  13   0
git status --porcelain -- craft/craft-map.json                      →  (empty)
```

### 5b. Correction note — one of my descriptions was false, and execution is what showed it

**What was falsified.** The description I first wrote for `python#6#1` read *"A timed-out fetch is
logged; the others still finish."* The second clause is false: when one task inside an
`asyncio.TaskGroup` raises, the group cancels the remaining tasks, so the sibling fetches do **not**
finish. The claim was the opposite of the behaviour, and it was the most dangerous kind of wrong —
it told the caller the opposite of what a timeout costs them.

**How it was falsified.** The lead ran a probe of the example's shape and sent me the output; I
then re-measured every claim in the file myself. There *is* a Python interpreter on this host —
`D:\project\swarm-lab\.venv\Scripts\python.exe`, **Python 3.12.0** — which contradicts the brief's
caveat that no runtime exists (see element 7).

```
& 'D:\project\swarm-lab\.venv\Scripts\python.exe' 'D:\project\g9\probe-taskgroup.py'
logged: some fetches timed out
PYTHON: 3.12.0
FINISHED: []

& 'D:\project\swarm-lab\.venv\Scripts\python.exe' 'D:\project\g9\probe-python-claims.py'
PYTHON: 3.12.0
PLATFORM: win32
6#1 one timeout  -> finished: [] | log lines: 1 ['some fetches timed out']
6#1 two timeouts -> finished: [] | log lines: 1 ['some fetches timed out']
6#1 no timeout   -> finished: [0, 1, 2] | log lines: 0 []
7#3 inside the block: exists=True content='id,total\n'
7#3 exists after the block: False
7#3 exists after a raising body: False
11#5 returned: ['content-0', 'content-1', 'content-2']
11#5 order equals the order of paths: True
11#5 one unreadable file -> FileNotFoundError [Errno 2] No such file or directory: '…\absent.txt'
12#2 header-first export -> the example's assertion holds: True
12#2 rows-first export   -> the example's assertion holds: False
18#2 equal: True
18#2 unequal: False
18#2 non-ascii -> TypeError comparing strings with non-ASCII characters is not supported
18#2 ns/call equal      : [78.5, 71.2, 73.7, 75.7, 71.1] median 73.7
18#2 ns/call unequal    : [80.9, 78.7, 79.1, 77.6, 74.2] median 78.7
18#2 ns/call shorter    : [73.6, 80.7, 78.8, 67.0, 75.4] median 75.4
18#2 equal/unequal median ratio: 0.937
```

**The corrected `python#6#1` description** (three lines, the house shape of `python#15#3`, no
mechanism names — the group and the `except*` clause are §6's mechanism and naming them would turn
the description into a rule restatement):

```python
    """Fetch every id concurrently.
    One timed-out fetch cancels the rest; the timeouts are logged together.
    """
```

Each clause is now measured: *"cancels the rest"* — `finished: []` with one timeout and with two;
*"the timeouts are logged together"* — **one** log line for one timeout and for two, and no log line
when nothing times out.

**The other four descriptions, checked by execution.**

| rule id | claim | measured | verdict |
|---|---|---|---|
| `python#7#3` | the directory is removed when the block ends | exists inside the block `True`, after the block `False`, after a raising body `False` | holds as written — unchanged |
| `python#11#5` | results keep the order of `paths`; one unreadable file fails the call | returned `['content-0','content-1','content-2']` in path order (`order equals the order of paths: True`); a missing file raised `FileNotFoundError` out of the call, so there is no partial result | holds as written — unchanged |
| `python#12#2` | the export writes its header row before any data row | a header-first export makes the example's assertion hold (`True`), a rows-first export makes it fail (`False`) — the assertion discriminates exactly the sentence | holds as written — unchanged |
| `python#18#2` | the comparison takes the same time for every pair of tokens | **not supportable as written** — see below | **rewritten** |

**Why `python#18#2` was rewritten.** Three problems, only one of them fatal. (i) *It restated the
bound rule*: the bullet the example is bound to (§18#2, `python.md:272-273`) already says
"`secrets.compare_digest` for a constant-time comparison", and the house form forbids a
description that repeats the section's own rule. (ii) *It was broader than the evidence*: "for
every pair of tokens" covers pairs of different lengths and non-ASCII tokens; my measurement is a
timing average (equal median 73.7 ns, unequal 78.7 ns, shorter 75.4 ns — the series overlap, so it
is consistent with content-independence but does not prove it), and it cannot speak to
non-ASCII tokens at all. (iii) *It hid the real failure mode*: the probe shows
`TypeError: comparing strings with non-ASCII characters is not supported`, which is exactly what a
caller comparing user-supplied tokens hits first. The replacement states only what was measured:

```python
    """Return True when `given` matches `expected`.
    Tokens with non-ASCII characters raise TypeError.
    """
```

`equal: True`, `unequal: False`, `non-ascii -> TypeError` — every clause of the new sentence is a
probe output line.

**One command failed and was re-run.** The exploratory `node -e` that listed the parser's exports
also called `JSON.stringify(r[0])` on an empty array and threw (`TypeError: Cannot read properties
of undefined (reading 'slice')`); the same call had already printed the cap constants
(`test/craft-examples.test.mjs:80-85`) and the export list, and the measurement was re-run in a
fixed script. No repository file was touched by it.

## 6. Before / after, with numbers

| rule id | code lines before → after | example chars before → after | describes its API before → after |
|---|---|---|---|
| python#6#1 | 7 → 10 → 10 | 336 → 438 → **456** | no → yes → yes (rewritten) |
| python#7#3 | 3 → 6 → 6 | 262 → 400 → 400 | no → yes → yes |
| python#11#5 | 4 → 7 → 7 | 271 → 403 → 403 | no → yes → yes |
| python#12#2 | 4 → 5 → 5 | 255 → 319 → 319 | no → yes → yes |
| python#15#3 | 9 → 9 → 9 | 355 → 355 → 355 | yes → yes → yes (untouched) |
| python#18#2 | 2 → 5 → 5 | 235 → 360 → **349** | no → yes → yes (rewritten) |
| **file total** | — | **1714 → 2275 → 2282** (cap 2400, **118 left**) | **1 of 6 → 6 of 6** |

The correction moved the file by **+7 characters** (`python#6#1` +18, `python#18#2` −11) and by
**zero lines**: each rewritten description replaced one prose line with one prose line, so the
code-line counts are unchanged from the first pass (10/6/7/5/9/5).

*How the example characters are measured* — the repository's own parser (`craft/parse-craft.mjs` →
`parseExamples`), counting each example from its meta line through its closing fence, exactly as
the gate does. The measure is self-validated: reconstructing the pre-correction text in memory and
measuring it again reproduces **2275** exactly, and the corrected file measures **2282**.

Caps, against the gate's own `CAPS` (`test/craft-examples.test.mjs:80-85`): six examples (six);
longest example 10 lines (cap 14, and ≤ 12 under the requirement file's reading); longest example
456 characters (cap 1200); file 2282 characters (cap 2400). The gate confirms each of these with
its own `ok` lines.

## 7. What I deliberately did not do, and what I could not verify

**Deliberately not done:**

* `python#15#3` — the house model — left byte-identical, on the requirement file's own instruction.
* No meta line, rule id, floor, source URL, section bullet, code body or frontmatter changed; no
  example added, removed, moved or reordered (the diff is additions only, and the gate's own
  "the example is in the file byte-identically" / "the declaration and the meta line agree on …"
  checks pass for all six).
* `craft/craft-map.json` not touched — the coordinator owns it. G9-5 asks for a dry run of
  `.agents/tools/regenerate-examples.mjs` to prove the map's `examples` key is unchanged; that tool
  is the coordinator's to run, and the same fact is proved here by `git status --porcelain -- craft/
  craft-map.json` returning empty (the map is byte-unchanged, and it carries no code).
* `craft/inject.mjs` and `test/craft-examples.test.mjs` not touched (round G2's and the
  coordinator's files).
* No other language file touched; no git write command run.
* The example **code** was not restructured to make a description easier to write — in particular
  `python#7#3` still has no `def`, and `python#6#1` still names no mechanism.

**Not verified — stated plainly:**

* **Amended: a Python runtime does exist on this host.** The first version of this report said no
  interpreter was available, on the brief's word. That was wrong:
  `D:\project\swarm-lab\.venv\Scripts\python.exe` is **Python 3.12.0** and runs every probe in
  element 5b. The brief's caveat, not the host, was wrong. The runtime is a 3.12 interpreter, so
  the `except*` / group semantics the example depends on are available (3.11+), and the probes ran
  against 3.12.0.
* **What the probes executed is not the corpus's code.** `python#6#1` calls `fetch(i)` and
  `logger`, and `python#12#2` calls `export_rows(out)`; none of those three is defined in the
  corpus, so the probes supplied stand-ins with the same shape and behaviour under test (a fetch
  that raises `TimeoutError`, an export that writes a header then rows). What is verified is the
  **behaviour each description talks about** — cancellation, cleanup, ordering, the header-first
  assertion, `compare_digest`'s result and its `TypeError` — not that the shipped snippet runs
  inside a project that supplies those helpers.
* **The constant-time property of `compare_digest` is not proved by my measurement.** A timing
  average over 100 000 calls cannot establish it; the equal and unequal series overlap (medians
  73.7 ns and 78.7 ns), which is consistent with content-independence and proves nothing beyond
  that. It is a documented property of the standard library, and the section's own bullet carries
  it; the description therefore no longer claims it.
* The corpus-level count is **not** re-derived by me: I measured only this file. The corpus claim
  ("30 of 30 describe") belongs to the coordinator's round report.
* The gate is a shape check. It cannot distinguish a good contract from a wrong one — my first
  pass is the proof: five descriptions passed the gate, and one of them was false. The gate's
  `ok the example describes its api` is necessary, not sufficient.

## 8. The statement about my own prompt

**Yes.** My own prompt carries a section headed *"Code Health and Change Risk Policy"* (§7.0). It
opens:

> "Code health informs implementation strategy, delegation, verification, and acceptance. It does
> not replace the task's functional requirements or justify unrelated refactoring."

and §7.7 (Acceptance Principle) says:

> "A change is acceptable when required behavior is verified, relevant architectural and
> maintainability risks are acceptable or explicitly reported, and any material regression is
> resolved or explicitly accepted by the appropriate decision-maker."

What it changed in this lane: the change risk was Low (one file, prose-only, additions only, no
behaviour touched), so the strategy was a focused implementation with a targeted verification —
the five gate checks that name my file, plus the caps measured with the repo's own parser — rather
than a broad one.

What the correction added to that: §7.7's "required behavior is verified" is the clause the first
pass failed. The gate is the project's own check, and it passed while a description was false —
which is exactly the case §8.1 of the same prompt names: *"A successful command is not proof of
requirements it does not test."* The verification that caught it was running the behaviour the
prose talks about. For a lane whose deliverable is prose about runtime behaviour, that is the
project's own check too, and I should have run it before writing the prose rather than after.
