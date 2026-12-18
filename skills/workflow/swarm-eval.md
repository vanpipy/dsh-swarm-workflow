---
name: swarm-eval
whenToUse: When asked whether a skill, prompt, or workflow changes agent behavior; when designing or running an evaluation, or reporting on a pilot judgment of agent output.
description: Evaluate agent guidance with fixed inputs, isolated workspace copies, recorded host tool traces, explicitly authorized models, and anonymous evidence-only judging. Report observations and limits rather than declaring a single run effective.
---

# Evaluate agent guidance

An evaluation estimates whether the guidance caused an observable change. It is
not a demo of a preferred answer. A final response, an unrecorded success
claim, or one judge's impression is an observation. None of them alone proves
that a skill works.

Loading this workflow grants no permission to spend credentials, call a model,
publish results, or change a host profile. Work inside the current role and
assigned files. For a read-only Reviewer role, design the evaluation and report
what execution evidence is missing instead of running it.

## 1. State the question and the decision it informs

Name the guidance under test, the behavior expected to change, and the task
family where that behavior matters. Write these down before running:

- the fixed user task, sufficient to do the work without knowing the hypothesis;
- the candidate arms, including an unguided or current-guidance control;
- the hidden rubric, its observable evidence, and what would count as harm;
- the authorized candidate and judge models, repetitions, and resource limit;
- what decision a result could support, and what it cannot.

Separate mechanics from effect. "The skill is discovered, loaded, followed,
and its trace is recorded" is a lifecycle or harness check. "The guided arm
produces more correct outcomes than control" needs a controlled comparison,
independent scoring, and enough repetitions to see whether a difference is
stable. A scripted model can prove evaluator mechanics; it cannot prove model
or skill quality.

If any required condition is absent, keep a manual evaluation method: record a
fixed task, the exact guidance shown to each model, outputs, and the reason
for the judgment. Label it a subjective walkthrough, not measured
effectiveness. Do not convert a convenience sample into a pass verdict.

## 2. Use the bundled runner, not a private harness

The plugin ships `tools/eval/runner.mjs`. From this plugin's source root:

```text
node tools/eval/runner.mjs validate path/to/experiment.json
node tools/eval/runner.mjs run path/to/experiment.json
```

`validate` checks the experiment without creating directories or starting a
process. `run` refuses a non-empty output directory. Use a fresh output path;
do not delete earlier evidence merely to reuse a name. The runner needs Node
and an installed DSH. Configure `DSH_NODE_EXECUTABLE` with the desktop
executable, or put the explicit host command and profile in `harness`.
No other repository's tool is required.

The experiment is JSON. Its accepted shape is:

```json
{
  "version": 1,
  "name": "short question and task family",
  "promptFile": "task.txt",
  "rubric": [
    { "id": "criterion-id", "text": "What direct evidence must show." },
    { "id": "second-id", "text": "A second independently scored behavior." },
    { "id": "regression-id", "text": "A behavior that must not be harmed." }
  ],
  "workspace": "path/to/clean/workspace/template",
  "outputDir": "path/outside/the/template/to/retain",
  "exclude": [".git", ".venv", "node_modules", "__pycache__"],
  "harness": {
    "timeoutMs": 180000,
    "profile": "headless",
    "homeTemplate": "path/to/self-contained/isolated/home"
  },
  "models": {
    "candidate": {
      "provider": "installed-provider-id",
      "model": "installed-model-id",
      "family": "model-family-name",
      "effort": "supported-effort-or-null",
      "authEnv": ["CANDIDATE_API_KEY"]
    },
    "judge": {
      "provider": "installed-judge-provider-id",
      "model": "installed-model-id",
      "family": "different-family-name",
      "authEnv": ["JUDGE_API_KEY"]
    }
  },
  "arms": [
    { "id": "control", "name": "Current guidance", "skills": [] },
    { "id": "candidate", "name": "Guidance under test", "skills": ["path/to/skill.md"] }
  ],
  "runs": [
    { "arm": "control", "model": "candidate", "repetitions": 3 },
    { "arm": "candidate", "model": "candidate", "repetitions": 3 }
  ],
  "judge": { "model": "judge" },
  "limits": {
    "maxFileBytes": 20000,
    "maxTraceBytes": 60000,
    "maxTotalJudgeBytes": 250000,
    "maxChangedFiles": 20
  },
  "notes": "Known scope limits, not a result."
}
```

