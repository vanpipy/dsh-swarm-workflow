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
3. every other bare specifier is recorded as `foreign` and is not followed —
   except `node:`, `data:` and `file:`, which are SKIPPED WITHOUT BEING
   RECORDED. On this machine the recorded ones are
   `node-addon-require-builtin`, `yaml`, `yaml/util` and `zod`, held in the
   fixture as `foreignSpecifiers`;
4. the dependency metadata it consults is `dependencies`,
   `peerDependencies` and `optionalDependencies` — of every visited package
   EXCEPT the host package itself, whose own metadata is never consulted at
   all;
5. a package reached only through that metadata has its entry files scanned,
   but its own metadata is not expanded: the metadata is followed one level
   deep;
6. a package that was FIRST reached through the metadata is never re-expanded
   when an import reaches it later: `scanPackage` returns early on a package
   it has already scanned, so that package's own metadata stays unexpanded.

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

## The second fix round (2026-12-20, after the second review)

The reviewer read the candidate `5b61dc7` and reported ACCEPT WITH
RESERVATIONS: no blocking defect, one material finding (M1) and five
non-blocking ones (N1–N5). This section carries the lane's working
conclusions. The report keeps the verdicts, the file:line map, the command
table and the limits; this file keeps the reasoning.

### M1 — the comparison's "disappeared" branch is proved from the repository

The finding was exact: the "Copy B" block asserted on the RAW measured array
only, so `compareWithBaseline`'s `disappearedViolations` and
`disappearedRegistrations` branches never ran with a non-empty result anywhere
in the repository. The tripwire the next round needs — fix `index.js:2500`,
forget the fixture, the suite must go RED — was proved only out of repo.

The fix is two checks inside the Copy B block, next to the existing raw-array
assertion (`test/host-oracle.test.mjs:408-420`): the comparison of the
patched copy against the baseline must report EXACTLY ONE disappeared
violation, with the path `schema.properties.counts.additionalProperties`, and
EXACTLY ONE disappeared registration, the `swarm_review` one. The raw-array
assertion stays, so both levels are held: the complaint is gone from the
host's answer AND from the comparison against the record.

Why the comparison and not only the array: the four outer checks at
`test/host-oracle.test.mjs:457-470` are made against the REPOSITORY's own
measurement, and the injected copy is a different bundle, so the injection
could not reach them. The new checks are the one place inside the repository
where the comparison sees a complaint that disappeared.

### N1, N2 — the prose now says what the walk does

Two claims were wrong in the same way: the prose said more than the code did.

- `node:`, `data:` and `file:` are SKIPPED WITHOUT BEING RECORDED
  (`test/lib/host-oracle.mjs:331`, `scanFile`), while the prose said that
  every non-scoped specifier is recorded. The clause is now in the library
  header (`:24-25`), in the fixture's `method.closureLimits` and in rule 3
  above.
- `scanPackage` returns early on a package it has already scanned
  (`test/lib/host-oracle.mjs:349`), and the metadata branch marks a
  metadata-reached package as scanned (`:372`) without expanding its own
  metadata. So a package FIRST reached through the metadata is never
  re-expanded when an import reaches it later. The prose said "the dependency
  metadata of every visited package". The limit is now stated: rule 6 above,
  the library header (`:32-34`) and the fixture's `method.closureLimits`.

The walk was NOT changed. A deeper walk would measure a different closure and
move the recorded baseline, and that belongs to the round that touches
`index.js`. The recorded closure stays at 14 packages.

### N3 — a broken oracle is a failure, not a green skip

`openHostOracle` caught everything in ONE try, so a corrupt asar, an
extraction error or a bug in `computeClosure` was reported as "the host could
not be imported" — a SKIPPED arm, exit 0. The suite read green while it
measured nothing.

The function now has three outcomes and the suite tells them apart
(`test/lib/host-oracle.mjs:203`):

