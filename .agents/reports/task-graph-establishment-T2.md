# task-graph-establishment / T2 — the written id line of a requirement block

Requirement: **`task-graph-establishment/T2`** (board task-7, owner `id-reader`).
Durable copy: `.agents/requirements/task-graph-establishment.md`, block T2 (lines 29-43). The board task's `description` carries the same requirement, check and source — no conflict between the two.

## What changed — one file, `tools/task-graph/derive.mjs`

| Where | Change |
|---|---|
| `tools/task-graph/derive.mjs:70-73` | two new constants: `ID_FIELD_RE` (a line of the shape `id: R1`) and `ID_VALUE_RE` (the id value is **one token** — no spaces, no colon, so it cannot break the `req:<work-item>:<id>` namespace) |
| `tools/task-graph/derive.mjs:320-331` | **headed mode**: an `id:` line sets the id of the open block; when no block is open it opens one (the id line heads a block of its own). The line is *consumed* — it never becomes prose |
| `tools/task-graph/derive.mjs:345-393` | **chunked mode**: the chunks are now a list that carries its line range; a chunk holding nothing but an `id:` line is merged into the chunk that follows it; inside a chunk an `id:` line sets the block's id and is consumed |

Nothing else was edited. `README.md`, `tools/task-graph/build.mjs` and `docs/graph-capability/` were already modified in the working tree by other lanes; the only file of mine in `git status --porcelain` is `tools/task-graph/derive.mjs`.

```
 M README.md                      <- not mine (another lane)
 M tools/task-graph/build.mjs     <- not mine (another lane)
 M tools/task-graph/derive.mjs    <- mine
?? .agents/
?? docs/graph-capability/        <- not mine (another lane)
```

## The rules the reader now applies (this is the contract for the corpus task, task-11)

1. **Precedence** — a written `id:` line outranks the heading token; the heading token outranks the positional `#N`.
   *Why*: the `id:` line is the carrier the design asks for (`§R2.4`); a disagreement between the two is then **visible**: the node id follows the `id:` line, so a `covers:` token that still cites the heading id dangles and the dangling-pointer finding fires. Under the other precedence the disagreement would be invisible.
2. **The id line is metadata** — consumed, never appended to the requirement text. Before this change `id: R7` was swallowed as prose and the requirement read *"The block names its own id. id: R7"*.
3. **The id value is one token** — letters, digits, `.`, `_`, `-`, `/` (so `R7`, `T1`, `R-01`, `graph-lab/R-02` are ids; a prose line such as `id: the block's own identifier` is not an id and stays prose).
4. **The id line may sit anywhere in the block** — before the fields, after them, or on its own line separated by blank lines (that case is merged forward into the block that follows).
5. **In a headed file, an `id:` line under a heading that carries no id opens a block** that the old parser dropped entirely (see the `F` probe below). No corpus file is affected: the corpus block count is 153 before and after.
6. **The first valid `id:` line of a block wins**; a second one is consumed and ignored.
7. **Uniqueness is not enforced by the reader**: two blocks in one file carrying the same id merge into one node (the node id `req:<work-item>:<id>` is then identical). Write each id once per file.

## The probe — before and after

Probe script: `C:\Users\leroy\AppData\Local\Temp\dsh-t2-probe.mjs` (throwaway; it writes only into `os.tmpdir()` and deletes every root it makes). Probe file: a requirement file whose block heading is `## A block whose heading carries no id` and whose body carries `id: R7`, in a temp root holding `.agents/requirements/demo.md`.

**BEFORE** — the parser as it was:

| probe | writtenIds | derivedIds | id | idOrigin | parsed requirement text |
|---|---|---|---|---|---|
| A1 `id: R7` after the requirement line | 0 | 1 | `d01` | derived | `The block names its own id. id: R7` ← the id line swallowed as prose |
| A2 `id: R7` as the block's first line | 0 | 1 | `d01` | derived | `The block names its own id.` |
| A3 `id: R7` as the block's last line | 0 | 1 | `d01` | derived | `The block names its own id.` |
| B heading `## R5 — …` | 1 | 0 | `R5` | written | `text` |
| C plain id line `R9 — …` | 1 | 0 | `R9` | written | `text` |

**AFTER** — the reader in this lane:

