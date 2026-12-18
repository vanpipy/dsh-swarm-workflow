# T1 refresh 2 — `docs/graph-capability/README.md`

**Requirement:** `task-graph-establishment/T1` (requirement of record:
`.agents/requirements/task-graph-establishment.md`, block T1 — read only, **not
edited**; the lead owns that file). The requirement file wins over the brief;
this refresh found no disagreement between the brief and the T1 block.

**Lane:** `graph-definer`, second refresh (2026-12-06). **Files written:** one —
`docs/graph-capability/README.md` — plus this report. Nothing else was touched:
no `tools/**`, no `index.js`, no `test/**`, no `docs/validation/**`, no
`.agents/**` other than this report. No commit, no push, no branch.

---

## 1. What changed

### 1.1 §7 row 4 — the promotion path (`:192`)

**Before (pass 2):** "**In flight — not in the reader yet.** No board task in the
corpus carries a `discovers:` token, so the relation is still computed, never
stored (`ops.mjs:45-90`): `promoted=0` against 115 discovered-work nodes (§10).
The lane `task-9` / `task-graph-establishment/T4` is implementing it now, with
the rule `discovers: disc:<report>#<n>` on a board task turning into a
`promoted_to` edge. Until that lands, this row describes work in flight, not
behaviour that exists."

**After (pass 3):** "**Yes — the reader honours it today.** The token has **two
accepted forms** that resolve onto the same node: the design's form
`disc:<report>#<n>` (design `:329`) and the node id the derivation writes,
`discovered:<file>:<line>` (`derive.mjs:898`). `parseDiscoveryToken` strips
either prefix and splits the file from the number, and `resolveDiscoveryNode`
resolves either spelling onto the same discovery node — the design token and the
code's node id are two spellings of one reference, and the emitted node id was
**not** renamed. Measured 2026-12-06 on a one-task probe board: the token
`disc:adjust-craft.md#477` derives `promoted:discovered:adjust-craft.md:477 →
task:task-probe`, and the token `discovered:adjust-craft.md:477` derives the
same edge. A token that names no discovery is recorded in `findings.promotions`
as unresolved and never becomes an edge: the probe token
`disc:no-such-report.md#999` produced 0 edges and 1 unresolved record. On this
board the route is unused — 0 tokens read, 0 promotions (§10) — because no live
task carries one; §9 says so in full."

The "where it is parsed" cell now names the symbols and the anchors measured in
this run: `promotionTokens` (`derive.mjs:582`), matched by `DISCOVERS_TOKEN_RE`
(`:86`) at `:596-597`; the promotion pass (from `derive.mjs:928`) parsing each
token (`parseDiscoveryToken`, `:112`) and resolving it (`resolveDiscoveryNode`,
`:136`), then adding the edge `promoted_to: discovered_work → task` (`:944`,
rule `R-PROMOTED-TO`, `:945`); the discovered work itself is a node at
`derive.mjs:901`.

### 1.2 §7 row 2 — the task's set mention + id citation (`:190`)

**Before (pass 2):** "**Yes**, and the path separator no longer limits it:
`REQ_SET_PATH_RE` (`derive.mjs:77`) matches either separator
(`/\.agents[\\/]requirements[\\/][A-Za-z0-9._-]+\.md/g`). Measured on 2026-12-06:
a one-task board naming `graph-task-capability.md` derives the same single
`satisfies` edge (`R2`) in the POSIX form and in the Windows form; on the live
board the covered set grew from 12 ids to 16 (`coveredByTask=16`), and the
number of ambiguous ids did not change (`ambiguousIdCount=7`)."

**After (pass 3):** the same verdict, re-measured against the reader as it is
now and re-anchored: `REQ_SET_PATH_RE` (`derive.mjs:78`, either separator), the
set mention at `:644` (`setMentions`), the file stem at `:643` (`stemOf`) and
`:645` (`namedStems`), the id tokens at `:646` (`idTokens`, `ID_TOKEN_RE`,
`:67`), the disambiguation at `:647-671`, the edge at `:674`, the rule choice at
`:679`; the measurement is unchanged (1 `satisfies` edge in each separator
form, covered set 12 → 16, `ambiguousIdCount=7`).

