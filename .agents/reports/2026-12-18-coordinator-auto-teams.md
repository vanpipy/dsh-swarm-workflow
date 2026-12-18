# Coordinator auto-enables Agent Teams: implementation and verification

Date: 2026-12-18  
Owner: `dsh-swarm-workflow`

## Delivered

- The Coordinator role policy now observes its fresh root at `agent/created`
  and awaits the host's persisted Agent Teams enablement before creation
  returns. The host sends that awaited serial event before the first model
  step, and its existing Team mode append synchronizes the board tool set.
- The activation preserves explicit Team choices, resume behavior, non-root
  Agents, and the three Worker roles. Missing services or persisted selection
  failures reject creation with the cause instead of advertising an unavailable
  board.
- Updated the `enable_agent_teams` tool description, Coordinator prompt, and
  README. The manual switch remains for a resumed Coordinator session whose
  Teams selection is off.
- Added `test/coordinator-teams.test.mjs` and updated the module health
  baseline for the larger role policy.

## Decisions and evidence

- **Activation belongs to the Coordinator preset.** A global Teams default
  would also change ordinary sessions; auto-enabling from every root would
  affect other role presets. The existing preset-owned policy has both the role
  declaration and the lifetime of the live Agent.
- **Creation is the ordering guarantee.** The installed host's
  `AgentRegistry.announce()` awaits `ctx.serial(carrier, 'agent/created', {
  agent, source, signal })` before returning the Agent to its caller. The
  policy waits for `agentTeams.setEnabled`, which appends `team/mode` and awaits
  the session flush. It therefore runs before any model request, not merely
  before the first tool call.
- **User choices and old sessions win.** A prior own-log `team/mode`, an
  explicit stored off choice, or an already enabled service is left alone;
  `source: resume` is never overridden. The host's projection ignores events
  before `inheritedEventCount`, so a new forked root has no effective Team
  choice and receives the fresh-session selection.
- **A failed setup is visible.** Coordinator creation rejects if the Team or
  subagent service is unavailable, if the persisted enable rejects or is
  cancelled, or if `isEnabled` still reports false after settlement. Workers
  and non-roots return before those calls.

## Verification

| Requirement | Evidence | Result |
| --- | --- | --- |
| R1 | Fresh Coordinator check asserts claim first, exact root, `next: true`, forwarded signal, and enabled state; installed Cordis arm awaits a delayed enable listener. | Passed |
| R2 | Existing enabled, stored off choice, resume, and inherited-prefix fork checks assert exact call counts and state. | Passed |
| R3 | Developer, Coordinator-composed subagent, and non-root checks assert zero Team calls. | Passed |
| R4 | Missing service, host rejection with cause, ignored selection, and cancellation-signal checks. | Passed |
| R5 | Tool description, `swarm-prompt.md`, and README carry the trigger, preserved choice, and manual fallback. | Passed |
| R6 | `node test/coordinator-teams.test.mjs`: **15 checks, ALL CHECKS PASSED**, including installed Cordis runtime. Full test result is recorded below. | Passed |

Full `npm test`: **33 suites, 1969 checks, ALL SUITES PASSED** after the health
baseline and records were updated.

## Limits and unresolved items

- This verifies the plugin policy under the installed Cordis runtime and the
  host event contract; it does not launch a new GUI Coordinator session as an
  end-to-end model run. The already-open session predates the change.
- Automatic activation writes the same persisted Team selection as the root
  switch. It does not enable Teams for a resumed session whose saved selection
  is off, and it does not make board tools available while the host service is
  absent or fails.

## Files for review

Changed: `role-policy.js`, `index.js`, `swarm-prompt.md`, `README.md`,
`test/run.mjs`, `test/fixtures/health-baseline.json`, and this report plus its
requirement record. Added: `test/coordinator-teams.test.mjs`.
