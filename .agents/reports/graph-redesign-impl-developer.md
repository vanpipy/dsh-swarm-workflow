# graph-redesign-impl — developer lane report

Status: COMPLETE — I1–I5 implemented ops-only; suite 739 checks green (baseline 729).
Two requirement-prose conflicts reported below (dirty-tree git-diff clause; "11-key"
envelope miscount) — neither is a defect in the delivered change; acceptance is the
coordinator's.
Requirement set: `.agents/requirements/graph-redesign-impl.md` (I1–I5).
Specification: `.agents/designs/graph-l4-discovery-redesign.md` §4.1/§4 A+C;
`.agents/designs/graph-l5-path-redesign.md` §3 B+A;
`.agents/decisions/2026-12-07-adopt-l4-l5-redesign.md` (accepted defaults).

## Baseline (before any edit)

`node test/run.mjs` → 10 suites, 729 checks, ALL CHECKS PASSED; gating host-runtime
arm SKIPPED on this machine (expected). `swarm-graph.test.mjs` = 89 checks.

## Plan

- Ops-only changes in `tools/task-graph/ops.mjs`:
  - I1: classifier v2 (exact §4.1 7 steps) + `discoveryPartition`, denominator
    `actionableDiscoveredWork`/`boilerplateDiscoveredWork`, `partitionClass` per
    unpromoted entry, `actionableDiscoveredWork` list, `headline`.
  - I2: `promotionToken` on actionable entries (pure string from props.report/line).
  - I3: `boardDependencyFinding` in BOTH critical_path.result and frontier.result.
  - I4: `dependencySemantics`, `nodeStates`, `actionableOrder`, `firstActionable`,
    `openChain`, `gatingItem.openness`, `corpusDependencyFinding`.
- New checks in `test/swarm-graph.test.mjs` (new fourth/fifth fixture workspaces;
  pinned checks untouched). Red run recorded BEFORE the ops fix.
- Contract doc: new §7 with §6-style rows. GRAPH-CAPABILITY.md: resultKeys lists
  + era note on the verbatim denominator table (minimal).
- NOT touched: derive.mjs, index.js, corpus-graph.json, any other file.

## Material assumptions (to be confirmed by checks)

- `actionableDiscoveredWork` carries the actionable subset of ALL discovery nodes
  (entries keep their promotion state); headline counts that list's length.
- When board blocked_by edges exist (`useBoard`), the wi-level gate-semantics
  fields describe an empty wi DAG (nodeStates [], actionableOrder [],
  firstActionable null + note, corpusDependencyFinding null); gatingItem.openness
  for a task gate comes from board status. The design's Option A is written for
  the requirement-file fallback; this is the boundary reading.
- `closed` via report-evidence requires ≥1 requirement block AND all blocks
  evidenced (0 blocks + 0 links = unknown, never vacuously closed).
- `blockedByEdges` in the finding is counted from the answer's own board argument
  (sum of blockedBy lengths), per design "ops recomputes from its own board
  argument so provenance is the answer's own".

## Per-requirement verdicts

- **I1 — met.** Citation: graph-redesign-impl.md:8 (check :9). Classifier v2 implemented
  as the exact 7-step §4.1 sequence (`discoveryPartitionClass`, ops.mjs, pure function of
  node text + existing discoveryShape signal). expansion.result gains `discoveryPartition`
  {counts, examples ≤6 per excluded class, reconciliation, notion}, denominator gains
  `actionableDiscoveredWork`/`boilerplateDiscoveredWork`, every unpromoted entry gains
  `partitionClass`, new `actionableDiscoveredWork` list, `headline` names the actionable
  count with the structural-class notion. Evidence: 2 new fail-able checks (red names 1–2
  below) green; live partition reconciles 162 = 14 actionable + 148 excluded; pinned check
  `the expansion answer counts the discoveries and names them` green UNTOUCHED at
  test/swarm-graph.test.mjs:347-356; existing keys unchanged (pinned assertions on
  discoveredWorkNodes/unpromoted/promoted/discoveryShape still pass).
