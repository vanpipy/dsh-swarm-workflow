# R-32 — the coordinator closes what it opened

Status: CLOSED (2026-12-14) — the close section is at the end of this file

## The failure this answers

The user asked: *"Did the D:\project\dsh-plugins\dsh-swarm-workflow need a
upgrade too?"* — the question that followed the jcode port's convergence round,
where the port had to be taught jcode's host rules and the port had been found
to be missing the anti-treadmill layer.

The answer is split in two, and the split is the point:

- **No, not the anti-treadmill layer.** This plugin still carries it: *One front
  end per lane* and *Design outside the window* in `swarm-prompt.md`, *A failed
  read is not a read* and *The first obligation is a write, not a re-read* in
  the method skill, and the liveness instrument
  (`tools/lane/activity.mjs`) the coordinator measures a lane with. The port
  forked before those rules existed upstream; this checkout never lost them.
- **Yes, three gaps of the same family.** The same round that taught the port
  jcode's host rules found the same shape of hole here, in DSH's own terms:
  a rule the prompt assumes but never states, and a state the agent can never
  reach.

The three gaps:

1. **The goal had no lifecycle.** `create_goal`, `get_goal` and `update_goal`
   are named in the coordination-exemption list of the policy, so the prompt
   knows the surfaces exist. No rule says when a goal is opened, when it is
   closed, or what an open goal costs: on this host an open goal keeps the
   session working across the host's continuation rounds. A coordinator could
   therefore finish its work, report it, and leave a goal open — and the
   session would keep turning. The rule that says *"never report the work
   finished with a goal still open"* did not exist anywhere in the bundle.

2. **A verdict had no state.** The method skill's section 12 defines the
   verdict vocabulary — `met`, `not met`, `not demonstrated`, `not in scope` —
   and says that a requirement without a verdict blocks acceptance. Nothing
   mapped a verdict onto a board state. The board's own vocabulary existed
   (`swarm_task` with `action: complete` / `release` / `set_dependencies`,
   `status` of `pending` / `in_progress` / `completed`, and a `blocked_by`
   field), and the skill's section 13 described how a lane claims a task and
   closes it — but the path from *"the requirement failed"* to *"the task is
   closed"* did not exist. A requirement could be reported as
   `not demonstrated` forever, and the frontier kept offering it as ready work
   (the graph's own `frontier` op answers *"which tasks are ready now"*, and
   its readiness rule is: not completed, and every blocker completed).

3. **The board was assumed.** The briefing named `team_task_create`,
   `team_task_get`, `team_task_update` and `spawn_teammate` as the surfaces a
   requirement lives in, as if every session carried them. The host's own
   capability block says otherwise: a session's tool registry decides which
   of those surfaces exist, and several are absent in some sessions. The
   requirement of record had no answer for a session that has no board task
   tool at all.

## The design this round took

Three rules, each stated once, each pointed at from the other file that needs
it — the arrangement the prompt-dedup registry holds in place:

- **U1, the goal lifecycle**, owned by the delegation briefing
  (`swarm-prompt.md`), pointed at from the method skill's section 11:

  > **Close the goal.** An open goal keeps this session working across the
  > host's continuation rounds: open one with `create_goal` only for a
  > multi-round objective, close it with `update_goal` when that objective is
  > met, and name the condition when it is blocked. Never report the work
  > finished with a goal open.

- **U2, how a requirement leaves the board**, owned by the method skill in a
  new section 12.1 ("How a Requirement Leaves the Board"), pointed at from the
  briefing's board block. The three states a requirement leaves the board in:
  `met` (the task is completed with the evidence cited), `not met` (the task
  is completed with the verdict and its evidence — the work on that
  requirement is finished and the requirement failed), and `not demonstrated`
  (the worker reports it, and the Coordinator closes it that turn — waived
  with a recorded reason, or blocked with its `blocked_by` naming the
  blocker, so the frontier stops offering it as ready work). A task left
  `pending` or `in_progress` with no owner and no blocker is not work in
  flight: it is a requirement nobody closed.