### 1.3 §7 paragraph under the table (`:194-199`)

**Before (pass 2):** "**The reader honours three of the four conventions
today.** The fourth — the promotion path — is not a fact on disk yet: … The
relation stays computed (`ops.mjs:45`, `EDGE_VOCABULARY`; `promoted_to` is
listed among the prototype-only edges at `ops.mjs:93`) until the in-flight lane
lands the stored form."

**After (pass 3):** "**The reader honours all four conventions today.** The
promotion relation is a real edge in the graph when a board task carries the
token: the edge type is published in the schema (`derive.mjs:263`) and mapped
in the ops' vocabulary (`ops.mjs:82`, `EDGE_VOCABULARY`). What the corpus does
not yet do is *use* the convention — the relation is there in the reader, and no
board task on this board exercises it (§9, §10)."

### 1.4 §8 — the corpus wrapper row (`:214`) and the cache paragraph

**Before (pass 2):** the wrapper row said the wrapper "reads it; does not
rewrite it", and the cache paragraph ended "The corpus wrapper goes through
that same loader, so a graph built through `.agents/graph/build-corpus-graph.mjs`
carries the marker and the snapshot's path as well — the same `capturedBy` every
other read path publishes."

**After (pass 3):** the wrapper row now names the loader call — "it reads the
snapshot through the package's own loader (`loadBoard(ROOT)`,
`build-corpus-graph.mjs:32`)" — and the paragraph after the marker block keeps
the statement that a wrapper-built graph carries the marker and the snapshot's
path. Two line numbers that were not re-measured in this run were dropped
(`build.mjs:55`, the marker assembly, and `build.mjs:51`, the forward-slash
write); the symbols (`loadBoard`, `BOARD_CACHE_MARKER`, `BOARD_REL`) and the
anchors measured in this run (`build.mjs:23` `CACHE_REL`, `:26` `BOARD_REL`,
`:29` `BOARD_CACHE_MARKER`, `:44` `loadBoard`, `:97` `buildGraph`) are kept.

### 1.5 §9 — the reader's current limits (`:241-305`)

- **Removed — the stale write-scope limit.** Pass 2 said: "a board whose write
  scope names `.agents\reports\x.md` derives 0 report nodes and 0 `produces`
  edges, while the POSIX form `.agents/reports/x.md` derives 1 and 1. This limit
  is **open**". That is false against the reader as it is now.
- **Added — the honest promotion note** (`:246-252`): "**The promotion route
  exists, and this corpus does not use it.** No live board task carries a
  `disovers:` token, so `promotionsByToken=0` and `promoted=0` against 122
  discovered-work nodes (§10). The route itself is exercised only by a probe on
  this repository: the design's token form and the node-id form each derive one
  `promoted_to` edge, and a token that names no discovery is recorded as
  unresolved instead of becoming an edge (§7, last row). The relation exists;
  the usage does not."
- **Narrowed — the `conflicts` bullet** (`:253-255`): "`conflicts` is a computed
  relation. It is never an edge in the graph and never appears in
  `edgesByType`. (`promoted_to` used to be in the same class; it is a real edge
  now, whenever a task carries the token.)"
- **Kept and re-anchored** — the union-scoping limit (`:256-263` after the
  removal), the served-reader limit (`:264-275`), the served-root limit
  (`:276-279`).
- **The "Fixed since this document was first written (2026-12-06)" list**
  (`:281-299`) now carries five entries: the `id:` field; the requirement-set
  path separator; the board write scope (with this run's measurement and the
  one consequence of the id formula); the promotion route; the corpus wrapper's
  use of `loadBoard`.

### 1.6 §10 — the measured snapshot (`:301-329`)

Re-measured in this run; the five denominators, the graph shape, the capture
time and the reproducing command are all current (the text below).

### 1.7 The banner (`:8-16`) and the anchors of §2–§6

The banner names the two concurrent lanes, keeps the symbol names and the rule
ids (`R-*`, `OP-*`) as the stable anchor, and points at §7 / §9 / §10. Every
`file:line` in §2–§6 was re-checked against the working tree in this run and
corrected — the list is in §4 below. §3 gained a `promoted_to` row (the reader
now has **13** edge types, not 12) and §6's mapping table was corrected: the
design enumerates 11 edges, the deriver emits 13, and `promoted_to` is no longer
a prototype-only edge (`PROTOTYPE_ONLY_EDGES`, `ops.mjs:93`, now holds
`references`, `covers` and `produces` only).

