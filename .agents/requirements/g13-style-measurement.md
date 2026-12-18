# G13 — the style measurement

Work item: `g13-style-measurement`.

The instruction (the user's, m12240): *"remove tools/corpus-bench.mjs too, and we need a tool
to measure the code style of an implementation created by a developer/lane."*

The design is `.agents/designs/g13-style-measurement.md`. This file is the requirement set:
what must be true when the round is done, and how each claim is checked. The G12 precedent
holds — a removal has no design freedom, and the decision record carries what the design would
have carried — but Part B has a design, so it has one.

- **G13-1** — The corpus benchmark's harness is withdrawn: `tools/corpus-bench.mjs` and the
  suite that held it still are gone, and nothing in the tree runs them.
  - **check:** `tools/corpus-bench.mjs` and `test/corpus-bench.test.mjs` do not exist, and a
    search of the tree for `corpus-bench` returns no hit outside the records that describe the
    withdrawn harness (the `.agents/` history, which is amended, not rewritten).
  - **source:** the user's instruction, m12240; the G12 precedent
    (`.agents/requirements/g12-remove-the-instrument.md`, G12-1).

- **G13-2** — Everything that existed only to feed the harness goes with it: the pair file
  `.agents/corpus-pairs.json`, the generator `.agents/tools/corpus-pairs.mjs`, and the
  `.gitattributes` stanza that pinned the pair file byte for byte.
  - **check:** the three are gone, and `.gitattributes` no longer names the pair file.
  - **source:** the user's instruction, m12240; `.gitattributes:36-42` (the stanza names the
    generator that is withdrawn); `.agents/tools/corpus-pairs.mjs` (its only consumer is the
    withdrawn harness).

- **G13-3** — The runner runs the style suite where it ran the harness's suite, and the README
  states the count the runner runs.
  - **check:** `test/run.mjs`'s suite list holds the new suite and not the old one; the
  runner's suite count and the count the README states are equal (the method suite checks
  this itself: `test/method.test.mjs:697-715`).
  - **source:** the README's own claim, `README.md:468-470`; the method suite.

- **G13-4** — The style measurement exists: it takes an implementation, decides a named set of
  the corpus's style rules, and reports counts and locations. It scores nothing and grades
  nothing.
  - **check:** `node tools/code-style/check.mjs <path>` on a file that violates a decided rule
  prints the rule id, the file and the line, and exits 1; on a file that violates nothing it
  exits 0; the report carries a `FINDINGS:` count and a `NOT MEASURED` section, and no score
  and no grade.
  - **source:** the user's instruction, m12240; the design §1 and §4.

- **G13-5** — Every decision the tool makes is anchored to a corpus rule id, and the tool
  refuses to measure when a rule it implements has moved.
  - **check:** a finding cites the rule id (`python#15#1`); with a craft copy whose
  `python.md` §15 bullet 1 is edited, the tool exits 2 and names `python#15#1` on stderr and
  measures nothing.
  - **source:** the design §1 (property 2) and §3; the corpus's own rule that the craft text
    must stay true (`skills/swarm-engineering/shared.md` §3, the "Keep the docstring true"
    rule, and the plugin's T3 requirement).

- **G13-6** — The tool names what it did not decide: the rules it leaves open, with the
  reason, and the files whose language the corpus does not cover.
  - **check:** the report's `NOT MEASURED` section names a file the corpus has no rule set for
  (a `.js` file) and the corpus rules the tool leaves open.
  - **source:** the design §1 and §4.2; the plugin's T7 requirement
    (`.agents/requirements/global-design.md`: the plugin names what it did not measure).

- **G13-7** — The measurement is held still by a gate: one fixture per decided rule that
  violates it, and the drift, the skipped file and the no-write proof.
  - **check:** `test/style-check.test.mjs` holds a red proof for each of the fifteen decided
  rules (each fixture yields a finding citing that rule's id), a green fixture, a drift
  fixture, a skipped-extension fixture and a proof that the tool writes nothing; the suite
  exits 0.
  - **source:** the design §5; the plugin's T1 requirement (every instrument can fail) and T4
    (every shipped module named by a test).

- **G13-8** — The plugin's own gates hold the new modules: the module-coverage baseline
  records each new shipped module's line span and longest function, and the README's file tree
  names the new tool.
  - **check:** `test/module-coverage.test.mjs` exits 0; `test/fixtures/health-baseline.json`
  holds one entry per shipped module, including the new tool's, and no entry for the withdrawn
  harness; `README.md`'s file tree names `tools/code-style/check.mjs`.
  - **source:** the module-coverage gate (`test/module-coverage.test.mjs`); the G12 precedent
    for the baseline record.

- **G13-9** — The records that described the harness are amended in place with the date, and
  the ledger carries the round.
  - **check:** `.agents/ledger.md` holds a G13 row; the `.agents/` records that describe the
    harness carry a dated amendment naming the withdrawal; no record of the harness was
    deleted.
  - **source:** the G12 precedent (`.agents/decisions/2026-12-09-the-instrument-is-removed.md`,
    `.agents/reports/g12-remove-the-instrument.md`).

- **G13-10** — The three style modules are collected under one directory, `tools/code-style/`,
  and the command line is `node tools/code-style/check.mjs <path>`.
  - **check:** `tools/code-style/rules.mjs`, `tools/code-style/detectors.mjs` and
    `tools/code-style/check.mjs` exist and no module of the measurement stands anywhere else in
    the tree; `node tools/code-style/check.mjs --help` prints the usage and exits 0; the
    module-coverage baseline records the three paths and the suite names all three.
  - **source:** the user's instruction, m12990: *"collect them as tools/code-style/*"*.

**Amended 2026-12-10 (the user's instruction, m12990):** the three modules are collected under
`tools/code-style/`, and G13-10 states the collection. The paths named in G13-4, G13-7 and
G13-8 are the paths the modules now stand at; the claims themselves are unchanged, because the
collection moves three files and changes no line of any of them.

## What this round does not claim

- The tool measures five languages and not JavaScript, so the plugin's own source is not
  measured by it. A JavaScript section in the corpus would be a change to the craft.
- The decided clauses are the mechanical ones. A file can satisfy all fifteen and still be
  badly written.
- The detectors read text, not a parse tree; they are written to be quiet on ordinary code.
