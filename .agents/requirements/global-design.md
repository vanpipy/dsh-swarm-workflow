# Requirement set — the global design of the plugin

Work item: `global-design`
Direction (user, 2026-12-08): "结束后 结合已有的 code health 策略，重新进行全局设计" — once the craft-gap
investigation is finished, redo the global design of this plugin, using the plugin's own shipped Code Health
and Change Risk policy as the instrument. This file is the requirement of record for that work item; the board
tasks carry the same requirements, and where they disagree this file wins and the disagreement is reported.

The instrument is the plugin's own: `prompt-overlay.md` §7.0 and `skills/swarm-engineering/swarm-engineering.md`
§2.7 ship one policy in two wordings. Every requirement below is therefore stated as a condition that can be
measured, and each one names a check that could falsify it — the craft's own rule §2.1, "make the check
falsifiable", applied to the plugin itself.

---

## T1 — Every layer of the plugin has one instrument, and every instrument can fail

requirement: The plugin is six layers — host adapter, carrier, craft, delivery, capability, gate — and each
layer has exactly one instrument that measures it. An instrument is a check that can fail; a report that cannot
fail is not an instrument. The plugin ships a Code Health policy and no instrument to measure its own health,
so the policy governs lanes without governing the plugin.

check: A mapping exists from every shipped file to the check that covers it, and every check named in the
mapping fails when the thing it covers breaks (a mutation proof per check, recorded in the lane report).
Today: `tools/task-graph/ops.mjs`, `build.mjs` and `cli.mjs` are named by no test file, and `node
tools/task-graph/cli.mjs --board <file> coverage` exits 1 with `unknown op: ...board-snapshot.json` — a defect
the gate cannot see because the file is not in it.

source: `prompt-overlay.md:294-377` (§7.0, the policy this set is written against); measured coverage matrix in
`.agents/designs/plugin-global-design.md` §1.3; the CLI defect reproduced in the coordinator's own tree on
2026-12-08 (`tools/task-graph/cli.mjs:28-42`, `parseArgs`).

**Amended 2026-12-09 (round G13, ledger row `global-design r18`): one instrument outside the six layers.** Round G13
adds `tools/code-style/check.mjs`, with `tools/code-style/rules.mjs` and `tools/code-style/detectors.mjs`: it measures an
implementation against the corpus's own style rules and reports counts and places, no score and no grade. It measures
no layer of this plugin — it measures code the plugin does not ship — so the mapping above still holds, and it
replaces no layer's instrument. What it succeeds was withdrawn in the same round: the corpus benchmark (G11), the
plugin's only instrument that measured the corpus against clauses. The craft's truth is still held by the
craft-truth and craft-examples gates; the style rules are now also decidable against an implementation, one rule at a
time, with the rule id and the place named.

