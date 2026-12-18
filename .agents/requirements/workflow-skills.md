# Self-contained workflow skills

Source: the user's request on 2026-12-18 to give the Swarm plugin its own skill-authoring and verification workflows, after evaluating ideas from `pstack`. The plugin remains the owner of its prompts and skills; no `pstack` runtime dependency or content copying is required.

## Requirements

- **R1 — Ownership and independence.** The two workflows are registered by this plugin from its own files. Each can be used without the old `swarm-engineering` skill or another plugin supplying instructions.
- **R2 — Authoring is actionable.** `swarm-author-skill` explains the choice of project versus plugin location, discovery and loading, and a cold-process validation path. Its guidance must not imply that writing a directory grants or installs anything.
- **R3 — Verification is executable.** `swarm-create-verification-skill` produces guidance for a project-local `verify-<app>` skill: launch the real app, drive a user path, retain evidence, clean up, and check the result. It must describe the real DSH interpreter and permission limits; passing outside the sandbox does not prove an in-sandbox run. On Windows, a child process that needs piped capture may fail with EPERM inside the sandbox; bounded inherited-file-descriptor capture is a usable alternative.
- **R4 — Prove the lifecycle on the installed host.** A test uses the installed DSH runtime, discovers the two plugin skills, loads them through the skill tool, writes project files through the write tool, discovers the generated skill in a fresh process, and actually runs its doctor and real CLI journey. It reads persistent evidence from disk. The deterministic fixture supplies model responses; this verifies the workflow and host path, not open-ended model skill quality.
- **R5 — Integrate without regressions.** The plugin's registration, command guidance, README, and test runner agree. The complete suite passes. The retained proof stays under `.agents/verification/workflow-skills/`.

## Verification target set

| Criterion | Observable check |
| --- | --- |
| R1 | `test/workflow-skills.test.mjs` loads both skills from the plugin-owned catalog with the old mega-skill absent; the shipped skill files contain no required external-local path. |
| R2 | The loaded author skill names both owners, discovery, and cold validation; the author run writes its five project files and the generated body reads back from disk. |
| R3 | The loaded verification skill names the sandbox constraints and evidence contract; a fresh host process discovers the generated skill and runs its real doctor and CLI journey. |
| R4 | Retained `run.json` records passed checks and surviving evidence from the installed host invocation; the integrated suite runs this test. |
| R5 | `npm test` exits successfully with the new suite included; diff/status review confirms only intended changes. |

## Explicit limits

- The lifecycle test is a reproducible host-path test with fixture-driven tool choices. It does not measure how reliably a live model authors an arbitrary skill.
- No project skill is published by the test; the generated skill exists only in its temporary project. No marketplace or user-profile installation is implemented or claimed.
