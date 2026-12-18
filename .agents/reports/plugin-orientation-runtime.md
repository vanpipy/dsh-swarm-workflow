# Plugin orientation — runtime implementation

Scope: `index.js` (1890 lines), `client.js`, `package.json`, `cordis.patch.yml`.
Out of scope by instruction: the shipped markdown prose (`prompt-overlay.md`, `swarm-prompt.md`, `runtime-note.md`, `skills/**`) and `docs/validation/**`. Every claim below is a code-reading result; where a fact could only be confirmed by reading an out-of-scope markdown file, it is marked **not verified**.

## Summary

`dsh-swarm-workflow` is a host-half plugin (Cordis-shaped) whose entire runtime behaviour is "compose a prompt, register a catalog, pass three host primitives through". At apply time it registers (a) one system-prompt section, `swarm-workflow:swarm`, rendered on every prompt assembly, which composes either a Coordinator view or a Worker view out of the bundled markdown; (b) ten skills in the host's skill catalog — the `swarm-engineering` skill plus nine `swarm-craft-*` files — each registered with the runtime-note block written for the `skill` audience prepended to the file's own body; (c) three thin pass-through tools, `swarm_worktree`, `swarm_task` and `swarm_child`, each bound to one host service and registered only when that service (and the tool registry) actually resolve; and (d) one `/swarm` command that prints the same live capability block the prompt carries. Nothing is registered optimistically: the prompt states only the surfaces the live tool registry proves, a bullet whose required tool is missing is dropped *and the tool is named as absent*, and a registry that cannot be probed yields an explicit "not probed" block instead of a silent filter. The client half adds nothing to the model — it renders the `swarm_task` board call and a composer-dock glyph.

---

## R1 — What the plugin is and how it loads

### Export shape

| Fact | Citation |
|---|---|
| The bundle's host half exports two names: the service list it needs and its `apply` function | `index.js:51` `export const inject = ['systemPrompt', 'agents', 'skills']` · `index.js:1634` `export function apply(ctx)` |
| The tool registry and the command registry are deliberately **not** declared — they are fetched defensively | `index.js:36-40` ("The tool registry and the command registry are NOT declared here… A declared service that the host lacks would take the whole plugin down instead of one feature.") |
| The three primitive backends are optional in the same way and are *waited for*, not declared | `index.js:41-49` |
| Package entry points: the host half at `.`, the client half at `./client`, plus the markdown/skills as subpath exports | `package.json:7-16` |
| The bundle inserts one row into the host's plugin registry | `cordis.patch.yml:1-3` (`id: swarm-workflow`, `name: 'dsh-swarm-workflow'`) |
| The client half is wired by the host through the `dsh.client` block, not by the patch row | `package.json:22-29` (`platform: web`, `immediately: true`, `inject: ["@deepseek-ai/dsh-client-ui-conversation"]`) |
| The client half loads itself through the host's client module loader | `client.js:24` `window.__ModuleLoader__.load({ id: 'dsh-swarm-workflow', factory(require) {…} })` |

### Contributions to a session, and the mechanism of each

1. **A system-prompt section** — `index.js:1800-1803`:
   `ctx.effect(() => ctx.systemPrompt.section({ name: 'swarm-workflow:swarm', order: SECTION_ORDER, interpolate: false, text: (context) => {…} }))`.
   `SECTION_ORDER = 8000` (`index.js:54`) places it after the tool sections and before the deliverable references. `interpolate: false` means the host does not template the text; the plugin substitutes its own marker itself (`index.js:954-958`).
2. **Ten skills in the catalog** — `index.js:1678-1690` (`ctx.skills.register(definition)`, disposer kept) driven by `syncSkills()` at `index.js:1713-1756`. The registered `content` is the runtime note's `skill`-scoped blocks **plus** the file body (`index.js:1738-1741`); the description is `HOST_NOTE + parsed.description` (`index.js:1748`); `source: 'dsh-swarm-workflow'` (`index.js:1750`); `whenToUse` is the bundle's own for the main skill and the file's own (or a default) for a craft file (`index.js:1751-1753`). The catalog is rebuilt whenever any of the ten files changes on disk (`index.js:1723-1734`, stamp over file mtime+size), and the previous registrations are disposed first (`index.js:1735-1737`). One refused skill does not stop the others (`index.js:1686-1689`) and is retried on the next pass (`index.js:1700-1702`, `index.js:1731`).
3. **Three pass-through tools** — `index.js:1779-1798` (see R5).
4. **The `/swarm` command** — `index.js:1889` → `registerCommand` at `index.js:1846-1888` (see R6).
5. **Client-side UI (not model-facing)** — `client.js:138-144` registers two slot entries: a tool view keyed by the wire tool name `swarm_task` (`ctx.slots.inject('tool.call.toolview', …)` → `ctx.slots.register({ name: 'tool.call.toolview', key: 'swarm_task' }, SwarmBoardCard)`) and the composer-dock glyph (`ctx.slots.inject('conversation.composer.dock', …)` → `ctx.slots.register({ name: 'conversation.composer.dock', id: 'swarm-workflow', order: 5, label: 'Swarm' }, SwarmDockEntry)`). The card renders the tool call's own arguments and returned text; the board's live state is deliberately not read here (`client.js:19-22`).
6. **Plugin registry row** — `cordis.patch.yml:1-3`.