---

## 2. The measured numbers behind every claim

All measured on 2026-12-06 against the working-tree reader, with the module
imported fresh by each run (never the served `swarm_graph`).

**The five denominators, verbatim** (`node tools/task-graph/cli.mjs <op>
--board=<captured board file>`; all five answered `degraded=False`; the board
is the live team board, captured to a file outside the repository — 12 tasks,
captured `2026-12-06T13:57:46.131Z`):

```
coverage       {"requirementBlocks":153,"requirementSets":16,"boardTasks":12,"writtenIds":153,"derivedIds":0,"laneReports":92}
conflicts      {"boardTasks":12,"declaredWriteScopes":13,"filesWithOwnershipClaims":12,"filesWrittenByAnyReport":47}
critical_path  {"boardTasks":12,"boardTasksWithBlockers":5,"boardDependencyEdges":6,"requirementFileDependencyEdges":5}
frontier       {"boardTasks":12,"completedTasks":10,"readyTasks":1,"blockedTasks":1,"requirementBlocks":153,"requirementsWithNoTask":137}
expansion      {"discoveredWorkNodes":122,"unpromoted":122,"promoted":0,"liveBoardTasks":12,"ghostTaskIds":63,"laneReports":92,"promotionsByToken":0,"promotionsByTextSignal":0,"promotionTokensRead":0,"promotionTokensUnresolved":0}
```

**The graph those answers came from, verbatim** (`inputs.graph`, identical for
all five):

```
{"nodes":565,"edges":2503,"nodesByType":{"work_item":16,"requirement":153,"task":12,"report":92,"historical_task":63,"file":93,"discovered_work":122,"decision":14},"edgesByType":{"contains":226,"writes":380,"produces":5,"depends_on":11,"satisfies":19,"produced_by":186,"covers":427,"references":1001,"discovers":122,"owns":16,"evidenced_by":61,"informs":49}}
```

`coverage` also reports `coveredByTask=16` (the 16 ids: `R-01`…`R-05`,
`R-07`, `R-09`, `R-10` from `graph-lab`; `R2`, `R3`, `R5` from
`graph-task-capability`; `T1`…`T5` from `task-graph-establishment`),
`ambiguousIdCount=7`, `uncovered=137`.

**`inputs.board`** (identical for all five): `capturedAt
2026-12-06T13:57:46.131Z`, `source` = "graph-definer lane, team_task_list
(read-only) recovered from the session transcript", `tasks=12`.

**Write-scope probe** (one-task board naming the same report four ways):
POSIX relative, Windows relative, POSIX absolute and Windows absolute all give
the **same** report node id `report:probe-win` and the **same** `produces` edge
`task:task-probe -> report:probe-win`; the `writes` edges normalise the path
(`file:.agents/reports/probe-win.md`, absolute → `file:D:/project/.../.agents/reports/probe-win.md`).
The pass-2 claim (Windows scope → 0 report nodes, 0 `produces` edges) is false.

**Promotion probe** (one-task board):

