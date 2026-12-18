# Decision — the swarm primitives do not register on a cold boot (2026-11-24)

Work item: orientation of `dsh-swarm-workflow`. Requirement set: `.agents/requirements/orientation.md`.
Evidence: `.agents/reports/orientation-summary.md` §5.

## The situation

The plugin registers three pass-through tools (`swarm_worktree`, `swarm_task`, `swarm_child`) against
the host's `tools` registry. In the live desktop session the registry is reachable (`ctx.agentTeams`
and `ctx.subagents` are live; the native team and subagent tools all work), yet none of the three
primitives are present in the agent's tool registry.

## The options

**Option 1 — treat it as a host-side gap and stop there.**
The audit record already says the worktree service is not in this profile (correct behaviour) and
that "the live host has not confirmed the fix yet". Leaving the finding as a note keeps the
orientation scope clean.

**Option 2 — change the plugin so the registration waits for the `tools` service.**
Bind the registration to `tools` with the plugin's own `registerWhenAvailable` helper, exactly as the
three backend services are bound, and add a regression scenario to `test/gating.test.mjs`.

**Option 3 — rewrite the registration to sample lazily and re-check.**
More defensive, but it duplicates a mechanism the plugin already has and makes the registration order
harder to reason about.

## The choice

**Option 2 — and the patch is verified but *not applied* to the repository.**

- The mechanism was proven against the **real** host cordis extracted from the packed `app.asar`,
  driving the **real** `index.js`: the original registers nothing when the `tools` service is still
  loading at apply time (scenarios B and D), and the patched copy registers all three in every
  scenario.
- The patch is a small, local, behaviour-preserving change: a host with no `tools` service behaves
  exactly as before.
- It was **not applied** because the assignment was to understand the bundle, not to change it, and
  because the change touches the plugin's most load-bearing registration path.

## Why the harness never caught it

`test/lib/cordis-model.mjs` — and the suite run against the real host cordis — always has the
`tools` service present *before* `apply()` runs. The missing scenario is "the tools service is
provided by a bundle that is still loading", which is the shape of a real cold boot. Any fix should
land with that scenario in `test/gating.test.mjs`.

## Consequences to carry forward

- The 2026-11-10 re-review's item *"the live host has not confirmed the fix yet"* now has a named
  cause: the previous fix (`registerWhenAvailable` for the backend services) was necessary but not
  sufficient, because the tool registry itself was still sampled once.
- `swarm_worktree` remains absent on this profile for an unrelated and correct reason: the
  `worktrees` service is not installed here.
