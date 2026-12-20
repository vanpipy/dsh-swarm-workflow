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

How it is measured (`test/lib/host-oracle.mjs:252` `computeClosure`):

1. the reachable module graph from the host package's entry files — its
   `exports` map and its `main` — following relative imports and
   `@deepseek-ai/<name>` imports; then
2. every `@deepseek-ai/<name>` named in the dependency metadata
   (`dependencies`, `peerDependencies`, `optionalDependencies`) of a package in
   that graph.

One exception, and it is the reason the closure is 14 and not 18: the host
package's OWN `peerDependencies` name the host APPLICATION's packages
(`dsh-agent`, `dsh-session`, `dsh-system-prompt`, `dsh-user-approval`), not the
tool runtime's. They are excluded — they are not reachable from the tool
runtime and the registry does not need them.

### The host's own answers

- `assertSupportedJsonSchema` (exported by `dsh-tools/lib/index.js`, defined
  in `dsh-tools/src/json-schema.ts:385`) refuses a schema with the message
  `unsupported JSON schema: <node path> must be a boolean`. The rule it
  applies is at `dsh-tools/src/json-schema.ts:221-222`: an `additionalProperties`
  that is not a boolean is refused.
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

## Open questions left for the Coordinator

- The requirement file still writes the sentence split with the stray
  parentheses, and still says the oracle suite "asserts that every shipped
  schema passes the host's own assertSupportedJsonSchema and that every
  definition registers". Both need the amendment the Coordinator announced.
- The prompt budget records the corpus's 21 files by byte. Any edit to a
  prompt or skill file in a later round makes `test/prompt-budget.test.mjs`
  red until the fixture is updated — that is the rule working, not a defect,
  but it is a tripwire for the next lane that touches a `.md` file.
