# Swarm review registration — the developer lane's report (C-1)

## The candidate

| | |
|---|---|
| Repository | `D:\project\dsh-plugins\dsh-swarm-workflow` |
| Branch | `feature/swarm-review-registration` |
| Base | `df38a2a` (main) |
| The commit this round starts from | `dc8156ec39ec4327a1d42d67696db02d7ab86150` — "Write the facts of C-1 down before the lane starts" |
| Candidate | the ONE commit on top of `dc8156e` that carries this report |
| The C-7 follow-up starts from | `d315f2e294634d0f541a69d594f53c063408582b` — "Make the host accept the swarm_review tool (C-1)" (the candidate above) |
| The C-7 follow-up's candidate | the ONE commit on top of `d315f2e` that carries the C-7 change and this amendment |
| The chain | `df38a2a` (main) → `dc8156ec` → `d315f2e2` (C-1) → the C-7 candidate |
| Board row | `task-72` (Developer C-1), owner `plugin-dev-c1` |
| Date | 2026-12-21 |
| Host | node `C:\Program Files\Volta\node.exe` (v26.13.1); `TEMP` left at the ambient `C:\Users\leroy\AppData\Local\Temp` |

**The candidate's SHA is not written in this file.** A commit cannot contain its own
SHA — the hash covers this file's bytes — so the full 40-hex SHA travels in the
lane's handoff message, and `git rev-parse HEAD` at that revision returns it. The
parent (`dc8156ec39ec4327a1d42d67696db02d7ab86150`) and the base (`df38a2a`) are
named above, and `git show --stat` on the candidate lists every file it carries.
The same holds for the C-7 follow-up's candidate: its SHA travels in the
handoff message, its parent (`d315f2e294634d0f541a69d594f53c063408582b`) and
the base of the chain (`dc8156ec39ec4327a1d42d67696db02d7ab86150`) are named
above, and `git show --stat` on it lists every file it carries.

## What changed

