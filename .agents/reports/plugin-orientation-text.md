# Plugin orientation — the shipped text, the plugin's prose, and the skills

Lane: Explorer (read-only analysis) · work item: plugin orientation · report: `.agents/reports/plugin-orientation-text.md`
Evidence: text reads inside `D:\project\dsh-plugins\dsh-swarm-workflow` only. Every count below was derived twice (see §2, §3). Tool calls used for the investigation: 21 of the 24 budget.

## Summary — the ownership boundary

The bundle has exactly two owners, and the boundary is drawn by a rule the bundle states about itself: **three files are the user's own canonical text**, carried verbatim from `D:\project\lazible-jcode\config` — `prompt-overlay.md` (the global execution policy), `swarm-prompt.md` (the delegation briefing) and `skills/swarm-engineering/swarm-engineering.md` (the role methods) — while **everything else is the plugin's own prose**: `runtime-note.md` (the host note: host identity, the Jcode→DeepSeek-Harness surface map, the requirement carrier, the verification path) and the nine craft files under `skills/swarm-engineering/` (the core, three role files, five language files). The canonical repository is named at `docs/host-adaptation.md:9-11` ("Their canonical copies live in `D:\project\lazible-jcode\config`. The bundle is a carrier, not an author: the canonical text is the source, and this file records the passages where the bundle deliberately diverges from it.") and in the record's own header (`docs/host-adaptation.json:3-5`, `canonicalRepo` / `canonicalPath` / `canonicalCommit`). The boundary is enforced from both sides: a user's file may differ from the canonical **only** where `docs/host-adaptation.md` + `docs/host-adaptation.json` say so (24 recorded passages), and the plugin's own files are not compared against the canonical at all — the nine craft files are compared through a separate port transform and `runtime-note.md` "is the plugin's own file: it holds every host fact" (`docs/host-adaptation.md:37-38`). The plugin registers ten skills with the host — the role methods as `swarm-engineering`, and the nine craft files as `swarm-craft-*` — and ships three pass-through primitives (`swarm_task`, `swarm_child`, `swarm_worktree`).

---

## 1. File inventory (R3)

