# C-1 — the host accepts the `swarm_review` tool

The work item: the plugin's `swarm_review` tool is **absent from the live
host's registry** because the host refuses its output schema. This sub-round
fixes the schema, updates the recorded baseline that names the complaint, and
proves the fix with the host's own checker.

This is the first sub-round of the parked round (the user's requests m03751
and m03939). The re-plan that puts C-1 first is in
`.agents/decisions/2026-12-20-round-economics.md`: the schema fix is what
lets the host accept the tool at all, so nothing else about that tool can be
demonstrated until it is fixed.

## The facts this round starts from

1. The host refuses one of the plugin's seven definitions, and it is
   `swarm_review`.
   - The refusal: `unsupported JSON schema: schema.properties.counts.additionalProperties must be a boolean`.
   - The offending node: `index.js:2497-2501` —
     `counts: { type: 'object', description: 'The count per state, for op=list.', additionalProperties: { type: 'number' } }`.
   - The host's rule (`@deepseek-ai/dsh-tools/src/json-schema.ts:221-222`):
     `if (Object.hasOwn(node, 'additionalProperties') && typeof node.additionalProperties !== 'boolean') violations.push(\`${path}.additionalProperties must be a boolean\`)`.
   - The host validates the registration's `output.schema` on the way in
     (`dsh-tools/src/entries.ts:48` → `assertToolDefinition` → `assertSupportedJsonSchema`).
   - Source: the plugin's own shipped oracle, `test/host-oracle.test.mjs`
     (the red table) and `test/fixtures/host-oracle.json:62-75`, which records
     the complaint and the refused registration as the fixture's known
     complaints. The fixture's own note says: *"the round that fixes the
     swarm_review schema (C-1) updates this file."*

2. The five keys are the queue's five states, and they exist already.
   - `tools/review/item.mjs:17` — `export const STATES = ['needs-review', 'in-review', 'changes-requested', 'accepted', 'stale']`.
   - `tools/review/store.mjs:171-176` — `countByState` emits **all five keys**
     always, so the value the host validates has a fixed shape.
   - The keys must be **derived from that list**, not copied into a second
     place: the schema and the implementation must not be able to drift apart.

3. The host's checker refuses a non-boolean `additionalProperties` **and**
   validates the output value against the declared properties: with
   `additionalProperties: false` an undeclared property is a violation
   (`dsh-tools/src/json-schema.ts:573-576`), so the declared five must be
   exactly the five the tool emits.

4. The rest of the plugin is clean by the same measurement: the other six
   definitions (`enable_agent_teams`, `swarm_child`, `swarm_graph`,
   `swarm_skills`, `swarm_task`, `swarm_worktree`) are accepted by the host
   today, and the shipped oracle proves it.

## The requirements

### C1 — the counts node names the five states and closes itself

The `swarm_review` output schema's `counts` node declares the five states as
five explicit numeric properties and carries `additionalProperties: false`.
The host accepts the definition and the registration.

- check: the shipped oracle's own probe reports the tool as **registered**
  and the registry returns it, where the base reports
  `REFUSED swarm_review -> unsupported JSON schema: schema.properties.counts.additionalProperties must be a boolean`;
  and the host's own `assertSupportedJsonSchema` raises nothing for the
  definition.
- source: `index.js:2497-2501`; `test/lib/host-oracle.mjs` (the host's own
  `assertSupportedJsonSchema` and `NativeToolRegistry`, extracted from the
  installed host's `app.asar`); `test/host-oracle.test.mjs`.

### C2 — the five keys come from the queue's own list, once

The five property names are derived from `STATES`
(`tools/review/item.mjs:17`), so the schema and the implementation cannot
drift: adding or renaming a state changes the schema in the same commit that
changes the queue.

- check: a change to `STATES` without a matching change to the schema is
  caught — the fixture's or a suite's comparison of the schema's five
  property names against `STATES` turns red. The derivation must be a
  reference to the list, not a second literal.
- source: `tools/review/item.mjs:17`; `tools/review/store.mjs:171-176`.

### C3 — the recorded baseline is updated, and says what it now records

`test/fixtures/host-oracle.json` is a **record of the host's known
complaints**, not a claim that the plugin is clean. With the complaint gone,
the fixture records no schema violation and no refused registration, and its
note says so. The suite fails when a complaint appears that the fixture does
not record and when a recorded complaint disappears without the fixture being
updated — so the fixture and the code move together.

- check: with the fixture updated, the suite is green; with the fixture's
  complaint entries restored and the code fixed, the suite is **red**
  ("a recorded complaint disappeared"), and with the code reverted and the
  fixture updated, the suite is **red** ("a complaint appeared that this file
  does not record").
- source: `test/fixtures/host-oracle.json:62-76`; `test/host-oracle.test.mjs`.

### C4 — the fix is proved able to fail

The old shape is restored in a **copy outside the repository** and the host's
complaint reappears; the copy is deleted afterwards. The repository's own
files are not used for the proof.

- check: the copy's probe reports
  `schema.properties.counts.additionalProperties must be a boolean` and the
  registration is refused; the control (the shipped tree) registers the tool.
- source: `test/host-oracle.test.mjs` (the suite already carries this
  machinery — the patch-a-copy helper and the two comparison branches); the
  round's report must name the copy's path and its result.

### C5 — nothing else moves

The queue's own behaviour is unchanged: the five counts, the five states, the
four verdicts, the three severities and the `op=record` write are the same.
No prompt file, no skill file, no other tool definition and no `tools/review/**`
file changes. The other six definitions stay accepted.

- check: the full suite is green with the same per-suite counts as the base
  except the suites this sub-round touches; `tools/review/**` is byte-identical
  to the base; `git diff --stat` names only the files this sub-round's write
  scope allows.
- source: `node test/run.mjs` at the candidate and at the base, compared
  suite by suite; `git diff --stat`.

### C6 — the records say what was done

The round's report names the candidate, the parent, the commands and their
exit codes, the red proofs and the limits. The `.agents/ledger.md` row is the
Coordinator's, not the lane's.

- check: the report's header names the candidate SHA and its parent; the
  report's evidence section carries every command with its exit code.
- source: `.agents/reports/2026-12-21-swarm-review-registration.md`.

## The write scope of this round

- `index.js` — the `counts` node of the `swarm_review` output schema, and
  nothing else in the file.
- `test/fixtures/host-oracle.json` — the recorded baseline.
- `test/host-oracle.test.mjs` — only if a check must change, and every
  change must be reported with the reason.
- `test/review-queue.test.mjs` — only if the queue's own test must learn the
  new schema, and only to prove the value the host validates.
- `.agents/reports/2026-12-21-swarm-review-registration.md` — the round's
  report.
- `.agents/scratch/` — the lane's notes.

**Out of scope** (a change to any of these is a defect of this round): the
three shipped prompt files, `skills/**`, `craft/**`, `locale/**`,
`tools/review/**`, `tools/**` other than nothing, `client.js`,
`role-policy.js`, `role-registry.js`, `package.json`, `cordis.patch.yml`,
`test/fixtures/health-baseline.json`, `test/lib/**`, `test/run.mjs`,
`C:\Users\leroy\**`, `D:\project\swarm-lab`.

The next sub-round owns the prompt and the presets; this one owns the schema
and its proof.