| probe | writtenIds | derivedIds | id | idOrigin | parsed requirement text |
|---|---|---|---|---|---|
| A1 `id: R7` after the requirement line | **1** | **0** | **`R7`** | **written** | `The block names its own id.` |
| A2 `id: R7` as the block's first line | **1** | **0** | **`R7`** | **written** | `The block names its own id.` |
| A3 `id: R7` as the block's last line | **1** | **0** | **`R7`** | **written** | `The block names its own id.` |
| B heading `## R5 — …` | 1 | 0 | `R5` | written | `text` (unchanged) |
| C plain id line `R9 — …` | 1 | 0 | `R9` | written | `text` (unchanged) |
| E `id: R7` alone, blank line before the fields | 1 | 0 | `R7` | written | `text` |
| F headed file: heading with no id, body `id: S2` | 2 | 0 | `R1`, `S2` | written | `text` — before this change the `S2` block was dropped entirely |
| G heading `## R5 — …` + body `id: G7` | 1 | 0 | `G7` | written | the written id outranks the heading token (rule 1) |

A1 is the probe of the requirement file: **writtenIds grows by one, derivedIds does not grow, the id is `R7`, and the parsed requirement text no longer carries the id line.** B and C are the two existing sources of an id — both unchanged.

## The corpus `.agents/requirements/` — before and after

| | writtenIds | derivedIds | requirementBlocks |
|---|---|---|---|
| before | 149 | 4 | 153 |
| after | 149 | 4 | 153 |

Unchanged, and that is the expected result: no corpus block carries an `id:` line today (a grep for `^\s*(?:[-*]\s*)?\*{0,2}id\*{0,2}\s*[:：]` over `.agents/requirements/` returns nothing), and the 149 heading ids keep their value. No requirement text in the corpus contains an `id:` fragment either.

**The four blocks that are still `derived`** — the exact list the corpus task (task-11) has to write against:

| file | line | id the parser assigns | requirement text (start) |
|---|---|---|---|
| `.agents/requirements/orientation.md` | 5 | `d01` | `The plugin's architecture is mapped: every shipped file is named with its owner …` |
| `.agents/requirements/orientation.md` | 16 | `d02` | `The craft guidance under skills/swarm-engineering/ is characterized: each file's …` |
| `.agents/requirements/orientation.md` | 24 | `d03` | `The validation record under docs/validation/ is summarized: what each of the two …` |
| `.agents/requirements/orientation.md` | 32 | `d04` | `The current state of the test suite is reported from an actual run.` |

Each of the four is a chunk whose heading carries no id; one `id:` line inside each block turns it into a written id. **This lane does not edit the corpus** (per the Lead's clarification, the corpus write is task-11 and is blocked on this lane — writing the lines before the reader honoured them would have swallowed them as prose).

## The two commands — actual output

`node test/run.mjs`

```
  host-surface.test.mjs    19 checks
  11 test suites, 843 checks executed (the policy self-check is step 12 of 12 and prints its own counters)

ALL SUITES PASSED (12 suites, 843 checks)
```

exit code **0**.

`node docs/validation/graph-lab/tools/run.mjs`

```
  checks: 43 total — 33 PASS, 10 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
    ...
    M-07 KNOWN-DEFECT — add an id: field to one requirement block
    ...
  exit: 0 — every check passed or reproduced a registered known defect
```

exit code **0**. The counts are exactly the expected ones — **no diff**. The bed was not edited and not re-baselined.

**Note on M-07.** The bed registers M-07 as a known defect with the fix note *"either publish id: as part of the requirement format and read it in the parser, or change M-07 to a corruption the format supports"*. The parser half of that note is now done — the reader honours `id:` — but M-07 still does not discriminate: the mutation adds an `id:` to a block that **already** carries a heading id, so `writtenIds`/`derivedIds` do not move (the block was already written before and after). The bed's own numbers are unchanged.

## Not covered

1. **The corpus itself** — no file under `.agents/requirements/` was edited; the four blocks above stay `derived` until task-11 writes their id lines.
2. **The graph-lab fixture** — it carries no `id:` line (a grep over `docs/validation/graph-lab/fixture/**/*.md` returns nothing), so its golden values are untouched.
3. **Uniqueness is not policed** — a duplicate id inside one file merges two blocks into one node (rule 7).
4. **A trailing id line** — an `id:` line separated from a block's fields by a blank line is read as heading the block that **follows**, not the one it trails. The convention to write is: the id line goes inside the block, next to its fields.
5. **A prose line that begins with `id:` and carries a single-token value is read as an id** — by construction it cannot be told apart from a real id line.
6. **No suite test was added** — the brief forbids touching test files, so the proof is the probe's before/after table above, not a check inside `test/swarm-graph.test.mjs`. A follow-up may add that probe as a case in that suite (owned by another lane).
7. **Nothing outside the reader** — the `covers:` edge (task-8), the dependency and promotion edges (task-9) and the five answers (task-10) were not touched; `ops.mjs`, `build.mjs`, `cli.mjs` and `index.mjs` are unchanged, because the reporting side derives `idOrigin` from the block id on its own (`ops.mjs:129-165`).

No failure occurred, and no check was weakened to make it pass.