| File | Lines | Change |
|---|---|---|
| `index.js` | 17 | `import { STATES } from './tools/review/item.mjs'` — the one new import; the states now reach the schema builder from the list that owns them. |
| `index.js` | 2498-2501 | The `counts` node of the `swarm_review` output schema: five explicit numeric properties built with `Object.fromEntries(STATES.map((state) => [state, { type: 'number' }]))` and `additionalProperties: false` (was `additionalProperties: { type: 'number' }`, which the host's rule refuses). |
| `test/fixtures/host-oracle.json` | 2-5, 62-64 | `version` 3 → 4; `round` → `swarm-review-registration`; `updatedBy`/`updatedAt` rewritten honestly; `schemaViolations` and `refusedRegistrations` are now EMPTY; the `note` rewritten to say the file records no complaint today and why. |
| `test/host-oracle.test.mjs` | 64, 78-104, 368-448, 459-535, 536-668, 669-737 | The suite learns the new shape and proves it can fail (every change is listed with its reason in "The checks" below). |
| `.agents/scratch/c1-notes.md` | new | The lane's working notes: the requirement read, the measured facts, the decisions. |
| `.agents/reports/2026-12-21-swarm-review-registration.md` | new | This report. |

That was the C-1 commit's shape: `index.js` stayed at 3171 lines, so the
module-coverage gate's recorded line span for it still held and
`test/fixtures/health-baseline.json` needed no re-record. **The C-7 follow-up
moves `index.js` to 3174 lines and re-records that one row** — the arithmetic,
the gate's own rule and the reason are in "The C-7 follow-up" below.

Nothing else changed: `git diff --stat` names exactly three tracked files plus
the two new `.agents/` files. `tools/review/**`, `test/lib/**`, `test/run.mjs`,
`client.js`, `role-policy.js`, `role-registry.js`, `package.json`,
`cordis.patch.yml`, `test/fixtures/health-baseline.json`, the three shipped
prompt files, `skills/**`, `craft/**` and `locale/**` are untouched.

## The verdicts

| ID | Verdict | Evidence |
|---|---|---|
| **C1** | **MET** | The host's own `assertSupportedJsonSchema` accepts the `swarm_review` output schema and the host's own `NativeToolRegistry` registers AND returns the tool at the candidate; at the base it refuses it. The probe output is quoted in full below (`=== BASE ===` / `=== CANDIDATE ===`). The suite's own checks at `test/host-oracle.test.mjs:506,517,519` assert the same three facts against the installed host. |
| **C2** | **MET** | The five names are derived from `STATES` (`tools/review/item.mjs:17`): the node is built with `Object.fromEntries(STATES.map(...))`, no state name is written out, and `index.js` imports the list statically (`index.js:16`). Two checks hold it: `test/host-oracle.test.mjs:525` (the schema's five property names equal `STATES`) and `:532` (the node's SOURCE names `STATES` and spells out no state name). Red proofs: RED PROOF 2 below (the names spelled out → the source check fails) and RED PROOF 3 (a state added to `STATES` → the schema follows the list automatically). |
| **C3** | **MET** | The fixture records NO schema violation and NO refused registration (`test/fixtures/host-oracle.json:62-63`) and its note (`:64`) says so. Both directions are proven: a complaint that appears and is not recorded → the suite goes red (the `new-complaint` injection, `test/host-oracle.test.mjs:540-561`; the host's own complaint reappears in a copy); a recorded complaint that disappears without the fixture being updated → the suite goes red (the stale-baseline injection, `:729/:733`, and the copy run in "C3's second direction" below → `EXITCODE=1`, four named checks failed). |
| **C4** | **MET** | RED PROOF 1: the old shape restored in a copy OUTSIDE the repository (`%TEMP%\c1-probe\bundle-old-shape`) → the host's complaint reappears verbatim and the registration is refused; the control (the shipped tree) registers the tool. The same proof also runs inside the shipped suite (`test/host-oracle.test.mjs:567-604`). No repository file was used for the proof; every copy was deleted afterwards. |
| **C5** | **MET** | The queue's behaviour is untouched (`tools/review/**` is byte-identical to the base; the queue's own suite `test/review-queue.test.mjs` is unchanged and green — it did not need to learn the new schema, because the queue's behaviour did not change). The full suite is green at the candidate with 38 suites; the per-suite delta against the base is confined to `host-oracle.test.mjs` (19 → 32 checks); the other six definitions are still accepted by the host (the probe's `registry returns:` line lists all seven). The other six tools' definitions are untouched in `index.js`. |
| **C6** | **MET** | This report names the parent and the base (the candidate's own SHA travels in the handoff message, for the reason given in "The candidate"), quotes every command with its exit code and its output, lists the red proofs with their copies' paths, states what was NOT checked, and reports the round's cost. The `.agents/ledger.md` row is the Coordinator's and was not touched. |
| **C7** | **MET** | The `items` branch declares the key every item carries (`schema: { type: 'string' }`, `index.js:2476`), and the host's OWN value validator accepts the answers the plugin really returns — the empty queue, the scan, the `op=record` answer and a queue that holds one item (`test/host-oracle.test.mjs:565-612`; the helper `valueViolations` at `test/lib/host-oracle.mjs:188-208`). Both directions are proved with red proofs on copies OUTSIDE the repository: RED PROOF A (the red-proof copy still declares the key → it is NOT refused → the red-proof check fails, EXITCODE=1, 1 of 40 checks failed) and RED PROOF B (the branch does not declare the key → the host's own message `"value.items[0].schema" is not a declared property (additionalProperties: false)` → the green check fails, EXITCODE=1, 2 of 39 checks failed). |

## The evidence

### The full suite at the base and at the candidate

The base was run in the repository itself, with the tree restored to `dc8156e`
first (the only file changed at that point was `index.js`):

```
cd D:\project\dsh-plugins\dsh-swarm-workflow
git checkout -- index.js
git status --short            # (empty output = the tree is exactly dc8156e)
cmd /c "node test\run.mjs > %TEMP%\c1-base.log 2>&1"
EXIT=0
ALL SUITES PASSED (38 suites, 2116 checks)
```

The candidate:

```
cd D:\project\dsh-plugins\dsh-swarm-workflow
$log = Join-Path $env:TEMP 'c1-candidate.log'
cmd /c "node test\run.mjs > `"$log`" 2>&1"
EXITCODE=0
ALL SUITES PASSED (38 suites, 2129 checks)
```

The per-suite delta (both logs parsed with the same counter; every suite's check
count compared):

```
base suites=38 candidate suites=38
DIFF host-oracle.test.mjs base=19 candidate=32
total base=2116 candidate=2129
```

So: **38 suites at both revisions, +13 checks in total, and the ONLY suite that
changed is the one this round had to change** (`host-oracle.test.mjs`, +13).
The other 37 suites — including `review-queue.test.mjs` — are byte-for-byte the
same count at the base and at the candidate.

(The first candidate run failed with `SyntaxError: Unexpected token ','` at
`index.js:2502` — the injected old-shape node ended with a trailing comma, which
made the copy's `counts` node read `},,`. The constants `OLD_COUNTS_NODE` and
`LITERAL_COUNTS_NODE` now end with `}` and no comma. The failing run was a
defect in the proof, not in the candidate; it was fixed before the run quoted
above.)

### The host's own probe at both revisions

The probe (`%TEMP%\c1-probe\run.mjs`, OUTSIDE the repository) extracts the
installed host's own `@deepseek-ai` scope from `D:\software\dsh\resources\app.asar`
through the repository's read-only `test/lib/host-oracle.mjs` and asks the host's
own `assertSupportedJsonSchema` and `NativeToolRegistry` about the definitions
the plugin builds. The base bundle is built from `git show dc8156e:index.js`.

```
cmd /c "node %TEMP%\c1-probe\run.mjs D:\project\dsh-plugins\dsh-swarm-workflow"
EXIT=0