`ctx.agents` is used for exactly two things: deciding whether an assembly is the Coordinator (`index.js:738`) and walking a lane's lineage to find its owner (`index.js:1264-1279`).

---

## R2 — How a prompt is composed

### The three views

**Coordinator** — `composeCoordinatorPrompt` (`index.js:669-676`). Three parts, in order:
1. the runtime-note blocks scoped `coordinator` (`noteBlocks(resolveNote(input.note), 'coordinator')`, `index.js:671`);
2. the **whole** global execution policy (`index.js:672`, `PROMPT_OVERLAY`);
3. the **whole** delegation briefing (`index.js:673`, `SWARM_BRIEF`).
Nothing in the bundle is withheld from it.

**Worker** — `composeWorkerPrompt` (`index.js:688-708`). Four parts, in order:
1. the runtime-note blocks scoped `worker` (`index.js:702`);
2. the policy **cut at the heading `12. Swarm Orchestration`** — `extractUntil(overlay, WORKER_OVERLAY_CUT)` (`index.js:691`; the cut constant is `index.js:100`, "Section 12 is the Coordinator's operating manual… it stays with the Coordinator");
3. the *skill-numbering note* (`index.js:704`, built by `skillNumberingNote` at `index.js:541-568`) — one sentence saying which document each section number belongs to, because the policy's §8 and the skill's §8 are different sections (`index.js:499-507`, `SKILL_SECTION_LABEL = 'Skill §'` at `index.js:508`);
4. the three skill sections a lane cannot infer from its assignment — `WORKER_SKILL_SECTIONS = ['8. Assignment and Reporting Contract', '12. Requirement Matching', '13. Requirement Handover']` (`index.js:111-115`), each extracted verbatim from `skills/swarm-engineering/swarm-engineering.md` (`index.js:692-700`) and re-labelled `## Skill §8. …` by `labelSkillSection` (`index.js:518-530`).
The delegation briefing is **not** in the worker view, and the Coordinator's manual (§12 of the policy) is cut away.

**Skill** — not a prompt section but a catalog entry: the skill's registered content is the runtime-note's `skill`-scoped blocks joined with the file's own body (`index.js:1738-1741`), so the host facts the shipped text cannot state travel with the skill itself.

### How host-specific facts reach the prompt

* They live in `runtime-note.md`, split into blocks by scope markers `<!-- swarm:note coordinator -->`, `<!-- swarm:note worker -->`, `<!-- swarm:note skill -->` — `NOTE_MARKER` at `index.js:123`, parser `parseRuntimeNote` at `index.js:391-408`, selector `noteBlocks` at `index.js:576-581`. A prompt ships only the blocks of its audience; text before the first marker is dropped on purpose (`index.js:385-387`).
* Craft-file paths inside the note are substituted with the absolute path of the copy that ships with this bundle (`resolveNote` at `index.js:631-639`, `bundlePath` at `index.js:601-603`); a craft file that is missing becomes the visible sentence "**the file `x` is missing from this bundle**" (`bundlePointer` at `index.js:613-620`), and an unknown token is left as-is so the gap shows in the prompt (`index.js:635-636`).
* The live capability block is generated from the **host's tool registry**, not from a static list — see R6.
* Files are re-read when they change on disk (`readText` with an mtime+size stamp, `index.js:323-342`), so a bundle edit is live in the next prompt without re-applying the plugin.

### How a missing host surface is handled — three distinct behaviours

