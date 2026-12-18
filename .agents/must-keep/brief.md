# Must-keep list for `swarm-prompt.md`

Current size: 7377 bytes.

## A rule you must keep, stated here

Each line is a rule the suite owns. Keep the marker text as it is,
or keep a wording that contains it byte for byte. Do not drop the rule.

- **one front end per lane**
  - keep this text here: `A lane owns one front end, one module, one file set.`
- **the design outside the window**
  - keep this text here: `that re-read is the treadmill`
- **the lane's liveness is measured**
  - keep this text here: `**Measure the lane's liveness; do not guess it.**`
- **the escalation ladder**
  - keep this text here: `**Stop the lane when it has overrun its brief.**`
- **the brief's field gate**
  - keep this text here: `A brief without a target list, an evidence budget, or a stop condition is not ready to dispatch.`
- **the coordinator's read budget**
  - keep this pointer here: `the policy's sections 2.2.2 to 2.2.4 carry the budget`
  - this text belongs to overlay: do NOT restate it here, and do not copy it here
- **the end event**
  - keep this pointer here: `the end event binds the next call`
  - this text belongs to overlay and skill: do NOT restate it here, and do not copy it here
- **the verification tail**
  - keep this pointer here: `the policy's section 2.2.5 carries the verification phase's target set`
  - this text belongs to overlay and skill: do NOT restate it here, and do not copy it here
- **the coordination exemption**
  - keep this pointer here: `Coordination calls are not reads: the policy's section 2.2.2 lists the calls`
  - this text belongs to overlay: do NOT restate it here, and do not copy it here
- **independent verification**
  - keep this pointer here: `policy section 12.4 says how to review it yourself and when to spend a Reviewer worker instead`
  - this text belongs to overlay: do NOT restate it here, and do not copy it here
- **the goal lifecycle**
  - keep this text here: `**Close the goal.**`
- **how a requirement leaves the board**
  - keep this pointer here: `the method skill's section 12.1`
  - this text belongs to skill: do NOT restate it here, and do not copy it here

## Text the test suite asserts

Each line is a literal a suite checks with `includes`. It must survive.