**Amended 2026-12-10 (the user's instruction, m12990: *"collect them as tools/code-style/*"*): the instrument's three
modules stand under one directory.** The instrument of the amendment above is `tools/code-style/check.mjs`, with
`tools/code-style/rules.mjs` and `tools/code-style/detectors.mjs`; the collection changes no claim of this set — the
instrument still measures no layer of this plugin, still decides the corpus's style rules mechanically, and still names
every rule it did not decide.

## T2 — The cross-language engineering practices have a home, and a delivery path to the lane

requirement: The practices that hold in every language — deadlines and cancellation, retries and backoff, rate
limits and circuit breakers, failure envelopes, structured concurrency, load and stress, property and mutation
testing, supply chain (SBOM, CVE, semver, deprecation), API evolution (versioning, pagination, batching),
feature flags, observability, input hardening (unicode normalisation, ReDoS, integer overflow), transport and
file safety (TLS, TOCTOU) — live in one document whose sections are addressable by the delivery table, and the
language files carry their own instantiation of each. The shared layer is not merely described: it is
deliverable at runtime, the way the language sections are.

check: `craft/craft-map.json` names the practices document as a second document family; every practice topic
resolves to a section in it; a request for a topic delivers both the shared rule and the language's section;
and the shared layer is reachable without a lane opening the skill by hand.

source: measured coverage sweep (23 of 24 cross-language topics have no rule in any of the nine craft files; the
only substantive one is integer overflow, in `rust.md:122,163,209-210`); `craft/craft-map.json` (`languages` =
the five language files only — the shared craft has no runtime path today); `craft/inject.mjs:141-265`
(`selectCards` addresses one document family).

## T3 — The craft text is true, and its truth is checked by a check that can fail

requirement: No craft file ships a rule that is wrong, and "wrong" is decided against a stated authority rather
than against taste. The known-wrong rules are corrected, and a craft-truth suite asserts the corrections, so a
regression to the wrong text fails the gate.

check: A craft-truth suite carries one negative assertion per corrected rule (for example: no craft file may
claim the `?` operator needs `E: Debug`; no craft file may offer a canonicalize-and-prefix path check as
Windows-safe). Each assertion fails against the pre-fix text and passes against the fixed text (both runs
recorded). The suite is green in the shipped tree.

source: the six verified wrong rules (`.agents/reports/craft-gap-summary.md` and the coordinator's re-measurement):
`rust.md:38` (contradicts `rust.md:78`), `rust.md:211` (false on Windows, the host's platform),
`go.md:86` (needs a named result), `go.md:65` (unimplementable under the Go 1.23 floor that `go.md:56` states),
`java.md:106` (`exitValue()` throws before the child exits), `java.md:37` (a Kotlin rule filed under Java,
conflicting with `shared.md:272`).

## T4 — Every shipped module is named by a test, and the capability's three untested modules get behavioural tests

requirement: No shipped module is outside the gate. The three modules the gate cannot name — `ops.mjs`,
`build.mjs`, `cli.mjs` — carry behavioural tests, and the argument parser that mis-reads `--board <file>` stops
doing so.

check: A structural check fails if a shipped module loses its test reference; a CLI suite exercises the
documented and the space-separated flag forms and asserts the documented form's behaviour; the build suite
asserts what the cache writer writes and how it labels itself.

source: measured reference matrix (`tools/task-graph/{ops,build,cli}.mjs` ← no test file); live defect
`unknown op: D:/project/dsh-plugins/dsh-swarm-workflow/.agents/graph/board-snapshot.json (known ops: coverage,
conflicts, critical_path, frontier, expansion)`; `tools/task-graph/cli.mjs:28-47`.

## T5 — The carrier carries one policy, from one source, and the two wordings are provably in step

requirement: The plugin ships its Code Health and Change Risk policy twice — in the coordinator/worker overlay
(`prompt-overlay.md` §7.0) and in the worker skill (`swarm-engineering.md` §2.7). The two copies have no
identical long line, so they can drift silently. One source carries the full text; the other carries a summary
whose named sub-steps are checked against the source's, so a drift fails the gate.

check: A check extracts the seven named sub-steps from both texts and fails when they disagree; the summary
does not restate the prose. The skill's tier depth (`### 2.7` and `#### 2.7.1`) is preserved, because the
gate pins it.

source: `prompt-overlay.md:294-377` (61 long lines) against `skills/swarm-engineering/swarm-engineering.md:195-258`
(35 long lines), zero identical long lines; `test/gating.test.mjs:587-595` pins the skill's tier depth.

## T6 — The design of record matches the shipped artifact

requirement: The design documents under `.agents/designs/` describe what the code does. Where they describe a
shape the code does not have, the document is corrected — a design of record that no longer matches the
artifact is a false record.

check: The craft table's documented shape and the shipped `craft/craft-map.json` agree field for field, and
the injection design's stated section and dedupe behaviour agrees with `craft/inject.mjs`.

source: `.agents/designs/runtime-craft-injection.md` §4.1 specifies `{limits{maxSections:6,maxBullets:40},
signals, rules[].expect}` and a session-projection dedupe; the shipped table is
`{limits{maxSections:5,maxChars:6000}, languages{5}, topics{20}}` with a per-agent ledger
(`craft/inject.mjs:324-369`) and no session projection; the same document says "until the Java rules exist"
while the table carries all five languages.

## T7 — The plugin reports its own health in counts, and names what it did not measure

**Amended 2026-12-09 (round G12, ledger row `global-design r17`): the instrument is withdrawn; the gate stands.**
The user directed that `tools/health.mjs` be removed, and it is removed. The requirement below is kept as the record
of what was withdrawn, and its substance now lives in the gate: `test/module-coverage.test.mjs` measures the tree
itself, reports counts, and states the method of every number in its own header — so the clause "does not invent a
score, and does not claim health improved unless the evidence moved" holds for the gate's output. No longer measured
anywhere: the corpus bytes and their advisory cap, the dependency edges, the shipped JavaScript line total, the rules
and sections per craft file, and the craft topics with no addressable rule. The corpus cap was advisory in G10
(ledger r13 records the corpus going 191 bytes over it), so no gate enforced it and nothing regressed by its loss.

requirement: The health instrument reports what it measured and marks the rest unknown. It does not invent a
score, and it does not claim health improved unless the evidence moved.

check: The instrument's output carries counts (module lines, longest function spans, dependency edges, shipped
modules without a test reference, craft topics with no addressable rule, known-wrong rules still shipped) and
an explicit "not measured" line; no number in it is a composite score. **Withdrawn with the instrument.** The check
that stands is `test/module-coverage.test.mjs`'s three clauses — every shipped module is named by a test, no module
exceeds its recorded line span, no module's longest function exceeds its recorded span — and the gate states the
method of each number in its own header.

source: `prompt-overlay.md:334-346` (§7.3 — distinguish observed, measured, inferred and unknown; report
unavailable metrics as unknown; do not invent scores) and `:369-377` (§7.6 — do not claim improvement without
evidence).

## T8 — The craft carries worked examples: bounded, gated, and asked for

requirement: The craft teaches rules as one-liners, and the lane needs the shape as well as the property. The five
language files carry **no worked example at all** today: measured across `skills/swarm-engineering/languages/*.md`,
there is no fenced code block anywhere in the corpus, so every snippet is an inline fragment inside a bullet and no
whole function, error path or comment is ever shown. The craft therefore gains a third layer — the worked example —
with the same seam the two layers use: the policy is language-neutral, the mechanism is per language, and the
example is per language only where the shape differs. The comment policy already exists (`shared.md` §3.12) and the
mechanism exists (each language file's §15); what is missing is the example. SOLID is absent from all nine craft
files and becomes a practice topic of its own — dependency direction and substitutability — with one realisation
bullet and one worked example per language, not five principles per language.

check: A `craft-examples` gate: every example declared in `craft/craft-map.json` exists in the named file inside the
named section and is byte-identical, and no block is undeclared; every example carries a language tag from the known
set, a rule id that resolves to a rule in that same section, and a declared version floor; no example carries a
placeholder token; each example is at most 1200 characters and each file's examples total at most 1800. The gate is
proved able to fail (a mutated example turns it red). The gate is **fence-aware**, because the craft files' current
parsers are not.

source: measured 0 fenced code blocks in the five language files; `craft/inject.mjs:142-144, 217, 237`
(`maxSections` and `maxChars` are card-wide, so an example carried inside a section spends the shared budget and
costs the card other sections); `test/method.test.mjs:278-292` (`blocks`) and `:299` (`bullets`) are fence-unaware,
so a `##` line inside a block would break the section-order pin; `shared.md` §3.12 (the comment policy that already
exists) and the 24-topic sweep (no dependency-direction topic in any craft file).
