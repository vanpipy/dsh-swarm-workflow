# The global design of the plugin: six layers, one instrument each

Date: 2026-12-08
Work item: `global-design`
Requirement of record: `.agents/requirements/global-design.md`
Design of record: `.agents/designs/plugin-global-design.md`
Supersedes: nothing. It completes the design of record for the craft injection
(`.agents/decisions/2026-12-08-the-craft-is-injected-at-runtime.md`), which keeps standing: the craft guidance
is injected at runtime, chosen by a mapping table, and the table lives in this plugin.

## The direction, as stated

User said (2026-12-08): "结束后 结合已有的 code health 策略，重新进行全局设计" — once the craft-gap
investigation is finished, redo the global design of this plugin, using the plugin's own shipped Code Health
strategy as the instrument.

## The decision

The plugin is **six layers** — host adapter, carrier, craft, delivery, capability, gate — and the design
principle is that **each layer has exactly one instrument, and every instrument is a check that can fail**.
Where a layer has no instrument (the craft's truth, the plugin's own health), one is added; where one layer is
covered by a check that cannot fail, it is replaced.

Three decisions inside that principle:

1. **The craft becomes two layers with a seam between them.** The five language files keep their shape and
   keep what they are good at — the idioms, the version floors, the traps — and gain depth inside their
   existing sections. The engineering practices that hold in every language (deadlines and cancellation,
   retries and backoff, rate limits and circuit breakers, failure envelopes, structured concurrency, load and
   stress, property and mutation testing, supply chain, API evolution, feature flags, observability, input
   hardening, transport and file safety) move into one new document, `skills/swarm-engineering/practices.md`,
   whose sections are addressable. The language file keeps the instantiation; the practices document keeps the
   rule. One place each, not two.

2. **The delivery table learns a second document family.** A topic resolves to the shared rule *and* to the
   language's own section, so the table can finally deliver what the sections do not have. The section budget
   becomes global; the drift guard extends to the new document; `craft/inject.mjs` stays pure.

3. **The plugin measures itself, in counts.** `tools/health.mjs` reports module sizes, longest function spans,
   dependency edges, shipped modules without a test reference, craft topics without an addressable rule, and
   known-wrong rules still shipped — and a "not measured" line. No score is invented, and no round exists to
   make a metric look better.

The change plan is six rounds, ordered by what each unblocks: **G1** the craft text becomes true (Low risk,
content only, inside existing sections); **G2** the practices document and the second document family (Medium
risk — the eleven existing pins move in lockstep, including the four registration literals in
`test/skill-stamp.test.mjs`); **G3** one policy from one source (Medium risk — the overlay keeps the full
text, the skill's §2.7 becomes a summary whose seven sub-steps are checked against it, and `shared.md` §4
stops restating the language files); **G4** the plugin measures itself (Medium risk); **G5** the capability's
structure (Medium–High risk — the CLI parser and `build.mjs` first, because the gate cannot see them today,
then the three splits behind unchanged entry points, each proved by a byte-identical comparison of the five
answers on a frozen corpus); **G6** the records tell the truth (Low risk — the craft-injection design's stated
table shape is corrected to the shipped shape).

## What this fixes, named

- Six wrong rules that ship today (`rust.md:38`, `rust.md:211`, `go.md:65`, `go.md:86`, `java.md:37`,
  `java.md:106`), and a gate that could not have seen them.
- Twenty-three cross-language topics with no rule anywhere in the nine craft files — and no delivery path for
  the shared layer, because the table addresses the five language files only.
- Three shipped modules that no test names — one of which mis-parses `--board <file>` into an operation name.
- Two wordings of one Code Health policy with zero identical lines, free to drift.
- A design of record that describes a table shape the code does not have.

## Boundaries

- The canonical repository (`D:\project\lazible-jcode\config`) is Stage 2 and out of scope; the plugin's craft
  copies are the working copies.
- The graph capability's semantics are untouched: the five answers, the corpus and the derivation rules change
  only where a split preserves their output byte for byte.
- The pinned plugin defects KD-01…KD-06 and the W4 proof-bed re-baseline remain the user's call on timing.
- Every code change needs the host restarted before the served plugin reflects it; every content change does
  not.
- The user's call, and not settled here: whether `practices.md` is registered as a tenth host skill (this design
  registers it, so a lane can open the whole file) or is reachable only through the delivery table; and whether
  the three mega-function splits are worth their Medium–High risk in this round, or belong after the content
  work lands.

## Why the plan is what it is

The user asked for the global design to be redone *with* the Code Health strategy. Applying the plugin's own
policy to the plugin is what produced the plan's shape: §7.3's "collect a baseline before the change" is the
measurements in §1; §7.4's risk rating is the table in §2.2; §7.5's "Medium risk gets explicit interfaces and
a targeted regression check" is why G2 lists the eleven pins and why G5 is proved by byte-identical comparison
rather than by inspection; §7.6's "do not claim improvement without evidence" is the comparison table in §5,
defined before the change so it can be falsified; §7.7's "health informs acceptance, it does not replace it"
is why no round in this plan exists for a metric.