1. **A bullet whose required tool is missing is dropped, and the tool is named.** The shipped text carries `<!-- swarm:requires … -->` markers (`REQUIRE_MARKER` at `index.js:162`); a line survives only if every marker on it is satisfied (`isLineSatisfied` at `index.js:905-919`: `,` = all required, `|` = one of). Unparsable markers are treated as unsatisfied (`index.js:908`). The dropped tool is then listed by name in the capability block's "Absent in this session" line (`index.js:827-841`), and a tool named by a marker but missing from the registry is added to that list even if it is not one of the probed groups (`index.js:834-836`).
2. **If the registry cannot be probed, nothing is filtered and the block says so.** `probeToolNames` returns `undefined` when the registry is missing (`index.js:771`) or when it yields zero names — "An empty registry is not a working registry" (`index.js:793-796`). `renderPrompt` then skips gating entirely (`index.js:935`, `index.js:937`) and the block is headed "**Host capabilities — not probed**" with the sentence "Nothing was filtered out: every bullet is kept" (`index.js:814-820`).
3. **A section the bundle no longer carries is named, not silently empty.** `missingSectionNotice` (`index.js:651-658`) names the file and the section and says where to look instead (`index.js:697-699` for skill sections, `index.js:703` for the policy cut).

### Where the capability block is substituted

`renderPrompt` (`index.js:932-959`) replaces the marker line `<!-- swarm:capabilities -->` (`CAPABILITY_MARKER` at `index.js:139`) with the generated block (`index.js:954-956`); when the marker is absent from the composed text, the block is **appended** instead (`index.js:956-958`). The marker text itself is stripped from the rendered prompt (`REQUIRE_MARKER_STRIP`, `index.js:173`, applied at `index.js:945`).

### Which view is chosen

`isCoordinator` (`index.js:732-739`): an assembly that names no agent is the session's own prompt and is therefore the Coordinator (`index.js:736-737`); otherwise the agent must be one of `ctx.agents.roots()` (`index.js:738`) — a delegated worker is owned by its parent and is not a root.

---

## R5 — The three primitives

Every one is a thin pass-through that keeps no state of its own (`index.js:1190-1200`) and requires the calling agent, so a lane acts on its own behalf and never on somebody else's (`index.js:1195-1196`; `callingAgent` at `index.js:1136-1139`, refusal at `index.js:1360-1361`, `1454-1455`, `1545-1546`).

| tool | actions / params | backing host service | registration gate |
|---|---|---|---|
| `swarm_worktree` | no action; params `name` (branch+checkout name, must not exist), `from` (revision, defaults to HEAD) — `index.js:1330-1341` | `worktrees` — `SWARM_TOOL_SERVICES` `index.js:979-983`; `worktrees.create(agent, request, exec.signal)` `index.js:1367` | `registerWhenAvailable(ctx, ['tools', 'worktrees'], …)` `index.js:1782`; the tool is registered only when the registry **and** the service resolve |
| `swarm_task` | `action` ∈ `list`\|`get`\|`claim`\|`complete`\|`release` (`index.js:1393-1397`); `task_id` (required for every action except `list`, `index.js:1398`), `expected_revision` (required for every mutating action, `index.js:1484-1487`) | `agentTeams` — `index.js:981`; `teams.listTasks` / `getTask` / `updateTask` `index.js:1464`, `1478`, `1494` | `registerWhenAvailable(ctx, ['tools', 'agentTeams'], …)` `index.js:1782` |
| `swarm_child` | `action` ∈ `list`\|`steer`\|`stop` (`index.js:1512-1516`); `target` (child session id, required for steer/stop, `index.js:1564-1567`), `message` (required for steer, `index.js:1581-1584`) | `subagents` — `index.js:982`; `subagents.listChildren` / `sendMessage` / `interrupt` `index.js:1551`, `1590`, `1598` | `registerWhenAvailable(ctx, ['tools', 'subagents'], …)` `index.js:1782` |

### The gate, precisely

`registerWhenAvailable(ctx, services, name, register)` — `index.js:1037-1054`:

* When the host offers `ctx.inject`, the registration is bound to a **child fiber** (`index.js:1046-1049`): `inject.call(ctx, wanted, fiber)` with `wanted = ['tools', <backing service>]`. The fiber's effect runs `register(childCtx)` the moment the host resolves all of them (`index.js:1047`). A host that provides the service later still gets the primitive; a host that never provides it never gets it.
* The **tool registry is waited for, not sampled** (`index.js:1020-1026`): "A service is read strictly: one whose provider is still loading reads as absent. A cold boot that sampled the registry once would therefore read it as absent, skip the whole registration, and drop every primitive for the session without a word."
* Without `ctx.inject` (older host) the behaviour degrades to a one-shot sample: register now if every service is already present, otherwise do nothing and never retry (`index.js:1052-1053`).
* The definitions themselves are built for every host and never filter on availability (`buildSwarmToolDefinitions`, `index.js:1204`, `index.js:1609`); the *snapshot* helper `buildSwarmTools` (`index.js:1623-1628`) is the filter, and it exists for probes/tests, not for the plugin itself (`index.js:1613-1622`).
* Inside `execute`, the service is re-fetched from the plugin context and its absence becomes an explicit error, not a crash: `requireWorktrees` (`index.js:1209-1215`), `requireTeams` (`index.js:1221-1227`), `requireSubagents` (`index.js:1233-1239`).