- **I2 — met.** Citation: graph-redesign-impl.md:12 (check :13). `promotionToken` =
  `discovered:<report-file>:<line>` built by pure string ops from props.report/props.line
  (basename via `.replace(/^.*[\\/]/, '')`), no file reads, node-id spelling accepted by
  parseDiscoveryToken/byLine. Evidence: round-trip check (red name 3) — token emitted for a
  fixture discovery placed in a board task description `discovers: <token>`, re-derive →
  promoted === 1, route 'discovers-token', promoted_to edge targets the right node. Live:
  14/14 tokens === their node ids (probe below). No derive change.
- **I3 — met.** Citation: graph-redesign-impl.md:16 (check :17). `boardDependencyFinding`
  {present, boardTasks, blockedByEdges, boardSource: describeBoard(board), consequence,
  remedy} in BOTH critical_path.result and frontier.result, computed from the answer's own
  board argument; remedy names `swarm_task set_dependencies`, `blocked_by`,
  `expected_revision` (CAS) and the host refusals (self-blocks, nonexistent blockers,
  cycles). Evidence: 2 new fail-able checks (red names 4–5): 0-edge board → present:false +
  remedy in both answers; one blocked_by edge → present:true in both. Live: present:false,
  boardTasks 10, blockedByEdges 0, boardSource 'the board snapshot cache
  (.agents/graph/board-snapshot.json)', findings byte-identical across the two answers.
  Frontier pinned rule check green UNTOUCHED at :313-321; U4/F8 wording checks green
  (all board-naming strings go through describeBoard).
- **I4 — met.** Citation: graph-redesign-impl.md:20 (check :21). critical_path.result gains
  `dependencySemantics` (dependent→dependency, gate = what the chain waits for, execution
  order reversed, closed gate's downstream unblocked), `nodeStates` (three-state openness,
  counts published, never guessed), `actionableOrder` (whole wi DAG, batch-Kahn
  reverse-topo, sorted ready batches; cycle → null + existing rejection note preserved),
  `firstActionable` (first open node in order; null + explicit conservative note when none),
  `openChain` (longest chain over non-closed nodes, notion labelled), `gatingItem.openness`,
  `corpusDependencyFinding` (disconnected open work items with live task links). Evidence:
  4 new fail-able checks (red names 6–10): empty DAG; closed gate + open dependent →
  firstActionable = dependent ≠ gate, full order published; open gate → firstActionable ===
  gatingItem; all-unknown → null + note + finding naming the disconnected open item,
  openChain excludes the closed gate; cycle → cycleDetected true, actionableOrder null,
  rejection note. Live: firstActionable null + conservative note; finding names
  wi:plugin-orientation with task-1..4 pending (re-measured, matches design-time expectation);
  empty-DAG pins green UNTOUCHED at :334-344.
- **I5 — met, with two reported prose conflicts (see Conflicts).** Citation:
  graph-redesign-impl.md:24 (check :25). Frontier stays board-only (no wi-readiness fields
  added there; only boardDependencyFinding). derive.mjs NOT modified by this lane (mtime
  13:13 predates first lane edit 13:51; diff content is the pre-existing U1–U4 work that was
  already in the 729-green baseline); rule count probed = 26; no cache rebuild by this lane
  (corpus-graph.json mtime pre-existing). Envelope function untouched; every new field
  inside result; pinned envelope checks green. Contract §7 rows name the new fields;
  GRAPH-CAPABILITY.md resultKeys lists updated + era note. Suite 739 > 729 green; all 10 new
  checks demonstrated fail-able (red run before the ops fix). CONFLICTS: (a) the check
  clause "git diff shows no derive.mjs change" cannot hold literally against HEAD because
  the working tree was already dirty before this lane started — lane non-modification is
  demonstrated by mtime + content attribution instead; (b) the prose "11-key envelope"
  miscounts: the envelope has 9 keys at HEAD and now (probe + `git show HEAD:` count), and
  the pinned envelope test lists 8 required keys + resultKeys. The substantive constraint
  (envelope intact, new fields inside result) holds.

## Red→green evidence

### RED (new checks against pre-fix ops.mjs, before any ops edit)