- `ok` — measured;
- `absent` — no host on this machine: a skipped arm, exit 0 (unchanged);
- `unimportable` — the host was found and its tree extracted, but the import
  failed: a skipped arm, exit 0 (unchanged);
- `broken` — the ORACLE failed (the container could not be read, the tree
  could not be extracted, the closure walk failed): the suite FAILS.

The split is the whole point: the import failure is the HOST's problem and
stays a skip; everything before the import is the ORACLE's problem. The suite
prints `SUITE ARM: host oracle = BROKEN (<reason>)`, records one failed check
and exits 1 (`test/host-oracle.test.mjs:316-322`).

### N4 — the report points here instead of repeating itself

The report's fix-round section duplicated this file item for item, and the
closure rules appeared twice. The report now keeps the verdicts, the
file:line map, the command table and the limits, and points here for the
reasoning.

### N5 — the comparison is keyed on stable identifiers

`violationKey` included the host's message text and `registrationKey`
included the host's reason text. A host that rewords its message therefore
turned ONE recorded complaint into "unrecorded" + "disappeared" at once, and
the suite went red for a rewording — a change in the host's wording, not a
defect in the plugin.

The keys are now `tool|kind|path` for a schema violation
(`test/host-oracle.test.mjs:163`) and `tool` for a refused registration
(`:177`). The host's message and reason stay DISPLAY data: they are printed
in the failure detail, so the reader still reads the host's own words.

What the change does NOT remove — the fixture says so in `method.comparisonKey`:

- the PATH is still parsed out of the host's message text
  (`method.nodePath`), so a host that changes the node path in its message
  still turns the suite red. That coupling is a heuristic and stays one.
- a host that keeps refusing the SAME tool for a DIFFERENT reason is not
  distinguished by the registration comparison: the key is the tool name.

### The red proofs (six copies, none inside the repository)

