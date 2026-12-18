# Requirement set — good-implementation definitions

Work item: where the plugin's craft gets its definitions of "good implementation"

Direction (user, 2026-12-08): "如果按照能否检查 还会涉及到检查是否充分，我想就这一点应该就是很难评估的 所以我们还是回到代码本身，从代码风格，特性使用以及经典的软件开发守则中提取，比如SOLID，或者其他。请先完成尽详调查，之前有很多推荐指南链接 我们应该可以获取大量对好的定义 或者例子"

The correction this set records: a definition is admitted because **an authority states it**, not because the plugin can check it. Checkability is kept as a *reported attribute* of every definition, never as the filter — because "is the check sufficient" is itself unevaluable, and a filter that cannot be evaluated is not a filter.

Scope: an investigation. Nothing in this set changes a shipped craft file. The harvested material becomes craft text only after the user picks a batch.

## T1 — The admission criterion is the authority, and checkability is reported beside it

id: GDD-1

requirement:
Every definition of "good implementation" that enters the craft must name the authority that states it — a language specification, an official guide, a maintainer's documented rule, or a tool's own default. A definition with no authority is admitted only as *editorial*, and is labelled as such wherever it lands. Checkability is recorded per definition as one of: `enforced` (a named tool refuses the violation), `observable` (a reader can see it), `unenforceable` (it is a judgement), and it never decides admission.

check:
The investigation report contains one row per harvested definition carrying: the authority (name and URL or file:line), the passage that states it, the checkability grade, and the family (style / feature usage / classic principle). No row has an empty authority cell. A definition whose only support is the plugin's own prose is marked `editorial` and is listed separately from the sourced rows.

source:
the user's correction (2026-12-08) above; the plugin's own policy at `prompt-overlay.md` §7.3 ("distinguish measured / observed / inferred / unknown") and §7.4 (a qualitative grade, never an invented score); the design of record `.agents/designs/plugin-global-design.md` §1.5 (craft content coverage) and §3.1 (one instrument per layer that can fail).

## T2 — The three families are harvested separately and counted

id: GDD-2

requirement:
The investigation harvests from three named families and reports each one's yield as a number: **(1) code style** — what a style guide says a good file looks like; **(2) feature usage** — what the language's own authority says about using a feature, and its counter-idiom; **(3) classic development principles** — SOLID and its neighbours, as stated by their authorities. For each family the report states how many definitions were harvested, how many of them the shipped craft does not yet carry, and what the family contributes that the other two do not.

check:
The report gives a table with one row per family and the columns: definitions harvested, already in the corpus, missing from the corpus, distinctive contribution. The three yields are computed from the rows, not estimated. Each family cites the specific links (of the 26 already-verified) or the further authorities it used.

source:
the user's three families (2026-12-08); the 26-link register recovered from the earlier standards round (`.agents/reports/standards-sources-{python,rust,typescript,go,java}.md` carry the per-URL verdicts and the gap mapping).

## T3 — The classic-principles family is sourced, not remembered

id: GDD-3

requirement:
The classic-principles family must rest on named, reachable authorities — not on the plugin's or the analyst's memory of SOLID. Every principle gets: the authority that states it, the passage, the requirement it actually makes, the enforcement story (which tool, if any, can refuse the violation), and the misapplication trap (what the principle does *not* say). Where an authority is unreachable, that is reported as a finding rather than filled from memory.

check:
Each principle row carries a reachable URL or an in-repo file:line, and the URL was fetched in this investigation with the HTTP status recorded. No principle row's authority cell reads "common knowledge", "widely accepted", or a bare name. A principle whose only authority could not be reached is listed under "not sourced" with the reason.

source:
the user's "经典的软件开发守则中提取，比如SOLID，或者其他" (2026-12-08); the measured zero coverage of the dependency-direction / substitutability topic across all nine craft files (`.agents/reports/craft-gap-summary.md`), and the five standards reports' consensus that no style or config authority carries the cross-language engineering topics.

## T4 — The corpus is measured against the new criterion before anything is added

id: GDD-4

requirement:
Before a single definition is added, the shipped craft corpus is measured against the criterion: how many of its bullets carry a nameable authority, how many carry a worked example, and how each bullet falls into the three families. The numbers are the "before" column of the design; without them the design cannot state an improvement, and the plugin's own policy forbids claiming a Code Health improvement the evidence does not support.

check:
The report carries the census: total bullets per file, bullets per family, bullets with a nameable authority, bullets with a worked example, and the six-plus wrong rules already pinned by the gate `test/craft-truth.test.mjs`. The census is reproducible from the named files, and the method (how a bullet was classified) is stated so a second reader can repeat it.

source:
`prompt-overlay.md` §7.3 (baseline and evidence) and §7.6 (report improvements, regressions and unknowns separately — "Do not claim Code Health improved unless the evidence supports it"); the gate `test/craft-truth.test.mjs` (eight pinned rules).

## T5 — Every harvested definition lands in a named place that the pinned shape allows

id: GDD-5

requirement:
Each harvested definition names where it would land under the plugin's current structure: an existing numbered section of one of the five language files (§1–§19, whose titles and order are pinned by `test/method.test.mjs`), a `shared.md` piece (§3.1–§3.12), one of the thirteen `practices.md` topics from the design of record, a worked example bound to a rule id, or "no home — the shape must change". The report states which placements the pinned shape forbids.

check:
Every harvested definition carries a placement cell, and the placement cells use only the addresses that exist (the 19 section numbers per language, the twelve shared pieces, the thirteen practices topics). A definition whose placement would need a new numbered section is marked as such rather than folded into a neighbouring section.

source:
`.agents/designs/plugin-global-design.md` §3.2 (the thirteen practices topics), §1.6 (the eleven pins); `test/method.test.mjs` (the nineteen section titles per language file are pinned in count, order and wording).

## T6 — The record answers the objection the correction raises

id: GDD-6

requirement:
The investigation states plainly what the criterion does and does not buy. It names what an authority-backed definition still cannot do (an authority can be outdated, narrow, or wrong for a codebase), how the plugin's own second check ("re-derive every number a second way") still applies to a sourced rule, and what would remain unevaluated after the change. It does not claim the criterion makes correctness checkable.

check:
The report carries a section that states, in the plugin's own evidence grades (measured / observed / inferred / unknown), what the new criterion establishes and what it leaves unknown, with at least two concrete examples of an authority being insufficient. No claim of automatic verification appears anywhere in the report.

source:
`skills/swarm-engineering/shared.md` §2.2 and §2.3 (re-derive every number a second way; validate where the artefact runs); `prompt-overlay.md` §7.7 (acceptance) and §8.4 (when a check cannot be performed, state why and the resulting uncertainty).