`node test/swarm-graph.test.mjs` → `SUITE CHECKS: 99`, `10 CHECK(S) FAILED` —
exactly the 10 new I1–I4 checks failed; all 89 pre-existing checks stayed green.
Verbatim failure names:

```
FAILED: I1: the discovery partition reconciles with the raw denominator on a mixed fixture (… got undefined / {"discoveredWorkNodes":7,…})
FAILED: I1: the headline counts the actionable line, not the raw markers (… headline=undefined actionable=undefined)
FAILED: I2: the emitted promotionToken round-trips through a board task to a promoted_to edge (… token=undefined … promoted:0 …)
FAILED: I3: a 0-edge board publishes the absence finding in both answers with the remedy named (… cp=undefined frontier=undefined)
FAILED: I3: a board with one blocked_by edge publishes present:true in both answers (… cp=undefined frontier=undefined)
FAILED: I4: an empty wi DAG publishes empty states, a null firstActionable and the finding (… got {})
FAILED: I4: a closed gate with an open dependent makes the dependent firstActionable, not the gate (… gate=undefined first=undefined order=undefined)
FAILED: I4: an open gate is itself the firstActionable (… first=undefined)
FAILED: I4: an all-closed/unknown DAG gives null firstActionable and names the disconnected open item (… first=undefined finding=undefined openChain=undefined)
FAILED: I4: a cyclic wi DAG keeps the rejection note and publishes no fake actionable order (… actionableOrder absent …)
```

The red run also confirms the fixtures themselves are sound: the mixed report
produces exactly 7 discovery nodes, the gate fixture's chain/gate are
`wi:gate` with downstream `wi:dependent`, and the cycle fixture reports
`cycleDetected: true` with the existing rejection note.

### GREEN (after the ops implementation)

`node test/swarm-graph.test.mjs` → SUITE CHECKS: 99, ALL CHECKS PASSED (89 pre-existing
+ 10 new). Full suite `node test/run.mjs` → 10 suites, 739 checks, SUITES PASSED;
gating host-runtime arm SKIPPED (no host runtime on this machine — expected, pre-existing).

Final full-suite summary, verbatim (every non-summary line was `ok`):

```
=== render-prompt.test.mjs ===
SUITE CHECKS: 88
ALL CHECKS PASSED
=== method.test.mjs ===
SUITE CHECKS: 172
ALL CHECKS PASSED
=== swarm-tools.test.mjs ===
SUITE CHECKS: 107
ALL CHECKS PASSED (107)
=== swarm-graph.test.mjs ===
SUITE CHECKS: 99
ALL CHECKS PASSED
=== gating.test.mjs ===
SUITE CHECKS: 71
HOST RUNTIME ARM SKIPPED - NOT VERIFIED (no host runtime found on this machine) - 71 checks passed, the host runtime was not exercised
=== verbatim.test.mjs ===
SUITE CHECKS: 61
ALL CHECKS PASSED
=== skill-stamp.test.mjs ===
SUITE CHECKS: 104
ALL CHECKS PASSED
=== encoding.test.mjs ===
SUITE CHECKS: 5
ALL CHECKS PASSED
=== capability-probe.test.mjs ===
SUITE CHECKS: 22
ALL CHECKS PASSED
=== client-registration.test.mjs ===
SUITE CHECKS: 10
ALL CHECKS PASSED
=== the size of this run ===
  10 test suites, 739 checks executed
ARM SKIPPED, NOT VERIFIED - gating.test.mjs: host runtime = SKIPPED (no host runtime found on this machine) - SUITES PASSED (10 suites, 739 checks)
```

Pinned checks verified UNTOUCHED at their cited lines after the insertion (new section
was added after them): frontier rule :313-321, empty-DAG pins :334-344, expansion counts
:347-356, F8 :575/:588, U3 :754/:764/:774, U4 :783.

### Implementation incidents (found and fixed during the round)

