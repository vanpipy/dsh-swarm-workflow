# Repository instructions

## Task records

| Rule | What enforces it |
| --- | --- |
| Task IDs in `TASKS.md` use the `TASK-<number>` form. | `npm run lint:tasks` runs `scripts/check-task-ids.mjs`; a violation names its file, line, and required `TASK-<number>` spelling. |
| Keep release-note wording focused on user outcomes. | Judgment: reviewers apply this instruction. |