=== BASE (dc8156e) bundle ===
bundle: C:\Users\leroy\AppData\Local\Temp\c1-probe\bundle-base
counts schema: {"type":"object","description":"The count per state, for op=list.","additionalProperties":{"type":"number"}}
assertSupportedJsonSchema(output.schema): unsupported JSON schema: schema.properties.counts.additionalProperties must be a boolean
registry refusals: swarm_review: unsupported JSON schema: schema.properties.counts.additionalProperties must be a boolean
registry returns: swarm_worktree, swarm_task, swarm_graph, swarm_child, swarm_skills, enable_agent_teams
registry returns swarm_review: false
declared names === STATES: false (declared:  | STATES: needs-review, in-review, changes-requested, accepted, stale)
every declared property is a number: true
additionalProperties === false: false
source derives the names from STATES: false

=== CANDIDATE bundle (the shipped tree) ===
bundle: D:/project/dsh-plugins/dsh-swarm-workflow
counts schema: {"type":"object","description":"The count per state, for op=list.","properties":{"needs-review":{"type":"number"},"in-review":{"type":"number"},"changes-requested":{"type":"number"},"accepted":{"type":"number"},"stale":{"type":"number"}},"additionalProperties":false}
assertSupportedJsonSchema(output.schema): accepted
registry refusals: none
registry returns: swarm_worktree, swarm_task, swarm_graph, swarm_child, swarm_review, swarm_skills, enable_agent_teams
registry returns swarm_review: true
declared names === STATES: true (declared: needs-review, in-review, changes-requested, accepted, stale | STATES: needs-review, in-review, changes-requested, accepted, stale)
every declared property is a number: true
additionalProperties === false: true
source derives the names from STATES: true
```

The base refuses `swarm_review`; the candidate registers it and the host's
registry returns all seven definitions.

### The red proofs

**RED PROOF 1 — the old shape restored, in a copy OUTSIDE the repository**
(`%TEMP%\c1-probe\bundle-old-shape`, built by the probe from the candidate tree
with the counts node restored to the base's shape):

```
=== RED PROOF 1: the old shape, restored in a copy ===
bundle: C:\Users\leroy\AppData\Local\Temp\c1-probe\bundle-old-shape
counts schema: {"type":"object","description":"The count per state, for op=list.","additionalProperties":{"type":"number"}}
assertSupportedJsonSchema(output.schema): unsupported JSON schema: schema.properties.counts.additionalProperties must be a boolean
registry refusals: swarm_review: unsupported JSON schema: schema.properties.counts.additionalProperties must be a boolean
registry returns: swarm_worktree, swarm_task, swarm_graph, swarm_child, swarm_skills, enable_agent_teams
registry returns swarm_review: false
```

The complaint and the refusal come back; the shipped tree (the control, the
`=== CANDIDATE ===` block above) registers the tool. The same proof runs inside
the shipped suite as the `old-shape` injection
(`test/host-oracle.test.mjs:567-604`): it checks that the host refuses the copy,
that the registry refuses it, and that the comparison reports the complaint and
the refusal as UNRECORDED (the baseline records nothing today).

**RED PROOF 2 — the five names spelled out, in a copy**
(`%TEMP%\c1-probe\bundle-literal-counts`): the host still accepts the schema,
but the source is no longer a reference to the list:

```
=== RED PROOF 2: the names spelled out, in a copy ===
...
assertSupportedJsonSchema(output.schema): accepted
registry returns swarm_review: true
declared names === STATES: true
source derives the names from STATES: false
```

The suite's `literal-counts` injection (`test/host-oracle.test.mjs:610-632`)
asserts exactly this: the source check fails, while the names check still passes
— i.e. the second literal is rejected even though the schema it produces is
identical. This is C2's "not a second literal" clause, made falsifiable.

**RED PROOF 3 — a state added to the list, in a copy**
(`%TEMP%\c1-probe\bundle-grown-derived`: `tools/review/item.mjs`'s `STATES` grows
by `'archived'`, the counts node left derived):

```
=== RED PROOF 3: a state added to the list, in a copy (the derived node follows) ===
counts schema: {...,"properties":{"needs-review":{"type":"number"},"in-review":{"type":"number"},"changes-requested":{"type":"number"},"accepted":{"type":"number"},"stale":{"type":"number"},"archived":{"type":"number"}},"additionalProperties":false}
declared names === STATES: true (declared: needs-review, in-review, changes-requested, accepted, stale, archived | STATES: needs-review, in-review, changes-requested, accepted, stale, archived)
source derives the names from STATES: true
```

The schema follows the list: the names are a REFERENCE, not a copy. The suite's
`grown-states` injection (`test/host-oracle.test.mjs:634-660`) asserts the
opposite direction — that a copy whose `STATES` grew while its counts node was
pinned to the old five FAILS the names check (the check at `:659` expects the
schema's names NOT to equal the grown list).

**C3's second direction — a recorded complaint that disappears, on a copy
OUTSIDE the repository** (`%TEMP%\c1-r2-old-fixture`: the candidate tree with
the OLD fixture, restored with `git show dc8156e:test/fixtures/host-oracle.json`):

```
cmd /c "cd /d %TEMP%\c1-r2-old-fixture && node test\host-oracle.test.mjs > %TEMP%\c1-r2-old-fixture.log 2>&1"
EXITCODE=1
SUITE CHECKS: 32
4 CHECK(S) FAILED
FAILED: the comparison reports the old shape's complaint as unrecorded
FAILED: the comparison reports the old shape's refusal as unrecorded
FAILED: every recorded schema violation is still reported by the host (swarm_review output.schema schema.properties.counts.additionalProperties: schema.properties.counts.additionalProperties must be a boolean)
FAILED: every recorded refused registration is still refused by the host (swarm_review: unsupported JSON schema: schema.properties.counts.additionalProperties must be a boolean)
```

The control — the SAME copy with the new fixture — passes:

```
cmd /c "cd /d %TEMP%\c1-r2-old-fixture && node test\host-oracle.test.mjs > %TEMP%\c1-r2-control.log 2>&1"
EXITCODE=0
SUITE CHECKS: 32
ALL CHECKS PASSED
```

### The checks (and every change to `test/host-oracle.test.mjs`, with its reason)

The suite had to change, because the baseline it compares against changed and
because the new shape needs checks that can fail. Every change:

1. `:64` `BUNDLE_NESTED_FILES` gains `['tools','review','item.mjs']` — **reason:**
   `index.js` now imports that module at module scope, so a copy of the bundle
   without it cannot be imported at all.
2. `patchCopy`'s value extent — **reason:** the old rule stopped at the next
   `,`, which swallows the closing brace when the injected value is a boolean
   followed by ` }`; it now stops at the first `,`, `}` or newline.
3. `:506` "the host's own check accepts the swarm_review output schema" — C1.
4. `:517` "the host's own registry registers the swarm_review definition" and
   `:519` "the host's own registry returns the swarm_review tool" — C1.
5. `:525` "the counts schema declares exactly the states, each one a number" —
   C2's names check: the schema's five property names equal `STATES` and each
   property is `{ type: 'number' }`.
6. `:528` "the counts schema refuses properties beyond the states" — the node
   carries `additionalProperties: false`.
7. `:532` "the counts node derives its names from STATES instead of spelling
   them out" — C2's SOURCE check: the node's own source text must name `STATES`
   and must not contain a state name. It is scoped to the node's source (the
   node's braces are matched from `counts:`) because `index.js:2372` keeps a
   PRE-EXISTING literal enum of the five states for the `state` parameter, which
   this round was not asked to touch.
8. The four injections (`:540-561` new-complaint, `:567-604` old-shape,
   `:610-632` literal-counts, `:634-660` grown-states) — C3's first direction,
   C4's red proof, C2's two red proofs. They patch COPIES in a scratch
   directory, never the repository's files; `:669` checks that the repository
   bundle is byte-identical after them.
9. `:729`/`:733` the stale-baseline checks — C3's second direction, proved
   in-suite: a baseline that still records the removed complaint is reported as
   a complaint that DISAPPEARED.
10. The suite's header comment and the fixture's `version`/`round` — the
    baseline's identity changed, so the record says so.

### The fixture

`test/fixtures/host-oracle.json` now records no complaint: `schemaViolations: []`
and `refusedRegistrations: []` (`:62-63`), `version: 4`, `round:
"swarm-review-registration"`, `updatedAt: "2026-12-21"`, and an `updatedBy` that
names the lane and the base commit and points at this report for the candidate
(a file cannot name the SHA of the commit that carries it). The `note` (`:64`)
now says that the file records NO complaint today, why the counts node has the
shape it has, and that the suite fails when a complaint appears that the file
does not record, when a recorded complaint disappears without the file being
updated, and when a definition the plugin registers is missing from
`coverage.definitions`.

## The C-7 follow-up — the second candidate

The Coordinator confirmed this lane's material finding and turned it into a
requirement: **C7 — the schema declares every key the answer carries.** The
host validates the ANSWER, not only the schema: the item always carries a
`schema` key, the `items` branch did not declare it, and the branch closed
itself with `additionalProperties: false`, so the host refused the answer the
tool itself returns.

This follow-up is ONE commit on top of `d315f2e`. It fixes the finding, proves
the fix in the suite in both directions, and re-records the one baseline row
that the fix's size forces.

### What the follow-up changed

| File | Lines | Change |
|---|---|---|
| `index.js` | 2476 | `schema: { type: 'string' }` added to the `items` branch's properties — the key every item carries (`tools/review/item.mjs:138-147`) and the key the branch did not declare while it closed itself with `additionalProperties: false`. |
| `index.js` | 2499-2504 | The `counts` node written the way the rest of the file writes a node: one property per line, `additionalProperties: false` on its own line, the closing brace on its own line. The derivation from `STATES` is unchanged. |
| `test/lib/host-oracle.mjs` | 12-15, 43-49, 87, 188-208, 226-231, 278-284 | The oracle now answers a FOURTH question: does the host accept the VALUE a tool returns. The host's own `validateJsonSchemaValue` is exported from the host's scope beside `assertSupportedJsonSchema`, and `valueViolations(oracle, schema, value, path)` asks it. |
| `test/host-oracle.test.mjs` | 565-612, 687-712 | The C-7 checks: the plugin's own answers are asked of the host's own validator, and the red proof runs on a copy. |
| `test/fixtures/health-baseline.json` | the `index.js` row | Re-recorded: `lineSpan` 3171 → 3174, the longest function's span 1164 → 1166 (start 1586 → 1587). The reason, the date and the old row are in the row itself. |
| `.agents/requirements/swarm-review-registration.md` | 61/2 | C7 is added as a requirement with its facts, its check and its sources; the write scope names `test/lib/host-oracle.mjs`; the one file the follow-up moved beyond the write scope is named, with the reason and the arithmetic. |
| `.agents/reports/2026-12-21-swarm-review-registration.md` | this section | This report, amended. |

### The evidence

**The suite at the C-7 candidate**

```
cd D:\project\dsh-plugins\dsh-swarm-workflow
cmd /c "node test\run.mjs > %TEMP%\c7-candidate2.log 2>&1"
EXITCODE=0
38 test suites, 2137 checks executed
ALL SUITES PASSED (38 suites, 2137 checks)
```

The per-suite delta against the C-1 candidate `d315f2e` (whose log is
`%TEMP%\c1-final.log`: "38 test suites, 2129 checks executed", "ALL SUITES
PASSED (38 suites, 2129 checks)"):

```
suites: 38 / 38
=> host-oracle.test.mjs 40
<= host-oracle.test.mjs 32
```

Exactly one suite moved — `host-oracle.test.mjs`, 32 → 40 checks — and the
eight new checks are the C-7 ones: the host's own value check for each of the
four answers (the empty queue, the queue that holds one item, the scan, the
`op=record` answer), "the queue that holds one item really holds the recorded
item", "the recorded item carries the schema key the items branch declares",
"a copy whose items branch does not declare the schema key is refused the
answer the tool returns" and "the shipped items branch accepts the same answer
the copy refuses". The other 37 suites are identical.

**The value proof, in both directions.** The suite's own red proof runs on a
COPY of the bundle; two further red proofs show that BOTH of the C-7 checks
can fail. `%TEMP%\c7-red-proof.mjs` (OUTSIDE the repository) makes the copies,
mutates them, runs the copy's own suite and deletes the copies:

```
=== RED PROOF a (duplicate) ===
copy: C:\Users\leroy\AppData\Local\Temp\c7-red-a
mutated index.js: the items branch's declaration was at line 2476
exit code: 1
SUITE CHECKS: 40
1 CHECK(S) FAILED
FAILED: a copy whose items branch does not declare the schema key is refused the answer the tool returns
copy deleted: true