1. **Misspelled generated identifier, twice.** My own generated code emitted the
   promotion-token property name with confusable typos that render almost identically:
   first the 9th codepoint was 97 ('a') instead of 111 ('o') in BOTH ops.mjs and the
   test's property access — so the I2 check passed falsely while live probes showed
   undefined tokens; then the contract doc carried the suffix 'Event' (codepoints
   69 118 101 110 116) instead of 'Token'. Diagnosed via boolean/codepoint probes
   (Object.keys vs dot access, od -c, codePointAt dumps), fixed deterministically with
   node scripts replacing codepoint-built strings, re-verified with a codepoint guard:
   ops.mjs right:3, test right:2, GRAPH-CAPABILITY.md right:5, contract right:2,
   report right:2 — zero wrong variants left in any owned file. Lesson recorded:
   never trust rendered identifiers; verify by codepoint.
2. **Test-assertion correction (implementation was right).** The I4 closed-gate check
   first expected actionableOrder ['wi:gate','wi:dependent'], but the requirement says
   the WHOLE wi DAG — the fixture also carries unknown-a/unknown-b, so the correct order
   is ['wi:gate','wi:unknown-a','wi:dependent','wi:unknown-b']. Fixed the assertion, not
   the implementation; check green after.

## Live-corpus probes

Probes run against the live workspace (board loaded via build.mjs loadBoard — the board
snapshot cache; graph via deriveGraph; answers via runOp). Single-line
`node --input-type=module -e` per the host trap. Key verbatim outputs:

### expansion (I1/I2)

```
envelopeKeys: 9 op,degraded,degradedReason,degradationChecks,vocabulary,inputs,denominator,result,resultKeys
partition: {"heading":60,"bare-marker":3,"table-row":36,"meta-label":6,"report-header":2,"prose-mention":41,"actionable":14}
reconciliation: actionable + excluded = discoveredWorkNodes
notion: structural class of the marker line; NOT a live/handled verdict
headline: 14 content-bearing follow-up lines of 162 markers; structural class only — handled items are not detectable yet
denominator discoveredWorkNodes: 162 actionableDiscoveredWork: 14 boilerplateDiscoveredWork: 148
sum(counts): 162
actionableList len: 14
tokens===nodeIds: true sample: discovered:audit-adaptation-record.md:213
examplesPerClass: heading 6, bare-marker 3, table-row 6, meta-label 6, report-header 2, prose-mention 6
tokensRead: 0
```

Corpus drift re-measured as the requirement instructs: design-time 14/155 → now 14/162
(actionable count stable at 14; raw markers grew). Partition reconciles exactly.
Promoted stays 0 / tokensRead 0 — no board task carries a discovers token yet (the C-half
convention is out of scope for this lane).

### critical_path + frontier (I3/I4)

```
cp.source: requirement-file dependency edges
cp.chain path: [wi:dsh-capability-gap-fixes, wi:verification-campaign, wi:swarm-plugin-consistency-fixes, wi:swarm-plugin-consistency-audit] (4 nodes / 3 edges)
nodeStates: 12 entries; closed: wi:swarm-plugin-consistency-fixes (29/29 blocks evidenced); all others unknown (e.g. gate wi:swarm-plugin-consistency-audit 0/15, wi:dsh-capability-gap-fixes 6/7, wi:graph-defect-fixes 8/10)
actionableOrder: 12 nodes, dependencies first (batch-Kahn, sorted ready batches)
firstActionable: null | note: no node in the depends_on DAG is open (conservative rule: unknown is NOT actionable); see corpusDependencyFinding
openChain: [wi:graph-defect-fixes, wi:graph-changes-audit, wi:task-graph-establishment] (3 nodes / 2 edges, non-closed notion labelled)
gatingItem: wi:swarm-plugin-consistency-audit openness: unknown
corpusDependencyFinding: present:true, disconnectedOpenWorkItems [wi:plugin-orientation, 9 blocks / 0 evidenced, liveTaskLinks task-1..task-4 all pending, openness open]
cp.boardDependencyFinding = fr.boardDependencyFinding (byte-identical): present:false, boardTasks:10, blockedByEdges:0, boardSource 'the board snapshot cache (.agents/graph/board-snapshot.json)'
remedy: swarm_task set_dependencies: blocked_by + expected_revision (CAS); the host refuses self-blocks, nonexistent blockers and cycles
cp.denominator open/closed/unknown: 0 / 1 / 11
fr ready/blocked/completed: 6 / 0 / 4
```

