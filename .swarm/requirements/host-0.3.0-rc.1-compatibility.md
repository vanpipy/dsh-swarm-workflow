# R-28 — the bundle runs on the installed host (dsh 0.3.0-rc.1)

Status: CLOSED (2026-12-13) — the close section is at the end of this file

## The failure this answers

The installed host is `@deepseek-ai/dsh` 0.3.0-rc.1. Its `@deepseek-ai/dsh-agent` no longer
carries the tree queries the bundle read, and the bundle read them unguarded, on the path every
prompt render takes:

```js
// index.js, before this round
return ctx.agents.roots().some((root) => root.id === agent.id)
```

`AgentRegistry.roots()` was removed in dsh 0.2.1-rc.3 (`docs/upgrade-guide/v0.2.1-rc.3/
subagent-runtime-ownership`), together with `AgentRegistry.isOwnedBy()` and the owner argument of
`enter()`. The removal is silent: the method is simply gone from the class, so the call above
raises `TypeError: ctx.agents.roots is not a function` the first time a prompt is assembled.

The call is on the prompt path, and the host always names the agent in that context
(`assembleContextFor(agent)` returns `{ agent, session, scope: agent }`), so the "no agent named"
branch is never taken: every render of every session raised, and a session could not start.

Three more reads in the bundle named surfaces the host has removed, each with its own silent
consequence:

| the read | removed in | what the host offers instead | the silent consequence |
| --- | --- | --- | --- |
| `ctx.agents.roots()` | dsh 0.2.1-rc.3 | `ctx.subagents.rootOf(agent)` | the crash above |
| `ctx.agents.isOwnedBy(id, owner)` | dsh 0.2.1-rc.3 | `session.header.parentSession` | the board's owner was never found: the call sat in a `try/catch`, so it answered `false` for every pair and the board's authority was never resolved |
| `subagents.listChildren(id, signal)` | dsh 0.2.1-rc.2 | `subagents.listDescendants(id, signal)` | `swarm_child` listed nothing, and `steer`/`stop` refused every target as "not there" |
| `tools.schemas(scope)` | dsh 0.2.3-alpha.4 | `tools.getAll(scope)` | the capability block in every prompt reported no tools at all |
| `agentTeams.tryMembership(agent)` | dsh 0.2.1-rc.2 | `agentTeams.isEnabled(agent)` | the board read was refused for every session: no session was a "team member" |

The bundle declared no dsh requirement, so the host's compatibility preflight had nothing to
check and loaded it silently; the failure arrived at runtime, in the path that assembles a
prompt.

## R-28-1 — the bundle reads only surfaces the installed host has

**Requirement.** Every host read in the bundle must name a surface the installed host carries,
and the bundle must still load and still ship a prompt on a host that lacks one of them.

**The reads, after this round.**

| the bundle needed | it reads | when the host lacks it |
| --- | --- | --- |
| the tree root of an agent | `ctx.subagents.rootOf(agent)` | the agent registry's own live agents, filtered by `session.header.origin !== 'subagent'` |
| the creator of an agent | `agent.session.header.parentSession`, resolved through `ctx.agents.get(id)` | no creator: the lineage ends there |
| the child lanes of a session | `ctx.subagents.listDescendants(id, signal)`, the rows one edge from the session | — |
| the tools a session can call | `ctx.tools.getAll(scope)` | — |
| whether a session is in a team | `ctx.agentTeams.isEnabled(agent)` | — |

**Check.** `test/swarm-tools.test.mjs` runs the tools against a host that carries exactly the
installed host's surfaces, and against the previous generation's surfaces, and asserts the
answers each produces.

## R-28-2 — the prompt assembly runs on the installed host

**Requirement.** The bundle must assemble a Coordinator prompt and a worker prompt on the
installed host, without raising.

**Check.** The installed host's own `AgentRegistry` class and the host's own cordis runtime are
loaded from the packed container, the bundle is applied to a real context built from them, and
the prompt section is rendered for three agents: the Coordinator, a delegated worker, and a
delegated worker the host cannot place. The check lives in `test/host-runtime.test.mjs`; it is
skipped, and says so, on a machine with no installed host.

## R-28-3 — the bundle declares the host it runs on

**Requirement.** The bundle's manifest must name the dsh versions it supports, so the host's
compatibility preflight refuses a bundle it cannot run instead of loading it and failing later.

**Check.** `package.json` carries `engines.dsh`, and the host's own preflight
(`evaluatePluginCompatibility`) accepts the running version against it.

## Close (2026-12-13)

- R-28-1 met: the five reads name the installed host's surfaces; the fallbacks are reached only
  when a host lacks the service, and each one is exercised by the suite.
- R-28-2 met: the check runs against the installed host's own runtime and its own
  `AgentRegistry` class; the Coordinator prompt, the worker prompt and the stale worker's
  prompt are three different answers, and none of them raises.
- R-28-3 met: `engines.dsh` names the running version as its lower bound, and the host's own
  preflight accepts it.
- Residual: the bundle still answers the previous generation's surfaces where they are present,
  so a host on 0.2.x keeps working; the reads it makes there are the ones this round removed.