### Behavioural details worth knowing

* `swarm_task` **refuses to delete** a task, even though a caller could pass it (`index.js:1457-1459`): "a task that is no longer needed is released, not deleted."
* `swarm_task` is the only primitive with an **authority model**. A team member reads and writes the board as itself (`index.js:1294-1295`). A session outside the team reads it **read-only through the nearest ancestor the team service recognises as a member** (`boardAuthority` at `index.js:1293-1327`, `relayed: true` in the result at `index.js:1468`/`1482`), and if no ancestor is a member the read is refused rather than guessed (`index.js:1326`) — explicitly to avoid reading another team's board (`index.js:1296-1299`). Mutating actions require a real membership and are refused otherwise (`index.js:1488-1491`).
* `swarm_task` projects every field to the declared output type so the host never refuses the result (`projectTask` at `index.js:1174-1187`, `textOrEmpty` at `index.js:1152-1154`).
* `swarm_child` refuses to steer a child whose `mode` is not `continuable` (`index.js:1585-1587`) and refuses a `stop` for a target that is not a live child — "The host treats an absent target as an accepted no-op, so this must not look like a successful stop" (`index.js:1574-1579`).
* `swarm_worktree` treats a checkout with no path as a failure, not an empty success (`index.js:1375-1377`).

---

## R6 — `/swarm` and the live capability block

### Registration

`registerCommand` (`index.js:1846-1888`) is bound to the host's `commands` service exactly like the primitives: `registerWhenAvailable(ctx, 'commands', 'swarm-command', registerCommand)` (`index.js:1889`). The command is registered as `{ name: 'swarm', description: …, input: { hint: 'swarm' }, handler }` (`index.js:1850-1871`). A host that refuses it leaves it unregistered, reports the refusal, and the prompt asks for it again on the next render (`index.js:1877-1887`, `index.js:1815`).

The prompt advertises `/swarm` **only once it is registered**: `options.command = commandRegistered` (`index.js:1819`), and the block prints the `/swarm` line only when that flag is true (`index.js:842-844`).

### What it prints

The handler (`index.js:1854-1870`):
* probes the registry **for the invoking agent** (`probeToolNames(ctx, { agent: invocation.agent })`, `index.js:1855`) — the same probe the prompt uses;
* if there is no registry at all, returns an **error** result: "The swarm workflow is active, but this host exposes no tool registry to probe." (`index.js:1856-1858`);
* otherwise prints the same `capabilityBlock` the prompt shows, plus a closing paragraph naming the `swarm-engineering` skill and the absolute path of every craft file (`index.js:1865-1868`).

### How the capability block is generated

`capabilityBlock(names, options)` — `index.js:813-853`. Source of truth: the **live host tool registry**.

1. `probeToolNames(ctx, context)` (`index.js:769-799`) calls `tools.schemas(scope)` for the assembly's agent scope, falling back to `tools.schemas()` when no scope resolves or the scoped call fails (`index.js:780-792`). The registry accessor itself is fetched defensively (`toolService` at `index.js:746-758`: `ctx.tools` first, then `ctx.get('tools')`).
2. Results are cached per scope for `CAPABILITY_TTL_MS = 5000` ms (`index.js:225`, `index.js:776-778`).
3. An empty registry is treated as **no probe** (`index.js:793-796`), which is what makes the "not probed" block reachable.
4. The block groups the surfaces by the groups in `CAPABILITY_GROUPS` (`index.js:237-303`), lists the present ones per group (`index.js:823-826`), lists the **absent** ones with the line "**Absent in this session:** … — not in this agent's registry; do not plan around these." (`index.js:839-841`), adds any marker-referenced tool that is missing (`index.js:834-836`), optionally the `/swarm` line (`index.js:842-844`), and closes with the registry's own count (`index.js:845`).
5. Substituted into the composed prompt at `index.js:954-958`.

`CAPABILITY_GROUPS` holds the **host's** surfaces only (the delegation, roster, board, goal, jobs, reminders, coordination and model-listing groups) — the tools this bundle adds are not in it, and the comment at `index.js:304-307` says why: "the tools this bundle adds are named by the prompt bullets that mention them, and a bullet is kept only when its tool is registered, so the block never advertises a primitive that this host cannot call."

---

## Validation performed

