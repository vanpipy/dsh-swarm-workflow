# Coordinator auto-enables Agent Teams

Source request: the user asked that a Swarm Coordinator session turn Agent
Teams on automatically before orchestration begins.

Owned by: `dsh-swarm-workflow`.

| ID | Requirement | Observable check |
| --- | --- | --- |
| R1 | A fresh live root using the Coordinator preset enables and persists Agent Teams during `agent/created`, before its first model step. | The creation listener awaits `agentTeams.setEnabled(agent, true, signal)`; after it settles the session reports enabled and creation can proceed to the first step with the host's Team tools. |
| R2 | Automatic activation does not overwrite an existing Team choice, resume an old session into a new choice, or append a duplicate event. | Already enabled and explicitly stored choices issue no `setEnabled` call; `source: resume` is untouched. A new root whose own log has no Team event uses the fresh-session path, including a fork whose inherited events do not project. |
| R3 | Only the declared Coordinator composition, on the exact live root, participates. | Developer, Tester, and Reviewer never call Teams. A Coordinator-composed subagent and a non-root Agent never call Teams. |
| R4 | The feature never hides failure behind a phantom task board. | Missing Teams or subagent services, `setEnabled` rejection, and a successful call after which the host still reports disabled reject Coordinator creation; cancellation and its reason reach the host. |
| R5 | The user-facing tool, prompt, and README describe the new timing and the manual fallback. | They say a fresh Coordinator auto-enables before its first step; a resumed session with Teams off uses `enable_agent_teams`; use the board only when its tools are visible. |
| R6 | The behavior is covered at the policy boundary and under the installed Cordis runtime without breaking existing suites. | The new suite proves the 15 checks above; the real Cordis arm resolves optional services and awaits the listener. Full `npm test` passes. |

The activation lives in the Coordinator role policy rather than in the global
plugin switch or Teams service defaults. That keeps normal sessions and
explicit settings untouched, and the host's awaited serial `agent/created`
event is the ordering guarantee that makes the board available in the first
model step.