Matches the design-time expectation (firstActionable null; finding names plugin-orientation
with 4 pending tasks), re-measured on the drifted corpus. Rule count probed = 26.
Live host board unreachable from this lane — all board numbers come from the snapshot
cache, named by describeBoard provenance in every string.

## Conflicts / not covered

### Conflicts (reported, not silently resolved)

1. **I5's git-diff clause vs the pre-existing dirty tree.** The check
   (graph-redesign-impl.md:25) says "git diff shows no derive.mjs change and no
   corpus-graph.json rebuild". Against HEAD this cannot hold literally: the working tree
   was already dirty before this lane's first edit — derive.mjs, index.js, index.mjs and
   corpus-graph.json carry the prior U1–U4 round's uncommitted work (mtimes 13:00–13:14;
   this lane's first edit 13:51; the 729-check baseline ran green WITH those changes
   present; the corpus-graph.json diff is the prior rebuild/EOL, 34011 lines). This lane
   did not modify derive.mjs, index.js or corpus-graph.json — demonstrated by mtime and
   diff-content attribution, not by a clean git diff. No revert/checkout performed
   (forbidden destructive; preserves unrelated work). Coordinator to reconcile the clause
   with the dirty baseline.
2. **"11-key envelope" prose miscount.** graph-redesign-impl.md:24 (and its source
   graph-utility-fixes.md:31) say "11-key envelope". The actual envelope has 9 top-level
   keys — op, degraded, degradedReason, degradationChecks, vocabulary, inputs,
   denominator, result, resultKeys — both at HEAD (`git show HEAD:tools/task-graph/ops.mjs`
   envelope count = 9) and now (live probe). The pinned envelope test
   (test/swarm-graph.test.mjs:263) lists 8 required keys and checks resultKeys separately
   (:1141). The envelope function is untouched by this lane and the substantive constraint
   (envelope intact, every new field inside result) holds; the number "11" matches no
   version. Reported for the coordinator; not "fixed" by inventing keys.

### Not covered / out of scope

- C-half coordinator conventions (promotion-token-at-creation, set_dependencies-at-planning,
  snapshot recapture): process, zero tool code — out of scope per graph-redesign-impl.md:28.
  Live tokensRead stays 0 until a coordinator writes a discovers token.
- Live host board: unreachable from this lane; all board evidence is the snapshot cache.
- Gating host-runtime arm: SKIPPED on this machine (pre-existing, expected).
- No commits made (none authorized).

### Changed files (this lane, sole ownership)

- `tools/task-graph/ops.mjs` — classifier v2 + partition/headline/token (expansion);
  boardDependencyFinding (both answers); gate-semantics fields (critical_path). Envelope,
  frontier rule, derive untouched.
- `test/swarm-graph.test.mjs` — 3 new fixture workspaces + 10 new fail-able checks
  (89 → 99); pinned checks untouched at cited lines.
- `.agents/designs/swarm-graph-tool-contract.md` — new §7 with §6-style rows I1–I5.
- `GRAPH-CAPABILITY.md` — resultKeys lists for the 3 ops + era note citing this report
  (no restated derived numbers).
- `.agents/reports/graph-redesign-impl-developer.md` — this report.

### Commands actually run (final state)

- `node test/run.mjs` — PASSED: 10 suites, 739 checks (baseline before edits: 729).
- `node test/swarm-graph.test.mjs` — red run 99 checks / 10 failed (exactly the new ones,
  recorded before the ops fix); green after: 99 / ALL CHECKS PASSED.
- Live probes (single-line `node --input-type=module -e`, board via loadBoard): expansion
  partition/token probe; critical_path + frontier probe; rule-count probe (26); envelope
  key-count probe (9, HEAD and current); codepoint spelling guard over all owned files
  (zero wrong variants).
- `git show HEAD:tools/task-graph/ops.mjs` (read-only) — envelope key count at HEAD.
- mtime inspection of derive.mjs / index.js / corpus-graph.json vs lane edit times.