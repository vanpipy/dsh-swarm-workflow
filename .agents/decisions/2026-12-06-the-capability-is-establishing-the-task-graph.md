# The capability enhancement IS the graph capability: establishing the task graph

Date: 2026-12-06
Work item: `task-graph-establishment`
Requirement of record: `.agents/requirements/task-graph-establishment.md` (T1…T5)

## The premise, as stated

User (2026-12-06): "新的插件能力增强是graph能力 也是就对任务图的建立 请先确立这一点" — the new plugin
capability enhancement is the graph capability, which is establishing the task graph; establish this point first.

This decision records that premise as the steering fact of the work item, so that every later step — what gets
built, what gets tested, what gets fixed, what gets pushed — is judged by one question: **does this establish the
task graph?**

## What the premise means, precisely

The capability is **the task graph**: the node/edge structure the swarm's own artefacts already describe, made
computable. Three consequences, all of them load-bearing:

1. **The graph is a derived view, not a store.** It is re-derived on every call from the board plus the
   artefacts under `.agents/`. Nothing is written, so nothing can go stale, and there is no second source of truth
   to reconcile.
2. **The graph is only as good as its edges, and its edges have to be *written* somewhere.** A graph whose edges
   nobody writes is a picture of nothing. The write side is the id convention in a requirement block, the covers
   token in a task description, the dependency on the board, and the promotion of a discovery.
3. **The read side must be able to see what the write side wrote.** The plugin's own reader is where the two
   halves meet, so a defect in the reader is a defect in the capability, not a defect in a tool.

## What the premise excludes (so the lab cannot quietly become the deliverable)

- The **test bed is the instrument, not the deliverable.** `docs/validation/graph-lab/` proves the reader; it
  cannot prove that a graph exists. A green bed is compatible with an empty graph — that is the point of
  measuring the corpus as well as the code.
- The **five questions are views, not the goal.** Answering them is how the graph is inspected; the goal is the
  structure they read.
- A **graph store, a query language, or a report** are not the goal.
- The **six pinned defects are not the deliverable** either. They are what stands between the shipped reader and
  true answers; they are re-ranked below by capability impact, not by how messy the bed looks.

## The definition of done

The requirement of record carries it: T1 the graph is a defined, derived artefact of this bundle and this
repository's swarm work is its first corpus; T2 requirement blocks carry a written id the derivation reads; T3
tasks say which requirement they serve in a form that survives the host's path style; T4 dependencies and
promotions are edges; T5 the five answers are true and the bed proves each with a failure proof.

## The order the premise forces

### W1 — Make the reader able to see what the writer writes (blocks everything)

Measured on 2026-12-06 against this repository's own corpus:

| finding | evidence | why it blocks |
|---|---|---|
| The set-path pattern matches forward slashes only, so a Windows-authored task description yields **no** covers edge | `tools/task-graph/derive.mjs:72`; on this repository's own live board the task that names its set with forward slashes (`task-3`, `.agents/requirements/graph-lab.md`) produces eight `covers` edges, while the task that names it with Windows backslashes (`task-1`, `D:\…\.agents\requirements\graph-task-capability.md`) produces none; a controlled one-task probe gives POSIX → `coveredByTask=1`, Windows → `coveredByTask=0` | The host's own board writes Windows paths, so a task that names its set the Windows way is silently uncounted. The convention itself works when it is written (the five tasks of this work item cover five blocks, `5/5`, no ambiguous id) — the defect is in the reader's path handling, not in the convention. |
| The `id:` line in a requirement block has **no reader** | `derive.mjs:69` (`FIELD_RE` accepts only requirement, check, source) and `:300-328`; a probe whose heading carries no id but whose body carries `id: R7` is parsed as `derivedIds=1`, id `d01` | The one new convention the design introduces (design §R2.4) is invisible to the parser. Stage 2 would ship a convention the tool ignores — worse than shipping none. The shipped block format (`skills/swarm-engineering/swarm-engineering.md:814-818`) has no `id:` line either, so both sides must move. |
| An id token is matched loosely, and seven ids are ambiguous across the corpus | `derive.mjs:66` (`ID_TOKEN_RE = /\b[A-Z]{1,3}-?[A-Z]?\d{1,2}\b/g`); `ambiguousIdCount=7` | Without the set mention an ambiguous token yields no edge at all (`derive.mjs:496-499`), so the path fix and this one are one fix: the set mention is what disambiguates the token. |
| The CLI reads a stale board snapshot while the plugin reads the live board | `tools/task-graph/build.mjs:24` (the snapshot) against `index.js:1617` (the live relay); the snapshot's `capturedAt` is "2026-12-06T14:44:00+08:00" and its ten tasks are the corpus prototype's, not this session's | Two different graphs from one repository, and the stale one is what a script or a person measures. |

### W2 — Write the edges (the capability's substance)

