# Round economics — the developer lane's notes

The working notes of the developer lane of the round `round-economics`. The
report under `.agents/reports/2026-12-20-round-economics.md` cites this file
instead of repeating it.

## The host container as it is on this machine

- The installed host's container: `D:\software\dsh\resources\app.asar`,
  243 496 048 bytes.
- Its asar header's top level: `dsh`, `node_modules`, `lib`, `native`,
  `package.json`, `renderer`. The file data starts at base 6 057 764.
- The scoped packages live under `dsh/node_modules/@deepseek-ai/`. The host's
  own packages import each other by SCOPED name, so an extracted tree that
  carries only `dsh-tools` fails with
  `Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@deepseek-ai/dsh-scope'`.

### The runtime closure, measured

The closure of `@deepseek-ai/dsh-tools` measures 14 packages:

    cordis, cordis-plugin-include, cordis-plugin-loader, cosmokit, dsh-brand,
    dsh-error, dsh-llm, dsh-scope, dsh-timeout, dsh-tools,
    dsh-typert-protocol, dsh-util-crypto, dsh-util-values, schemastery

That list is the MEASURED closure (`test/lib/host-oracle.mjs:296`
`computeClosure`), and the measurement has LIMITS that belong next to it:

1. the walk follows only `@deepseek-ai/<name>` specifiers, and only the ones
   that are visible in a package's ENTRY FILES (the `.js` values of its
   `exports` map and its `main`);
2. it SKIPS every relative and absolute specifier — a relative import inside
   the host's own packages is NOT followed, so the walk sees a package as its
   entry files present it;
3. every other bare specifier is recorded as `foreign` and is not followed.
   On this machine that is `node-addon-require-builtin`, `yaml`, `yaml/util`
   and `zod`, recorded as `foreignSpecifiers` in the fixture;
4. the dependency metadata it consults is `dependencies`,
   `peerDependencies` and `optionalDependencies` — of every visited package
   EXCEPT the host package itself, whose own metadata is never consulted at
   all;
5. a package reached only through that metadata has its entry files scanned,
   but its own metadata is not expanded: the metadata is followed one level
   deep.

