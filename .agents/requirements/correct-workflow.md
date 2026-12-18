# Correct workflow for recurring repository mistakes

Source: the user's request on 2026-12-18 to adapt `correct` after authoring and
verification. The user defines it as repository maintenance that does not
necessarily produce a skill: only judgment rules that architecture, types,
lint, or tests cannot constrain should lead to considering a skill update.
The plugin owns the adapted workflow; it must not depend on `pstack`.

## Requirements

- **R1 — One self-contained workflow, not a skill generator.** `swarm-correct`
  is registered and loaded from this plugin's own catalog. Its outcome is a
  repository constraint; creating or updating a skill is optional and only for
  conditional judgment guidance that cannot be enforced.
- **R2 — Evidence and the enforcement ladder.** The workflow groups repeated
  mistakes, requires two real occurrences (or a direct operator requirement),
  treats a violated written rule without enforcement as a repeat, and chooses
  the first workable level: architecture, types or schema, lint or structural
  check, behavior test, then instructions or—only for conditional judgment—a
  skill. It must say why stronger unavailable levels do not apply.
- **R3 — Proof and exceptions.** Each new automated check is shown failing on
  a real past mistake for the intended reason, then passing after the fix with
  the same command. The skill distinguishes local execution from CI and
  reports an unrun CI link as unverified. Waivers record a reason, expiry, and
  human approval; expiry must fail, and an existing-violation baseline cannot
  grow.
- **R4 — One rule table and an honest report.** Rules pair with enforcement in
  the agent instruction file contributors actually load; unsupported judgment
  rows are labelled. Rows are updated or removed rather than duplicated. The
  report states evidence, chosen level and rejected higher levels, before/after
  proof, CI/exception status, and that no skill was needed when applicable.
- **R5 — Exercise the workflow on the installed host.** A scripted cold reader
  discovers and loads the skill through installed DSH, reads a historical
  review record and an unenforced written rule, adds a lint check through the
  file tools, observes exit 1 on the recorded bad input with a diagnostic that
  names the replacement, fixes it and observes exit 0 with the same command,
  updates the loaded rule table/package script, and creates no project skill.
  The fixture mounts the user-provided `AGENTS.md`; this is a deterministic
  workflow test, not a measurement of model judgment.
- **R6 — Integrate without regressions.** Registration, README, static
  priority/evidence checks, and the full suite agree; retained proof lives
  under `.agents/verification/`.

## Verification target set

| Criterion | Observable check |
| --- | --- |
| R1 | The real installed-host catalog and `skill` load include `swarm-correct`; the loaded body names no `pstack`, old route, or sibling author skill as a dependency. |
| R2 | Shipped-content checks read the ladder in order and require two occurrences; the curated fixture includes the prior unenforced rule and two review corrections plus a current recurrence. |
| R3 | The installed host runs the new check on the recorded input: exit 1, file/line and `TASK-68` replacement in stderr; after the fix, exit 0. The final report leaves CI unverified. |
| R4 | Final `AGENTS.md` maps the rule to `npm run lint:tasks` and keeps the judgment row labelled; the report includes evidence, level, proof, gap, and no-skill outcome. |
| R5 | `test/workflow-skills.test.mjs` runs the `correct` stage on installed DSH, compares persisted files with the fixed fixture, and checks no project skill was created or existing skill changed. |
| R6 | Retained `run.json`, `events.jsonl`, session output, and corrected files exist; the complete `npm test` passes and diff checks are clean. |

## Limits

- The adapter is deterministic and supplies the tool choices. It proves the
  skill can be loaded and its repository changes work through real DSH tools;
  it does not measure an arbitrary live model's choice of enforcement level.
- The fixture exercises one lint-level class and a judgment row that receives
  no new skill. Architecture and type-level changes remain instruction
  requirements, not claims about every repository.
- No CI workflow was run. The fixture reports that gap explicitly.