At the moment this decision was written: **140 of 153 requirement blocks were covered by no task**; **109 of 109**
discovered-work nodes were unpromoted; there was not one `id:` line anywhere under `.agents/requirements/`; and the
board carried **0** dependency edges. The read half existed; the write half did not.

**Measured again on 2026-12-06, after T1, T2 (both halves) and T3 landed:**

| | before | after |
| --- | --- | --- |
| requirement blocks with a written id | 149 of 153 (4 derived) | **153 of 153 (0 derived)** — every block in the corpus now carries an id the reader reads |
| blocks covered by a board task (live board) | 12 ids | **16 ids** — no edge lost; the four gained are the ones the path defect hid |
| corpus `ambiguousIdCount` | 7 | 7 — unchanged by either fix |
| board dependency edges | 0 | **4** (this work item's own chain), and the critical-path denominator reports them |
| board write scopes naming a report → a report node and a `produces` edge | the Windows form yielded **neither** (`derive.mjs:487-505` matched forward slashes only) | both forms yield one report node and one `produces` edge; the node id is the same for both, so one task's two styles land on one node |
| discovered-work nodes unpromoted | 109 of 109 | unchanged — the **route** now exists (a `discovers:` token in a task description resolves to the discovery it names and yields a `promoted_to` edge), but no task on this board carries a real token yet, so the count is the same for a different reason |

A controlled five-task probe over the same corpus, run by the Lead after the fixes, reports
`blocks=153 sets=16 written=153 derived=0`, `covered=8 uncovered=145 denominator=153 ambiguous=7`, and the
per-work-item coverage `wi:campaign-2=0/9 | wi:dsh-capability-gap=0/15 | wi:dsh-capability-gap-fixes=0/7 |
wi:dsh-policy-adaptation=0/7 | wi:fix-cold-boot-and-doc-drift=0/3 | wi:fix-policy-resync=0/4 | wi:graph-lab=3/10 |
wi:graph-task-capability=3/7 | wi:graph-task-stage1=0/10 | wi:orientation=0/4 | wi:plugin-orientation=0/9 |
wi:plugin-parts-campaign=0/12 | wi:swarm-plugin-consistency-audit=0/15 | wi:swarm-plugin-consistency-fixes=0/29 |
wi:task-graph-establishment=2/5 | wi:verification-campaign=0/7`. Two of those three covered ids arrive through a
Windows-style set mention, which the path defect used to swallow.

**What this proves and what it does not.** It proves the premise's central claim: the edges appear as soon as
somebody writes them, and a reader that cannot see what the writer wrote is the whole distance between a corpus
and a graph. It does not prove the graph is *populated* — 145 of 153 blocks are still covered by no task, because
the write half at corpus scale is the other work items' discipline, not this work item's. That is design §0's own
point — "one id convention that makes the edges computable, plus the rule that turns a lane's discovery into a node
with edges instead of prose" — and it is the half Stage 1 deliberately deferred to Stage 2.

**T4 landed the third edge and the promotion route** (verified by the Lead in its own tree, over the real corpus
with a fresh import of the reader): the board's write scope names a report → a report node and a `produces` edge;
the board's `blocked_by` → a `depends_on` edge; a task's `discovers:` token → a `promoted_to` edge from the
discovery it names to that task, with an unresolvable token recorded in `findings.promotions` instead of becoming
an invented edge. Measured over the real corpus, both token forms resolve onto the same discovery node
(`disc:adjust-craft.md#477` and `discovered:adjust-craft.md:477` → `discovered:adjust-craft.md:477`, rule
`R-PROMOTED-TO`). So the three edge types the board can carry are now edges of the graph — and the promotion
route is exercised only by a probe, because no live task on this board carries a `discovers:` token yet. That is
the difference between a route that exists and a route that is used, and the graph reports the difference rather
than hiding it.

### W3 — Make the answers true, re-ranked by capability impact

Not by how red the bed looks. The defects that corrupt the graph's own answers come first; the hygiene ones
last.

1. **The cycle detector is a literal false** (`ops.mjs:622-623`; `derive.mjs:205` skips a node already on the
   stack). Once dependency edges exist, a cycle is possible and the graph would report its absence. This is the
   defect that most endangers the graph the moment W2 lands.
2. **The chain drops its leaf** (`derive.mjs:207` plus the non-stack-aware memo at `:202`/`:209`), and the gate's
   downstream lists the node it depends on (`ops.mjs:560-572`), and the edges list never carries the last hop
   (`ops.mjs:546`), and `lengthInEdges` cannot equal the edge count (`ops.mjs:602`). The critical path is the
   answer the graph exists to give.
3. **An empty board is reported as a degradation** (`ops.mjs:837`; `derive.mjs:92-109` drops the presence flag),
   and an absent board cannot be told from an empty one. The graph must be able to say "the board is empty"
   without calling itself broken.
4. **The answer does not name the board it read** (`build.mjs:24,30-33`; the "live board" wording at
   `ops.mjs:589-591`). An answer that cannot be re-derived from a named source is not evidence.
5. **The denominator is not reproducible** — the parsing rule lived only in the code; it is now published in
   `docs/validation/graph-lab/oracle.md` and the code must follow the published rule.
6. **The shipped suite can pass on an empty answer** (`test/swarm-graph.test.mjs:274-291`): substring assertions
   over the whole answer. The regression net does not protect the capability.
7. Hygiene last: the shipped suite needs a repository `.agents/` although its own header says otherwise
   (`test/swarm-graph.test.mjs:16` against `:305-308`), and the bed's own debts — 13 of 43 checks without a
   mutation, 8 of them passing checks with no failure proof — are why the bed's requirement R-03 is not met.

### W4 — Prove the graph exists, not only that the reader works

The bed's fixture is a frozen copy of a corpus in which the conventions were never used, so the bed cannot fail
on any of W1/W2. It needs a fixture that uses the conventions — written ids in the blocks, covers tokens and
dependency edges in the board, one promoted discovery — so that "the graph exists" is a check with a failure
proof, and so that W2's own progress is measurable.

**W4 is sequenced after W3, and that order is part of the requirement.** The bed's exit contract answers 2 when a
registered known defect turns green. So once W3 makes an answer true, the bed's own run reports that event — the
re-baseline is a visible step, not a silent edit, and it happens after the answer is true rather than before it.
The shipped suite's five-question assertions move from substring matches to value assertions in the same step,
because a suite that can pass on an empty answer cannot witness anything that W3 fixes.

### The order, as one list

| step | what it makes true | who owns it | how it is checked |
| --- | --- | --- | --- |
| W1.1 | the reader sees a written `id:` line | `tools/task-graph/derive.mjs` | a probe whose heading has no id: `writtenIds=1, derivedIds=0`, id `R7` |
| W1.2 | the reader sees a set mention in either path style | `tools/task-graph/derive.mjs` | POSIX and Windows boards give the same covered set |
| W2.1 | the corpus carries the ids the reader needs | `.agents/requirements/**` | a fresh derivation: `153 written / 0 derived` |
| W2.2 | the board's edges are edges of the graph | `tools/task-graph/{derive,ops}.mjs` | the live board's dependency, report-ownership and promotion edges appear in the graph |
| W3 | the five answers are true | `tools/task-graph/{ops,derive}.mjs` | each defect has a check that fails before the fix and passes after |
| W4 | the bed proves it, on a fixture that uses the conventions | `docs/validation/graph-lab/`, `test/swarm-graph.test.mjs` | the bed exits 0 with the re-baselined registry; the shipped suite fails an empty answer |

W1.1, W1.2, W2.1 and W2.2 have landed and been verified by the Lead. **W3 has landed and been verified by the
Lead** (2026-12-06): the seven defects of W3's list items 1–4 are fixed in `tools/task-graph/{derive,ops}.mjs`,
each proved before and after by a probe the Lead ran himself. The cycle detector now reports a cycle and names its
members instead of asserting its absence; the chain names its leaf, carries every edge including the last hop, and
`lengthInEdges` equals the edge count; the gate's `downstream` lists the nodes it **blocks** and no longer the node
it waits for; an empty board is reported as empty ("an empty board is a fact, not a degradation") and an absent
board is `inputs.board: null`, so the two are distinguishable; the answer names the board it read and says when
that board is a cache. The five result-key sets did not change — the new fields live inside the keys that already
existed, so the reporter's contract is unchanged.

**W3 had a consequence the decision did not predict, and it is the point of W4.** Seven of the bed's registered
known defects turned green — B-01, B-02, B-05, S-01, S-02, S-03, S-04, exactly the seven W3 fixed — so the bed's
baseline moved from 33 PASS / 10 KNOWN-DEFECT to 40 PASS / 3 KNOWN-DEFECT. The bed still exits 1, because two
mutation pairs stopped discriminating (M-11/S-02, M-11/S-03: M-11 breaks one `source:` pointer of the cyclic
fixture, and without the cycle the fixture's longest chain still names the same two work items) and the bed's exit
logic puts exit 1 ahead of exit 2. The lesson is the decision's own rule: the re-baseline is a **visible step**,
deliberately performed after the answer became true, and it is task-12's work — the registry, the mutation matrix
and the fixture that uses the conventions. W4 remains.

## Boundaries

- The plugin's own reader and the conventions it reads are in scope; the user's canonical text at
  `D:\project\lazible-jcode\config` is Stage 2 and the user's call.
- Fixing the pinned defects is the user's call on timing; this decision only fixes their order.
- The branch `004-graph-task-capability` stays unpushed until the user says otherwise.
- The requirement file at `.agents/requirements/task-graph-establishment.md` is the durable copy and wins any
  disagreement with a board task; a disagreement is reported, not resolved silently.
