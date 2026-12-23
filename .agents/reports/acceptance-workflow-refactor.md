# Acceptance workflow refactor — 2026-12-23

## Evidence and scope

Pilot 001, Coordinator session `session-c69b632d-287b-49eb-ba1a-71c748f5ce4f`: steps 45–46 opened and dispatched `ledger-done-review` without a policy; step 56 used the wrong policy filename. Reviewer session `session-03cd7268-9ed3-4001-97fb-8eb1437d01cc` rejected missing policy; Tester session `session-150ad630-8065-47f6-9043-bf6786b6aaa5` twice supplied incompatible `state`/`findings` arguments. The Coordinator cherry-picked without accepted queue evidence. The isolated replay at `D:/experiments/swarm-pilot-001/root-cause-replay.mjs` confirmed each rejection and the valid acceptance path before the changes.

The new preferred protocol is `swarm_review_open` → bound dispatch → `swarm_review_record` / `swarm_review_attest` → `swarm_review_accept` → `swarm_review_integrate`. The Host checks the policy before spawning and binds its digest, criterion descriptions and roles. A bound Tester sees only the attestation command, not the legacy mixed schema. New item opening establishes the policy before publishing the item and rolls back on ordinary recording failure. Integration requires the current accepted SHA, a clean tracked tree and fast-forward ancestry, and writes a self-contained policy and evidence receipt in `.agents/integrations/`. Legacy queue operations remain compatible; this protocol is not a filesystem or Git permission boundary.

## Measured maintenance changes

`test/fixtures/health-baseline.json` records the previous spans and measured new spans because the module gate initially failed on the functional additions. No gate was removed or relaxed for unrelated modules.

| Module | Previous → new lines | Previous → new longest function span |
| --- | --- | --- |
| index.js | 3178 → 3222 | 1194 → 1189 |
| role-policy.js | 230 → 242 | 50 → 60 |
| specialist-dispatch.js | 200 → 258 | 66 → 68 |
| tools/review/acceptance.mjs | 71 → 75 | 29 → 30 |
| tools/review/index.mjs | 59 → 60 | none |
| tools/review/store.mjs | 430 → 459 | 63 → 64 |

The measured normalized prompt corpus decreased from 163284 to 163265 bytes (shipped prompt files 28376 → 28357); the Coordinator prompt grew from 6237 to 6290 bytes to name the commands. The prompt-budget fixture records exact counts; duplication limits are unchanged. Existing persona and skill text assertions and the generated pinned-literal corpus follow the revised contract.

## Verification and limitations

The installed Host specialization fixture exercised the historical missing-policy dispatch, narrow role commands, failed Tester evidence, denied acceptance and denied integration. The review queue suite exercised valid opening, invalid policy rollback, duplicate open rejection, digest mismatch, unknown criterion rejection, independently passing role evidence, fast-forward and receipt contents in a disposable Git repository. Ten affected suites passed 644 checks. The full run timed out after the first 32 suites; the remaining eight were run separately. The module-span and prompt-budget failures were corrected and rerun successfully. The known style-check failure remains because the Go compiler is unavailable. The real-model evaluator arm was skipped (not configured). No fresh autonomous model pilot or CI execution was performed. All edits remain uncommitted on baseline `dfbabbc097302852d902f0f7182ecf2d3be76a3d`.

The one-step open is fail-closed for dispatch, not a crash-atomic two-file transaction. Unrestricted shell users can still directly change Git and delete audit files; the official integration tool is the source of a structured accepted-integration receipt, not an ACL. No new skill candidate was offered; the existing reviewer and tester guidance was aligned with the tools.

## Follow-up: single public write path and local installation

The second round removes the legacy model-facing write operations: `swarm_review` exposes only `scan`, `list`, `show`, and rejects legacy writes at execution time. The five scoped commands share the extracted `tools/review/commands.mjs` engine, with one registration helper and a common policy-digest check. The internal engine remains callable by domain tests but is not a registered tool. Bound specialists retain independent evidence, and unbound specialists report without a queue write. The role prompts, guards, README and client empty state no longer prescribe the old actions. Historical persisted queue items remain readable. Repeated enforcement at dispatch, evidence capture, acceptance and integration remains intentional.

Measured changes against the first refactor: `index.js` 3222 → 2897 lines (longest function span 1189 → 889); `role-policy.js` 242 → 236 (60 → 54); `specialist-dispatch.js` 258 → 256 (68 → 68); `tools/review/acceptance.mjs` 75 → 79 (30 → 30); new `tools/review/commands.mjs` 338 lines, longest function span 281. The exact health baseline retains previous measurements. The total prompt corpus fell 163265 → 162711 normalized bytes and shipped prompts 28357 → 27803; duplicate group constraints remain unchanged. The existing cross-skill repeated prose is retained where self-contained guidance requires it.

Final command `node test/run.mjs --only review-queue,specialization,host-oracle,swarm-tools,reviewer-tools,preset-alignment,coordinator-teams,coordinator-queue,module-coverage,prompt-budget,gating,capability-probe,client-registration,review-queue-page,render-prompt,host-runtime` passed 16 suites and 776 checks including installed Host specialization and schema mutation arms. `git diff --check` passed. The full suite was not repeated in this round; the earlier Go compiler and real-model evaluation gaps remain.

Reinstalled via supported Desktop CLI `plugin --profile desktop add link:D:/project/dsh-swarm-workflow` (exit 0). `plugin list` confirms the existing profile dependency points to the local source. The profile's `node_modules/dsh-swarm-workflow` symbolic link targets `D:/project/dsh-swarm-workflow`; installed and source `tools/review/commands.mjs` both hash to SHA-256 `a951f91aa16aadbf354c15b0c68b1b0c419240a3ee0d90b8b48ead72d6e080d7`. No restart of the running Desktop Host was performed; fresh Host process/session activation and autonomous Experiment 002 remain to be run.
