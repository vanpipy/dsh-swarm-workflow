# Isolated evaluation runner and workflow

Source: the user's request on 2026-12-18 to finish `eval` only after an isolated, fixed-input runner can record real tool traces, use explicitly authorized models, and support blind judging. The project under test is `D:\project\swarm-lab`; the implementation belongs to this plugin.

## Requirements

- **R1 — Preserve a claim boundary.** Guidance distinguishes a mechanics test or one subjective walkthrough from evidence that a skill is effective. The runner records observations and never turns a single judgment into an efficacy verdict or promotion.
- **R2 — Isolate and fix inputs.** Each candidate run gets a fresh copy of the declared workspace and an isolated home/profile, from a template that is hashed. The source workspace is not a candidate's working directory. Candidate prompt and files are fixed; temporary paths are removed after collection unless explicitly retained for a proof.
- **R3 — Record what happened.** The installed host supplies raw session events. The report retains the normalized tool trace (calls, results, unmatched calls/orphans), returned tool evidence, changed-file evidence, final response, process result, and stderr. A claimed action without a recorded result is distinguishable from executed evidence.
- **R4 — Select authorized models.** Candidate and judge are explicit provider/model/family entries. Required auth variable names must exist in the supplied environment and values are passed only to the child, never serialized. A judge from the candidate's model family is refused. The runner does not discover, purchase, or enable credentials.
- **R5 — Blind the judgment.** Candidates finish before judging. Judge packets use opaque labels, contain artifacts and traces rather than arm names, and are ordered by an isolated shuffle. The private label map stays outside the judge prompt. Scores must cite evidence and conform to the hidden rubric.
- **R6 — Make it usable and portable.** `swarm-eval` is registered as an on-demand plugin skill and documents a manual fallback for conditions the runner cannot supply. `node tools/eval/runner.mjs validate|run <spec>` validates and executes a versioned JSON experiment with a dependency-free implementation, bounded time/output/evidence, and cleanup on success or failure.
- **R7 — Prove the mechanics on the real lab.** The normal suite runs a scripted, deliberately separated positive control on a fresh copy of `swarm-lab` through the installed DSH host. It checks isolation, cleanup, raw/parsed traces, authorization rejection, family rejection, hidden rubric/prompt integrity, blind scoring, and missing-evidence scoring. Retained proof belongs under `.agents/verification/eval-runner/`.

## Verification target set

| Criterion | Observable check |
| --- | --- |
| R1 | Skill text and `report.json.claimBoundary` state the limitation; no efficacy gate or promotion path exists. |
| R2 | `test/eval-runner.test.mjs` validates fixed prompt hash, directory separation, copied inputs, changed files, and scratch removal; the real lab source stays unchanged. |
| R3 | Host events exist for candidate and judge; parsed trace has nonempty tool calls and the evidence judges observed is read from returned results. A final-response-only control earns no execution credit. |
| R4 | Validation rejects missing auth variables and a same-family judge; the host child receives the declared provider/model and dummy test credentials. |
| R5 | Judge prompt has opaque sample labels and no arm/model names; private mapping is separate; scripted judge reacts to evidence, not label. |
| R6 | Render/registry test exposes `swarm-eval`; evaluator CLI exits correctly and executes a valid spec; README describes usage and limits. |
| R7 | Focused host test and full `npm test` pass; retained `experiment.json`, `report.json`, raw events, and traces survive with `DSH_SWARM_KEEP_EVAL_PROOF=1`. |

## Explicit limits

- The automated proof uses a scripted candidate model and a scripted judge. It proves host integration and the runner's mechanics, not live-model skill benefit.
- A live model evaluation requires separately available, authorized candidate and judge credentials/providers plus a representative task set and repetitions. This round did not spend external model calls or claim those results.
- Workspace and home copies plus explicit environment filtering are process isolation for evaluation, not a VM, network firewall, or security boundary against hostile code. The method excludes untrusted code from the same-user environment or uses real OS isolation.