`npm test` was **not** run (prohibited by the assignment). Instead the module's exported functions were executed under the runtime the artifact actually ships on — **Node v24.21.0** (`C:\Users\leroy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node`), cwd = the bundle directory, import via `file:///<cwd>/index.js` — with a synthetic registry, a synthetic runtime note and a synthetic policy. No file was created, modified or deleted by the run.

| # | What was executed | Result (actual output) | Claim it re-derives |
|---|---|---|---|
| A | `capabilityBlock(['subagent','subagent_fork','todo_write','ask_user_question'], { command: true, referenced: ['spawn_teammate','subagent'] })` | `## Host capabilities — probed live`; Delegation group lists `subagent`·`subagent_fork`; Coordination group lists `todo_write`·`ask_user_question`; one `Absent in this session:` line naming `workflow`, `spawn_teammate`, `list_agents` … `list_subagent_models`; a `- **/swarm**` line; `Tools this agent's registry lists: 4` | R6 — grouping, absent list, `/swarm` line, count (`index.js:813-853`) |
| B | `capabilityBlock(undefined)` | `## Host capabilities — not probed` | R2 — an unprobeable registry is announced, not silently treated as empty (`index.js:814-820`) |
| C | `renderPrompt(<4 bullets with swarm:requires markers>, ['subagent'])` | the bullet requiring `spawn_teammate` was **dropped**; the plain bullet survived; `subagent\|workflow` survived (`subagent` present); `subagent,todo_write` was **dropped** (`todo_write` absent); marker text stripped | R2 — gating semantics `,`=all / `\|`=one (`index.js:905-919`) |
| D | `extractUntil(policy, '12. Swarm Orchestration')` | `"## 11. Eleven\nbody\n"` — §12 and §13 cut away | R2 — the worker cut (`index.js:691`, `index.js:100`) |
| E | `buildSwarmToolDefinitions(fakeCtx)` | `swarm_worktree \| params ["name","from"] \| actions null`; `swarm_task \| params ["action","task_id","expected_revision"] \| actions ["list","get","claim","complete","release"]`; `swarm_child \| params ["action","target","message"] \| actions ["list","steer","stop"]` | R5 — the three schemas as the registry sees them |
| F | `parseRuntimeNote(<synthetic note>)` | `[["coordinator"],["worker"],["skill"]]` | R2 — note scoping (`index.js:391-408`) |
| G | `composeWorkerPrompt({note, overlay, skill, names:['subagent']})` | output contains `## 11. Eleven` (policy up to the cut), the skill-numbering note ("…it stops before section 12 (Swarm Orchestration)…"), `## Skill §8. Assignment and Reporting Contract`, two `missingSectionNotice` lines for the skill sections the synthetic file does not carry, and the appended capability block | R2 — worker assembly, the `Skill §` relabel, the missing-section notice, and the append fallback (`index.js:957`) |

Every mechanism claimed above therefore has a second, independent derivation: the source line **and** an execution of the exported function.

---

## Not covered / unverified

* **Where the `<!-- swarm:capabilities -->` marker physically lives** (`index.js:139`) — `runtime-note.md` is out of scope for this lane. The code substitutes it wherever it appears in the composed text and appends the block when it does not (proven by run G), but which file carries the marker is **not verified**.
* **The content of the three composed views** — `prompt-overlay.md`, `swarm-prompt.md`, `runtime-note.md` and `skills/**` were not read. The *mechanics* of composition are verified; the resulting prose is not.
* **The host's own contract** for `ctx.systemPrompt.section`, `ctx.skills.register`, `ctx.inject`, `ctx.effect`, `ctx.agents.roots/get/list/isOwnedBy`, `tools.schemas/register`, `commands.register` — those live in the DSH packages and were not read. The plugin's *use* of them is cited; the host's guarantee is not.
* **`docs/host-adaptation.json` / `docs/host-adaptation.md`** — not read; the cross-repo checker that guards the adapted passages was not inspected or run.
* **The client half's host contracts** (`dsh-client-ui-renderer`, `dsh-client-ui-tool`, `dsh-cordis-client-runner`) — cited only as `client.js`'s own comments claim; not verified against the host packages. The two `ctx.slots.register` calls and the module-loader call are verified from `client.js` itself.
* **The registry of the `dsh` bundle / plugin-market wiring** — `package.json` and `cordis.patch.yml` were read in full; the host's plugin loader that consumes them was not.
* **Minor drift found while reading (reported, not fixed — read-only lane):** `client.js:10` cites "the board tool, `index.js:1237`"; in the current `index.js` the `swarm_task` definition is at `index.js:1387`. The cited line no longer holds the claim. Comment-only; no behaviour depends on it.