| File | Owner | What it contains | How it reaches a session |
| --- | --- | --- | --- |
| `prompt-overlay.md` | **User's canonical text** | The global execution policy. 12 top-level sections: `## 1. Mission and Ownership` … `## 11. Policy and Tool Boundaries` (:424) and `## 12. Swarm Orchestration` (:436) with `### 12.1`–`### 12.10` (:440–:559); §2 carries the evidence-sufficiency machinery (`### 2.2` :27 with `### 2.2.1`–`### 2.2.5` inside it). | Injected by **this plugin**, not by the harness: "The global execution policy is not injected by the harness here. This plugin injects `prompt-overlay.md` itself: the whole policy into the Coordinator's prompt, and sections 1 to 11 into every worker's prompt … Section 12, Swarm Orchestration, is the Coordinator's operating manual and stays with the Coordinator." (`runtime-note.md:36-41`) |
| `swarm-prompt.md` | **User's canonical text** | The delegation briefing: model routing (:10-17), what to spawn for (:19-29), the delegation surfaces (:31-36), requirement handover (:44-57), what every brief must carry (:59-83), the coordinator's bounded read phase (:85-103), coordination-is-not-reading (:105-111), the bounded tail (:113-124), the escalation ladder (:126-146). **Zero ATX headings** — 146 lines of prose plus three bulleted lists. | Composed into the **Coordinator's prompt only**: "This file IS the delegation briefing. The host composes it into the Coordinator's prompt only: a worker's view carries the host facts written for it, the policy sections up to the worker cut, and the skill's worker sections, so this briefing stays with the Coordinator." (`swarm-prompt.md:1-5`) |
| `skills/swarm-engineering/swarm-engineering.md` | **User's canonical text** | The role methods. 14 top-level sections: `## 1. Purpose` (:8) … `## 14. The Verification Paths This Host Offers` (:845), with `### 2.1`–`### 2.7` (:24–:285), the three role chapters (`:3.` :286, `:4.` :359, `:5.` :460), `## 6. Role Handoffs` (:582), `## 7. Role Composition` (:615), `## 8. Assignment and Reporting Contract` (:634), `## 9. Definition of Success` (:655), `## 10. Skill Availability and Execution` (:665), `## 11. Coordinator Practice` (:687) + `### 11.1` (:727), `## 12. Requirement Matching` (:769), `## 13. Requirement Handover` (:801), `## 14` (:845) + `### 14.1` (:867). | Registered with the host **as the skill `swarm-engineering`** (`skills/swarm-engineering/swarm-engineering.md:2`). A lane loads it by name ("The `swarm-engineering` skill is registered for you. Load it before non-trivial work …" `runtime-note.md:295`), and its §8/§12/§13/§14 are additionally quoted verbatim into the worker's prompt so the lane has them even if it never loads the skill (`runtime-note.md:296`). |
| `runtime-note.md` | **Plugin's prose** | The host note (322 lines). `## Host identity` (:28), `## The host's model-facing tools` (:59), `## Surface map: Jcode to DeepSeek Harness` (:98), `## Requirement handover on this host` (:128), `## Where the work is written down on this host` (:156), `## Independent verification on this host` (:179), `## The craft guidance on this host` (:201), `## Live capabilities of this session` (:248), `## The Coordinator on this host` (:258), `## The worker lane on this host` (:290), `## The skill on this host` (:304), `## The names in the skill that are runtime names` (:311). | The plugin **prepends the parts that match the audience** it is assembling a prompt for: "The plugin prepends the parts of this file that match the audience it is assembling a prompt for, and it never rewrites the shipped text at composition time." (`runtime-note.md:4-6`). It is the first thing in the system prompt. |
| `skills/swarm-engineering/shared.md` | **Plugin's prose** | The core craft: §1 how to use (:8) with the file→role table (:17-23), §2 the three checks (:39; 2.1 :44, 2.2 :61, 2.3 :75), §3 the twelve pieces (:92; 3.1 :98 … 3.12 :234), §4 the same piece in another stack (:243), §5 what this directory does not cover (:291). | Registered with the host **as the skill `swarm-craft-shared`** (`runtime-note.md:219`; frontmatter `shared.md:2`). A lane loads it by name instead of opening the file (`runtime-note.md:216-217`). |
| `skills/swarm-engineering/developer.md` · `tester.md` · `reviewer.md` | **Plugin's prose** | The three role crafts (index in §3 below). | Registered as `swarm-craft-developer` / `swarm-craft-tester` / `swarm-craft-reviewer` (`runtime-note.md:220-222`). |
| `skills/swarm-engineering/languages/{python,java,go,typescript,rust}.md` | **Plugin's prose** | The five language files, each §0–§19 (index in §3 below). | Registered as `swarm-craft-python` / `-java` / `-go` / `-typescript` / `-rust` (`runtime-note.md:223-227`). |
| `docs/host-adaptation.md` + `docs/host-adaptation.json` | **Plugin's prose** (the ledger of the boundary) | The adaptation record: which passage of which user file diverges from the canonical, why, the host surfaces it now names, and the two hashes that prove it. | **Not injected into any prompt.** Read by the guard `tools/check-policy-sync.ps1`, which ships inside the bundle "so a fresh clone can check itself" (`docs/host-adaptation.md:82-88`). |
| `.gitattributes` | **Plugin's prose** (mechanism) | Marks the three user files `-text` (:7-9) **and** the plugin's own markdown `-text` (:17-27). | Not a prompt artifact. It is the mechanism that keeps both groups byte-identical across a Windows checkout — so `-text` is a *byte* guarantee, **not** an ownership marker. |

**Ownership boundary in one line:** a file is the user's when it is one of the three named in `docs/host-adaptation.md:3-7` (and therefore has entries in the adaptation record); everything else in `skills/`, `runtime-note.md` and `docs/` is the plugin's own prose. `docs/host-adaptation.md:34-38` states it explicitly: the craft files "are host-neutral: they carry the method, not a runtime surface, so they are compared through the documented port transform rather than adapted", and "`runtime-note.md` is the plugin's own file: it holds every host fact".

---

## 2. The adaptation record — format, count, and the rule for an unlisted passage (R3)

### What the record is

