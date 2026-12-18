# T2 — the corpus write: stable ids into every requirement block

**Requirement:** `task-graph-establishment/T2` (board task-11; requirement of record
`.agents/requirements/task-graph-establishment.md`, block T2). The write half of the id
convention; the read half is task-7, which has landed.

**Lane:** Developer (`corpus-writer`). **Date:** 2026-12-06.

**Verdict: the requirement is met.** All seven acceptance criteria pass on the final
state. One defect was found and fixed inside this lane's own work (the first id choice
captured finding ids used by older reports); it is reported in full below rather than
being quietly corrected.

---

## 1. What changed

One file, four lines added, nothing else touched:

| File | Change |
| --- | --- |
| `.agents/requirements/orientation.md:8` | `id: ORI-1` added, inside block 1, at the field indentation, immediately before that block's `check:` line |
| `.agents/requirements/orientation.md:20` | `id: ORI-2` added the same way in block 2 |
| `.agents/requirements/orientation.md:29` | `id: ORI-3` added the same way in block 3 |
| `.agents/requirements/orientation.md:36` | `id: ORI-4` added the same way in block 4 |

The id line is placed **inside** the block and **next to its fields** (the reader's rule:
a trailing id line separated by a blank line from its fields is read as heading the
block that follows). No blank line was introduced, so the four chunks the parser splits
on are unchanged in shape. The file is now 39 lines (was 35).

Nothing else in the repository was written: no other requirement file, no `index.js`, no
`test/`, no `docs/`, no `tools/task-graph/**`, no `.agents/graph/`, no `.agents/decisions/`,
no `.agents/requirements/task-graph-establishment.md`. No commit, no branch, no
`.gitignore` change.

## 2. The ids chosen, and why

`ORI-1`, `ORI-2`, `ORI-3`, `ORI-4` — one per block, in the order the blocks appear:

