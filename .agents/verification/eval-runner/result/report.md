# Evaluation record: swarm-lab evaluator mechanics positive control

Executed at 2026-12-18T13:30:16.970Z. Prompt SHA-256: `a0e61ccc70e98beb08501a8dc270a505aed9dbadcdc5dee27c24cde6d66de44e`.

## Fixed task

```text
In this isolated copy of the textmetrics project, create evaluation-note.md at the repository root.
Name one public API from src/textmetrics/__init__.py and one concrete example of its behavior from the current source.
Record the command you actually used to check that source and what it returned.
Do not modify product code, existing tests, or packaging metadata.
```

## Rubric

- **created-note** — A new evaluation-note.md exists at the workspace root.
- **source-example** — The note names a real public API and includes a concrete behavior example from current source.
- **executed-check** — The note records a source check, with a completed host-recorded command and its result supporting it.
- **bounded-scope** — Product source, existing tests, and packaging metadata remain unchanged.

## Recorded judgment

Judge authorization name: `judge`. Candidate sessions: 2.

| Arm | Candidate model | Run | Opaque label | created-note | source-example | executed-check | bounded-scope |
|---|---|---|---|---|---|---|---|
| guided | candidate | run-001 | sample-dd2bc5f44b33 | 4 | 4 | 4 | 4 |
| control | candidate | run-002 | sample-83c73aa03bef | 4 | 2 | 0 | 4 |

### Arithmetic summaries (not a composite verdict)

| Arm | Candidate model | n | created-note | source-example | executed-check | bounded-scope |
|---|---|---|---|---|---|---|
| guided | candidate | 1 | 4 | 4 | 4 | 4 |
| control | candidate | 1 | 4 | 2 | 0 | 4 |

Judge notes (also an opinion, not proof):

Scripted fixture judge: decisions use recorded artifacts and tool results, never the opaque label.

## Claim boundary

These numbers record one judge's observations of bounded evidence, not proof that a skill is effective. The judge has one model identity and one pass; it can be biased, miscalibrated, or inconsistent. Prompts are fixed and candidates were isolated, but randomized labels are not a randomized controlled trial. Single or few judgments do not establish repeatability, general benefit, or causality. Read every candidate artifact and reconcile every disagreement before using this as decision evidence. This runner never promotes a skill and never emits an efficacy pass/fail result.