`docs/host-adaptation.md` is the human-readable record; `docs/host-adaptation.json` is the machine record the guard reads. The `.md` table is **generated**: "The table below is generated by `tools/check-policy-sync.ps1`; do not edit it by hand." (`docs/host-adaptation.md:47-48`), and `-Mode Refresh` "rewrites `docs/host-adaptation.json` and regenerates the table above; it keeps the reasons that are already written, so a refresh never launders an unreviewed change into the record" (`docs/host-adaptation.md:143-146`).

### The shape of one record entry — field names quoted from the JSON

Top level (`docs/host-adaptation.json:1-7`): `workItem`, `canonicalRepo`, `canonicalPath`, `canonicalCommit`, `generatedOn`, `sections`.

One entry inside `sections` carries these fields (the JSON is pretty-printed with wide gaps, so the raw bytes are `  "file":  "prompt-overlay.md",`):

| Field | Type | Meaning (from the guard's own description, `docs/host-adaptation.md:132-141`) |
| --- | --- | --- |
| `file` | string | The shipped file the passage lives in. |
| `heading` | string | The section, named by its heading text (`"(preamble)"` when the passage is the file's header). |
| `canonicalSha256` | string | The hash of that section **in the canonical** at the pinned revision. |
| `bundleSha256` | string | The hash of that section **in the bundle**. |
| `reason` | string | Why it was adapted — required: "an entry with no reason … fail[s]" (`:134`). |
| `surfaces` | array of strings | The host surfaces the passage names; empty array `[]` when it names none. "a listed surface must occur in the passage or in the reason, and a surface the passage names must be listed" (`:139-141`). |
| `canonicalHeading` | string | **Optional.** Present only when the heading itself was renamed, so "a deliberate rename is an adaptation and not a structural difference" (`:137-138`). |

### Count: 24 adapted passages

Derived twice, by different routes, and the two agree:

- **Route A — the JSON.** 24 occurrences of the key `"file":` in `docs/host-adaptation.json`, at lines 9, 42, 52, 62, 72, 82, 95, 105, 115, 128, 142, 169, 179, 189, 199, 209, 219, 230, 240, 252, 270, 280, 292, 303.
- **Route B — the generated Markdown.** 24 table rows in `docs/host-adaptation.md`, at lines 54–77 inclusive (74 − 54 + 1 = 24).

Breakdown of the 24: **10** in `prompt-overlay.md` (§2.2.2, §2.2.3, §2.2.4, §2.2.5, §11, §12, §12.4, §12.5, §12.7, §12.8), **1** in `swarm-prompt.md` (the `(preamble)`), **13** in `skills/swarm-engineering/swarm-engineering.md` (the `(preamble)`, §1, §2.3.3, §2.3.5, §2.4, §8, §10, §11, §11.1, §12, §13, §14, §14.1).

A third, independent number corroborates the style of the record: the first entry's `surfaces` array lists **24** coordination surfaces (`docs/host-adaptation.json:15-38`), matching its own `reason` text "The paragraph now names all 24 coordination surfaces this host offers, `job_list` and `list_subagent_models` among them" (`:13`). (This 24 is a *different* 24 — surfaces, not passages — and is called out here so the two are not confused.)

### One worked example, quoted

`docs/host-adaptation.json:291-301` — the entry that carries the optional `canonicalHeading`:

```json
{
    "file":  "skills/swarm-engineering/swarm-engineering.md",
    "heading":  "14. The Verification Paths This Host Offers",
    "canonicalSha256":  "6C518896D3A03BBAC09B66AF8F041BF1ECA8379A99273C4A73620694D6843489",
    "bundleSha256":  "7768556AC4F87FB25F9BC38EB78971BEBDF0132BC42353F8284370C70994C56B",
    "reason":  "The heading changed: the canonical's `14. Native Verification Surfaces` became `14. The Verification Paths This Host Offers`, because the section no longer describes surfaces this host does not have. No native review or judge command exists here and no tool exposes one, so the section says so and gives the two paths this host supports: review the change in your own tree, or spend a worker. One independent verification run at acceptance.",
    "surfaces":  [

                  ],
    "canonicalHeading":  "14. Native Verification Surfaces"
}
```

Its mirror row in the generated table is `docs/host-adaptation.md:76`. Only two entries carry `canonicalHeading` — this one (`:300`) and §14.1 (`:311`) — because only those two sections had their **headings** renamed; every other entry adapts prose inside an unchanged heading.

### The rule for a passage the record does NOT list

**It must be byte-identical to the canonical.** Stated twice, in the record and in the guard's description:

- `docs/host-adaptation.md:29-30` — "Everything else stays byte-identical to the canonical. Where a surface has no counterpart here, the passage says so and keeps the rule."
- `docs/host-adaptation.md:132` — "a section nobody adapted must be byte-identical to the canonical"; `:133` — "an adapted section must be listed, with both hashes and a reason"; `:134` — "an unrecorded difference, a hash that is out of date, an entry with no reason and a record that lists a section which no longer differs all fail".

So an **unrecorded divergence is drift, not a liberty**: the guard compares the three shipped files *section by section* against the canonical (`docs/host-adaptation.md:129-130`) and exits `1` on drift (`:122-127`, `:148-151`).

Two carve-outs, both stated in the record:

- The **nine craft files** are not compared against the canonical at all: "The nine craft files under `skills/swarm-engineering/` are host-neutral: they carry the method, not a runtime surface, so they are compared through the documented port transform rather than adapted." (`docs/host-adaptation.md:34-36`, repeated at `:160`).
- **`runtime-note.md`** is the plugin's own file and is exempt by ownership (`:37-38`).

---

## 3. The skill catalog (R4)

### Every skill the bundle registers

Ten skills. The count is corroborated by the note itself: "The plugin runs as a DSH bundle and contributes a system-prompt section, ten skills and three pass-through primitives. The ten skills are the role methods this bundle registers under the name `swarm-engineering` and the nine craft skills listed below, one per role and one per language it carries pieces for." (`runtime-note.md:31-34`) — 1 + 9 = 10 ✓, and the nine are listed at `runtime-note.md:219-227`.

The **frontmatter** that carries the name and description is YAML at the top of each file, of this shape:

```
---
name: <the registered skill name>
description: <one line>
whenToUse: <one line>          # the nine craft files only
---
```

`swarm-engineering.md` has **no `whenToUse` key** — only `name` and `description` (`:1-4`). The nine craft files each carry all three.

| Skill name (host-visible) | Source file | `name:` | `description:` | `whenToUse:` |
| --- | --- | --- | --- | --- |
| `swarm-engineering` | `skills/swarm-engineering/swarm-engineering.md` | :2 | :3 — "Engineering execution methods for swarm workers. Defines bounded investigation, Developer implementation, Tester verification, Reviewer code review, role boundaries, handoffs, and evidence-based completion." | — (absent) |
| `swarm-craft-shared` | `skills/swarm-engineering/shared.md` | :2 | :3 — "The shared craft every lane works by — the three checks that hold in every language, the pieces that shape the code, and the same piece in another stack." | :4 — "Read in any lane before a non-trivial edit: the core the role files apply." |
| `swarm-craft-developer` | `skills/swarm-engineering/developer.md` | :2 | :3 — "The developer's craft — name the target before the edit, shape the change, make the code say what it means, prove it as you go." | :4 — "Read in a Developer lane before it changes code." |
| `swarm-craft-tester` | `skills/swarm-engineering/tester.md` | :2 | :3 — "The tester's craft — choose the oracle, make the check discriminate, cover the boundary rather than the middle, prove the check can fail, report honestly." | :4 — "Read in a Tester lane before it writes or judges a check." |
| `swarm-craft-reviewer` | `skills/swarm-engineering/reviewer.md` | :2 | :3 — "The reviewer's craft — read the change as a claim, re-derive the evidence yourself, hunt the check that cannot fail, name what you did not check." | :4 — "Read in a Reviewer lane before it reviews a change." |
| `swarm-craft-python` | `skills/swarm-engineering/languages/python.md` | :2 | :3 — "The Python pieces — the idioms, the version floors and the traps, one section per topic." | :4 — "Read in any lane that changes Python code, before it changes it." |
| `swarm-craft-java` | `skills/swarm-engineering/languages/java.md` | :2 | :3 — "The Java pieces — the idioms, the version floors and the traps, one section per topic." | :4 — "Read in any lane that changes Java code, before it changes it." |
| `swarm-craft-go` | `skills/swarm-engineering/languages/go.md` | :2 | :3 — "The Go pieces — the idioms, the version floors and the traps, one section per topic." | :4 — "Read in any lane that changes Go code, before it changes it." |
| `swarm-craft-typescript` | `skills/swarm-engineering/languages/typescript.md` | :2 | :3 — "The TypeScript pieces — the idioms, the version floors and the traps, one section per topic." | :4 — "Read in any lane that changes TypeScript code, before it changes it." |
| `swarm-craft-rust` | `skills/swarm-engineering/languages/rust.md` | :2 | :3 — "The Rust pieces — the idioms, the version floors and the traps, one section per topic." | :4 — "Read in any lane that changes Rust code, before it changes it." |

All nine craft descriptions share the shape *"The \<X\> pieces — the idioms, the version floors and the traps, one section per topic."* (language files) / *"The \<role\>'s craft — \<four clauses\>."* (role files) — the catalog line is what a lane sees before it loads anything.

**Not skills, but shipped:** three *pass-through primitives* (`runtime-note.md:31`, `:275-276`, `:280`) — `swarm_task`, `swarm_child`, `swarm_worktree`, each labelled in the note "**this bundle's own tool, not a host surface**". Plus one command of the bundle's own: `/swarm` "prints the live capability block on demand, without spending a model turn" (`runtime-note.md:93-95`).

### Section index of each craft file (so a brief can point at a number)

**`shared.md`** (302 lines) — 5 top-level sections:
`## 1. How to use this file` (:8) · `## 2. The three checks that hold in every language` (:39) → `### 2.1 Make the check falsifiable` (:44) · `### 2.2 Re-derive every number a second way` (:61) · `### 2.3 Validate where the artifact runs` (:75) · `## 3. The pieces that hold in every language` (:92) → `### 3.1 Boundaries and modules` (:98) · `### 3.2 Types and contracts` (:111) · `### 3.3 Errors, exit codes and streams` (:126) · `### 3.4 Dependencies and the standard library` (:140) · `### 3.5 State, data and its shape` (:151) · `### 3.6 Time, concurrency and ordering` (:163) · `### 3.7 Input, output and the outside world` (:174) · `### 3.8 Performance, and how you know` (:186) · `### 3.9 Tests and test design` (:196) · `### 3.10 Security and secrets` (:211) · `### 3.11 Diagnostics and logging` (:223) · `### 3.12 Naming, comments and documentation` (:234) · `## 4. The same piece in another stack` (:243) · `## 5. What this directory does not cover` (:291)

**`developer.md`** — 6 sections: `## 1. How to use this file` (:8) · `## 2. Name the target before the edit` (:31) · `## 3. Shape the change` (:51) · `## 4. Make the code say what it means` (:91) · `## 5. Prove it as you go` (:109) · `## 6. The language pieces` (:129)

**`tester.md`** — 6 sections: `## 1. How to use this file` (:8) · `## 2. Choose the oracle` (:34) · `## 3. Make the check discriminate` (:60) · `## 4. Cover the boundary, not the middle` (:81) · `## 5. Prove the check can fail` (:99) · `## 6. Report honestly` (:119)

**`reviewer.md`** — 7 sections: `## 1. How to use this file` (:8) · `## 2. Read the change as a claim` (:23) · `## 3. Re-derive the evidence yourself` (:38) · `## 4. The review smells` (:52) · `## 5. Hunt the check that cannot fail` (:73) · `## 6. Name what you did not check` (:94) · `## 7. The severity vocabulary` (:107)

**`languages/python.md`** — §0–§19: `## 0. How to use this file` (:8) · `## 1. The surface: layout, packaging, the version floor` (:20) · `## 2. Typing` (:32) · `## 3. Data modelling` (:44) · `## 4. Collections and the standard library` (:54) · `## 5. Iteration and laziness` (:66) · `## 6. Errors` (:76) · `## 7. Resources` (:89) · `## 8. Files and paths` (:98) · `## 9. The shell and the outside world` (:108) · `## 10. Time and clocks` (:117) · `## 11. Concurrency` (:123) · `## 12. Testing` (:134) · `## 13. The command line` (:147) · `## 14. Performance` (:155) · `## 15. Style, naming and docstrings` (:163) · `## 16. Dependencies and environments` (:174) · `## 17. Logging and diagnostics` (:181) · `## 18. Security` (:190) · `## 19. The common traps` (:203)

**`languages/java.md`** — §0–§19: `## 0.` (:9) · `## 1. The surface…` (:21) · `## 2. Typing` (:31) · `## 3. Data modelling` (:41) · `## 4. Collections and the standard library` (:51) · `## 5. Iteration and laziness` (:61) · `## 6. Errors` (:72) · `## 7. Resources` (:82) · `## 8. Files and paths` (:92) · `## 9. The shell and the outside world` (:103) · `## 10. Time and clocks` (:114) · `## 11. Concurrency` (:125) · `## 12. Testing` (:136) · `## 13. The command line` (:147) · `## 14. Performance` (:157) · `## 15. Style, naming and documentation comments` (:167) · `## 16. Dependencies and environments` (:177) · `## 17. Logging and diagnostics` (:188) · `## 18. Security` (:198) · `## 19. The common traps` (:209)

**`languages/go.md`** — §0–§19: `## 0.` (:9) · `## 1. The surface…` (:21) · `## 2. Typing` (:33) · `## 3. Data modelling` (:43) · `## 4. Collections and the standard library` (:52) · `## 5. Iteration and laziness and the loop variable` (:61) · `## 6. Errors` (:71) · `## 7. Resources` (:82) · `## 8. Files and paths` (:91) · `## 9. The shell and the outside world` (:101) · `## 10. Time and clocks` (:111) · `## 11. Concurrency` (:121) · `## 12. Testing` (:133) · `## 13. The command line` (:145) · `## 14. Performance` (:154) · `## 15. Style, naming and docstrings` (:164) · `## 16. Dependencies and environments` (:174) · `## 17. Logging and diagnostics` (:183) · `## 18. Security` (:193) · `## 19. The common traps` (:204)

**`languages/typescript.md`** — §0–§19: `## 0.` (:9) · `## 1. The surface…` (:25) · `## 2. Typing and the compiler options` (:34) · `## 3. Data modelling` (:45) · `## 4. Collections and the standard library` (:54) · `## 5. Iteration and laziness` (:63) · `## 6. Errors` (:72) · `## 7. Resources` (:82) · `## 8. Files and paths` (:90) · `## 9. The shell and the outside world` (:98) · `## 10. Time and clocks` (:106) · `## 11. Concurrency` (:114) · `## 12. Testing` (:124) · `## 13. The command line` (:134) · `## 14. Performance` (:143) · `## 15. Style, naming and docstrings` (:151) · `## 16. Dependencies and environments` (:160) · `## 17. Logging and diagnostics` (:169) · `## 18. Security` (:178) · `## 19. The common traps` (:187)

**`languages/rust.md`** — §0–§19: `## 0.` (:9) · `## 1. The surface…` (:21) · `## 2. Typing` (:31) · `## 3. Data modelling` (:42) · `## 4. Collections and the standard library` (:52) · `## 5. Iteration and laziness` (:62) · `## 6. Errors and the Result type` (:73) · `## 7. Resources` (:84) · `## 8. Files and paths` (:94) · `## 9. The shell and the outside world` (:105) · `## 10. Time and clocks` (:116) · `## 11. Concurrency` (:126) · `## 12. Testing` (:139) · `## 13. The command line` (:150) · `## 14. Performance` (:160) · `## 15. Style, naming and docstrings` (:171) · `## 16. Dependencies and environments` (:182) · `## 17. Logging and diagnostics` (:193) · `## 18. Security` (:204) · `## 19. The common traps` (:214)

### Confirm or refute: does every craft file open with a "how to use this file" section?

**CONFIRMED, for all nine.** The section is §1 in the core and the three role files, and §0 in each language file:

- `## 1. How to use this file` — `shared.md:8`, `developer.md:8`, `tester.md:8`, `reviewer.md:8`
- `## 0. How to use this file` — `languages/python.md:8`, `languages/java.md:9`, `languages/go.md:9`, `languages/typescript.md:9`, `languages/rust.md:9`

Corroborating: `shared.md:25-33` names the same five language files and says "each one carries its own nineteen numbered sections" — which matches §1–§19 in each language file, with §0 as the how-to that is numbered 0. The 19 count is therefore a second, independent derivation of the language files' shape (headings §1–§19 = 19 numbered sections, plus §0).

---

## 4. The host note's scoping mechanism

`runtime-note.md` is the only file the plugin composes at runtime; it carries three kinds of marker.

### (a) `<!-- swarm:note … -->` — the scope blocks

The file's own header states the rule: "The plugin prepends the parts of this file that match the audience it is assembling a prompt for, and it never rewrites the shipped text at composition time." (`runtime-note.md:4-6`). A `swarm:note` marker names the **audiences** a block is written for; the plugin keeps a block for the audience it is assembling.

Decisive lines, quoted:

| Line | Marker | Audience(s) |
| --- | --- | --- |
| `runtime-note.md:10` | `<!-- swarm:note coordinator worker skill -->` | coordinator + worker + skill |
| `runtime-note.md:27` | `<!-- swarm:note coordinator worker skill -->` | coordinator + worker + skill |
| `runtime-note.md:58` | `<!-- swarm:note coordinator worker -->` | coordinator + worker |
| `runtime-note.md:97` | `<!-- swarm:note coordinator skill -->` | coordinator + skill |
| `runtime-note.md:127` | `<!-- swarm:note coordinator worker skill -->` | coordinator + worker + skill |
| `runtime-note.md:155` | `<!-- swarm:note coordinator worker skill -->` | coordinator + worker + skill |
| `runtime-note.md:178` | `<!-- swarm:note coordinator worker skill -->` | coordinator + worker + skill |
| `runtime-note.md:200` | `<!-- swarm:note coordinator worker skill -->` | coordinator + worker + skill |
| `runtime-note.md:247` | `<!-- swarm:note coordinator worker -->` | coordinator + worker |
| `runtime-note.md:257` | `<!-- swarm:note coordinator -->` | coordinator only |
| `runtime-note.md:289` | `<!-- swarm:note worker -->` | worker only |
| `runtime-note.md:303` | `<!-- swarm:note skill -->` | skill only |
| `runtime-note.md:310` | `<!-- swarm:note worker skill -->` | worker + skill |

13 scope markers, 4 distinct audience sets (`coordinator`, `worker`, `skill`, and combinations). A block is delimited by the marker line before its heading and the next marker line; the marker names the audiences the block belongs to.

### (b) `<!-- swarm:requires <tool> -->` — the gating markers

17 of them, each appended to the end of a bullet, naming the tool the bullet depends on. Quoted examples:

- `runtime-note.md:269` — "- `spawn_teammate` — a durable native teammate: it keeps its context, can be messaged, stopped and handed the next task. `<!-- swarm:requires spawn_teammate -->`"
- `runtime-note.md:271` — "- `team_task_create`, `team_task_get`, `team_task_list`, `team_task_update` — the shared board, and the place a requirement lives. `<!-- swarm:requires team_task_create -->`"
- `runtime-note.md:274` — "- `wait_agent`, `list_agents`, `send_message`, `interrupt_agent` — the native team. … `<!-- swarm:requires wait_agent -->`"
- `runtime-note.md:275` — "- `swarm_task` — **this bundle's own tool, not a host surface** — the shared board in one call: read it, claim it, move it. `<!-- swarm:requires swarm_task -->`"
- `runtime-note.md:295` — "- The `swarm-engineering` skill is registered for you. … `<!-- swarm:requires skill -->`"

Full list of the 17, by line: 269 `spawn_teammate` · 270 `list_subagent_models` · 271 `team_task_create` · 272 `todo_write` · 273 `create_goal` · 274 `wait_agent` · 275 `swarm_task` · 276 `swarm_child` · 277 `job_output` · 278 `job_kill` · 279 `job_list` · 280 `swarm_worktree` · 281 `ask_user_question` · 295 `skill` · 298 `swarm_task` · 299 `swarm_worktree` · 300 `swarm_child`.

**What the marker means, from the file's own prose** (the drop predicate itself lives in the composer, `index.js`, which this lane was told not to read — see *Not covered*): the note's own framing of it is that a surface "is registered now" or "is absent", and "a surface that is absent must not be planned around" (`runtime-note.md:250-253`); the bullet at `:270` spells out the same rule for a tool that "the host ships … but a session registers it only when its tool bundle carries it". A `requires` marker therefore names the tool whose registration the bullet's claim depends on.

### (c) `<!-- swarm:capabilities -->` — where the live capability block is substituted

`runtime-note.md:255` sits alone on its line, between the `## Live capabilities of this session` heading (:248) and the `<!-- swarm:note coordinator -->` marker (:257). The text above it states what goes there:

> "The block below is generated from this session's live tool registry while the prompt is assembled. It names the surfaces this agent can actually call: a surface that is listed is registered now, and a surface that is absent must not be planned around." (`runtime-note.md:250-253`)

So the empty marker at `:255` is the **substitution point for the live capability block**, generated per session at composition time. The block is also reachable on demand without spending a model turn: "`/swarm` prints the live capability block on demand, without spending a model turn." (`runtime-note.md:93-95`).

### (d) One more substitution worth recording: `{{swarm:…}}` pointers

The note names the craft files by **template token**, not by path: "- the core every lane uses: `{{swarm:shared}}`" … "- the Rust pieces: `{{swarm:rust}}`" (`runtime-note.md:206-214`), and again in the Coordinator and worker blocks (`:283`, `:297`). These resolve at composition time to the installed bundle's absolute paths — observed in this session's own composed prompt, where `{{swarm:shared}}` appears as `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow\skills\swarm-engineering\shared.md`. The bundle's own text therefore never hard-codes an install path.

---

## 5. Not covered

Items this lane did **not** verify, with the reason. Each is a gap in the report, not a claim that the thing is absent.

1. **`index.js` / `client.js` — not read** (explicitly out of scope for this lane). The composer was therefore not inspected: the exact algorithm that expands `<!-- swarm:note -->` scope blocks, the exact drop predicate for a `<!-- swarm:requires … -->` bullet, and the code that fills `<!-- swarm:capabilities -->` are described here **from the note's own prose and the two files' documented behaviour**, not from code. The bundle's own account of the composition is at `docs/host-adaptation.md:39-43`.
2. **`docs/validation/**` — not read** (out of scope).
3. **The canonical repository `D:\project\lazible-jcode\config` — not read.** The canonical's identity is taken from `docs/host-adaptation.json:3-5` and `docs/host-adaptation.md:9`. The claim "the bundle is a carrier, not an author" was not tested by diffing against the canonical.
4. **`tools/check-policy-sync.ps1` and `tools/check-policy.mjs` — not read, and not run.** Every statement about the guard's behaviour in §2 is taken from its own description in `docs/host-adaptation.md:80-160`. The guard was not executed, so the "24 passages agree with the canonical" claim is **unverified here** — the report establishes what the record *says*, not that it currently passes.
5. **"The documented port transform" for the nine craft files — where it is documented was not found** in the files read. `docs/host-adaptation.md:34-36` and `:160` refer to it, but the document itself is outside the target list. **Not found.**
6. **The installed copy** under `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` — not read (the assignment says work only inside the repo directory). The resolved `{{swarm:…}}` paths cited in §4(d) were observed in this session's own composed prompt, not by reading that tree.
7. **`README.md` — not read** (not in the target list). Its headings were seen incidentally in a repo-wide heading grep and are not relied on anywhere above. The brief's instruction to say "not found" rather than infer from the README was therefore never exercised.
8. **Whether the host honours the `whenToUse:` frontmatter key** — not verified from code. What *is* verified: all ten skills are registered with their `name:` values, and the ten names in the note's list (`runtime-note.md:219-227`, plus `swarm-engineering`) match the ten `name:` values in the files.
9. **`swarm-prompt.md`'s section structure** is reported as *zero ATX headings*, derived twice: a repo-wide heading grep (`^#{1,3} `) produced no `swarm-prompt.md` entry, and a targeted grep for `^#{1,6} ` on the file returned "No matches found". Its structure is therefore described by line ranges, not by headings.
10. **The `<!-- swarm:requires -->` semantics are inferred from the marker name and the surrounding prose**, not from the composer (see item 1). The marker names the tool a bullet's claim depends on; whether an absent tool removes the bullet or only its tool name is **not verified from code**.

---

*Report written by the Explorer lane for the plugin orientation work item. Read-only analysis: no file in the repository was modified except this report.*