- **U3, the board is optional**, owned by the briefing: *"Where the session
  carries no board task tool, that file is the requirement of record and the
  brief names it."* The worker-side half — the file that holds the
  requirement, and the fact that the file wins a disagreement with the task —
  stays in the skill's section 13.

Two supporting changes carried them:

- The skill's section 12 no longer restates where the requirement lives; it
  points at section 13, which owns it. The new section 12.1 sits under it.
- The briefing's read-phase and tail paragraphs, its design-outside-the-window
  paragraph and its liveness bullet were compressed, because the prompt's byte
  budget is a ratchet: the four shipped prompt files must be *smaller* at the
  end of a round than they were at its start.

## The checks that ran

- `node test/run.mjs` (plain Node v26.13.1, from the repo root): **exit 0, 28
  suites, every suite "ALL CHECKS PASSED"** — including `prompt-dedup` (84
  checks, now 86 with the two new registry entries), `gating` (110),
  `method` (172) and `render-prompt` (92).
- The ratchet: the four shipped prompt files weigh **87,817 bytes** against
  **87,866** before this round — 49 bytes smaller. Per file: overlay 33,941,
  briefing 8,057, method skill 37,899, developer craft 7,920.
- The registry: the goal's canonical statement (`**Close the goal.**`) is in
  the briefing and nowhere else; the verdict's canonical statement ("A verdict
  is a report; the board, where the session has one, is where the requirement
  is closed") is in the method skill and nowhere else; each file that lost a
  rule carries the pointer that names its home.
- Note for anyone re-running the suite: three suites (`gating`,
  `host-runtime`, `review-queue`) cannot run under the packaged host binary in
  `ELECTRON_RUN_AS_NODE` mode, and `review-queue` additionally needs a
  writable temp directory. They pass under a plain Node.

## What this round does not cover

- The plugin does not open a goal by itself, and no rule tells the coordinator
  to open one for a single task. U1 is a lifecycle rule, not a trigger.
- Where a session has no board task tool, the requirement of record is the
  file — but no board is created, and the readiness graph has nothing to
  offer. A host without a board runs the round ledger alone.
- The tree carries an in-flight review-queue round (its files are modified or
  untracked). This round touched four files only: `swarm-prompt.md`,
  `skills/swarm-engineering/swarm-engineering.md`,
  `test/prompt-dedup.test.mjs` and this requirement file.

## Close (2026-12-14)

- R-32-1 met: the briefing states the goal's lifecycle — open it only for a
  multi-round objective, close it when the objective is met, name the
  condition when it is blocked, and never report the work finished with a goal
  open — and the method skill points at it.
- R-32-2 met: the method skill's new section 12.1 maps every verdict onto a
  board state, and `not demonstrated` is closed in the same turn, so the
  frontier stops offering an unproven requirement as ready work.
- R-32-3 met: the briefing says the requirement file is the requirement of
  record when the session carries no board task tool, and the worker-side half
  stays in the method skill's section 13.
- R-32-4 met: the prompt-dedup registry carries the two new rules, each stated
  once and pointed at from the other file; the whole suite is green, 28
  suites, exit 0.
- R-32-5 met: the shipped prompt is smaller than it was before the round
  (87,817 bytes against 87,866), so the new rules were paid for with
  compressed restatement and not with a deleted rule.
- Residual: the board surfaces the briefing names (`team_task_create`,
  `team_task_get`, `team_task_update`, `spawn_teammate`) are still absent in
  some sessions — the fallback covers the requirement of record, not the
  board. And the readiness graph still offers a task whose worker stopped
  short: `swarm_todo_link`'s own counterpart here, the task-graph's
  `apply_task_status`, writes `completed` only when the worker's plan status
  is completed, so a failed worker leaves the task open — which is now a
  requirement the coordinator must close by state, not by searching.