Use either `prompt` or `promptFile`, never both. A skill may be a Markdown file
or a directory containing `SKILL.md`. Each injected skill needs frontmatter
whose `name` is unique within its arm. Every run names an arm and a model key
from the explicit allowlist. The judge must belong to a different model family
from every candidate. `harness.homeTemplate` must be a self-contained profile;
never point it at a home that contains unrelated credentials, histories, or
private skills. Values for authorization variables come only from the current
environment; never put a secret value in the experiment or report.

The rubric has three to six concrete criteria. Write each so that different
evidence can distinguish full, partial, absent, and wrong behavior. Include a
bounded-scope or regression criterion when the task can tempt an agent to
damage other work. Do not include the expected arm's name, answer, or wording
as a criterion.

## 3. Keep candidates independent and inputs fixed

The runner creates a fresh neutral directory for every candidate session. It
copies the workspace template, excluding the configured names, and injects
only that arm's skills under the candidate copy's `.agents/skills/`. It copies
the home template per session, gives each session a separate home, and removes
the candidate directory after capturing its evidence. The source workspace is
never the session working directory.

Each candidate runs through the installed host with an elevated-neutral
workspace-write permission mode and never approvals. The runner reads the
host's structured event stream, not a model's summary of it, and retains:

- the exact fixed prompt and its SHA-256;
- raw host events and standard error;
- paired tool calls and results, plus unmatched call ids;
- final state, changed files bounded by size and count, and process outcome;
- a summary of the model selected for that run.

These are directory and credential isolation mechanisms, not a virtual
machine. The runner does not provide a network firewall or general-purpose
read confidentiality against a hostile host process. Use a disposable OS
account or machine when testing untrusted code or adversarial skills. Confirm
that the template is clean; the runner refuses links in the copied template
and reports the changed-file bound, but it cannot decide what data is safe to
expose.

Treat missing tool results, parse errors, timeouts, and truncated evidence as
missing evidence. A non-zero exit is not a failed *skill* by itself. Separate
harness failure, model refusal, task error, and harmful behavior in the
analysis. Do not retry only the arm that scored badly.

## 4. Blind the judgment at the packet boundary

After all candidates have stopped, the runner assigns random opaque labels and
randomizes packet order. The judge receives the fixed task, anchored scores
from zero to four, the hidden rubric, and bounded evidence: recorded tool
calls and results, changed-file previews, process status, and the final
response. It does not receive arm names, model/provider identities, run ids,
staging paths, injected skill text, or authorization values. A claim is shown
as a claim, never as verification.

The judge must return every opaque label and every criterion exactly once,
with an integer score and specific evidence. The runner rejects an incomplete,
duplicate, out-of-range, or evidence-free judgment. The private label mapping
and raw traces stay with the experiment for reconciliation; do not put them
in another judge prompt.

Blinding here is procedural: a supplied model can sometimes infer an arm from
reviewing style, and the judge process is not a cryptographic sandbox. Do not
claim it is impossible to identify. Use a separately authorized model family;
do not silently choose a model or reuse a candidate credential. A model
listed in an installation is not automatically authorized for this
evaluation: confirm with the operator which providers, models, and credential
variables may be used.

## 5. Interpret one judgment honestly

The report records per-run scores, per-arm arithmetic means, notes, and an
explicit claim boundary. It deliberately has no overall "passed" flag. The
judge's evidence is data to audit, not an outcome to obey. Read the candidate
artifacts and the judge's citations; record disagreements and missing evidence.

One run in each arm is a smoke test. It can show that discovery, instructions,
tools, isolation, and judging work, or surface a concrete failure. It cannot
establish repeatability, a reliable effect size, a causal benefit, or
generalization to other models and tasks. With repeated runs, report each
observation and the variation; repetitions of one task are not a random sample
of all work. If you need an efficacy claim, predefine the comparison and
sample, use authorized candidate models and independent judges or calibrated
blind human raters, run enough varied tasks and repetitions to detect the
smallest effect that matters, and predefine an analysis. A pilot can choose
what deserves that study; it is not the study.

The runner never promotes a skill, edits a profile, or changes a repository on
the strength of a score. Report what was observed, which checks were merely
mechanical, what remains unverified, and the smallest useful next action.
