# Isolated evaluation runner: implementation and verification

Date: 2026-12-18  
Owner: `dsh-swarm-workflow`  
Project under test: `D:\project\swarm-lab`

## Delivered

- Added `node tools/eval/runner.mjs validate|run <spec>`: dependency-free JSON validation, explicit model allowlist, fixed prompt/rubric hashes, independent workspace and home copies, bounded process and evidence capture, normalized traces, evidence docs, opaque-label judging, and retained artifacts.
- Added the self-contained `swarm-eval` workflow skill. It explains experiment design, the runner contract, blinded evidence judging, how to read disagreement, repeatability limits, and the manual fallback. It never declares efficacy or promotes a skill.
- Registered the workflow and integrated the host test into `npm test`; updated README, prompt registry checks, and the module health baseline.

## Decisions and evidence

- **Mechanics before efficacy.** A single model judgment cannot establish that guidance works. The runner therefore always emits observations and a claim boundary, not a pass/fail efficacy verdict. Randomized labels alone are not a randomized controlled trial.
- **The host is the trace authority.** Candidate execution uses the installed DSH CLI in its workspace-write permission mode. Raw session events are parsed into calls/results, and evidence handed to the judge comes from returned tool output and changed files. The fixture's unguided arm creates the required file, mentions a public API, but does not execute the requested check; its recorded final claim does not become execution evidence.
- **Authorization is explicit and least-privileged.** Model entries name provider, model, family, and auth environment variables. Only those values reach the child environment. Missing auth or a judge from the candidate's family fails validation; the fixture supplies dummy credentials and a separate local judge, so this is a mechanism test, not an evaluation of those model names' real quality.
- **A blocking runner bug was found by the real-host test.** Synchronous child waiting blocked the event loop hosting the scripted provider server, so the host request timed out. The runner now spawns asynchronously, closes descriptors on settlement, and has timeout pressure plus forced termination. The real host then completed candidate and judge runs.
- **Isolation has a stated security limit.** Fresh directory copies and profile homes prevent cross-run state and protect the source by construction for cooperative evaluation code. They are not a VM, a network firewall, or a boundary against malicious same-user code.

## Verification

| Requirement | Evidence | Result |
| --- | --- | --- |
| R1 | `skills/workflow/swarm-eval.md` and generated `report.json.claimBoundary`; report has no efficacy gate | Passed |
| R2 | Evaluator checks fixed prompt hash and workspace/home copies; source lab stays unchanged and scratch cleanup checked | Passed |
| R3 | Retained candidate raw events and `trace.json`; guided reports an executed `pwsh` check, control earns zero for the missing execution | Passed |
| R4 | Validation tests reject absent auth and same-family judge; host receives explicit model config with dummy test keys | Passed |
| R5 | Judge prompt has opaque labels and no arm/model identity; private mapping remains separate; scripted judge cites recorded artifacts | Passed |
| R6 | `swarm-eval` appears in the registered workflow set; evaluator CLI and README checks pass | Passed |
| R7 | Focused host test: **51 checks passed**. Full `npm test`: **32 suites, 1954 checks, ALL SUITES PASSED**. Retained proof refreshed | Passed for runner mechanics |

The final retained proof was regenerated with `DSH_SWARM_KEEP_EVAL_PROOF=1`; `report.json.executedAt` is `2026-12-18T13:30:16.970Z`. The guided arm scores are 4/4/4/4 and the control arm 4/2/0/4 for one scripted judgment. These numbers are a positive control for parsing, blinding, and evidence handling only, not an efficacy measurement.

## Limits and unresolved items

- No live-model skill evaluation was run. No real authorized candidate/judge route or representative repeated task set was supplied for such an experiment, and the scripted model fixture must not be reported as one.
- The runner does not create credentials, select a model on the user's behalf, publish/promote a skill, or provide hostile-code VM isolation.
- Network access is not sandboxed by this runner. Any evaluation of untrusted candidate code needs stronger operating-system isolation than the directory-copy mode.

## Files for review

Added: `tools/eval/runner.mjs`, `test/eval-runner.test.mjs`, `test/fixtures/eval-scripted-model.mjs`, `skills/workflow/swarm-eval.md`, `.agents/requirements/eval-runner.md`, this report, and `.agents/verification/eval-runner/`.
Changed: `index.js`, `README.md`, `test/render-prompt.test.mjs`, `test/run.mjs`, and `test/fixtures/health-baseline.json`.
