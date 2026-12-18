# G13 round report — the style measurement

**Round:** G13 (ledger row `global-design r18`).
**Instruction:** the user's, m12240: *"remove tools/corpus-bench.mjs too, and we need a tool to measure the code style of
an implementation created by a developer/lane."*
**Design of record:** `.agents/designs/g13-style-measurement.md`.
**Requirement set:** `.agents/requirements/g13-style-measurement.md`.

**Amended 2026-12-10 (the user's instruction, m12990: *"collect them as tools/code-style/*"*):** the three style
modules are collected under `tools/code-style/` — `rules.mjs`, `detectors.mjs`, `check.mjs` — and the paths in this
report are the paths they now stand at. The collection moves three files and changes no line of any of them: the
rule texts, the decisions, the report, the exit codes and the 97 checks are the same ones §2 below records. The
suite keeps its name (`test/style-check.test.mjs`); the user named the tools directory, and the suite is not a tool.

---

## 1 What changed

| File | Change |
| --- | --- |
| `tools/corpus-bench.mjs` | **deleted** (978 lines) — the corpus benchmark's harness, on the user's instruction |
| `test/corpus-bench.test.mjs` | **deleted** — the harness's gate; nothing runs it now |
| `.agents/corpus-pairs.json` | **deleted** — the pair file that existed only to feed the harness |
| `.agents/tools/corpus-pairs.mjs` | **deleted** — the generator that wrote the pair file |
| `.gitattributes` | the stanza that pinned `.agents/corpus-pairs.json` byte for byte is gone |
| `tools/code-style/rules.mjs` | **new** — the corpus-anchored rule table: the fifteen decided rules, the sixteen rules left open, the language map, and the anchoring check |
| `tools/code-style/detectors.mjs` | **new** — the per-language detectors |
| `tools/code-style/check.mjs` | **new** — the command line, the report and the exit code (the three modules were first shipped as `tools/style-rules.mjs`, `tools/style-detectors.mjs` and `tools/style-check.mjs`, and were collected under `tools/code-style/` on 2026-12-10) |
| `test/style-check.test.mjs` | **new** — the gate: one red proof per decided rule, the drift refusal, the file with no rule set, and the proof that the tool writes nothing |
| `test/run.mjs` | the suite entry `corpus-bench.test.mjs` → `style-check.test.mjs` (the suite count stays 18) |
| `test/fixtures/health-baseline.json` | the harness's entry deleted; the three new modules added with their measured spans; the `previous` record rewritten for this round |
| `README.md` | the file tree names the style measurement; the Tests prose names the style gate |
| `.agents/designs/plugin-global-design.md` | two dated amendments: what the plugin loses and gains, and the instrument that sits outside the six layers |
| `.agents/requirements/global-design.md` | T1 amended with the same dated note |
| `.agents/designs/g11-the-corpus-is-a-benchmark.md` | amended in place: the benchmark is withdrawn, what the design no longer carries, and the replacement |
| `.agents/requirements/g11-the-corpus-is-a-benchmark.md` | amended in place: the withdrawn requirements, the ones still standing, the withdrawn interfaces |
| `.agents/reports/g11-round-report.md` | amended in place: the subject is withdrawn; every count stays as it was written |
| `.agents/reports/g11-corpus-pairs.md` | amended in place: the pair file and its generator are withdrawn; the measured table stays |
| `.agents/reports/g12-remove-the-instrument.md` | amended in place: the benchmark G12 left alone is withdrawn |
| `.agents/designs/g13-style-measurement.md` | **new** — the design of record, with three corpus texts corrected after the rule-table lane read the corpus |
| `.agents/requirements/g13-style-measurement.md` | **new** — the requirement set for this round |

---

## 2 The claims and their verdicts

| id | claim | verdict | evidence |
| --- | --- | --- | --- |
| G13-1 | The harness and its gate are gone, and nothing runs them | VERIFIED | `git rm` removed `tools/corpus-bench.mjs` and `test/corpus-bench.test.mjs`; a repo-wide grep for `corpus-bench` returns no runnable reference — the only remaining mentions are the `.agents` records, amended in place as history |
| G13-2 | The pair file, its generator and the `.gitattributes` stanza go with it | VERIFIED | `.agents/corpus-pairs.json` and `.agents/tools/corpus-pairs.mjs` are deleted; `.gitattributes` ends with the golden-file rule and holds no `corpus-pairs` stanza |
| G13-3 | The runner runs the style suite where the harness's suite ran, and the README states the count the runner runs | VERIFIED | `test/run.mjs:45` lists `style-check.test.mjs` in the place of `corpus-bench.test.mjs`, so the count stays 18; `node test/run.mjs` → 18 test suites, 1648 checks executed. The method suite (`test/method.test.mjs:697-715`) counts the suite names in the runner and requires every "(N suites" number in the README to equal that count — the count did not move, so the README's `(18 suites, N checks)` stays true, and its 172 checks pass |
| G13-4 | The style measurement exists: it takes an implementation, decides a named set of corpus rules, reports counts and locations, and no score | VERIFIED | `node tools/code-style/check.mjs <path>` prints `STYLE MEASUREMENT — <target>`, `CORPUS: skills/swarm-engineering (python, java, go, typescript, rust — section 15)`, `MEASURED: N files, M lines`, `FINDINGS: N` (each finding: the rule id, the corpus text, the file, the line, the message) and `NOT MEASURED` (each skipped file with its reason, each open rule with its reason). Exit 0 measured with nothing found, 1 measured with findings, 2 refused. A live run on a file with a badly named python function: 4 findings, each with its rule id and its line, exit 1. The report carries counts and places — no score, no grade |
| G13-5 | Every decision is anchored to a corpus rule id, and the tool refuses (exit 2) when a rule moved | VERIFIED | Every finding cites `<language>#<section>#<ordinal>` (python#15#1 … rust#15#3). `tools/code-style/rules.mjs` holds the corpus's own sentences and `verifyAnchors` re-reads the corpus at run time; when the gate's fixture edits the corpus copy's python §15 bullet, the tool prints `drift: python#15#1` with the expected and the found text on stderr, measures nothing and exits 2 |
| G13-6 | The tool names what it did not decide | VERIFIED | The report's `NOT MEASURED` section lists all sixteen open rules with their reasons (shared#3#63…67, python#15#4, typescript#15#2, #4, #5, #6, java#15#4, #5, go#15#4, #7, rust#15#2, #4) and names every file the corpus has no rule set for ("the corpus carries no rule set for JavaScript"). The accounting closes exactly: the five language files carry 26 §15 bullets = 15 decided + 11 open, and the 5 shared rules make 16 open in all |
| G13-7 | The gate carries one red proof per decided rule, the drift refusal, the skipped file and the no-write proof | VERIFIED | `node test/style-check.test.mjs` → SUITE CHECKS: 97, ALL CHECKS PASSED, exit 0: fifteen red fixtures (one per decided rule, each firing only its own rule and naming the file and the line), a clean fixture of one file per language, the drift fixture (exit 2, `python#15#1` named), a skipped-extension fixture, and a no-write proof (a tree snapshot before and after). The suite can fail: on copies outside the repository, muting the python detector turned 9 checks red and muting the anchoring check turned 5 red |
| G13-8 | The module-coverage baseline records each new module, and the README's file tree names the tool | VERIFIED | `test/fixtures/health-baseline.json` records the three new modules with the gate's own measured numbers (code-style/rules 319 lines, `loadCorpus` 40 from line 262; code-style/detectors 775, `rustNameFindings` 48 from 684; code-style/check 373, `main` 50 from 324) and no longer records the harness; `node test/module-coverage.test.mjs` → SUITE CHECKS: 13, ALL CHECKS PASSED. `README.md:458` names the tool in the shipped-file tree |
| G13-9 | The records are amended in place with the date, and the ledger carries the round | VERIFIED | The five records that described the harness are amended in place with the date, the round and the ledger row (`.agents/designs/g11-the-corpus-is-a-benchmark.md:14`, `.agents/requirements/g11-the-corpus-is-a-benchmark.md:12`, `.agents/reports/g11-round-report.md:15`, `.agents/reports/g11-corpus-pairs.md:10`, `.agents/reports/g12-remove-the-instrument.md:8`); this round's design of record and requirement set are new files; the ledger carries the row `global-design r18 (G13 — the style measurement)`. `.agents/reports/g11-corpus-series.md` was checked and needs no amendment: it names no withdrawn artefact (its only reference to G11 is the requirement file's own id), and the generator that writes it, `.agents/tools/corpus-series.mjs`, never read the pair file, so nothing it produces changed |
| G13-10 | The three style modules are collected under `tools/code-style/`, and the command line is `node tools/code-style/check.mjs <path>` | VERIFIED | `git mv` moved the three modules to `tools/code-style/rules.mjs`, `tools/code-style/detectors.mjs` and `tools/code-style/check.mjs`; a repo-wide search for `style-rules.mjs`, `style-detectors.mjs` and `style-check.mjs` outside `.agents/` returns no hit, so no module of the measurement stands anywhere else in the tree. The corpus default and the craft import were repointed to the new depth (`join(HERE, '..', '..')`, `'../../craft/parse-craft.mjs'`), and the suite's import and CLI path with them. `node tools/code-style/check.mjs --help` → the usage, exit 0; a live measurement of a python file with a badly named function → 3 findings, each with its rule id, its file and its line, exit 1; a missing path → one diagnostic on stderr, exit 2. `node test/run.mjs` → 18 test suites, 1648 checks executed, ALL SUITES PASSED, exit 0 — the module-coverage gate (13 checks) holds the three new paths, and the style gate (97 checks) is unchanged |

**VERIFIED BY EXECUTION: 10 of 10 claims.**

The whole suite, run from the repository root:

```
node test/run.mjs
18 test suites, 1648 checks executed
ALL SUITES PASSED (18 suites, 1648 checks)
exit 0
```

One defect was found by the coordinator's own run, not by the lane's: the CLI's `parseArgs` collected the paths
into a local array and returned an object that never carried them, so every run threw before it measured. The lane
fixed it and re-ran the suite green. The gate was then proved able to fail by muting the python detector (9 checks
red) and the anchoring check (5 checks red) on copies outside the repository.

---

## 3 What is no longer measured anywhere

The corpus benchmark measured a *pilot*: an agent's edits to a copy of the corpus, judged against the corpus's
clauses, in four arms (no-op, informed, oracle, and the agent's own attempt), with ten series rows and a CRLF proof.
With the harness, the pair file and the generator, that measurement is gone: no pilot is run, no arm is compared, no
series row is produced, and the corpus's clauses are no longer counted across a developer's work. The corpus itself
does not go: the craft's text is still the corpus, the craft-truth and craft-examples gates still hold it true, and
the worked examples the craft ships are unchanged.

What takes its place is narrower and mechanical. The style measurement decides fifteen of the corpus's style rules
against an implementation, one file at a time, and names the sixteen it leaves open. It does not decide the corpus's
other clauses, and it does not run an agent.

---

## 4 What this round does not prove

- **Not JavaScript.** The corpus has no JavaScript rule set, so the tool does not measure JavaScript — including the
  plugin's own modules.
- **Not quality.** The report counts findings and names places. It has no score and no grade, and it is not a measure
  of whether an implementation is good.
- **Not a parser.** The detectors read a file's text, not its parse tree. A construct that only a grammar would
  reveal is not decided.
- **Not the tools' verdicts.** `rustfmt`, `clippy`, `gofmt`, `prettier` and `doclint` stay where the corpus puts them:
  in CI's hands. The sixteen open rules say which ones and why.
