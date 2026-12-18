# The consistency-audit fix round (2026-12-06)

The tool audit (`tool-consistency-orthogonality-audit.md`) found nine consistency findings (C1–C9) and six
orthogonality findings (O1–O6). The user read the report and chose to fix **all** of them, with two decisions:

| Decision | The answer | What it changes |
|---|---|---|
| which board surface an agent should use | `swarm_task` is the authoritative board interface; the host's `team_task_*` tools stay the native teammate's surface | O1 gets a stated precedence instead of two equal surfaces |
| who may read the graph | a **lane may read** it to see what its own work covers and what waits for it; the decisions — promoting a discovery, setting the plan — belong to the **Coordinator** | C3 gets a worker-visible bullet; the graph's description says the same |

## What was fixed, and how each fix is proved

Every fix has a check that can fail. The failure proof is the mutation that turns that check red; each mutation was
applied, the suite was run, the failing check was recorded, and the file was reverted.

| Finding | The change | The check | The failure proof |
|---|---|---|---|
| **C1** the same board field had two names in one session | `projectTask` publishes `ownerName` beside `owner` (`index.js:1202-1203`) | `swarm_task publishes the owner under the host name too` | `ownerName: textOrEmpty(task.ownerName)` → `ownerName: ''` ⇒ **1 check failed** |
| **C2** "ready" meant two things | the module's `frontier` states the board's own rule in `result.readyMeaning` (`ops.mjs:695-696`); the code was already right — the note was the liar | `the frontier states the rule the board applies` | the rule text → "every blocker is completed or absent" ⇒ **1 check failed** |
| **C3** the registered surface ≠ the documented surface for workers | `runtime-note.md` gained a worker bullet for `swarm_graph`; the Coordinator's bullet and the tool's own description now say that a lane may read it and that the decisions stay with the Coordinator | `test/host-surface.test.mjs` + `test/render-prompt.test.mjs` keep the note's surface list and the exemption list to one set | the note and the exemption list are compared on every run — a bullet added to one and not the other fails the suite |
| **C4** the selector is named three ways | not changed: `action` / `op` / none is each the right word for its own tool, and renaming would cost more than it buys | — | — |
| **C5** the board list was an unpaged subset | `swarm_task` gained the host's own filters (`status`, `owner`, `ready`) and the paging (`cursor`, `limit`, `nextCursor`) | 13 new checks in `test/swarm-tools.test.mjs` (filters, paging, the rendered `nextCursor`, the two refusals) | `task.status === status` → `true` ⇒ **1 check failed** |
| **C6** the graph's output schema was loose | the answer declares eleven keys, `degradationChecks` is a list of `{check, ok, detail}`, and `resultKeys` names the payload's keys | `the graph tool declares every key it answers with`, `the graph tool declares its degradation checks as a check list` | `? answer.resultKeys` → `? []` ⇒ **1 check failed** |
| **C7** the authority model was visible in one tool only | the graph answer publishes `relayed` and `authority`, read through the same `boardAuthority` relay | `the graph tool says who the board was read under`, `the graph says the board was read through an ancestor` | `relayed = relay.relayed === true` → `false` ⇒ **1 check failed**; `authorityName = textOrEmpty(relay.authority.id)` → `''` ⇒ **2 checks failed** |
| **C8** the `delete` refusal is dead code | not changed: the plugin does not delete, and the host's own tool is the one that does. Moving the refusal would put a policy where nobody reads it | — | — |
| **C9** `swarm_worktree` is the odd shape | not changed: a worktree is a different kind of action (no selector, one outcome) and the shape is honest about it | — | — |
| **O1** two board surfaces, no precedence | the note and the README now state that `swarm_task` is the authoritative board interface and that the host's `team_task_*` tools are the native teammate's surface | the note's text is checked by the suite | — |
| **O2** the graph was gated on the board service it only partly needs | `SWARM_TOOL_SERVICES.agents_graph` is now `'tools'`; the registration loop waits for the registry alone (`index.js:2050-2054`); the board's absence is reported as degradation | `a host without the board service still builds the graph tool` + the gating scenarios B, C, D | `swarm_graph: 'tools'` → `'agentTeams'` ⇒ **4 checks failed** |
| **O3** the graph and the worktree do not fit together | the note, the tool's description and the README say the corpus is the workspace's own `.agents/`, and `root` names the checkout to read | the note is checked by the suite | — |
| **O4** the board was read into two shapes | the module reads `description` and falls back to `text`, so one shape works either way (`derive.mjs`) | the derive suite derives against a board in both shapes | — |
| **O5** one edge type, two kinds of dependency | not changed: `depends_on` carries the board's fact and the prose inference, distinguished by `derived.rule` and the endpoints, and `critical_path` reports which source it used | `the critical path says which source it used` | — |
| **O6** the plugin cannot create a task | not changed: the host's `team_task_create` does it, and the note says so | — | — |

## The two test expectations that had to change

The first run after the edits failed exactly eight checks, and every one of them was an expectation of the **old**
registration rule rather than a defect in the new code:

- `test/swarm-tools.test.mjs` — "a host without the teams service has no board tool" and "…without the subagents
  service has no child tool" counted *all* the tools. They now assert the **specific** tool's absence by name, which
  is what they were always about.
- `test/gating.test.mjs` — scenarios B, C and D expected an empty registration when no host service arrives. The
  graph now registers on the tool registry alone, so the scenarios were renamed and re-valued: B "only the graph
  registers before the other services arrive", C `['swarm_graph', 'swarm_task']`, D "no service leaves the graph as
  the only primitive".

## Verification

| Check | Result |
|---|---|
| `node test/run.mjs` | **843 checks**, 11 suites, 0 failures, exit 0 (render-prompt 161, method 179, swarm-tools 107, swarm-graph 65, gating 121, verbatim 46, skill-stamp 108, encoding 5, capability-probe 22, client-registration 10, host-surface 19) |
| `node tools/check-policy.mjs --self` | `RESULT: CLEAN` — 24 recorded sections, 0 drifted, 0 not comparable, canonical pinned at `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` |
| the seven mutations | each one turns its own check red and nothing else; every file was reverted and the suite re-run green |

The suite grew from 821 to 843 checks: 22 new checks for the filters, the paging, the authority disclosure, the
registration rule and the readiness rule, minus the two count-based expectations that were replaced by name-based
ones.

## What this round did not do

- It did not touch the user's canonical text at `D:\project\lazible-jcode\config`. The exemption list in
  `prompt-overlay.md` still names `swarm_task`, `swarm_child` and `swarm_worktree` and not `swarm_graph`, which is
  consistent: the graph is a read of the workspace's own artefacts, so it is charged to the read budget (the decision
  in `.agents/decisions/2026-12-06-stage1-graph-tool-is-a-read.md`).
- It did not make the plugin able to create a task, and it did not make the plugin delete one.
- It did not change the graph's edge vocabulary or the design's node and edge model.
- It did not change `.agents/`: it stays a local record system, untracked and un-ignored, and whether it is committed
  is the user's call.

## The limit this round could not remove

The graph reads the corpus of the workspace it is pointed at. A lane that works in a fresh worktree has no corpus
unless the `root` parameter names the checkout that has one. That is a property of the records being local, not a
defect in the tool, and the tool now says so in its description, in the note and in the README rather than answering
"no workspace artefacts" as if the work had none.