Six copies of the working tree under
`D:\project\.swarm-work\econ\fix2\red\`, each patched in ONE place:

| copy | the patch | what the suite printed | exit |
|---|---|---|---|
| `m1-broken` | `compareWithBaseline`'s two "disappeared" branches emptied | `2 CHECK(S) FAILED` — exactly the two new checks | 1 |
| `n3-broken` | the container read throws | `SUITE ARM: host oracle = BROKEN (…)` · `1 CHECK(S) FAILED` | 1 |
| `n3-oldsweep` | the same fault with the old one-try catch (the status is `unimportable` again) | `SUITE ARM: host oracle = SKIPPED (…)` · `SUITE CHECKS: 0` | 0 |
| `n5-stable` | the recorded baseline's message and reason reworded | `ALL CHECKS PASSED` · 19 checks | 0 |
| `n5-oldkey` | the same reword, with the old keys restored | `4 CHECK(S) FAILED` — unrecorded + disappeared, for both the violation and the registration | 1 |
| `tripwire` | the COPY's `index.js:2500` fixed (`additionalProperties: false`), the fixture forgotten | `2 CHECK(S) FAILED` — "every recorded schema violation is still reported by the host" and "every recorded refused registration is still refused by the host" | 1 |

`n3-oldsweep` is the "before" picture of N3: the same injected fault under the
old catch, and the suite exits 0 with zero checks. `n5-oldkey` is the "before"
picture of N5: one reworded complaint, four failures. `tripwire` is the
round's central promise, proved on a copy: fix the schema, forget the
fixture, the suite goes red.

---

## The third fix round (2026-12-20, after the review of fix round 2)

### N6 — SKIPPED means ONE thing: no host container was found

The requirement allows exactly ONE skip
(`.agents/requirements/round-economics.md:129-131`): "when no host is found
it says so and the suite that uses it reports `SUITE ARM: host oracle =
SKIPPED (no installed host found on this machine)`, so a run that did not
measure never reads as a run that verified."

The oracle had TWO ways to reach that arm, and only ONE of them is the
requirement's case:

- no container at all (`test/lib/host-oracle.mjs:208`) — the requirement's
  skip;
- a container that carries no `@deepseek-ai/dsh-tools` (`:220`) — a host that
  WAS found and could NOT be measured.

The second fix round (N3) split the oracle's own failure (`broken`) from the
host's failure (`unimportable`) and turned `broken` into a failure. The
reviewer's material finding (F1) is that the split sat in the wrong place: the
IMPORT branch (`test/lib/host-oracle.mjs:262`) is reached by a corrupt
payload, a truncated container and an unimportable entry module — all three
are "the host was found and could not be measured" — and all three were
reported as SKIPPED, so the run ended exit 0 with "SUITES PASSED (1 suites, 0
checks)".

The rule is now one line: **SKIPPED means no host container was found; every
other way of not measuring is a FAILURE.**

Two sentences of control flow carry it:

- `test/lib/host-oracle.mjs:220` — a host that carries no
  `@deepseek-ai/dsh-tools` is no longer `absent`; it is `unimportable`: the
  host was found, and there was nothing to import from it.
- `test/host-oracle.test.mjs:317-333` — the suite skips ONLY on
  `ORACLE_ABSENT`; every other non-`ok` status prints the oracle's own status
  name (`BROKEN`, `UNIMPORTABLE`) with the reason, records ONE failed check
  and exits 1.

The oracle's four statuses keep their meaning and now line up with the
requirement: `absent` = no container (the ONE skip), `unimportable` = the
host's problem (a failure), `broken` = the oracle's problem (a failure),
`ok` = measured.

What did NOT change: the oracle still never throws, the import still happens
in the same place, the closure walk is untouched, and the recorded baseline
is untouched.

### N7 — the closure prose, read against the code

The Coordinator's records commit (9e8d16a) reworded the header
(`test/lib/host-oracle.mjs:22-25`) and the fixture's `method.closureLimits`,
but the header's wording still said "every specifier that is not scoped to
the host scope is recorded as `foreign`" — which literally includes the
relative and the absolute specifiers, and those are NOT recorded: the walk
skips them at `test/lib/host-oracle.mjs:345-346` before the foreign set is
touched.

The header now says exactly what the code does and exactly what the fixture
says:

    it SKIPS every relative and absolute specifier, and `node:`, `data:` and
    `file:`, without recording any of them; every OTHER specifier that is
    not scoped to the host scope is recorded as `foreign` and is not
    followed;

The fixture's `method.closureLimits` was already exact and is NOT changed by
this round (no test reads that string).

### The red proofs (six runs, none inside the repository)

The installed host `D:\software\dsh\resources\app.asar` was NEVER written to:
the proofs ran against COPIES outside the repository, and the pristine copy
they descend from is byte-identical to the installed container (SHA-256
`A9D03513BCD6028132CB9E8061715A0FFB42267D027AFF42A4A87F4D1B38CED1`,
243 496 048 B, for both).

Every run: `cmd /c "node test\run.mjs … > <log> 2>&1"` with `$LASTEXITCODE`
read afterwards, `TEMP` left ambient, node v26.13.1
(`C:\Program Files\Volta\node.exe`).

| proof | command | exit | what it printed |
|---|---|---|---|
| **P1** corrupt payload | `$env:DSH_APP_ASAR=<copy>\host-corrupt.asar`; `node test\run.mjs --only host-oracle` | **1** | `SUITE ARM: host oracle = UNIMPORTABLE (the installed host at D:\project\.swarm-work\econ\fix2\test\red\asar\host-corrupt.asar could not be imported: Invalid or unexpected token)` · `SUITE CHECKS: 1` · `1 CHECK(S) FAILED` · `FAILED: the host oracle could measure the installed host (the installed host at …\host-corrupt.asar could not be imported: Invalid or unexpected token)` · `SUITE FAILED: host-oracle.test.mjs (exit 1)` · `1 of 1 SUITE(S) FAILED (1 checks executed)` |
| **P2** truncated container | `$env:DSH_APP_ASAR=<copy>\host-trunc.asar`; `node test\run.mjs --only host-oracle` | **1** | `SUITE ARM: host oracle = UNIMPORTABLE (the installed host at …\host-trunc.asar could not be imported: Invalid package config \\?\C:\Users\leroy\AppData\Local\Temp\dsh-host-oracle-0NAcgE\node_modules\@deepseek-ai\dsh-tools\package.json.)` · `SUITE CHECKS: 1` · `1 CHECK(S) FAILED` · `SUITE FAILED: host-oracle.test.mjs (exit 1)` |
| **P3** unimportable entry module | `$env:DSH_APP_ASAR=<copy>\host-unimportable.asar`; `node test\run.mjs --only host-oracle` | **1** | `SUITE ARM: host oracle = UNIMPORTABLE (the installed host at …\host-unimportable.asar could not be imported: Unexpected token '{')` · `SUITE CHECKS: 1` · `1 CHECK(S) FAILED` · `SUITE FAILED: host-oracle.test.mjs (exit 1)` |
| **P4** CONTROL, no host found | `NODE_OPTIONS=--require D:\project\.swarm-work\econ\fix3\no-host.cjs`; `node test\run.mjs --only host-oracle` | **0** | `SUITE ARM: host oracle = SKIPPED (no installed host found on this machine)` · `SUITE CHECKS: 0` · `ARM SKIPPED, NOT VERIFIED - host-oracle.test.mjs: host oracle = SKIPPED (no installed host found on this machine) - SUITES PASSED (1 suites, 0 checks)` |
| **P5** the untouched tree | `node test\run.mjs` (the full suite) | **0** | `38 test suites, 2116 checks executed` · `ALL SUITES PASSED (38 suites, 2116 checks)` (154.1 s) |
| **P6** (extra) corrupt header | `$env:DSH_APP_ASAR=<copy>\host-header-bad.asar`; `node test\run.mjs --only host-oracle` | **1** | `SUITE ARM: host oracle = BROKEN (the host oracle could not measure the installed host at …\host-header-bad.asar: Unexpected token 'X', "XXXXXXXXXX"... is not valid JSON)` · `SUITE CHECKS: 1` · `1 CHECK(S) FAILED` · `SUITE FAILED: host-oracle.test.mjs (exit 1)` |

P4's control hides the host by patching `fs.existsSync` from a scratch
preload (`no-host.cjs`: every path that names an `app.asar` container reads
as absent). It is an injected "this machine has no host", run against the
repository's OWN unmodified suite. P6 is the shape that was already right
before this round; it is proved again here so the round cannot have broken
it.

The base was measured FIRST-HAND, not taken from the previous round: a
linked worktree at `9e8d16a` (`git worktree add --detach`), `node_modules`
linked to the repository's, then the full suite — exit 0, 158.9 s, `38 test
suites, 2116 checks executed`, and the per-suite table is IDENTICAL to the
candidate's (38 rows, no difference). The worktree was removed afterwards
(`git worktree remove --force` + `git worktree prune`); the repository's own
working tree was never used for the base measurement.

The logs live in `D:\project\.swarm-work\econ\fix3\` (the run that failed
because of the incident below is `p7-full-suite-at-commit.log`).

### An environment incident of this round, and its repair

Measuring the base first-hand needed a linked worktree at `9e8d16a`, and its
`node_modules` was a JUNCTION to the repository's own, so the base ran
against exactly the same packages. Removing that worktree with `git worktree
remove --force` followed the junction and EMPTIED the repository's
`node_modules`. No tracked file was touched (`git status` stayed clean), but
six suites that need `typescript` and `@deepseek-ai/schemastery` failed with
`ERR_MODULE_NOT_FOUND` and the full run ended "6 of 38 SUITE(S) FAILED (1969
checks executed)".

The repair: the packages were copied back from a sibling worktree's
`node_modules` (`D:\project\.swarm-work\econ\accept\checkout\node_modules`),
and the full suite at the delivered commit is green again. The lesson for the
next lane: copy the packages into a worktree; never link them into one with
a junction that will later be removed with `--force`.
