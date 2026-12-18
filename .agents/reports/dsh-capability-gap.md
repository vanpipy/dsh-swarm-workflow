# DSH capability gap — investigation report

Work item: `dsh-capability-gap` (user request m04509: "根据dsh特性支持情况 补充对应的能力 请先调查一下" — per what DSH actually supports, add matching capabilities to the plugin; investigate first).

Requirement set: `.agents/requirements/dsh-capability-gap.md` (C-01..C-08, AC-1..AC-7) — that file is authoritative for the requirement wording.
Board tasks: task-53 (lane A), task-54 (lane B), task-55 (lane C), task-56 (lane D), each with its own report file.

Status: **investigation in progress** — §1..§2 below are the Lead's own verified host facts; the lane sections are appended as the lanes report.

---

## 1. Scope, subject, and method

**Subject (what the plugin is)**: `D:\project\dsh-plugins\dsh-swarm-workflow` — the `dsh-swarm-workflow` DSH bundle, HEAD `0cd0087` (one commit ahead of `origin/main`; the ten-round campaign's fixes, not yet pushed). Its installed copy lives at `C:\Users\leroy\.dsh\profiles\desktop\node_modules\dsh-swarm-workflow` (GitHub tarball of `6a09345`, i.e. the pre-campaign-fix bytes).

**Host (what "DSH supports" means)**: `D:\software\dsh\resources\app.asar` — a **packed** Electron app archive (182,766,714 B). Container top level: `dsh/`, `node_modules/`, `lib/`, `renderer/`, `package.json`. Under `dsh/node_modules/@deepseek-ai/` live **307** first-party packages. `app.asar.unpacked\dsh\` holds sidecars only.

**Canonical (the user's own upstream text)**: `D:\project\lazible-jcode\config` @ `f301fe05eecf69b41913efe00b6f3a33b1c2af1b` — **read-only**, not touched by this work item.

**Method**: the host ships no source tree on disk, so the host's own code was read out of the packed archive with the bundle's existing reader (`test/lib/asar.mjs` → `readAsarHeader` / `extractAsarTree`). A package map (307 rows: name, version, description, manifest keys, file count) was produced first at `%TEMP%\dsh-host-inventory.json` — a **map, not evidence**; every claim below is anchored to a `file:line` in the extracted host source.

**Boundaries**: no commit, no push, no network, no new dependency. The canonical repo, the installed copy and the bundle's shipped files are read-only for this work item. The only writes are this report, the four lane reports, and the board/ledger records.

---

## 2. Host capability inventory (Lead-verified)

Each row: host package → what it provides → the evidence. `dsh/node_modules/@deepseek-ai/<pkg>/` is abbreviated `<pkg>`.

### 2.1 What a plugin package may declare (`<dsh-package-manifest>`, README.md:30-57)

| Field | Meaning | Evidence |
| --- | --- | --- |
| `dsh.manifestVersion` | manifest format id; the shipped value is `1` | `<dsh-package-manifest>/README.md:30-57` |
| `dsh.bundle.patch` | one patch path, or an **ordered list** of patch paths relative to the package root; the launcher applies the list **in order as one bundle layer** | same |
| `dsh.client` | client manifest, e.g. `{ platform: 'web' }` (plus `inject`, `immediately`, `external`) | same; client semantics in §2.4 |
| `engines.dsh` | SemVer range the host requires | same |
| localized meta | display title / description / icon (icon from `package.json.icon` or an exported `<specifier>/icon`) | same |

Optional fields are **not defaulted** by the readers — a bundle that omits them simply has none.

**The swarm bundle's manifest today** (`package.json`, 30 lines): `dsh` = `{ "bundle": { "patch": "./cordis.patch.yml" }, "client": { "platform": "web", "immediately": true, "inject": ["@deepseek-ai/dsh-client-ui-conversation"] } }`. It declares **no** `manifestVersion`, **no** `engines.dsh`, and **no** localized display title/description. Its `cordis.patch.yml` is a single `insert` row (`id: swarm-workflow`, `name: 'dsh-swarm-workflow'`).

### 2.2 What a plugin may contribute to the system prompt (`<dsh-system-prompt>`, README.md:54-86)

| Surface | Behaviour | Evidence |
| --- | --- | --- |
| `ctx.systemPrompt.section({name, order, text, interpolate})` | sections are concatenated by **ascending `order`**; equal orders are ordered by code-unit name of `name` | `<dsh-system-prompt>/README.md:54-86` |
| `ctx.systemPrompt.getSectionOrder(name)` | allocates a **centrally-owned** position, so a plugin need not guess a number | same |
| `ctx.systemPrompt.variable('name', () => text)` | registers a reusable variable resolved at assembly | same |
| `interpolate: false` | `{{…}}` is preserved literally | same |
| `complete: true` | the section becomes the whole prompt (more than one fails assembly) | same |
| `ctx.systemPrompt.getContextOrder(name)` | allocates a position for a **runtime-context contributor**: runtime context becomes *sourced user-role snapshots* | same |
| `ctx.systemPrompt.suppressRuntimeContext()` | suppresses runtime context | same |
| `system-prompt/assemble` waterfall | a listener may **mutate the emitted sections/tools list** — "a waterfall listener that mutates the list owns the determinism of what it emits" | same |

First-party orders: harness identity `-1000`, persona prefix `0`, harness source `10000`, Web surface `10100`, persona suffix `10200`. Scoped contributions (via `agent.ctx`) shadow same-named globals.

### 2.3 What a plugin may register for humans (`<dsh-commands>`, README.md:32-92)

`ctx.commands.register({ name, description, input?, handler, definitionId? })` — a lowercase name, a discovery description, an optional `input` hint, a handler; `definitionId` gives a stable plugin-namespaced identity. The handler runs **directly against the agent, without creating a model message**; it returns `{kind:'success'|'error', text}`. `input.attachments` declares composer images/files; admitted attachments arrive as one frozen `invocation.attachments` array. A plugin mounted beneath `agent.ctx` may declare a `commands` injection to register an **agent-scoped** command that shadows the global one for that agent. Every admitted run appends `command/run` + `command/done` to the receiving agent's session log. Duplicate names in one scope throw. Discovery is `list(agent)` / `find(agent, name)`. Command discovery, execution and UI output add **no model tokens**.

### 2.4 What a plugin may contribute to the browser (`<dsh-client-modules>`, README.md:34-46, 68-84)

A plugin package declares `dsh.client` with `platform: 'web'`, exports a `./client` bundle, and lists non-baseline module requests under `dsh.client.external`. The host half composes the boot graph and serves bundles under `/plugins`; the browser half loads them lazily — **running a bundle only registers a factory**; module side effects run at materialization. The Node half scans incrementally per package and reconciles dirty entries on a microtask flush. Revisions derive from `mtimeMs`/`ctimeMs`/size (not content hashes). HMR switches one changed row to its revisioned URL. Removing or replacing the bootstrap needs a page reload.

### 2.5 The host's own collaboration stack (the most decision-relevant surface)

| Host package | What it provides | Evidence |
| --- | --- | --- |
| `<dsh-experimental-agent-team>` | a session's **Lead**, named teammates, direct inbox messages, a durable **shared task board** with CAS revisions, dependencies, file write-scope hints, `waitForChange`, Lead-only `interrupt`; roster/tasks live in the Lead's session log as `team/member` / `team/task`; a browser projection `agentTeam` publishes roster + task views | `<dsh-experimental-agent-team>/README.md:12, 58-88, 126-152, 172-176` |
| `<dsh-experimental-agent-team-profile>` | the **bundle** that mounts the above: its `cordis.patch.yml` disables `tool-subagent-control`, `tool-subagent-list-agents`, `tool-subagent`, `tool-subagent-fork` and inserts the Team service, tools and UI; the UI shows the **member roster and shared task board** and opens teammate sessions | `<dsh-experimental-agent-team-profile>/README.md:12, 49, 61, 90-98`; `package.json:35-44` |
| `<dsh-experimental-tool-agent-team>` | the model-facing Team tool surface over `ctx.agentTeams` (scoped creation, roster, messaging, interruption, waiting, task board) | profile README:49, 90; inventory description "Scoped model-facing Agent Teams tools over ctx.agentTeams" |
| `<dsh-experimental-tool-worktree>` | model tool that creates and enters a new Git worktree | inventory; **not installed in the desktop profile** |
| `<dsh-experimental-auto-review>` | per-call **Auto review**: before each inner tool call the current agent's model classifies the pending action (low/medium/high) and allows or asks; `low+allow`, `medium+allow|deny`, `high+deny` only. It is a *permission* reviewer, not a reviewer of the agent's output; it ships **switched off** and is not in the desktop profile | `<dsh-experimental-auto-review>/README.md:12, 48, 87, 115-119` |
| `<dsh-tool-subagent-control>` | globally named `send_message`, `interrupt_agent`, `list_agents` over `ctx.subagents` continuations | inventory |
| `<dsh-tool-subagent>` / `<dsh-tool-workflow>` | the `subagent` delegation tool and the `workflow` orchestration tool | inventory |
| `<dsh-tool-ralph>` | a fresh-agent **Ralph loop** over the workflow and subagent seams | inventory |
| `<dsh-tool-session-query>` | workspace-authorized session history search, trace and event reads | inventory |
| `<dsh-tool-cordis>` | read-only **runtime API inspection** for plugin development | inventory |
| `<dsh-tool-goal>` | same-session goal tools with execution-time authority checks | inventory |
| `<dsh-tool-todo>` | `todo_write` over the event-sourced session log | inventory |
| `<dsh-tool-schedule>` | `schedule_create/list/update/delete` over `ctx.schedule` | inventory |
| `<dsh-tool-jobs>` | `job_output`, `job_list`, `job_kill` over the `ctx.jobs` registry | inventory |
| `<dsh-tool-present>` | explicit workspace file delivery | inventory |
| `<dsh-tool-ask-user>` | `ask_user_question` over `ctx.userQuestions` | inventory |
| `<dsh-tool-skill>` / `<dsh-tool-web>` / `<dsh-tool-fs*>` / `<dsh-tool-pwsh*>` / `<dsh-tool-terminal` / `<dsh-tool-working-directory` / `<dsh-tool-workspace-dependencies` | the rest of the model-facing tool set (27 tool packages in total) | inventory (307-package map) |

Team limits (validated at startup): `maxMembers` 16, `maxTasks` 256, `maxMessageBytes` 65,536, `disposalTimeoutMs` 5,000 — `<dsh-experimental-agent-team>/README.md:49-54`.

---

## 3. Lane findings (facts, each lane's own report is the evidence)

All four lanes reported. Thresholds: **A** verdict established · **B** target exhausted · **C** budget reached · **D** verdict established.

| Lane | Task | Report | Headline |
| --- | --- | --- | --- |
| A — host plugin API | task-53 | `.agents/reports/gap-a-host-plugin-api.md` | 8 registration kinds, each with the host package + `file:line` + the registration key. The manifest fields the launcher actually reads: `dsh.bundle.patch`, `dsh.client.platform`, `dsh.client.inject`, `dsh.client.immediately`, `engines.dsh` — **0 container hits** for `dsh.tools`/`dsh.commands`/`dsh.skills`/`dsh.prompt`: tools, commands, skills and prompt passages are registered in **code**, not declared in the manifest. There is **no settings-section registry**; a plugin declares its own `static Config` schema. |
| B — model tools + seams | task-54 | `.agents/reports/gap-b-model-tools-and-services.md` | **61** model-facing tools (47 live in the desktop profile, 14 not installed) and **18** durable service seams. The bundle's shipped text names **27** of the 61; **34 are never named, 20 of them live right now**. |
| C — client/Web surface | task-55 | `.agents/reports/gap-c-client-surface.md` | **22** client surfaces, **103** host-declared slot keys (single/list/keyed/chain × root/session/session-maybe), and **no** slot-declare API (0 hits over 81 packages) — a plugin may only fill existing keys. HMR reloads one rebuilt bundle in place; a page reload is needed only for bootstrap replace/remove, a host release change, or a dropped `/plugins/events` stream. |
| D — the bundle's footprint | task-56 | `.agents/reports/gap-d-bundle-footprint.md` | 27 plugin-side registrations/consumptions. `runtime-note.md`: 41 claims → **35 CONFIRMED, 0 OVERSTATED, 6 UNVERIFIABLE**. **16** host capability areas appear nowhere in the shipped text. |

Two findings that carry the synthesis:

- **The plugin is a thin, correct pass-through.** Lane D: 7 REGISTER + 2 DECLARE + 17 CONSUME + 1 OWN-FILE; it consumes five host services (agents, tools, worktrees, agentTeams, subagents) and **subscribes to no host event** — its only lifecycle hook is `ctx.effect` (`index.js:903`, `:1608`). The wiring is right; the **text** and the **client half** are behind.
- **The unnamed capabilities are one optional bundle away, and the host already carries those manifests** (Lane B): `dsh-experimental-terminal-bundle/cordis.patch.yml:9-19`, `dsh-experimental-ralph-bundle:8-16`, `dsh-experimental-session-search:8-14`, `dsh-experimental-auto-review:2-3`, `dsh-experimental-tool-worktree:3-5` — none enabled in the desktop profile. Availability is not decided by patch files alone: `dsh-desktop-host/package.json:23-25,33` pulls in jobs, schedule, workspace-dependencies and skill directly.

### 3.1 The host's own collaboration stack, and what the plugin already wraps

| Host seam / tool | Evidence | The plugin today |
| --- | --- | --- |
| `ctx.agentTeams` (roster, inbox, durable CAS task board, `waitForChange`) | `dsh-experimental-agent-team/lib/index.js:1452` (Lane D); service README:58-88 | **consumed**: `swarm_task` (`index.js:1237`) is the plugin's own board tool over this seam |
| `ctx.worktrees` | `dsh-experimental-worktree/lib/index.js:206` | **consumed**: `swarm_worktree` (`index.js:1181`, `:1217`) |
| `ctx.subagents` | `dsh-subagent` (Lane D) | **consumed**: `swarm_child` (`index.js:1356`) |
| `ctx.tools` | `dsh-tools/lib/index.js:2948` (Lane D) | registers its own three tools there |
| `ctx.systemPrompt` | `dsh-system-prompt/lib/index.js:253` | registers one section, `swarm-workflow:swarm`, order 8000 (`index.js:1650`) |
| `ctx.skills` | `dsh-skill/lib/index.js:132` | registers **ten** skills (`index.js:1530`, `:1592-1604`) |
| `ctx.commands` | `dsh-commands/lib/index.js:266` | registers one command, `/swarm` (`index.js:1700`) |
| host team UI (roster + read-only board) | `dsh-experimental-client-ui-agent-team` (Lane C §5 row 1) | **not used** |
| `tool.call.toolview` (a transcript card keyed by wire tool name) | `dsh-client-ui-tool/lib/client.js:2422-2430` | **not used** |
| `ctx.commands` agent-scoped commands, attachments, session-log events | `dsh-commands/README.md:32-92` | **not used** |
| `ctx.locale` (`locale.register`) | `dsh-client-locale/lib/client.js:1518-1525` | **not used** (the shipped `locale/*.json` are dead weight — Lane C F-03) |
| `ctx.systemPrompt.getContextOrder` (runtime-context snapshots) | `dsh-system-prompt/README.md:54-86` | **not needed**: the plugin already computes the capability block live at prompt assembly (`index.js:663`, TTL 5000 ms at `:223`) |

---

## 4. The gap table

Class **(a)** = already reachable by the agent through a host tool, so only the policy text needs to mention it · **(b)** = reachable by the plugin's own code through a service seam, so the plugin can implement it · **(c)** = not reachable without a host change. Every row carries its evidence and the bundle surface that would have to change (C-06, AC-1, AC-3).

### 4.1 Class (a) — reachable today through a host tool; the gap is in the shipped text

| # | Host capability | Host package / evidence | Live in this profile? | Bundle surface to change |
| --- | --- | --- | --- | --- |
| a1 | Reminder seam: `schedule_create`/`schedule_list`/`schedule_update`/`schedule_delete` | `dsh-tool-schedule` (Lane B; "reminder management tools over the Host ctx.schedule service") | yes | `runtime-note.md` — the words "schedule"/"reminder"/"cron" appear in **none** of the 13 shipped files (Lane B) |
| a2 | Web tools `web_search`, `web_fetch` | `dsh-tool-web` | yes | `runtime-note.md`; `prompt-overlay.md` §2.2 network wording |
| a3 | Shell + filesystem tools: `bash`, `pwsh`, `glob`, `read_image`, `working_directory`, `exit_plan_mode`, `load_workspace_dependencies` | `dsh-tool-bash`, `dsh-tool-pwsh`, `dsh-tool-fs`, `dsh-tool-fs-search`, `dsh-tool-working-directory`, `dsh-tool-workspace-dependencies` | yes | `runtime-note.md` |
| a4 | `plugin_manager`, `plugin_market` | `dsh-plugin-manager` | yes | `runtime-note.md` |
| a5 | `cordis_inspect_list`, `cordis_inspect_query` (read-only runtime API inspection) | `dsh-tool-cordis` | yes | `runtime-note.md` |
| a6 | MCP resource tools `list_mcp_resources`, `list_mcp_resource_templates`, `read_mcp_resource` | `dsh-mcp-resources` (installed); `dsh-mcp-client` is **not** | resources yes | `runtime-note.md` |
| a7 | Goal service beyond `create_goal`: `get_goal`, `update_goal` | `dsh-tool-goal` | yes | `runtime-note.md` (named at `:222`, never probed — Lane D F-5) |
| a8 | Job service `job_output`/`job_kill`/`job_list` — named in the note, never probed | `dsh-tool-jobs` | yes | `index.js` CAPABILITY_GROUPS + `runtime-note.md` |
| a9 | The host's **own** worktree tool `create_worktree` | `dsh-experimental-tool-worktree/lib/index.js:14` | no (bundle away) | `runtime-note.md` — the note presents `swarm_worktree` (this bundle's own tool) as a host surface (Lane D F-3) |
| a10 | Ralph: a fresh-agent loop over the workflow + subagent seams | `dsh-tool-ralph/lib/index.js:301` | no (bundle away) | `runtime-note.md` |
| a11 | Session search/trace: `session_search`, `session_trace`, `session_event_search`, `session_event_trace`, `session_event_read` | `dsh-experimental-session-search/cordis.patch.yml:8-14`; the seam `ctx.sessionQuery` (`dsh-session-query/lib/index.js:1048`) and its SQLite backend **are** installed | no (bundle away) | `runtime-note.md` — today the lane reports are disk-only for the model |
| a12 | Persistent PTY: `terminal_open`/`_read`/`_send`/`_signal`/`_close`/`_list` | `dsh-experimental-terminal-bundle/cordis.patch.yml:9-19` | no (bundle away) | `runtime-note.md` |
| a13 | `str_replace_editor` | `dsh-tool-str-replace-editor` | no (bundle away) | `runtime-note.md` |

**Structural note.** Ten of the thirteen rows above are one optional bundle away; the host already ships those manifests. So a1–a13 is mostly a **text** obligation plus a short "install this bundle" appendix, not a code obligation.

### 4.2 Class (b) — the plugin can implement it through a service seam

| # | Capability | Seam + evidence | Cost / risk | Bundle surface to change |
| --- | --- | --- | --- | --- |
| b1 | Publish the swarm requirement set to the host's team board, so a human sees the roster and the board in the Web UI | `ctx.agentTeams` (`dsh-experimental-agent-team/lib/index.js:1452`) + the roster/board UI (`dsh-experimental-client-ui-agent-team`, Lane C §5 row 1) | medium; the team bundle is **experimental** and its board is read-only in the client → dual-write, `.agents/` stays the source of truth, degrade silently when the bundle is absent | `index.js` (a bridge in `apply()`), `runtime-note.md` |
| b2 | Render the swarm board as a card in the transcript, keyed by the plugin's own tool | `tool.call.toolview` is keyed by the **wire tool name** (`dsh-client-ui-tool/lib/client.js:2422-2430`); the plugin's `swarm_task` already returns the board | low; no new tool and no data path needed | `client.js` (one slot registration) |
| b3 | A live composer indicator (lane count / state) and a dock `label` | `conversation.composer.dock` accepts a `label` option (Lane C P-1, catalog `dsh-cordis-client-runner/lib/client.js:2959-3013`) | medium; the client injects **no service** today, so it needs a data path | `client.js`, `package.json` (`dsh.client.inject`) |
| b4 | A plugin-owned right-sidebar tab for the board | `sidebar.right.pane.tab` + `.title` (Lane C P-2) | medium-high; needs a server-side bridge over `.agents/` and a new inject dependency | `client.js`, `package.json`, `index.js` |
| b5 | Make the shipped `locale/en.json` + `locale/zh.json` live | `locale.register(NS, {zh, en})` (`dsh-client-locale/lib/client.js:1518-1525`) | low | `client.js`, `package.json` |
| b6 | Probe the surfaces the note names but the live capability block never reports on | `index.js:229-249` (CAPABILITY_GROUPS) vs `runtime-note.md:213-232`; 14 named surfaces are unprobed (Lane D F-5) | low | `index.js`, `runtime-note.md` |
| b7 | Declare compatibility: `dsh.manifestVersion`, `engines.dsh`, localized display meta | the launcher reads `engines.dsh` alone (`dsh-app-boot/lib/index.js:280-284`, `:301-304`; peers count only for `@deepseek-ai/dsh*`, `:291`) — Lane A | low | `package.json` |
| b8 | Ship the nine craft files as host-discovered bundled skills | `bundledSkillDir` + `ctx.skills.registerProvider` (`dsh-skill-filesystem/lib/index.js:42`, `:47`) — Lane A | low-medium; the plugin's own registration already works, so this is a *convenience* | `index.js`, `skills/` layout |
| b9 | A settings surface, if one is ever needed | there is **no** settings-section registry; a plugin declares its own `static Config` schema with `.volatile()` fields (`dsh-settings/lib/index.js:103`, `:122`, `:161`) — Lane A | medium; only if a need appears | new `Config` schema file |
| b10 | An independent-verification path that is not a lane | `dsh-tool-ralph` (fresh-agent loop), `dsh-tool-session-query` (session trace, bundle away), `dsh-experimental-auto-review` (a per-call LLM **permission** gate, not a code reviewer) — Lanes B/C/D | low for the text, high for the behaviour | `runtime-note.md` |
| b11 | Correct the note's own claims: skill count (1 → 10), the review framing, own-vs-host separation | Lane D F-1..F-4, F-7 | low | `runtime-note.md` |

### 4.3 Class (c) — not reachable without a host change

| # | Capability | Why it is out of reach | Evidence |
| --- | --- | --- | --- |
| c1 | A plugin-declared UI slot namespace | no `declare*`/`slots.declare` API exists anywhere in the client tree (0 matches over 81 packages) — a plugin may only fill the 103 existing keys | Lane C F-04 |
| c2 | Adding rows or panels to the host's roster + task board | the panel body is not a slot; it renders the host's `values.agentTeam` projection, and the board is read-only | Lane C F-01, §5 row 1 |
| c3 | A native review/judge command or tool | `dsh-commands` registers only `list`/`execute`; `dsh-experimental-auto-review` registers **no** command and **no** tool | Lane D C-25, Lane B Q1 |
| c4 | An end-of-turn trigger the plugin could hook | the host's turn-loop source was not read; the note's claim stays UNVERIFIABLE | Lane D C-27 |
| c5 | Worktree isolation between teammates | the host's team bundle explicitly adds none; every teammate shares the checkout | `dsh-experimental-agent-team-profile/README.md:106` |
| c6 | A judge that reads the diff | no host service does this; the plugin's Reviewer-lane path stands | Lane D §6 |

---

## 5. Ranked proposals (value against cost; the first three are the ones to do)

Each proposal names the exact bundle file and the check that would prove it (C-07). No proposal is a change made by this work item — this work item is an investigation.

| # | Proposal | Class | Value | Cost | Bundle file(s) | Check that proves it |
| --- | --- | --- | --- | --- | --- | --- |
| **R-1** | **Make the host note true.** Fix the skill count (`:30-32` says "a skill", ten are registered — `index.js:69`, `:77-87`, `:1530`); restate the review claim accurately (no review **command or tool**; the host ships a per-call LLM **authorization** review under the **Auto permission preset**, and the switch is the preset, not an `[autoreview] enabled` flag — `dsh-experimental-auto-review/lib/index.js:16`, `:39`, `:109`, `:215`, `:399`); mark `swarm_task`/`swarm_child`/`swarm_worktree` as **this bundle's own** primitives over `ctx.agentTeams`/`ctx.worktrees`/`ctx.subagents` and name the host's own `create_worktree`; add the missing capability areas a1–a13, MCP, the workflow **engine** seam, the goal/job services and the client UI surfaces; name the `/swarm` command | b11 | **high** — the text is what every lane and every model reads; five of these are the findings that mislead a reader today | **low** — one file, no behaviour change | `runtime-note.md` (`:30-32`, `:73`, `:134-136`, `:213-232`, `:229`, `:248`) | a **new** test that enumerates the host's model-tool names via `test/lib/asar.mjs` and asserts the shipped text names each, with an explicit exception list (Lane B F7) — and it must FAIL on a deliberately stripped copy of the note; the existing `npm run check:policy` guard must stay green |
| **R-2** | **The live capability block reports what the note claims.** Probe the 14 named-but-unprobed surfaces (`wait_agent`, `list_agents`, `send_message`, `interrupt_agent`, `job_output`, `job_kill`, `job_list`, `list_subagent_models`, `get_goal`, `update_goal`, `team_task_get`/`_list`/`_update`, `schedule_list`/`_update`/`_delete`) | b6 | **high** — the block is what tells a model what this session actually has; 14 claims are currently unverified at runtime | **low** — `index.js:229-249` | `index.js`, `runtime-note.md` | a unit test on `capabilityBlock()` against a fake registry asserting each group appears; the render-prompt suite's capability assertions gain the new names |
| **R-3** | **The board becomes visible to the human.** Register a `tool.call.toolview` keyed by the plugin's own `swarm_task` tool name, so the board renders as a card in the transcript; and give the composer-dock glyph a `label` | b2 + b3(partial) | **high** — the plugin's board is currently invisible in the UI; the tool already carries the data | **low–medium** — one client slot + one option; no new tool, no service injection | `client.js` (`:24-26`), `index.js` (the tool's output shape) | a test asserting the client registers a `tool.call.toolview` whose key is the plugin's wire tool name, and that the dock registration carries a `label`; a manual check in the Web GUI that the card lists the board |
| R-4 | Manifest completeness: `dsh.manifestVersion: 1`, `engines.dsh`, localized display title/description | b7 | medium — the Plugins page can then show the bundle with its own identity and the host can enforce compatibility | low | `package.json` (`:22-29`) | a test reading `package.json` and asserting the three fields; the launcher's `engines.dsh` read (`dsh-app-boot/lib/index.js:280-284`) is the behaviour it feeds |
| R-5 | Keep the naming gap closed: the same test as R-1 becomes a standing check, so a new host tool cannot ship unnamed | — | **high** (process) — every other fix here decays without it | low | `test/` (new suite), `test/run.mjs` | the test fails when a host tool appears that the text does not name; proven by a throwaway copy of the note with one name removed |
| R-6 | Make the shipped locale files real: import `locale/en.json` + `locale/zh.json` and register a namespace | b5 | low–medium | low | `client.js`, `package.json` | a test asserting `locale.register` is called with both locales and that the two key sets match |
| R-7 | Bridge the requirement set to the host team board (dual-write, opt-in, degrade) | b1 | high | medium–high; the host bundle is experimental | `index.js`, `runtime-note.md` | a test that with the team service present the plugin creates one board task carrying the requirement, `check:` and `source:`; and that without the service the plugin still works unchanged |
| R-8 | A live composer indicator (lane count) | b3 | medium | medium | `client.js`, `package.json` | a test asserting the indicator's data source is injected; a manual check that the count tracks the board |
| R-9 | A plugin-owned right-sidebar tab for the board | b4 | medium | medium–high | `client.js`, `package.json`, `index.js` | a test asserting a `sidebar.right.pane.tab` registration under the plugin's own key; manual: the tab opens and lists the tasks |
| R-10 | Prefer the host's tools when they are installed: delegate `swarm_worktree` to the host's `create_worktree` when the worktree bundle is present; ship the craft files as bundled skill dirs | b8 (+a9) | medium | low–medium | `index.js`, `skills/` | a test with a host that has `create_worktree` asserting delegation, and one without asserting the fallback; a test asserting the bundled-skill provider is registered |
| R-11 | Settings — only if a need appears: a `static Config` schema with `.volatile()` fields (there is no settings-section registry to join) | b9 | low today | medium | new `Config` schema | a test asserting the schema's live fields are marked volatile and the host projects them into a form |
| R-12 | MCP-backed tools | a6 | low now (`dsh-mcp-client` is not installed) | medium | `index.js` | only meaningful once the MCP client bundle is installed |

**The three to do first: R-1, R-2, R-3.** R-1 and R-2 are the truth repairs (text and runtime probe) that every reader and every lane depends on, at low cost and zero behavioural risk; R-3 is the one change that gives a human a visible window into the plugin's work, and it reuses a tool the plugin already has. R-5 is folded into R-1 because it is the check that keeps R-1 true.

---

## 6. What the plugin should NOT add (and why)

- **Do not re-implement host tools.** `bash`, `pwsh`, `glob`/`grep`, `web_search`/`web_fetch`, `job_*`, `goal_*`, `schedule_*`, MCP resources, session search — the host ships them and 20 of the unnamed ones are live in this profile. The gap is in the **text**, not in the wiring; a plugin copy would be a second implementation that drifts.
- **Do not add a judge/review command.** The host has none (Lane D C-25). Auto-review is a **permission** gate, not a reviewer of the agent's output: enabling it changes what may run, at one extra model request per call, and it is experimental. The plugin's "spawn a Reviewer lane" path stands.
- **Do not try to extend the host's roster/task-board panel or declare a new slot namespace** (c1, c2). Every future surface must live inside one of the 103 existing keys.
- **Do not replace the plugin's `.agents/` board with the host's experimental board.** Dual-write if the bridge is built; the host board is experimental, its client view is read-only, and the bundle is not installed in every profile.
- **Do not drop the plugin's own `swarm_worktree`** while the host's worktree bundle is uninstalled — the note should say "install the worktree bundle" (Lane B F4), not imply the capability is absent.
- **Do not turn on auto-review automatically**, and do not present it as a review path in the doctrine.
- **Do not chase the 239 unextracted host packages** to close the six UNVERIFIABLE claims; scope those claims to what was read instead (Lane D F-9).
- **Do not treat "the host ships a capability" as "the plugin should ship a wrapper"** — the plugin's value is the coordination doctrine, not the re-implementation of the harness.

---

## 7. Verification record

### 7.1 Acceptance criteria (AC-1..AC-7)

| AC | Verdict | Evidence |
| --- | --- | --- |
| AC-1 — every gap row and proposal cites host or bundle evidence as `file:line` | **MET** | §4 rows a1–a13, b1–b11, c1–c6 each carry a package + `file:line`; §5 rows carry file + check |
| AC-2 — every capability row in C-02/C-03/C-04 names its host package | **MET** | §4 names the package in every row; the lane inventories name them per tool (Lane B) and per surface (Lane C) |
| AC-3 — the gap table classifies every entry (a)/(b)/(c), none unclassified | **MET** | §4.1 = 13 rows (a), §4.2 = 11 rows (b), §4.3 = 6 rows (c) — 30 rows, each classified |
| AC-4 — facts separated from proposals in every report | **MET** | Lane A (§facts / §proposals), Lane B (findings vs proposals), Lane C (§10.1 facts / §10.2 proposals), Lane D (§1–§6 facts / §7 proposals); this report separates §2–§4 (facts) from §5 (proposals) |
| AC-5 — installed copy, bundle, canonical unchanged | **MET** | **Lead's own re-check, after all four lanes**: installed copy 165 files, SHA-256 of the sorted `rel|len|sha256` manifest = `8D09EFAC648754340886756464061441D6A29D2A931E715DEE3B79297C74D37E` = the pinned value; bundle HEAD `0cd0087`, `git status --porcelain` = `?? .agents/` only; canonical HEAD `f301fe05eecf69b41913efe00b6f3a33b1c2af1b`, 0 status lines. Each lane independently reported the same digest and status |
| AC-6 — the synthesis ranks proposals by value against cost and names the three to do first | **MET** | §5 ranks 12 proposals and names **R-1, R-2, R-3** |
| AC-7 — every report states what it did not cover and the threshold that ended it | **MET** | Lane A §"not covered" + *verdict established*; Lane B *target exhausted*; Lane C §11 *budget reached*; Lane D §8 *verdict established*; §7.3 below |

### 7.2 What was NOT verified (and why)

- **No live registration was observed.** Nothing was loaded into a running DSH session during this work item; every host capability is evidenced from the host's own source, not from a live call (Lane A §"checks I could not perform"). The one live artefact used is the session's own 46-tool registry, which Lane B cross-checked against.
- **Negative host claims are scoped.** Lane D's and Lane A's "no counterpart here" results hold over the 68–81 packages they extracted, not over all 307 (Lane D F-9); that is why six `runtime-note.md` claims stay UNVERIFIABLE rather than CONFIRMED.
- **Lane B reported one of its own checks as void** — the first naming sweep passed relative paths and printed NOT-NAMED for all 61 tools; the quoted numbers come from the corrected absolute-path sweep. The lane says so in its report; the Lead did not re-run it, and the numbers it quotes are consistent with Lane D's independent count (27 named / 16 unmentioned areas) and with the session's own tool registry.
- **The client half's server side was not traced**: the producer of `values.agentTeam` and the host's node-side `/plugins/events` emitter were not read (Lane C §11).
- **The installed copy's digest recipe is not pinned by the requirement.** Lane A found exactly two serialisations that reproduce the pinned digest (both "/"-paths, LF join, no trailing newline, uppercase hex); the Lead used that recipe. A recipe should be written down.

### 7.3 Open questions (for the decision that follows)

1. **Which fix round?** R-1..R-3 are text- and client-side changes to the bundle — they are the natural next work item; the user's call is whether to run them as one round or to start with R-1 + R-5 (text truth and its standing check).
2. **The experimental-host dependency.** b1/R-7 depends on `dsh-experimental-agent-team-profile`, whose contracts "can change freely while it incubates" (`dsh-experimental-agent-team/README.md:202`). Whether the plugin should build against it at all is a product decision.
3. **The six UNVERIFIABLE claims** — scope them in the text, or fund an extraction of the remaining 239 packages to settle them.
4. **The digest recipe** for the installed copy should be written into the requirement set so the next campaign does not have to rediscover it.

### 7.4 Artefacts

| Artefact | Path |
| --- | --- |
| This report | `.agents/reports/dsh-capability-gap.md` |
| Requirement set (C-01..C-08, AC-1..AC-7) | `.agents/requirements/dsh-capability-gap.md` |
| Lane A report | `.agents/reports/gap-a-host-plugin-api.md` |
| Lane B report | `.agents/reports/gap-b-model-tools-and-services.md` |
| Lane C report | `.agents/reports/gap-c-client-surface.md` |
| Lane D report | `.agents/reports/gap-d-bundle-footprint.md` |
| Decision record | `.agents/decisions/2026-11-26-dsh-capability-gap.md` |
| Board tasks | task-53 (A), task-54 (B), task-55 (C), task-56 (D), task-57 (Lead synthesis) |

No commit, no push, no network, no dependency change, and no modification of the canonical repo, the installed copy, or any shipped bundle file.
