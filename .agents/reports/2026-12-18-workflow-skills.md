# Workflow skills: implementation and verification

Date: 2026-12-18  
Baseline: `d6664f0` (clean before this round)  
Owner: `dsh-swarm-workflow`

## Delivered

- Added plugin-owned, on-demand `swarm-author-skill` and `swarm-create-verification-skill` guidance for authoring a reusable skill and building a project-local real-app verification skill. They do not require `pstack` or the removed mega-skill at runtime.
- Registration, `/swarm` guidance, README, and the project-record directory documentation now describe the workflow skills alongside the role and craft skills. The lifecycle integration test is part of the normal test runner.
- The retained proof under `.agents/verification/workflow-skills/` records the installed-host run, generated skill files, and real doctor/drive results.

## Decisions and evidence

- **Independent skills, not another monolith.** Authoring and verification have separate trigger descriptions and procedures. Craft guidance stays on demand; the role skills and shared policy were not absorbed into these two workflows.
- **Installed host is the test environment.** The test uses the actual DSH runtime in a temporary project, its skill registry and skill tool, the file-writing tool, a fresh process for catalog discovery, and execution of the generated verification skill's real CLI.
- **Sandbox behavior is part of the method.** A piped child-process attempt failed with EPERM under DSH sandbox. The generated helper now uses bounded inherited file descriptors for stdout/stderr capture, and the skill explains both the failure and the fix. The same journey then exited successfully and its captured evidence survived after cleanup.
- **Bound the claim.** The fixture provides deterministic model responses and generated file templates. The test proves discovery, loading, tool writes, cold verification, evidence, cleanup, and host runtime compatibility. It does not prove live-model skill-writing accuracy or publish a skill to the user profile.

## Verification

| Requirement | Evidence | Result |
| --- | --- | --- |
| R1 | Shipped skill files and registration; workflow lifecycle test's author catalog | Passed |
| R2 | Author loads both skills through the skill tool; five files exist; generated skill body read back from disk | Passed |
| R3 | Verification catalog discovers generated `verify-ledger` in a new process; doctor passes; real CLI add/list exits 0; persisted item and evidence read back | Passed |
| R4 | Installed-host lifecycle test executed through the normal suite; retained run/evidence files | Passed (12 checks in the workflow suite) |
| R5 | `npm test`: **31 suites, 1893 checks, ALL SUITES PASSED**; diff/status review | Passed in the project runner; claim scoped as above |

Before this round the suite had 30 suites and 1878 checks. The new suite adds 12 checks and an updated prompt-render expectation adds 3. No existing suite failed.

## Limits and unresolved items

- No live-model evaluation of authoring quality was performed; the deterministic fixture is not such an evaluation.
- No plugin packaging or publishing workflow was added; project-local skill discovery is what the lifecycle test verifies.
- A pre-existing warning appears when a helper is run directly: the installed host rejects the `swarm_review` schema field `counts.additionalProperties`. The full test suite passed, and this round did not change that tool schema. It is reported here as an observed compatibility warning, not claimed as fixed.

## Files for review

Changed: `index.js`, `README.md`, `.agents/README.md`, `test/run.mjs`, `test/render-prompt.test.mjs`.  
Added: `skills/workflow/`, `test/workflow-skills.test.mjs`, `test/fixtures/workflow-skills-llm.mjs`, `test/fixtures/workflow-target/`, `test/fixtures/verify-ledger-template/`, and retained `.agents/verification/`.