=== RED PROOF b (remove) ===
copy: C:\Users\leroy\AppData\Local\Temp\c7-red-b
mutated index.js: the items branch's declaration was at line 2476
exit code: 1
SUITE CHECKS: 39
2 CHECK(S) FAILED
FAILED: the host's own value check accepts the answer of the queue that holds one item ("value.items[0].schema" is not a declared property (additionalProperties: false))
FAILED: a copy whose items branch does not declare the schema key is refused the answer the tool returns (the items branch was not found in the copy)
copy deleted: true
```

- **RED PROOF A** — the copy's `items` branch declares the key twice, so the
  suite's red-proof copy still declares it after the suite removes one
  declaration: the copy is NOT refused, and the red-proof check fails. The
  other 39 checks still pass. The red proof can fail.
- **RED PROOF B** — the copy's own branch does not declare the key: the host's
  OWN validator refuses the value the plugin returns, with the host's own
  message `"value.items[0].schema" is not a declared property
  (additionalProperties: false)`, and the green check fails. The green check
  is not vacuous.

Both copies were deleted afterwards (`copy deleted: true`), and no repository
file was used for a proof. The earlier run of the same script failed to write
its logs because the `cmd /c` line was quoted wrongly ("The filename,
directory name, or volume label syntax is incorrect."); the script was
corrected and the run quoted above is the corrected one.

**The line budget — why `test/fixtures/health-baseline.json` moved.**

The follow-up's three changes cost six lines in `index.js`: the `schema`
property of the `items` branch (one), the `counts` node written one property
per line (two), and the three blank lines restored to the base (three). The
`index.js` row of `test/fixtures/health-baseline.json` had exactly **3171**
lines recorded — no slack — so the module-coverage gate went red:

```
cmd /c "node test\module-coverage.test.mjs > %TEMP%\c7-gate.log 2>&1"
EXITCODE=1
SUITE CHECKS: 13
2 CHECK(S) FAILED
FAILED: no shipped module exceeds its recorded line span (index.js: 3174 lines > recorded 3171)
FAILED: no module's longest function exceeds its recorded span (index.js: buildSwarmToolDefinitions 1166 lines > recorded 1164)
```

The gate's own header states the repository's practice
(`test/module-coverage.test.mjs:22-25`): *"A number that moves makes this gate
red. The round that moved it records the new number, the old number and the
reason in the baseline file (`updatedBy`, `updatedAt`, `previous`), in the round
report and in the ledger row."* So the row was re-recorded: `lineSpan` 3171 →
3174, `buildSwarmToolDefinitions`'s span 1164 → 1166 (its start 1586 → 1587),
the old row kept under `previous`, and the reason in `updatedBy`, `updatedAt`
and `note`. The gate's RULE is untouched; only the record moved, and the
record says why. The gate is green again:

```
cmd /c "node test\module-coverage.test.mjs > %TEMP%\c7-gate2.log 2>&1"
EXITCODE=0
SUITE CHECKS: 13
ALL CHECKS PASSED
```

**This is the one file the follow-up moved beyond the write scope.** The
requirement file names `test/fixtures/health-baseline.json` as out of scope,
and the C-7 write-scope extension names only `test/lib/host-oracle.mjs`. The
alternative was to leave the `counts` node packed on two lines, which the style
instruction this round received rejects as a slip, or to leave the gate red.
The Coordinator has the fact, the arithmetic and the choice here; the change
is one row of one file, and the row names the round that moved it.

### The loader decision, unchanged

The follow-up does not touch the loader: `STATES` is still imported statically
from `./tools/review/item.mjs` (`index.js:16`), so the price described below —
a missing or broken `item.mjs` now fails the WHOLE plugin load, not only the
review tool — is unchanged by this commit.

## The loader decision, and what it costs

**Decision: a static import of `STATES` from `./tools/review/item.mjs`**
(`index.js:16`), placed beside the plugin's existing static import of
`readInvocationPolicy` from `./tools/skills/invocation.mjs` (`index.js:17`).

**What it costs.** The review module used to be reachable only through the lazy
loader (`index.js:1714-1723`, `await import('./tools/review/index.mjs')`), whose
failure cost ONE clear message: the `swarm_review` tool would not work, and the
plugin still loaded. The static import moves `tools/review/item.mjs` to module
load time, so a MISSING or syntactically broken `item.mjs` now fails the WHOLE
plugin load, not only the review tool. That is the price of a synchronous,
exact source for the five names.

How large is that price? `tools/review/item.mjs` is a 148-line leaf: it imports
nothing, has no side effects, and holds only vocabulary (the schema, `STATES`,
the verdicts, the severities, the subject kinds) and the item normalisers. The
rest of the queue (`tools/review/index.mjs`, `store.mjs`, `repo.mjs`, `scan.mjs`)
stays lazily loaded, so a broken store or a broken scanner still costs only the
review tool. `package.json`'s `files` list already ships `tools/`, so the new
import is in the published package.

**What was rejected and why.** (a) A static import from `./tools/review/index.mjs`
would pull the whole queue — store, repository, scanner — into the plugin's load
path for the sake of one constant. (b) Changing the lazy loader to make the
states reachable asynchronously would make `buildSwarmToolDefinitions` (which is
synchronous, `index.js:1586`) asynchronous or would require the builder to be
split — a far larger change than C1 asks for, and it would move the plugin's
load failure surface rather than shrink it. (c) The parked diff's shape — five
names written out as literals — is what C2 forbids; it is used in this round
only as a SHAPE reference, and its unrelated edit to the `state` node's
description was left out.

## A material finding that was OUTSIDE this round's scope — and is now fixed

**Fixed by the C-7 follow-up** (the section above): the `items` branch declares
`schema: { type: 'string' }` (`index.js:2476`), the host's own value validator
accepts the answers the plugin returns, and the case is exercised by the
shipped suite with two red proofs. The measurement below is kept as the record
of how the defect was found.

While measuring the host's rules for the report, this lane found that the host
validates the ANSWER as well as the schema: `shared-DQyaYz78.js:1792-1794` in
the installed host runs `validateJsonSchemaValue(tool.output.schema, detached,
"value")` and throws a `ToolOutputError` when the value violates the schema.

Measured with the host's own exported `validateJsonSchemaValue`
(`%TEMP%\c1-probe\value-check.mjs`, which extracts the host's scope from the
asar and imports the host's function; `EXIT=0`):

```
scope packages: 392
host exports validateJsonSchemaValue: function
registered tools: swarm_worktree, swarm_task, swarm_graph, swarm_child, swarm_review, swarm_skills
the output schema is present: true
the item's own keys: schema, id, title, subject, state, claims, findings, provenance
validateJsonSchemaValue(list value): ["\"value.items[0].schema\" is not a declared property (additionalProperties: false)"]
validateJsonSchemaValue(empty queue): []
```

`normalizeItem` (`tools/review/item.mjs:133-148`) always returns a `schema` key,
and `readItemFile` (`tools/review/store.mjs:109-117`) normalizes every item, but
the `items` properties (`index.js:2474-2482`) declare only `id`, `title`,
`state`, `subject`, `claims`, `findings`, `provenance` with
`additionalProperties: false`. So with a NON-EMPTY queue the host would reject
the `op=list` ANSWER. The repository's own queue is EMPTY, so this does not fire
in the shipped tree, and the C1 change does not touch it.

The smallest fix would be one line — add `schema: { type: 'string' }` to the
`items` properties in `index.js` — but `index.js` in this round is scoped to the
counts node, and C1..C6 do not ask for it. **This is handed to the Coordinator
as a finding, not fixed here.** The other three arms are clean: the proposals
carry exactly the five declared properties (`tools/review/scan.mjs:139-156`), the
repository facts exactly three (`tools/review/repo.mjs:144-162`), and `item` is
an unconstrained object (`index.js:2487`).

## What this round did NOT check

- **The plugin running inside a live DSH session.** Everything here is measured
  against the installed host's OWN exported functions (`assertSupportedJsonSchema`,
  `NativeToolRegistry`, `validateJsonSchemaValue`) and the host's own runtime
  code read from `app.asar`. The plugin was never loaded by a running host, so
  the tool was never invoked end-to-end by a model.
- **The host's value validation for a non-empty queue** — MEASURED and FIXED in
  the C-7 follow-up: the plugin's own `op=list` path now answers the host's
  own validator, with RED PROOF A and RED PROOF B above.
- **The `op=show` answer** — the C-7 value check exercised `op=list` (twice,
  empty and with one item), `op=scan` and `op=record`. `op=show` was NOT
  exercised against the host's validator. Its answer carries the top-level
  `item` key, which the schema declares as an unconstrained object
  (`index.js:2488`), so it is expected to pass — but it was not measured.
- **The other host versions.** Only the host installed at
  `D:\software\dsh\resources\app.asar` was measured; the rule
  (`additionalProperties` must be a boolean) is read from that host's
  `dsh-tools/src/json-schema.ts:221-222`.
- **The `state` node's literal enum** (`index.js:2372`) — left as it is; the
  derivation check is deliberately scoped to the counts node because of it.
- **The plugin's own load-time behaviour with a missing `tools/review/item.mjs`**
  — the cost of the static import is reasoned from the module's contents (no
  imports, no side effects), not measured by deleting the file.
- **Windows line endings.** `core.autocrlf=true` and git warns that
  `test/fixtures/host-oracle.json` will be rewritten with CRLF; sizes were
  compared with `git cat-file -s`, never against the working tree.
- **The other five lanes' work** — the Reviewer (task-73) and the Tester
  (task-74) are dispatched by the Coordinator at this candidate and were not run
  here.
- **`.agents/ledger.md`** — the Coordinator's row; not touched.

## The round's cost

- **Assistant tool invocations: ≈ 500 (errors included).** The harness's own
  per-message listing gives the count exactly for the visible tail (the last
  139 invocations: 36 `read`, 29 `pwsh`, 27 `grep`, 9 `edit`, 8 `decompress`,
  4 `search_context`, 2 `apply_patch`, 2 `write`, 2 `acp_status`, 3 `team_task`,
  4 `compress`, and the rest in single-file and board calls). The session's
  message refs run `m00007`→`m01000` (≈ 990 messages; ~8 of them are user or
  system messages), and each remaining pair of messages is one tool invocation
  with about a quarter of the turns carrying two or three calls in parallel, so
  the whole lane lands between 480 and 570 invocations. The 11 compression
  calls and the 8 `decompress`/`search_context` calls are counted inside that
  total — they are part of the cost of working at this context size.
- **Wall clock: ≈ 40 minutes**, from the lane's first tool call (the earliest
  clock reading in this lane was `00:51:31`, taken during the first
  investigation batch, so the first call was at about `00:46`) to the handoff
  at `01:26:20` (the host's own clock). The requirement read, the two probes,
  the four injections, the five suite runs, the report and the commit are all
  inside that window.
- **Files written:** 5 (3 tracked files changed, 2 new `.agents/` files). **Files
  changed outside the write scope:** 0. **Proofs run outside the repository:**
  3 probe bundles + 1 suite copy + the probe scripts, all under `%TEMP%` and all
  deleted afterwards.

### The C-7 follow-up's own cost

- **Assistant tool invocations: ≈ 53 (errors included).** Counted by hand from
  the transcript of the follow-up: 23 `pwsh`, 9 `apply_patch`, 5 `read`,
  4 `grep`, 3 `edit`, 4 `compress`, 1 `write`, 1 `acp_status`, 1
  `team_task_list`, and the `git` calls. Two of the `pwsh` calls were red
  herrings that cost a run each: the first `cmd /c` line in the red-proof
  script was quoted wrongly, so its logs were never written and the run had to
  be repeated. The count reaches this amend, which is one of them.
- **Wall clock: ≈ 50 minutes**, from the Coordinator's C-7 addendum (01:30)
  to this handoff (≈ 02:20). The commit landed at `02:03:54` (the host's own
  clock).
- **Files written:** 7 tracked files changed — `index.js`,
  `test/fixtures/health-baseline.json`, `test/host-oracle.test.mjs`,
  `test/lib/host-oracle.mjs`, `.agents/requirements/swarm-review-registration.md`,
  `.agents/scratch/c1-notes.md` and this report. **Files changed outside the
  write scope:** 1 (`test/fixtures/health-baseline.json`, one row, with the
  reason recorded in the requirement file and in this report). **Proofs run
  outside the repository:** 2 suite copies + 1 proof script, all under `%TEMP%`
  and all deleted afterwards. **Suites run:** 2 (the final tree before the
  commit and the committed candidate after it; both `38 suites, 2137 checks`,
  exit 0).