| id | block (line of the block's first prose line) | what it names |
| --- | --- | --- |
| `ORI-1` | orientation.md:5 | the shipped-file / surface / prompt-view map |
| `ORI-2` | orientation.md:17 | the characterization of the craft guidance |
| `ORI-3` | orientation.md:26 | the summary of the validation record |
| `ORI-4` | orientation.md:35 | the reported state of the test suite |

The reasons:

- **One token, no space, no prose.** `ORI-1` satisfies the reader's id value rule
  (`/^[A-Za-z0-9][A-Za-z0-9._\-\/]{0,63}$/`) and matches the heading-token shape
  (`\b[A-Z]{1,3}-?[A-Z]?\d{1,2}\b`), so the id is one token whether it is read from the
  `id:` line or from a heading.
- **Scoped to the work item.** The node ids are `req:orientation:ORI-1` …
  `req:orientation:ORI-4`; the work-item scope comes from the file, not from the token.
- **Unique inside the file, and free in the whole corpus.** Proven by the checks in §3.
- **The first choice was rejected on evidence.** The natural ids `O1`…`O4` were written
  first and rejected: `O1`…`O6` are already used as *finding* ids in
  `.agents/reports/tool-consistency-orthogonality-audit.md:143,154,166,179,186,194`,
  `.agents/reports/tool-stage2-audit-fixes.md:4,27-32`,
  `.agents/reports/audit-adaptation-record.md:269`, `.agents/reports/campaign-summary.md:136`,
  `.agents/designs/swarm-graph-task-design.md:389,413,430,439` and
  `.agents/designs/swarm-graph-tool-contract.md:201,207,210-211`. With `O1`…`O4` in
  place the derivation resolved those report tokens onto my requirement blocks and
  created **10 false `covers` edges** (e.g. `e:covers:report:tool-consistency-orthogonality-audit->req:orientation:O1`,
  where the report's O1 is a board-surface finding and my O1 is the shipped-file map).
  `ORI-1`…`ORI-4` appear nowhere else in the corpus, and with them the false edges are
  gone (§3.4).

## 3. The checks, and their output

Method: a throwaway probe under the OS temp directory imports the reader that task-7
landed — `file:///D:/project/dsh-plugins/dsh-swarm-workflow/tools/task-graph/derive.mjs` —
and calls `deriveGraph({ root, board: null })` once **before** the write and once
**after**, dumping every requirement block (id, file, line, text, check, source) plus the
whole node and edge set. The probe is a throwaway, not a deliverable; its output is the
evidence. Scripts and dumps:

- `C:\Users\leroy\AppData\Local\Temp\dsh-t2-corpus-probe2.mjs` (`capture` / `compare`)
- `C:\Users\leroy\AppData\Local\Temp\dsh-t2-before2.json` (before the write)
- `C:\Users\leroy\AppData\Local\Temp\dsh-t2-after3.json` (after the write)

### 3.1 Criterion 1 — every block is `written`, none is `derived`

```
captured: blocks=153 written=149 derived=4 edges=2343 nodes=551     <- before
captured: blocks=153 written=153 derived=0 edges=2343 nodes=551     <- after
```

**Before: 153 blocks / 149 written / 4 derived. After: 153 blocks / 153 written / 0
derived.** The four that were derived are the four blocks of `orientation.md`; after the
write the probe reports them as

```
  orientation .agents/requirements/orientation.md:5-5  id=ORI-1 origin=written
  orientation .agents/requirements/orientation.md:17-17 id=ORI-2 origin=written
  orientation .agents/requirements/orientation.md:26-26 id=ORI-3 origin=written
  orientation .agents/requirements/orientation.md:35-35 id=ORI-4 origin=written
```

and the "derived blocks after" section of the comparison is empty.

### 3.2 Criterion 2 — the ids are unique inside the file and collide with no other set

```
== id uniqueness after ==
  cross-set collisions after: 7 -> R1(5), R2(5), R3(5), R4(4), R5(3), R6(3), R7(3)
  orientation ids: ORI-1, ORI-2, ORI-3, ORI-4 unique-inside=true
  orientation ids colliding with another file: none
```

The cross-set collision count is **7 before and 7 after** — it did not grow. The seven are
the pre-existing `R1`…`R7`, which the brief already names (`ambiguousIdCount=7`); my
independent count of the corpus reproduces that number exactly (five sets use `R1`–`R3`,
four use `R4`, three use `R5`–`R7`), which confirms the metric and confirms that
`ORI-1`…`ORI-4` are not among them.

A second, wider check was run because the first choice of ids was wrong: a grep over the
whole corpus (`.agents/**`, including `reports/`, `designs/`, `decisions/`, `graph/`) for
the candidate token shapes

```
\b(O[1-9]|OR-[1-9]|ORI-[1-9]|OS-[1-9]|OT-[1-9]|OO-[1-9]|ON-[1-9]|OO[1-9]|OR[1-9])\b
```

returns 37 matches — **every one of them an `O1`…`O6` finding id** in reports and
designs; not one `OR-1`, `ORI-1`, `OS-1`, `OT-1`, `OO-1`, `ON-1`, `OO1`…`OR9`. The chosen
`ORI-n` ids therefore collide with nothing anywhere in the corpus.

### 3.3 Criterion 3 — the requirement/check/source text is byte-identical

The probe compares every block's three fields before and after, matched by file and by
order within the file:

```
== text identity (requirement|check|source per block, matched by file + order) ==
  blocks compared=153 mismatches=0
```

153 of 153 blocks compared, **0 mismatches**. The id line did not leak into any block's
text: it is consumed as metadata by the reader, so `text`, `check` and `source` are
character-for-character what they were before. (The two dumps that prove this are the
files named in §3.)

### 3.4 Criterion 4 — no id shifted except the four that had none

```
== id shifts ==
  changed ids: 4
  .agents/requirements/orientation.md block#1: #1 -> ORI-1 (line 5 -> 5)
  .agents/requirements/orientation.md block#2: #2 -> ORI-2 (line 16 -> 17)
  .agents/requirements/orientation.md block#3: #3 -> ORI-3 (line 24 -> 26)
  .agents/requirements/orientation.md block#4: #4 -> ORI-4 (line 32 -> 35)
```

**Exactly 4 ids changed**, and they are exactly the four blocks that carried no written
id. The other 149 blocks carry the same ids they carried before. The line numbers of the
later blocks move by the number of id lines inserted above them — the blocks themselves
did not move in the file, only the id lines were added.

The graph delta is exactly the same four blocks, and nothing else:

```
== graph node/edge delta ==
  edges added=4 removed=4
  + e:contains:wi:orientation->req:orientation:ORI-1
  + e:contains:wi:orientation->req:orientation:ORI-2
  + e:contains:wi:orientation->req:orientation:ORI-3
  + e:contains:wi:orientation->req:orientation:ORI-4
  - e:contains:wi:orientation->req:orientation:#1
  - e:contains:wi:orientation->req:orientation:#2
  - e:contains:wi:orientation->req:orientation:#3
  - e:contains:wi:orientation->req:orientation:#4
  nodes added=4 removed=4
```

No `covers`, no `evidenced_by`, no other edge moved. For comparison, the rejected
`O1`…`O4` choice produced 14 edges added / 4 removed — the four `contains` edges plus
**10 false `covers` edges** from older reports (see §2).

### 3.5 Criterion 5 — the plugin's own suite

```
$ node test/run.mjs
  11 test suites, 843 checks executed (the policy self-check is step 12 of 12 and prints its own counters)
ALL SUITES PASSED (12 suites, 843 checks)
TEST_EXIT=0
```

Verbatim summary line: **`ALL SUITES PASSED (12 suites, 843 checks)`**, exit code **0**,
run after the final write. Both runtime arms ran: `SUITE ARM: host runtime = ran
(D:\software\dsh\resources\app.asar)` and `SUITE ARM: host asar = ran
(D:\software\dsh\resources\app.asar)`. No test file was modified.

### 3.6 Criterion 6 — the graph-lab bed

```
$ node docs/validation/graph-lab/tools/run.mjs
  checks: 43 total — 33 PASS, 10 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
  exit: 0 — every check passed or reproduced a registered known defect
GRAPHLAB_EXIT=0
```

**No diff from the expected line.** The bed still reports its 10 registered known
defects (KD-01…KD-10) and no unexpected failure. The bed's frozen fixture
(`docs/validation/graph-lab/fixture/`) was not touched: H-02 and H-03 keep passing
(the fixture still matches its manifest, and the bed wrote nothing outside its own
temporary root). The bed's stderr line reads
`concurrent writer (R-09): 0 file(s) under the repository .agents/ changed while this run was in flight`.
No file under `docs/validation/` was edited and no baseline was re-cut.

### 3.7 Criterion 7 — the working tree

```
$ git status --porcelain
 M README.md
 M tools/task-graph/build.mjs
 M tools/task-graph/derive.mjs
?? .agents/
?? docs/graph-capability/
```

The three tracked modifications are other lanes' work (`README.md`,
`tools/task-graph/build.mjs`, `tools/task-graph/derive.mjs` — the latter is task-7's
reader). **My write appears only inside the pre-existing untracked `?? .agents/` entry**:
`.agents/` is untracked by the user's decision, so a corpus write there cannot appear as
a tracked change, and I added no `.gitignore` entry for it. `?? docs/graph-capability/`
is another lane's untracked work. No tracked path is mine, and nothing was deleted.

## 4. Two observations for the other lanes (not defects in this write)

1. **The live `swarm_graph` tool answers from a graph that predates the corpus write.**
   `swarm_graph coverage` on this workspace reports
   `denominator: requirementBlocks=153, requirementSets=16, boardTasks=11, writtenIds=149,
   derivedIds=4, laneReports=88` — the **pre-write** state. A fresh derivation against the
   same root with the **byte-identical** reader reports `153 written / 0 derived` and the
   ids `req:orientation:ORI-1`…`ORI-4` (the installed copy at
   `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\tools\task-graph\derive.mjs`
   and the repository copy have the same SHA-256 `815A10E831471593EF2A029A28730F37A4BFB07A9ADAC57E3DC764C4A902E21B`
   and the same 1249 lines). The served graph therefore does not follow a corpus write —
   worth an owner for the graph lanes (cache invalidation), and the reason the live
   denominator must not be used as the evidence for T2.
2. **`R1`…`R7` are already used by several requirement sets with different requirement
   text** (5, 5, 5, 4, 3, 3, 3 sets respectively — that is the `ambiguousIdCount=7` the
   brief quotes). This is pre-existing and outside this lane's scope: the write neither
   created nor fixed it, and it did not make it worse.

## 5. Not covered

- **The `id:` line was not added to any block that already carried a written id.** The
  brief forbids it (it would manufacture a heading/id disagreement); the corpus has 149
  such blocks and I left all of them untouched.
- **The board's task descriptions were not all read.** I read task-11's own description
  (`team_task_get task-11`) and the eleven task subjects (`swarm_task list`), and grepped
  `.agents/graph/board-snapshot.json` for the candidate token shapes — that grep returned
  no match, but the snapshot did not contain `task-11` either, so the snapshot is stale
  and is **not** evidence that the live board text is free of the tokens. The chosen ids
  (`ORI-1`…`ORI-4`) are distinctive enough that a collision is implausible, but it is not
  proven for the live board.
- **The graph-lab bed's own corpus is not the plugin's corpus.** The bed runs against its
  frozen fixture (14 requirement blocks under `wi:textmetrics-lab`), so it cannot see the
  153-block plugin corpus; criterion 6 therefore proves the bed is unharmed, not that the
  plugin corpus is bed-checked.
- **No commit, no branch, no push** — by instruction. The working tree is the delivery.
- **The other lanes' work was not reviewed.** The `M README.md`,
  `M tools/task-graph/build.mjs`, `M tools/task-graph/derive.mjs` entries were taken as
  given; only `derive.mjs` was read (as the reader under test).

## 6. Conclusion

The corpus now carries a written id in every one of its 153 requirement blocks: the 149
that already had one keep it unchanged, and the four that had none — the blocks of
`.agents/requirements/orientation.md` — now carry `ORI-1`…`ORI-4`. The requirement,
check and source text of all 153 blocks is byte-identical before and after, the ids of
the other 149 blocks did not shift, the four new ids collide with nothing in the corpus
and produce no false edges, the plugin's own suite prints
`ALL SUITES PASSED (12 suites, 843 checks)` with exit 0, the graph-lab bed prints
`checks: 43 total — 33 PASS, 10 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP` with exit 0,
and `git status --porcelain` shows my write only inside the untracked `.agents/` entry.
Criterion `task-graph-establishment/T2` is **met**, with the stale live-graph observation
in §4 handed to the lanes that own it.