| token | result |
| --- | --- |
| `disc:adjust-craft.md#477` (the design's form) | edge `promoted:discovered:adjust-craft.md:477 -> task:task-probe`, rule `R-PROMOTED-TO`; `findings.promotions` = `{tokensRead:1,promoted:1,unresolved:0}` |
| `discovered:adjust-craft.md:477` (the code's node id) | the **same** edge; `promoted=1,unresolved=0` |
| `disc:no-such-report.md#999` | **no** edge; `{tokensRead:1,promoted:0,unresolved:1}`, the result recorded as unresolved |

**Live board:** the only description matching `/discover(?:s|ed)\s*[:：]/` is
task-9's, and it *quotes* the token format with placeholders
(`discovers: disc:<report>#<n>`), so the reader reads **0** promotion tokens on
this board (`promotionTokensRead=0`, `promotionsByToken=0`, `promoted=0`).

**Served tool vs fresh reader, same corpus:** the served
`swarm_graph coverage --root=<this repository>` reported
`requirementBlocks=153, requirementSets=16, boardTasks=12, writtenIds=149,
derivedIds=4, laneReports=93`; the fresh CLI over the same corpus reported
`writtenIds=153, derivedIds=0`. The corpus agrees (153 blocks); the readers do
not — the served module is the one the host imported at start-up
(`index.js:1275-1283` memoises the import).

**Set-path probe** (one-task board naming `graph-task-capability.md` and id
`R2`): POSIX form → 1 `satisfies` edge; Windows form → 1 `satisfies` edge;
`ambiguousIdCount` = 7 in both.

**Two-set probe** (a task naming `graph-task-capability.md` + `R2` **and**
`task-graph-establishment.md` + `T3`): 2 `satisfies` edges, each resolving to
exactly one block; `ambiguousIdCount` unchanged at 7.

---

## 3. Validation (run after the final edit)

From `D:\project\dsh-plugins\dsh-swarm-workflow`, node = `C:\Program Files\Volta\node.exe`:

```
& "C:\Program Files\Volta\node.exe" test\run.mjs
```

verbatim summary line, exit code 0:

```
ALL SUITES PASSED (12 suites, 843 checks)
```

```
& "C:\Program Files\Volta\node.exe" docs\validation\graph-lab\tools\run.mjs
```

verbatim summary lines, **exit code 1**:

```
  checks: 43 total — 40 PASS, 3 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
  exit: 1 — 2 mutation/check pair(s) did not discriminate: M-11/S-02, M-11/S-03
```

**The bed does not meet the acceptance line, and the cause is not this
document.** Two proofs, both run in this round:

1. `Select-String` over every `docs/validation/graph-lab/**/*.{mjs,json}` finds
   **zero** references to `graph-capability` — the bed never reads this
   document.
2. With the document removed from the tree (copied to the temp directory,
   removed, the bed re-run, restored byte-identically — sha256 equal before and
   after) the bed still exits 1 with the identical message
   `exit: 1 — 2 mutation/check pair(s) did not discriminate: M-11/S-02, M-11/S-03`.

What the numbers show instead: **seven of the bed's ten registered known
defects now PASS** (33 → 40 PASS), because the reader's own fixes landed
(the `id:` field, the path separators, the promotion route). The bed's
`expected.json` still registers those seven as known defects, so the bed
reports them as "the check moved: PASS → KNOWN-DEFECT" — the bed working as
designed when a defect is fixed, but the registered list is now stale. The
remaining non-discrimination is in the mutation/check pairs for the cycle
fixture (`M-11` removes one `source:` pointer of
`docs/validation/graph-lab/fixtures/cycle/.agents/requirements/alpha.md:7`,
and `S-02`/`S-03` still observe the cycle). Two concurrent lanes were writing
`docs/validation/graph-lab/fixtures/conventions/` and
`docs/validation/graph-lab/tools/probe-fixtures.mjs` while this ran — the
fixture is in flux.

**Nothing was re-baselined and the bed was not edited** (`docs/validation/**`
untouched). The bed's three remaining registered known defects are `B-07`
(the populated-board answer must name the board file it was computed against),
`H-04` and `H-05`.

**`git status --porcelain`** (verbatim, after the final edit):

```
 M README.md
 M tools/task-graph/build.mjs
 M tools/task-graph/derive.mjs
 M tools/task-graph/ops.mjs
?? .agents/
?? docs/graph-capability/
?? docs/validation/graph-lab/fixtures/conventions/
?? docs/validation/graph-lab/tools/probe-fixtures.mjs
```

`README.md` and `tools/task-graph/build.mjs` are this lane's **first-pass**
changes, untouched in this refresh; `tools/task-graph/derive.mjs`,
`tools/task-graph/ops.mjs` and the two `docs/validation/graph-lab/` entries
are the concurrent lanes' (`task-9`/`task-10`/`task-12`), the last two created
while this refresh was running. This lane's own footprint in this refresh is
`docs/graph-capability/README.md` and this report.

**Document hygiene** (measured): 29,416 bytes, 365 lines, CR = 0, trailing
whitespace = 0. The stale strings `"In flight"`, `"not in the reader yet"`,
`"yields neither"`, `"derives 0 report nodes"`, `"928-955"`,
`"build.mjs:55"`, `` "`:51`" ``, `"uncommitted"` and `"forward slashes only"`
occur **0** times each.

---

## 4. Anchors corrected (pass 2 → pass 3)

Every `file:line` in the document was re-checked against the working tree in
this run; the symbol is now named beside every line number, and where a line
number was not re-measured this run it was replaced by the symbol.

**`tools/task-graph/derive.mjs`** — `deriveGraph` `:225` → `:330`; `buildSchema`
`:154` → `:228`; `nodeTypes` `:167` → `:241`; `edgeTypes` `:177` → `:251`;
`schema.rules` `:191` → `:266`; `addNode` `:239` → `:344`; `addEdge` `:252` →
`:357`; `ID_TOKEN_RE` `:66` → `:67`; `HEADING_ID_RE` `:67` → `:68`; `PLAIN_ID_RE`
`:68` → `:69`; `FIELD_RE` `:69` → `:70`; `ID_FIELD_RE` `:71` → `:72` (exec
`:321`/`:360`/`:384` → `:426`/`:465`/`:489`; "a written id outranks the heading
token" `:324` → `:429`); `ID_VALUE_RE` `:73` → `:74`; `TASK_REF_RE` `:74` →
`:75`; `REPORT_PATH_RE` `:75` → `:76`; `REQ_SET_PATH_RE` `:77` → `:78`;
**new** `REPORT_SCOPE_RE` `:82`, `DISCOVERS_TOKEN_RE` `:86`, `parseDiscoveryToken`
`:112`, `resolveDiscoveryNode` `:136`, the `R-PROMOTED-TO` rule `:42`, the
promotion pass from `:928`, the `promoted_to` edge `:944` (rule `:945`), the
`promoted_to` edge type `:263`; `FOLLOWUP_RE` `:78` → `:88`; `WRITE_VERB_RE`
`:80` → `:90`; `SCOPE_LABEL_RE` `:83` → `:93`; `OWN_RE` `:85` → `:95`;
`stemOf` `:525` → `:643`; `setMentions` `:526` → `:644`; `namedStems` `:527` →
`:645`; `idTokens` `:528` → `:646`; the union-scoping block `:529-553` →
`:647-671`; the rule choice `:561` → `:679`; node creation — work_item `:434` →
`:539`, requirement `:441` → `:546`, task `:475` → `:584`, report-from-scope
`:495` → `:613`, report-from-file `:666` → `:787`, historical_task `:712` →
`:833`, file-from-mention `:734` → `:855`, file-from-ownership `:761` → `:882`,
discovered_work `:778` → `:901`, decision `:831` → `:994`; edge creation —
contains→requirement `:456` → `:561`, writes(task) `:488` → `:602`, produces
`:500` → `:618`, depends_on(task) `:508` → `:626`, satisfies `:556` → `:674`,
contains→report `:677` → `:798`, covers `:692` → `:813`, produced_by `:704`/`:717`
→ `:825`/`:838`, owns `:766` → `:887`, discovers `:786` → `:909`, evidenced_by
`:807`/`:814` → `:970`/`:977`, informs `:849`/`:861`/`:874` →
`:1012`/`:1024`/`:1037`, depends_on(work item) `:906` → `:1069`; the
positional-id fallback `:409` → `:514`; `reportNodeId` `:775`; the scope path
normalisation `:601`; `REPORT_SCOPE_RE.exec` `:609`.

**`tools/task-graph/ops.mjs`** — `opFrontier` `:630` → `:663`; `opExpansion`
`:703` → `:736`; the denominators `:342`/`:506`/`:592`/`:682`/`:752` →
`:342`/`:506`/`:622`/`:715`/`:815`; `envelope` `:790` → `:893`; `vocabulary`
`:800` → `:903`; `inputs` `:806` → `:909`; `denominator` `:821` → `:931`;
`result` `:822` → `:932`; `resultKeys` `:826` → `:936`; `commonChecks` `:833` →
`:943`; `runOp` `:859` → `:973`; the `promoted_to` vocabulary entry (new)
`:82-85`; `promotionSignal` prose `:827`; the per-discovery `promotionEvidence`
`:778`.

**`tools/task-graph/build.mjs`** — `CACHE_REL` `:23`, `BOARD_REL` `:26`,
`BOARD_CACHE_MARKER` `:29`, `loadBoard` `:44`, `buildGraph` `:97` (all
re-measured); the marker assembly `:55` and the forward-slash write `:51` were
**dropped** (not re-measured this run — the symbols are named instead).

**`tools/task-graph/cli.mjs`** — usage `:45`, `--board` `:77-78`, the cache
fallback `:80`, `--from-json` `:84` (unchanged, and the file is not under
concurrent edit).

---

## 5. Not covered

- The requirement file `.agents/requirements/task-graph-establishment.md` was
  read (the T1 block, and T4's after-fix measurements) and **not edited** — it
  is the requirement of record and the lead owns it. One observation for the
  lead, not an edit: task-9's board description still quotes the **pre-fix**
  behaviour ("a Windows scope … yields neither — the rule tests forward
  slashes only"; "109 of 109 … 0 promoted"), while the reader now yields one
  report node and one `produces` edge for a Windows scope.
- `.agents/designs/swarm-graph-task-design.md` was read at the two places this
  refresh cites (`:133`, `:157`, `:208`, `:301`, `:329`); the rest of §R2 was
  verified in the earlier round and is not re-verified here. This was this
  lane's one logged target-set change.
- The design's §R3.2 token (`disc:<report>#<n>`, design `:329`) and the code's
  node id (`discovered:<file>:<line>`) are two spellings of one reference; the
  document says so and says the emitted node id was **not** renamed. Whether
  the *design* should be re-worded to the code's spelling is the design
  author's call, not this lane's.
- The bed's known defects (`B-01`, `B-02`, `B-05`, `B-07`, `S-01`…`S-04`,
  `H-04`, `H-05`) were not re-examined against this document; the bed was not
  re-baselined and not edited.
- The board I measured against is a dated capture (12 tasks,
  `2026-12-06T13:57:46.131Z`) and the corpus counts move as lanes write
  reports — `laneReports` was 90 in the first refresh and 92 in this one.
- The root `README.md` pointer paragraph (`:136-140`) was read for pointer
  integrity only and left as it is; it names no section number, so this
  refresh's section renumbering cannot dangle.
- The served tool's rendered text was read for the denominator lines only; the
  rest of its answer was not audited.

**Throwaway probes** (not deliverables, outside the repository):
`D:\project\.tmp-graph-probe2\extract-board.mjs` and
`D:\project\.tmp-graph-probe2\measure2.mjs`.

---

## 6. Failures, with their exact text

**One, and it is a usage trap worth recording in the document:**

```
Error: ENOENT: no such file or directory, open 'D:\project\dsh-plugins\dsh-swarm-workflow\true'
    at Object.readFileSync (node:fs:624:20)
    at main (file:///D:/project/dsh-plugins/dsh-swarm-workflow/tools/task-graph/cli.mjs:78:27)
```

`node tools/task-graph/cli.mjs coverage --board <file>` parses `--board` as a
boolean and the path as a positional argument, so it tries to read a file named
`true`. The working form is `--board=<file>` (`cli.mjs:45`); the document says
so (§10).

**And the bed's non-zero exit** — full text in §3 above:

```
  checks: 43 total — 40 PASS, 3 KNOWN-DEFECT, 0 UNEXPECTED-FAIL, 0 SKIP
  exit: 1 — 2 mutation/check pair(s) did not discriminate: M-11/S-02, M-11/S-03
```

Proven not to be caused by this document (two independent proofs in §3).

---

## 7. Conclusion

`docs/graph-capability/README.md` now describes the reader as it is in the
working tree: all four id conventions are honoured, the promotion relation is a
real edge with two accepted token spellings that resolve onto the same node, a
board write scope is read in either path style, and every §7 verdict and §9
limit is a measurement taken in this run. The only failing check in the
acceptance list is the graph-lab bed's exit code, which fails for reasons
outside this document and outside this lane's scope (a stale registered
known-defect list and a cycle fixture that two concurrent lanes are editing).