What that means for the number 14: the host package's own `peerDependencies`
name the host APPLICATION's packages (`dsh-agent`, `dsh-session`,
`dsh-system-prompt`, `dsh-user-approval`), not the tool runtime's, and they
are absent because the host package's WHOLE metadata is never consulted — not
because one field of it is filtered out. The earlier wording ("the walk
follows relative imports and excludes only the host package's own
`peerDependencies`") overstated what the code does and was corrected in the
library header, in the fixture's `method` and here. The walk was NOT
re-implemented in this round: a deeper walk would measure a different closure
and move the recorded baseline, and that belongs to the round that touches
`index.js`.

### The host's own answers

- `assertSupportedJsonSchema` (exported by `dsh-tools/lib/index.js`, defined
  in `dsh-tools/src/json-schema.ts:385`) refuses a schema with the message
  `unsupported JSON schema: <node path> must be a boolean`. The rule it
  applies is at `dsh-tools/src/json-schema.ts:221-222`: an `additionalProperties`
  that is not a boolean is refused.
- The node path in that message is PARSED out of the message TEXT by the
  oracle (`test/lib/host-oracle.mjs:168` `violationPath`): the host returns no
  path of its own, so the path is a heuristic that follows the host's wording
  rather than a fact the host hands over. The fixture records that next to the
  closure list (`method.nodePath`).
- It reports ALL the violations of one schema in ONE message, separated by
  `'; '`. The oracle splits that message into one violation per part, so each
  violation carries its own node path.
- `NativeToolRegistry` (exported by `dsh-tools/lib/pipeline.js`) validates on
  registration: `ToolEntries.register` → `assertToolDefinition` →
  `assertSupportedJsonSchema(output.schema)`. The refusal reaches the caller
  as a thrown error whose message is the host's own
  `unsupported JSON schema: ...`.

### What the host says about what this plugin ships today

One schema violation and one refused registration, both about the same node:

    swarm_review | output.schema |
      schema.properties.counts.additionalProperties must be a boolean

The node is `index.js:2500` — `additionalProperties: { type: 'number' },`
inside the `counts` property of the `swarm_review` output schema
(the schema starts at `index.js:2443`; the requirement names the block
`index.js:2497-2501`). That `additionalProperties: { type: 'number' }` string
is UNIQUE in `index.js` — every other `additionalProperties` in the file is
`true` or `false` — which is what makes it a safe injection anchor.

## The budget, as measured

Corpus: 21 files, 162 909 bytes (LF-normalised UTF-8). The seven shipped
prompt files: 27 980 bytes — `prompt-overlay.md` 4 990, `swarm-prompt.md`
5 958, `worker-prompt.md` 3 918, `skills/roles/coordinator.md` 4 754,
`skills/roles/developer.md` 2 749, `skills/roles/reviewer.md` 2 910,
`skills/roles/tester.md` 2 701.

Duplication, corpus-wide: 2 duplicated paragraphs, 11 duplicated sentences.

**The two byte accountings.** The requirement's figures and the budget's
figures are not the same measurement, and both are recorded:

- the corpus-wide figures (1 000 wasted bytes over 2 paragraphs, 3 622 over
  11 sentences) count EVERY occurrence of a duplicated block;
- the seven shipped prompt files' figure (132 wasted bytes over 1 sentence)
  counts the occurrences AFTER THE FIRST.

The checker's own definition — "the byte cost of a duplicated block: the bytes
of every occurrence after the first" — is the second accounting. So the
checker holds BOTH accountings for every group, and the budget records both
(`bytesAllOccurrences`, `bytesAfterFirst`). Under the requirement's own
definition the corpus-wide figure is 681 bytes (paragraphs) and 2 569 bytes
(sentences); under the requirement's RECORDED figure it is 1 000 and 3 622.
Both are in the fixture, so neither number is unfalsifiable.

The one duplicated sentence of the seven shipped prompt files:
"Before you plan, follow the worker handoff's skill discovery rule." in
`skills/roles/developer.md`, `skills/roles/reviewer.md`,
`skills/roles/tester.md` — 198 bytes over all three occurrences, 132 bytes
over the occurrences after the first.

## The Coordinator's two corrections (2026-12-20, after the requirement file)

1. The sentence split is `/(?<=[.!?])\s+/` — a look-behind with NO capturing
   group. The requirement file's `/((?<=[.!?])\s+)/` carries a stray pair of
   parentheses; with a capturing group `String.split` puts the separator back
   into the array and the recorded numbers no longer hold. The implemented
   form is written in the library header at `test/lib/prompt-budget.mjs:75`.
2. The oracle suite does NOT assert that the host accepts everything this
   plugin ships — it cannot, because the host refuses `swarm_review` today
   and this round may not change `index.js`. The suite holds the host's
   COMPLAINTS to a RECORDED BASELINE (`test/fixtures/host-oracle.json`), in
   both directions: a complaint the baseline does not record fails the suite,
   and a recorded complaint the host no longer reports fails the suite too —
   that second failure is the signal the next sub-round (C-1, the
   `swarm_review` schema fix) will raise.

## The runner's `--only`

- `--only <suite>[,<suite>…]`; a name answers a suite when it is the suite's
  file name or the file name without `.test.mjs`.
- Without `--only` the runner runs every suite, exactly as before.
- A name no suite answers: the runner prints `NO SUITE MATCHES: <name>`, runs
  nothing, prints `NO SUITE SELECTED (0 suites, 0 checks)` and exits 0.
- The final line's format is unchanged. The full run now names 38 suites and
  2 106 checks instead of 35 and 2 080, because this round adds three
  suites; the 35 original suites keep their own check counts exactly.
- The runner's own refusal line ("the suite's deliberate stderr refusal
  line") is unaffected: the selection happens before the suites are spawned.

## The fix round (2026-12-20, after the reviewer's verdict)

The reviewer's verdict on the candidate `9202f3c` was ACCEPT WITH
RESERVATIONS, with no blocking defect. Four findings were material; this
round closes them.

### F1 — the coverage reaches every definition the plugin registers

The oracle used to enumerate the definitions with
`buildSwarmToolDefinitions(ctx)`, which answers with the six swarm tools. The
plugin registers a SEVENTH definition with the host: `enable_agent_teams`,
registered at `index.js:3017` through `ctx.tools.include`, and no exported
builder returns it.

The enumeration now runs through the plugin's own `apply(ctx)`, driven against
a capturing stub host (`test/host-oracle.test.mjs:85` `captureRegistrations`):
the stub records the definitions the plugin passes to
`ctx.tools.register(definition)` and the include sources it hands to
`ctx.tools.include(source)`, and each source is asked for the definitions it
SERVES for a live root scope (`source.getAll(scope)`). The teams switch is
served that way, so the oracle asks the source for the definition, not for its
name.

`index.js` did not change, and `test/fixtures/health-baseline.json` is
byte-identical: the enumeration is reached through `apply(ctx)` and nothing new
is exported from `index.js`.

The fixture's `coverage` records the seven definitions and where each one comes
from (`registeredWithToolsRegister`, `servedByTheIncludeSource`). The suite
fails when the set of definitions the plugin registers differs from
`coverage.definitions` — a definition the plugin registers and the baseline
does not name is a failure, not a gap.

The recorded COMPLAINT set did not change: the teams definition's schemas are
valid today (`parameters: { type: 'object', properties: {},
additionalProperties: false }`, `output.schema: { type: 'string' }`), so the
one known host complaint — the non-boolean `additionalProperties` in the
`swarm_review` output schema at `index.js:2500` — is still the only one.

### F2 — the written method matches the implemented method

Three places describe the closure walk: the library header, the fixture's
`method`, and this file. All three now say what the code does (see the closure
section above). The walk itself was not re-implemented.

A host that is found but cannot be imported is now REPORTED, not thrown:
`openHostOracle()` answers `absent` or `unimportable`
(`test/lib/host-oracle.mjs:187`), and the suite prints
`SUITE ARM: host oracle = SKIPPED (<reason>)` with `SUITE CHECKS: 0` and exits
0. The runner's final line then reads `ARM SKIPPED, NOT VERIFIED ...`, so a run
that never measured does not read as a run that verified.

### F3 — the central proof is reproducible FROM the repository

The red proofs used to live only as scripts outside the candidate. The suite now
carries the injections itself (`test/host-oracle.test.mjs:306`): it copies the
bundle into a temporary directory, patches the COPY's `index.js`, and asks the
host about the copy.

- copy A: the `swarm_review` output schema's `repository` node gets an
  `additionalProperties` that is not a boolean. The host must report a NEW
  complaint at `schema.properties.repository.additionalProperties` that the
  baseline does not record — with the host's own message.
- copy B: the `counts` node's `additionalProperties: { type: 'number' }` becomes
  `additionalProperties: false`. The recorded complaint at
  `schema.properties.counts.additionalProperties` must DISAPPEAR, which the
  suite reports as a failure — the signal the next sub-round (C-1) will raise.

The repository's own `index.js` is never written to; the suite compares its
bytes before and after the injections (`test/host-oracle.test.mjs:361`).

### F4 — what the oracle does is said precisely

- the offending node's path is PARSED from the host's message text; the host
  returns no path of its own (see the host's own answers above);
- the fixture's closure list is the MEASURED closure, and its limits are
  written next to it (`method.closureLimits`), together with the four
  `foreign` specifiers the walk records and does not follow
  (`foreignSpecifiers`).

## Open questions left for the Coordinator

- CLOSED (9b1b4de): the requirement file now writes the sentence split as
  `/(?<=[.!?])\s+/` without the stray parentheses, and holds the oracle's
  complaints to the recorded baseline in both directions.
- The measured closure is a SCOPED approximation (see its limits above). A
  deeper walk would measure a different closure and move the recorded
  baseline; that belongs to the round that touches `index.js`.
- The prompt budget records the corpus's 21 files by byte. Any edit to a
  prompt or skill file in a later round makes `test/prompt-budget.test.mjs`
  red until the fixture is updated — that is the rule working, not a defect,
  but it is a tripwire for the next lane that touches a `.md` file.
