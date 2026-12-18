# Correct workflow: implementation and verification

Date: 2026-12-18  
Owner: `dsh-swarm-workflow`  
Requirement record: `.agents/requirements/correct-workflow.md`

## Delivered

- Added the plugin-owned `swarm-correct` skill and registered it with the other
  on-demand workflow skills. It adapts the maintenance workflow without a
  runtime dependency on `pstack`.
- Its order is architecture/structure, types or schema, lint or structural
  check, behavior test, then instructions for judgment; a skill is the last,
  optional option for conditional multi-step judgment that cannot be enforced.
  Repository changes, not a new skill, are the normal deliverable.
- The method requires evidence of repeated mistakes, a corrective automated
  diagnostic, replay of a real occurrence before the fix and a pass after it,
  an explicit local/CI distinction, expiring human-approved exceptions, and one
  rule-to-enforcement table in the instruction file contributors load.
- Extended the installed-host lifecycle fixture with a third cold process. It
  turns repeated bare numeric task IDs into a lint rule, leaves the existing
  judgment row unautomated, adds no skill, and retains its proof.

## Decisions and evidence

- **A check before another instruction.** Two review corrections and a current
  recurrence of the same bare-ID mistake establish the class; the existing
  written TASK-ID rule had no enforcement. The reconciliation is a lint rule
  plus a data fix and rule-table update, not another skill or prose rule.
- **The fixture preserves both sides of the rule.** `TASKS.md:4` remains bad
  until the check has run, and its stderr names both the location and
  `TASK-68`. The corrected task line then passes the same command. The
  judgment-only release-note row stays labelled as judgment, with no invented
  automated oracle.
- **Runtime evidence is separate from generated source.** The checked-in
  final project files are compared with the retained corrected snapshot. The
  generated project skill from the authoring stage remains the only project
  skill; `swarm-correct` creates none.

## Verification

| Requirement | Evidence | Result |
| --- | --- | --- |
| R1 | Shipped `swarm-correct.md` and registration; installed-host catalog/load events in the retained proof | Passed |
| R2 | Static ladder/trigger checks; fixture records `docs/reviews.md:3–4`, the violated written rule, and `TASKS.md:4` | Passed |
| R3 | Installed-host `node scripts/check-task-ids.mjs`: exit 1 with replacement on the recorded mistake, then exit 0 after the fix; CI explicitly unverified | Passed locally; CI unverified |
| R4 | Corrected `AGENTS.md` maps the automated row to `npm run lint:tasks` and keeps the judgment row; skill report instructions require the gap | Passed |
| R5 | `test/workflow-skills.test.mjs`: correct stage on installed DSH, persisted-file comparison, no new project skill, existing skill unchanged | Passed (17 checks in this suite) |
| R6 | `npm test`: **31 suites, 1902 checks, ALL SUITES PASSED**; retained `run.json`, `events.jsonl`, `sessions/correct.stdout.jsonl`, `corrected/`; `git diff --check` passed | Passed in this repository |

The current round adds nine checks over the preceding verified baseline of 31
suites and 1893 checks: five in the workflow lifecycle suite and four in prompt
rendering. Retained proof was regenerated after the final workflow edit;
`run.json` records execution at 2026-12-18T12:53:44.851Z.

## Limits and unresolved items

- The model adapter is deterministic and selects the fixture actions. Real
  installed-host discovery, skill loading, file edits, command outcomes, and
  evidence persistence are exercised; an arbitrary live model's enforcement
  judgment is not measured.
- The executable journey covers one lint-level class. Architecture and type
  constraints are required by the instructions, not exercised by this fixture.
  No CI workflow was run; the result says so.
- The full suite's pre-existing `swarm_review` schema warning is unchanged and
  was not part of this work.

## Files for review

Added: `skills/workflow/swarm-correct.md`, `test/fixtures/correct-template/`,
`.agents/requirements/correct-workflow.md`, and this report.  
Extended: `index.js`, `README.md`, `test/render-prompt.test.mjs`,
`test/fixtures/workflow-skills-llm.mjs`, `test/workflow-skills.test.mjs`, and
the retained `.agents/verification/workflow-skills/` proof. Earlier uncommitted
authoring/verification work in the same working tree remains included.