- `list_agents`  — asserted by capability-probe.test.mjs, render-prompt.test.mjs
- `send_message`  — asserted by capability-probe.test.mjs, render-prompt.test.mjs
- `interrupt_agent`  — asserted by capability-probe.test.mjs, render-prompt.test.mjs
- `job_kill`  — asserted by capability-probe.test.mjs, render-prompt.test.mjs
- `list_subagent_models`  — asserted by capability-probe.test.mjs, render-prompt.test.mjs
- `update_goal`  — asserted by capability-probe.test.mjs, render-prompt.test.mjs
- `team_task_get`  — asserted by capability-probe.test.mjs, render-prompt.test.mjs
- `team_task_update`  — asserted by capability-probe.test.mjs, render-prompt.test.mjs
- `string`  — asserted by capability-probe.test.mjs, client-registration.test.mjs, craft-examples.test.mjs, craft-inject.test.mjs, gating.test.mjs, lsp-go.test.mjs, lsp-java.test.mjs, lsp-provider.test.mjs, lsp-typescript.test.mjs, module-coverage.test.mjs, render-prompt.test.mjs, review-queue-page.test.mjs, style-check.test.mjs, style-report.test.mjs, swarm-graph.test.mjs, swarm-tools.test.mjs, task-graph-build.test.mjs, task-graph-ops.test.mjs
- `subagent`  — asserted by capability-probe.test.mjs, gating.test.mjs, host-runtime.test.mjs, lane-activity.test.mjs, render-prompt.test.mjs, skill-stamp.test.mjs, swarm-tools.test.mjs
- `subagent_fork`  — asserted by capability-probe.test.mjs, gating.test.mjs, render-prompt.test.mjs
- `workflow`  — asserted by capability-probe.test.mjs, render-prompt.test.mjs
- `spawn_teammate`  — asserted by capability-probe.test.mjs, gating.test.mjs, render-prompt.test.mjs
- `todo_write`  — asserted by capability-probe.test.mjs, render-prompt.test.mjs, skill-stamp.test.mjs
- `swarm_task`  — asserted by client-registration.test.mjs, gating.test.mjs, host-runtime.test.mjs, lsp-provider.test.mjs, method.test.mjs, render-prompt.test.mjs, swarm-tools.test.mjs
- `object`  — asserted by client-registration.test.mjs, craft-examples.test.mjs, module-coverage.test.mjs, review-queue-page.test.mjs, review-queue.test.mjs, settings-config.test.mjs, swarm-graph.test.mjs, swarm-tools.test.mjs, task-graph-build.test.mjs, task-graph-ops.test.mjs
- `.agents/requirements/`  — asserted by client-registration.test.mjs, review-queue-page.test.mjs
- `result`  — asserted by client-registration.test.mjs, swarm-graph.test.mjs, swarm-tools.test.mjs, task-graph-cli.test.mjs
- `process`  — asserted by craft-inject.test.mjs
- `agents`  — asserted by craft-inject.test.mjs, host-runtime.test.mjs, lsp-provider.test.mjs, lsp-seam.test.mjs, render-prompt.test.mjs, skill-stamp.test.mjs
- `, not `  — asserted by craft-truth.test.mjs
- `.agents`  — asserted by encoding.test.mjs, review-queue.test.mjs, swarm-graph.test.mjs, task-graph-build.test.mjs, task-graph-cli.test.mjs, task-graph-ops.test.mjs
- `swarm_child`  — asserted by gating.test.mjs, lsp-provider.test.mjs, method.test.mjs, render-prompt.test.mjs, swarm-tools.test.mjs
- `not read`  — asserted by host-runtime.test.mjs
- `Coordinator`  — asserted by host-runtime.test.mjs
- `it stopped`  — asserted by lane-activity.test.mjs
- `workspace`  — asserted by lane-activity.test.mjs
- `session`  — asserted by lane-activity.test.mjs
- `compaction`  — asserted by lane-activity.test.mjs
- `--lane`  — asserted by lane-activity.test.mjs
- `thrashing`  — asserted by lane-activity.test.mjs
- `, and `  — asserted by lsp-go.test.mjs
- ` calls `  — asserted by lsp-go.test.mjs
- `module`  — asserted by lsp-python.test.mjs
- `shared`  — asserted by method.test.mjs, prompt-dedup.test.mjs, render-prompt.test.mjs
- `reviewer`  — asserted by method.test.mjs, prompt-dedup.test.mjs, render-prompt.test.mjs
- `.agents/`  — asserted by method.test.mjs, swarm-graph.test.mjs, task-graph-ops.test.mjs
- `Coordination calls are not reads`  — asserted by method.test.mjs
- `The delegation surfaces are`  — asserted by method.test.mjs
- `complete`  — asserted by method.test.mjs, swarm-tools.test.mjs
- `tools/`  — asserted by module-coverage.test.mjs
- `A lane owns one front end, one module, one file set.`  — asserted by prompt-dedup.test.mjs
- `that re-read is the treadmill`  — asserted by prompt-dedup.test.mjs
- `**Measure the lane's liveness; do not guess it.**`  — asserted by prompt-dedup.test.mjs
- `**Stop the lane when it has overrun its brief.**`  — asserted by prompt-dedup.test.mjs
- `A brief without a target list, an evidence budget, or a stop condition is not ready to dispatch.`  — asserted by prompt-dedup.test.mjs
- `the end event`  — asserted by prompt-dedup.test.mjs
- `the end event binds the next call`  — asserted by prompt-dedup.test.mjs
- `policy section 12.4 says how to review it yourself and when to spend a Reviewer worker instead`  — asserted by prompt-dedup.test.mjs
- `**Close the goal.**`  — asserted by prompt-dedup.test.mjs
- `team_task_create`  — asserted by render-prompt.test.mjs
- `.agents/requirements/<work-item>.md`  — asserted by render-prompt.test.mjs, verbatim.test.mjs
- ``subagent_fork``  — asserted by render-prompt.test.mjs
- ``todo_write``  — asserted by render-prompt.test.mjs
- ` items`  — asserted by review-queue-page.test.mjs
- `requirements`  — asserted by review-queue.test.mjs, swarm-graph.test.mjs, task-graph-build.test.mjs, task-graph-cli.test.mjs, task-graph-ops.test.mjs
- `reports`  — asserted by review-queue.test.mjs, swarm-graph.test.mjs, task-graph-build.test.mjs, task-graph-cli.test.mjs, task-graph-ops.test.mjs
- `record`  — asserted by review-queue.test.mjs
- `ignore`  — asserted by review-queue.test.mjs
- `review`  — asserted by review-queue.test.mjs
- `writes`  — asserted by swarm-graph.test.mjs
- `completed`  — asserted by swarm-graph.test.mjs, swarm-tools.test.mjs
- `description`  — asserted by swarm-graph.test.mjs
- `worker`  — asserted by swarm-tools.test.mjs
- `running`  — asserted by swarm-tools.test.mjs
- `teammate`  — asserted by swarm-tools.test.mjs
- `Requirements belong to a task on the shared board`  — asserted by verbatim.test.mjs
- `What every brief must carry`  — asserted by verbatim.test.mjs
- `target list`  — asserted by verbatim.test.mjs
- `evidence budget`  — asserted by verbatim.test.mjs
- `stop condition`  — asserted by verbatim.test.mjs
- `Role and objective`  — asserted by verbatim.test.mjs
- `Scope and out of scope`  — asserted by verbatim.test.mjs
- `Context and known evidence`  — asserted by verbatim.test.mjs
- `Acceptance criteria`  — asserted by verbatim.test.mjs
- `Validation`  — asserted by verbatim.test.mjs
- `Ownership`  — asserted by verbatim.test.mjs
- `Dependencies`  — asserted by verbatim.test.mjs
- `Report contract`  — asserted by verbatim.test.mjs
- `Target list`  — asserted by verbatim.test.mjs
- `Evidence budget`  — asserted by verbatim.test.mjs
- `Stop condition`  — asserted by verbatim.test.mjs
- `What every brief must carry.`  — asserted by verbatim.test.mjs

## Headings

The heading list stays as it is, in the same order:


